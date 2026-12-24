# QA report: DSA Mastery in Java

**Date:** 24 December 2026. **Build tested:** `dsa-mastery-java-course.html`, 6,788,111 bytes (6.79 MB), built at 21:05 UTC by the final `npm test` run, from branch `dsa-mastery-java-course` (commit `4d634dc` plus the uncommitted QA changes listed below). **Machine:** Linux (Amazon Linux 2023), Intel Xeon Platinum 8488C, 8 cores; Node 24.24.0, Playwright 1.66.1 (Chromium 161.0.8219.4, Firefox 162.0.1), Amazon Corretto 21.0.13, PowerShell 7 for Linux, axe-core through `@axe-core/playwright`.

## Summary

- `npm test` (`node tests/run-all.mjs`) passed: 25 steps passed, 0 failed, 1 skipped (WebKit cannot start on this machine). It took 15.4 minutes. The browser suites ran 1,123 checks and the unit tests 74.
- Every item of the brief's B9 list passes in Chromium and in Firefox (`tests/e2e/b9.mjs`, 81 of 81 checks in each).
- I made five small fixes in `src/` and two in the tests and `package.json` (listed below). The second QA engineer made fourteen layout and print fixes during the visual review (see [Screenshots](#screenshots)).
- One check failed once in 16 runs of its suite and could not be reproduced (see [An intermittent failure](#an-intermittent-failure)).
- Not tested: Safari and the iPhone (WebKit cannot run here), the harness scripts on real Windows and macOS, and a real screen reader.

## What was tested

All results are from the final run of 24 December 2026 on the build above. Logs are in `.work/qa/run-all/` (not committed).

| Step | What it covers | Result | Time |
|---|---|---|---|
| `tools/validate.mjs` | the content validator: 237 problems, 28 modules | 0 errors, 0 warnings | 1 s |
| `tools/run-java.mjs` | every problem's Java checks with JDK 21 (cached) | 237 cached, 0 failed | 1 s |
| `tools/run-examples.mjs` | worked examples, drills and templates (cached) | 714 cached, 0 failed | 0 s |
| `tools/verify-widgets.mjs` | every visualiser against its Java mirror | 110 engines, 821 inputs, 10,560 steps match | 28 s |
| `tools/build.mjs` | validates again and writes the file | 6.79 MB | 5 s |
| unit `plan`, `quiz`, `sched` | plan engine, quiz matching, schedulers | 33, 23 and 18 tests pass | 0 s |
| `core-shell` (new) | first run; all 28 main routes (one h1 and a title each), unknown routes, Back and Forward; search (`/`, Ctrl+K, arrow keys); the sidebar, the rail and drawer, the phone tab bar and More sheet, 44 px touch targets; skip link, focus rings, tabs and dialogs; revision mode, themes, system dark and reduced motion, text sizes; reopening at the last screen and scroll; the focus timer with pauses; copy buttons and external links; the theme applied before the first frame; no layout shift while booting; the documented `DSA.util` helpers; the file input from the keyboard; axe-core on Welcome, Notes, the Settings pages, Learn, Practice, Reference, Glossary, Page not found, the search and reset dialogs and the More sheet (46 scans) | 60 of 60 | 51 s |
| `core-storage` (new) | settings survive a reload; the 300 ms debounce and the save on `pagehide`; export → reset (RESET only, backup first) → undo; reset → import (Replace) → undo; Merge; files that cannot be imported; other localStorage keys left alone; blocked storage; damaged data; a full quota; another tab saving; a newer schema; Notes and its Markdown export; drafts in IndexedDB; the size of six months of progress | 49 of 49 | 13 s |
| `core-import` (new) | the real 90-day guide (its HTML read from the `dsa-90-day-guide` branch): two attempts logged in its own form and its own export file; this course reads the guide's key from the same browser and from the file, maps ids, outcomes, defects and retries, and never changes the guide's key; a hand-made export with every record type; restoring a backup on a second device from Welcome | 22 of 22 | 3 s |
| `problem-flow` (new) | the P0560 practice round trip with a fake clock (hand-example gate, hints at 20, 28 and 33 minutes, a reload mid-attempt, the weekday stop at 40, the solution protocol, the debrief, retries, the insight card); every harness kind (design, driver, checker with stress, judge-style CSES1068 with `bash run-tests.sh` and `run-tests.ps1`, the original RS01) downloaded and run with real JDK 21; RESULT lines pasted back; tampered and wrong-suite lines refused; idea and code retries up to "mastered" | 71 of 71 | 25 s |
| `problem-modes` (new) | OA, mock, guided, warm-up and weekend modes; paste blocked; hidden inputs in OA harnesses; a failed retry restarting the schedule; extra-bank pages; the bank's search, filters, sorting and paging; revision mode; notes; pause and resume; one attempt per problem; reading the solution early; manual logs; the explain-aloud timer | 82 of 82 | 10 s |
| `problem-editor` (new) | the code editor (indenting, braces, bracket matching, the Esc-then-Tab exit, undo, no autocorrect, 16 px fields on phones); a keyboard-only attempt and bank search; the render time of all 237 problem pages and of the bank | 41 of 41 | 8 s |
| `problem-a11y` (new) | axe-core and sideways scrolling on 11 practice-screen states, both themes, 1440 and 390 px | 44 scans, 0 findings | 40 s |
| `widgets` (new) | all 110 engines draw every step of a sample (1,599 steps) with the right Java line and variables and no sideways scrolling at 360 px; for one engine per family: keyboard-only prediction flows, print snapshots, reduced motion, input checks and axe-core (168 scans); all 127 lessons render and the 116 with a trace mount their visualiser; at 360 px DP tables keep the current cell in view (124 states) and wide stages scroll with the arrow keys | 59 of 59 | 101 s |
| `learn.e2e` (existing) | lessons, Try it, traces, Parsons, quizzes, review, drills, reference, glossary | 226 of 226 | 18 s |
| `plan-flow`, `plan-keyboard`, `plan-a11y` (existing) | the plan engine on Today, Session, Plan, Progress, Log, Atlas and Bugs | 131, 22 and 8 of the same | 87 s |
| `interview-flow`, `interview-keyboard`, `interview-a11y` (existing) | the interview bank, mocks, OA simulations, companies, projects, the M28 codebase round | 155, 26 and 5 of the same | 298 s |
| `b9` (new) | the B9 list, item by item (next section) | 81 of 81 in Chromium | 103 s |
| `b9` in Firefox | the same suite in Firefox 162 | 81 of 81 | 134 s |
| `b9` in WebKit | | skipped: WebKit cannot start here | |

The new suites take the page from `COURSE_HTML` (default: the root file) and keep their scratch files in `.work/qa/<suite>/`. Their shared helpers are in `tests/e2e/qa-lib.mjs`. The older throwaway tests in `.work/app-core/`, `.work/app-problem/` and the `.work/widgets*/` folders are rewritten in these suites for the finished app. Two parts were not carried over: the gzip variants of a development build (the real build is already gzip) and the token contrast script (axe-core checks the rendered contrast).

## The B9 checklist

| B9 item | Evidence (`tests/e2e/b9.mjs` unless noted) | Result |
|---|---|---|
| First-run setup | A first run opens Welcome with the defaults (Purvam, today, Standard). Start is refused until the integrity statement is ticked. The profile, pace and planned placement are saved. Today then shows Day 1, the date, Phase 0 and M1, today's sessions, Start session, the streak, minutes, due reviews and the day note. A reload opens Today. | Pass |
| Finish a lesson, reload, still finished | Mark complete on lesson 5.4 saves `done` and the date, and its five cards join box 0, due tomorrow. After a reload the page, the state and localStorage itself still say done, and the module page shows "Complete · 4 Jan". | Pass |
| A quiz attempt is saved | The 15-question M5 quiz (five types), answered through the page with two misses, scores 13 of 15. Every option shows its explanation. `quizzes.m05` keeps the time, score, total, seconds and the two wrong questions. Make a card adds a card due tomorrow. The attempt survives a reload, and Progress counts it. | Pass |
| Flashcard due dates move correctly | Nothing is due on the day the cards are made. The next day 6 cards are due. Space flips and keys 1–4 rate: Good → box 1 in 3 days, Easy → box 2 in 7, Hard → box 0 tomorrow, Again → box 0 tomorrow with a lapse. Each card comes back on its own date and not before (checked on six dates). A second Good moves box 1 to box 2 in 7 days, and Hard on box 2 halves the interval. | Pass |
| Export, reset, import restores everything | After the steps above plus a code draft, the six answers and a note: Export, Reset (typing RESET) and Import (Replace) restore all 25 top-level parts of the state exactly, the three IndexedDB drafts exactly, and the same text in localStorage. The draft is back in the editor. `core-storage` also covers Merge, undo, bad files and other keys. | Pass |
| Storage-blocked banner | The banner appears when localStorage throws at load and when saving starts to fail later. The course keeps working in memory, and Export in the banner downloads the in-memory progress (`core-storage`). Without IndexedDB, drafts live in memory and the editor says so. | Pass |
| Navigation at 1440×900 and 390×844 | At 1440 px every sidebar item opens its screen and is marked current, and the module links and Back work. At 390 px the four tab-bar screens and every screen in the More sheet open, and the sheet closes. | Pass |
| Keyboard-only path through a lesson and a quiz | No mouse: the skip link, Try it 1 (typed, Enter), Try it 2 (arrow keys, Enter), the three quick questions, Mark complete; then the whole M5 quiz (radios, checkboxes, typed answers, ordering with the Up buttons, match selects), all 15 right. Focus moves to the result. Every focused control showed a focus ring, and focus never fell back to the page body. | Pass |
| Zero console errors | No console error or warning on any page of any suite in Chromium. In Firefox the only message is an informational engine notice (see [Other browsers](#other-browsers)). | Pass |
| Zero network requests | On `file://` there is no request except the page itself, across 13 screens and a download. Served from `http://localhost`, the page boots, saves progress and keeps drafts, and the test server saw only `GET` requests for the page itself. | Pass |
| axe-core, no serious or critical issues | Today, lesson 5.4, P0560, the M5 quiz, Progress, Plan, Settings and the problem bank, with 14 weeks of seeded progress, in both themes at 1440 and 390 px: 32 scans, 0 findings of any impact, in Chromium and in Firefox. The other suites add 46 (shell), 44 (practice) and 168 (visualisers) scans and the plan and interview scans: all clean. | Pass |

### The other checks asked for

- **No page-level sideways scrolling:** 23 screens at 320, 375, 390, 768, 1024, 1280 and 1920 px; none scrolls sideways. The screenshot audit also checked 27 screens in both themes and at large text (405 pages).
- **Content-Security-Policy:** the meta tag comes before the styles and the script. It sets `default-src 'none'`, scripts only by their hash, `connect-src 'none'` and `img-src data: blob:`. In the page, an inline `onclick`, an `onerror` attribute, an injected inline or external script, string code (`setTimeout` with a string), `fetch`, `XMLHttpRequest` and an external stylesheet are all blocked and reported as violations. A local server counted 0 requests from these attempts.
- **Print:** lesson 5.4, the M5 cheat sheet and the plan, printed from the dark theme: navigation hidden, every collapsed section expanded, black on white, and the sections closed again afterwards. A4 PDFs from Chromium: lesson 25 pages, cheat sheet 3, plan 33 (each module starts a page).
- **First paint, ready time and interactions:** see the next section.

## Sizes and timings

- **File:** 6.79 MB, under the 8 MB limit and above the 3 MB aim. The data is 13.63 MB of JSON stored as 4.95 MB of gzip + base64.
- **Saved progress:** 26 weeks of realistic seeded progress (181 attempts, 269 retries) is 156.8 KB in localStorage, against the brief's limit of about 500 KB.
- **Cold load** (median of 5, a learner opening Today):

| | First paint | First contentful paint | `dsa:boot` | `dsa:ready` |
|---|---|---|---|---|
| Chromium 161 | 68 ms | 88 ms | 134 ms | 292 ms |
| Firefox 162 | n/a | 254 ms | 206 ms | 406 ms |

- **Layout shift while booting:** 0.0000.
- **Interactions** (from the event to the next frame, final run, ms, Chromium / Firefox): Mark complete 9 / 11, Check my answers 33 / 25, a bank filter 22 / 29, theme toggle 3 / 25, revision toggle 16 / 19, flip a card 14 / 10, rate a card 11 / 13, a search query 13 / 15. All are under 100 ms.
- **Opening a screen** (Chromium / Firefox): Today → Plan 59 / 80, Plan → Progress 49 / 61, the M5 quiz 29 / 28, a problem page 34 / 32, the bank 47 / 44, review 23 / 35, lesson 5.4 83 / 109. Across all 127 lessons in Chromium the median was 48–57 ms and the slowest lesson 72–100 ms in the last two runs.
- **Problem pages and the editor:** problem pages render in 1–2 ms (median) and at most 4–5 ms. A keystroke in a 300-line file takes about 4 ms (median) and under 6 ms at p95.
- **Caveat:** these timings come from a fast server CPU, so a mid-range laptop will be slower.

## Other browsers

- **Firefox:** `dnf install -y` fails here with `[Errno 30] Read-only file system: '/var/log/dnf.log'`, because `/` and `/root` are read-only mounts and only `~/.cache`, `~/.npm` and `~/go` are writable. An earlier attempt in this sandbox had already unpacked 122 Amazon Linux 2023 packages (GTK 3 and its dependencies; unpacked, not installed, so there is no RPM database) into `~/.cache/ff-dnf/root`. I checked them with `ldd`: with `LD_LIBRARY_PATH` pointing there, every library Firefox needs is found. Firefox then still stopped with "Could not find profile folder", because HOME is read-only; a writable HOME under `.work/qa/ffhome` fixed that. `qa-lib.mjs` takes `FIREFOX_LIBS` and `FIREFOX_HOME`, and `run-all.mjs` sets both by itself when that folder exists or HOME is read-only. This took about 20 minutes. Result: `b9.mjs` passes 81 of 81 in Firefox 162.0.1. The other suites ran in Chromium only.
- **The Firefox notice:** Firefox logs one warning on every page load: "The execution of microtasks on this page was reordered to avoid unsafe execution." I traced it to the gzip unpacking of the course data. Any use of `DecompressionStream` triggers it, including a version without `pipeThrough`. Mozilla's documentation says the warning needs no action and does not come from page code ([source](https://github.com/mozilla-firefox/firefox/blob/main/dom/docs/promise/safe-promise-resolve.md)). The suites ignore this one message in Firefox and print how often they saw it. Avoiding it would mean shipping the data uncompressed, which would take the file over 8 MB.
- **WebKit:** Playwright's WebKit needs glibc 2.38 (this system has 2.34) plus GTK 4, ICU 74, GStreamer and other libraries, so it cannot start. `run-all.mjs` tries it and reports it as skipped.

## Screenshots

The other QA engineer took the 20 screenshots in `tests/screenshots/` and wrote `tests/screenshots/README.md`. In short:

- **Screens:** Today, lesson 5.4, the M5 quiz after checking (13 of 15), Progress and Settings, at 1440×900 and 390×844, light and dark. Taken with Chromium, the clock fixed at Thursday 4 February 2027 19:30, reduced motion.
- **Seeded progress:** `seed.mjs` builds day 32 with the app's own functions (33 sessions, 41 attempts, 61 retries, 99 cards).
- **Fonts:** DejaVu Sans and DejaVu Sans Mono 2.37 for the maths and arrow glyphs and all code, Noto Sans for body text, Noto Sans Devanagari and Noto Emoji for a few characters. `~/.local` is read-only here, so the fonts sit in `.work/visual/fonts/ttf/` and `take.mjs` points Chromium at them through `FONTCONFIG_FILE` instead of `~/.local/share/fonts`.
- **Audit:** 27 screens at 320–1920 px in both themes plus large text (405 pages), checked for sideways scrolling, clipped or squeezed text, contrast and focus rings. Every screenshot was looked at in full. After the fixes: 0 findings.
- **Fixes made in the visual review:** a squeezed session bar at 641–1024 px; the companies table cut off at 1280 px and up, its repeated ISO dates, a 31 px sideways scroll at 320 px and its print width; squeezed titles in the problem bank; badges sticking out of the module page at 320 px; words split inside table cells on phones; tiny diagram labels on phones; the readiness formula cut off on Progress; an empty fourth stat column; long button labels at large text; split key names; dark fills in print from the dark theme. Files: `session.css`, `interview.css`, `companies.js`, `problems.css`, `lesson.css`, `components.css`, `progress.js`, `base.css`, `print.css`.
- **Left for the lead:** chart labels are about 8 px at 320 px (each chart has a data table); the content column does not centre at 1920 px (by design); some wide tables scroll inside their own container; a long mock format name wraps over three lines in its tile. Visuals were checked in Chromium only.
- **Note:** the screenshots were taken from a `--dev` build, so the footer reads "Development build". To retake them from the final file, run `node tests/screenshots/take.mjs --html dsa-mastery-java-course.html`.

## Bugs found and fixed

| # | Problem | Fix | Found by |
|---|---|---|---|
| 1 | On a problem page, pressing **Start the attempt** with the keyboard removed the button and left focus on the page body. The same happened to any focused control whose section re-renders, such as a hint-stage choice. | `src/app/screens/problem.js`, `page.refresh`: if the focused control is gone, focus goes to the same control (by `data-testid`), else to the section's first control or its heading. | `problem-editor` K4 |
| 2 | The plan printed with no page breaks between modules (brief B7). | `src/app/screens/plan-screen.js` gives the phases accordion the class `pp-phases`. A print rule in `src/styles/screens/plan.css` starts each phase, and each module after a phase's first, on a new page. | `b9` print |
| 3 | With reduced motion on, every style change became thousands of 0.01 ms transitions, because `transition-property` defaults to `all`. A theme toggle took up to 93 ms (about 15 ms with motion on), and switching to print started 1,720 transitions on the plan. | `src/styles/base.css`: `.reduce-motion *` uses `transition-duration: 0s` and `transition-delay: 0s`. No script waits for `transitionend`. The toggle now takes 6–52 ms. | `b9` print and timings |
| 4 | A second `beforeprint` before `afterprint` (it happens when a PDF is made while the page is already in print mode) overwrote the list of sections to close again, so they stayed open after printing. | `src/app/shell.js` adds to the list instead of replacing it. | `b9` print |
| 5 | Served over http (for example GitHub Pages), Firefox asks for `/favicon.ico`. The CSP blocks it, and Firefox logs that as a console error. | `src/template.html`: `<link rel="icon" href="data:,">`. | `b9` in Firefox |
| 6 | The plan tests used a stale `.work/app-plan/course.html` (from 03:35 today) whenever it existed, instead of the real build. | `tests/e2e/plan-lib.mjs` defaults to the root file (or `COURSE_HTML`). | review of the suites |
| 7 | `package.json` pointed `test:e2e` and `all` at a Playwright config that does not exist. | Replaced them with `"test": "node tests/run-all.mjs"` and kept the other scripts. | the brief |

All suites passed again after these fixes, on the rebuilt root file.

## An intermittent failure

In one full run (the second of three on the final file), `problem-flow` check A12 failed: after a reload in the middle of an attempt, the running attempt was missing from the saved state, while the code draft and the six answers (kept in IndexedDB) were still there. The later checks of that part failed as a result. The suite passed in its 15 other runs, and a loop of the same steps passed 30 times out of 30, 20 of them while two other browser suites ran at the same time. I could not find a code path that drops the attempt. One possible cause is that the browser had not yet handed the last localStorage writes from the old page to the reloaded one: the fake clock squeezes 28 minutes of attempt into about 2.5 seconds of real time. This is not proven. If A12 fails again, its message now includes the stored and in-memory state from just before and just after the reload.

## Follow-up after the QA run

The lead resolved these items after the QA run, then rebuilt the validated file, retook the screenshots from it and ran `npm test` again: 24 steps passed and WebKit was skipped; the one failure was the `core-shell` file-chooser check described below, which then passed in 5 of 5 runs of that suite after the fix.

- **Lesson 5.4 diagram:** fixed as suggested (the prefix row now starts at `x = 56`, so the "prefix" label no longer touches the first cell; the arrows moved to 194 and 418).
- **Plan milestones:** the table is sorted by date (a stable sort, so undated milestones keep their course order at the end).
- **`tools/run-examples.mjs`:** it now rewrites a results file only when an entry changed, so a cached run no longer touches the committed `generated/examples/*.json` files.
- **Docs:** `docs/APP-API.md` §15 now gives the root file as the plan tests' default, and the README says that `b9` also runs in Firefox.
- **Screenshots:** retaken from the validated build (no "Development build" footer).
- **`core-shell`, "the keyboard opens the file chooser":** this check failed in 2 of 3 runs on the final file. The test now focuses the input again just before the key press and tries the other activation key (Space after Enter) if the first does not open the chooser; it passed in 5 of 5 runs.

Still open:

- **Slow lesson pages:** the heaviest lessons open in up to about 100 ms here (lesson 5.4: 83–99 ms in Chromium and 107–109 ms in Firefox), so a mid-range laptop will miss the 100 ms target on those pages. The median lesson opens in about 50 ms. Rendering a lesson's lower sections lazily would fix it; that is a larger change and was not made.
- **The intermittent `problem-flow` A12 failure** described above was not reproduced again.
- **Suite length:** `interview-a11y` takes about 4.4 minutes, close to the 5-minute guideline.

## Not tested, and why

- **Safari (macOS, iPhone, iPad) and WebKit:** WebKit cannot start on this machine (glibc and system libraries). The iPhone route (a hosted copy in Safari) and Safari's `file://` behaviour are therefore untested.
- **Real phones:** phone layouts were tested only as emulation (390×844 with touch in Chromium).
- **Edge and Chrome on Windows and macOS:** not run. Edge uses the same engine as the Chromium runs.
- **Harness scripts on Windows and macOS:** the downloaded harnesses ran with JDK 21 on Linux, `run-tests.sh` with bash on Linux, and `run-tests.ps1` with PowerShell 7 on Linux. Not run: Windows PowerShell 5.1, real Windows paths and line endings, and a real Mac. The macOS path of `run-tests.sh` (no `timeout` command) was tested on Linux by disabling `timeout`: the reference passed 9 of 9 and a time limit was still caught.
- **A real screen reader** (NVDA, VoiceOver, TalkBack): not available. The evidence is axe-core, ARIA roles and labels, live-region announcements, keyboard paths and focus rings.
- **Browser zoom at 200 %, Windows high contrast and forced colours:** not tested. Large text at 320 px was tested.
- **Paper printing:** only PDFs from Chromium and print-media checks in both browsers.
- **Months of real use:** simulated with seeded states (14 and 26 weeks), not real usage. IndexedDB quota limits were not tested.
- **Performance on a mid-range laptop:** all timings come from this server.

## Known limitations

- The file is 6.79 MB, above the brief's 3 MB aim and under the 8 MB limit.
- Firefox logs one informational notice per page load (see [Other browsers](#other-browsers)).
- The heaviest lessons open in about 100 ms on a fast machine.
- The screenshots come from Chromium only.

## How to rerun

```
npm test                                     # all steps, about 15 minutes; logs in .work/qa/run-all/
node tests/run-all.mjs --only b9,core-shell  # some steps only (also --skip, --no-firefox, --no-webkit)
COURSE_HTML=.work/qa/course.html npm test    # build to and test another file
BROWSER=firefox node tests/e2e/b9.mjs        # one suite in another browser
```
