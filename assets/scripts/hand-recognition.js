/*
 * Camera + MediaPipe HandLandmarker wrapper for practice-mode sign
 * recognition. Loaded only via dynamic import() on first camera activation
 * — never part of the base app shell.
 *
 * This is a nearest-neighbor pose matcher, not a trained ISL classifier:
 * see docs/SIGN_RECOGNITION.md for what it can and cannot do.
 */
import { HandLandmarker, FilesetResolver } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';

const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm';

const DETECT_INTERVAL_MS = 100; // ~10fps, enough for a static-pose matcher
export const MATCH_DISTANCE_THRESHOLD = 0.35; // empirical, needs real-world tuning
export const CONSECUTIVE_MATCH_FRAMES = 5;
export const MIN_SAMPLES_PER_GLOSS = 5;

let handLandmarker = null;
let handLandmarkerPromise = null;

export async function initHandLandmarker() {
  if (handLandmarker) return handLandmarker;
  if (!handLandmarkerPromise) {
    handLandmarkerPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks(WASM_URL);
      const landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: MODEL_URL },
        numHands: 1,
        runningMode: 'VIDEO',
      });
      handLandmarker = landmarker;
      return landmarker;
    })().catch(error => {
      handLandmarkerPromise = null;
      throw error;
    });
  }
  return handLandmarkerPromise;
}

// Wrist-origin translation + wrist-to-middle-MCP scale normalization, so the
// result is invariant to hand size and camera distance. Returns null if the
// hand is too edge-on/occluded to get a stable scale reference.
export function normalizeLandmarks(landmarks) {
  if (!Array.isArray(landmarks) || landmarks.length !== 21) return null;

  const handOrigin = landmarks[0];
  const middleMcp = landmarks[9];
  const wristZ = handOrigin?.z ?? 0;
  const validPoint = point => point
    && Number.isFinite(point.x)
    && Number.isFinite(point.y)
    && (point.z == null || Number.isFinite(point.z));

  if (!validPoint(handOrigin) || !validPoint(middleMcp)) {
    return null;
  }

  const scale = Math.hypot(
    middleMcp.x - handOrigin.x,
    middleMcp.y - handOrigin.y,
    (middleMcp.z ?? 0) - wristZ,
  );
  if (!Number.isFinite(scale) || scale < 1e-4) return null;

  const normalized = landmarks.map(point => {
    if (!validPoint(point)) return null;
    return [
      (point.x - handOrigin.x) / scale,
      (point.y - handOrigin.y) / scale,
      ((point.z ?? 0) - wristZ) / scale,
    ];
  });

  return normalized.some(point => point === null) ? null : normalized;
}

function distance(a, b) {
  if (!isValidLandmarks(a) || !isValidLandmarks(b)) return Number.POSITIVE_INFINITY;

  let sum = 0;
  for (let i = 0; i < a.length; i += 1) {
    sum += (a[i][0] - b[i][0]) ** 2 + (a[i][1] - b[i][1]) ** 2 + (a[i][2] - b[i][2]) ** 2;
  }
  return Math.sqrt(sum);
}

function isValidLandmarks(landmarks) {
  return Array.isArray(landmarks)
    && landmarks.length === 21
    && landmarks.every(point => Array.isArray(point)
      && point.length === 3
      && point.every(Number.isFinite));
}

// samplesByGloss: Map<gloss, Array<normalized landmark array>>
// Returns { candidates: [{gloss, dist}, ...top3], best: {gloss, dist} | null }
export function matchAgainstSamples(normalized, samplesByGloss) {
  if (!isValidLandmarks(normalized) || !(samplesByGloss instanceof Map)) {
    return { candidates: [], best: null };
  }

  const scored = [];
  for (const [gloss, samples] of samplesByGloss) {
    if (typeof gloss !== 'string' || !gloss.trim() || !Array.isArray(samples)) continue;
    const validSamples = samples.filter(isValidLandmarks);
    if (validSamples.length < MIN_SAMPLES_PER_GLOSS) continue;
    let best = Infinity;
    for (const sample of validSamples) best = Math.min(best, distance(normalized, sample));
    if (Number.isFinite(best)) scored.push({ gloss, dist: best });
  }
  scored.sort((a, b) => a.dist - b.dist);
  const best = scored.length && scored[0].dist <= MATCH_DISTANCE_THRESHOLD ? scored[0] : null;
  return { candidates: scored.slice(0, 3), best };
}

export function detectOnce(video, timestampMs) {
  if (!handLandmarker || !video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return null;
  const result = handLandmarker.detectForVideo(video, timestampMs);
  if (!result.landmarks || !result.landmarks.length) return null;
  return result.landmarks[0];
}

// Runs a detection loop against `video`, calling onFrame(normalizedLandmarks|null)
// roughly every DETECT_INTERVAL_MS. Returns a stop() function.
export function startDetectionLoop(video, onFrame, onError = () => {}) {
  let stopped = false;
  let lastRun = 0;
  let animationFrame = null;

  function tick(timestampMs) {
    if (stopped) return;
    if (timestampMs - lastRun >= DETECT_INTERVAL_MS) {
      lastRun = timestampMs;
      try {
        const landmarks = detectOnce(video, timestampMs);
        onFrame(landmarks ? normalizeLandmarks(landmarks) : null);
      } catch (error) {
        stopped = true;
        onError(error);
        return;
      }
    }
    if (!stopped) animationFrame = requestAnimationFrame(tick);
  }
  animationFrame = requestAnimationFrame(tick);

  return () => {
    stopped = true;
    if (animationFrame !== null) cancelAnimationFrame(animationFrame);
  };
}

// Temporal smoothing: requires CONSECUTIVE_MATCH_FRAMES consecutive frames
// resolving to the same gloss before promoting to a confirmed recognition.
export function createSmoother(onConfirmed) {
  let lastGloss = null;
  let streak = 0;
  let confirmedGloss = null;

  return function feed(best) {
    const gloss = best ? best.gloss : null;
    if (gloss && gloss === lastGloss) {
      streak += 1;
    } else {
      lastGloss = gloss;
      streak = gloss ? 1 : 0;
    }
    if (gloss && streak >= CONSECUTIVE_MATCH_FRAMES && gloss !== confirmedGloss) {
      confirmedGloss = gloss;
      onConfirmed(gloss, best.dist);
    }
    if (!gloss) confirmedGloss = null;
  };
}
