# Task: app engineer (APP-1) — rendering quality and the B9 browser test suite

Read docs/AGENT-BRIEF.md (rules; no state-changing git), docs/APP-ARCHITECTURE.md, docs/AUTHORING.md §1
(`source /root/.cache/tools/env.sh` sets NODE_PATH and PLAYWRIGHT_BROWSERS_PATH; headless Chromium works) and
research/COURSE-PROMPT.md Part B (B1–B9) and A13. Build to scratch paths only:
`/root/.cache/venvs/course/bin/python tools/build.py --out /root/.cache/preview/app1.html`.
Module writers add content in parallel: never edit src/content. If earlier APP-1 work exists (tests/ui/,
tools/test_ui.sh), review and continue. Save work as you go.

You own: src/app/*.js, src/styles.css, src/styles-learn.css, src/template.html, tools/build.py (packaging and
rendering bugs only), tools/screenshot.js, tests/ui/ (new), tools/test_ui.sh (new), tests/unit/ (diagram
renderer). Do not touch src/widgets/ except to fix a page-breaking bug (report it).

Already done by the integrator: the course data is embedded gzip+base64 and unpacked at start-up with
DecompressionStream (template.html bootstrap; 00-core.js reads window.__GA_DATA_TEXT__); the saved theme is
applied before first paint. Keep that working (zero network requests, CSP unchanged).

Tasks, in order:
1. Rendering quality on real content (modules m01–m04 exist): walk every route at 1440×900 and 390×844 in
   light and dark themes — Today, Session, Plan, Learn module and lesson pages, the m01 lab page, quizzes
   incl. review/checkpoint pages, every try-it type present, flashcards, Practice, Projects, Interview (an
   empty bank must look intentional), Reference incl. cheat sheets, model matrix, What changed in 2026,
   Versions & sources, Progress, Notes, Settings. Fix layout, overflow, contrast and interaction bugs. Known:
   flow diagrams with four or more branches render unreadably (make the flow layout handle fan-out and long
   labels, readable at 320 px; add unit fixtures); headless Chromium lacks glyphs for ≈ and ≤ (check it is only
   the sandbox's fonts; the system font stack must cover them on Windows/macOS/iOS).
2. A widget embed whose widget is not built yet ({{widget:costcalc}} etc.) must render nothing visible and log
   no error (widgets arrive later).
3. The B9 browser test suite with Playwright (Chromium; try WebKit/Firefox and report): first-run setup;
   finish a lesson, reload, still finished; a quiz attempt is saved; flashcard due dates move correctly;
   export, reset, then import restores everything; the storage-blocked banner appears when storage fails;
   navigation at 1440×900 and 390×844; keyboard-only path through a lesson and a quiz; zero console errors;
   zero network requests; axe-core scan with no serious or critical issues on the main screens in both themes;
   first paint under 1 s. Provide `tools/test_ui.sh` (builds to a scratch path, runs the suite, prints a
   summary, exits non-zero on failure). Make it pass by fixing the app, not by weakening tests.
4. Keep docs/APP-ARCHITECTURE.md accurate where contracts change.

Final report ≤ 250 words: changes, test results per check, bugs fixed, anything left.
