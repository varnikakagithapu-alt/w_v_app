# SignBridge safe deployment plan

**Status:** preparation only. No commit, transfer, backend creation, push, merge, or deployment is authorized by this document.

## Stage 1 — Approve the isolated working copy

- **Prerequisites:** Read `RELEASE_READINESS_REVIEW.md`, resolve the high-priority CI dependency issue, decide whether public Pages should include verification tooling, and review the full proposed source diff.
- **Actions:** Owner approves a specific snapshot (branch and commit plus listed working changes); preserve this isolated copy and its unusual files.
- **Verify:** Branch/HEAD and exact approved file list are recorded; clean tests run from declared dependencies; no unexpected or unknown paths are silently omitted.
- **Rollback:** Approval can be withdrawn before transfer; retain the isolated workspace as-is.

## Stage 2 — Review and approve the exact file-transfer manifest

- **Prerequisites:** Stage 1 approval; the path-by-path classifications in `RELEASE_TRANSFER_MANIFEST.md` reviewed.
- **Actions:** Owner explicitly approves each `APPROVED CANDIDATE`; investigate every `REVIEW REQUIRED` path. No wildcard copy.
- **Verify:** An approved source-to-destination list, collision report, and hashes for binary assets are prepared; destination is confirmed as the intended project.
- **Rollback:** Do not start copying if any path or destination is ambiguous. Keep a reversible transfer log and destination backup plan.

## Stage 3 — Transfer only approved files while preserving original project files

- **Prerequisites:** Separate explicit transfer authorization; a verified destination backup and collision plan.
- **Actions:** Copy only individually approved paths; never replace unrelated destination files without an explicit per-path decision. Keep this isolated workspace intact.
- **Verify:** Compare expected paths and hashes, inspect destination Git diff, and confirm no unapproved path changed.
- **Rollback:** Restore only files changed by this transfer from the verified backup or reverse the logged copy; never use a broad reset/clean.

## Stage 4 — Run regression tests in the destination working copy

- **Prerequisites:** Transfer review complete and no unresolved collisions.
- **Actions:** Install the declared frontend/backend test dependencies in a clean environment; run frontend/backend suites, syntax checks, Python compilation, sign audit, and diff checks.
- **Verify:** Backend `httpx` is installed by declared CI/test dependency setup; all checks pass in the same clean dependency configuration used by CI.
- **Rollback:** If checks fail, stop release preparation and fix through reviewed changes; do not mask failures or deploy.

## Stage 5 — Deploy the Python backend separately after explicit authorization

- **Prerequisites:** Explicit authorization to create/use Render resources; approved service name, region/plan, account, and billing/limits review; security review of admin routes.
- **Actions:** Review the Render Blueprint's proposed service, environment, and build/start commands. Keep `autoDeploy: false`; deploy manually only after the proposal is approved. Do not enable the optional verification token unless required.
- **Verify:** Service logs show successful startup; `/api/v1/health` returns expected JSON over valid HTTPS; no secrets appear in logs.
- **Rollback:** Use the host's prior deployment/rollback controls or disable the service; remove no resources without owner approval.

## Stage 6 — Configure the HTTPS production API endpoint

- **Prerequisites:** Stage 5 health endpoint verified and owner-approved frontend/backend origin pairing.
- **Actions:** Set `SIGNBRIDGE_ALLOWED_ORIGINS` to the exact Pages origin (or separately approved custom origin); set repository variable `SIGNBRIDGE_API_BASE_URL` to the public HTTPS API origin only.
- **Verify:** Test valid health request, CORS preflight/origin behavior, TLS, timeout/error handling, and frontend-only behavior when variable is absent. Confirm no localhost value is baked into the production HTML.
- **Rollback:** Clear the API variable to restore frontend-only mode, or restore the last approved value; do not put credentials in this public variable.

## Stage 7 — Deploy the GitHub Pages frontend after explicit authorization

- **Prerequisites:** Clean reviewed branch/PR, all required approvals and branch protections satisfied, CI green on the exact candidate, approved artifact contents, explicit publish authorization.
- **Actions:** Use the normal repository review/merge process. Let the standard Pages workflow publish; do not force-push or bypass protections. Confirm the artifact excludes developer tools unless their public release was explicitly approved.
- **Verify:** Workflow completes successfully; inspect the deployed HTML, asset paths, manifest, worker version, API config, content type, and release commit.
- **Rollback:** Revert through the normal reviewed commit/PR process and let the standard workflow publish the revert; preserve deployment logs and the prior known-good commit.

## Stage 8 — Test the live website on desktop and mobile

- **Prerequisites:** Stage 7 completed; test URLs and devices/browsers available.
- **Actions:** Test desktop and actual mobile browser layouts, navigation, search, unknown-word fallback, favorites, Learn, Practice, quizzes, keyboard use, focus, and error paths. Check console/network failures.
- **Verify:** Record device, browser, viewport, commit, and results. Distinguish emulation from physical-device checks.
- **Rollback:** If a release-blocking defect appears, stop promotion and use the approved rollback path; do not state fixed until re-tested.

## Stage 9 — Verify PWA installation, offline behavior, sign search, and video playback

- **Prerequisites:** Live HTTPS release candidate and supported browser/device.
- **Actions:** Install from the deployed origin; verify `/w_v_app/` scope, worker activation, online-to-offline reload, offline limitations, recovery after reconnection, searches/fallbacks, and embedded/external video behavior.
- **Verify:** Record install prompt/result, cache version, offline/reconnect observations, network errors, and per-entry playback evidence. Iframe load or HTTP 200 alone is not playback evidence. Keep direct-source and in-app results separate; obtain qualified ISL semantic review before accuracy claims.
- **Rollback:** If install, cache, or core workflow fails, stop promotion and publish a reviewed revert; clear only the SignBridge cache during troubleshooting.

## Stage 10 — Prepare and exercise a rollback plan

- **Prerequisites:** Named release owner, known-good prior frontend commit and (if applicable) backend revision, access to deployment controls, data/config inventory.
- **Actions:** Document responsible person, trigger thresholds, rollback commands through normal tooling, API compatibility expectations, and communication steps. Backend schema/data are currently minimal, but verify actual deployed state before rollback.
- **Verify:** Conduct a non-destructive tabletop walkthrough; confirm the prior artifact/revision is available and the rollback does not require force-pushing.
- **Rollback:** If deployment worsens service, stop new releases, restore the last approved frontend/backend revisions using platform/repository history, verify health and core user flows, then investigate separately.

## Approval gate

The current candidate is **not ready**: CI dependency wiring and artifact exclusions have been updated in this worktree but need a clean hosted workflow run and artifact inspection; the branch is divergent/dirty with a service-worker merge conflict; and live HTTPS, device, and human review gates are still outstanding. Stop here until the owner explicitly authorizes the next stage. This plan does not authorize deployment.

## Follow-up status — 2026-11-29

- The workflow now installs `backend/requirements-test.txt`, which includes runtime requirements plus `httpx`; production `backend/requirements.txt` remains free of test/browser packages. Local backend tests passed using this approach, but a clean temporary install could not reach pypi.org in this network-restricted environment, and hosted CI has not run. Require a green clean Actions run before Stage 1 approval.
- The Pages artifact now excludes the static verification dashboard, its scripts/styles, generated audit CSV/JSON, and two obsolete unreferenced manifest/icon files. It retains app runtime assets and a public source-details document whose audit section now explains evidence limits without linking to excluded reports. Original source and generated report files remain in the repository.
- Read-only comparison shows the branch's two ahead commits and origin's three commits carry equivalent duplicate-lookup/module-test/restoration content; the only clean-tree file difference is `service-worker.js` line endings. `git merge-tree` nevertheless reports a conflict in that file because both histories edited it. The working tree is also substantially modified/untracked and must not be integrated by blindly merging or rebasing.
- Recommended future integration: after separate authorization, use a review branch/PR based on current main, preserve the entire isolated diff/untracked inventory, manually reconcile the service worker to the v55 app-shell and prefix-scoped cache policy, and verify the final tree with clean CI. A malformed Codex checkpoint ref also needs repository-metadata investigation before graph-wide operations.
- Remaining gates: clean CI install/hosted run, branch integration/review, human ISL and assistive-technology checks, physical-device tests, and deployed HTTPS/PWA/backend verification. This document still does not authorize any transfer, commit, push, merge, or deployment.

- The frontend regression check now protects the requirements split and the Pages dashboard/report exclusions. A passing local test verifies the workflow text and patterns, not the artifact produced by GitHub Actions; inspect that artifact after the next authorized run.

## Local artifact and branch review follow-up — 2026-11-29

A 49-file Pages artifact simulation was built and inspected in memory only (7,723,519 bytes). It includes the current v55 service worker, app shell, all 135 sign IDs, runtime scripts/styles, 26 fingerspelling images, both current icons, source-details page, and existing animation directory. Verification dashboard/scripts/styles and generated audit CSV/JSON plus obsolete manifest/icon are excluded; no backend verification API/docs or other generated reports are selected. Static checks found no explicit localhost API URL, local absolute path, or credential assignment matching the tested patterns. This does not substitute for inspecting the actual GitHub upload artifact.

No GitHub CLI or connected GitHub action tool was available, so hosted runs could not be checked. Clean pip install also remains untested due network restrictions; local backend tests passed under the new test requirements in the existing venv.

Read-only graph review identifies the two ahead and three behind commits; origin/main already contains the duplicate lookup/module identity and homepage/practice restoration content. A merge-tree dry run reports a service-worker conflict (historical v39 line-ending edits). Keep current v55 app shell and prefix-scoped cache cleanup during any later reviewed integration. No merge/rebase is recommended while the worktree is dirty. A malformed/unreadable Codex checkpoint ref and inaccessible `.pytest_cache/` remain unchanged.

Before transfer: obtain a clean hosted workflow run and inspect its uploaded artifact; resolve the branch graph using a dedicated review branch/PR and manually reconcile the v55 worker; review the full path manifest and human/device gates. No public deployment until those checks pass and separate authorization is given.
