# SignBridge release transfer manifest

**Status:** inventory only; no files are authorized or transferred by this document. Paths are relative to the isolated workspace. Generated/ignored environment directories are identified separately below.

| Relative path | Git status | Purpose / category | Production / developer-only / test / doc / generated | Transfer classification and notes |
|---|---|---|---|---|
| `.github/workflows/deploy-pages.yml` | M | GitHub Pages CI and deploy workflow | Production deployment configuration | **REVIEW REQUIRED** — Workflow now installs backend/requirements-test.txt (runtime requirements plus httpx); backend/requirements-verification.txt layers Playwright/pytest on top. Hosted clean CI remains unverified because local network blocked a clean pip install. Public artifact now excludes developer verification UI/data and obsolete manifest/icon. |
| `README.md` | M | Developer/project documentation | Documentation | **NOT REQUIRED FOR DEPLOYMENT** — Useful repository docs; not required in the site artifact. |
| `assets/scripts/app.js` | M | SignBridge runtime module, app shell, or style | Production frontend | **APPROVED CANDIDATE** — Candidate for production after source review, dependency checks, and destination regression tests. |
| `assets/scripts/calibration-store.js` | M | SignBridge runtime module, app shell, or style | Production frontend | **APPROVED CANDIDATE** — Candidate for production after source review, dependency checks, and destination regression tests. |
| `assets/scripts/hand-recognition.js` | M | SignBridge runtime module, app shell, or style | Production frontend | **APPROVED CANDIDATE** — Candidate for production after source review, dependency checks, and destination regression tests. |
| `assets/scripts/learning.js` | M | SignBridge runtime module, app shell, or style | Production frontend | **APPROVED CANDIDATE** — Candidate for production after source review, dependency checks, and destination regression tests. |
| `assets/scripts/practice.js` | M | SignBridge runtime module, app shell, or style | Production frontend | **APPROVED CANDIDATE** — Candidate for production after source review, dependency checks, and destination regression tests. |
| `assets/scripts/sign-library.js` | M | SignBridge runtime module, app shell, or style | Production frontend | **APPROVED CANDIDATE** — Candidate for production after source review, dependency checks, and destination regression tests. |
| `assets/scripts/sign-lookup.js` | M | SignBridge runtime module, app shell, or style | Production frontend | **APPROVED CANDIDATE** — Candidate for production after source review, dependency checks, and destination regression tests. |
| `assets/scripts/sign-render.js` | M | SignBridge runtime module, app shell, or style | Production frontend | **APPROVED CANDIDATE** — Candidate for production after source review, dependency checks, and destination regression tests. |
| `assets/styles/main.css` | M | SignBridge runtime module, app shell, or style | Production frontend | **APPROVED CANDIDATE** — Candidate for production after source review, dependency checks, and destination regression tests. |
| `docs/SIGN_RECOGNITION.md` | M | Project, release, human-review, or deployment documentation | Documentation | **NOT REQUIRED FOR DEPLOYMENT** — Retain in repository if approved; Pages only needs expressly selected public documents. |
| `docs/SIGN_SOURCES.md` | M | Public source attribution and evidence-limit notes linked from the app | Documentation | **APPROVED CANDIDATE** — Included by the Pages allowlist; generated report links were removed so it does not point to excluded files. |
| `index.html` | M | SignBridge runtime module, app shell, or style | Production frontend | **APPROVED CANDIDATE** — Candidate for production after source review, dependency checks, and destination regression tests. |
| `manifest.json` | M | SignBridge runtime module, app shell, or style | Production frontend | **APPROVED CANDIDATE** — Candidate for production after source review, dependency checks, and destination regression tests. |
| `service-worker.js` | M | SignBridge runtime module, app shell, or style | Production frontend | **APPROVED CANDIDATE** — Candidate for production after source review, dependency checks, and destination regression tests. |
| `tests/module-identity.test.js` | M | Automated regression tests | Test | **NOT REQUIRED FOR DEPLOYMENT** — Keep for repository/CI review; frontend and backend test dependencies must be declared in clean CI. |
| `assets/icons/app-icon-192.png` | ?? | PWA icon assets | Production frontend asset | **APPROVED CANDIDATE** — PNG dimensions are covered by tests; copy only with manifest references. |
| `assets/icons/app-icon-512.png` | ?? | PWA icon assets | Production frontend asset | **APPROVED CANDIDATE** — PNG dimensions are covered by tests; copy only with manifest references. |
| `assets/scripts/api-client.js` | ?? | SignBridge runtime module, app shell, or style | Production frontend | **APPROVED CANDIDATE** — Candidate for production after source review, dependency checks, and destination regression tests. |
| `assets/scripts/camera-controller.js` | ?? | SignBridge runtime module, app shell, or style | Production frontend | **APPROVED CANDIDATE** — Candidate for production after source review, dependency checks, and destination regression tests. |
| `assets/scripts/library-audit.js` | ?? | Developer sign-audit dashboard | Developer-only UI/scripts | **NOT REQUIRED FOR DEPLOYMENT** — Excluded from Pages artifact; retained in repository for developer QA. |
| `assets/scripts/library-verification.js` | ?? | Developer sign-audit dashboard | Developer-only UI/scripts | **NOT REQUIRED FOR DEPLOYMENT** — Excluded from Pages artifact; retained in repository for developer QA. |
| `assets/scripts/video-source.js` | ?? | SignBridge runtime module, app shell, or style | Production frontend | **APPROVED CANDIDATE** — Candidate for production after source review, dependency checks, and destination regression tests. |
| `assets/styles/library-verification.css` | ?? | Developer sign-audit dashboard | Developer-only UI/scripts | **NOT REQUIRED FOR DEPLOYMENT** — Excluded from Pages artifact; retained in repository for developer QA. |
| `backend/.gitignore` | ?? | Existing application source or configuration | Production candidate | **APPROVED CANDIDATE** — Review against current project before copying; preserve destination files and verify path/hash. |
| `backend/README.md` | ?? | Developer/project documentation | Documentation | **NOT REQUIRED FOR DEPLOYMENT** — Useful repository docs; not required in the site artifact. |
| `backend/app/__init__.py` | ?? | Health API runtime / host configuration | Production backend/config | **REVIEW REQUIRED** — Blueprint has autoDeploy=false; health API is optional. Review service proposal, CORS and environment before transferring or creating a service. |
| `backend/app/config.py` | ?? | Health API runtime / host configuration | Production backend/config | **REVIEW REQUIRED** — Blueprint has autoDeploy=false; health API is optional. Review service proposal, CORS and environment before transferring or creating a service. |
| `backend/app/main.py` | ?? | Health API runtime / host configuration | Production backend/config | **REVIEW REQUIRED** — Blueprint has autoDeploy=false; health API is optional. Review service proposal, CORS and environment before transferring or creating a service. |
| `backend/app/verification/__init__.py` | ?? | Optional local verification and token-gated report API | Developer/admin backend | **REVIEW REQUIRED** — Not needed for public app runtime. Routes are read-only and token-gated, but review whether package/routes belong in production. |
| `backend/app/verification/__main__.py` | ?? | Optional local verification and token-gated report API | Developer/admin backend | **REVIEW REQUIRED** — Not needed for public app runtime. Routes are read-only and token-gated, but review whether package/routes belong in production. |
| `backend/app/verification/api.py` | ?? | Optional local verification and token-gated report API | Developer/admin backend | **REVIEW REQUIRED** — Not needed for public app runtime. Routes are read-only and token-gated, but review whether package/routes belong in production. |
| `backend/app/verification/library.py` | ?? | Optional local verification and token-gated report API | Developer/admin backend | **REVIEW REQUIRED** — Not needed for public app runtime. Routes are read-only and token-gated, but review whether package/routes belong in production. |
| `backend/app/verification/reports.py` | ?? | Optional local verification and token-gated report API | Developer/admin backend | **REVIEW REQUIRED** — Not needed for public app runtime. Routes are read-only and token-gated, but review whether package/routes belong in production. |
| `backend/app/verification/reports/sign-library-python-verification-latest.csv` | ?? | Generated local QA report files | Generated report | **NOT REQUIRED FOR DEPLOYMENT** — Contains locally generated playback evidence and application URL; not required by deployed API. Admin routes are token-gated. |
| `backend/app/verification/reports/sign-library-python-verification-latest.json` | ?? | Generated local QA report files | Generated report | **NOT REQUIRED FOR DEPLOYMENT** — Contains locally generated playback evidence and application URL; not required by deployed API. Admin routes are token-gated. |
| `backend/app/verification/runner.py` | ?? | Optional local verification and token-gated report API | Developer/admin backend | **REVIEW REQUIRED** — Not needed for public app runtime. Routes are read-only and token-gated, but review whether package/routes belong in production. |
| `backend/requirements-test.txt` | ?? | CI/backend unit-test dependencies: runtime requirements plus httpx | Test dependency manifest | **NOT REQUIRED FOR DEPLOYMENT** — Used by Pages CI before backend unittest; does not add dev packages to runtime requirements. Clean network install remains unverified. |
| `backend/requirements-verification.txt` | ?? | Optional local browser-verification dependencies layered on test requirements | Developer dependency manifest | **NOT REQUIRED FOR DEPLOYMENT** — Adds Playwright and pytest; not installed by Render runtime. |
| `backend/requirements.txt` | ?? | Health API runtime / host configuration | Production backend/config | **REVIEW REQUIRED** — Blueprint has autoDeploy=false; health API is optional. Review service proposal, CORS and environment before transferring or creating a service. |
| `backend/tests/test_config.py` | ?? | Automated regression tests | Test | **NOT REQUIRED FOR DEPLOYMENT** — Keep for repository/CI review; frontend and backend test dependencies must be declared in clean CI. |
| `backend/tests/test_deployment_config.py` | ?? | Automated regression tests | Test | **NOT REQUIRED FOR DEPLOYMENT** — Keep for repository/CI review; frontend and backend test dependencies must be declared in clean CI. |
| `backend/tests/test_health.py` | ?? | Automated regression tests | Test | **NOT REQUIRED FOR DEPLOYMENT** — Keep for repository/CI review; frontend and backend test dependencies must be declared in clean CI. |
| `backend/tests/test_verification.py` | ?? | Automated regression tests | Test | **NOT REQUIRED FOR DEPLOYMENT** — Keep for repository/CI review; frontend and backend test dependencies must be declared in clean CI. |
| `docs/ACCESSIBILITY_HUMAN_TESTS.md` | ?? | Project, release, human-review, or deployment documentation | Documentation | **NOT REQUIRED FOR DEPLOYMENT** — Retain in repository if approved; Pages only needs expressly selected public documents. |
| `docs/ISL_HUMAN_REVIEW_GUIDE.md` | ?? | Project, release, human-review, or deployment documentation | Documentation | **NOT REQUIRED FOR DEPLOYMENT** — Retain in repository if approved; Pages only needs expressly selected public documents. |
| `docs/PRODUCTION_DEPLOYMENT_CHECKLIST.md` | ?? | Project, release, human-review, or deployment documentation | Documentation | **NOT REQUIRED FOR DEPLOYMENT** — Retain in repository if approved; Pages only needs expressly selected public documents. |
| `docs/PRODUCT_UPGRADE_CHECKLIST.md` | ?? | Project, release, human-review, or deployment documentation | Documentation | **NOT REQUIRED FOR DEPLOYMENT** — Retain in repository if approved; Pages only needs expressly selected public documents. |
| `docs/PYTHON_SIGN_VERIFICATION.md` | ?? | Project, release, human-review, or deployment documentation | Documentation | **NOT REQUIRED FOR DEPLOYMENT** — Retain in repository if approved; Pages only needs expressly selected public documents. |
| `docs/RELEASE_READINESS_REVIEW.md` | ?? | Project, release, human-review, or deployment documentation | Documentation | **NOT REQUIRED FOR DEPLOYMENT** — Retain in repository if approved; Pages only needs expressly selected public documents. |
| `docs/RELEASE_TRANSFER_MANIFEST.md` | ?? | Project, release, human-review, or deployment documentation | Documentation | **NOT REQUIRED FOR DEPLOYMENT** — Retain in repository if approved; Pages only needs expressly selected public documents. |
| `docs/SAFE_DEPLOYMENT_PLAN.md` | ?? | Project, release, human-review, or deployment documentation | Documentation | **NOT REQUIRED FOR DEPLOYMENT** — Retain in repository if approved; Pages only needs expressly selected public documents. |
| `docs/SPEECH_DEVICE_TESTS.md` | ?? | Project, release, human-review, or deployment documentation | Documentation | **NOT REQUIRED FOR DEPLOYMENT** — Retain in repository if approved; Pages only needs expressly selected public documents. |
| `docs/isl-human-review-sheet-2026-11-29.csv` | ?? | Machine-generated sign audit, playback evidence, or review sheet | Generated report/data | **NOT REQUIRED FOR DEPLOYMENT** — Generated QA evidence retained in repository and excluded from the Pages artifact; does not establish semantic accuracy. |
| `docs/sign-library-audit.csv` | ?? | Machine-generated sign audit, playback evidence, or review sheet | Generated report/data | **NOT REQUIRED FOR DEPLOYMENT** — Generated QA evidence retained in repository and excluded from the Pages artifact; does not establish semantic accuracy. |
| `docs/sign-library-audit.json` | ?? | Machine-generated sign audit, playback evidence, or review sheet | Generated report/data | **NOT REQUIRED FOR DEPLOYMENT** — Generated QA evidence retained in repository and excluded from the Pages artifact; does not establish semantic accuracy. |
| `docs/sign-library-playback-qa-2026-11-29.csv` | ?? | Machine-generated sign audit, playback evidence, or review sheet | Generated report/data | **NOT REQUIRED FOR DEPLOYMENT** — Generated QA evidence retained in repository and excluded from the Pages artifact; does not establish semantic accuracy. |
| `docs/sign-library-playback-qa-2026-11-29.json` | ?? | Machine-generated sign audit, playback evidence, or review sheet | Generated report/data | **NOT REQUIRED FOR DEPLOYMENT** — Generated QA evidence retained in repository and excluded from the Pages artifact; does not establish semantic accuracy. |
| `docs/sign-library-python-verification-latest.csv` | ?? | Machine-generated sign audit, playback evidence, or review sheet | Generated report/data | **NOT REQUIRED FOR DEPLOYMENT** — Generated QA evidence retained in repository and excluded from the Pages artifact; does not establish semantic accuracy. |
| `docs/sign-library-python-verification-latest.json` | ?? | Machine-generated sign audit, playback evidence, or review sheet | Generated report/data | **NOT REQUIRED FOR DEPLOYMENT** — Generated QA evidence retained in repository and excluded from the Pages artifact; does not establish semantic accuracy. |
| `ersVARNIKA0926w_v_app status` | ?? | Unknown untracked file (3,911 bytes; filename contains U+F0A2) | Unclassified | **REVIEW REQUIRED** — Purpose not established; contents intentionally not inspected. Preserve in place; do not transfer until owner identifies it. |
| `library-verification.html` | ?? | Developer sign-audit dashboard | Developer-only UI/scripts | **NOT REQUIRED FOR DEPLOYMENT** — Excluded from Pages artifact; retained in repository for developer QA. |
| `render.yaml` | ?? | Health API runtime / host configuration | Production backend/config | **REVIEW REQUIRED** — Blueprint has autoDeploy=false; health API is optional. Review service proposal, CORS and environment before transferring or creating a service. |
| `tests/accessibility-contrast.test.cjs` | ?? | Automated regression tests | Test | **NOT REQUIRED FOR DEPLOYMENT** — Keep for repository/CI review; frontend and backend test dependencies must be declared in clean CI. |
| `tests/api-client.test.cjs` | ?? | Automated regression tests | Test | **NOT REQUIRED FOR DEPLOYMENT** — Keep for repository/CI review; frontend and backend test dependencies must be declared in clean CI. |
| `tests/calibration-flow.test.cjs` | ?? | Automated regression tests | Test | **NOT REQUIRED FOR DEPLOYMENT** — Keep for repository/CI review; frontend and backend test dependencies must be declared in clean CI. |
| `tests/calibration-store.test.cjs` | ?? | Automated regression tests | Test | **NOT REQUIRED FOR DEPLOYMENT** — Keep for repository/CI review; frontend and backend test dependencies must be declared in clean CI. |
| `tests/camera-controller.test.cjs` | ?? | Automated regression tests | Test | **NOT REQUIRED FOR DEPLOYMENT** — Keep for repository/CI review; frontend and backend test dependencies must be declared in clean CI. |
| `tests/hand-recognition.test.cjs` | ?? | Automated regression tests | Test | **NOT REQUIRED FOR DEPLOYMENT** — Keep for repository/CI review; frontend and backend test dependencies must be declared in clean CI. |
| `tests/human-review-artifacts.test.cjs` | ?? | Automated regression tests | Test | **NOT REQUIRED FOR DEPLOYMENT** — Keep for repository/CI review; frontend and backend test dependencies must be declared in clean CI. |
| `tests/library-audit.test.cjs` | ?? | Automated regression tests | Test | **NOT REQUIRED FOR DEPLOYMENT** — Keep for repository/CI review; frontend and backend test dependencies must be declared in clean CI. |
| `tests/library-verification.test.cjs` | ?? | Automated regression tests | Test | **NOT REQUIRED FOR DEPLOYMENT** — Keep for repository/CI review; frontend and backend test dependencies must be declared in clean CI. |
| `tests/manifest.test.cjs` | ?? | Automated regression tests | Test | **NOT REQUIRED FOR DEPLOYMENT** — Keep for repository/CI review; frontend and backend test dependencies must be declared in clean CI. |
| `tests/practice-flow.test.cjs` | ?? | Automated regression tests | Test | **NOT REQUIRED FOR DEPLOYMENT** — Keep for repository/CI review; frontend and backend test dependencies must be declared in clean CI. |
| `tests/service-worker.test.cjs` | ?? | Automated regression tests | Test | **NOT REQUIRED FOR DEPLOYMENT** — Keep for repository/CI review; frontend and backend test dependencies must be declared in clean CI. |
| `tests/sign-library-report.test.cjs` | ?? | Automated regression tests | Test | **NOT REQUIRED FOR DEPLOYMENT** — Keep for repository/CI review; frontend and backend test dependencies must be declared in clean CI. |
| `tests/sign-lookup.test.cjs` | ?? | Automated regression tests | Test | **NOT REQUIRED FOR DEPLOYMENT** — Keep for repository/CI review; frontend and backend test dependencies must be declared in clean CI. |
| `tests/speech-output.test.cjs` | ?? | Automated regression tests | Test | **NOT REQUIRED FOR DEPLOYMENT** — Keep for repository/CI review; frontend and backend test dependencies must be declared in clean CI. |
| `tests/video-source.test.cjs` | ?? | Automated regression tests | Test | **NOT REQUIRED FOR DEPLOYMENT** — Keep for repository/CI review; frontend and backend test dependencies must be declared in clean CI. |
| `tools/__pycache__/configure_api_base.cpython-314.pyc` | ?? | Generated Python bytecode | Generated temporary artifact | **DO NOT TRANSFER** — Recreatable runtime cache; exclude from project transfer. |
| `tools/audit_sign_library.cjs` | ?? | Local API configuration / audit report utilities | Developer tooling | **NOT REQUIRED FOR DEPLOYMENT** — Not required by deployed app artifact; inspect before using in CI. |
| `tools/configure_api_base.py` | ?? | Local API configuration / audit report utilities | Developer tooling | **NOT REQUIRED FOR DEPLOYMENT** — Not required by deployed app artifact; inspect before using in CI. |
| `tools/prepare_human_review_artifacts.cjs` | ?? | Local API configuration / audit report utilities | Developer tooling | **NOT REQUIRED FOR DEPLOYMENT** — Not required by deployed app artifact; inspect before using in CI. |

## Non-Git or inaccessible workspace artifacts

| Path | Observed state | Classification |
|---|---|---|
| `.pytest_cache/` | Root directory exists; Git reports permission denied while scanning; ACL/content could not be inspected. | **DO NOT TRANSFER** — ignored generated cache; access limitation remains, and no cleanup was attempted. |
| `backend/.venv/` | Existing local virtual environment; ignored, not in Git-visible file inventory. | **DO NOT TRANSFER** — recreate from approved dependency manifests. |

### Artifact-only paths inspected (tracked but not modified)

| Relative path | Artifact status | Reason |
|---|---|---|
| `assets/styles/manifest.json` | Excluded | Obsolete root-scoped manifest not linked by the current page. |
| `assets/icons/app-icon.png` | Excluded | Only referenced by the obsolete manifest; current page/manifest/worker use the 192px and 512px icons. |

### Inventory counts

Current Git-visible inventory: 17 modified tracked paths and 67 untracked paths, including the three documents created for this review. This inventory does not authorize copying any path. The original checkout and backup contents were not examined. No transfer should overwrite destination content.


## Workflow artifact and divergence update — 2026-11-29

- Pages now excludes library-verification.html; assets/scripts/library-audit.js and library-verification.js; assets/styles/library-verification.css and obsolete manifest.json; assets/icons/app-icon.png; and docs/sign-library-audit.csv/json. The allowlist does not include backend code or other generated docs/ reports. docs/SIGN_SOURCES.md remains included and now describes evidence limits without links to excluded reports. Runtime app shell files remain candidates; five legacy animations/*.glb remain included although no current HTML/JS reference was found.
- No verification reports were deleted; source/audit scripts and report files remain in this workspace/repository for development use.
- Branch status is still 2 commits ahead / 3 behind. Local ahead: bd76774 duplicate-handler fix, d62ff44 module-identity test. Origin side: 05d41be duplicate-handler fix, d4f30bd module-identity test, cc99758 homepage/practice restoration. The clean tree differs only in service-worker end-of-line representation; merge-tree still reports a service-worker conflict. Keep v55 working-tree service-worker changes for any later reviewed reconciliation; no integration performed.
- git log --all reports a bad Codex checkpoint object ref; it was not repaired or removed. Investigate before later graph-wide Git operations.




Additional regression coverage: `tests/api-client.test.cjs` now checks the CI test requirements split, confirms runtime requirements omit test/browser dependencies, and asserts the Pages artifact exclusions. This is repository code/test coverage; it does not prove the hosted Pages artifact was built.

## In-memory Pages artifact inspection — 2026-11-29

| Result | Detail |
|---|---|
| Simulated artifact | 49 files; 7,723,519 compressed bytes; constructed/read in memory only, no artifact file saved. |
| Included app resources | `index.html`, `manifest.json`, v55 `service-worker.js`, runtime scripts/styles, current 192/512 icons, all 26 fingerspelling images, 135 unique sign-library Drive IDs, `docs/SIGN_SOURCES.md`, and five legacy `animations/*.glb` files. Video media remains external. |
| Excluded developer material | `library-verification.html`; `assets/scripts/library-audit.js`; `assets/scripts/library-verification.js`; `assets/styles/library-verification.css`; `docs/sign-library-audit.csv`; `docs/sign-library-audit.json`; backend code/docs/reports (not selected by allowlist). |
| Excluded obsolete files | `assets/styles/manifest.json` and `assets/icons/app-icon.png`; current manifest and worker use the 192/512 icons. |
| Content scan | No match for tested credential-assignment patterns, local absolute paths, or explicit localhost/loopback API URLs. Targeted scan only, not formal secret scanner. |
| Hosted status | Not checked: GitHub CLI/integration unavailable; no workflow run or uploaded artifact inspected. |

Required service-worker references (15 literal resources plus generated alphabet images) were present; cache version is `signbridge-v55`. No required ordinary app feature was found excluded. Dynamic Drive videos are referenced by IDs and are not copied into this static artifact.

Branch recommendation: current local refs show ahead `bd76774`, `d62ff44`; behind `05d41be`, `d4f30bd`, `cc99758`; common base `edfb537`. A read-only merge-tree reports a service-worker conflict. The final clean tree difference is only the v39 worker's line-ending representation, while the current dirty worker is v55. Preserve v55's app shell and `signbridge-`-only cache cleanup in a dedicated, reviewed integration. Do not merge/rebase this dirty branch.

Repository warnings remain: a Codex checkpoint ref path is rejected by `git show-ref`/`git log --all` and could not be reliably stat'ed; `.pytest_cache/` ACL/content remain inaccessible (`icacls`: Access is denied). No repair/deletion was attempted.
