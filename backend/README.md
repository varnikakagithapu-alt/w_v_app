# SignBridge Connect API

This FastAPI service is a small connection foundation. It currently exposes only health endpoints; it does not perform sign recognition, translation, account management, or storage.

## Local startup

From this `backend/` directory, create and activate a virtual environment, then install and start the service:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8001
```

The equivalent startup command on a hosted service is `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.

## Routes

- `GET /health` — legacy health endpoint.
- `GET /api/v1/health` — versioned health endpoint used by the frontend.
- `/docs` — FastAPI's interactive API documentation.
- `GET /api/v1/recognition/status` — honest capability metadata; reports recognition disabled until a validated model and dataset are configured.

Both health routes return the service name, `status: "ok"`, and API version. They do not validate any inference or communication feature.

## Optional local sign-verification tools

The Python Playwright verification workflow is separate from production dependencies. Install `requirements-verification.txt` only for local QA and follow [`docs/PYTHON_SIGN_VERIFICATION.md`](../docs/PYTHON_SIGN_VERIFICATION.md). The browser-run workflow is a local CLI operation; the API adds only token-gated read-only report endpoints, disabled unless `SIGNBRIDGE_VERIFICATION_ADMIN_TOKEN` is configured.

## CORS

The default allowlist includes the local static server origins on port 8000 and the GitHub Pages origin `https://varnikakagithapu-alt.github.io`. The Pages origin is the origin only; the `/w_v_app/` path is not part of CORS origin matching.

Set `SIGNBRIDGE_ALLOWED_ORIGINS` to a comma-separated list of exact HTTP(S) origins. The parser rejects wildcard origins, credentials, paths, queries, fragments, and invalid ports. For production, configure only the deployed frontend origin. Credentials are disabled and the API currently allows only GET requests.

## Deployment

The root [`render.yaml`](../render.yaml) defines an optional free-tier Render web service with auto-deploy disabled, a health check, the CORS allowlist, and the startup command. Review the provider's current limits before enabling a service. Create the Blueprint from the repository in Render and deploy it only after reviewing the proposed resource. The Pages workflow reads the non-secret GitHub Actions repository variable `SIGNBRIDGE_API_BASE_URL`; it must be a public HTTPS origin. If it is empty, the deployed frontend remains frontend-only.

No production API URL or deployed backend is currently configured. Do not describe this health-only API as a two-way communication or sign-recognition backend.
