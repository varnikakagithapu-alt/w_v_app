# SignBridge release candidate report

## Release identity

- **Starting `origin/main` SHA:** `cc9975854e4e7e92760b492b148f8fc113bcea82`
- **Release branch:** `codex/signbridge-release-candidate`
- **Release workspace:** `C:\Users\VARNIKA0926\Documents\Codex\2026-10-20\https-varnikakagithapu-alt-github-io-w\work\signbridge-release-candidate`
- **Branch base:** Clean checkout of the freshly fetched and independently checked `origin/main`. The source workspace, original project, and backup were not modified.
- **Release PR #3 head:** `dd4709af90028ffff35e531ca137d7eb0182d5fb`
- **Workflow-fix PR #4 head:** `b88989ea1b781cea42794cea0e41034414d9d988`
- **Application release `main` SHA (before this report-only update):** `0f4c10b8e3738bcb674f9920fbef67c8eb5b3c85`

## Integrated changes

Applied the reviewed source-workspace patch to the matching upstream base, preserving upstream changes rather than copying whole tracked files. Added the reviewed, classified backend, frontend modules, tests, documentation, sign-audit evidence, and PWA icon assets. Excluded the unidentified root file and generated Python bytecode.

- Preserved all 135 curated sign entries and their original Google Drive IDs; added source attribution and the reviewed lookup/video helpers.
- Integrated duplicate-result and module-loading fixes, text-to-speech, speech-to-text, phrases, saved signs, lessons/quizzes, practice, camera/calibration, and local sign-recording flows.
- Integrated service-worker v55 app-shell/offline behavior, scoped old-cache cleanup, fingerspelling precache, manifest icons, and Pages-subpath-safe paths.
- Added the FastAPI health-check foundation, optional HTTPS API configuration, protected developer verification routes/tools, declared backend test requirements, and CI checks.
- Split CI validation from deployment: pull requests to `main` run read-only frontend/backend checks; Pages deployment remains limited to `main` pushes or manual dispatch. Concurrency is scoped to the workflow/ref so separate PR checks do not cancel one another.
- The Pages workflow stages an allowlisted `_site` directory and excludes the developer verification dashboard/scripts, generated audit reports, obsolete assets, backend, tests, and tools. PR #4 corrected an upload failure caused by passing a multiline file list to an action that requires one directory; the workflow test now checks the staging behavior.

## Verification results

Run in this release workspace:

| Check | Result |
|---|---:|
| Frontend Node test suite, including API client, lookup, camera, practice, accessibility, and PWA tests | **79/79 passed** |
| Backend unittest suite, including health, CORS/configuration, deployment configuration, and protected verification API | **26/26 passed** |
| JavaScript syntax checks (`assets/scripts`, `tests`, `tools`) | **32 files passed** |
| Python compilation (`backend`, `tools`) | **14 files passed** |
| Sign-library structural audit | **135 entries; 135 unique IDs; 0 duplicate IDs/glosses; 0 invalid entries** |
| Git whitespace validation (`git diff --check`) | **Passed** |

The backend tests initially could not import the declared `httpx` test dependency from the existing local virtual environment. Installed only `backend/requirements-test.txt` into that environment and reran the suite; the final result above is the passing run.

### All-135-sign evidence

The integrated sign library, lookup, renderer, video helper, application module, and verification reports match the reviewed source files (exact content hashes checked for the sign/video-critical files). Reused the existing browser report rather than repeating the expensive external video audit:

- **In-app browser/UI method:** 135/135 expected lookup glosses; 135/135 repeated searches; 135/135 embedded playback starts with advancing media time; 0 failures; 0 inconclusive; 135 semantic reviews pending.
- **Separate direct-source method:** 73/135 direct-source playback confirmed; 62/135 not verified. These results are not merged with the in-app results. The 62 records do not establish that media is unavailable, permission-denied, or embedding-restricted.
- **Linguistic correctness:** Not established by either playback method. Qualified Deaf ISL users or interpreters still need to review all entries.

## Security and privacy checks

- Production files were scanned for private keys, common credential/token patterns, local filesystem paths, and localhost URLs. No secrets, credentials, or local filesystem paths were found. There is no published localhost API endpoint; local-host strings occur only in loopback validation and camera help text.
- The optional API URL remains blank unless a valid public HTTPS origin is provided through the repository Actions variable. No production endpoint was invented or committed.
- Camera access is explicit and requests video only (`audio: false`); camera/calibration processing stays browser-side. The health client sends only a health request. No camera-frame or microphone-upload route is implemented.
- CORS rejects wildcard/credentialed origins; public backend routes provide health checks. Developer report routes are read-only and unavailable unless a bearer token is configured.
- The Pages artifact exclusions are covered by the repository configuration and related tests. The successful main-branch deployment completed both the allowlisted artifact preparation and upload steps.

## Deployment, pull request, and live-site status

- **Backend hosting:** The Render Blueprint is optional, uses `autoDeploy: false`, and has no verified live service/API URL. The current backend is a health-check foundation, not AI-based ISL recognition or continuous two-way translation. If the optional API is needed, an authorized operator must create and manually deploy the service, verify HTTPS health and exact CORS origin, then configure `SIGNBRIDGE_API_BASE_URL` as a repository variable. Leaving it unset keeps the frontend-only app usable.
- **Release branch push:** Successfully pushed to `origin/codex/signbridge-release-candidate`; remote write access was verified with a noninteractive dry-run before the push.
- **PR #3:** Merged to `main`; merge commit `857d7cd45b81beeb6bfa9b1fc7d52395c556e7dc`.
- **PR #4:** Merged to `main` after its validation workflow passed; it fixes the Pages artifact path and updates the artifact-staging assertion.
- **GitHub Actions:** Main push run [46273942664](https://github.com/varnikakagithapu-alt/w_v_app/actions/runs/46273942664) completed successfully, including validation, artifact preparation, upload, and Pages deployment.
- **Live HTTPS site:** [SignBridge on GitHub Pages](https://varnikakagithapu-alt.github.io/w_v_app/) serves service-worker cache `signbridge-v55`. The manifest, both PWA icons, API client, sign library, and main stylesheet returned HTTP 200. Browser smoke checks confirmed the homepage, one non-duplicated HELLO result with a Drive viewer displaying `Hello.mp4`, Learn ISL navigation, the quiz accepting the correct Clerk answer and advancing to 1/10, and the Practice conversation screen with camera/microphone controls. The saved-signs region rendered. No application JavaScript console errors were observed; the browser logged a GPU-option warning, a Drive preload warning, and an aborted request to a YouTube embed-establishment endpoint while the Drive viewer loaded. Video playback was not manually started in this live smoke check; reuse the separately documented 135-sign playback report.
- **PWA behavior:** Versioned service worker, manifest, and icons are reachable. A fresh install and offline reload were not separately exercised in the live browser.
- **Backend hosting:** The Render Blueprint remains unprovisioned and has `autoDeploy: false`; no public backend URL or health result exists. Render currently requires interactive sign-in. To unblock backend deployment, sign in at [Render Dashboard](https://dashboard.render.com/), authorize the GitHub repository, create the service from `render.yaml`, and complete its first deployment. Then provide/confirm the resulting HTTPS origin so it can be checked against `/api/v1/health`, CORS, and the Pages `SIGNBRIDGE_API_BASE_URL` variable. The frontend remains usable without the optional API and has no localhost production URL.
- **Branch protection:** GitHub reported `main` as `protected: false`; no bypass was used. PRs were merged through GitHub's normal PR merge API after checking state, head SHA, mergeability, and CI.

## Remaining limitations

- Human linguistic ISL validation is pending for all 135 curated entries.
- 62 direct-source playback attempts remain unverified; do not infer their cause.
- Speech recognition/synthesis and camera behavior vary by browser/device. Physical-device and assistive-technology testing remains necessary.
- Offline mode covers the app shell and packaged assets; Google Drive video, dictionary, external models/fonts, and optional backend features require network access.
- The optional FastAPI service does not upload camera/audio data, recognize signs, or translate sentences.
- Render authorization and first service deployment remain outstanding. Live install/offline behavior, actual media playback on a user device, and camera/microphone hardware behavior were not tested in this browser session.

## Rollback

If a later approved release is found defective, use the repository's normal review process to revert the release merge commit on `main` and allow the Pages workflow to redeploy the preceding version. Do not force-push or bypass branch protection. The optional Render Blueprint is not auto-deployed; if a service is later created, roll it back separately through the host's normal deployment controls. Keep the v55 cache namespace and service-worker cleanup scoped to `signbridge-*`.
