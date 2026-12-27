# Cloud Computing on AWS: Solutions Architecture

An offline course app in one HTML file, `aws-cloud-course.html`. It takes a Java and SQL developer from "new to AWS" to a job-ready cloud engineer or associate solutions architect, and to the AWS Certified Solutions Architect – Associate (SAA-C03) exam. It was written for Purvam Prajapati (TCS, Windows with WSL 2, 60-minute evening sessions).

The course follows one running scenario, **KiranaLoop**: a fictional B2B ordering platform for kirana stores in Pune, Hyderabad and Bengaluru, built one service at a time. Its home Region is ap-south-1 (Mumbai), and ap-south-2 (Hyderabad) is the disaster-recovery Region.

Facts, prices and versions are dated **23 December 2026** and were re-checked up to 27 December 2026. Prices are AWS on-demand prices for ap-south-1 in USD. Every price in the text comes from one verified list, which the app shows under Settings → Versions & sources with its Region, checked date and official link.

## What is in it

| Part | Contents |
|---|---|
| Plan | 90 sessions of about 60 minutes in 5 phases: 76 lessons in 67 lesson sessions, 13 labs, 5 weekly reviews and 5 checkpoints. Paces are Light (6 a week, about 15 weeks), Standard (9 a week, about 10 weeks), Intensive (14 a week) and Custom |
| Lessons | Every lesson follows the same twelve-part anatomy, from "In simple words" to official references. Across all 76 lessons that adds up to 143 worked examples, 95 diagrams, 219 try-it tasks, 228 quick questions and 275 flashcards |
| Labs | 13 hands-on labs in `labs/`, each with a starter, a solution, `verify.sh`, `cleanup.sh` and a cost sheet. The shared `labs/tools/sweep.sh` makes 86 checks for billable resources left behind |
| Practice | 13 module quizzes (179 questions), 5 weekly reviews and 5 checkpoints (80 test questions plus a practical each). A spaced flashcard deck (Leitner boxes) and 9 interactive simulators |
| SAA-C03 | The 14 task statements, 2 original practice exams of 65 questions each (timed, 130 minutes), 40 domain drills and a trainer with keyword highlighting. An exam map links each task statement to its lessons, labs and questions |
| Interview | 175 questions with model answers, follow-ups and "why this answer works" notes, including all 36 must-include questions from the brief. Also 10 timed troubleshooting drills, 5 costed design exercises, 4 mock-interview formats with scoring rubrics and 10 STAR prompts |
| Projects | P1 Storefront, P2 Orders and P3 Platform. Each has milestones from the labs, measurable acceptance criteria, a rubric, a README template and resume bullets |
| Reference | 11 printable cheat sheets plus 5 module sheets and a glossary of 415 terms. Also 84 CLI commands, a 73-row AWS, Azure and Google Cloud service map, 9 KiranaLoop architecture decision records, the "Never leave running" and Free plan pages, and an ADR template |

The file is **4.1 MB** (4,148 KB). The brief aims for under 3 MB and allows up to 8 MB. Most of the space goes to the 495 downloadable lab files and 302 recorded example outputs, compressed inside the page.

## How to open it

- **Laptop (Windows, macOS, Linux):** download `aws-cloud-course.html` and double-click it. It works with no internet connection in Chrome, Edge, Firefox and Safari.
- **iPhone and iPad:** the Files app's preview does not run JavaScript, so the course will not work there. Open a hosted copy in Safari instead. For example, turn on GitHub Pages for this branch (repository Settings → Pages → branch `aws-cloud-course`, folder `/`) and open `https://<user>.github.io/Action-Plan/aws-cloud-course.html`.
- Nothing is downloaded at runtime: no fonts, scripts, images, analytics or trackers. A Content-Security-Policy blocks all network requests. Links to AWS documentation open in a new tab and need internet.

## Where your progress is stored, and how to back it up

- Progress is saved in your browser's local storage under the one key `aws-cloud-course:v1`, for the address you opened the file from. That covers sessions, lessons, quiz and exam attempts, the flashcard schedule, notes and STAR stories, lab and project ticks, and settings. Opening the file in another browser, or from another folder, starts fresh.
- **Back up regularly:** Settings → Backup → Export downloads a JSON file. Import restores it, on the same or another device, with Replace or Merge and one undo. Reset clears everything after you type `RESET`, and can be undone once.
- If the browser blocks storage (some private windows do), a banner says so, and the app keeps working for that visit only.

## What needs internet or an AWS account

- **The app:** nothing.
- **The labs:** an AWS account on the Free plan, which Module 1 shows how to create safely. You also need WSL 2 with AWS CLI v2 (2.32.0 or later for `aws login`), `jq`, Java 25, Maven and, from Module 4, the AWS CDK CLI. Every lab can be rehearsed first against **AWS Emulator**, which runs on your laptop with no account and no cost.
- **Hourly charges:** lab resources that bill by the hour are marked with a banner and a timer. Every lab ends with `cleanup.sh` and `labs/tools/sweep.sh`. Only one optional step, in the Module 13 lab, needs the Paid plan, because it creates an AWS organisation.

## Versions covered

| Tool | Version taught | Notes |
|---|---|---|
| AWS CLI v2 | 2.44.7 | `aws login` needs 2.32.0 or later |
| Java and Lambda runtime | Java 25 LTS (Amazon Corretto 25.0.5.1.2), `java25` | SnapStart supported |
| AWS SDK for Java 2.x | 2.61.6 (BOM) | |
| AWS CDK | `aws-cdk-lib` 2.279.0, CLI 2.1152.0 | Versioned separately; cdk-nag 3.1.0 (v3 plugin API) |
| Maven | 3.10.3 | |
| Node.js | 26 LTS | For the CDK CLI only |
| Python | 3.12 or newer; Lambda runtime `python3.15` | Helper scripts |
| AWS Emulator | 1.0.1367 for every recorded output; 1.0.1371 was the latest release at the fact date | |
| SAA-C03 | 65 questions (50 scored), 130 minutes, 720 of 1,000 to pass, domains 30/26/24/20% | Checked against the official exam guide |

## How it was built, and how to rebuild and test it

The HTML file is generated, so never edit it by hand.

- **Content:** data in `src/content/*.js`, one file per lesson, lab, module wrap, cheat sheet and reference collection.
- **App:** `src/app/`, `src/lib/`, `src/widgets/` and `src/styles/`.
- **Build:** `tools/build.mjs` validates the content, then puts every script into one bundle compressed with DEFLATE. The page decodes the bundle synchronously, and each source still runs as its own script, so one broken file cannot stop the others. `node tools/build.mjs --plain` writes uncompressed scripts instead.

```bash
npm install                            # Playwright and axe-core, for the browser tests
node tools/validate.mjs --final        # content contract: every lesson part, ids, tokens, counts, no placeholders
node tools/run-examples.mjs --check    # re-runs every runnable example and compares with the stored output
node tools/build.mjs --final           # writes aws-cloud-course.html (validates first)
node --test tests/unit/*.test.mjs tests/widgets/*.test.mjs   # 343 unit and simulator tests
node tests/browser/run.mjs --target all                      # 168 Playwright tests (fixture, content and real builds)
node tools/qa/contrast.mjs             # WCAG 2.2 contrast of every colour pair, both themes
node tools/qa/screens.mjs              # review screenshots into docs/screenshots/
tools/cdk-check.sh labs/*/base-cdk labs/m11-cdk/solution   # unit tests and cdk synth with cdk-nag
```

- **Examples:** every runnable example was executed during the build, and the page shows its real output with the date and tool versions. All 302 runs re-ran without failure on 27 December 2026. Commands that need a real AWS account, a browser or Docker are labelled **Illustrative (not run)** with the reason.
- **Build sandbox:** `bash tools/setup-sandbox.sh` installs the build tools (AWS Emulator, AWS CLI, Maven, the CDK CLI, shellcheck, boto3, Chromium) into `/root/.cache`. Then source `tools/sandbox-env.sh` in each shell. On your own machine, install the tools normally.
- **Results:** `QA-REPORT.md` lists what was tested, the results and what was not tested. `research/RESEARCH-NOTES.md` lists every source with its date and what it changed.

## Repository layout

```
aws-cloud-course.html   the course (generated)
README.md, QA-REPORT.md this file and the test report
src/content/            lessons, labs, quizzes, reviews, checkpoints, interview, SAA, reference, projects, facts (data)
src/content/generated/  real outputs captured by tools/run-examples.mjs, one file per lesson, lab or page
src/app/  src/lib/      the app shell, learning views, practice, interview, SAA and project screens, engines
src/widgets/            the simulators' logic (unit-tested); their UIs are src/app/6x-w-*.js
src/styles/             design tokens and styles (light and dark themes, print)
src/boot/               the DEFLATE decoder and the script loader
labs/                   one folder per lab (starter/, solution/, verify.sh, cleanup.sh, README.md, cost.md); labs/tools/
tools/                  build, validator, example runner, outline, research notes, sandbox setup, QA scripts
tests/                  unit, simulator and browser tests; fixtures; simulator harnesses
docs/                   the content contract, the app API, glossary terms, screenshots
research/               the build brief, research notes, job market research, per-task research tables
```

## Assumptions

- **Free plan identity.** On the Free plan, IAM Identity Center cannot give access to the account without AWS Organizations, and creating an organisation moves the account to the Paid plan and ends its Free Tier credits. The course therefore uses an IAM user (`purvam`, console access with MFA, no access keys) and `aws login` for the CLI. The roles `kl-developer` and `kl-readonly-auditor` stand in for permission sets, and Identity Center is taught as the organisation (Paid plan) path.
- **Credits.** An ordinary upgrade to the Paid plan keeps the remaining credits until they expire; creating or joining an organisation ends them. This was checked on the Free Tier terms and FAQ on 26 December 2026.
- **No AWS account in the build.** Lesson and lab outputs come from AWS Emulator or local runs (Python, Java, bash, Maven, the CDK CLI). Where the emulator differs from AWS, the page says so. Each lab says exactly what ran and what needs a real account. Nothing claims to have run in a real account.
- **GitHub OIDC.** The Module 11 pipeline assumes a new repository `purvammm/kiranaloop-platform`. Repositories created after 15 July 2026 use GitHub's immutable `sub` format, so the lab updates the Module 2 trust policy with the real owner and repository IDs.
- **Money.** Business amounts are in rupees (₹); AWS prices are in USD, as AWS publishes them. Hyderabad prices are assumed equal to Mumbai's where a lab needs them, and the page says so.

## Known limitations

- **Labs were rehearsed, not run on AWS.** They ran against AWS Emulator, which does not run Java Lambda functions, does not bill and runs no Docker builds. The parts that need a real account (`cdk deploy`, SnapStart, real traffic, GitHub Actions runs, cross-account steps) are labelled. The GitHub Actions workflows were checked with actionlint only.
- **Browsers tested.** Browser tests ran in Chromium only: WebKit could not start in the build sandbox, and Firefox and real iPhone Safari were not tested. Screen-reader testing was limited to axe-core and ARIA checks.
- **Speed.** Opening a lesson with many simulators for the first time takes about 120 ms, a little above the 100 ms target for interactions.
- **File size.** The file is 4.1 MB, above the 3 MB aim and well under the 8 MB limit.
