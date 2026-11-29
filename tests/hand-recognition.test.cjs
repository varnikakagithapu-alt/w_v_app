const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'assets/scripts/hand-recognition.js'), 'utf8')
  .replace(/^import .*;\r?\n/m, '')
  .replace(/\bexport\s+/g, '');

function loadRecognition() {
  const pendingFrames = new Map();
  let nextFrame = 1;
  const state = {
    result: { landmarks: [] },
    visionFailure: false,
    modelFailure: false,
    createCount: 0,
    detectCount: 0,
  };
  class MockHandLandmarker {
    static async createFromOptions(_vision, options) {
      state.createCount += 1;
      state.options = options;
      if (state.modelFailure) throw new Error('model asset load failed');
      return {
        detectForVideo() {
          state.detectCount += 1;
          return state.result;
        },
      };
    }
  }
  const context = {
    HandLandmarker: MockHandLandmarker,
    FilesetResolver: {
      async forVisionTasks(url) {
        state.wasmUrl = url;
        if (state.visionFailure) throw new Error('WASM load failed');
        return { vision: true };
      },
    },
    requestAnimationFrame(callback) {
      const id = nextFrame++;
      pendingFrames.set(id, callback);
      return id;
    },
    cancelAnimationFrame(id) {
      pendingFrames.delete(id);
    },
    Map,
    Set,
    Math,
    Number,
    Array,
    Infinity,
    globalThis: null,
  };
  context.globalThis = context;
  vm.runInNewContext(`${source}\nglobalThis.recognition = { initHandLandmarker, normalizeLandmarks, matchAgainstSamples, detectOnce, startDetectionLoop, createSmoother, MATCH_DISTANCE_THRESHOLD, CONSECUTIVE_MATCH_FRAMES, MIN_SAMPLES_PER_GLOSS };`, context);
  return {
    api: context.recognition,
    state,
    pendingFrames,
    runFrame(timestamp) {
      const [id, callback] = pendingFrames.entries().next().value || [];
      if (id === undefined) return;
      pendingFrames.delete(id);
      callback(timestamp);
    },
  };
}

function rawLandmarks(shift = 0) {
  return Array.from({ length: 21 }, (_, index) => ({
    x: shift + index / 25,
    y: shift + (index % 7) / 30,
    z: shift + (index % 3) / 40,
  }));
}

function validNormalized(shift = 0) {
  return Array.from({ length: 21 }, (_, index) => [shift + index / 25, shift + (index % 7) / 30, shift + (index % 3) / 40]);
}

test('normalization rejects incomplete and non-finite landmarks', async () => {
  const { api } = loadRecognition();
  assert.equal(api.normalizeLandmarks(null), null);
  assert.equal(api.normalizeLandmarks(rawLandmarks().slice(0, 20)), null);
  const invalid = rawLandmarks();
  invalid[4].x = Number.NaN;
  assert.equal(api.normalizeLandmarks(invalid), null);
  const invalidDepth = rawLandmarks();
  invalidDepth[4].z = Number.NaN;
  assert.equal(api.normalizeLandmarks(invalidDepth), null);
  const normalized = api.normalizeLandmarks(rawLandmarks());
  assert.equal(normalized.length, 21);
  assert.deepEqual(Array.from(normalized[0]), [0, 0, 0]);
});

test('matching ignores invalid and under-calibrated words', async () => {
  const { api } = loadRecognition();
  const pose = validNormalized();
  const underCalibrated = new Map([['HELLO', [pose, pose, pose, pose]]]);
  assert.equal(api.matchAgainstSamples(pose, underCalibrated).best, null);

  const calibrated = new Map([
    ['HELLO', [pose, pose, pose, pose, pose]],
    ['INVALID', [null, null, null, null, null]],
  ]);
  const { candidates, best } = api.matchAgainstSamples(pose, calibrated);
  assert.equal(best.gloss, 'HELLO');
  assert.equal(best.dist, 0);
  assert.deepEqual(Array.from(candidates, candidate => candidate.gloss), ['HELLO']);
});

test('smoothing confirms only five consecutive frames and resets on no match', async () => {
  const { api } = loadRecognition();
  const confirmed = [];
  const smoother = api.createSmoother((gloss, distance) => confirmed.push({ gloss, distance }));
  for (let count = 0; count < 4; count += 1) smoother({ gloss: 'HELLO', dist: 0.1 });
  assert.equal(confirmed.length, 0);
  smoother(null);
  for (let count = 0; count < api.CONSECUTIVE_MATCH_FRAMES; count += 1) smoother({ gloss: 'HELLO', dist: 0.1 });
  assert.deepEqual(confirmed, [{ gloss: 'HELLO', distance: 0.1 }]);
});

test('no-hand and not-ready video frames do not produce detections', async () => {
  const { api, state } = loadRecognition();
  const video = { readyState: 1, videoWidth: 0, videoHeight: 0 };
  assert.equal(api.detectOnce(video, 1), null);
  await api.initHandLandmarker();
  assert.equal(api.detectOnce(video, 2), null);
  assert.equal(state.detectCount, 0);
  video.readyState = 2;
  video.videoWidth = 640;
  video.videoHeight = 480;
  assert.equal(api.detectOnce(video, 3), null);
  assert.equal(state.detectCount, 1);
});

test('MediaPipe initialization failures are surfaced and retryable', async () => {
  const { api, state } = loadRecognition();
  state.visionFailure = true;
  await assert.rejects(api.initHandLandmarker(), /WASM load failed/);
  state.visionFailure = false;
  const landmarker = await api.initHandLandmarker();
  assert.ok(landmarker);
  assert.equal(state.createCount, 1);
  assert.match(state.wasmUrl, /tasks-vision@0\.10\.21\/wasm/);
  assert.equal(state.options.runningMode, 'VIDEO');
  assert.equal(state.options.baseOptions.modelAssetPath, 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task');
});

test('model asset failures are propagated and can be retried', async () => {
  const { api, state } = loadRecognition();
  state.modelFailure = true;
  await assert.rejects(api.initHandLandmarker(), /model asset load failed/);
  state.modelFailure = false;
  await api.initHandLandmarker();
  assert.equal(state.createCount, 2);
});

test('detection loop reports frames, stops cleanly, and routes model errors', async () => {
  const { api, state, pendingFrames, runFrame } = loadRecognition();
  await api.initHandLandmarker();
  const video = { readyState: 2, videoWidth: 640, videoHeight: 480 };
  state.result = { landmarks: [rawLandmarks()] };
  const frames = [];
  const stop = api.startDetectionLoop(video, landmarks => frames.push(landmarks));
  runFrame(100);
  assert.equal(frames.length, 1);
  assert.equal(frames[0].length, 21);
  stop();
  assert.equal(pendingFrames.size, 0);

  state.result = null;
  let failure;
  api.startDetectionLoop(video, () => {}, error => { failure = error; });
  runFrame(200);
  assert.match(failure.message, /landmarks/);
  assert.equal(pendingFrames.size, 0);
});
