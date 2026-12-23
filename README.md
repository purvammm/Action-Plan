# Course prompt pack: DSA plus 15 high-paying skills

Sixteen prompts, one per course. Give a prompt to an AI coding agent and it builds a complete course as one standalone, offline HTML file, in the same spirit as the DSA and DBMS guides on the other branches of this repository: a daily plan, lessons, hands-on labs, quizzes, spaced flashcards, simulators, portfolio projects, interview practice, and progress saved in the browser.

- **[00 · DSA Mastery in Java](prompts/00-dsa-mastery-in-java.md)** is the flagship. It runs every day, side by side with whichever skill course you are taking, and it is the most detailed prompt in the pack.
- **01 to 15** are the skill courses. They were chosen from salary and demand research dated December 2026 ([research/skills-research.md](research/skills-research.md)), and they are numbered in the suggested learning order.

Everything in the prompts is dated **23 December 2026**. Each prompt ends its course section with a "Verify at build time" list (A12) of fast-moving facts that the agent must re-check before it writes any content.

## How to build a course

1. Pick a prompt. A good start is **00** (DSA) plus **01** (Spring Boot).
2. Start a new agent session that can create files and run commands, for example Kiro on this repository, and say:
   *"Build the course described in `prompts/00-dsa-mastery-in-java.md`. Follow every instruction in the file."*
   You can also copy the whole file (the "Copy raw file" button on GitHub) and paste it into another agent.
3. The agent researches, builds the app from source, tests it (content checks, real code runs, browser tests on phone and laptop sizes), and pushes it to its own new branch, for example `dsa-mastery-java-course`, with a README, a QA report and screenshots. This matches how the other guides in this repository are organised: one branch per guide.
4. Download the HTML file from that branch and double-click it. On an iPhone, the Files preview does not run JavaScript, so open a hosted copy in Safari instead (each course's README explains how).
5. Export a progress backup once a week (**Settings → Export progress**). Progress lives only in your browser.

Tips:

- Build one course per agent session. These are large builds; if the agent stops before it has finished, ask it to continue from where it stopped.
- Read the course's `QA-REPORT.md` before you rely on it. It lists what was tested and what was not.
- If someone else will use a prompt, edit the learner profile in section A3 first.

## The courses

Pay figures are summarised from the sources in each prompt's header. Some are self-reported (marked), and none is a promise of a salary.

| # | Course | Sessions of about 60 min | Weeks at the Standard pace | Why it pays |
|---|---|---|---|---|
| 00 | [DSA Mastery in Java](prompts/00-dsa-mastery-in-java.md) | 175 module sessions plus 2 Saturday sessions a week | about 29 | Coding rounds are the gate to product-company pay: the India software-engineer median on Levels.fyi is ₹30.7 LPA, against a ₹7.5 LPA all-employer average on Glassdoor |
| 01 | [Java Backend: Spring Boot and Microservices](prompts/01-java-spring-boot-microservices.md) | 100 | about 11 | Closest to your current Java stack; product-company back-end pay sits far above the IT-services market |
| 02 | [System Design: HLD and LLD](prompts/02-system-design-hld-lld.md) | 90 | about 10 | It gates the SDE-2 band: Amazon India SDE II pay averages ₹63.7 LPA against ₹27.8 LPA at SDE I (Levels.fyi) |
| 03 | [Cloud Computing on AWS](prompts/03-aws-cloud-architecture.md) | 90 | about 10 | Cloud has the widest skills gap TeamLease tracks (55–60%); Indian cloud architects average ₹20 LPA (Glassdoor) |
| 04 | [Docker and Kubernetes](prompts/04-docker-kubernetes.md) | 80 | about 9 | 82% of container users run Kubernetes in production (CNCF); infrastructure engineers top German software pay (Levels.fyi) |
| 05 | [Generative AI and LLM Engineering](prompts/05-generative-ai-llm-engineering.md) | 110 | about 12 | GenAI developers earn ₹11.2 LPA at 0–2 years and ₹34.5 LPA at 6–8 years (TeamLease); AI/ML hiring grew 29% in 2026 (Naukri) |
| 06 | [Machine Learning and Deep Learning](prompts/06-machine-learning-deep-learning.md) | 130 | about 14 | ML engineers start at ₹11.6 LPA in GCCs and reach ₹31–35 LPA by 6–8 years (TeamLease) |
| 07 | [MLOps and ML Platform Engineering](prompts/07-mlops-ml-platform-engineering.md) | 80 | about 9 | Deployment and monitoring skills carry some of the largest AI pay premiums in job-description data (Draup) |
| 08 | [Data Science and Statistics](prompts/08-data-science-statistics.md) | 100 | about 11 | The highest typical band in an AmbitionBox comparison of skill-linked roles, ₹15.2–16.8 LPA (self-reported) |
| 09 | [Distributed Systems and Apache Kafka](prompts/09-distributed-systems-kafka.md) | 70 | about 8 | Distributed-systems engineers are among the five best-paid software titles in Ireland and the Netherlands (Levels.fyi) |
| 10 | [Data Engineering](prompts/10-data-engineering.md) | 110 | about 12 | ₹9.1 LPA at 0–2 years to ₹29.6 LPA at 6–8 years (TeamLease); your SQL and PL/SQL are a head start |
| 11 | [Go for Cloud-Native Back Ends](prompts/11-go-cloud-native-backends.md) | 70 | about 8 | Higher self-reported pay than Java, and the language of Kubernetes, Docker and Terraform; a small Indian market, so a second language |
| 12 | [DevOps: CI/CD, Terraform and GitOps](prompts/12-devops-cicd-terraform-gitops.md) | 80 | about 9 | Pay grows with platform ownership: platform engineering managers reach ₹75.6 LPA at 15+ years (TeamLease) |
| 13 | [Site Reliability Engineering and Observability](prompts/13-sre-observability.md) | 70 | about 8 | One of India's highest typical bands, ₹14.5–16 LPA (self-reported), and the second-best-paid software title in the Netherlands |
| 14 | [Cybersecurity: AppSec, Cloud Security and DevSecOps](prompts/14-cybersecurity-appsec-cloud-devsecops.md) | 110 | about 12 | The fastest-growing job in WEF's 2027 survey (+44% by 2032); 20–22% premiums for mid-level engineers in India (TeamLease) |
| 15 | [Full-Stack TypeScript: React, Next.js and Node.js](prompts/15-fullstack-typescript-react-nextjs.md) | 110 | about 12 | WEF expects full-stack jobs to grow 32% while web-developer jobs shrink 22%, so the course is framed as end-to-end product engineering |

## How the 15 skills were chosen

The research ([research/skills-research.md](research/skills-research.md)) compared 23 candidate skills on four things: pay in India and abroad, demand, how exposed the work is to AI automation, and fit with your background (Java, SQL/PL-SQL, ML research) and your plan (a product-company role in 2027, then possibly Europe or a Big Tech transfer). It used Naukri JobSpeak, TeamLease Digital, Levels.fyi, AmbitionBox, Glassdoor, the Stack Overflow 2026 survey, the WEF Future of Jobs Report 2027, CNCF, ISC2 and Indeed Hiring Lab, and it marks self-reported and second-hand figures.

- **Kept:** the five skills you named (AI, ML, Spring Boot, Docker and Kubernetes, cloud), plus system design, MLOps, data engineering, Kafka and distributed systems, DevOps, SRE, cybersecurity and full-stack.
- **Added from the shortlist:** Data Science and Statistics (the highest typical band among the roles compared) and Go (strong pay and the cloud-native toolchain, but a small Indian market).
- **Folded into other courses instead of getting their own:** Azure (a service-mapping page in the AWS course), operating systems and networks for interviews (System Design), FastAPI (GenAI and MLOps), Snowflake and Databricks (Data Engineering).
- **Left out:** SAP ABAP (lower measured pay and a pull towards services work), Rust, mobile and Salesforce (weaker pay or fit for your goal).

## Suggested order

DSA runs every day throughout. Take one skill course at a time:

| Track | Courses | Why this order |
|---|---|---|
| A · Get hired as a product-company back-end engineer | 01 Spring Boot → 02 System Design → 03 AWS → 04 Docker and Kubernetes | Builds on your Java, produces the portfolio service the later courses deploy, and covers what SDE-1 and SDE-2 loops test. Start applying after 01 and 02 |
| B · Add the AI premium | 05 GenAI → 06 ML → 07 MLOps → 08 Data Science | GenAI builds on a back end you can already ship; MLOps needs both ML and Kubernetes |
| C · Senior back-end and data depth | 09 Kafka → 10 Data Engineering → 11 Go | The depth SDE-2 and European roles probe; Data Engineering reuses your SQL strength |
| D · Production ownership | 12 DevOps → 13 SRE → 14 Cybersecurity → 15 Full-stack | SRE sits on top of pipelines and infrastructure as code; security reuses both |

Swap rules from the research: if you decide to target AI-engineer roles in 2027, take 05 straight after 01. If back-end interviews stall, move 10 (Data Engineering) into Track A, because your SQL background makes it the quickest alternative entry into GCCs. Cybersecurity ranks high on evidence, so it can also come straight after Track A.

## A week alongside a full-time job

At the Standard paces:

| | Monday to Friday | Saturday | Sunday | About |
|---|---|---|---|---|
| DSA (00) | 1 session | The weekly mixed set, mock or OA simulation, then retry and repair (about 2 hours) | 1 session | 8 hours |
| Current skill course | 1 session | 2 sessions | 2 sessions | 9 hours |

That is about 17 hours a week. Every app has Light and Intensive paces and a custom pace, missed days never break the plan (it is a queue of sessions, not fixed dates), and the DSA app has an interview-date setting that turns the last weeks before an interview into mock and revision weeks.

## What every course app includes

Each prompt has two parts. **Part A** is specific to the course: the role the agent plays, the learner, job-ready outcomes, phases, a full syllabus (modules and lessons), tools and labs, interactive widgets, portfolio projects, interview preparation, the running scenario, facts to verify and acceptance checks. **Part B** is the same build standard in every prompt:

- One offline HTML file with no network requests, built from source with tests.
- Today, Session, Plan (calendar and agenda), Learn, Practice, Projects, Interview, Reference, Progress, Notes and Settings screens, with search.
- Every lesson in a fixed anatomy: in simple words, an analogy, how it works, a worked example with real output, a "try it" task, common mistakes, in production, go deeper, what to say in the interview, quick recall and references.
- Quizzes with explanations for every option, spaced flashcards, hands-on labs with verification and clean-up, simulators that make you predict before each step, and honest checking (nothing is marked passed unless real code ran).
- Progress saved under one `localStorage` key per course, with export, import, undo and a guarded reset.
- A clean white design with a dark theme, built for phone and laptop, keyboard accessible and printable.
- Real verification before delivery: a content validator, an example runner, Playwright browser tests, an accessibility scan, screenshots and a QA report.

## What is in this branch

```
README.md                     this file
prompts/                      the 16 course prompts (00 is the DSA flagship)
research/skills-research.md   how the 15 skills were chosen, with pay and demand evidence
research/dsa-research.md      interview formats, topic frequency and learning science behind the DSA prompt
research/sources/             the sources consulted for each skill prompt
```
