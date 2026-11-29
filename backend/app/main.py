"""FastAPI application entry point for SignBridge Connect."""

import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import API_VERSION, APP_NAME, get_allowed_origins
from .recognition.status import recognition_status
from .verification.api import router as verification_admin_router

logger = logging.getLogger(__name__)

app = FastAPI(
    title=APP_NAME,
    description="Backend API foundation for the SignBridge Connect platform.",
    version=API_VERSION,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(get_allowed_origins()),
    allow_credentials=False,
    allow_methods=["GET"],
    allow_headers=["*"],
)

# Report reads are developer/admin-only and disabled unless a bearer token is configured.
# Browser execution stays a local CLI operation; no remote endpoint starts a browser or
# accepts arbitrary source URLs.
app.include_router(verification_admin_router)


@app.exception_handler(Exception)
async def handle_unexpected_error(request: Request, error: Exception) -> JSONResponse:
    """Log unexpected failures and return a non-sensitive server error."""
    logger.exception("Unhandled API error for %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected server error occurred."},
    )


@app.get("/health", tags=["health"])
async def health_check() -> dict[str, str]:
    """Report the API's basic availability and version."""
    return {
        "application": APP_NAME,
        "status": "ok",
        "api_version": API_VERSION,
    }


@app.get("/api/v1/health", tags=["health"])
async def versioned_health_check() -> dict[str, str]:
    """Report the versioned API's basic availability and version."""
    return await health_check()


@app.get("/api/v1/recognition/status", tags=["recognition"])
async def recognition_status_check() -> dict[str, object]:
    """Report whether validated recognition is available without fabricating a model."""
    return recognition_status()
