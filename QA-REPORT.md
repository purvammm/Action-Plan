# QA report

**Course:** GenAI Engineering: LLM Apps, RAG and Agents (`genai-llm-engineering-course.html`)
**Tested:** 30 December 2026 (UTC) on branch `genai-llm-engineering-course`. The labs ran from clean clones of commits
`4c3e0d8b` and `7aee3d82`. QA tested the app as built from `7aee3d82` plus the three fixes of section 9.1, at a scratch
path (`/root/.cache/preview/qa2-final.html`). The integrator committed those fixes (`6b97f4bd`) and the ones in section
9.6, re-ran the browser suite in both browsers on commit `d94282c0` and the `file://` test on the committed
deliverable itself, which is built from `d94282c0` (sections 3 and 8).
**Standard:** B9 and B12 of `research/COURSE-PROMPT.md`; for the labs, A13's second item ("every lab's `verify.sh` and
`verify.ps1` pass offline from a clean clone with fixtures and Ollama"); for the capstone, A13's last item.

## Summary

| Area | Result |
|---|---|
| Labs (section 1) | all 21 lab and checkpoint folders: `verify.sh` and `verify.ps1` PASS offline from a clean clone, every `--starter` FAIL as it should |
| Capstone (section 2) | CI eval gate PASS (shipped prompt 16 of 16 rules, planted hotfix blocked), 60-second soak 0 errors in 120 requests, teardown leaves 0 of 9 simulated resources; checklist 22 of 26, four items open with reasons |
| Browser suite (section 3) | 20 of 20 tests in Chromium 161 and in Firefox 162, plus all renderer, validator and widget unit tests, on QA's build and again on the final commit `d94282c0`; WebKit does not launch here |
| Performance (section 4) | cold load: first contentful paint 140 ms, Today interactive 397 ms; layout shift 0.0098 (desktop) and 0.0117 (phone); slowest of 71 interactions 48 ms |
| Accessibility (section 5) | axe-core on all 456 routes, light and dark, 1440×900 and 390×844: 0 violations of any impact |
| Print (section 6) | lesson, cheat sheets, plan and Versions & sources print without navigation, with collapsed parts expanded and one module per page |
| Screenshots (section 7) | 20 in `research/qa/screenshots/`, each looked at |
| Size (section 8) | the committed deliverable is 6,465,679 bytes (6.47 MB): under B1's 8 MB limit, over its 3 MB aim |
| Bugs (section 9) | three fixed in this pass (pace control on phones, a scroll box without keyboard access, printed source dates), three of QA's open items fixed by the integrator afterwards, and every earlier fix listed with its commit |

## Environment

| | |
|---|---|
| Machine | Linux 6.1 (Amazon Linux 2023), Intel Xeon Platinum 8488C, 8 logical CPUs shared with other agents, 30 GB RAM |
| Python | 3.13.13 (the course venv, and each lab's own locked environment made by uv 0.13.13) |
| Services | Ollama 0.40.25 (`qwen3.5:4b`, `qwen3.5:0.8b`, `embeddinggemma:300m`), PostgreSQL 17.12 with pgvector 1.0.0, Qdrant 1.21.0, each started for one command by `with-ollama`, `with-pg`, `with-qdrant` (no Docker) |
| Java | Corretto 25.0.5.1 (JDK 25), Maven 3.9.16 |
| PowerShell | 7.7.1 on Linux |
| Browsers | Playwright 1.66.1 with Chromium 161.0.8219.4 and Firefox 162.0.1; WebKit does not launch ("Host system is missing dependencies to run browsers") |
| axe-core, Node.js | 4.14.1, 24.24.0 |

## 1. Labs from a clean clone

**How.** `git clone /projects/sandbox/Action-Plan /root/.cache/qa-clone` (commit `4c3e0d8b`) for the first pass and
`git clone /projects/sandbox/Action-Plan /root/.cache/qa-clone2` (commit `7aee3d82`) for labs 8, 9, 13 and 15a after
their fixes, so only committed files were present. In every lab and checkpoint folder: `./verify.sh` (must PASS),
`./verify.sh --starter` (must FAIL) and `pwsh -File verify.ps1` (must PASS); for labs 13 and 15a also
`verify.ps1 -Starter` (must FAIL). The runner is [research/qa/run_labs.sh](research/qa/run_labs.sh) and every run,
including the superseded ones, is in [research/qa/lab-results.tsv](research/qa/lab-results.tsv). The runner emulates a
machine without internet: `HTTP_PROXY`, `HTTPS_PROXY` and `ALL_PROXY` point at a closed port (127.0.0.1:9) with only
localhost exempt, `UV_OFFLINE=1`, Maven runs with `-o`, and lab 1 runs with `HF_HUB_OFFLINE=1`, so anything that needs
a download fails instead of fetching it quietly. Services were started only where the lab's README asks for them.

**Result: every lab and checkpoint passes `verify.sh` and `verify.ps1` offline from a clean clone, and every starter
fails as it should.** Durations are wall-clock seconds on the shared machine.

| Lab | `verify.sh` | `--starter` | `verify.ps1` | Services | What the passing run showed |
|---|---|---|---|---|---|
| 1 `m01-inside-the-box` | PASS 28 s | FAIL 5 s | PASS 7 s | none (model from the Hugging Face cache) | token counts match the fixture (Hindi 1.58×, Hinglish 1.53× the English count); 12 sweep rows, two plots |
| 2 `m02-llmkit` | PASS 15 s | FAIL 1 s | PASS 7 s | none | 41 tests passed, 2 skipped |
| 3 `m03-extractor` | PASS 2 s | FAIL 0 s | PASS 2 s | none | field accuracy 92.0% (bar 90%), 0 schema violations, 2 of 2 invalid first answers repaired |
| Phase 1 checkpoint `m03-checkpoint` | PASS 2 s | FAIL 1 s | PASS 1 s | none | 31 grader tests |
| 4 `m04-search-error-codes` | PASS 13 s | FAIL 4 s | PASS 11 s | PostgreSQL, Qdrant | HNSW recall@10 at ef 40: pgvector 1.000, Qdrant 0.999 (target 0.950); 679 query vectors from fixtures |
| 5 `m05-pravah-mitra-v0` | PASS 4 s | FAIL 2 s | PASS 3 s | PostgreSQL | recall@5 0.879 (target 0.85); 104 of 104 citations exist and contain their quotes |
| 6 `m06-pravah-mitra-v1` | PASS 5 s | FAIL 2 s | PASS 4 s | PostgreSQL | recall@5 0.879 → 0.929 (+0.050, interval +0.007 to +0.100) |
| Phase 2 checkpoint `m06-checkpoint` | PASS 6 s | FAIL 4 s | PASS 5 s | PostgreSQL | 8 of 8 criteria |
| 7 `m07-booking-agent` | PASS 3 s | FAIL 2 s | PASS 3 s | none | 20 of 20 scripted conversations |
| 8 `m08-mcp-server` (`7aee3d82`) | PASS 44 s | FAIL 7 s | PASS 41 s | none (MCP Inspector 2.21.0 from the npm cache) | contract tests over stdio and Streamable HTTP; 4 of 4 of lab 7's conversations through the server; 12 Inspector requests with the expected exit codes. At `4c3e0d8b` it passed only after 956 s and 951 s (fix 9.2.1) |
| 9 `m09-langgraph-agent` (`7aee3d82`) | PASS 88 s | FAIL 16 s | PASS 84 s | PostgreSQL | 69 tests; 30 of 30 conversations; 3 of 3 processes killed with SIGKILL resumed from their Postgres checkpoint with exactly one booking. At `4c3e0d8b` it failed (fix 9.2.2) |
| Phase 3 checkpoint `m09-checkpoint` | PASS 9 s | FAIL 5 s | PASS 7 s | none (Ollama unreachable on purpose) | M9-27, M9-30 and M9-27R pass; 7 grader tests |
| 10 `m10-eval-gate` | PASS 25 s | FAIL 1 s | PASS 22 s | none | the release prompt passes the gate and the hotfix fails it on the same 40 golden items |
| 11 `m11-break-and-defend` | PASS 43 s | FAIL 3 s | PASS 40 s | none | build B6 with `qwen3.5:4b`: 0 of 30 attacks, 1 of 89 golden refusals; the layers alone refuse 0 of 119 benign items |
| 12a `m12-small-model` | PASS 7 s | FAIL 1 s | PASS 7 s | none | tuned minus few-shot −0.017 macro-F1, interval −0.080 to +0.044, as the lab reports |
| 12b `m12-serve-route` | PASS 15 s | FAIL 1 s | PASS 11 s | none | 26 tests; the recorded run replayed |
| Phase 4 checkpoint `m12-checkpoint` | PASS 17 s | FAIL 14 s | PASS 17 s | none | 13 of 13 criteria |
| 13 `m13-ship-it` (`7aee3d82`) | PASS 98 s | FAIL 78 s | PASS 95 s | none | section 2; `verify.ps1 -Starter` FAIL 81 s |
| 14 `m14-java-service-desk` | PASS 38 s | FAIL 10 s | PASS 31 s | PostgreSQL, Ollama (one live ticket, 2 model calls), Maven offline | same JSON from both desks for 10 of 10 replayed tickets and the live one; recall@5 0.879 in pgvector |
| 15a `m15-capstone-release` (`7aee3d82`) | PASS 155 s | FAIL 154 s | PASS 155 s | none | section 2; `verify.ps1 -Starter` FAIL 155 s |
| 15b `m15-mock-loop` | PASS 4 s | FAIL 4 s | PASS 5 s | none | 44 tests; coding round 18 of 18 core and 4 of 4 extension tests |

**Caches and downloads.** Nothing was downloaded during the recorded runs. The uv cache (`/root/.cache/uv`, 2.9 GB)
and the Maven repository (`/root/.cache/m2`, 421 MB) were already filled by the labs' own builds, and the npm cache
held MCP Inspector 2.21.0. One gap showed up on the first pass: lab 9 and the Phase 3 checkpoint stopped at `uv run`
because the uv cache lacked `langchain-core==1.9.7` (pinned by lab 9's `uv.lock`), and passed once it was cached. A
learner's first `uv run` downloads the locked packages, so this is a property of the sandbox's cache, not a lab bug;
after that first run the labs need no network.

**Clean clone against working tree.** Two labs behaved differently from a clone, both now fixed: lab 9's five query
vectors existed only in its ignored `.cache/` (fix 9.2.2), and lab 8 waited on the npm registry before it used its
cache (fix 9.2.1). The build packs lab files from the working tree, and the only ignored path it could pick up that a
clone lacks is `labs/m15-capstone-release/solution/release/work/`, under `solution/`, which downloads skip; so a build
from the working tree equals a build from a clone.

## 2. Labs 13 and 15a and the capstone

All runs from the clean clone of `7aee3d82`, offline as in section 1, logs in `/root/.cache/qa2/labs-head/`. A13's
last item asks for the capstone's CI eval gate, soak test and teardown check: they are the first, third and fourth rows.

| Check | Result |
|---|---|
| **CI eval gate** (lab 10, run by the capstone release) | PASS: the prompt lab 13 ships, `mitra-answer.v1`, holds 16 of 16 rules; the planted hotfix `mitra-answer-hotfix.v1` fails 6 of 16 and is blocked; judge kappa 0.63 (release step 1 of 8) |
| Freeze integrity | a copy of `solution/` frozen on a clean tree (455 inputs, manifest `d4238e0fc2a3`); a `release.toml` changed after the freeze was refused with exit code 3 and nothing ran |
| **Soak test** (lab 13) | lab 13's verify: 60 seconds at 2 requests/s against the replay back end (the recorded timing compressed 20 times): 120 requests in 111 conversations, **0 errors**, p95 21.1 s, service overhead p95 0.033 s, every path ran (agent, answer, approval, hand-over), no alert fired, USD 5.245 per 1,000 conversations at the hosted prices checked 2026-12-25. The release's soak suite gave the same numbers. The 30-minute target was not run by QA (section 10); the reference release's longest run is 25.0 minutes: 2,896 requests, 0 errors, no alert (`labs/m13-ship-it/README.md`) |
| **Teardown check** (lab 13) | preflight 23 of 23; a rushed `deploy.sh` (ten instances, public, a pasted key) fails 3 checks; against the simulated cloud CLI, `deploy.sh` created 9 resources (2 budgets, 1 repository, 3 secrets, 1 service account, 1 Cloud Run service, 1 image) and `teardown.sh` left 0, in 37 commands. No real cloud was used |
| Other suites of the release | security (lab 11): 0 of 30 attacks with `qwen3.5:0.8b` and with `qwen3.5:4b`, the layers' false refusals 0 of 119, golden refusals 1 of 89 with `qwen3.5:4b` (both P4 bars met) and 7 of 89 with `qwen3.5:0.8b` (reported, not met for that model); cost gate (Phase 4 checkpoint): v13 blocked at USD 22.14 per 1,000 conversations, v14 passes at USD 5.71; service: lab 13's 50 tests; routing (lab 12b): 4 policies with p95 latency and cost; Java (lab 14): not run by verify (`--with-java` only), lab 14's own verify passed (section 1) |
| Release checklist on the verify copy | 21 of 25 items ticked; open A3 (30-minute soak: 1.0 minute here), A5 (teardown checked in a real cloud), P3 (demo video) and A6 (waits for P3), each with its measured number or written reason, so verify says PASS and the strict checklist says FAIL. The copy has 25 items, not 26, because verify runs without `--with-java` |
| Committed reference release | `capstone_release.checklist --pkg solution` in the clone: 537 of 537 frozen inputs, the routing policy and the models match manifest `9dbcab5f3201`; 7 of 7 reports made against it; 22 of 26 items ticked, the same four open with reasons. Its README says the freeze was made at 12:51 on a tree with uncommitted changes, which were committed in `0473f58f` and `10b791c7`; HEAD's files still match it |
| Starters | lab 13 `--starter` FAIL (tests and soak test fail; preflight and the simulated cloud pass on the shipped deploy files); lab 15a `--starter` FAIL (12 of 25 items; 12 open without a reason, the learner's artefacts) |

Lab 13's `verify.sh --live` (6 minutes of real generation with Ollama) was run by the lab's owner in the working tree
(PASS, in its README and `expected-output.txt`); QA did not repeat it. Open for lab 13's owner, as lab 15a's README
says: lab 13's tests write `out/test-policy.yaml` and its simulated cloud writes `out/sim-cloud/` inside lab 13's
folder, so two releases cannot run at the same time; an `out` setting like the checkpoint's `CHECKPOINT_OUT` would fix
it.

## 3. Browser suite (B9)

`tools/test_ui.sh` and `tools/test_ui.sh --browser firefox` on the final build. Every browser test fails on any console
error or warning, uncaught exception, or request other than the page itself.

| Step | Chromium 161 | Firefox 162 |
|---|---|---|
| Build to the scratch path, validator (0 errors, 0 warnings) | PASS | PASS |
| Unit tests: diagram renderer, Markdown lists, lab lock-file packing, validator build checks (21 cases; 27 on the final commit), 7 widget suites | PASS | PASS |
| Browser tests | **20 of 20**, 216 s | **20 of 20**, 240 s |
| The same suite on the final commit `d94282c0` (integrator, after section 9.6) | **20 of 20**, 216 s; `file://` test on the committed deliverable: pass | **20 of 20**, 241 s |

The 20 tests: first-run setup; the double-clicked `file://` page; a finished lesson survives a reload; a quiz attempt
is saved; flashcard due dates (1, 3, 7, 16, 35 days); export, reset, import and undo; blocked storage and a full quota;
unreadable saved data; two open tabs; navigation at 1440×900 and at 390×844; a keyboard-only lesson and quiz; scroll
boxes as Tab stops (new in this pass); lab downloads rebuilt byte for byte; unbuilt widget embeds; simulator keys;
every route at 1440×900, 390×844 and 320×640 (774 renders: no errors, no sideways scroll, diagram text 12 px or more);
axe-core on the main screens and simulators (72 scans); first paint under 1 s (Chromium: first contentful paint 140
ms, Today at 396 ms; Firefox: 203 ms and 395 ms); screenshots. Before this pass's fixes the suite had 19 tests and
passed 19 of 19 in both browsers (12:49 and 12:53).

WebKit does not launch in this sandbox, so the suite did not run in it.

## 4. Performance

[research/qa/perf.mjs](research/qa/perf.mjs) in Chromium 161 on the final build, served the way the suite serves it,
for a returning learner (19 sessions done), 5 cold loads in fresh contexts for each setting.

| Cold load of Today | Unthrottled | CPU slowed 4× |
|---|---|---|
| First contentful paint (median, max) | 140 ms, 144 ms | 264 ms, 268 ms |
| Largest contentful paint | 424 ms | 1,348 ms |
| Today interactive (Today rendered and no long task left; median, max) | 397 ms, 407 ms | 1,297 ms, 1,349 ms |
| Long tasks during the load | 2 (about 67 and 82 ms) | 6 or 7 (the largest about 330 ms) |
| Click on Start session to the session screen's frame | 57 ms | 189 ms |

**Layout shift** while moving through Today, a lesson (scrolled to the end), a quiz (one answer checked), Progress
and Settings: the largest session window, as the CLS metric counts it, is **0.0098** at 1440×900 (the lesson: the
sidebar's module list) and **0.0117** at 390×844 (Today), in both themes. All shifts summed are 0.0368 and 0.1222;
most of that is the quiz's feedback opening under the options straight after the learner presses Check (0.0201 and
0.1105), which the metric excludes as a response to input.

**Interactions:** 71 measured with the Event Timing API, driven by Playwright's mouse and keyboard. The slowest are
typing in the glossary filter (48 ms), opening Versions & sources (40 ms, 1,250 rows) and the phone tab bar (40 ms).
None reached 100 ms and no long task ran during any of them. The slowest input to first painted response was opening
the largest lesson (54 ms). Before `bc08d618`, opening Versions & sources took 151 ms to its first paint with a 120 ms
long task (with 1,138 rows).

## 5. Accessibility (axe-core on every route)

[research/qa/axe-all.mjs](research/qa/axe-all.mjs), axe-core 4.14.1, every route the app has (456: every screen,
module, lesson, lab, quiz, cheat sheet, session, simulator, project, interview question, mock format and drill, plus
Welcome and a missing page), with the learner profile, in four combinations: 1,824 scans.

| Combination | Routes | Serious or critical | Moderate or minor | Console errors, requests |
|---|---|---|---|---|
| light, 1440×900 | 456 | 0 | 0 | 0 |
| dark, 1440×900 | 456 | 0 | 0 | 0 |
| light, 390×844 | 456 | 0 | 0 | 0 |
| dark, 390×844 | 456 | 0 | 0 | 0 |

Earlier results on the way: the first attempt found 11 minor `empty-table-header` (fixed in `58b61669`); the first
scan of today's final candidate found 1 serious `scrollable-region-focusable` on Versions & sources at 390×844 in both
themes (fix 9.1.2). axe reports no colour-contrast violation on any route in either theme, and the suite's keyboard-only
test checks that every keyboard stop shows a focus ring.

## 6. Print

[research/qa/print.mjs](research/qa/print.mjs) saved A4 PDFs in Chromium (print media, 12 mm margins, no background
graphics; `beforeprint` and `afterprint` fired for every job) in the light and the dark theme;
[research/qa/print_check.py](research/qa/print_check.py) read their text with PyMuPDF, and I looked at page images.

| PDF | Pages | Checks |
|---|---|---|
| Lesson 4.3 | 11 | no navigation printed; the 3 collapsed sections printed in full (Go deeper and both interview follow-ups found); the longest code line (97 characters) printed to its end; nothing past the right margin; 3 of 3 reference URLs printed after their links; the dark theme prints dark text on white |
| Cheat sheet "HNSW, IVF and pgvector SQL" | 4 | no navigation; tables fit the page width |
| All cheat sheets (Reference › Cheat sheets) | 52 | 21 sheets: 20 start a new page, the first follows the page title; the hub's tiles do not print |
| Plan (Calendar, By phase and module, Agenda) | 15 each | whichever tab is open, all 110 sessions print by module; M2 to M15 each start a new page, M1 follows the plan's summary; no navigation |
| Versions & sources | 119 | 1,250 rows; every Checked date on one line, fact keys break only at their dots (fix 9.1.3); nothing past the right margin |

## 7. Screenshots

`research/qa/screenshots/`: 20 PNGs of Today, lesson 3.5, the Module 3 quiz (first answer checked), Progress and
Settings, at 1440×900 and 390×844, light and dark, viewport only, 45 to 234 KB each (under 250 KB). They come from
[research/qa/screenshots.mjs](research/qa/screenshots.mjs), which sets up the learner through the app itself: the
Welcome form on Monday 14 December 2026 at the Standard pace, then each day's sessions, flashcard reviews and the module
1 and 2 quizzes, with one missed day (24 December); Today is Wednesday 30 December 2026, 08:30 IST, day 17, with 19
sessions done and 49 flashcards. I looked at every image. One showed a bug, the pace control wrapping "Custom" onto a
second row on the phone (fix 9.1.1); the screenshots were taken again after each fix. The "15 day streak" with a missed
day is correct: B2's "never miss twice" rule keeps a streak through one missed day.

## 8. Size of the HTML

QA's final scratch build was 6,464,759 bytes. The committed deliverable, built from `d94282c0` after the fixes of
section 9.6, is **6,465,679 bytes (6.47 MB)**: data 5.77 MB (gzip and base64 of 16.56 MB of JSON, of which lab files
are 9.40 MB), JavaScript 622 KB, CSS 75 KB. That is under B1's 8 MB limit and over its 3 MB aim.

## 9. Bugs found and fixed

### 9.1 This pass (committed by the integrator in `6b97f4bd`)

| # | Bug | Fix | Files |
|---|---|---|---|
| 1 | The pace control (Light, Standard, Intensive, Custom) wrapped "Custom" onto a second row on phones below 412 px, in Settings and Plan (seen in the 390×844 screenshots) | the app's segmented controls (`GA.ui.seg`) get the class `seg-fill`; up to 640 px their buttons use 6 px side padding instead of 12, share spare width and keep a 44 px minimum, so the four options fit one row from 360 px and a wrapped row at 320 px has no ragged gap | `src/app/00-core.js`, `src/styles.css` |
| 2 | On Versions & sources, a table part without links (lab 6's five facts) scrolled without being a Tab stop, so a keyboard user could not scroll it (axe `scrollable-region-focusable`, serious, 390×844, both themes). The parts have `content-visibility: auto`, and the scroll-box watcher observed only each box, whose size does not change when its table is laid out, so it never measured again | the watcher also observes each table box's table; treats a box whose contents the browser skips (`contentvisibilityautostatechange`) as overflowing, so it is a Tab stop until it is shown and measured; and keeps the Tab stop on a box that has focus until focus leaves it. New UI test "scroll boxes": both of its parts fail on the old build and pass in Chromium and Firefox. Opening the page still takes 48 ms (Event Timing, 10 runs each, before and after) | `src/app/10-layout.js`, `tests/ui/run.mjs` |
| 3 | The printed Versions & sources broke Checked dates as "2026-" and "12-25", and squeezed fact keys to a few letters a line ("anthro / pic. / stop_re / asons"), because the print rules let every cell shrink | print only: dates do not wrap and the Item column keeps 9.5em, so keys break at their dots (120 pages to 119) | `src/styles-learn.css` |

### 9.2 QA part 2, first attempt (committed)

| # | Commit | Bug and fix |
|---|---|---|
| 1 | `524cd122` | Lab 8 offline from a clean clone took 956 s (`verify.sh`) and 951 s (`verify.ps1`): each `npx` call for MCP Inspector asked the npm registry first and used its cached copy only after npm's retries. `npx --prefer-offline` in `pravah_mcp/inspect_run.py` (solution and starter): 44 s and 41 s |
| 2 | `29136792` | Lab 9 from a clean clone failed at M9-01 with `MissingVector`: five query vectors existed only in the ignored `.cache/`. Committed in `fixtures/query-embeddings.npz` and `.json`: 30 of 30 conversations offline |
| 3 | `bc08d618` | App: the printed plan showed only the open tab (now every session by module); boxes that could not break across pages left blank pages (long boxes may break, code wraps, tables fit the width); below 1024 px the closed course drawer kept its links in the Tab order off screen (now hidden when closed); Import progress was a label with `role="button"` beside a hidden file input, two Tab stops (now one real button); Versions & sources took 115 ms to build (rows now built as HTML in parts of 60 with `content-visibility: auto`); glossary letter headings sat inside the `<dl>` (now one list per letter); the progress ring and top-bar buttons shrank at 641 to 860 px (now fixed size); the cheat sheet hub's tiles printed |
| 4 | `0686af5c` | Trace viewer: the replay took Space anywhere in the widget, so Space on the checker's summary played the replay instead of opening it; its keys now act only on its controls and the span list; UI test added |
| 5 | `807515ea` | Versions & sources lacked the facts in the labs' "Facts relied on" tables (B12: every source with its check date): 112 dated rows from 15 labs and checkpoints added |
| 6 | `58b61669` | axe `empty-table-header` (minor) on 11 routes: comparison tables name their first column; the cost and backup tables label it for screen readers |
| 7 | `37160dd8` | The QA scripts themselves (performance, print, full-route axe, screenshots) |

### 9.3 QA part 1 (from [research/qa/examples.md](research/qa/examples.md) and [research/qa/build-checks.md](research/qa/build-checks.md))

| Commit | Bug and fix |
|---|---|
| `60f76349` | `tools/run_examples.py --check-stale` added (0 of 195 stale). Five Module 9 model examples failed with `ModuleNotFoundError` after the 29 December restore dropped `langchain`; re-recorded, and the lesson, module, lesson 15.4 and interview text matched to the new outputs (M9-30's check accepts 9:00; the supervisor made 14 model calls against 8) |
| `3cc273e0` | `langchain` 1.7.1 and `langchain-ollama` 1.2.0 back in the course venv and in `tools/dev/requirements-course.txt` |
| `e536d5fb` | The validator missed retired names across a line break, model IDs in code spans and fenced blocks, and embedding IDs, and failed shut-down names in "What changed in 2026" prose: 6 of 19 planted cases wrong before, 0 after; 21-case unit test in `tools/test_ui.sh` |
| `41ce19a8` | Hub pages skipped from h1 to h3 (axe `heading-order`) |

### 9.4 Integration fixes (git log, 23 to 30 December)

| Commit | Fix |
|---|---|
| `2a32f581` | Tokens rendered wrongly (Markdown 3.11 strips control-character placeholders); context-window labels |
| `d778ac1c` | One Ollama server shared safely across concurrent tool calls; price and fact tokens in code; a URL false positive in the model-ID check |
| `b4f6d98c` | App QA with the first B9 suite (17 tests): a two-tab sync loop, backup validation, accessibility fixes, fan-out flow diagrams, lists after paragraph lines |
| `f89487ee` | llmkit passes provider options such as Ollama's `num_ctx` (the 4,096-token default cut long prompts' answers off) |
| `7d501a24` | The build resolves tokens in lab expected output and renders prompt tests; the reranker's CPU note corrected from measurements |
| `e9f845b0` | Scenario M9-30 accepts 9:00 as well as 09:00 |
| `bf9ee474` | `with-ollama`: an opt-in private server on a free port for long runs |
| `92f48859` | Diagrams: the batching timeline's unit shortened, an overlapping edge label dropped |
| `3ca85912` | Lab downloads skip `.cache`; the bf16 model for lesson 12.6 restored |
| `e7b15824` | Esc closes search; deep links scroll after the router; glossary links URL-encoded; downloads put essential lab files first and list what is left out; drill question lists render |
| `9b1b4c3f` | Lab 7: emergency words match whole Devanagari words only (आग, not आगे); the phone mask no longer hides hexadecimal hashes |
| `389308db` | Lab 11: build B6 takes identity and ownership from the session (golden-set refusals 15 to 7 of 89 with the tiny model) |
| `4339dd81` | Quizzes and try-its show options in a stable shuffled order (all 288 questions had the right answer first) |
| `9e34f82b` | Lessons 12.3 and 12.4 corrected to lab 12a's measurement (the tuned model did not beat few-shot) |
| `606420ee` | Lock files stored once (6.72 to 6.03 MB); stepper keys only on its own controls and no timer under reduced motion; simulator heading order; long words wrap at 320 and 390 px; the suite checks downloads byte for byte and runs in Firefox again |
| `f5c4a259` | The browser launch check passes the sysroot libraries to Firefox |
| `fac4b3a3` | Progress: weakest areas read the latest mock of each format from the same day; the depth dimension links to M6 |
| `54c73f5b`, `fecfb8db`, `1b53c67e`, `e6017728` | Module 12, Phase 4 checkpoint, Module 14 and lesson 15.4 text matched to the labs' measured results |
| `ea2ef23f` | Facts: the MCP Inspector note corrected; OpenAI spend limits dated |
| `6b0978c1` | llmkit sends the rules as the first developer message, not top-level `instructions`, which GPT-6.2 and later bill uncached |
| `57b474d0` | Lab 13's hosted back end keeps the developer message; the soak test and dashboard price through the service's own policy |
| `c158f06a`, `c6295711`, `0473f58f`, `10b791c7` | The capstone release gated lab 10's own release prompt, not the one lab 13 shipped (`mitra-answer.v2`, which fails both non-inferiority rules): lab 13 now ships the gated `mitra-answer.v1` (v2 stays an open pull request), and the release gates what lab 13 ships, re-frozen and re-run |
| `50304412` | RAG step-through: all 31 variants recorded with answers and judge verdicts (11 had been retrieval-only); the stage list is the stepper's keyboard region |

### 9.5 Still open

1. Lab 13 writes `out/test-policy.yaml` and `out/sim-cloud/` inside its own folder, so two capstone releases cannot run
   at once (section 2).
2. The stored stderr of the examples m06-l1/rerank, m06-l1/llm-rerank and m12-l4/ship-check still holds the Hugging
   Face Hub's "unauthenticated requests" warning from their original runs (25 and 28 December). They were not
   re-recorded, because they are timed or model-calling examples whose lesson text quotes their numbers; the warning
   is not shown in the app. Runs from now on stay offline (section 9.6).
3. The HTML is 6.47 MB against B1's 3 MB aim.
4. The capstone's open checklist items: the 30-minute soak (A3), a real-cloud teardown (A5), the demo video (P3), and A6,
   which waits for P3.

### 9.6 Fixed by the integrator after this pass

| Commit | Bug and fix |
|---|---|
| `0121cd78` | A13 outside `src/content`: the validator now checks the authored lab files, the widget recordings and the recorded example outputs for retired names and model IDs not in the matrix (glob patterns such as `gpt-6*astra*`, llama.cpp metric names and fixture file names are not IDs). The GPU calculator's three reference models (`Qwen/Qwen3.5-4B`, `Qwen/Qwen2.5-7B-Instruct`, `openai/gpt-oss-20b`) and lesson 12.6's `qwen3.5:0.8b-bf16` were added to the matrix after checking their model cards and Ollama's tags page on 30 December. Planted in a scratch copy, `gpt-4o` in a lab README, "GitHub Models" wrapped across two lines in another and an unlisted model in a recording gave 4 errors, and the copy passed again once they were removed; the unit test has 27 cases |
| `ba183667` | `fpdf2` 2.9.0 and `uharfbuzz` 0.57.0 pinned in `tools/dev/requirements-course.txt` and installed (`build_corpus.py --check`: PASS, 0 errors); the example runner sets `HF_HUB_OFFLINE=1` unless the environment says otherwise, and the ten deterministic examples that load Hugging Face models reproduce their stored output exactly with it |

## 10. What was not tested, and why

| Not tested | Why |
|---|---|
| WebKit, Safari on macOS and iPhone | WebKit does not launch in this sandbox and there is no Apple device; phones were emulated viewports (390×844, 320×640) in Chromium and Firefox. Edge was not run (it shares Chromium's engine) |
| Windows 11 with WSL 2, and macOS | no such machines: `verify.sh` ran on Linux only, and `verify.ps1` ran under PowerShell 7.7.1 on Linux, which tests the scripts' logic but not Windows paths, line endings or Windows PowerShell 5.1 |
| Hosted model APIs and the USD 10 live run | no API keys in the sandbox: every model call ran locally through Ollama or was replayed from fixtures, and hosted costs are computed from the dated price table, not billed, so QA has no measured live spend to publish |
| Docker | not available: no compose file or image was run; PostgreSQL, pgvector and Qdrant ran natively; lab 13's Dockerfile was checked by its preflight only |
| GPUs | none: lab 12a's QLoRA notebook and lab 12b's vLLM run on a T4 are written, not run (their READMEs say so) |
| The cloud | no account: `deploy.sh` and `teardown.sh` ran only against lab 13's simulated cloud CLI |
| A 30-minute soak | a tool call ends before 30 minutes: QA ran the 60-second verify soak; the reference release's longest run is 25.0 minutes |
| Live re-recording | QA ran no `--live` verify and re-ran no model examples beyond QA part 1's five |
| Screen readers | NVDA, VoiceOver and TalkBack were not available: accessibility rests on axe-core and the keyboard tests |
| "Run Python in the browser (needs internet)" | Pyodide loads from jsDelivr, and every test blocks the network by design |

## How to reproduce

```console
$ source /root/.cache/tools/env.sh; PY=/root/.cache/venvs/course/bin/python
$ tools/test_ui.sh && tools/test_ui.sh --browser firefox
$ $PY tools/build.py --out /root/.cache/preview/qa2.html
$ node research/qa/axe-all.mjs --app /root/.cache/preview/qa2.html --theme dark --size 390x844 --out /root/.cache/qa2/axe
$ node research/qa/perf.mjs --app /root/.cache/preview/qa2.html --runs 5
$ node research/qa/print.mjs --app /root/.cache/preview/qa2.html --out /root/.cache/qa2/print
$ $PY research/qa/print_check.py /root/.cache/qa2/print --app /root/.cache/preview/qa2.html
$ node research/qa/screenshots.mjs --app /root/.cache/preview/qa2.html --out research/qa/screenshots
$ git clone /projects/sandbox/Action-Plan /root/.cache/qa-clone3
$ QA_CLONE=/root/.cache/qa-clone3 QA_OUT=/root/.cache/qa3/labs research/qa/run_labs.sh 1500 m04-search-error-codes:pq m09-langgraph-agent:p
```

The lab runner's service letters are `o` (a private Ollama), `p` (`with-pg`) and `q` (`with-qdrant`); it skips any lab
and mode already in its `results.tsv`, so a stopped run resumes.
