"""Token-gated, read-only endpoints for locally generated verification reports."""

from __future__ import annotations

import hmac
import json
import os
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Header, HTTPException
from fastapi.responses import FileResponse


REPORT_DIR = Path(__file__).resolve().parent / "reports"
router = APIRouter(prefix="/api/v1/admin/verification", tags=["verification-admin"])


def _authorize(authorization: str | None) -> None:
    expected = os.environ.get("SIGNBRIDGE_VERIFICATION_ADMIN_TOKEN", "")
    supplied = authorization.removeprefix("Bearer ") if authorization else ""
    if not expected or not authorization or not authorization.startswith("Bearer ") or not hmac.compare_digest(supplied, expected):
        # Avoid disclosing whether the optional admin feature is configured.
        raise HTTPException(status_code=404, detail="Not found")


def _read_latest_report() -> dict[str, object]:
    path = REPORT_DIR / "sign-library-python-verification-latest.json"
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError as error:
        raise HTTPException(status_code=404, detail="No verification report is available") from error
    except (OSError, json.JSONDecodeError) as error:
        raise HTTPException(status_code=503, detail="Verification report is unavailable") from error


@router.get("/summary")
async def verification_summary(authorization: Annotated[str | None, Header()] = None) -> dict[str, object]:
    _authorize(authorization)
    report = _read_latest_report()
    return {
        "generated_at": report.get("generated_at"),
        "application_url": report.get("application_url"),
        "counts": report.get("counts", {}),
        "scope": report.get("scope", ""),
    }


@router.get("/signs/{video_id}")
async def verification_sign(video_id: str, authorization: Annotated[str | None, Header()] = None) -> dict[str, object]:
    _authorize(authorization)
    report = _read_latest_report()
    records = report.get("records", [])
    if isinstance(records, list):
        for record in records:
            if isinstance(record, dict) and record.get("video_id") == video_id:
                return record
    raise HTTPException(status_code=404, detail="Sign verification result not found")


@router.get("/reports/{report_format}")
async def verification_report(
    report_format: str,
    authorization: Annotated[str | None, Header()] = None,
) -> FileResponse:
    _authorize(authorization)
    if report_format not in {"json", "csv"}:
        raise HTTPException(status_code=404, detail="Not found")
    path = REPORT_DIR / f"sign-library-python-verification-latest.{report_format}"
    if not path.is_file():
        raise HTTPException(status_code=404, detail="No verification report is available")
    return FileResponse(path, media_type="application/json" if report_format == "json" else "text/csv", filename=path.name)
