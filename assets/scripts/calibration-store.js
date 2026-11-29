/*
 * IndexedDB wrapper for practice-mode calibration samples: normalized hand
 * landmark snapshots the user records for each curated dictionary word.
 * Local to this browser/device only — never synced or uploaded.
 */
const DB_NAME = 'signbridge-calibration';
const DB_VERSION = 1;
const STORE_NAME = 'samples';

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  if (!globalThis.indexedDB) {
    return Promise.reject(new Error('IndexedDB is unavailable in this browser context.'));
  }

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
        store.createIndex('gloss', 'gloss', { unique: false });
      }
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => {
        request.result.close();
        dbPromise = null;
      };
      resolve(request.result);
    };
    request.onerror = () => reject(request.error || new Error('Could not open calibration storage.'));
    request.onblocked = () => reject(new Error('Calibration storage is blocked by another open tab.'));
  });
  dbPromise = dbPromise.catch(error => {
    dbPromise = null;
    throw error;
  });
  return dbPromise;
}

function validateSample(gloss, landmarks) {
  if (typeof gloss !== 'string' || !gloss.trim()) throw new TypeError('A sign word is required.');
  if (!Array.isArray(landmarks) || landmarks.length !== 21
      || landmarks.some(point => !Array.isArray(point) || point.length !== 3 || point.some(value => !Number.isFinite(value)))) {
    throw new TypeError('Calibration data must contain 21 valid normalized landmark points.');
  }
}

export async function addSample(gloss, landmarks) {
  validateSample(gloss, landmarks);
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const request = tx.objectStore(STORE_NAME).add({ gloss, landmarks, capturedAt: new Date().toISOString() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || request.error || new Error('Could not save this calibration sample.'));
    tx.onabort = () => reject(tx.error || new Error('Saving this calibration sample was cancelled.'));
  });
}

export async function getSamples(gloss) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const request = tx.objectStore(STORE_NAME).index('gloss').getAll(gloss);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not read calibration samples.'));
    tx.onabort = () => reject(tx.error || new Error('Reading calibration samples was cancelled.'));
  });
}

export async function clearSamples(gloss) {
  const db = await openDb();
  const samples = await getSamples(gloss);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    samples.forEach(sample => {
      if (sample && Number.isInteger(sample.id)) store.delete(sample.id);
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Could not clear calibration samples.'));
    tx.onabort = () => reject(tx.error || new Error('Clearing calibration samples was cancelled.'));
  });
}

export async function getAllSamples() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const request = tx.objectStore(STORE_NAME).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not read calibration samples.'));
    tx.onabort = () => reject(tx.error || new Error('Reading calibration samples was cancelled.'));
  });
}

export async function getCalibrationStatus(glosses) {
  const all = await getAllSamples();
  const counts = new Map();
  for (const sample of all) {
    if (!sample || typeof sample !== 'object') continue;
    const validLandmarks = Array.isArray(sample.landmarks)
      && sample.landmarks.length === 21
      && sample.landmarks.every(point => Array.isArray(point)
        && point.length === 3
        && point.every(Number.isFinite));
    if (typeof sample.gloss === 'string' && validLandmarks) {
      counts.set(sample.gloss, (counts.get(sample.gloss) || 0) + 1);
    }
  }
  return glosses.map(gloss => ({ gloss, count: counts.get(gloss) || 0 }));
}
