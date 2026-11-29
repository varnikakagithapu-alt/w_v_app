# SignBridge product upgrade checklist

## Priority 1 â€” correctness and truthful sign-resource labels

- **PASS** â€” Make fuzzy lookup return safely when no candidate exists.
- **PASS** â€” Keep repeated aliases and repeated mentions of the same sign to one result card.
- **PASS** â€” Label lesson words without a curated sign as official dictionary searches, not verified signs.
- **PASS** â€” Keep the duplicate-card regression coverage and add lookup tests for repeats and unmatched words.

## Priority 2 â€” accessible navigation and motion

- **PASS** â€” Add a keyboard-visible skip link and a clear focus indicator.
- **PASS** â€” Move focus into Learn and Practice when opening those views, and return it to the launching control on exit.
- **PASS** â€” Respect reduced-motion preferences.
- **PASS** â€” Improve contrast for small result numbering and the message character count.
- **PASS** â€” Keep the explanatory lookup disclaimer readable by limiting the orange badge style to its decorative icon.
- **PASS** â€” Apply reduced-motion preference to programmatic scrolling and return quiz focus to a visible control when the quiz launcher was hidden.
- **PASS** â€” Manually verify skip-link keyboard access, visible focus, and Learn/Practice focus restoration in the local browser.
- **NOT TESTED** â€” Test with a supported screen reader; the browser accessibility tree was inspected, but no screen reader was run.

## Priority 3 â€” install and cache safety

- **PASS** â€” The original product-upgrade app shell used `signbridge-v43`; this audit bumped it to `signbridge-v44` so installed clients can fetch the release-readiness fixes.
- **PASS** â€” Wait for install cache population and worker activation.
- **PASS** â€” Delete only old `signbridge-*` caches, preserving caches belonging to other GitHub Pages apps on the same origin.
- **PASS** â€” Cache all 26 small local fingerspelling photos with the offline app shell.
- **BLOCKED** â€” Verify install and offline behavior on a phone and after a real GitHub Pages deployment; deployment was explicitly disallowed for this review.

## Priority 4 â€” remaining product opportunities

- **PASS** â€” Browser-test known and unknown searches, Send/Ctrl+Enter and empty submission feedback, repeated lookup terms, Learn/Practice navigation, and console output in the local clone.
- **BLOCKED** â€” Test phone, tablet, and desktop layouts for horizontal overflow, control access, readability, contrast, keyboard focus, and skip-link behavior; the available browser cannot resize its viewport.
- **BLOCKED** â€” Run a supported screen reader against the deployed site; no screen-reader tool was available and deployment was disallowed.
- **NOT TESTED** â€” Review the experimental camera matcher with Deaf ISL users or qualified interpreters before expanding its claims or vocabulary.
- **NOT TESTED** â€” Consider teacher lesson organization only after the core learner flows and accessibility checks are validated.

## Verification in this review

- **PASS** â€” Rechecked the separate clone on `codex/product-upgrade` at base `cc997585`; existing edits and the tracked empty `ids_out.txt` remain intact, and no tracked files are deleted.
- **PASS** â€” Previous verification: `node --test` passed 12 tests, including manifest, service-worker, lookup, all-library Drive URL construction, exact target IDs, and access-caveat/fallback assertions. Current rerun results are recorded below.
- **PASS** â€” JavaScript syntax checks passed for app scripts, service worker, and test files.
- **PASS** â€” Manifest JSON, actual square PNG dimensions, icon paths, relative GitHub Pages start/scope, local HTML `href`/`src` references, and duplicate HTML IDs validated.
- **PASS** â€” `git diff --check` passed with CRLF recognized for the service worker file.
- **PASS** â€” Added square PNG app-icon variants at 192Ã—192 and 512Ã—512, declared with matching manifest dimensions, and included them in the offline shell.
- **PASS** â€” Changed the browser favicon to the square 192Ã—192 icon. A source scan found no common token/private-key patterns; this is not a complete secrets audit.
- **PASS** â€” Browser interaction and console checks were performed against the exact `codex/product-upgrade` clone served by VS Code Live Server at `http://127.0.0.1:5500/`; no public-site substitute was used.
- **PASS** â€” Rechecked the four Drive-backed sign entries and their exact resource URLs: HELLO `1q25_z8OFiFiWlSAKuESn4mw9Cytpxmr3`, THANK-YOU `1cZR2VpPZqc_DUKYBQAk2VBi_nkv9RcKG`, PLEASE `12PBqhCNHBw2uG8UArKmyoMeNFGjor3mH`, and HELP `1gOcGWvH7K9KADpVCQL27auAbzFl3OrG8`. App URLs were Drive `/preview` pages; the fallback URLs are the corresponding Drive `/view` pages. These are viewer pages, not direct video files; the Drive viewer contained a nested YouTube player.
- **PASS** â€” Checked these exact source URLs in a browser showing a Google Drive Sign in link: HELLO `https://drive.google.com/file/d/1q25_z8OFiFiWlSAKuESn4mw9Cytpxmr3/view`, THANK-YOU `https://drive.google.com/file/d/1cZR2VpPZqc_DUKYBQAk2VBi_nkv9RcKG/view`, PLEASE `https://drive.google.com/file/d/12PBqhCNHBw2uG8UArKmyoMeNFGjor3mH/view`, HELP `https://drive.google.com/file/d/1gOcGWvH7K9KADpVCQL27auAbzFl3OrG8/view`. All four showed Drive viewer pages, matching filenames, and video previews in that browser. This establishes access only in that test environment at that time; it cannot guarantee access for the user's account or other users.
- **PASS** â€” Reviewed library metadata and scope: all 135 Drive-backed entries use the same `/file/d/{ID}/view` URL helper; 123 carry `driveSource: 'islrtc'` and 12 carry `driveSource: 'community'`. The target four are in the community-shared group. A WAIT community item also showed its matching preview. An ISLRTC-attributed ACCOMMODATION item showed a Drive page/player but stayed black in the capture. The other 133 entries were not individually opened.
- **PASS** â€” The reported exact â€œAn unexpected error occurred. Please try again later.â€ message was not reproduced in the signed-out browser check; the user subsequently confirmed all four direct links play normally. No Drive API, sharing-permission settings, HTTP response headers/status, or DevTools Network panel were available, so the cause of the earlier transient/user-specific error remains unknown.
- **PASS** â€” Reproduced the embedded-preview failure in this browser: Drive's outer iframe loaded, but the nested player remained black/loading or reached a black end frame. The iframe `load` event only showed that Drive's page loaded, not that its nested video played. Source pages separately showed sign motion for HELLO, PLEASE, and HELP; THANK-YOU's source player started, but visible sign motion was not confirmed. Black end frames followed the short clips. These observations do not establish official sign accuracy.
- **PASS** â€” Updated video cards to avoid the unreliable nested Drive preview by default. They now explain that Drive access can depend on sharing settings, label the source link `Open Google Drive source (access may vary)`, and offer a separate official dictionary search fallback. This does not guarantee the Drive item will open or establish sign accuracy.
- **PASS** â€” Reopened the exact local clone after the change and searched HELLO. Confirmed the no-iframe sharing-access caveat, `Open Google Drive source (access may vary)` link, separate official dictionary search, favorite control, community-source attribution, and ISL grammar disclaimer. Browser Console showed no warning/error entries.
- **PASS** â€” User-confirmed manual source test (reported in this review, separate from automated tests): HELLO, THANK-YOU, PLEASE, and HELP all play normally when opened directly in Google Drive. This confirms the user can currently open those sources, but does not validate sign accuracy or in-app embedded playback.
- **PASS** â€” The app's Drive entries do not embed a player by design after earlier black-frame reports. Each card links externally and also offers an official dictionary search; the local HELLO card was inspected. Automated URL tests verify all 135 Drive-backed IDs follow the same `/view` URL pattern; they do not test browser playback or each card's navigation.
- **BLOCKED** â€” The local browser exposed no DevTools Network panel. Its Console showed no warning/error entries during the captures, but failed-request HTTP status, response headers, media request stalls, and provider embedding restrictions were not independently inspected. The exact low-level reason the nested player rendered black cannot be distinguished with available browser tools.
- **PASS** â€” Previous Live Server check (v40 at the time) loaded valid manifest JSON with relative start/scope; both PNG icons loaded at their declared dimensions. Current v44 manifest paths and dimensions are covered by the automated test suite.
- **PASS** â€” Camera-practice lifecycle: after permission was approved for this local test, the camera stream reached ready state at 640Ã—480. Switching from U1 to U2 stopped the stream. Manual HELLO selection and the U2 text reply appeared in the shared practice transcript. Camera-based sign classification was not validated because there were zero calibrated words.
- **BLOCKED** â€” The current in-app browser viewport measured 319Ã—764 CSS px (document scroll width 304 px), with no horizontal overflow and the visible skip link and header controls wrapping within the narrow view. The browser tool does not expose viewport resizing; 390Ã—844 phone, 768Ã—1024 tablet, and 1366Ã—900 desktop layouts remain unverified. Earlier attempted overrides also failed to change the viewport.
- **BLOCKED** â€” A `file://` launch was attempted with the approved browser tool and blocked by its URL policy (only HTTP/HTTPS is allowed). No workaround was attempted. Therefore file-protocol behavior was not browser-tested.
- **PASS** â€” Drive-backed cards avoid the unreliable nested preview, announce that file access can depend on sharing settings, and provide a separate official dictionary search if Drive fails. Non-Drive official dictionary previews retain their loading/error timeout guidance. The grammar disclaimer remains in `app.js`.
- **BLOCKED** â€” Real installation and offline behavior remain unverified; the in-app browser does not provide a phone installation test, and deployment was disallowed for this task.
- **BLOCKED** â€” Inspect the square app-icon variants in the deployed browser's Manifest panel and confirm they load without installability errors. The local automated manifest test confirms declared paths and dimensions; installability has not been verified.

## Manual browser QA â€” incomplete

Run these checks against the exact `codex/product-upgrade` clone in a browser. Keep each item marked **NOT TESTED** or **BLOCKED** until that check is performed and its result is recorded.

### Open the correct clone

- **PASS** â€” Opened the exact clone's `index.html` using VS Code Live Server. Confirmed title/interface and local URL `http://127.0.0.1:5500/`; this served `codex/product-upgrade` clone content.

### Browser behavior

- **PASS** â€” Search `hello`; confirmed HELLO card, existing community-source attribution, source-site link, and grammar disclaimer.
- **PASS** â€” Search unknown `xyzq`; confirmed useful fingerspelling/dictionary fallback and an official dictionary-search link, not a verified translation.
- **PASS** â€” Submit `hello hello thankyou thank you`; confirmed exactly two unique cards (HELLO and THANK-YOU) and the grammar disclaimer. Repeated HELLO submission also produced the expected separate lookup.
- **PASS** â€” Click **Send**, submit with Ctrl+Enter, and submit empty input; confirmed one result for Ctrl+Enter, cleared input, and helpful â€œType or speak a message firstâ€ feedback with focus returned to the input. The interface has **Send**, not a separate Search button.
- **PASS** â€” Open Learn and Practice, complete one quiz answer, and return to chat; confirmed both views open and focus returns to their launching controls. Tested Practice conversation manual word selection and U2 text reply.
- **PASS** â€” Captured local browser console logs after these flows; zero error/warning entries. The Network panel was not available, so HTTP failures/response codes are not confirmed.
- **NOT TESTED** â€” Earlier user-confirmed playback reports for HELLO and THANK-YOU are historical context only. The app now intentionally uses source-page links instead of in-app Drive embeds; visible playback via the card link is not confirmed for all four signs in the user's browser.
- **NOT TESTED** â€” If the user's browser still reports a Drive error, check the item's sharing access with its owner or authorized Google account. Do not change permissions or request credentials in chat. The signed-out browser check does not resolve account-specific errors.
- **NOT TESTED** â€” No separate in-app video playback test applies: Drive videos open externally rather than inside an embedded player. The user reports all four direct source videos play; visual/linguistic accuracy still requires review by Deaf ISL users or qualified interpreters. Do not infer accuracy from filenames or playback.

### Keyboard and responsive layout

- **PASS** â€” Reload and use only the keyboard to reach the skip link; Enter moved focus to main content with a visible 2.4px blue outline. Learn/Practice headings received focus on entry and focus returned to the launching controls on exit.
- **BLOCKED** â€” Inspect approximately 390Ã—844 (phone), 768Ã—1024 (tablet), and 1366Ã—900 (desktop). The browser viewport override did not change the actual 304 CSS px width, so requested breakpoints were not tested. At the available narrow width, no horizontal overflow was detected and core controls remained visible.
- **BLOCKED** â€” If a supported screen reader is available, check that headings, form controls, result updates, and navigation labels are announced. Record the screen reader and browser used.

### Accessibility and behavior review â€” 2026-10-21

- **PASS** â€” Reopened the exact upgrade clone at `http://127.0.0.1:5500/`. The browser accessibility tree exposed the skip link, main landmark, heading hierarchy, labeled message field and language selector, named controls, live result/status text, and source links. This is an accessibility-tree inspection, not a screen-reader test.
- **PASS** â€” Keyboard-only check: Tab focused the skip link; Enter moved focus to `main-content`, whose blue outline was visible. Tab then moved to the brand link. Learn opened with focus on its heading and returned focus to the Learn launcher; Practice opened with focus on its heading and returned focus to the Practice launcher.
- **PASS** â€” Inspected the HELLO card and Practice quiz card in the local browser. Source links are named, open a new tab with `noopener noreferrer`, Drive cards explain access variability and offer dictionary search, and displayed attribution says sign accuracy was not independently reviewed. The ISL grammar disclaimer remained visible after lookup.
- **PASS** â€” Checked local browser console through the available console log API: only the Live Server â€œLive reload enabledâ€ log was present. No browser error/warning was reported. A Network panel was unavailable, so individual request status codes and failures were not inspected.
- **PASS** â€” Static card/link review found that non-Drive cards and saved favorites linked to an official dictionary search URL but labeled the link â€œWatch official ISL sign.â€ Updated both labels to â€œSearch official ISLRTC dictionaryâ€; added a regression assertion. Drive labels and external-source fallback are unchanged.
- **PASS** â€” Updated the Learn action from â€œWatch signâ€ to â€œLook up signâ€ and changed the home copy to describe source pages and dictionary searches without implying every result plays a verified video.
- **PASS** â€” Replaced the broad footer attribution â€œSign sources: ISLRTCâ€ with distinct wording for the official dictionary and community-shared video sources.
- **PASS** â€” Service-worker review confirmed relative registration under the project subpath, `signbridge-v44` shell keys, install-time shell caching before activation, cleanup limited to old `signbridge-*` caches, query-insensitive local asset lookup, and cached-document fallback for offline navigation. Regression tests cover fallback/cache behavior and local shell resources.
- **PASS** â€” Static review of all 135 Drive IDs confirmed URL-safe IDs and the common viewer URL pattern in automated coverage. Other entries were not individually opened; link reachability and video contents remain unverified. Project metadata attribution and the UI caveat do not establish linguistic accuracy.
- **PASS** â€” Checked all 135 library records for gloss/category/alias fields, Drive ID syntax, duplicate IDs, and supported source metadata. All core fields were present and all IDs were unique and URL-safe. This audit added explicit `community` tags to the 12 already documented community entries; the other 123 retain `islrtc` project attribution. This does not verify link availability or sign content.
- **PASS** â€” Reviewed `manifest.json`, both declared icon files/dimensions, and service-worker source: relative start/scope support the GitHub Pages subpath; v44 cache contains the local app shell, icons, manifest, and alphabet images; activation deletes only older cache names beginning `signbridge-`. Automated tests cover these declarations and cache rules.
- **PASS** â€” Previous rerun on 2026-10-21 passed 13 tests and JavaScript syntax checks; `git -c core.whitespace=cr-at-eol diff --check` passed. Final release-readiness rerun passed all 18 tests, `node --check` for all discovered `.js` and `.cjs` files, `git -c core.whitespace=cr-at-eol diff --check`, and trailing-whitespace checks for the untracked checklist, tests, and helper module.
- **BLOCKED** â€” Runtime service-worker activation, Cache Storage contents, install prompts, offline reload/recovery, and cache interaction with another app were not verified in this browser session. Confirm these on an approved deployed HTTPS release; this task does not publish.
- **NOT TESTED** â€” Screen-reader announcement quality, individual availability/content of all sign links, and ISL accuracy remain open checks. ISL accuracy requires review by Deaf ISL users or qualified interpreters.
- **PASS** â€” Release-readiness audit on 2026-10-21 reviewed the complete worktree diff. No unexpected tracked-file deletions or duplicate result rendering were found. Dictionary-search links and the Learn action now distinguish lookup from video playback. Existing uncommitted changes were preserved.
- **PASS** â€” Service-worker registration previously swallowed failures without feedback. The app now announces that offline support is unavailable or could not be enabled while clarifying that online lookup remains usable; a regression assertion checks both messages and the relative registration path.
- **PASS** â€” Final release-readiness tests completed on 2026-10-21: 18/18 automated tests passed, all JavaScript syntax checks passed, and `git diff --check` passed. No commit, push, merge, or deployment was performed.

### Comprehensive final QA audit â€” 2026-10-21

- **PASS** â€” Reconfirmed the audit is on `codex/product-upgrade`, based at `cc997585`. The pre-existing upgrade changes and untracked files remain present; no tracked files are deleted. The separate clone is the only repository modified.
- **PASS** â€” Reviewed all tracked diffs and all eight pre-existing untracked upgrade artifacts. Found one inconsistent dictionary-link label on fingerspelling cards and result status copy that implied video playback was ready. Updated the card to `Search official ISLRTC dictionary` and changed status copy to describe lookups and source links without promising playback.
- **PASS** â€” Added automated assertions for the fingerspelling dictionary-link label and lookup status wording. Added an automated homepage check for unique IDs, valid in-page anchors, and existing local `href`/`src` resources.
- **PASS** â€” Static homepage resource scan: 88 IDs, no duplicates, no unresolved in-page anchors, and all 9 local `href`/`src` references exist. External links were not all opened.
- **PASS** â€” Rechecked library metadata in automated coverage: 135 Drive IDs are unique and URL-safe, every record has required metadata, and source attribution is explicitly `islrtc` or `community`. URL construction is verified; individual reachability/content for all 135 resources is **NOT TESTED**.
- **PASS** â€” Confirmed all generated official dictionary result links now use `Search official ISLRTC dictionary`; none are described as video playback. Drive sources use an access-caveat label and a separate dictionary-search fallback. User-supplied accuracy disclaimers remain in place.
- **PASS** â€” Code review found four `innerHTML` uses in Practice: three clear containers and one fixed, constant placeholder option. User-controlled text, aliases, and sign metadata are inserted with `textContent` or DOM nodes; no `document.write`, `eval`, or `new Function` use was found. Outbound new-tab links use `noopener noreferrer`. This source scan is not a full security audit.
- **PASS** â€” Final rerun on 2026-10-21: 19/19 automated tests passed, `node --check` passed for all 15 discovered `.js`/`.cjs` files, `git -c core.whitespace=cr-at-eol diff --check` passed, and homepage ID/resource checks passed.
- **BLOCKED** â€” The available browser cannot resize to the specified 320Ã—700, 390Ã—844, 768Ã—1024, or desktop viewport. Historical narrow-width observation was 319Ã—764 CSS px and cannot substitute for those viewport tests.
- **BLOCKED** â€” Deployed HTTPS manifest installability, real installation, service-worker runtime/cache behavior, offline reload/recovery, and cache coexistence remain unverified because publishing was prohibited.
- **NOT TESTED** â€” No supported screen reader was available. Accessibility-tree inspection and keyboard focus checks are documented separately and do not establish screen-reader announcement quality.
- **NOT TESTED** â€” No Deaf ISL user or qualified interpreter reviewed sign accuracy. Playback, file names, and project attribution do not establish linguistic accuracy.
- **NOT TESTED** â€” No live HTTP status/headers or complete DevTools Network request audit was available. All 135 external Drive and official dictionary links were not individually opened.

### After an approved release â€” deployed HTTPS only

- **BLOCKED** â€” On the deployed HTTPS site, inspect DevTools â†’ Application â†’ Manifest; confirm the manifest loads and icons render without installability errors. Use a real phone for the phone installation experience; desktop device emulation is not a substitute.
- **BLOCKED** â€” In Application â†’ Service Workers, confirm the worker is active for the SignBridge scope. In Cache Storage, confirm the current `signbridge-v44` app cache contains the shell and local letters images. Do not clear unrelated application caches.
- **BLOCKED** â€” With the site loaded once online, enable DevTools offline mode and reload. Confirm the cached interface and local resources work; note that hosted videos, fonts, dictionary pages, and MediaPipe assets require network access.
- **BLOCKED** â€” Re-enable the network, reload, and confirm the site recovers and updates normally. Check that caches belonging to other apps remain untouched.
- **NOT TESTED** â€” Ask Deaf ISL users or a qualified interpreter to review language accuracy and resource labeling before presenting the upgrade as ready for public use.

## Audit notes

- **PASS** â€” The app is a static HTML/CSS/JavaScript project with no package manifest or build step. GitHub Actions publishes the repository root to Pages on pushes to `main`.
- **PASS** â€” Code inspection confirms offline cache coverage for local HTML, CSS, JavaScript, manifest, icons, and fingerspelling images. Hosted Drive videos, Google Fonts, the dictionary search page, and MediaPipe code/model require network access.
- **PASS** â€” Existing features remain represented in the reviewed source: multilingual text and browser speech input, official dictionary fallback, curated video lookups, local-only favorites and calibration samples, learning sections, a quiz, and experimental single-hand camera practice.
- **PASS** â€” The product documents phrase lookups as references rather than sentence-level ISL translation, and camera recognition as experimental and user-calibrated.
- **PASS** â€” No user account, synchronized progress, teacher workflow, or verified general sign-language recognition is implemented; this upgrade does not add claims for those capabilities.

## Practice / Quiz review - 2026-10-31

- **PASS** - Root cause: `openPracticeQuiz()` called `scrollIntoView({behavior:'smooth'})` and immediately called `window.scrollTo({left:0, behavior:'instant'})`. Replaying that sequence in Chrome at 320x700 left scrollY at 0 and the Practice section 2634 px below the viewport. Removing the second call allows the intended scroll to finish. The app had no negative ancestor position or horizontal overflow in the measured viewports; the literal left-edge clipping in the reported screenshot did not reproduce.
- **PASS** - Chrome 156 through DevTools Protocol loaded the original project at `http://127.0.0.1:8000/` and rendered exact CSS viewports 320x700, 390x844, 768x1024, and 1366x768. At each size, scrollX was 0, document scrollWidth equaled clientWidth, Practice headings and question number stayed inside the viewport, and answer choices fit after confirmation. The Practice panel began at x=10 on phone sizes, x=20 at 768px, and x=115.5 on desktop; no ancestor crossed x=0.
- **PASS** - Audited all 135 quiz library entries: all use external Google Drive video IDs; none currently provide a local `src`, `image`, or letter visual. The quiz now explicitly says no sign visual is shown in the card, directs learners to open and watch the source, keeps the external button and official ISLRTC fallback visible, states playback cannot be verified, and requires confirmation before answer choices appear.
- **PASS** - Browser interaction verified wrong answer feedback, correct answer after a wrong first attempt (score remains 0/10 per the first-attempt rule), next question, and a correct first attempt on the next question (score becomes 1/10). Practice conversation tab, keyboard Tab/Enter access to the confirmation control, search, favorites, and Learn mode also worked.
- **PASS** - Browser Console inspection found no application JavaScript exceptions or warnings. One external Google Fonts CSS request failed with `net::ERR_FAILED` in the network-restricted test environment.
- **PASS** - `node --test` passed all 20 existing automated tests (0 failures). `node --check` passed for all discovered `.js` and `.cjs` files. `git -c core.whitespace=cr-at-eol diff --check` passed.

### Isolated restoration workspace QA - 2026-11-29

This section records the current browser and regression results for `signbridge-restoration-work-20261129`. Earlier sections above describe earlier workspaces and dates; they are historical and do not replace these results.

#### Browser behavior

- **PASS** - Playwright-controlled Chrome loaded the actual local clone over HTTP at `http://127.0.0.1:8769/`. The app title and homepage rendered; no failed local requests or local HTTP responses at 400+ were observed.
- **PASS** - The verification dashboard initially requested a missing /favicon.ico and got 404. Added an explicit link to the existing 192px PNG icon; repeat checks loaded the icon with HTTP 200 from both HTML pages.
- **PASS** - Exact viewport checks at 320x700, 390x844, 768x1024, and 1366x768. Each document width equaled the viewport width; horizontal overflow was false. Main content x positions were 10, 10, 20, and 123 CSS px respectively.
- **PASS** - HELLO lookup produced one result card, retained the ISL grammar disclaimer, and showed a Drive source link plus the separately labelled official dictionary search.
- **PASS** - Unknown `qzxqz` showed letter-by-letter references and the official dictionary link. Its status now names the entered word and clearly says this is fingerspelling, not a whole-word sign.
- **PASS** - Repeated `hello hello thankyou` produced two unique cards (HELLO and THANK-YOU), with duplicate HELLO mentions collapsed.
- **PASS** - Saved HELLO appeared in My Signs and remained after a page reload in the same browser profile.
- **PASS** - Learn opened on letter A, Next moved to B, and exit restored focus to the Learn control.
- **PASS** - Quiz confirmation exposed answer choices; an answer produced correct feedback and enabled Next. Browser testing found that CSS had made the HTML-hidden choices visible before confirmation; `.quiz-options[hidden]{display:none}` now fixes this, and an automated regression check covers it. This interaction test did not independently watch every quiz source video.
- **PASS** - Practice conversation accepted a typed HELLO reply and rendered it in the shared practice transcript.
- **PASS** - A synthetic browser camera stream reached active preview state. The calibration dialog opened, listed 135 curated words, accepted HELLO selection, and reported no clear hand in the synthetic frame; no calibration sample was claimed. A separately denied camera permission produced an understandable error and preserved manual selection.
- **PASS** - The configured local FastAPI health check returned `Connected` in Chrome after allowing the local test origin through the backend's test-only CORS environment variable. With no API configured, the app clearly reported frontend-only mode.
- **BLOCKED** - Live speech recognition did not transcribe real speech in headless Chrome; the synthetic microphone session ended with `audio-capture`. The browser's native speech output also raised its error event instead of producing audible speech. A test double confirmed the new Speak message control passes draft text and selected language to Web Speech, but human-audible TTS and real-microphone STT still need a normal browser/device check.
- **PASS** - Browser keyboard check focused the skip link first; Enter moved focus to `main-content`, which had a visible solid outline. Learn and Practice headings receive focus on entry and Learn focus returned to its launcher. Reduced-motion preference was active during automated interaction checks.
- **PASS** - Runtime DOM inspection found no visible unnamed buttons; the page exposed semantic headings/landmarks and 15 live/status regions. These checks do not substitute for assistive-technology testing.
- **PASS** - No uncaught application page errors or failed local requests were recorded. Google Drive/YouTube frames emitted provider-side console errors/warnings (including an unload permissions-policy message and cross-origin postMessage warnings); aborted telemetry requests were also observed during navigation.
- **PASS** - Contrast check measured muted text `#64708a` against page background `#f7f9fd` at approximately 4.71:1; the lead, helper, and counter use that color. This is targeted coverage, not a full WCAG audit.
- **BLOCKED** - No screen reader was run. Announcement quality, dialog interaction, and nonvisual quiz/search use require a human screen-reader pass.

#### Video results for all 135 entries

- **PASS** - The preview-only dashboard processed all 135 entries; its result is explicitly `playbackStatus: not-tested` because an outer iframe load is not media playback evidence.
- **PASS** - A separate Playwright audit opened all 135 exact Drive `/view` URLs (all returned HTTP 200), clicked the nested player when available, and required decoded video dimensions plus media-time advancement before recording playback. Maximum concurrency was three initially, then two for one slower retry of unverified entries; no further retries were made.
- **PASS** - Playback was confirmed by media-time advancement for 73/135 entries. HELLO and THANK-YOU were confirmed in this browser pass. HELLO also played inside the app's embedded result card: nested video time advanced from 0.00 to 2.11 seconds at 640x360.
- **NOT TESTED** - Playback remains unverified for 62/135 entries, including PLEASE and HELP in this automated browser run. All Drive viewer requests returned HTTP 200, but that alone does not establish media availability or playback. No resource was labelled unavailable without direct evidence.
- **NOT TESTED** - Semantic sign relevance and ISL accuracy for all 135 entries. The user previously reported direct playback for HELLO, THANK-YOU, PLEASE, and HELP; this does not establish correctness. Review by Deaf ISL users or qualified interpreters is still required.
- **PASS** - Per-entry source URL, HTTP response, playback evidence/status, and semantic-review status are recorded in `docs/sign-library-playback-qa-2026-11-29.csv` and `.json`.

#### PWA, deployment configuration, and regression checks

- **PASS** - In an isolated browser profile, the manifest returned HTTP 200, relative `start_url` and `scope` were `./`, and the 192x192 and 512x512 PNG icons decoded at their declared dimensions.
- **PASS** - Earlier local service-worker check (v54): activation succeeded; offline reload returned the SignBridge homepage and preserved a synthetic unrelated cache.
- **PASS** - Code review confirms Pages assets and service-worker registration use relative project paths; production API metadata is blank by default; optional API injection accepts public HTTPS origins only; Render has manual deployment (`autoDeploy: false`) and CORS is configured for the GitHub Pages origin.
- **BLOCKED** - No public Pages or Render deployment was made. Production HTTPS service-worker install, deployed offline recovery, and production API connectivity have not been tested. No credentials or deployment approval were used.
- **PASS** - Final frontend test suite before this follow-up: 76/76; backend suite: 12/12; JavaScript syntax: 30 files; Python compilation: 7 source files; 135-entry structural sign audit: 135 unique IDs, 0 duplicate glosses, 0 malformed entries; `git diff --check`: passed.
- **PASS** - Fixed two reproducible issues: unknown fingerspelling status previously showed a blank gloss, and quiz answer choices visually escaped the `hidden` state. The Practice module import now matches the page's app-module URL; service-worker cache version was advanced to v54 before this follow-up; this follow-up advanced it to v55.

#### Release status

- **BLOCKED** - The isolated copy is not ready for public release: 62 videos remain playback-unverified; real-device speech input/output and screen-reader behavior are unverified; semantic review of all 135 signs is pending; deployed HTTPS/PWA behavior and the production backend are not tested.
- **PASS** - Safe to continue review within this isolated copy. No original checkout or linked worktree was changed; no branch switch, commit, push, merge, or deployment was performed.
- **NOT TESTED** - Public site behavior for this restoration copy. The live website was intentionally not substituted for the local clone or modified.
### Release preparation follow-up - 2026-11-29

#### Speech input/output

- **NOT TESTED** - Human TTS on a normal device and STT with a real microphone. The earlier headless browser emitted a native speech error and STT ended with `audio-capture`; the mock only verified the Web Speech call arguments. Instructions and expected errors are in `docs/SPEECH_DEVICE_TESTS.md`.
- **PASS** - Prepared supported/unsupported capability checks, spoken-output and transcription procedures, microphone-denial/no-speech cases, and expected clear user-facing messages. No physical-device case is marked complete.

#### Video evidence and ISL review

- **PASS** - Investigated the 62 playback-unverified entries using the existing evidence: all 135 Drive viewer URLs returned HTTP 200; 73 had decoded dimensions and media-time advancement; 62 did not progress after the recorded retry. The evidence does not distinguish Drive permission, embedding restrictions, unavailable media, or browser/network causes. None of the 62 was relabelled unavailable or verified from HTTP 200/iframe load.
- **PASS** - The captured first-attempt evidence for those 62 was 9 without an inspectable video element, 50 with readyState 0, 1 with readyState 1, and 2 with readyState 4; all 62 retries showed readyState 0 and no time advance. These state values describe the test browser only; they do not identify the provider-side cause.
- **PASS** - Preserved all 135 original Drive IDs and source URLs. Updated the per-entry playback CSV/JSON with separate permission, embedding, availability, cause, and semantic-review assessments. The 62 cause assessments are explicitly inconclusive; permission/access cause is not determined.
- **PASS** - Created `docs/isl-human-review-sheet-2026-11-29.csv` with all 135 glosses, exact video references, current playback evidence, reviewer confirmation, linguistic accuracy, context/meaning, corrections, reviewer qualification/date, and review status. Every human review remains `NOT_REVIEWED`.
- **NOT TESTED** - No Deaf ISL user or qualified interpreter reviewed these signs. The guide `docs/ISL_HUMAN_REVIEW_GUIDE.md` explains the review fields and evidence boundary.

#### Accessibility and deployment preparation

- **PASS** - Code inspection covered semantic landmarks/headings, labels/names, focus indicators, live regions, hidden quiz answers, and reduced-motion styling. Added roving focus plus Left/Right/Home/End keys for Practice tabs; a real local Playwright check confirmed selected state, visible panel, focus return, and no page errors.
- **NOT TESTED** - Screen-reader compatibility and Deaf-user experience; follow `docs/ACCESSIBILITY_HUMAN_TESTS.md`.
- **PASS** - Reviewed Render Blueprint and Pages workflow configuration. Deployment steps and source-health/CORS/PWA/offline checks are written in `docs/PRODUCTION_DEPLOYMENT_CHECKLIST.md`.
- **BLOCKED** - No public Render service/API URL or production GitHub variable was verified; no credentials or deployment authorization were used. The deployed Pages/PWA/backend checks remain untested.

#### Follow-up regression checks

- **PASS** - Frontend suite after this follow-up: 79/79; practice tab keyboard-navigation regression covered; report/review sheet preserve all 135 IDs and leave reviewer judgments blank.
- **PASS** - Final backend suite: 12/12; JavaScript syntax: 32 files; Python compilation: 7 source files; structural sign audit: 135 valid unique IDs; `git diff --check`: passed.
- **PASS** - Current cache version is `signbridge-v55`. In a fresh local Chrome context, the v55 worker controlled the root page, offline reload returned the SignBridge homepage, and a synthetic unrelated cache remained present.
- **PASS** - Work remains only in the isolated restoration clone on `codex/fix-duplicate-sign-results` at `d62ff44`. No original checkout or linked worktree was changed; no commit, push, merge, or deployment occurred.

### Python Playwright in-app verification addendum - 2026-11-29

This addendum covers the local SignBridge UI and its nested Drive/YouTube player. The earlier 73 confirmed / 62 unverified statuses above describe a separate direct-source-page audit; those original statuses remain intact and are not contradicted or overwritten.

#### Verification implementation and source checks

- **PASS** - Added an optional Python verification package that reads `assets/scripts/sign-library.js` directly, parsed all 135 entries, found no malformed URLs, missing aliases, duplicate IDs, or duplicate glosses, and matched all 135 original video IDs against the existing playback report.
- **PASS** - HTTPX checked all 135 original Google Drive `/view` URLs. All returned HTTP 200 with final host `drive.google.com`. The corrected browser run reused this same-day HTTP result by exact ID rather than repeating provider requests. HTTP 200 is recorded only as page reachability.
- **PASS** - Playwright for Python with the installed Microsoft Edge channel opened the exact local workspace at `http://127.0.0.1:8000/`; no deployed site was substituted.
- **PASS** - All 135 English lookups matched the expected result gloss and original Drive ID through the app UI. A second identical submission passed the per-turn card count check for all 135 entries.
- **PASS** - All 135 nested in-app videos produced decoded dimensions of 640x360 and media-time advancement between 1.87 and 2.83 seconds after player interaction. This confirms playback started in this local headless Edge run; it does not confirm the full clip completed or the sign meaning is correct. No playback failures or inconclusive entries remained in this in-app run.
- **PASS** - The initial run exposed and fixed a verifier error: hidden SignBridge camera preview videos had been included in player diagnostics. The verifier now accepts only Drive/YouTube frames and clicks Drive's visible Play control. The final GIRAFFE row was re-run after fixing an asynchronous browser-dialog race and merged by original video ID.
- **PASS** - Ran local UI smoke checks for homepage, saving HELLO, Learn entry/exit, Practice entry/exit, and quiz launch. Camera permission/capture, quiz answering, microphone speech, and physical-device speech were not part of this run.
- **PASS** - Updated `docs/sign-library-playback-qa-2026-11-29.csv/.json` with separate app lookup, repeat-search, and embedded-playback fields while preserving each prior direct-source status, source ID, evidence, and unreviewed semantic status. New detailed reports are `docs/sign-library-python-verification-latest.csv/.json` and mirrored under `backend/app/verification/reports/`.
- **PASS** - App workers recorded no failed requests to local app resources. Google provider frames emitted blocked Google OGS callout/CSP and unload-policy messages; external requests aborted as test frames were cleared. One generic provider-side console message reported HTTP 503, but its request URL was not captured and it was not reproduced as a playback failure.
- **NOT TESTED** - The source-page audit's old 62 `playback-not-verified` values have not been re-run as direct-page tests in this addendum. The per-entry `appEmbeddedPlaybackStatus=PLAYBACK_CONFIRMED` fields reflect the separate actual in-app test above.

#### FastAPI report access and regression checks

- **PASS** - Added read-only verification summary, per-ID, and CSV/JSON report routes behind a constant-time bearer-token check. They return 404 when the optional token is unset or incorrect, read only fixed report filenames, and do not fetch arbitrary URLs or run browsers remotely.
- **PASS** - Browser runs remain local CLI operations; no public run-start endpoint was added. The optional verification dependencies are isolated in `backend/requirements-verification.txt`, not the production `backend/requirements.txt`.
- **PASS** - Final verification after implementation: 78/78 frontend tests; 26/26 backend pytest tests (15 subtests); JavaScript syntax checks for 32 files; Python compilation for 13 files; 135-entry structural audit with 135 unique IDs and no malformed entries; report ID/status integrity checks; and `git diff --check`.
- **PASS** - Work remains on the existing `codex/fix-duplicate-sign-results` branch. No original checkout or linked worktree was edited; no branch switch, commit, push, merge, or deployment occurred.
- **NOT TESTED** - No screen reader or Deaf ISL user/qualified interpreter review was performed. All 135 human semantic-review statuses remain pending.
- **NOT TESTED** - Deployed HTTPS PWA/offline behavior, physical-device microphone/speech output, and camera permission behavior were not re-tested here; no deployment was made.
