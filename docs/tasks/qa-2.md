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
