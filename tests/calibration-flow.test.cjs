const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'assets/scripts/practice.js'), 'utf8');

function extractCaptureSample() {
  const start = source.indexOf('async function captureSample()');
  const end = source.indexOf('\nasync function clearSelectedCalibration()', start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  return source.slice(start, end);
}

function createCaptureHarness({ hand = true, valid = true } = {}) {
  const normalized = Array.from({ length: 21 }, (_, index) => [index / 10, index / 20, index / 30]);
  const rawLandmarks = Array.from({ length: 21 }, (_, index) => ({ x: index / 10, y: index / 20, z: index / 30 }));
  const setup = `
    const SAMPLES_PER_WORD = 5;
    const LANDMARK_COUNT = 21;
    const normalized = ${JSON.stringify(normalized)};
    const rawLandmarks = ${JSON.stringify(rawLandmarks)};
    let currentCalibrationGloss = 'HELLO';
    let captureInProgress = false;
    let latestCalibrationLandmarks = ${hand && valid ? JSON.stringify(normalized) : 'null'};
    let latestCalibrationDetectionAt = ${hand && valid ? '1' : '0'};
    let samples = [];
    let cameraStatus = '';
    let progressText = '';
    let refreshes = 0;
    let saves = 0;
    const captureSampleButton = { disabled: false };
    const calibrationVideo = {};
    const calibrationWordList = { querySelectorAll: () => [] };
    const calibrationCameraStatus = { set textContent(value) { cameraStatus = value; }, get textContent() { return cameraStatus; } };
    const calibrationProgress = { set textContent(value) { progressText = value; }, get textContent() { return progressText; } };
    const getAllSamples = async () => samples;
    const addSample = async (gloss, landmarks) => { saves += 1; samples.push({ gloss, landmarks }); };
    const refreshCalibrationStatus = async () => { refreshes += 1; return []; };
    const renderCalibrationWords = () => {};
    const updateCalibrationProgress = count => {
      const progress = Math.min(count, SAMPLES_PER_WORD);
      progressText = \`Samples captured: \${progress} / \${SAMPLES_PER_WORD}\${progress === SAMPLES_PER_WORD ? ' — calibration complete.' : ''}\`;
    };
    const isValidLandmarks = landmarks => Array.isArray(landmarks)
      && landmarks.length === LANDMARK_COUNT
      && landmarks.every(point => Array.isArray(point) && point.length === 3 && point.every(Number.isFinite));
    const isValidSampleForGloss = (sample, gloss) => Boolean(sample)
      && sample.gloss === gloss
      && isValidLandmarks(sample.landmarks);
    const ensureRecognitionEngine = async () => ({
      detectOnce: () => ${hand ? 'rawLandmarks' : 'null'},
      normalizeLandmarks: () => ${valid ? 'normalized' : '[[NaN, 0, 0]]'},
    });
    const performance = { now: () => 1 };
    globalThis.captureHarness = {
      captureSample,
      get samples() { return samples; },
      get saves() { return saves; },
      get refreshes() { return refreshes; },
      get cameraStatus() { return cameraStatus; },
      get progressText() { return progressText; },
      get buttonDisabled() { return captureSampleButton.disabled; },
      set latestDetectionAt(value) { latestCalibrationDetectionAt = value; },
      set latestLandmarks(value) { latestCalibrationLandmarks = value; },
    };
  `;
  const context = { Array, Number, Math, Promise, TypeError, Error };
  vm.runInNewContext(`${setup}\n${extractCaptureSample()}`, context);
  return context.captureHarness;
}

test('one capture press saves one valid sample; five samples complete calibration', async () => {
  const harness = createCaptureHarness();
  for (let count = 0; count < 5; count += 1) {
    await harness.captureSample();
  }
  assert.equal(harness.samples.length, 5);
  assert.equal(harness.saves, 5);
  assert.equal(harness.progressText, 'Samples captured: 5 / 5 — calibration complete.');
  assert.match(harness.cameraStatus, /five valid HELLO samples saved/);
  assert.equal(harness.buttonDisabled, true);

  await harness.captureSample();
  assert.equal(harness.saves, 5);
});

test('rapid duplicate capture presses save only one sample', async () => {
  const harness = createCaptureHarness();
  await Promise.all([harness.captureSample(), harness.captureSample()]);
  assert.equal(harness.saves, 1);
  assert.equal(harness.samples.length, 1);
});

test('no-hand and invalid landmark results are rejected without saving', async () => {
  const noHand = createCaptureHarness({ hand: false });
  await noHand.captureSample();
  assert.equal(noHand.saves, 0);
  assert.match(noHand.cameraStatus, /No hand detected/);

  const invalidPose = createCaptureHarness({ valid: false });
  invalidPose.latestLandmarks = Array.from({ length: 21 }, () => [NaN, 0, 0]);
  await invalidPose.captureSample();
  assert.equal(invalidPose.saves, 0);
  assert.match(invalidPose.cameraStatus, /incomplete or invalid/);
});

test('stale detector results are rejected instead of being saved', async () => {
  const staleDetection = createCaptureHarness();
  staleDetection.latestDetectionAt = -1000;
  await staleDetection.captureSample();
  assert.equal(staleDetection.saves, 0);
  assert.match(staleDetection.cameraStatus, /No hand detected/);
});
