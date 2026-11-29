# ISL sign review guide

The review sheet `docs/isl-human-review-sheet-2026-11-29.csv` contains all 135 existing entries, exact glosses and existing Drive IDs/source URLs, source-attribution metadata, and the current playback evidence. It has no human decisions prefilled; all rows start `NOT_REVIEWED`.

## Who should review

Use Deaf ISL users and/or qualified ISL interpreters with relevant regional, educational, or domain expertise. Playback confirmation and an `islrtc` or `community` metadata tag are not proof of linguistic correctness.

## How to review each row

1. Open the source URL and confirm that the video is actually visible/playable in your account/browser. Record the outcome separately from sign accuracy; do not infer access from HTTP 200.
2. Confirm the video depicts the intended concept and is understandable in context. Consider regional variation, inflection, non-manual markers, handedness, movement, register, and whether the gloss is too broad or narrow.
3. Enter reviewer name/qualification and date. Mark `reviewer_confirmation` only after personally reviewing the source.
4. Fill `linguistic_accuracy` and `context_and_meaning` with a short evidence-based decision. Put a precise correction or replacement gloss/context in `corrections_required`; never replace video IDs without a verified source and authorized change.
5. Set `review_status` to `REVIEWED_APPROVED`, `REVIEWED_CORRECTION_REQUIRED`, `SOURCE_UNAVAILABLE`, or `REVIEW_BLOCKED`. Keep it `NOT_REVIEWED` when no qualified review occurred.
6. Do not describe the app as an accurate sentence translator. It provides lookups; ISL grammar differs from English and other spoken languages.

The generated sheet is a working review aid, not a certification. Consensus, disagreements, and regional variants should be documented rather than silently collapsed.
