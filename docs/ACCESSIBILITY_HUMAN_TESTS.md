# Accessibility human test checklist

## Verified in code/local automation

- **PASS** - The page has a skip link, main landmark, hierarchical headings, associated labels for the primary message and U2 reply fields, named buttons, and live regions for lookup, status, favorites, quiz feedback, practice, and calibration updates.
- **PASS** - Keyboard checks previously confirmed the skip link receives initial focus, Enter moves focus to the main landmark, visible focus uses a 3px blue outline, Learn receives focus on entry, and Learn focus returns to its launcher. Reduced-motion behavior and all four responsive viewport sizes were checked in Chromium.
- **PASS** - The quiz answer choices now remain hidden until the learner activates the “I watched” confirmation. Focus and quiz panel state are covered by automated checks.
- **PASS** - Muted text `#64708a` against page background `#f7f9fd` measured about 4.71:1. The automated check covers selected theme text, not every foreground/background state or WCAG criterion.
- **PASS** - Practice tabs now use roving focus: Left/Right changes tabs and Home/End moves to the first/last tab. Automated test coverage is in `tests/practice-flow.test.cjs`.

## Human testing - still NOT TESTED

Record the assistive technology and version, browser and version, OS, viewport/zoom, tester, date, and result for each item. Do not mark a row PASS based only on DOM inspection or Playwright.

- **NOT TESTED** - Screen reader: use a supported reader/browser combination (for example NVDA with a browser it supports, or Windows Narrator with Edge). Confirm the main landmark, heading order, skip link, input labels, button names, and navigation are announced in a useful order.
- **NOT TESTED** - Search updates: submit a known word and an unknown word. Confirm the result/status text and ISL grammar disclaimer are announced without moving focus unexpectedly. Check repeated submissions and whether favorite-save/remove state is communicated.
- **NOT TESTED** - Speech controls: check microphone pressed/listening state, unsupported-browser message, permission-denied message, no-speech message, TTS error/completion, and U2 equivalents. See `docs/SPEECH_DEVICE_TESTS.md`.
- **NOT TESTED** - Quiz tabs: enter the tablist with Tab, switch with Left/Right, Home/End, and Enter/Space. Check selected tab and panel are announced; verify hidden answer choices are absent before confirmation and present afterward.
- **NOT TESTED** - Calibration dialog: open it, verify the dialog title and initial focus, move through controls, close with the Close button and Escape, and check focus returns to the launching control. Check camera and calibration errors are announced.
- **NOT TESTED** - Zoom and display: inspect 200% and 400% browser zoom, text resizing, high contrast/forced colors, and reduced motion. Check that no controls, error text, focus indicator, or source link is clipped or conveyed by color alone.
- **NOT TESTED** - Contrast: run a full automated contrast scan and manually inspect text over actual backgrounds, disabled controls, selected quiz answers, focus outlines, borders needed to identify controls, and status/error colors. The current 4.71:1 check is only a targeted sample.
- **NOT TESTED** - Deaf-user experience: have Deaf ISL users review source links, the learning/quiz instructions, disclaimers, and whether the wording implies verified translation. This is separate from screen-reader testing and linguistic review.

No screen-reader session or Deaf-user review has been performed for this checklist.
