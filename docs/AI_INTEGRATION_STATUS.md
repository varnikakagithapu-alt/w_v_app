# SignBridge AI and recognition integration status

## Current implemented capability

SignBridge includes an experimental, same-device hand-pose matcher. It uses MediaPipe HandLandmarker to extract landmarks and compares normalized wrist-origin poses against five numeric samples that the current browser user records per selected word. It is:

- static-pose and single-hand only;
- not based on an ISL-trained model;
- not bundled with a shared dataset or pre-trained sign references;
- not two-way AI translation;
- not automatically committed: the user must confirm a candidate.

No camera frames or calibration images are uploaded. Camera processing is browser-local, and calibration stores only numeric landmarks in IndexedDB.

## Backend architecture

The FastAPI service exposes `GET /api/v1/recognition/status` as a capability contract. The initial response is explicitly disabled:

- `enabled: false`
- `mode: "not_configured"`
- no model identifier;
- no dataset identifier;
- no supported gloss list;
- no confidence value.

This prevents a frontend or caller from misrepresenting pose matching or keyword lookup as trained sign recognition.

## Required validated model integration

A future implementation should be a separate module that accepts a camera/pose payload only through a reviewed API, loads a versioned model artifact, returns only model-supported glosses, and includes:

- model and dataset versions;
- class allowlist;
- calibrated confidence and reject/uncertain thresholds;
- independent test metrics;
- motion and two-hand support declared explicitly;
- consent and retention metadata;
- qualified Deaf ISL signer/interpreter review;
- model card and rollback information.

The recommended first milestone is not continuous translation. It is an independent, consented, annotated dataset for a small fixed set of static signs, with per-class test results, cross-signer evaluation, lighting/device variation, and explicit unsupported-sign handling.

## Dataset and validation process

Before enabling recognition:

1. Obtain informed consent and a privacy notice for recording.
2. Record by signer count rather than frame count, and preserve signer-independent train/test splits.
3. Annotate exact gloss and regional variant with qualified reviewers.
4. Include motion, two-handed signs, occlusion, lighting, skin tone, camera, and background variation if supported.
5. Evaluate an independent test set and publish false acceptance/rejection rates plus confidence calibration.
6. Never enable model output until it is assessed in the real app by qualified ISL users.
7. Support manual fallback and visible uncertainty for every recognition result.

## English-to-ISL status

The existing English, Hindi, Telugu, Kannada, and Tamil text/speech workflow performs curated aliases and official-dictionary lookup. It does not translate ISL grammar or generate sentence-level sign sequences. Unsupported phrases fall back to fingerspelling or dictionary search and state that limitation.
