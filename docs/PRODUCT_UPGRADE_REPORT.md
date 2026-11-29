# SignBridge product upgrade report

## Baseline and scope

- **Starting commit:** `6728fc4a398d34a55b94d2f4ae38a1057d9fdd89`
- **Upgrade branch:** `codex/signbridge-ai-upgrade`
- **Production frontend:** https://varnikakagithapu-alt.github.io/w_v_app/
- **Production backend:** https://signbridge-connect-api.onrender.com

This upgrade preserves the existing application instead of replacing or rebuilding it. The existing app shell, 135-entry library, Google Drive sources, camera/calibration workflow, lessons, quiz, favorites, speech controls, PWA, and service worker are retained.

## 135-sign library verification

Automated repository verification covers:

- 135/135 curated entries;
- 135/135 unique Drive IDs;
- 135/135 unique glosses;
- 135/135 structurally valid entries;
- 135/135 direct-gloss queries resolve to the exact entry;
- every defined alias resolves to the exact entry and original Drive ID;
- duplicate-result cards remain prevented by the shared lookup implementation;
- 0 duplicate Drive IDs and 0 duplicate glosses.

Separate evidence retained from prior browser testing:

- Direct-source playback confirmed for 73 entries.
- 62 entries remain not verified in that separate direct-source method.
- In-app testing confirmed embedded playback media-time advancement for 135 entries.
- No linguistic accuracy claim is made. All 135 entries remain pending qualified Deaf ISL user or interpreter review.

One direct-query defect was tightened: the library gloss is now included as a lookup form alongside curated aliases, so punctuation/hyphenated gloss forms such as `BAT (CRICKET)` resolve to the correct entry instead of becoming an unsupported fallback.

Broken, unavailable, or unsupported entries are not silently labeled correct: the app uses fingerspelling or official-dictionary fallback and clearly states that it is a database lookup, not word-for-word ISL grammar.

## Communication workflows

### English/text/speech to ISL

The existing text/speech workflow continues to use exact and fuzzy curated aliases, then fingerspelling or the official ISLRTC dictionary for unmatched terms. It is not presented as a sentence-level ISL grammar translator.

### ISL/camera to text/speech

The existing practice workflow is explicitly an experimental same-device pose matcher:

- camera access is user initiated;
- video stays browser-local;
- no frames or audio are uploaded or saved;
- only numeric hand landmarks are stored for local calibration;
- five samples are required per manually selected curated gloss;
- matching requires temporal agreement;
- no result is auto-committed;
- the user confirms before sending;
- the UI reports no-hand, no-match, candidate, and calibrated-confirmation states;
- manual selection remains available when recognition is unavailable.

It is not a trained ISL recognizer and must not be described as such.

## Genuine AI integration status

No ISL-trained model or consented, validated dataset is currently available in the repository. The FastAPI backend therefore exposes:

- `GET /api/v1/recognition/status`
- `enabled: false`
- `mode: "not_configured"`
- no model or dataset;
- no supported gloss classes;
- no confidence value.

The status endpoint is not an inference endpoint and does not fabricate recognition results. This is the honest baseline until a versioned model and independent test set exist.

Required next integration: consented signer data, qualified annotation/review, independent train/test splits, signer-out-of-distribution evaluation, confidence calibration, model-card and dataset versions, and a fixed class allowlist. Motion and two-handed recognition require separate validated architectures and are not currently claimed.

## Automated test status

Verified in this upgrade workspace:

- Frontend Node suite: **80/80 passed**.
- Backend unittest suite: **28/28 passed**.
- JavaScript syntax: **all source, test, and tool JavaScript passed `node --check`**.
- Python compilation: **backend and tools compiled successfully**.
- Sign-library structural audit: **135 entries, 135 unique IDs, 135 unique glosses, 0 structural duplicates/errors**.
- Focused all-gloss and alias lookup test: **all 135 glosses and every defined alias passed**.
- Git whitespace validation: **passed**.

## Deployment status

Deployment remains gated on a successful PR/CI run and an explicit backend redeployment if the API version or recognition status route is changed. The public frontend and backend URLs remain:

- Frontend: https://varnikakagithapu-alt.github.io/w_v_app/
- Backend: https://signbridge-connect-api.onrender.com

## Remaining limitations

- No trained ISL model or validated dataset.
- No server-side sign inference or full continuous ISL translation.
- No claim of linguistic accuracy for any curated sign video.
- Qualified human ISL review is required.
- 62 direct-source playback entries remain unverified in the separate source-check method.
- Camera/static-pose recognition depends on user calibration and is sensitive to environment and pose consistency.
