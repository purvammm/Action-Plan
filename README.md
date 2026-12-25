# Cloud Computing on AWS: Solutions Architecture

An offline course app in one HTML file (`aws-cloud-course.html`) that takes a Java and SQL developer from "new to AWS" to designing, building, securing and costing production systems on AWS, and to the AWS Certified Solutions Architect – Associate (SAA-C03) exam. It is written for Purvam Prajapati (TCS, Windows with WSL 2, 60-minute evening sessions) and uses one running scenario, **KiranaLoop**, a fictional B2B ordering platform for kirana stores in Pune, Hyderabad and Bengaluru, with ap-south-1 (Mumbai) as the home Region and ap-south-2 (Hyderabad) for disaster recovery.

Facts, prices and versions are dated **23 December 2026**. Prices are AWS on-demand prices for ap-south-1 in USD, taken from the AWS Price List API and pricing pages; every price in the text comes from one verified list (Settings → Versions & sources).

## Status of this build: Modules 1–3 of 13

The course is planned as 90 sessions in 13 modules. This build ships the first three modules **complete** (every lesson in the full lesson anatomy, the lab with its scripts, the module quiz, summary, cheat sheet, references, and the reviews and checkpoint that belong to them). Work continues module by module in order; the list of what remains is at the end of this file.

| Module | Sessions | Lessons | Lab | Also | Status |
| --- | --- | --- | --- | --- | --- |
| 1 · Cloud foundations and safe account setup | 6 | 1.1–1.5 | Day-zero baseline (`labs/m01-baseline`) | Free plan page, day-zero checklist, the shared sweep script | Complete |
| 2 · IAM, encryption keys and secrets | 10 | 2.1–2.7 | Permission model with ten predicted actions (`labs/m02-permissions`) | `iam` cheat sheet, weekly review (M1–M2), Phase 1 checkpoint | Complete |
| 3 · VPC networking | 8 | 3.1–3.7 | Build the KiranaLoop VPC (`labs/m03-vpc`) | `vpc` cheat sheet, weekly review (M2–M3) | Complete |
| 4–13 | 66 | 57 lessons | 10 labs | 3 reviews, 4 checkpoints | Not yet written |

What this means in the app: Today, the session plan and Progress count the 24 sessions that exist; the remaining modules are not shown as empty pages.

## How to open it

- **Laptop (Windows, macOS, Linux):** download `aws-cloud-course.html` and double-click it. It opens in your default browser and works with no internet connection. Chrome, Edge, Firefox and Safari all work.
- **iPhone and iPad:** the Files app's preview does not run JavaScript, so the course will not work there. Open a hosted copy in Safari instead (for example, publish the file with GitHub Pages or any static web host), or use a laptop.
- Nothing is downloaded at runtime: no fonts, scripts or images come from the network. Links to AWS documentation open in a new tab and need internet.

## Where your progress is stored, and how to back it up

- Progress (finished lessons and sessions, quiz attempts, flashcard schedule, notes, lab ticks, settings) is saved in your browser's local storage under the key `aws-cloud-course:v1`, for the address you opened the file from. Opening the same file in another browser, or from another folder, starts fresh.
- **Back up regularly:** Settings → Backup → Export downloads a JSON file. Import restores it (on the same or another device). Reset clears everything, with an undo.
- If the browser blocks storage (some private windows do), a banner says so and the app keeps working for that visit only.

## What needs internet or an AWS account

- The app itself: nothing.
- The labs: an AWS account on the Free plan (Module 1 shows how to create it safely), WSL 2 with AWS CLI v2 (2.32.0 or later for `aws login`) and `jq`. Every lab can be rehearsed first against **AWS Emulator**, which runs on your laptop with no account and no cost.
- Hourly-billed lab resources are marked with a banner and a timer, and every lab ends with `cleanup.sh` and `labs/tools/sweep.sh`.

## Versions covered

| Tool | Version used in the build | Notes |
| --- | --- | --- |
| AWS CLI v2 | 2.44.7 | `aws login` needs 2.32.0 or later |
| AWS Emulator | 1.0.1367 (latest release 1.0.1371) | Real outputs in lessons come from this |
| Java | 25 | Single-file programs and the catalogue service |
| AWS SDK for Java 2.x | BOM 2.61.6 | |
| AWS CDK | aws-cdk-lib 2.279.0, constructs 10.8.1, CLI 2.1152.0 | `labs/tools/cdk-java-template` |
| cdk-nag (Java) | 3.1.0 | v3 API (`Validations.of(app).addPlugins(...)`) |
| Python | 3.12 with boto3 | Small calculations and parsers |
| Node.js | 24 | Build and tests only |

## How it was built, and how to rebuild and test it

The HTML file is generated. Content is data in `src/content/*.js` (one file per lesson, lab and module wrap); the app is in `src/app/`, `src/lib/` and `src/styles/`; `tools/build.mjs` inlines everything, with each content file in its own script block so that one broken file cannot stop the app.

```bash
npm install                          # Playwright and axe-core, for the browser tests
node tools/validate.mjs              # content contract: every lesson part, ids, tokens, sessions, no placeholders
node tools/run-examples.mjs --check  # re-runs every runnable example and compares with the stored output
node tools/build.mjs                 # writes aws-cloud-course.html (validates first)
node --test tests/unit/*.test.mjs    # unit tests (plan engine, spaced repetition, matching, tokens, renderers)
node tests/browser/run.mjs           # Playwright browser tests (Chromium)
```

- Every runnable example was executed during the build and the page shows its real output, with the date and tool versions. Commands that need a real AWS account, a browser or Docker are labelled **Illustrative (not run)** with the reason.
- `tools/run-examples.mjs` starts a fresh AWS Emulator per lesson. Point it at a local install with `EMULATOR_BIN`.

## Repository layout

```
aws-cloud-course.html   the course (generated)
src/content/            lessons, labs, quizzes, reviews, checkpoints, facts and prices (data)
src/app/  src/lib/      the app shell, learning views, engines (quiz, flashcards, plan)
src/styles/             design tokens and styles (light and dark themes)
labs/                   one folder per lab: starter/, solution/, verify.sh, cleanup.sh, README.md, cost.md
labs/tools/             sweep.sh (finds forgotten billable resources), emulator-env.sh, the CDK Java template
tools/                  build, validator, example runner, lab-doc generator, QA scripts
tests/                  unit and browser tests
docs/                   the content contract, app API and glossary terms
research/               the build brief, research notes and module research
```

## Assumptions

- **Free plan identity.** On the Free plan, IAM Identity Center cannot give access to the account without AWS Organizations, and creating an organisation moves the account to the Paid plan. The course therefore uses an IAM user (`purvam`, console access with MFA, no access keys) and `aws login` for the CLI, with roles `kl-developer` and `kl-readonly-auditor` standing in for the permission sets `KlDeveloper` and `KlReadOnlyAuditor`. Identity Center is taught as the organisation (Paid plan) path.
- **A second account.** The Free Tier terms allow credits for one account only, so the optional cross-account step in the Module 2 lab uses a Paid plan account (a fraction of a cent of S3 requests) or, without one, the IAM evaluator presets.
- **Credit expiry.** The Free Tier terms say credits expire 12 months after the account opens; two FAQ answers say 6 months. The course records 12 months and notes the conflict.
- **No AWS account in the build.** Lesson outputs come from AWS Emulator or local runs (Python, Java, bash). AWS Emulator does not enforce IAM, so AccessDenied outcomes are shown with the IAM policy simulator where possible and otherwise explained, never faked.
- Business amounts are in rupees (₹); AWS prices are in USD, as AWS publishes them.

## Known limitations

- **Modules 4–13 are not written yet** (see below), so the plan, Progress and search cover Modules 1–3 only.
- **Interactive simulators are not in this build.** Lessons that embed the IAM policy evaluator, the CIDR planner, the VPC packet tracer or the cost estimator show "This simulator is not available in this build" in their place; the surrounding text, the model answers and the worked examples stand on their own.
- **Practice, Interview, Projects and Reference are partial.** Flashcard review, the deck, module and weekly quizzes, cheat sheets, the Free plan page and the glossary page work; the SAA trainer and practice exams, the interview bank and mock interviews, the portfolio project pages, the CLI command reference and the AWS/Azure/Google Cloud service map have no content yet and show an empty state.
- AWS Emulator answers for one Region and one account, has no real instances and does not evaluate IAM; lab steps that need those were not run during the build and say so.
- Browser tests run on Chromium only: WebKit could not start in the build sandbox, and Docker was not available.

## What remains

In module order, each with the full lesson anatomy, lab (with `starter/`, `solution/`, `verify.sh`, `cleanup.sh`), module quiz, summary, cheat sheet and references:

1. **Module 4 · Edge, DNS, load balancing and protection** (5 sessions): lessons 4.1–4.5 (4.4 and 4.5 are 30 minutes), the CloudFront, ALB and WAF storefront lab, inline cheat sheet.
2. **Module 5 · EC2, Auto Scaling and purchase options** (7 sessions): lessons 5.1–5.5 (5.2 and 5.3 are 30 minutes), the Auto Scaling group and instance refresh lab, `ec2` cheat sheet, weekly review of M3–M5, Phase 2 checkpoint (20 questions and the two-fault practical).
3. **Module 6 · S3 and storage choices** (7 sessions): lessons 6.1–6.6, the product-image pipeline lab, `s3` cheat sheet.
4. **Module 7 · Databases: RDS, Aurora, DynamoDB and caching** (10 sessions): lessons 7.1–7.9 (7.3 and 7.4 are 30 minutes), the single-table DynamoDB lab, `db-select` and `dynamodb` cheat sheets, Phase 3 checkpoint.
5. **Module 8 · Serverless compute and APIs** (7 sessions): lessons 8.1–8.7 (8.5 and 8.6 are 30 minutes), the "place order" API and saga lab, `lambda-apigw` cheat sheet.
6. **Module 9 · Integration and event-driven architecture** (6 sessions): lessons 9.1–9.5 (9.3 and 9.4 are 30 minutes), the EventBridge fan-out lab, `messaging` cheat sheet, weekly review of M6–M9.
7. **Module 10 · Containers on AWS** (4 sessions): lessons 10.1–10.4 (10.3 and 10.4 are 30 minutes), the ECS Fargate lab, inline cheat sheet.
8. **Module 11 · Infrastructure as code with CloudFormation and CDK** (7 sessions): lessons 11.1–11.5, the CDK rebuild lab, inline cheat sheet, Phase 4 checkpoint.
9. **Module 12 · Observability and operations** (5 sessions): lessons 12.1–12.4 (12.3 and 12.4 are 30 minutes), the instrumentation lab, inline cheat sheet, weekly review of M10–M12.
10. **Module 13 · Architecture: resilience, governance, cost and migration** (8 sessions): lessons 13.1–13.7 (13.6 and 13.7 are 30 minutes), the DR drill lab, `dr` and `cost-traps` cheat sheets, the final checkpoint (65-question practice exam and the KiranaLoop design review mock interview).
11. **Simulators (9 widgets):** IAM policy evaluator, CIDR planner, VPC packet tracer, cost estimator, and the remaining five in `src/lib/widget-catalog.js`, with their presets and tests.
12. **Practice:** SAA trainer (130 exam-style questions in two full 65-question practice exams plus 40 drill questions) with exam mode; scenario drills; simulators gallery.
13. **Interview:** a bank of 175 questions with model answers, follow-ups and rubrics; timed mock interviews including the KiranaLoop design review; drills and design exercises.
14. **Projects:** P1–P3 with milestones, acceptance checklists, rubric, README and resume-bullet templates.
15. **Reference:** glossary (at least 120 terms), AWS/Azure/Google Cloud service map (at least 60 rows), CLI command reference, the `cli` cheat sheet, SAA exam map, ADRs.
16. **Research and QA:** `research/RESEARCH-NOTES.md`, research notes for Modules 1–2, regenerated screenshots, the full browser and accessibility test run on the final build, and `QA-REPORT.md`.
