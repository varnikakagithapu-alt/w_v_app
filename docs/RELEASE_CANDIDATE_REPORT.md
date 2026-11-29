# SignBridge release candidate report

## Release identity

- **Starting `origin/main` SHA:** `cc9975854e4e7e92760b492b148f8fc113bcea82`
- **Release branch:** `codex/signbridge-release-candidate`
- **Release workspace:** `C:\Users\VARNIKA0926\Documents\Codex\2026-10-20\https-varnikakagithapu-alt-github-io-w\work\signbridge-release-candidate`
- **Branch base:** Clean checkout of the freshly fetched and independently checked `origin/main`. The source workspace, original project, and backup were not modified.
- **Release commit SHA:** `f7d38db3139389abb3dc2286c07971997c3d129f` (release implementation; a follow-up report-only commit may update deployment status).

## Integrated changes

Applied the reviewed source-workspace patch to the matching upstream base, preserving upstream changes rather than copying whole tracked files. Added the reviewed, classified backend, frontend modules, tests, documentation, sign-audit evidence, and PWA icon assets. Excluded the unidentified root file and generated Python bytecode.

- Preserved all 135 curated sign entries and their original Google Drive IDs; added source attribution and the reviewed lookup/video helpers.
- Integrated duplicate-result and module-loading fixes, text-to-speech, speech-to-text, phrases, saved signs, lessons/quizzes, practice, camera/calibration, and local sign-recording flows.
- Integrated service-worker v55 app-shell/offline behavior, scoped old-cache cleanup, fingerspelling precache, manifest icons, and Pages-subpath-safe paths.
- Added the FastAPI health-check foundation, optional HTTPS API configuration, protected developer verification routes/tools, declared backend test requirements, and CI checks.
- Split CI validation from deployment: pull requests to `main` run read-only frontend/backend checks; Pages deployment remains limited to `main` pushes or manual dispatch. Concurrency is scoped to the workflow/ref so separate PR checks do not cancel one another.
- The Pages workflow allowlists the app and source-attribution documentation while excluding the developer verification dashboard/scripts, generated audit reports, obsolete assets, backend, tests, and tools.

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
- The Pages artifact exclusions are covered by the repository configuration and related tests; remote artifact contents still require confirmation from the GitHub Actions run.

## Deployment, pull request, and live-site status

- **Backend hosting:** The Render Blueprint is optional, uses `autoDeploy: false`, and has no verified live service/API URL. The current backend is a health-check foundation, not AI-based ISL recognition or continuous two-way translation. If the optional API is needed, an authorized operator must create and manually deploy the service, verify HTTPS health and exact CORS origin, then configure `SIGNBRIDGE_API_BASE_URL` as a repository variable. Leaving it unset keeps the frontend-only app usable.
- **Release branch push:** Successfully pushed to `origin/codex/signbridge-release-candidate`; remote write access was verified with a noninteractive dry-run before the push.
- **Pull request:** Not created. The integrated browser session is signed out, and no GitHub PR-creation write operation is available in this environment. Create the PR targeting `main` at https://github.com/varnikakagithapu-alt/w_v_app/pull/new/codex/signbridge-release-candidate after signing in through GitHub.
- **GitHub Actions:** No release PR checks have run because no PR exists yet. The workflow now triggers read-only validation on PRs to `main` and restricts deployment to `main` pushes or manual dispatch. Hosted clean CI and Pages artifact contents remain unverified.
- **Branch protection:** GitHub reports `main` as `protected: false`; repository rulesets were not inspected. Require the `validate` job to pass and confirm applicable review/protection requirements before any merge.
- **Merge/deployment:** No merge or deployment performed. Do not merge until required repository checks pass and normal review/protection requirements permit it.
- **Live HTTPS site:** The public URL is reachable, but the currently served service worker and manifest still identify the older v39 app. No claim is made that this release is live. Post-release interactive checks for search, videos, lessons, practice, favourites, installation, and offline behavior remain pending a successful Pages deployment.

## Remaining limitations

- Human linguistic ISL validation is pending for all 135 curated entries.
- 62 direct-source playback attempts remain unverified; do not infer their cause.
- Speech recognition/synthesis and camera behavior vary by browser/device. Physical-device and assistive-technology testing remains necessary.
- Offline mode covers the app shell and packaged assets; Google Drive video, dictionary, external models/fonts, and optional backend features require network access.
- The optional FastAPI service does not upload camera/audio data, recognize signs, or translate sentences.
- Pull request review, hosted CI, branch-protection approval, merge, Pages deployment, and post-deployment browser/PWA verification remain outstanding.

## Rollback

If a later approved release is found defective, use the repository's normal review process to revert the release merge commit on `main` and allow the Pages workflow to redeploy the preceding version. Do not force-push or bypass branch protection. The optional Render Blueprint is not auto-deployed; if a service is later created, roll it back separately through the host's normal deployment controls. Keep the v55 cache namespace and service-worker cleanup scoped to `signbridge-*`.
