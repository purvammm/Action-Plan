# Five Days to Project Readiness | Python, SQL & AWS

An interactive, single-file HTML crash course for a TCS client-project interview (Python, SQL and basic AWS), built for 18–22 December 2026.

**Open the course:** `../Lilly-Interview-Crash-Course.html` (one file, about 1.9 MB). Double-click it on a laptop, or on an iPhone open the rendered link from the pull request / branch description in Safari (the iOS Files preview does not run JavaScript).

## What works offline and what needs internet

| Feature | Offline | Notes |
|---|---|---|
| Lessons, quizzes, flashcards, mock interview, plan, progress | Yes | Progress is saved in the browser (localStorage). Export/Import JSON in Settings. |
| SQL editors, checks, live result tables | Yes | sql.js 1.17.0 (SQLite 3.54.1, MIT) is embedded as WebAssembly. |
| Python Run / Check with tests | First load needs internet | Pyodide 314.0.8 loads from jsDelivr in a module Web Worker. Offline, every editor offers a generated local test script instead. Nothing is ever marked as passed without really running. |
| Execution step-throughs (tracers) | Yes | Recorded at build time by actually running each example under `sys.settrace`. |

## Folder layout

```
lilly-crash-course/
  src/
    template.html, styles.css, app.js     # application shell and engine
    content/*.js                         # all course content (lessons, problems, quizzes, plan, research)
    vendor/                              # sql.js + licence
  tools/
    extract.js                           # evaluates content/*.js and prints it as JSON
    build.py                             # runs traces, SQL expected outputs, mini-project; writes the single HTML
  tests/
    run_tests.py                         # executes every example, solution, query and predicted output
    ui_test.js                           # Playwright end-to-end test of the built HTML (desktop + iPhone viewport)
    array_mutation.py, ArrayMutation.java  # special exercise 1 in both languages, cross-checked on random arrays
  mini-project/                          # shipments.csv, starter.py, pipeline.py, reports.sql/.py, expected_output.txt
  research/research-notes.md             # sources, dates, confidence, and how each finding shaped the course
  docs/screenshots/                      # a few screenshots from the UI test run
```

## Rebuild and test

Requirements: Python 3.8+, Node.js 18+. Playwright is only needed for the UI test.

```bash
cd lilly-crash-course
python3 tools/build.py            # writes ../Lilly-Interview-Crash-Course.html
python3 tests/run_tests.py        # content checks (about 2,800)
python3 tests/array_mutation.py   # special exercise 1, Python
javac -d /tmp tests/ArrayMutation.java && java -cp /tmp ArrayMutation
# UI test (needs: npm install playwright && npx playwright install chromium)
NODE_PATH=<folder containing node_modules> node tests/ui_test.js            # includes real Pyodide runs
NODE_PATH=<folder containing node_modules> node tests/ui_test.js --no-python
```

## Data

Every company, employee, customer, shipment and sensor record is fictional ("Helix Pharma"). Nothing represents real Lilly or TCS data, systems or interview questions.
