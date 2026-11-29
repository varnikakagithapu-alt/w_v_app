const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'assets/scripts/calibration-store.js'), 'utf8');

function createIndexedDbMock() {
  const records = new Map();
  let nextId = 1;
  const store = {
    add(record) {
      const id = nextId++;
      records.set(id, { ...record, id });
      return { result: id };
    },
    getAll(gloss) {
      return [...records.values()].filter(record => gloss === undefined || record.gloss === gloss);
    },
    delete(id) {
      records.delete(id);
    },
  };
  const database = {
    objectStoreNames: { contains: name => name === 'samples' },
    createObjectStore: () => ({ createIndex() {} }),
    transaction() {
      const transaction = {};
      transaction.objectStore = () => ({
        add(record) {
          const request = store.add(record);
          queueMicrotask(() => transaction.oncomplete?.());
          return request;
        },
        getAll: gloss => {
          const request = {};
          queueMicrotask(() => {
            request.result = store.getAll(gloss);
            request.onsuccess?.();
          });
          return request;
        },
        index: () => ({
          getAll: gloss => {
            const request = {};
            queueMicrotask(() => {
              request.result = store.getAll(gloss);
              request.onsuccess?.();
            });
            return request;
          },
        }),
        delete(id) {
          store.delete(id);
          queueMicrotask(() => transaction.oncomplete?.());
        },
      });
      return transaction;
    },
    close() {},
  };
  return {
    records,
    indexedDB: {
      open() {
        const request = {};
        queueMicrotask(() => {
          request.result = database;
          request.onupgradeneeded?.();
          request.onsuccess?.();
        });
        return request;
      },
    },
  };
}

function loadStore(indexedDB) {
  const transformed = source.replace(/\bexport\s+/g, '')
    + '\nglobalThis.calibrationStore = { addSample, clearSamples, getAllSamples, getCalibrationStatus };';
  const context = { indexedDB, queueMicrotask, Date, Promise, Map, Array, Number, Error, TypeError };
  vm.runInNewContext(transformed, context);
  return context.calibrationStore;
}

function validLandmarks(offset = 0) {
  return Array.from({ length: 21 }, (_, index) => [index + offset, index * 2 + offset, index * 3 + offset]);
}

test('IndexedDB unavailability is surfaced as an explicit error', async () => {
  const store = loadStore(undefined);
  await assert.rejects(store.getAllSamples(), /IndexedDB is unavailable/);
});

test('only valid numerical landmarks save; five samples update calibration counts', async () => {
  const { indexedDB, records } = createIndexedDbMock();
  const store = loadStore(indexedDB);
  await assert.rejects(store.addSample('HELLO', [[1, 2, NaN]]), /21 valid normalized landmark points/);
  for (let index = 0; index < 5; index += 1) {
    await store.addSample('HELLO', validLandmarks(index / 10));
  }
  records.set(99, { id: 99, gloss: 'HELLO', landmarks: [[1, 2, NaN]] });

  assert.equal(records.size, 6);
  assert.deepEqual(JSON.parse(JSON.stringify(await store.getCalibrationStatus(['HELLO', 'YES']))), [
    { gloss: 'HELLO', count: 5 },
    { gloss: 'YES', count: 0 },
  ]);
  assert.equal((await store.getAllSamples()).length, 6);
});

test('clearing one word preserves samples for other words', async () => {
  const { indexedDB, records } = createIndexedDbMock();
  const store = loadStore(indexedDB);
  await store.addSample('HELLO', validLandmarks());
  await store.addSample('YES', validLandmarks(1));

  await store.clearSamples('HELLO');
  assert.equal(records.size, 1);
  assert.deepEqual((await store.getAllSamples()).map(sample => sample.gloss), ['YES']);
});
