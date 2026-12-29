# QA report

Course: Java Backend Engineering: Spring Boot and Microservices
(`spring-boot-microservices-course.html`). Final checks run on 29 December 2026 in the
course build sandbox: Linux x86_64 (Amazon Linux 2023), 8 cores, 30 GB RAM, JDK 25
(Corretto 25.0.5.1), Node 24, Chromium 161 through Playwright 1.66.1, no container
runtime.

## Summary

| Check | Result |
|---|---|
| Content validator (`node tools/build.mjs`) | 0 errors, 0 warnings: 13 modules, 72 lessons, 15 labs, 100 sessions, 6,010 minutes, 216 interview questions, 216 glossary terms |
| Built file | 3.83 MB (4,013,395 bytes); data 8.98 MB raw, 2.39 MB gzip; no network requests (CSP `connect-src 'none'`) |
| Browser tests (`npx playwright test`) | 145 passed in 1.2 minutes, 0 failed (20 screenshot tests skipped unless asked for) |
| Accessibility (axe-core, WCAG 2.2 AA rules) | 0 serious or critical violations on 16 screen types in both themes, and on all 10 simulators |
| Worked examples (`node tools/run-examples.mjs`) | 181 of 181 reproduce their recorded output (details below) |
| Labs and practicals (`verify.sh solution`, clean clone) | 18 of 18 print `PASS` |
| Simulator recordings (`tools/record-widgets.sh --check`) | 6 of 6 regenerate byte for byte |
| First view of Today (file opened over `file://`) | 405 ms in the final test run |

## What was tested

### Content validator

The build validates every content file before it writes the HTML, and fails on: a
lesson part missing or out of its word range, a duplicate id, a session that points at
missing content, a quiz option without an explanation, a flashcard without a side,
closing-session minutes that do not add up, a total outside 100 hours ±10%, placeholder
text, a legacy API (`RestTemplate`, `TestRestTemplate`, `@MockBean`,
`WebSecurityConfigurerAdapter`, `.and()`, `spring-boot-starter-web`) in code outside a
"Legacy, for migration" box, a preview feature without the "Preview in JDK 27" label and
its `--enable-preview` command, a missing example file or recording, missing lab files,
fewer than 185 interview questions or a category below its count, a missing must-include
question, fewer than 120 glossary terms, and source entries without an https URL and a
check date. Final result: 0 errors, 0 warnings.

### Browser tests (Playwright, Chromium)

`tests/app.spec.mjs` (44 tests):

- **First run:** the welcome screen defaults the name to Purvam, saves name, start date
  and pace, and lands on Today with the name shown.
- **Saved progress:** a completed lesson is still complete after a reload and its
  flashcards join the deck; a module quiz attempt is saved with its answers, score and
  time; flashcard scheduling (Good on a new card: due tomorrow; Easy: in 3 days with
  ease 2.65; Again: tomorrow with ease 2.3 and shown again in the session).
- **Export, reset and import:** export downloads a dated `.json`; reset needs `RESET`
  and returns to the welcome screen; *Restore from a backup file* with Replace brings
  back profile, settings, lessons, notes, cards, quiz attempts, sessions, labs and
  projects exactly, including the dark theme.
- **Two tabs:** a lesson completed in one tab survives a lesson completed in another.
- **Blocked storage:** with `localStorage` throwing, a banner explains it and the course
  keeps working in memory, with no console errors.
- **Every screen at 1440 × 900 and 390 × 844:** 37 routes (Today, Session, Plan, Learn,
  module, lesson, lab, closing, Practice and its sub-screens, Projects, Interview and its
  sub-screens, Reference and its pages, Progress, Notes, Settings, Versions & sources)
  render a heading, have no page-level sideways scrolling, show the sidebar on the laptop
  and the bottom tab bar on the phone, log no console errors and make no network requests.
- **Every lesson, lab and closing session:** all 72 lessons show all 12 parts of the
  lesson anatomy and a *Mark complete* button; all 15 labs show goal, setup, steps,
  expected output, verification, failures, clean-up and reflection; all 13 closing
  sessions render.
- **Keyboard only:** the skip link, a lesson's "Try it" task answered and checked, and
  two quiz questions answered, checked and advanced without a mouse.
- **Accessibility:** axe-core with the WCAG 2.0, 2.1 and 2.2 A and AA rules on Today, a
  lesson, a lab, a checkpoint, Practice, a quiz, flashcards, Plan, Progress, Settings,
  Interview, an interview question, a project, the glossary, the readiness checklist and
  Notes, in the light and the dark theme: no serious or critical violations.
- **Speed and privacy:** the first view of Today appears in 405 ms with no network request.

`tests/widgets/*.spec.mjs` (100 tests, ten simulators): each mounts on its lesson page
and on its Practice route; a keyboard-only run makes a prediction, steps to the end and
resets; right and wrong predictions get the right feedback; no console errors; light and
dark at desktop width and at 390 px; an axe scan of the simulator has no serious or
critical violations. `tests/smoke.spec.mjs` (1 test) opens Today with no errors.

`tests/screenshots.spec.mjs` writes `tests/screenshots/` (Today, a lesson, a quiz,
Progress and Settings; desktop and phone; light and dark: 20 images). They were reviewed
by eye; the fixes they led to are listed below.

### Worked examples

`node tools/run-examples.mjs` runs every example under `examples/` (181) and compares its
output with the recording the page shows, after the example's own normalisation rules
for values that change between runs. Modules were run in four groups with four jobs at a
time; JDK 27 (Temurin 27.0.1.1+4), GraalVM CE 25.6.5.1, Corretto 21, Gradle 9.9.4,
OSV-Scanner 2.8.1, Keycloak 26.8.4, PostgreSQL 19.0, Valkey 9.2.2 and Kafka 4.4.0 were
available. Result: 181 of 181 reproduce.

- Six examples first failed only because the fresh Maven cache lacked artefacts in
  offline mode; the runner gained `--online`, and they then passed.
- Three examples are sensitive to machine load and differed only under four parallel
  jobs on the shared machine (`m11/l11-5/outbox-relay`: the interleaving of relay and
  consumer log lines; `m12/l12-1/order-metrics`: a request count; `m12/l12-4/jfr-profile`:
  a k6 warning that the machine could not sustain the arrival rate). All three passed
  when run one at a time.

### Labs and checkpoint practicals

Each lab's `verify.sh solution` was run from a fresh clone of the committed branch, with
the services it needs started as local processes by `tools/sandbox/with-services.sh`
(`RR_EXTERNAL_SERVICES=true`):

| Lab | Services | Result | Time |
|---|---|---|---|
| m01-order-rules, m01-two-builds, m01-checkpoint | none | PASS, PASS, PASS | 8 s, 23 s, 5 s |
| m02-spring-without-boot | none | PASS | 8 s |
| m03-catalogue-service | PostgreSQL | PASS | 19 s |
| m04-catalogue-api, m04-checkpoint | PostgreSQL, none | PASS, PASS | 16 s, 7 s |
| m05-inventory, m06-order-persistence | PostgreSQL | PASS, PASS | 11 s, 12 s |
| m07-caching | PostgreSQL, Valkey | PASS (k6 before and after) | 146 s |
| m08-security, m08-checkpoint | PostgreSQL, Keycloak; PostgreSQL | PASS (live tokens), PASS | 51 s, 12 s |
| m09-testing | PostgreSQL | PASS (PIT on the domain module) | 35 s |
| m10-order-events | PostgreSQL, Kafka | PASS (120 s consumer outage) | 186 s |
| m11-saga, m11-checkpoint | PostgreSQL, Kafka | PASS (chaos run over 1,000 orders), PASS | 84 s, 34 s |
| m12-observability, m12-readiness | PostgreSQL | PASS, PASS | 154 s, 26 s |
| m13-capstone | PostgreSQL, Valkey, Kafka | PASS (load, kill and recover, faults, ledger, memory) | 391 s |

When the labs were written, each starter was also run and failed for the reasons its
first step shows, and each `verify.ps1` was run with PowerShell 7 and printed the same
lines; in this final pass the M4, M5 and M6 starters and the M8 `verify.ps1` were run
again with the same results.

### Simulator recordings

`tools/record-widgets.sh --check` re-ran the six recorders (bean lifecycle on Boot 4.2.1;
144 auto-configuration starts; 18 real HTTP requests through the request pipeline; 10
transaction scenarios and the N+1 strategies on PostgreSQL 19; 228 isolation-level runs
with two real sessions) and compared the fresh files with `research/recordings/`: 6 of 6
identical. The four simulated widgets have documented models in `research/models/`; the
outbox and saga model was cross-checked against the M11 chaos run.

## Bugs found and fixed in the final pass

- The four design exercises had no screen: added `#/practice/exercises/<id>` (brief,
  timer, saved answer, self-check list, model answer), a section on the drills page and
  search entries.
- On phones, accordion headings that contained code split into columns, and long items in
  ordering tasks pushed lesson 4.2 wider than the screen: both now wrap.
- The first card of every card grid sat 16 px lower than the second.
- The deep-dive mock repeated its capstone advice twice.
- Accessibility: the Plan calendar's grid had cells without rows and labels that hid the
  visible text, and out-of-month days had 2.0:1 contrast; flashcard buttons' names did not
  contain their visible text; option lists were invalid lists; breadcrumb links relied on
  colour alone; scrollable tables could not be reached with the keyboard; the glossary had
  headings inside definition lists; the closed phone drawer stayed in the tab order.
- Restoring a backup in a new browser needed the welcome screen to be completed first:
  the welcome screen now offers *Restore from a backup file*.
- A race in the examples' start-up helper (11 scripts) could make a run fail under load.
- Four lab verify scripts could stop early with exit code 141 (`SIGPIPE`) when printing
  the first problems of a failing build.
- The sandbox Keycloak kept realms in a persistent database between runs, so a stale realm
  broke the M8 live check; it now starts with an in-memory database, and the M8 script
  explains how to clear a stale realm on a laptop.
- Content: seven corrections listed in `research/RESEARCH-NOTES.md` section 6 (JEP 543
  status, the `commons-logging` caution, springdoc 3.3.1 for advisory GHSA-x95v-pjqx-w86x,
  the default Kafka back-off wording, the collector exporter name, Spring Cloud Bindings in
  buildpacks 5.41.0, canonical SKUs in two examples), and two uses of a filler word.

## What was not tested

- **Docker paths.** The sandbox has no container runtime, so the Docker Compose and
  Testcontainers paths of the labs, Buildpacks images and the Prometheus, Grafana and
  Tempo stack were not run here. The observability configuration was validated with
  `promtool`, `otelcol-contrib validate` and `tempo -config.verify`, and the compose files
  with `docker compose config` against the Compose specification, while the labs were
  written.
- **Windows and macOS.** `verify.ps1` ran under PowerShell 7 on Linux only; nothing ran on
  Windows 11 with WSL 2 or on macOS.
- **Other browsers.** WebKit and Firefox could not start in the sandbox (missing system
  libraries such as GTK 4 and GStreamer), so Safari, Firefox and Edge were not tested
  automatically; Chromium was. `RR_WEBKIT=1` and `RR_FIREFOX=1` add them where they can run.
- **Phones.** Phone layouts were tested at 390 × 844 in Chromium, not on a real iPhone.
- **Screen readers.** Keyboard use and axe rules were tested; no screen reader was used.
- **File size.** 3.83 MB is above the 3 MB aim (under the 8 MB limit); about 1 MB is the
  embedded lab starter files.
- **Timings.** Lab and example timings come from a shared machine and vary between runs;
  the labs ask learners to record their own numbers.
