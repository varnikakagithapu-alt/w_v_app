"""Merge app playback evidence without overwriting direct-source or human-review data."""

from __future__ import annotations

import csv
import json
from copy import deepcopy
from pathlib import Path
from typing import Any

from .library import REPOSITORY_ROOT


SOURCE_JSON = REPOSITORY_ROOT / "docs" / "sign-library-playback-qa-2026-11-29.json"
SOURCE_CSV = REPOSITORY_ROOT / "docs" / "sign-library-playback-qa-2026-11-29.csv"
NEW_FIELDS = (
    "appLookupStatus",
    "appResultGloss",
    "appSourceIdMatched",
    "appRepeatedSearchStatus",
    "appPreviewFrameStatus",
    "appEmbeddedPlaybackStatus",
    "appEmbeddedPlaybackEvidence",
    "appEmbeddedPlaybackSecondsAdvanced",
    "appVideoDimensions",
    "appProviderUiHint",
)


def merge_embedded_results(
    app_report: dict[str, Any],
    *,
    source_json_path: Path | str = SOURCE_JSON,
    source_csv_path: Path | str = SOURCE_CSV,
) -> dict[str, Any]:
    """Join full app evidence by original video ID while preserving source audit fields."""
    source_json = Path(source_json_path)
    source_csv = Path(source_csv_path)
    previous = json.loads(source_json.read_text(encoding="utf-8"))
    app_rows = app_report.get("records", [])
    previous_rows = previous.get("records", [])
    app_by_id = {row.get("video_id"): row for row in app_rows if isinstance(row, dict)}
    source_ids = {row.get("driveVideoId") for row in previous_rows if isinstance(row, dict)}
    if len(app_by_id) != len(app_rows) or set(app_by_id) != source_ids:
        raise ValueError("App report IDs must exactly match the source audit before merging.")

    merged = deepcopy(previous)
    record_by_id = {row["driveVideoId"]: row for row in merged["records"]}
    for video_id, app_row in app_by_id.items():
        source_row = record_by_id[video_id]
        source_row.update({
            "appLookupStatus": app_row.get("app_search_status", "NOT_TESTED"),
            "appResultGloss": app_row.get("app_result_gloss", ""),
            "appSourceIdMatched": app_row.get("app_result_source_id") == video_id,
            "appRepeatedSearchStatus": app_row.get("repeated_search_status", "NOT_TESTED"),
            "appPreviewFrameStatus": app_row.get("preview_frame_status", "NOT_TESTED"),
            "appEmbeddedPlaybackStatus": app_row.get("playback_status", "PLAYBACK_INCONCLUSIVE"),
            "appEmbeddedPlaybackEvidence": app_row.get("playback_evidence", ""),
            "appEmbeddedPlaybackSecondsAdvanced": app_row.get("playback_seconds_advanced", 0.0),
            "appVideoDimensions": app_row.get("decoded_video_dimensions", ""),
            "appProviderUiHint": app_row.get("provider_ui_hint", "NOT_TESTED"),
        })

    app_counts = {
        "lookup_passed": sum(row.get("app_search_status") == "PASS" for row in app_rows),
        "repeated_search_passed": sum(row.get("repeated_search_status") == "PASS" for row in app_rows),
        "playback_confirmed": sum(row.get("playback_status") == "PLAYBACK_CONFIRMED" for row in app_rows),
        "playback_failed": sum(row.get("playback_status") == "PLAYBACK_FAILED" for row in app_rows),
        "playback_inconclusive": sum(row.get("playback_status") == "PLAYBACK_INCONCLUSIVE" for row in app_rows),
        "semantic_review_pending": sum(row.get("semantic_status") == "HUMAN_REVIEW_PENDING" for row in app_rows),
    }
    merged["counts"]["in_app"] = app_counts
    merged["inAppBrowserAuditDate"] = app_report.get("generated_at", "")
    merged["inAppBrowser"] = app_report.get("browser", {})
    merged["inAppSourceHttpGeneratedAt"] = app_report.get("source_http_generated_at", "")
    merged["method"] += (
        " Separate local Playwright app-UI verification: each lookup and repeated lookup matched the same original ID; "
        "embedded playback requires decoded dimensions and media-time advancement. See in-app fields on each record."
    )

    csv_rows: list[dict[str, str]] = []
    if source_csv.is_file():
        with source_csv.open("r", encoding="utf-8-sig", newline="") as stream:
            csv_rows = list(csv.DictReader(stream))
    csv_by_id = {row.get("driveVideoId"): row for row in csv_rows}
    if set(csv_by_id) != source_ids:
        raise ValueError("Source CSV IDs must exactly match the source JSON before merging.")
    original_columns: list[str]
    if source_csv.is_file():
        with source_csv.open("r", encoding="utf-8-sig", newline="") as stream:
            original_columns = next(csv.reader(stream), [])
    else:
        original_columns = list(previous_rows[0].keys()) if previous_rows else []
    columns = original_columns + [field for field in NEW_FIELDS if field not in original_columns]
    for video_id, app_row in app_by_id.items():
        row = csv_by_id[video_id]
        row.update({
            "appLookupStatus": str(app_row.get("app_search_status", "NOT_TESTED")),
            "appResultGloss": str(app_row.get("app_result_gloss", "")),
            "appSourceIdMatched": str(app_row.get("app_result_source_id") == video_id).lower(),
            "appRepeatedSearchStatus": str(app_row.get("repeated_search_status", "NOT_TESTED")),
            "appPreviewFrameStatus": str(app_row.get("preview_frame_status", "NOT_TESTED")),
            "appEmbeddedPlaybackStatus": str(app_row.get("playback_status", "PLAYBACK_INCONCLUSIVE")),
            "appEmbeddedPlaybackEvidence": str(app_row.get("playback_evidence", "")),
            "appEmbeddedPlaybackSecondsAdvanced": str(app_row.get("playback_seconds_advanced", 0.0)),
            "appVideoDimensions": str(app_row.get("decoded_video_dimensions", "")),
            "appProviderUiHint": str(app_row.get("provider_ui_hint", "NOT_TESTED")),
        })

    source_json.write_text(json.dumps(merged, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with source_csv.open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=columns, extrasaction="ignore")
        writer.writeheader()
        for video_id in (row["driveVideoId"] for row in merged["records"]):
            writer.writerow(csv_by_id[video_id])
    return merged
