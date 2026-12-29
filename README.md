# Java Backend Engineering: Spring Boot and Microservices

A standalone, offline course in one HTML file: `spring-boot-microservices-course.html`.
It takes a developer with Java 8-era habits and solid SQL to SDE-2 level on Java 25 and
Spring Boot 4.2, through one fictional company's platform (Rasoi Rush, a quick-commerce
grocery from Pune), built service by service. Track A, course 1 of 4: get hired as a
product-company back-end engineer.

| | |
|---|---|
| Length | 100 sessions, 6,010 minutes (about 100 hours): 72 lessons, 15 labs, 8 reviews, 5 checkpoints |
| Pace | Standard 9 sessions a week (about 11 weeks), Light 6 (about 17 weeks), Intensive 14 (about 7 weeks), or your own |
| Practice | 216 lesson tasks, 216 quick questions, 189 module-quiz questions, 283 flashcards, 10 simulators |
| Hands-on | 15 labs and 3 checkpoint practicals in `labs/`, each with a starter, a solution and a verify script; 181 worked examples with recorded output in `examples/` |
| Portfolio | 4 projects (catalogue API; orders and inventory; event-driven order pipeline; the capstone platform) |
| Interview | 216 questions with model answers and follow-ups (all 33 must-know questions), 10 timed scenario drills, 4 design exercises, 4 mock-interview formats with a rubric, 7 STAR prompts, optional certification practice (40 questions) |
| Reference | 17 cheat sheets, a 216-term glossary, a command reference, an annotation index, a Boot 3 to 4 migration page, a production-readiness checklist, a version matrix with 388 dated sources |

## Open it

- **On a laptop:** double-click `spring-boot-microservices-course.html`. It works over
  `file://` in current Chrome, Edge, Firefox and Safari, with no installation and no
  internet connection.
- **On an iPhone or iPad:** the Files app's preview does not run JavaScript, so the page
  stays blank there. Open a hosted copy in Safari instead: publish this branch with
  GitHub Pages (Settings, Pages, deploy from the `spring-boot-microservices-course`
  branch) or put the file on any static host, then open its address. Progress on the
  phone is separate from the laptop; move it with Export and Import.

The first screen asks for your name, start date and pace, and offers an optional
placement check per module. Everything can be changed later in Settings.

## Your progress

- Progress is stored in this browser's `localStorage` under one key,
  `spring-boot-course:v1`, as one JSON object with a schema version. Nothing leaves the
  device: there are no accounts, analytics or network requests.
- Chrome treats every `file://` page as the same origin, so other local HTML files can
  see the same storage area. The course reads and writes only its own key.
- **Back up:** Settings, *Export progress (.json)*. **Restore:** Settings, *Import
  progress* (Replace or Merge, with one undo), or *Restore from a backup file* on the
  welcome screen of a new browser.
- **Reset:** Settings, *Reset all progress*; you type `RESET`, a backup is offered first,
  and it can be undone once.
- If storage is blocked (some private windows), a banner says so and the course keeps
  working in memory; export before you close the tab.

Flashcards use an SM-2-lite scheduler. A new card starts with ease 2.5 and interval 0.
*Again* resets the repetitions, lowers the ease by 0.2 (to at least 1.3) and brings the
card back in the same session and tomorrow. *Hard* multiplies the interval by 1.2 (at
least 1 day) and lowers the ease by 0.15. *Good* gives 1 day, then 3 days, then the
interval times the ease. *Easy* gives 3 days the first time, then the interval times the
ease times 1.3, and raises the ease by 0.15. The card is due on today plus the interval.

## What needs the internet

Nothing in the course page. Links to official documentation open in a new tab when you
click them. The labs run on your machine and need the internet once, for Maven
dependencies and Docker images (Docker Desktop with WSL 2 on Windows 11, Docker Engine
on Linux, or a Docker-compatible runtime on macOS); after that they run offline.

## Versions covered

Java 25 LTS (JDK 27 only for labelled preview demos), Spring Boot 4.2.1, Spring Framework
7.1.1, Spring Security 7.2.1, Spring Data 2026.1.1, Hibernate ORM 7.4.18, Jackson 3.1.9,
Spring Cloud 2026.0.1 (Gateway 5.1.1), Spring Modulith 2.2.0, Spring for Apache Kafka
4.2.1 on Kafka 4.4.0, Resilience4j 2.4.0, springdoc-openapi 3.3.1, Spring AI 2.1.1,
Testcontainers 2.0.5, JUnit 6.1.3, PostgreSQL 19, Valkey 9.2.2 (Redis 8.12.2 as the
alternative), Keycloak 26.8.4, Maven 3.10.3 and Gradle 9.9.4. Facts are dated 23
December 2026 and were re-checked against primary sources on 29 December 2026. The
in-app page Settings, *Versions & sources*, lists every version with its source and check
date; `research/RESEARCH-NOTES.md` records what was checked and what it changed.

## Repository layout

| Path | Contents |
|---|---|
| `spring-boot-microservices-course.html` | the built course (generated; never edit it by hand) |
| `src/template.html`, `src/styles.css`, `src/styles/`, `src/app/`, `src/widgets/` | the app shell, its styles and the ten simulators |
| `src/content/` | all course content as data: modules and lessons, lab pages, interview bank, reference pages, projects (`src/content/README.md` is the authoring guide) |
| `examples/` | the runnable worked examples and their recorded output |
| `labs/` | the labs and checkpoint practicals (`labs/CONVENTIONS.md`), with shared infrastructure in `labs/infra/` |
| `research/` | research notes, simulator models, and the recorders that regenerate `research/recordings/` |
| `tools/` | the build and validator, the example runner, the recording runner, local-service scripts for the build sandbox |
| `tests/` | Playwright browser tests and review screenshots (`tests/screenshots/`) |
| `QA-REPORT.md` | what was tested, the results, the bugs fixed and what was not tested |

## Rebuild and test

You need Node.js 20 or later; the examples, labs and recorders also need JDK 25 and
Docker (or the local services described in `labs/CONVENTIONS.md`).

```console
$ npm ci
$ node tools/build.mjs                  # validate all content, then write the HTML
$ node tools/build.mjs --check          # validate only
$ node tools/run-examples.mjs m06       # run worked examples and compare with the recorded output
$ node tools/run-examples.mjs --online  # the same on a fresh machine (lets Maven download)
$ tools/record-widgets.sh --check       # regenerate the simulator recordings and compare
$ npx playwright install chromium
$ npx playwright test                   # browser tests against the built file
$ RR_SCREENSHOTS=1 npx playwright test tests/screenshots.spec.mjs
$ cd labs/m05-inventory && ./verify.sh solution   # a lab's checks (./verify.sh checks starter/)
```

`RR_WEBKIT=1` or `RR_FIREFOX=1` adds those browsers to the Playwright run where their
system libraries are installed.

## Known limitations

- The build sandbox had no container runtime, so the Docker Compose and Testcontainers
  paths of the lab scripts were not run. Every lab was verified instead with PostgreSQL,
  Valkey, Kafka and Keycloak running as local processes (`RR_EXTERNAL_SERVICES=true`),
  from a clean clone; checks that need Docker print `[SKIP]` with the reason.
- `verify.ps1` scripts were run with PowerShell 7 on Linux, not on Windows; the bash
  scripts were run on Linux only (they avoid GNU-only flags for macOS and WSL 2).
- Browser tests ran in Chromium. WebKit and Firefox could not start in the build sandbox
  (missing system libraries), so Safari and Firefox were not tested automatically.
- The file is about 3.8 MB, above the 3 MB aim and well under the 8 MB limit. About 1 MB of
  it is the embedded lab starter files that the lab pages offer as downloads.
- Measured numbers in labs and examples (latency, p95, start-up time, memory) come from
  a shared 8-core build machine; each lab asks you to record your own.
- The optional Spring AI "recipe to basket" endpoint of the capstone is described as a
  stretch step, not built, because no local model was available.
- The optional in-browser PostgreSQL (PGlite) was not built: it would need a network
  download, which the offline page forbids. The SQL exercises use `psql` in Docker.
- The India price of the two optional exams could not be read without signing in to the
  providers' sites; the certification page says so and gives the last verified figures.

## Assumptions

- The learner is as described in the brief: Purvam, a TCS engineer with Java and SQL/PL-SQL,
  studying about an hour on weekday evenings and more at weekends, on a Windows 11 laptop
  with WSL 2 and Docker, using an iPhone for reading, quizzes and flashcards.
- The default pace is Standard (9 sessions a week); dates are projections from the start
  date, so a missed day never breaks the plan.
- Valkey 9.2.2 stands in for Redis in the labs (it speaks the Redis protocol and is
  BSD-licensed); the compose files show how to use Redis 8.12.2 instead.
- Tax rates, prices, PaySetu and Rasoi Rush are illustrative; no real company's internal
  systems are described.
