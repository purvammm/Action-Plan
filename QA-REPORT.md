# QA report

Build tested: `aws-cloud-course.html` from branch `aws-cloud-course`, 27 December 2026, 4,148 KB. Facts are dated 23 December 2026 and were re-checked up to 27 December.

Environment: the build sandbox (Linux x86_64, 8 cores) with Node.js 24, Java 25, Maven 3.10.3, AWS CLI 2.44.7, AWS Emulator 1.0.1367, AWS CDK CLI 2.1152.0, Playwright 1.66.1 with Chromium, axe-core 4.14.1 and shellcheck 0.12.0. There was no AWS account and no Docker.

## Results at a glance

| Check | Result |
|---|---|
| Content validator, strict mode (`node tools/validate.mjs --final`) | 0 errors, 0 warnings |
| Runnable examples (`node tools/run-examples.mjs --check`, all groups) | 302 runs in 94 groups, 0 failures. Differences are only random values: ids, ports, timestamps, name servers, signatures and timings |
| Unit and simulator tests (`node --test`) | 343 passed (96 unit, 247 simulator), 0 failed |
| Browser tests (`node tests/browser/run.mjs --target all`) | 168 passed, 0 failed: 39 on the fixture build, 64 on the build from real content, 65 on the committed file |
| Console errors and network requests | 0 in every browser test (the runner fails a test on any) |
| Accessibility (axe-core, light and dark) | No serious or critical issues on any screen tested |
| Colour contrast (`node tools/qa/contrast.mjs`) | 134 token pairs in 2 themes, all at or above WCAG 2.2 AA. 4 decorative pairs below 3:1 are informational |
| Shell scripts | 131 scripts: `shellcheck` clean and `bash -n` clean |
| CDK apps (`tools/cdk-check.sh`) | 8 of 8 complete apps pass unit tests and `cdk synth` with cdk-nag. The M11 starter fails on purpose until its exercises are done |
| GitHub Actions workflows (Module 11 lessons and lab) | actionlint 1.7.12 clean. Not run: there is no GitHub Actions runner in the sandbox |
| Size | 4,148 KB. The brief aims for under 3 MB and allows up to 8 MB |

## What was tested

**Content contract.** The validator checks the following:
- Every lesson has all twelve parts in order, the right minutes and an SAA task.
- No id is duplicated, and every session points at real content.
- The plan has 90 sessions, 5,400 minutes and the right phase totals.
- Every quiz option has an explanation and every flashcard has both sides.
- There are no placeholders, in any string, including table cells and arrays.
- Spelling is British/Indian, with official names allowed.
- Every `{{price}}`, `{{cost}}`, `{{fact}}`, `{{lesson}}` and `{{term}}` token resolves, in every text field of every collection.
- Every price has a Region, a checked date and an official URL.
- The SAA exams have 65 questions each, with domain counts within ±2 of the weights, and every interview module and SAA lesson id exists.
- Every collection meets its count: 175 interview questions, all 36 must-include questions, 120+ glossary terms, 60+ service-map rows, 40+ commands, 3 projects, 5+ ADRs and the required pages and cheat sheets.

**Examples.** Every runnable example was executed during the build against AWS Emulator, Python, Java or bash, and the page shows the real output. On 27 December every group was re-run with `--check`. There were no failures. The differences were classified by masking random values (ids, ports, timestamps, numbers), and none remained except random CloudFront ids and signatures, Route 53 name servers, and one cosmetic issue (see "Known issues"). 100 code blocks are labelled "Illustrative (not run)", each with its reason: real account, Docker, GitHub Actions or browser.

**Browser tests (Chromium).**
- **Brief B9 checks:**
  - First-run setup.
  - A finished lesson stays finished after reload.
  - Quiz attempts are saved.
  - Flashcard due dates move correctly.
  - Export, reset and import restore everything, with undo and merge.
  - The storage-blocked banner, unreadable saved data and a full quota are handled.
  - Two open tabs do not overwrite each other.
  - Navigation works at 1440×900 and 390×844.
  - Keyboard-only paths through Today, search, Plan, Settings, a lesson and a module quiz show visible focus.
  - Reopening the file returns to the last screen and scroll position.
  - The focus timer and pace changes work.
- **Course-wide checks:**
  - Every one of the 76 lessons renders with the twelve anatomy parts in order.
  - Every lab, quiz, review, checkpoint, cheat sheet, reference page, project, mock, drill and design renders: 103 routes with no error, unknown token or missing simulator.
  - No page-level sideways scroll at 320, 375, 390, 768, 1024, 1280 and 1920 px.
  - Print of a lesson, a cheat sheet and the plan hides navigation and expands collapsed sections.
  - Revision mode hides the long explanations.
- **Simulators:** all 64 simulator embeds in the content mount with their presets. Keyboard play, pause, step and reset work, and Tab reaches every control with a focus ring.
- **Practice and interview screens:**
  - SAA trainer: keyword highlighting, deep links, Make a card and weakest-domain ordering.
  - Practice exams: resume after reload, timer announcements, time-up and abandon, keyboard grid, results by domain and the Progress readiness card.
  - Exam map.
  - Interview bank: filters, reveal and self-score, deep links, revision mode and print.
  - Mock interviews, drills, design exercises and STAR stories, which also appear in Notes.
  - Projects (checklists, README download, rubric), service map, commands and ADRs.
- **Accessibility:** axe-core scans with no serious or critical issues in both themes on:
  - Today, Plan, Progress and Settings.
  - A lesson, a lab, a quiz, a checkpoint, a cheat sheet, the glossary and a reference page.
  - The interview, SAA, projects and reference screens.
- **Performance** (real build, this machine): first contentful paint 36–44 ms, and the first screen renders in 374–447 ms. Route changes take a median of 21 ms, with the slowest 57–66 ms, and there is no layout shift.

**Simulators (unit tests).**
- **IAM policy evaluator:** 114 documented cases, against the brief's minimum of 40.
- **CIDR planner and VPC tracer:** reserved addresses, overlaps, longest-prefix match, NACL ephemeral ports and stateful security groups.
- **Cost estimator and DR planner:** arithmetic on the verified prices.
- **DynamoDB modeller:** keys, GSIs, capacity maths and skew.
- **Lambda simulator:** concurrency, throttles, cold starts and SnapStart.
- **Queue simulator:** visibility timeouts, receive counts, DLQ and redrive, FIFO groups and deduplication, partial batch responses and idempotency.

Every preset's outcome is tested against what the lessons say.

**Screenshots** for visual review are in `docs/screenshots/`: Today, a lesson, a quiz, Progress and Settings, on desktop (1440×900) and phone (390×844), in light and dark (20 images, regenerated 27 December). They were reviewed by eye; the screen writers also reviewed their own screens at 390 and 1280 px in both themes.

**Facts.** Every version-, price-, limit- and date-sensitive statement was checked against an official page. `research/RESEARCH-NOTES.md` lists 1,084 distinct sources and the 146 checks that changed the course. Examples:
- S3's maximum object size is now 50 TB.
- Lambda's maximum timeout is 1,800 seconds.
- Route 53 Resolver is now Route 53 VPC Resolver.
- EBS has Multi-AZ gp3 and io2 volumes.
- AWS WAF moves to per-resource pricing on 1 February 2027.
- GitHub uses immutable OIDC `sub` claims for new repositories, and IAM requires a `sub` condition.
- Creating an AWS organisation ends Free Tier credits.

## Bugs found and fixed while building and testing

| Area | Bug | Fix |
|---|---|---|
| Phone layout | Lab steps, quiz feedback buttons, long quiz options and try-it code widened the page at 320–390 px; the top bar overflowed by 4 px with a lab timer running | grid columns, wrapping buttons and scroll boxes (`40-lab.css`, `45-quiz.css`, `30-engine.js`, `20-layout.css`) |
| Quizzes | Questions ran into each other | question cards and spacing (`45-quiz.css`) |
| Print | Collapsed sections did not print; code printed dark on dark from the dark theme | print rules and colour resets (`25-components.css`, `39-print.css`) |
| Focus | Focus rings on tabs and code blocks were clipped | `25-components.css`, `50-renderers.css` |
| Glossary | Took 70–170 ms to open; entries never showed where they are taught | faster layout; "Taught in" links from the first lesson that uses each term (`30-views.css`, `38-reference.js`) |
| SAA readiness | A shortened practice exam could satisfy the 80% booking rule | partial exams are shown but not counted (`02-app.js`, `15-progress.js`) |
| Labs | "Steps ticked" did not update; cost sheets printed tiny amounts in e-notation; the lab page said nothing keeps charging when monthly items do | `33-lab.js`, `tokens.js` |
| Validator | Strings inside arrays (blocks, table cells) skipped the placeholder and spelling checks; follow-ups, drills, projects and other collections skipped the token checks | `tools/validate.mjs` |
| Sweep | It missed manual RDS snapshots, EventBridge archives, Security Hub, Config rules, untagged ECR and ECS, Resolver endpoints, provisioned concurrency, `kl-` alarms and dashboards, and Global Accelerator; it reported deleted NAT gateways | 86 checks; deleted resources ignored (`labs/tools/sweep.sh`) |
| Build | The file was heading for 8 MB | one DEFLATE-compressed script bundle, decoded synchronously in the page, with a round-trip check and unit tests (5.1 MB became 2.1 MB at the time) |
| Content | 37 reported factual or consistency issues, each verified on an official page before it was changed | details in `research/modules/fix-1.md`, `fix-2.md` and `fix-3.md` |
| Content | Mismatched names and totals: the inventory DLQ name, the ORD-2026-000187 total, distributor ids, the `cdk diff --all` flag | aligned across lessons, labs and widgets |

## Known issues (not fixed)

- **Transcript display of a heredoc.** In one lesson (4.1) the example runner's transcript shows the first line of a heredoc slightly differently from run to run (`{"C` or `{"Co…`). The commands and their results are correct; only the echo of the command text varies.
- **Runner heuristics.** In transcript mode the example runner splits commands with a small shell parser. A quote that spans lines and ends near `if`, an apostrophe in a trailing comment, or `(if` inside a jq filter can merge commands into one chunk. Writers avoided these patterns; the parser was left unchanged so that 302 recorded outputs stay valid.
- **First visit to a simulator-heavy lesson.** It takes 115–125 ms, slightly above the 100 ms target, because several simulators draw at once. Later visits are fast.
- **Size.** 4.1 MB is above the 3 MB aim, mostly because of the 495 downloadable lab files and 302 recorded outputs.
- **Two intermittent browser-test failures.** One was in the core suite and one in a widget harness, each seen once in about 20 full runs and not reproduced on any re-run.

## What was not tested

- **Real AWS.** Nothing ran in a real AWS account. This includes `cdk deploy`, SnapStart restore timings, real CloudFront and ALB traffic, real IAM evaluation of every policy, GuardDuty findings, billing alarms and cross-account access. Each lab's "How this lab was tested" section says exactly what ran.
- **GitHub Actions.** The workflows were linted but never ran.
- **Docker.** No Docker image was built.
- **Other browsers.** WebKit could not start in the sandbox, so Safari was not tested; Firefox was not tested either, and nothing ran on an iPhone (hosted copy) or a real Windows laptop.
- **Printing and screen readers.** Printing was tested by print emulation only, not on paper or to PDF. There was no session with a real screen reader; checks were limited to axe-core, ARIA roles and keyboard paths.
