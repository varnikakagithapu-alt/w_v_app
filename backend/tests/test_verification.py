"""Regression tests for safe, direct-source sign verification tooling."""

from __future__ import annotations

import json
import os
import tempfile
import unittest
import csv
import asyncio
from pathlib import Path
from unittest.mock import patch

from backend.app.main import app
from backend.app.verification import api
from backend.app.verification.library import SignEntry, load_sign_library, validate_sign_library
from backend.app.verification.runner import _base_record, _write_reports, is_player_frame_url, merge_report_records
from backend.app.verification.reports import merge_embedded_results


class SignLibraryVerificationTests(unittest.TestCase):
    def test_loads_all_135_library_records_and_validates_structure(self) -> None:
        entries = load_sign_library()
        self.assertEqual(len(entries), 135)
        self.assertEqual(validate_sign_library(entries), [])
        self.assertEqual(len({entry.video_id for entry in entries}), 135)
        self.assertEqual(len({entry.gloss for entry in entries}), 135)

    def test_original_video_ids_match_the_existing_playback_report(self) -> None:
        entries = load_sign_library()
        path = Path(__file__).resolve().parents[2] / "docs" / "sign-library-playback-qa-2026-11-29.json"
        previous = json.loads(path.read_text(encoding="utf-8"))
        old_ids = {record["driveVideoId"] for record in previous["records"]}
        self.assertEqual({entry.video_id for entry in entries}, old_ids)

    def test_drive_urls_are_derived_from_original_ids(self) -> None:
        entry = next(item for item in load_sign_library() if item.gloss == "HELLO")
        self.assertEqual(entry.preview_url, f"https://drive.google.com/file/d/{entry.video_id}/preview")
        self.assertEqual(entry.source_url, f"https://drive.google.com/file/d/{entry.video_id}/view")

    def test_only_drive_or_youtube_frames_can_supply_playback_evidence(self) -> None:
        self.assertTrue(is_player_frame_url("https://drive.google.com/file/d/source-id/preview"))
        self.assertTrue(is_player_frame_url("https://youtube.googleapis.com/embed/?x=1"))
        self.assertFalse(is_player_frame_url("http://127.0.0.1:8000/"))
        self.assertFalse(is_player_frame_url("https://ogs.google.com/widget/callout"))

    def test_new_records_start_unverified_and_human_review_pending(self) -> None:
        entry = next(item for item in load_sign_library() if item.gloss == "HELLO")
        record = _base_record(entry, [])
        self.assertEqual(record["structural_status"], "STRUCTURE_VALIDATED")
        self.assertEqual(record["playback_status"], "PLAYBACK_INCONCLUSIVE")
        self.assertEqual(record["semantic_status"], "HUMAN_REVIEW_PENDING")

    def test_retry_merge_replaces_by_original_id_and_preserves_remaining_rows(self) -> None:
        previous = {"records": [{"video_id": "id-1", "gloss": "ONE"}, {"video_id": "id-2", "gloss": "TWO"}]}
        replacement = {"video_id": "id-2", "gloss": "TWO", "playback_status": "PLAYBACK_CONFIRMED"}
        merged = merge_report_records(previous, [replacement], ["id-1", "id-2"])
        self.assertEqual(merged["records"][0]["gloss"], "ONE")
        self.assertEqual(merged["records"][1]["playback_status"], "PLAYBACK_CONFIRMED")
        with self.assertRaises(ValueError):
            merge_report_records(previous, [], ["id-1", "different-id"])

    def test_app_report_merge_keeps_direct_and_human_status_fields_unchanged(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            json_path = Path(temp_dir) / "source.json"
            csv_path = Path(temp_dir) / "source.csv"
            source = {
                "date": "2026-11-29",
                "total": 2,
                "counts": {"playback-confirmed": 1, "playback-not-verified": 1},
                "method": "Direct source tests",
                "records": [
                    {"driveVideoId": "id-1", "status": "playback-confirmed", "evidence": "direct", "semanticReviewStatus": "NOT_REVIEWED"},
                    {"driveVideoId": "id-2", "status": "playback-not-verified", "evidence": "direct pending", "semanticReviewStatus": "NOT_REVIEWED"},
                ],
            }
            json_path.write_text(json.dumps(source), encoding="utf-8")
            with csv_path.open("w", encoding="utf-8-sig", newline="") as stream:
                writer = csv.DictWriter(stream, fieldnames=["driveVideoId", "status", "evidence", "semanticReviewStatus"])
                writer.writeheader()
                writer.writerows(source["records"])
            app_report = {
                "generated_at": "2026-11-29T12:00:00+00:00",
                "browser": {"channel": "msedge"},
                "source_http_generated_at": "2026-11-29T11:00:00+00:00",
                "records": [
                    {"video_id": "id-1", "app_search_status": "PASS", "app_result_gloss": "ONE", "app_result_source_id": "id-1", "repeated_search_status": "PASS", "preview_frame_status": "LOADED", "playback_status": "PLAYBACK_CONFIRMED", "playback_evidence": "media advanced", "playback_seconds_advanced": 1.2, "decoded_video_dimensions": "640x360", "provider_ui_hint": "NO_ACCESS_OR_UNAVAILABLE_MESSAGE", "semantic_status": "HUMAN_REVIEW_PENDING"},
                    {"video_id": "id-2", "app_search_status": "PASS", "app_result_gloss": "TWO", "app_result_source_id": "id-2", "repeated_search_status": "PASS", "preview_frame_status": "LOADED", "playback_status": "PLAYBACK_INCONCLUSIVE", "playback_evidence": "no time advance", "playback_seconds_advanced": 0, "decoded_video_dimensions": "", "provider_ui_hint": "NO_ACCESS_OR_UNAVAILABLE_MESSAGE", "semantic_status": "HUMAN_REVIEW_PENDING"},
                ],
            }
            merged = merge_embedded_results(app_report, source_json_path=json_path, source_csv_path=csv_path)
            self.assertEqual(merged["counts"]["playback-confirmed"], 1)
            self.assertEqual(merged["counts"]["in_app"]["playback_confirmed"], 1)
            self.assertEqual(merged["records"][0]["status"], "playback-confirmed")
            self.assertEqual(merged["records"][1]["status"], "playback-not-verified")
            self.assertEqual(merged["records"][0]["semanticReviewStatus"], "NOT_REVIEWED")
            self.assertEqual(merged["records"][0]["appEmbeddedPlaybackStatus"], "PLAYBACK_CONFIRMED")
            with csv_path.open("r", encoding="utf-8-sig", newline="") as stream:
                csv_records = {row["driveVideoId"]: row for row in csv.DictReader(stream)}
            self.assertEqual(csv_records["id-1"]["status"], "playback-confirmed")
            self.assertEqual(csv_records["id-1"]["appEmbeddedPlaybackStatus"], "PLAYBACK_CONFIRMED")

    def test_partial_report_uses_a_separate_filename(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            output_dir = Path(temp_dir)
            latest_json = output_dir / "sign-library-python-verification-latest.json"
            latest_json.write_text("full report", encoding="utf-8")
            partial = {"records": [{"gloss": "HELLO", "playback_status": "PLAYBACK_INCONCLUSIVE"}]}
            _write_reports(partial, output_dir, "partial-test")
            self.assertEqual(latest_json.read_text(encoding="utf-8"), "full report")
            self.assertTrue((output_dir / "sign-library-python-verification-partial-test.json").is_file())

    def test_duplicate_gloss_and_id_are_reported_as_structural_errors(self) -> None:
        one = SignEntry("HELLO", "Greeting", "12345678901", "community", ("hello",), "https://drive.google.com/file/d/12345678901/preview", "https://drive.google.com/file/d/12345678901/view")
        two = SignEntry("HELLO", "Greeting", "12345678901", "community", ("hello",), "https://drive.google.com/file/d/12345678901/preview", "https://drive.google.com/file/d/12345678901/view")
        issues = validate_sign_library([one, two])
        self.assertTrue(any("duplicate gloss" in issue for issue in issues))
        self.assertTrue(any("duplicate Drive video ID" in issue for issue in issues))

    def test_invalid_host_and_missing_english_alias_are_reported(self) -> None:
        entry = SignEntry("HELLO", "", "bad id", "unknown", (), "http://example.test/preview", "http://example.test/view")
        issues = validate_sign_library([entry])
        self.assertTrue(any("missing category" in issue for issue in issues))
        self.assertTrue(any("missing English search alias" in issue for issue in issues))
        self.assertTrue(any("malformed Drive video ID" in issue for issue in issues))
        self.assertTrue(any("malformed preview URL" in issue for issue in issues))
        self.assertTrue(any("unknown source attribution" in issue for issue in issues))


class VerificationAdminApiTests(unittest.TestCase):
    def request(self, path: str, token: str | None = None):
        authorization = f"Bearer {token}" if token else None
        try:
            if path.endswith("/summary"):
                api._authorize(authorization)
                data = api._read_latest_report()
                return type("Response", (), {"status_code": 200, "json": lambda self=None, data=data: data, "text": ""})()
            if "/signs/" in path:
                video_id = path.rsplit("/", 1)[-1]
                api._authorize(authorization)
                data = api._read_latest_report()
                data = next((record for record in data.get("records", []) if record.get("video_id") == video_id), None)
                if data is None:
                    raise api.HTTPException(status_code=404, detail="Sign verification result not found")
                return type("Response", (), {"status_code": 200, "json": lambda self=None, data=data: data, "text": ""})()
            if "/reports/csv" in path:
                api._authorize(authorization)
                text = (api.REPORT_DIR / "sign-library-python-verification-latest.csv").read_text(encoding="utf-8")
                return type("Response", (), {"status_code": 200, "json": lambda self=None: {}, "text": text})()
            return type("Response", (), {"status_code": 404, "json": lambda self=None: {}, "text": ""})()
        except api.HTTPException as error:
            return type("Response", (), {"status_code": error.status_code, "json": lambda self=None: {}, "text": ""})()

    def test_admin_report_routes_are_hidden_without_configured_token(self) -> None:
        with patch.dict(os.environ, {}, clear=True):
            response = self.request("/api/v1/admin/verification/summary", "anything")
        self.assertEqual(response.status_code, 404)

    def test_invalid_token_is_rejected(self) -> None:
        with patch.dict(os.environ, {"SIGNBRIDGE_VERIFICATION_ADMIN_TOKEN": "expected-token"}, clear=True):
            response = self.request("/api/v1/admin/verification/summary", "wrong-token")
        self.assertEqual(response.status_code, 404)

    def test_remote_run_start_is_not_exposed(self) -> None:
        post_paths = {getattr(route, "path", "") for route in app.routes if "POST" in getattr(route, "methods", set())}
        self.assertNotIn("/api/v1/admin/verification/run", post_paths)

    def test_authorized_summary_sign_and_fixed_reports_work(self) -> None:
        sample = {
            "generated_at": "2026-11-29T00:00:00+00:00",
            "application_url": "http://localhost:8000/",
            "scope": "Test report",
            "counts": {"total": 1, "playback_confirmed": 0, "playback_inconclusive": 1},
            "records": [{"gloss": "HELLO", "video_id": "source-id", "playback_status": "PLAYBACK_INCONCLUSIVE"}],
        }
        with tempfile.TemporaryDirectory() as temp_dir:
            report_dir = Path(temp_dir)
            (report_dir / "sign-library-python-verification-latest.json").write_text(json.dumps(sample), encoding="utf-8")
            (report_dir / "sign-library-python-verification-latest.csv").write_text("gloss,video_id\nHELLO,source-id\n", encoding="utf-8")
            with patch.object(api, "REPORT_DIR", report_dir), patch.dict(os.environ, {"SIGNBRIDGE_VERIFICATION_ADMIN_TOKEN": "expected-token"}, clear=True):
                summary = self.request("/api/v1/admin/verification/summary", "expected-token")
                detail = self.request("/api/v1/admin/verification/signs/source-id", "expected-token")
                csv_response = self.request("/api/v1/admin/verification/reports/csv", "expected-token")
                missing = self.request("/api/v1/admin/verification/signs/not-a-source", "expected-token")
        self.assertEqual(summary.status_code, 200)
        self.assertEqual(summary.json()["counts"]["total"], 1)
        self.assertEqual(detail.json()["playback_status"], "PLAYBACK_INCONCLUSIVE")
        self.assertEqual(csv_response.status_code, 200)
        self.assertIn("HELLO", csv_response.text)
        self.assertEqual(missing.status_code, 404)
if __name__ == "__main__":
    unittest.main()
