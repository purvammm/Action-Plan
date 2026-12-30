# Task: QA part 2: every lab from a clean clone, the browser suite, screenshots and QA-REPORT.md

Read docs/AGENT-BRIEF.md and docs/APP-ARCHITECTURE.md and follow them. B9 and B12 in research/COURSE-PROMPT.md are the
standard; A13's second item ("Every lab's verify.sh and verify.ps1 pass offline from a clean clone with fixtures and
Ollama") is the bar for the labs. Another agent is changing labs/m13-ship-it and labs/m15-capstone-release at the same
time: leave those two out of this run (the integrator verifies them last) and do not edit them.

You own QA-REPORT.md (new, at the repository root), research/qa/ (new files only; examples.md and build-checks.md exist
from QA part 1: read them and link them), and research/qa/screenshots/. You may fix bugs you find in the app
(src/app/*.js, src/styles*.css, tests/ui/*) and in tools/; for a bug inside a lab, describe it exactly in the report
(file, line, failing output, proposed fix) instead of editing the lab, unless the fix is a one-line portability or path
error, which you may fix and must list.

1. **Clean clone.** `git clone /projects/sandbox/Action-Plan /root/.cache/qa-clone` (committed files only), then for
   every lab folder and checkpoint folder under labs/ except m13-ship-it and m15-capstone-release: `./verify.sh` (must
   PASS), `./verify.sh --starter` (must FAIL where the lab has a starter) and `pwsh -File verify.ps1` (must PASS), with
   the services each README says it needs (with-ollama, with-pg, with-qdrant). Keep each tool call under 28 minutes;
   record for each lab the result, the duration and anything that needed a service or a download (uv and Maven caches
   may fill on first use: say so). A lab that fails in the clone but passes in the working tree points at a file that
   is not committed or a path that only works in place: find which.
2. **Browser suite and checks.** `tools/test_ui.sh` in Chromium and with `--browser firefox` (WebKit does not launch
   here: say so). Then measure on the built file, served the way the suite serves it: first contentful paint and the
   time until Today is interactive on a cold load, cumulative layout shift while navigating Today, a lesson, a quiz,
   Progress and Settings, and the slowest interaction you can find (target under 100 ms); print emulation of a lesson,
   a cheat sheet and the plan (navigation hidden, collapsed sections expanded, page breaks between modules) as PDFs in
   Chromium, checked by eye and text extraction; and an axe scan of every route in both themes at 1440×900 and 390×844
   (no serious or critical issues).
3. **Screenshots** of Today, a lesson, a quiz, Progress and Settings, at 1440×900 and 390×844, light and dark (20
   images; viewport, not full page; JPEG or PNG under about 250 KB each) in research/qa/screenshots/, with a first-run
   profile already set up so Today shows a real day. Look at every one and fix anything that looks broken.
4. **QA-REPORT.md**: what was tested and how, the results (tables: labs, UI suite, performance, accessibility, print,
   examples from research/qa/examples.md, build checks from research/qa/build-checks.md), the bugs found and fixed
   (with commits or files), what was not tested and why (WebKit and real iPhone Safari, Windows 11 with WSL 2 and macOS,
   hosted APIs and the USD 10 live run, Docker, GPUs, the cloud, a 30-minute soak), and the final size of the HTML.
   Leave one clearly marked section, "Labs 13 and 15a and the capstone", for the integrator to fill in.

Validate with `tools/validate.py` (0 errors). Final report ≤ 250 words: per-lab results in one line each where possible,
bugs found and fixed, and what remains open.

## Continuation (30 December 2026, evening)

The first attempt was cut off after most of the measuring and before QA-REPORT.md. Reuse its results; redo only what
changed since. Do not delete /root/.cache/qa2.

What it recorded (all in /root/.cache/qa2): `labs/results.tsv` and one log per lab and mode (a clean clone of commit
4c3e0d8b in /root/.cache/qa-clone, offline emulation in `run_labs.sh`: proxies to a closed port, `UV_OFFLINE=1`,
Maven `-o`); `labs/first-pass-failures.tsv` (lab 9 and its checkpoint failed first because the uv cache lacked
langchain-core 1.9.7, then passed once it was cached; lab 9 then stopped at M9-01 with `MissingVector`); `ui/` (the
suite passed 19 of 19 in Chromium and Firefox at 12:49 and 12:53, before the app fixes below); `perf.json`, `perf.log`;
`print/` and `print-*.log`; `axe/` (456 routes in three of the four theme and size combinations, only 290 in dark at
390×844, because the run was cut off; 0 serious or critical, 11 minor `empty-table-header`); `learner.json` (the
profile for screenshots); and the 20 screenshots in research/qa/screenshots/ (taken at 12:57, before the fixes).

Fixed and committed since (cite these commits in the report): lab 8 `npx --prefer-offline` for MCP Inspector (524cd122;
lab 8's two verify runs had taken 956 and 951 s); your app fixes for print, the drawer's Tab order, the Import button,
Versions & sources speed, the glossary lists, the ring and the top bar (bc08d618); lab 9's five missing search vectors
committed (29136792: verify then passed 30 of 30 from a fresh copy with PostgreSQL, bash and pwsh); the trace viewer's
keys (0686af5c); lab facts on Versions & sources (807515ea, about 1,250 rows now); no empty table headers (58b61669).
Labs 13 and 15a changed (0473f58f, 10b791c7: lab 13 ships the gated prompt; the capstone release was re-frozen and re-run
in the working tree: lab 13 verify PASS, starter FAIL, pwsh PASS and FAIL, --live PASS; lab 15a verify PASS, starter
FAIL, pwsh PASS and FAIL; checklist 22 of 26 ticked, open A3 30-minute soak, A5 real-cloud teardown, P3 demo video, A6
waits for P3; see their READMEs and expected-output.txt).

Still to do:
1. A fresh clone of HEAD (`git clone /projects/sandbox/Action-Plan /root/.cache/qa-clone2`), then, with the same
   offline emulation, labs m08-mcp-server, m09-langgraph-agent (with-pg), m13-ship-it and m15-capstone-release: sh,
   starter, ps. Labs 13 and 15a are no longer excluded. Lab 15a's verify works on a copy and needs labs 2, 5 to 14 next
   to it. Keep each tool call under 28 minutes; if a run needs longer, say so instead of cutting it.
2. On the final build: tools/test_ui.sh in Chromium and with `--browser firefox`; the full-route axe scan in all four
   theme and size combinations; the performance run (Versions & sources has grown); the print checks; and the 20
   screenshots again (overwrite research/qa/screenshots/), looking at each.
3. QA-REPORT.md at the repository root, complete, including the section on labs 13 and 15a and the capstone (fill it
   in yourself from the runs above and from those labs' READMEs; A13's last item asks for the capstone's CI eval gate,
   soak test and teardown check to be recorded there). Under "bugs found and fixed", list every fix with its commit:
   yours, QA part 1's (research/qa/examples.md and build-checks.md), the integration fixes (git log), and the ones above.
4. Another agent writes README.md, research/RESEARCH-NOTES.md and docs/BUILD-STATUS.md at the same time: do not edit
   those. If you fix anything in the app, rebuild only to /root/.cache/preview/ and list the change in your report.
