"""Rate-limited HTTP and real-browser checks for SignBridge sign entries."""

from __future__ import annotations

import asyncio
import json
import math
import os
import time
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

import httpx

from .library import REPOSITORY_ROOT, SignEntry, load_sign_library, validate_sign_library
from .reports import merge_embedded_results


REPORT_DIR = Path(__file__).resolve().parent / "reports"
DEFAULT_BASE_URL = "http://localhost:8000/"
MAX_WORKERS = 2
HTTP_TIMEOUT_SECONDS = 12
FRAME_TIMEOUT_MS = 17_000
MEDIA_OBSERVE_SECONDS = 3
PLAYER_HOSTS = {"drive.google.com", "youtube.googleapis.com", "youtube.com", "www.youtube.com"}


def is_player_frame_url(frame_url: str) -> bool:
    """Exclude app-owned camera previews and accept only Drive/YouTube player frames."""
    return urlparse(frame_url).hostname in PLAYER_HOSTS


async def _accept_dialog(dialog: Any) -> None:
    """Accept the app's explicit clear-chat confirmation without a detached task race."""
    await dialog.accept()


def merge_report_records(
    previous_report: dict[str, Any],
    replacements: list[dict[str, Any]],
    ordered_video_ids: list[str],
) -> dict[str, Any]:
    """Replace selected report rows by immutable source ID while retaining all others."""
    previous_records = previous_report.get("records", [])
    rows = {str(row.get("video_id") or row.get("driveVideoId")): row for row in previous_records if isinstance(row, dict)}
    rows.update({str(row["video_id"]): row for row in replacements})
    if set(rows) != set(ordered_video_ids):
        raise ValueError("Cannot merge a verification report with a different sign-library ID set.")
    merged = dict(previous_report)
    merged["records"] = [rows[video_id] for video_id in ordered_video_ids]
    return merged


def _frame_belongs_to_video(frame: Any, video_id: str) -> bool:
    current = frame
    while current is not None:
        if video_id in current.url:
            return True
        current = current.parent_frame
    return False


def _base_record(entry: SignEntry, structural_issues: list[str]) -> dict[str, Any]:
    return {
        "gloss": entry.gloss,
        "video_id": entry.video_id,
        "source_attribution": entry.source,
        "search_alias": entry.english_aliases[0] if entry.english_aliases else entry.gloss,
        "preview_url": entry.preview_url,
        "source_url": entry.source_url,
        "structural_status": "STRUCTURE_VALIDATED" if not structural_issues else "STRUCTURE_INVALID",
        "structural_issues": structural_issues,
        "source_http_status": None,
        "source_http_content_type": "",
        "source_http_final_host": "",
        "source_http_error": "",
        "app_search_status": "NOT_TESTED",
        "app_result_gloss": "",
        "app_result_source_id": "",
        "repeated_search_status": "NOT_TESTED",
        "preview_frame_status": "NOT_TESTED",
        "provider_ui_hint": "NOT_TESTED",
        "provider_frame_notes": [],
        "playback_status": "PLAYBACK_INCONCLUSIVE",
        "playback_evidence": "",
        "playback_seconds_advanced": 0.0,
        "playback_interaction_attempts": 0,
        "decoded_video_dimensions": "",
        "media_diagnostics": [],
        "browser_errors": [],
        "failed_requests": [],
        "semantic_status": "HUMAN_REVIEW_PENDING",
        "semantic_note": "Playback evidence does not establish sign identity or linguistic accuracy.",
    }


async def _probe_source_urls(records: list[dict[str, Any]]) -> None:
    """Probe original source pages with two bounded, streaming HTTP workers."""
    semaphore = asyncio.Semaphore(MAX_WORKERS)
    headers = {
        "User-Agent": "SignBridgeLocalVerification/1.0 (authorized project QA)",
        "Range": "bytes=0-1023",
    }

    async def probe(record: dict[str, Any], client: httpx.AsyncClient) -> None:
        async with semaphore:
            try:
                async with client.stream("GET", record["source_url"], headers=headers) as response:
                    record["source_http_status"] = response.status_code
                    record["source_http_content_type"] = response.headers.get("content-type", "")
                    record["source_http_final_host"] = urlparse(str(response.url)).hostname or ""
                    # Only a tiny prefix is read; this is a viewer-page check, not media download.
                    await response.aread() if response.headers.get("content-length", "0") == "0" else None
            except Exception as error:  # network failures are evidence, not verification
                record["source_http_error"] = f"{type(error).__name__}: {error}"[:500]
            await asyncio.sleep(0.2)

    timeout = httpx.Timeout(HTTP_TIMEOUT_SECONDS, connect=HTTP_TIMEOUT_SECONDS)
    limits = httpx.Limits(max_connections=MAX_WORKERS, max_keepalive_connections=MAX_WORKERS)
    async with httpx.AsyncClient(follow_redirects=True, timeout=timeout, limits=limits) as client:
        await asyncio.gather(*(probe(record, client) for record in records))


async def _capture_video_state(page: Any, video_id: str) -> tuple[list[dict[str, Any]], list[str]]:
    videos: list[dict[str, Any]] = []
    seen_errors: list[str] = []
    for frame_index, frame in enumerate(page.frames):
        if not is_player_frame_url(frame.url) or not _frame_belongs_to_video(frame, video_id):
            continue
        try:
            found = await frame.locator("video").evaluate_all(
                "els => els.map(v => ({currentTime:v.currentTime, duration:v.duration, "
                "readyState:v.readyState, width:v.videoWidth, height:v.videoHeight, "
                "paused:v.paused, error:v.error ? {code:v.error.code,message:v.error.message} : null}))"
            )
            for video in found:
                video["frame_url"] = frame.url[:400]
                video["frame_index"] = frame_index
                video["video_id"] = video_id
                for number in ("currentTime", "duration"):
                    if isinstance(video.get(number), float) and not math.isfinite(video[number]):
                        video[number] = None
                videos.append(video)
        except Exception:
            # Cross-origin and detached frames are expected; not evidence of a failed video.
            continue
    return videos, seen_errors


async def _provider_ui_hint(page: Any, video_id: str) -> tuple[str, list[str]]:
    details: list[str] = []
    hint = "NO_DIAGNOSTIC_FRAME"
    patterns = (
        ("ACCESS_RESTRICTED_PROMPT", ("request access", "you need access", "access denied", "need permission")),
        ("SIGN_IN_PROMPT", ("sign in to continue", "you may need to sign in", "sign in to view")),
        ("VIDEO_UNAVAILABLE_MESSAGE", ("video is unavailable", "can't play this video", "cannot play this video")),
    )
    deadline = time.monotonic() + 2
    while time.monotonic() < deadline:
        for frame in page.frames:
            if urlparse(frame.url).hostname != "drive.google.com" or not _frame_belongs_to_video(frame, video_id):
                continue
            details.append(f"preview frame: {frame.url[:300]}")
            try:
                title = (await frame.title()).strip()
                text = (await frame.locator("body").inner_text(timeout=1000)).strip()
            except Exception:
                continue
            lower = text.casefold()
            if title:
                details.append(f"title: {title[:180]}")
            for status, phrases in patterns:
                phrase = next((phrase for phrase in phrases if phrase in lower), None)
                if phrase:
                    details.append(f"visible provider message matched: {phrase}")
                    return status, details[:8]
            if "displaying " in lower:
                details.append("Drive preview says it is displaying an item; that does not establish playback.")
            return "NO_ACCESS_OR_UNAVAILABLE_MESSAGE", details[:8]
        await asyncio.sleep(0.25)
    return hint, details[:8]


async def _verify_playback(page: Any, record: dict[str, Any]) -> None:
    started = time.monotonic()
    video_id = record["video_id"]
    # Google Drive's outer preview can load before its nested YouTube player exists.
    deadline = time.monotonic() + 6
    initial_video_states: list[dict[str, Any]] = []
    while time.monotonic() < deadline:
        initial_video_states, _ = await _capture_video_state(page, video_id)
        if initial_video_states:
            break
        await asyncio.sleep(0.5)
    record["media_diagnostics"] = initial_video_states[:12]
    if not initial_video_states:
        record["playback_status"] = "PLAYBACK_INCONCLUSIVE"
        record["playback_evidence"] = "No inspectable video element was exposed in the matching Drive/YouTube frames within 6 seconds; app iframe load alone is not playback."
        return

    # First observe without touching the controls in case the provider has already started.
    await asyncio.sleep(1)
    observed, _ = await _capture_video_state(page, video_id)
    initial_by_frame = {item["frame_index"]: item for item in initial_video_states}
    for item in observed:
        before = initial_by_frame.get(item["frame_index"], {})
        advance = float(item.get("currentTime") or 0) - float(before.get("currentTime") or 0)
        if advance >= 0.5 and item.get("width", 0) > 0 and item.get("height", 0) > 0:
            record["playback_status"] = "PLAYBACK_CONFIRMED"
            record["playback_seconds_advanced"] = round(advance, 2)
            record["decoded_video_dimensions"] = f"{item['width']}x{item['height']}"
            record["media_diagnostics"] = observed[:12]
            record["playback_evidence"] = (
                f"In-app media time advanced {advance:.2f}s without a scripted control click; "
                f"decoded dimensions {item['width']}x{item['height']}. This does not confirm sign relevance."
            )
            return

    # Click Drive's visible player control first. Its nested video element can be present
    # before the media has decoded and may be zero-sized; clicking that empty element
    # does not correspond to the control a user sees.
    for attempt in range(2):
        current_videos, _ = await _capture_video_state(page, video_id)
        if not current_videos:
            break
        candidates = [frame for frame in page.frames if is_player_frame_url(frame.url) and _frame_belongs_to_video(frame, video_id)]
        clicked = False
        for frame in candidates:
            if urlparse(frame.url).hostname != "drive.google.com":
                continue
            try:
                play_button = frame.locator("button[aria-label*='Play' i], button[title*='Play' i]").first
                if await play_button.is_visible():
                    await play_button.click(force=True, timeout=1500)
                    clicked = True
                    break
            except Exception:
                continue
        if not clicked:
            for frame in candidates:
                try:
                    video = frame.locator("video").first
                    bounds = await video.bounding_box()
                    if await video.is_visible() and bounds and bounds["width"] > 0 and bounds["height"] > 0:
                        await video.click(force=True, timeout=1500)
                        clicked = True
                        break
                except Exception:
                    continue
        if clicked:
            record["playback_interaction_attempts"] += 1
        await asyncio.sleep(MEDIA_OBSERVE_SECONDS)
        after, _ = await _capture_video_state(page, video_id)
        best_advance = 0.0
        best_after: dict[str, Any] | None = None
        before_by_frame = {item["frame_index"]: item for item in current_videos}
        for item in after:
            before = before_by_frame.get(item["frame_index"])
            advance = float(item.get("currentTime", 0)) - float((before or {}).get("currentTime", 0))
            if advance > best_advance:
                best_advance, best_after = advance, item
        if best_after and best_advance >= 0.5 and best_after.get("width", 0) > 0 and best_after.get("height", 0) > 0:
            record["playback_status"] = "PLAYBACK_CONFIRMED"
            record["playback_seconds_advanced"] = round(best_advance, 2)
            record["decoded_video_dimensions"] = f"{best_after['width']}x{best_after['height']}"
            record["media_diagnostics"] = after[:12]
            record["playback_evidence"] = (
                f"In-app media time advanced {best_advance:.2f}s after player interaction; "
                f"decoded dimensions {best_after['width']}x{best_after['height']}. "
                "This does not confirm clip completion or sign relevance."
            )
            return
        if attempt == 0 and not clicked:
            await asyncio.sleep(1)

    after, _ = await _capture_video_state(page, video_id)
    record["media_diagnostics"] = after[:12]
    errors = [item.get("error") for item in after if item.get("error")]
    dimensions = [f"{item.get('width', 0)}x{item.get('height', 0)}" for item in after]
    elapsed = time.monotonic() - started
    if errors:
        record["playback_status"] = "PLAYBACK_FAILED"
        record["playback_evidence"] = f"Browser media element reported decode/playback error(s): {errors!r}."
    else:
        record["playback_status"] = "PLAYBACK_INCONCLUSIVE"
        record["playback_evidence"] = (
            f"Media time did not advance by 0.5s within {elapsed:.1f}s after at most two player interactions; "
            f"observed dimensions={dimensions}. No cause inferred from this result."
        )


async def _test_entry(page: Any, record: dict[str, Any], errors: list[str], failed: list[str]) -> None:
    alias = record["search_alias"]
    before_errors, before_failed = len(errors), len(failed)
    try:
        await page.locator("#textInput").fill(alias)
        await page.locator("#showButton").click()
        await page.locator("#transcript .msg-assistant .sign-card").last.wait_for(state="visible", timeout=5000)
        card = page.locator("#transcript .msg-assistant").last.locator(".sign-card").last
        gloss = (await card.locator("h3").inner_text()).strip()
        record["app_result_gloss"] = gloss
        links = await card.locator("a.source-link").evaluate_all("els => els.map(a => a.href)")
        matching_source = next((link for link in links if f"/file/d/{record['video_id']}/view" in link), "")
        record["app_result_source_id"] = record["video_id"] if matching_source else ""
        record["app_search_status"] = "PASS" if gloss == record["gloss"] and matching_source else "FAIL"

        # A second identical user submission verifies per-turn result cardinality and source consistency.
        await page.locator("#textInput").fill(alias)
        await page.locator("#showButton").click()
        await page.locator("#transcript .msg-assistant .sign-card").last.wait_for(state="visible", timeout=5000)
        turns = page.locator("#transcript .msg-assistant")
        second_turn = turns.last
        second_cards = second_turn.locator(".sign-card")
        second_count = await second_cards.count()
        second_gloss = (await second_cards.last.locator("h3").inner_text()).strip() if second_count else ""
        second_links = await second_cards.last.locator("a.source-link").evaluate_all("els => els.map(a => a.href)") if second_count else []
        second_has_source = any(f"/file/d/{record['video_id']}/view" in link for link in second_links)
        record["repeated_search_status"] = "PASS" if second_count == 1 and second_gloss == record["gloss"] and second_has_source else "FAIL"
        if second_count == 1 and second_gloss == record["gloss"] and second_has_source:
            # Test playback in a fresh single-result turn. This avoids an earlier lazy
            # iframe in the transcript receiving the player click instead of this sign.
            await page.locator("#clearButton").click(timeout=3000)
            await page.locator("#textInput").fill(alias)
            await page.locator("#showButton").click()
            await page.locator("#transcript .msg-assistant .sign-card").last.wait_for(state="visible", timeout=5000)
            playback_turn = page.locator("#transcript .msg-assistant").last
            playback_cards = playback_turn.locator(".sign-card")
            playback_count = await playback_cards.count()
            playback_gloss = (await playback_cards.last.locator("h3").inner_text()).strip() if playback_count else ""
            playback_links = await playback_cards.last.locator("a.source-link").evaluate_all("els => els.map(a => a.href)") if playback_count else []
            if playback_count != 1 or playback_gloss != record["gloss"] or not any(f"/file/d/{record['video_id']}/view" in link for link in playback_links):
                record["preview_frame_status"] = "NOT_REACHED_LOOKUP_FAILED"
                record["playback_status"] = "PLAYBACK_INCONCLUSIVE"
                record["playback_evidence"] = "Fresh playback turn did not produce one card with the expected original source ID."
            else:
                frame_locator = playback_cards.last.locator("iframe.sign-preview-frame")
                try:
                    await frame_locator.wait_for(state="visible", timeout=FRAME_TIMEOUT_MS)
                    record["preview_frame_status"] = "LOADED"
                    record["provider_ui_hint"], record["provider_frame_notes"] = await _provider_ui_hint(page, record["video_id"])
                    await _verify_playback(page, record)
                except Exception as error:
                    record["preview_frame_status"] = "TIMEOUT_OR_ERROR"
                    record["playback_status"] = "PLAYBACK_INCONCLUSIVE"
                    record["playback_evidence"] = f"App preview did not become visible within {FRAME_TIMEOUT_MS}ms: {type(error).__name__}."
        else:
            record["preview_frame_status"] = "NOT_REACHED_LOOKUP_FAILED"
            record["playback_status"] = "PLAYBACK_INCONCLUSIVE"
            record["playback_evidence"] = "No matching app result/source was found; playback was not attempted."
    except Exception as error:
        record["app_search_status"] = "FAIL"
        record["repeated_search_status"] = "FAIL"
        record["playback_status"] = "PLAYBACK_INCONCLUSIVE"
        record["playback_evidence"] = f"UI check error: {type(error).__name__}: {error}"[:800]
    record["browser_errors"] = errors[before_errors:][:12]
    record["failed_requests"] = failed[before_failed:][:12]
    try:
        await page.locator("#clearButton").click(timeout=3000)
    except Exception:
        # Clear is only test cleanup; it does not change verification status.
        pass


async def _browser_worker(browser: Any, base_url: str, records: list[dict[str, Any]]) -> None:
    context = await browser.new_context(viewport={"width": 1366, "height": 768}, service_workers="block")
    page = await context.new_page()
    errors: list[str] = []
    failed: list[str] = []
    page.on("console", lambda message: errors.append(message.text[:500]) if message.type == "error" else None)
    page.on("pageerror", lambda error: errors.append(str(error)[:500]))
    page.on("requestfailed", lambda request: failed.append(f"{request.method} {request.url[:300]} — {request.failure or 'failed'}"))
    page.on("dialog", _accept_dialog)
    try:
        await page.goto(base_url, wait_until="domcontentloaded", timeout=20_000)
        await page.locator("#textInput").wait_for(state="visible", timeout=10_000)
        for record in records:
            await _test_entry(page, record, errors, failed)
            print(f"UI {record['gloss']}: search={record['app_search_status']} repeat={record['repeated_search_status']} playback={record['playback_status']}", flush=True)
    except Exception as error:
        message = f"Browser worker failed: {type(error).__name__}: {error}"[:800]
        for record in records:
            if record["app_search_status"] == "NOT_TESTED":
                record["app_search_status"] = "BLOCKED"
                record["repeated_search_status"] = "BLOCKED"
                record["playback_evidence"] = message
    finally:
        await context.close()


async def _smoke_test_existing_features(browser: Any, base_url: str) -> dict[str, Any]:
    """Exercise non-playback user flows once to catch regressions around lookup."""
    results: dict[str, Any] = {}
    context = await browser.new_context(viewport={"width": 1366, "height": 768}, service_workers="block")
    page = await context.new_page()
    errors: list[str] = []
    local_failures: list[str] = []
    page.on("console", lambda message: errors.append(message.text[:500]) if message.type == "error" else None)
    page.on("pageerror", lambda error: errors.append(str(error)[:500]))
    page.on("requestfailed", lambda request: local_failures.append(request.url[:300]) if urlparse(request.url).hostname in {"localhost", "127.0.0.1"} else None)
    page.on("dialog", _accept_dialog)
    try:
        response = await page.goto(base_url, wait_until="domcontentloaded", timeout=20_000)
        results["homepage"] = "PASS" if response and response.status == 200 and await page.title() else "FAIL"

        await page.locator("#textInput").fill("hello")
        await page.locator("#showButton").click()
        await page.locator("#transcript .msg-assistant .sign-card h3").first.wait_for(state="visible", timeout=5000)
        await page.locator("#transcript .msg-assistant .sign-card").last.locator(".favorite-toggle").click()
        results["saved_signs"] = "PASS" if await page.locator("#favoriteSigns .favorite-item").count() == 1 else "FAIL"

        await page.locator("#learnModeButton").click()
        results["learning_navigation"] = "PASS" if await page.locator("#learningMode").is_visible() else "FAIL"
        await page.locator("#learningExitButton").click()
        results["learning_exit"] = "PASS" if not await page.locator("#learningMode").is_visible() else "FAIL"

        await page.locator("#practiceModeButton").click()
        results["practice_navigation"] = "PASS" if await page.locator("#practiceMode").is_visible() else "FAIL"
        await page.locator("#practiceExitButton").click()
        results["practice_exit"] = "PASS" if not await page.locator("#practiceMode").is_visible() else "FAIL"

        await page.locator("#quizLaunchButton").click()
        results["quiz_launch"] = "PASS" if await page.locator("#practiceMode").is_visible() else "FAIL"
        results["browser_errors"] = errors[:15]
        results["failed_local_requests"] = local_failures[:15]
    except Exception as error:
        results["error"] = f"{type(error).__name__}: {error}"[:800]
    finally:
        await context.close()
    return results


def _counts(records: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "total": len(records),
        "structure_validated": sum(record["structural_status"] == "STRUCTURE_VALIDATED" for record in records),
        "app_search_passed": sum(record["app_search_status"] == "PASS" for record in records),
        "repeated_search_passed": sum(record["repeated_search_status"] == "PASS" for record in records),
        "playback_confirmed": sum(record["playback_status"] == "PLAYBACK_CONFIRMED" for record in records),
        "playback_failed": sum(record["playback_status"] == "PLAYBACK_FAILED" for record in records),
        "playback_inconclusive": sum(record["playback_status"] == "PLAYBACK_INCONCLUSIVE" for record in records),
        "source_http_2xx": sum(isinstance(record["source_http_status"], int) and 200 <= record["source_http_status"] < 300 for record in records),
        "source_http_non_2xx": sum(isinstance(record["source_http_status"], int) and not 200 <= record["source_http_status"] < 300 for record in records),
        "source_http_error": sum(bool(record["source_http_error"]) for record in records),
        "semantic_review_pending": sum(record["semantic_status"] == "HUMAN_REVIEW_PENDING" for record in records),
        "issues": dict(Counter(issue for record in records for issue in record["structural_issues"])),
    }


def _write_reports(report: dict[str, Any], output_dir: Path, label: str = "latest") -> None:
    import csv

    output_dir.mkdir(parents=True, exist_ok=True)
    json_path = output_dir / f"sign-library-python-verification-{label}.json"
    csv_path = output_dir / f"sign-library-python-verification-{label}.csv"
    json_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    fieldnames = list(report["records"][0].keys()) if report["records"] else []
    with csv_path.open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=fieldnames, extrasaction="ignore")
        writer.writeheader()
        for record in report["records"]:
            writer.writerow({key: json.dumps(value, ensure_ascii=False) if isinstance(value, (list, dict)) else value for key, value in record.items()})


async def run_verification(
    base_url: str = DEFAULT_BASE_URL,
    *,
    max_signs: int | None = None,
    output_dir: Path | str = REPOSITORY_ROOT / "docs",
    browser_channel: str = "msedge",
    reuse_source_report: Path | str | None = None,
    glosses: list[str] | None = None,
    merge_report: Path | str | None = None,
) -> dict[str, Any]:
    library_entries = load_sign_library()
    requested = {value.casefold() for value in glosses or []}
    if requested:
        entries = [entry for entry in library_entries if entry.gloss.casefold() in requested]
        missing = requested - {entry.gloss.casefold() for entry in entries}
        if missing:
            raise ValueError(f"Requested gloss(es) not found: {', '.join(sorted(missing))}")
    else:
        entries = library_entries
    issues = validate_sign_library(library_entries)
    records = [_base_record(entry, issues) for entry in entries]
    if max_signs is not None:
        records = records[:max_signs]

    merge_base: dict[str, Any] | None = None
    if merge_report is not None:
        merge_base = json.loads(Path(merge_report).read_text(encoding="utf-8"))
        existing_ids = {row.get("video_id") or row.get("driveVideoId") for row in merge_base.get("records", []) if isinstance(row, dict)}
        if existing_ids != {entry.video_id for entry in library_entries}:
            raise ValueError("Merge report IDs do not exactly match the current sign library.")

    source_http_reused_from = ""
    source_http_generated_at = ""
    if reuse_source_report is None:
        await _probe_source_urls(records)
    else:
        source_path = Path(reuse_source_report)
        previous = json.loads(source_path.read_text(encoding="utf-8"))
        previous_by_id = {record.get("video_id") or record.get("driveVideoId"): record for record in previous.get("records", [])}
        if set(previous_by_id) != {entry.video_id for entry in library_entries}:
            raise ValueError("The source report IDs do not exactly match the current sign library.")
        for record in records:
            source = previous_by_id[record["video_id"]]
            for key in ("source_http_status", "source_http_content_type", "source_http_final_host", "source_http_error"):
                record[key] = source.get(key)
        source_http_reused_from = str(source_path)
        source_http_generated_at = str(previous.get("generated_at", ""))

    from playwright.async_api import async_playwright

    browser_error = ""
    async with async_playwright() as playwright:
        try:
            browser = await playwright.chromium.launch(channel=browser_channel, headless=True)
        except Exception as error:
            browser_error = f"{type(error).__name__}: {error}"[:1200]
            for record in records:
                record["app_search_status"] = "BLOCKED"
                record["repeated_search_status"] = "BLOCKED"
                record["playback_evidence"] = f"Could not launch {browser_channel} through Playwright: {browser_error}"
            browser = None
        if browser is not None:
            feature_smoke = await _smoke_test_existing_features(browser, base_url)
            batches = [records[index::MAX_WORKERS] for index in range(MAX_WORKERS)]
            await asyncio.gather(*(_browser_worker(browser, base_url, batch) for batch in batches if batch))
            await browser.close()
        else:
            feature_smoke = {"status": "BLOCKED", "error": browser_error}

    report = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "application_url": base_url,
        "browser": {"engine": "Playwright Python / Chromium driver", "channel": browser_channel, "headless": True},
        "rate_limits": {"http_concurrency": MAX_WORKERS, "browser_pages": MAX_WORKERS, "source_delay_seconds": 0.2, "max_player_clicks": 2},
        "scope": "UI search and in-app Google Drive preview. Playback requires decoded dimensions and media-time advancement; source HTTP status or iframe load alone is insufficient. Human semantic review is never inferred.",
        "browser_launch_error": browser_error,
        "source_http_reused_from": source_http_reused_from,
        "source_http_generated_at": source_http_generated_at,
        "selected_glosses": [entry.gloss for entry in entries],
        "feature_smoke": feature_smoke,
        "counts": _counts(records),
        "records": records,
    }
    final_report = report
    if merge_base is not None:
        merged = merge_report_records(merge_base, records, [entry.video_id for entry in library_entries])
        merged["generated_at"] = report["generated_at"]
        merged["application_url"] = report["application_url"]
        merged["browser"] = report["browser"]
        merged["rate_limits"] = report["rate_limits"]
        merged["scope"] = report["scope"]
        merged["source_http_reused_from"] = source_http_reused_from
        merged["source_http_generated_at"] = source_http_generated_at
        merged["feature_smoke"] = feature_smoke
        merged["merged_retry_glosses"] = [entry.gloss for entry in entries]
        merged["counts"] = _counts(merged["records"])
        final_report = merged

    if len(final_report["records"]) == len(library_entries) and {
        row.get("video_id") for row in final_report["records"]
    } == {entry.video_id for entry in library_entries}:
        merge_embedded_results(final_report)
        final_report["source_audit_merge_status"] = "PASS"
    else:
        final_report["source_audit_merge_status"] = "NOT_RUN_PARTIAL_SCOPE"

    full_library_run = len(final_report["records"]) == len(library_entries) and {
        row.get("video_id") for row in final_report["records"]
    } == {entry.video_id for entry in library_entries}
    output_label = "latest" if full_library_run else f"partial-{datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')}"
    final_report["output_label"] = output_label
    _write_reports(final_report, Path(output_dir), output_label)
    if full_library_run and Path(output_dir).resolve() != REPORT_DIR.resolve():
        _write_reports(final_report, REPORT_DIR, output_label)
    return final_report
