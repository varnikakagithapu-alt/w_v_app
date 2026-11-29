"""Run the local SignBridge verification workflow: python -m app.verification."""

from __future__ import annotations

import argparse
import asyncio
import json
import os

from .runner import DEFAULT_BASE_URL, run_verification


def main() -> None:
    parser = argparse.ArgumentParser(description="Verify sign lookup and in-app video playback locally.")
    parser.add_argument("--base-url", default=os.environ.get("SIGNBRIDGE_BASE_URL", DEFAULT_BASE_URL))
    parser.add_argument("--max-signs", type=int, help="Run a small prefix only; omit to verify all source entries.")
    parser.add_argument("--browser-channel", default="msedge", help="Installed Playwright Chromium browser channel.")
    parser.add_argument("--reuse-source-http", help="Reuse HTTP evidence from a prior JSON report when IDs match exactly.")
    parser.add_argument("--gloss", action="append", help="Verify one selected gloss; may be supplied more than once.")
    parser.add_argument("--merge-report", help="Merge the selected result(s) by original ID into an existing full report.")
    args = parser.parse_args()
    result = asyncio.run(run_verification(
        args.base_url,
        max_signs=args.max_signs,
        browser_channel=args.browser_channel,
        reuse_source_report=args.reuse_source_http,
        glosses=args.gloss,
        merge_report=args.merge_report,
    ))
    print(json.dumps(result["counts"], indent=2))
    if result.get("output_label") == "latest":
        print("Full reports updated under docs/ and backend/app/verification/reports/.")
    else:
        print(f"Partial reports written as {result.get('output_label')} under docs/; the full latest report was preserved.")


if __name__ == "__main__":
    main()
