# DSA Mastery in Java

A standalone, offline course app for data structures and algorithms in Java: one HTML file, `dsa-mastery-java-course.html`, built from the source in this branch. It is the daily DSA course that runs side by side with one skill course from the prompt pack (`prompts/00-dsa-mastery-in-java.md` on the `skill-course-prompts` branch; a copy is in `docs/BRIEF.md`). It replaces the "DSA in 90 Days" guide on the `dsa-90-day-guide` branch and can import its progress.

What is inside:

- **A plan of 175 module sessions** of about 60 minutes in 7 phases and 28 modules, plus a weekly session (mixed set, mock interview or online-assessment simulation) and a retry-and-repair session every Saturday. At the Standard pace (8 sessions a week) that is about 29 weeks; Light (6) is about 44 weeks and Intensive (12) about 18. After the last module session the app switches to a maintenance mode.
- **127 lessons**, each in the same anatomy (in simple words, an analogy, how it works, a worked example with real output, try-it tasks, common mistakes, in production, go deeper, what to say in the interview, quick recall, references). Pattern lessons add recognition cues, the invariant, a correctness argument, the cost, a Java template, a prediction-first trace, a Parsons or fill-the-blank task, a problem ladder, common bugs with verified separating tests, what-if questions and a look-alike contrast.
- **237 core problem pages** (181 LeetCode, 15 CSES, 5 AtCoder Educational DP Contest and 36 original Rail Saathi problems), each with a hand-example gate, the six questions, the time ladder and hint levels, a step-by-step solution, a correctness argument, a recorded trace, 2–4 wrong versions with separating tests, and downloadable test harnesses. **329 extra problems** with links and two-level hints.
- **110 prediction-first visualisers** (arrays and pointers, binary search, recursion, linked lists, stacks and queues, heaps, the Java `HashMap`, trees, tries and union-find, graphs, DP tables, sorting, range queries, complexity). Each engine mirrors a Java 21 method and is checked against it step by step.
- **Practice and review**: module quizzes, weekly mixed quizzes, spaced flashcards (Leitner boxes at 1, 3, 7, 16 and 35 days), idea and code retries scheduled from your own attempts, a defect log with fixed categories, "lesson from my bug" pages (your LeetCode 34 midpoint bug is the built-in example), 155 statement-to-pattern cards, 37 tracing drills and 40 find-the-bug drills.
- **Interview preparation**: 158 explanation questions with model answers and follow-ups, eight mock-interview formats scored on a five-dimension rubric with a printable interviewer sheet, timed online-assessment simulations with partial credit, a dated table of reported company formats, and the M28 codebase round with a scripted, offline "AI assistant" whose subtly wrong suggestions you must catch.
- **Portfolio projects**: P1 `dsa-java` (starter Maven project with JUnit 6), P2 the Rail Saathi route planner (starter project with a dataset generator), P3 the pattern handbook generated from your own notes, P4 your interview performance record.
- **Reference**: printable cheat sheets, a Java toolbox (collection costs, pitfalls, fast I/O, harness instructions), a "When stuck" page with the research behind its rules, and a glossary of 197 terms.

## How to open it

- **Laptop (Windows, macOS, Linux):** download `dsa-mastery-java-course.html` and double-click it. It works offline in current Chrome, Edge and Firefox, and in Safari on macOS. Nothing is installed.
- **iPhone and iPad:** the Files app preview does not run JavaScript, so the course will not work from Files. Open a hosted copy in Safari instead. With GitHub Pages: in the repository settings, open **Pages**, choose **Deploy from a branch**, pick `dsa-mastery-java-course` and the root folder, and open `https://purvammm.github.io/Action-Plan/dsa-mastery-java-course.html` (Pages on a private repository needs a paid GitHub plan; any static host works).
- Each browser on each device keeps its own progress. To move between the laptop and the phone, use **Settings → Export progress** on one and **Import progress** on the other.

## Running Java

No Java runs inside the page. Each problem page downloads a test harness that you run on your own machine with JDK 21 or newer (in WSL 2 or on Windows):

```
java --source 21 P0560.java              # single-file harness: visible, hidden and performance tests
java --source 21 StressP0560.java 7 400  # stress test against a brute force (seed, trials)
bash run-tests.sh                        # judge-style problems (CSES, AtCoder, OA tasks), WSL/macOS/Linux
powershell -ExecutionPolicy Bypass -File run-tests.ps1   # the same on Windows
```

Each run ends with a `RESULT` line. Paste it into the page: the attempt is recorded as "Passed (local run)" only when the line checks out for that test suite; otherwise it stays "Self-checked". On a slow laptop, add `-DlimitFactor=2` before `--source` to double the time limits.

The brief offered an optional "Run in the browser" button using CheerpJ. It was not built: on first use it downloads about 16 MB, each compilation takes about 10 seconds, it needs `'unsafe-eval'` in the page's Content-Security-Policy (which would weaken the offline file's security policy for everyone), and its free Community licence comes with conditions on how it is loaded. The full reasoning is in `research/RESEARCH-NOTES.md` §3.

## Progress and backups

- Progress is stored only in this browser, under the `localStorage` key `dsa-mastery:v1`. Code drafts and harness results are stored in IndexedDB (database `dsa-mastery`, store `drafts`). Nothing leaves the device; there are no accounts and no analytics.
- **Back up once a week:** Settings → Export progress (`.json`, drafts included). Import offers Replace or Merge and one undo. Reset asks you to type `RESET`, offers a backup first and can be undone once.
- **Your 90-day guide:** Settings → Import from the 90-day guide reads its data from this browser (key `dsa90.v1`) or from its export file, shows a summary first, and maps its problems, attempts, retries, notes and mock scores onto this course. It never changes the guide's own data.
- If the browser blocks storage (some private windows, some `file://` setups), a banner says so; the app keeps working in memory, so export before closing.

## What needs internet

Nothing. The page makes no network requests, and its Content-Security-Policy blocks them. Links to LeetCode, CSES, AtCoder, Codeforces, CP-Algorithms, the Java documentation, Python Tutor, VisuAlgo and other sites open in a new tab and need internet, as does the free LeetCode account.

## Versions covered

All code is written at the Java 21 language level and checked with `javac --release 21` and `java --source 21` on Amazon Corretto 21.0.13; some behaviour is also checked on Java 25, the current LTS. LeetCode runs OpenJDK 25. CSES runs Java 11, so its pages and lesson 2.5 say which newer features to avoid there; every CSES reference solution compiles with `--release 11`. Facts are dated 24 December 2026; **Settings → Versions & sources** lists every source with the date it was checked.

## Rebuilding and testing

Requirements: Node.js 20 or newer and JDK 21 (set `JAVA21_HOME` if it is not found automatically). PowerShell 7 is optional (it runs the Windows runner script).

```
npm install                       # Playwright, axe-core and terser (build and test tools only)
node tools/run-java.mjs           # runs every problem's Java checks; results in generated/java/
node tools/run-examples.mjs       # runs every worked example and drill, compiles every template
node tools/verify-widgets.mjs     # checks every visualiser against its Java mirror
node tools/validate.mjs           # the content validator
node tools/build.mjs              # validates, then writes dsa-mastery-java-course.html
npm test                          # everything above plus the unit and browser tests
```

`node tools/build.mjs --dev` skips validation, and `--no-minify` keeps the scripts readable. Never edit the generated HTML file by hand.

```
dsa-mastery-java-course.html   the course (generated)
src/                           app shell (src/app), styles (src/styles), template, content (src/content)
practice/                      harness templates, problem tests, reference and wrong solutions, examples,
                               templates, visualiser mirrors, drills and evidence for the banks
labs/                          lab starter files per module, the M28 codebase, project starters
generated/                     recorded Java results used by the build
tools/                         build, validator and runners
tests/                         unit and browser tests, screenshots
research/                      research notes and the problem catalogues used for checks
docs/                          the brief, the authoring contract, the architecture and API notes
```

`docs/AUTHORING.md` describes how to add a problem or a lesson; the validator enforces it.

## Known limitations

- **Size:** the file is about 6.8 MB, under the 8 MB limit but above the 3 MB the brief aims for, because it holds 237 full problem pages with their test data, 127 lessons and 110 visualisers. The data is compressed inside the file and unpacked when it opens.
- **Browsers tested:** the automated tests ran in Chromium (desktop and phone sizes), and the B9 checklist suite also ran in Firefox. WebKit could not start in the build environment, so Safari and the iPhone were not tested automatically; see `QA-REPORT.md` for what was and was not tested.
- **Harness scripts:** the bash runner was tested on Linux (also with the no-`timeout` fallback used on macOS) and the PowerShell runner with PowerShell 7 on Linux; neither was run on real Windows or macOS.
- **Time limits** in the performance tests were tuned on the build machine. A much slower laptop may need `-DlimitFactor=2`; a much faster one could let a borderline slow solution pass.
- **Problem statements** of LeetCode, CSES and AtCoder problems are not copied: each page paraphrases the contract and links the official statement.
- **The AI-enabled round** in M28 is a scripted simulation that works offline; it is not a real assistant.
- **One visualiser per lesson:** each pattern lesson traces one engine; some lessons link to further engines.

## Assumptions

- Defaults: name "Purvam", the start date is the first-run date, the Standard pace, weeks run Monday to Sunday, and the weekly and retry-and-repair sessions fall on Saturday (all changeable in Settings).
- The readiness indicator, the checkpoint pass standards and the mock rubric anchors are this course's own definitions; their formulas and anchors are shown in the app.
- A few performance tests go beyond the official limits where that is the only way to tell a correct but slow solution from a fast one (each page says so). The AtCoder Knapsack 2 tests keep W ≤ 10⁸ so that a wrong weight-indexed solution cannot exhaust the test machine's memory.
- In the original problem RS35 the target cell is `T`, because `E` is one of the gate letters.
- The 90-day guide's export format was read from its source on the `dsa-90-day-guide` branch (key `dsa90.v1`).

See `QA-REPORT.md` for the test results and `research/RESEARCH-NOTES.md` for the sources and the checks made at build time.
