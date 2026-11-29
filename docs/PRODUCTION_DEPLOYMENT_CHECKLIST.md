# SignBridge production deployment checklist

**No deployment was performed.** This document is a preparation checklist, not deployment authorization.

## Configuration review

- **PASS - code inspection** - `render.yaml` defines the FastAPI service under `backend/`, uses `$PORT`, checks `/api/v1/health`, and sets `autoDeploy: false`.
- **PASS - code inspection** - The backend rejects unsafe CORS origins and the Blueprint permits the GitHub Pages origin `https://varnikakagithapu-alt.github.io`. If Pages is moved to a custom origin, update CORS to that exact origin.
- **PASS - code inspection** - `index.html` contains an empty API-base placeholder. The Pages workflow injects the optional `SIGNBRIDGE_API_BASE_URL` repository variable only after validation as a public HTTPS origin without credentials, path, query, or fragment. No localhost API URL is committed as production configuration.
- **PASS - code inspection** - The Pages workflow runs frontend tests, JavaScript syntax checks, backend tests, configures Pages, uploads the approved frontend paths, and deploys on `main` pushes or manual workflow dispatch. It does not deploy the Render Blueprint.
- **PASS - code inspection** - Manifest startup/scope, assets, and service-worker registration use project-relative paths for the `/w_v_app/` Pages subpath. Current app-shell cache is `signbridge-v55`.
- **BLOCKED** - No production Render service/API URL or GitHub repository variable has been configured or verified in the live accounts.

## Before any authorized release

- **NOT TESTED** - Create/inspect the Render service from the Blueprint using an authorized account. Confirm build/start commands, free-plan limits, runtime logs, and manual deploy settings.
- **NOT TESTED** - Confirm Render environment `SIGNBRIDGE_ALLOWED_ORIGINS` contains the exact Pages origin (no path or wildcard). Add any approved custom origin explicitly.
- **NOT TESTED** - After a manual Render deployment, open `https://<approved-api-host>/api/v1/health`; verify HTTPS, expected JSON, certificate, and response. Do not use a localhost URL.
- **NOT TESTED** - Set the repository Actions variable `SIGNBRIDGE_API_BASE_URL` to the public HTTPS API origin. Keep credentials/tokens in the service's secret manager; never place them in source or chat.
- **NOT TESTED** - Review and approve the code through the repository's required review process. Only an authorized owner should merge to `main` or manually run the Pages workflow.
- **NOT TESTED** - Wait for the Pages Actions run to finish successfully. Confirm artifact contents, Pages URL, project subpath, response body/content type, current release/cache version, manifest, icon URLs, and source links. HTTP 200 alone is not deployment verification.
- **NOT TESTED** - On the deployed HTTPS site, test backend connection in the app and inspect browser requests for CORS, mixed-content, TLS, timeout, and health-response errors. Confirm that an absent API variable leaves frontend-only use clear and functional.

## Deployed PWA checks

- **NOT TESTED** - Inspect the deployed manifest and installability in a supported browser, then install on an actual phone. Desktop emulation does not prove a phone install flow.
- **NOT TESTED** - Confirm the `signbridge-v55` worker activates under `/w_v_app/`, the shell assets resolve below that base path, and cache activation deletes only old cache keys beginning `signbridge-`.
- **NOT TESTED** - Load the site online, go offline, reload, and use the cached app shell. Confirm expected limitations: Google Drive videos, official dictionary pages, Google Fonts, backend requests, and the MediaPipe model require network access.
- **NOT TESTED** - Restore connectivity, reload, confirm normal recovery/update behavior, and verify unrelated same-origin app caches remain untouched.

## Authorization gate

- **BLOCKED** - Public release requires explicit owner authorization for the normal commit/push/review/merge/deploy flow and authorized GitHub/Render access. No credentials were requested or used here. Do not bypass branch protections or publish from this isolated review workspace without that authorization.
