const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const source = fs.readFileSync(path.join(__dirname, '..', 'assets/scripts/camera-controller.js'), 'utf8');
const moduleUrl = `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;

class MockVideo {
  constructor() {
    this.readyState = 0;
    this.videoWidth = 0;
    this.videoHeight = 0;
    this.listeners = new Map();
    this.srcObject = null;
    this.playCalls = 0;
  }

  addEventListener(name, callback) {
    if (!this.listeners.has(name)) this.listeners.set(name, new Set());
    this.listeners.get(name).add(callback);
  }

  removeEventListener(name, callback) {
    this.listeners.get(name)?.delete(callback);
  }

  emit(name) {
    for (const callback of [...(this.listeners.get(name) || [])]) callback();
  }

  async play() {
    this.playCalls += 1;
  }

  pause() {}
}

function makeStream() {
  const endedListeners = [];
  const track = {
    stopped: false,
    stop() { this.stopped = true; },
    addEventListener(name, callback) {
      if (name === 'ended') endedListeners.push(callback);
    },
    end() { endedListeners.forEach(callback => callback()); },
  };
  return {
    track,
    getTracks: () => [track],
    getVideoTracks: () => [track],
  };
}

function makeReady(video) {
  video.readyState = 2;
  video.videoWidth = 640;
  video.videoHeight = 480;
  video.emit('loadedmetadata');
  video.emit('canplay');
}

test('camera permission success waits for decoded video and shows the preview', async () => {
  const { createCameraController } = await import(moduleUrl);
  const video = new MockVideo();
  const preview = { hidden: true };
  const stream = makeStream();
  let constraints;
  const controller = createCameraController({
    mediaDevices: { getUserMedia: async value => { constraints = value; return stream; } },
    video,
    preview,
  });

  const started = controller.start();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(preview.hidden, false);
  assert.equal(video.srcObject, stream);
  assert.equal(video.playCalls, 0);
  makeReady(video);
  assert.equal(await started, stream);
  assert.deepEqual(constraints, { video: { facingMode: { ideal: 'user' } }, audio: false });
  assert.equal(video.playCalls, 1);
});

test('duplicate camera starts share one permission request and one stream', async () => {
  const { createCameraController } = await import(moduleUrl);
  const video = new MockVideo();
  const stream = makeStream();
  let requests = 0;
  const controller = createCameraController({
    mediaDevices: { getUserMedia: async () => { requests += 1; return stream; } },
    video,
    preview: { hidden: true },
  });

  const first = controller.start();
  const second = controller.start();
  await new Promise(resolve => setImmediate(resolve));
  makeReady(video);
  assert.equal(await first, stream);
  assert.equal(await second, stream);
  assert.equal(requests, 1);
});

test('permission denial and missing camera reject with specific messages', async () => {
  const { cameraErrorMessage, createCameraController } = await import(moduleUrl);
  const video = new MockVideo();
  const preview = { hidden: true };
  const denied = createCameraController({
    mediaDevices: { getUserMedia: async () => { throw Object.assign(new Error('denied'), { name: 'NotAllowedError' }); } },
    video,
    preview,
  });
  await assert.rejects(denied.start(), /NotAllowedError|denied/);
  assert.match(cameraErrorMessage(Object.assign(new Error(), { name: 'NotAllowedError' })), /permission was denied/i);

  const missing = createCameraController({
    mediaDevices: { getUserMedia: async () => { throw Object.assign(new Error(), { name: 'NotFoundError' }); } },
    video: new MockVideo(),
    preview: { hidden: true },
  });
  await assert.rejects(missing.start(), /NotFoundError/);
  assert.match(cameraErrorMessage(Object.assign(new Error(), { name: 'NotFoundError' })), /No camera was found/);
  assert.match(cameraErrorMessage(Object.assign(new Error(), { name: 'NotReadableError' })), /already in use/);
  assert.match(cameraErrorMessage(new TypeError(), false), /HTTPS or localhost/);
});

test('unsupported camera APIs fail before any permission request', async () => {
  const { createCameraController } = await import(moduleUrl);
  const controller = createCameraController({
    mediaDevices: undefined,
    video: new MockVideo(),
    preview: { hidden: true },
  });
  await assert.rejects(controller.start(), /unsupported in this browser/i);
});

test('camera initialization failure stops acquired tracks and hides the preview', async () => {
  const { createCameraController } = await import(moduleUrl);
  const video = new MockVideo();
  video.play = async () => { throw new Error('play failed'); };
  const preview = { hidden: true };
  const stream = makeStream();
  const controller = createCameraController({
    mediaDevices: { getUserMedia: async () => stream },
    video,
    preview,
  });

  const started = controller.start();
  await new Promise(resolve => setImmediate(resolve));
  makeReady(video);
  await assert.rejects(started, /play failed/);
  assert.equal(stream.track.stopped, true);
  assert.equal(preview.hidden, true);
  assert.equal(video.srcObject, null);
});

test('stop cleans up camera tracks and cancels a late permission result', async () => {
  const { createCameraController } = await import(moduleUrl);
  const video = new MockVideo();
  const preview = { hidden: true };
  const stream = makeStream();
  let resolvePermission;
  const controller = createCameraController({
    mediaDevices: { getUserMedia: () => new Promise(resolve => { resolvePermission = resolve; }) },
    video,
    preview,
  });
  const started = controller.start();
  controller.stop();
  resolvePermission(stream);
  await assert.rejects(started, /cancelled/);
  assert.equal(stream.track.stopped, true);
  assert.equal(preview.hidden, true);
  assert.equal(controller.stream, null);
});

test('stopping an active camera stops all tracks and detaches its preview', async () => {
  const { createCameraController } = await import(moduleUrl);
  const video = new MockVideo();
  const preview = { hidden: true };
  const stream = makeStream();
  const controller = createCameraController({
    mediaDevices: { getUserMedia: async () => stream },
    video,
    preview,
  });
  const started = controller.start();
  await new Promise(resolve => setImmediate(resolve));
  makeReady(video);
  await started;
  controller.stop();
  assert.equal(stream.track.stopped, true);
  assert.equal(video.srcObject, null);
  assert.equal(preview.hidden, true);
});

test('a camera track ending externally stops the preview and notifies the owner', async () => {
  const { createCameraController } = await import(moduleUrl);
  const video = new MockVideo();
  const preview = { hidden: true };
  const stream = makeStream();
  const stoppedReasons = [];
  const controller = createCameraController({
    mediaDevices: { getUserMedia: async () => stream },
    video,
    preview,
    onStopped: reason => stoppedReasons.push(reason),
  });
  const started = controller.start();
  await new Promise(resolve => setImmediate(resolve));
  makeReady(video);
  await started;
  stream.track.end();

  assert.equal(controller.stream, null);
  assert.equal(video.srcObject, null);
  assert.equal(preview.hidden, true);
  assert.deepEqual(stoppedReasons, ['ended']);
});
