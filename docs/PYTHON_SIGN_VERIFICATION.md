# Python sign verification

This optional local QA workflow reads the existing `assets/scripts/sign-library.js` file directly. It does not update source IDs, sign labels, or semantic-review decisions.

## Run it locally

1. From the repository root, install the separate verification-only dependencies into the existing backend virtual environment:

   ```powershell
   .\backend\.venv\Scripts\python.exe -m pip install -r .\backend\requirements-verification.txt
   ```

2. In one terminal, serve this exact workspace root over local HTTP:

   ```powershell
   .\backend\.venv\Scripts\python.exe -m http.server 8000 --bind 127.0.0.1
   ```

3. In a second terminal, run the full audit (default browser channel is installed Microsoft Edge):

   ```powershell
   Set-Location .\backend
   .\.venv\Scripts\python.exe -m app.verification --base-url http://127.0.0.1:8000/
   ```

   Use `--max-signs 4` for a short tooling smoke run. Partial runs get a timestamped filename and do not overwrite the full latest report. A full run checks source pages with at most two HTTP workers, then uses two isolated browser pages to search each entry twice in the actual app. It may take several minutes because external Drive previews can be slow.

   Retry a selected gloss and merge the result into the existing full report without changing other rows:

   ```powershell
   .\.venv\Scripts\python.exe -m app.verification --base-url http://127.0.0.1:8000/ --gloss GIRAFFE --reuse-source-http ..\docs\sign-library-python-verification-latest.json --merge-report ..\docs\sign-library-python-verification-latest.json
   ```

4. Review the generated outputs:

   - `docs/sign-library-python-verification-latest.json`
   - `docs/sign-library-python-verification-latest.csv`
   - `backend/app/verification/reports/sign-library-python-verification-latest.json`
   - `backend/app/verification/reports/sign-library-python-verification-latest.csv`

## Evidence and status meanings

- `STRUCTURE_VALIDATED` means required fields, unique IDs/glosses, source labels, and derived Google Drive URLs passed local checks. It says nothing about remote access or sign meaning.
- `source_http_status` records the original `/view` page response. HTTP 200 is not video playback evidence.
- `app_search_status` requires the result gloss and its exact original Drive source ID to match the app-library entry.
- `repeated_search_status` requires a second identical submission to produce exactly one matching card for that turn.
- `PLAYBACK_CONFIRMED` requires a video element in the app's preview frames to show decoded dimensions and media-time advancement after player interaction.
- `PLAYBACK_FAILED` is used only when the browser media element itself reports a playback/decode error. `PLAYBACK_INCONCLUSIVE` covers no inspectable player, timeouts, no advancement, and other cases where a cause cannot be proven.
- `HUMAN_REVIEW_PENDING` remains for all entries unless a Deaf ISL user or qualified interpreter records an explicit judgment in the human review sheet. Playback does not prove sign relevance.

The script makes no more than two player-click attempts per entry, uses a two-page browser pool, avoids downloading complete media files, and makes no more than one streaming HTTP request per source page. Network errors are recorded without guessing permission or provider causes.

When the full 135-ID set is present, the runner also merges in-app evidence into the existing `docs/sign-library-playback-qa-2026-11-29.csv/.json` under separate `app*` fields. It leaves the direct-source audit status, source ID, and human-review fields unchanged.

## Admin API

The FastAPI service exposes read-only report routes under `/api/v1/admin/verification/` only when `SIGNBRIDGE_VERIFICATION_ADMIN_TOKEN` is configured. Every request requires `Authorization: Bearer <token>`; comparisons are constant-time. Routes return only fixed latest report files, never accept a filesystem path or URL. No public endpoint starts a browser or verification run; run the CLI locally instead. With no token configured these routes return 404.

- `GET /summary`
- `GET /signs/{video_id}`
- `GET /reports/json` or `/reports/csv`

Do not configure this optional token on a public service unless an administrator has approved the access and secret-management plan.
