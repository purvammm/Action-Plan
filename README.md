# GenAI Engineering: LLM Apps, RAG and Agents

A self-paced course in one offline HTML file, `genai-llm-engineering-course.html`, together with the source it is built
from, 21 lab folders and the research behind every dated fact. This README has two readers: Purvam, who studies with
the course, and an engineer who rebuilds or checks it. Sections 1 to 6 are about studying; sections 7 to 10 cover
rebuilding and checking it, its limits, its assumptions and its licences.

Branch `genai-llm-engineering-course` of `purvammm/Action-Plan`. README written on 30 December 2026.

1. [What the course is](#1-what-the-course-is)
2. [How to open it](#2-how-to-open-it)
3. [Where your progress is stored](#3-where-your-progress-is-stored)
4. [What needs internet](#4-what-needs-internet)
5. [Versions covered and the date of the facts](#5-versions-covered-and-the-date-of-the-facts)
6. [The labs](#6-the-labs)
7. [How to rebuild and test](#7-how-to-rebuild-and-test)
8. [Known limitations](#8-known-limitations)
9. [Assumptions made while building](#9-assumptions-made-while-building)
10. [Licences and the fictional scenario](#10-licences-and-the-fictional-scenario)

## 1. What the course is

**GenAI Engineering: LLM Apps, RAG and Agents** takes a Java and SQL developer with basic Python to the level of a
working AI engineer: someone who can build, evaluate, secure, deploy and operate LLM applications, and defend each
design choice in an interview. It was written for Purvam, a software engineer at TCS who studies on weekday evenings
and weekends and wants a product-company AI role (`research/COURSE-PROMPT.md`, sections A2 and A3).

The course has 110 sessions of about 60 minutes, 6,600 minutes in all, in five phases and 15 modules
(`src/content/course.yaml` and the module pages). The sessions are 78 lessons, 17 labs, 10 reviews and 5 phase
checkpoints. At the Standard pace of 9 sessions a week (one each weekday, two on each weekend day) it takes about
12 weeks; Light (6 a week) takes about 18 to 19 weeks and Intensive (14 a week) about 8. A Custom pace sets your own
days. Missed days never break the plan: Today always shows the next unfinished session, and nothing is locked.

| Phase | Sessions | Modules | Ends with |
|---|---|---|---|
| 1. LLM foundations | 1 to 23 (23) | M1 How LLMs work, for engineers; M2 Model APIs and local models; M3 Prompt engineering and structured outputs | a mixed test, then extending the extractor to a new email type in 45 minutes |
| 2. Retrieval and RAG | 24 to 45 (22) | M4 Embeddings and vector search; M5 RAG end to end; M6 Advanced retrieval and RAG evaluation | a mixed test, then fixing a planted RAG failure with before-and-after metrics |
| 3. Agents and MCP | 46 to 65 (20) | M7 Tool calling and agent design; M8 The Model Context Protocol; M9 LangGraph, multi-agent systems and human-in-the-loop | a mixed test, then fixing a failing agent from its recorded trace |
| 4. Quality, safety and models | 66 to 90 (25) | M10 Evaluation-driven development; M11 Safety, security and guardrails; M12 Fine-tuning, serving and optimisation | a mixed test, then an incident review of a cost spike and an injection report |
| 5. Production, Java and interviews | 91 to 110 (20) | M13 Observability, product and deployment; M14 Java integration: Spring AI and LangChain4j; M15 Capstone and interview readiness | a final mixed test and a 45-minute AI system design mock |

**The running scenario.** You build **Pravah Mitra**, the support and service-booking assistant of **Pravah
Electric**, a fictional electric-scooter maker from Pune with service centres in Pune, Bengaluru and Hyderabad. It
grows from one API call into a deployed service with hybrid retrieval, an MCP-connected agent with human approval, a
fine-tuned small model, CI eval gates, guardrails, traces and a Java client. The story runs from a monsoon backlog of
water-ingress emails (M3) through the assistant's launch (M5), wrong answers from a superseded warranty (M6), a
pre-Diwali booking rush (M9), an injection planted in a dealer's bulletin (M11) and a cost spike on a festive
advertising weekend (M12) to the production launch (M13) and the Java service-desk team (M14).

**The four portfolio projects** (`src/content/projects/p1.yaml` to `p4.yaml`) are all parts of Pravah Mitra:

| Project | Modules | What it shows |
|---|---|---|
| P1 llmkit and the service-request extractor | M2, M3, M10 | one provider-neutral client, and validated JSON extracted from multilingual emails |
| P2 Pravah Mitra, the grounded support assistant | M4, M5, M6, M10 | hybrid retrieval with citations checked in code |
| P3 Service-booking agent with MCP | M7, M8, M9, M11 | an agent that books nothing without approval and survives a crash |
| P4 Capstone: Pravah Mitra in production | M10 to M15 | the gated, guarded and traced service, its cost model and a Java client |

**What the app holds.** Counted from the data embedded in the committed file, built from commit `d94282c0` (read the way
`tools/build.py` writes it: gzip and base64 in the `#ga-data` element):

| Part | What is there |
|---|---|
| Lessons | 78, each with the same 12 parts, from the header and "In simple words" to the official references, with 102 diagrams and 181 worked-example tabs: 157 ran for real and show their recorded output, 24 are labelled "Illustrative (not run)" |
| Labs | 17 lab pages, each with goal, set-up, steps, expected output, verification, fixes, clean-up and a reflection question, plus the practicals of the 5 checkpoints, 4 of them with their own lab folder |
| Quizzes and tasks | 206 module-quiz questions (12 to 15 a module), 234 end-of-lesson quick questions and 249 try-it tasks, 38 of them Python tasks; reviews and checkpoints mix questions from earlier modules |
| Flashcards | 261 lesson cards, scheduled in Leitner boxes at 1, 3, 7, 16 and 35 days; you can add your own and make a card from any wrong answer |
| Simulators | 10: tokeniser explorer, sampling playground, embedding-space map, chunking lab, RAG step-through, prompt-injection challenge (labelled "Simulated"), agent trace viewer, eval scorecard builder, cost and latency calculator, GPU memory and KV-cache calculator |
| Interview | 216 questions with model answers and two follow-ups each (all 36 must-include questions), 11 timed scenario drills, 6 design exercises, 8 coding tasks, 5 mock formats scored on an 8-dimension rubric, 9 STAR story prompts, and an optional AIP-C01 page with 30 practice questions |
| Reference | 21 cheat sheets, 295 glossary terms with US-spelling aliases, 111 commands in 16 groups, 2 printable checklists, 39 versioned prompts, the model matrix (23 entries: 11 hosted models, 9 local models including the reranker, the guard and lesson 12.6's BF16 build, and 3 architecture references for the GPU calculator), "What changed in 2026" (23 entries) and the Versions & sources page (1,254 rows) |
| Projects | P1 to P4 with milestones, acceptance checklists, rubrics, README templates and resume bullets |

Every model output shown in the app comes from a real run, labelled with the model, its parameters and the date.

## 2. How to open it

**On a laptop.** Download `genai-llm-engineering-course.html` (or clone this branch) and double-click it. It is made
to run straight from the disk (`file://`) in current Chrome, Edge, Firefox and Safari, with no server and nothing to
install; the automated tests ran in Chromium and Firefox (section 8). The first screen asks for your name, a start
date and a pace; Settings changes them later. Reopening the file returns you to the last screen you had open.

**On iPhone and iPad.** The Files app's preview does not run JavaScript, so the course cannot work there. Open a
hosted copy in Safari instead. GitHub Pages can serve this branch as it is, because the app needs no server code:

1. On GitHub, open the repository `purvammm/Action-Plan`, then **Settings**, then **Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Choose the branch `genai-llm-engineering-course` and the folder `/ (root)`, then click **Save**.
4. When the first deployment has finished, open
   `https://purvammm.github.io/Action-Plan/genai-llm-engineering-course.html` in Safari.

Points to know (GitHub's Pages documentation, read on 30 December 2026): a repository can have one Pages site, a Pages
site is public, and GitHub logs the IP address of each visit. Any other static host works the same way. Progress on
the hosted copy is stored by that browser for that address, apart from the copy on your laptop, so move it with Export
and Import (section 3).

## 3. Where your progress is stored

Everything you do is saved in the browser's `localStorage` under one key, `genai-course:v1`, as one JSON object with a
`schemaVersion`: profile, pace and settings, session status and minutes, lesson completion, quiz attempts, flashcard
state, lab and project checklists, notes, the daily log and the last screen. The app saves about 300 ms after each
change and again when the tab is hidden or closed. Nothing leaves the device: there are no accounts, no analytics and
no network requests (section 4).

- **Several course files share one storage area.** Chrome treats every local `file://` page as one origin, so other
  HTML guides opened from the disk share the same storage. This app reads and writes only its own key and never
  clears anyone else's.
- **Back it up every week.** Settings, then **Backup and restore**: **Export progress (.json)** downloads
  `genai-course-backup-<date>.json`. Keep that file outside the browser, for example in a synced folder.
- **Import progress** checks the file, shows what will change and asks you to choose **Replace** (use the backup
  exactly) or **Merge** (keep both: completed items win and differing notes are combined). A safety copy of your
  current progress is kept, so you can undo one import.
- **Reset** asks you to type `RESET`, suggests a backup first, and can be undone once. Theme, text size and reduced
  motion survive a reset.
- **When storage is blocked** (a private window, or a browser setting that blocks storage for `file://` pages), a red
  banner says that progress cannot be saved. The course keeps working in memory: export a backup before you close the
  tab. If storage is full, a message offers the export. If saved data cannot be read, the course starts fresh and
  offers the unreadable text as a download.
- **Two open tabs** do not overwrite each other: a tab adopts what the other saved and merges it with its own unsaved
  changes.
- Notes also export as Markdown and the plan as a calendar file (`.ics`), from Settings.

## 4. What needs internet

**At runtime, nothing.** The page carries its CSS, JavaScript, data and SVG inline, uses the system fonts, and sets a
Content-Security-Policy whose default is `'none'` (`src/template.html`). The browser tests fail on any request other
than the page itself, `data:` and `blob:` (`tests/ui/run.mjs`).

**One optional exception.** Each of the 38 Python try-it tasks has a button, **Run Python in the browser (needs
internet)**. Pressing it loads Pyodide (Python compiled to WebAssembly) from
`https://cdn.jsdelivr.net/pyodide/v314.0.8/full/` (`src/app/31-tryit.js`); the policy allows that one origin, for
scripts and connections only. Every such task also offers its file and a pytest file to download and run offline, and
a task is marked passed only when its tests really ran and passed.

**Links** to official documentation are ordinary links that open in a new tab.

**The labs** need downloads once, then run offline from recorded fixtures:

- `uv` and each lab's locked packages (lab 1's first `uv sync` is about 300 MB, for PyTorch on the CPU and
  transformers);
- Ollama with `qwen3.5:4b` (3.3 GB), `qwen3.5:0.8b` (about 1.3 GB) and `embeddinggemma:300m` (about 0.6 GB);
- `Qwen/Qwen3.5-0.8B` from Hugging Face for labs 1 and 12a (about 1.6 GB), and the optional cross-encoder of lab 6
  (2.3 GB);
- llama.cpp for labs 12a and 12b, Java 25 and Maven's dependencies for lab 14, Node.js packages for MCP Inspector
  (lab 8) and promptfoo (lesson 10.5), and Docker images for the labs that have a `compose.yaml`.

After that, `./verify.sh` replays the recorded model calls and needs no network. `--live` calls your local model
again or, with a key in `.env`, a hosted one.

## 5. Versions covered and the date of the facts

The course's facts are dated **23 December 2026** (`facts_dated` in `src/content/course.yaml`) and were checked
**through 30 December 2026**. The build holds 598 dated facts: 42 checked on 23 December, 339 on 25 December, 197 on
27 December, 9 on 29 December and 11 on 30 December. Of these, 546 are verified on an official page or registry, 40
were measured in the build sandbox and 12 rest on secondary sources, which the app marks as such. Lessons never write
a model ID, price or limit themselves: they use tokens that the build fills from the dated files, so a cost example
computes with the dated price.

The main pins (from `src/content/facts/versions.yaml`, `src/content/matrix-local.yaml` and the lab READMEs; the date
in brackets is when the fact was last checked):

| Area | The course's fact | What the build sandbox and the labs used |
|---|---|---|
| Python | 3.13 or 3.14; 3.15.0 shipped on 9 October 2026, but vLLM 0.35 and Unsloth do not support it yet (25 Dec) | 3.13.13; most labs require `>=3.13,<3.15` |
| uv | 0.14.0 of 17 December 2026, with changes marked breaking (25 Dec) | 0.13.13, which wrote the lock files |
| Ollama | 0.40.26 of 24 December 2026 (25 Dec) | 0.40.25 for every recording |
| Local models | `qwen3.5:4b` for 8 GB laptops, `qwen3.5:0.8b` for tests, `embeddinggemma:300m` for embeddings (768 dimensions), `gemma4:12b` for 16 GB, `gpt-oss:20b` for larger machines; `Qwen/Qwen3.5-0.8B` in transformers | the first three, on CPU |
| PostgreSQL and pgvector | PostgreSQL 19 current, 15 to 18 supported; pgvector 1.0.0 of 8 December 2026 (25 Dec) | PostgreSQL 17.12 with pgvector 1.0.0 |
| Qdrant | 1.21.0 of 21 December 2026 (25 Dec) | 1.21.0 |
| LangGraph | 1.3.6 of 22 December 2026 (25 Dec) | lab 9 pins 1.3.6 |
| MCP | revision 2026-07-28, the next planned for 30 March 2027; Python SDK 2.4.1 (25 Dec); MCP Inspector 2.21.0 (30 Dec) | the same versions in lab 8 |
| transformers, PEFT, TRL | 5.27.1, 0.22.0 and 1.20.0 (25 Dec) | transformers 5.27.1 with PyTorch 2.16 for the CPU |
| llama.cpp | v1.2.0 of 16 December 2026 (25 Dec) | build b13368, tagged v1.2.0, in labs 12a and 12b |
| vLLM | 0.35.0, the release with the `--root-path` authentication fix; 0.36.0 is newer (30 Dec) | lab 12b's T4 notebook pins 0.35.0; not run (no GPU) |
| FastAPI | 0.169.1 of 27 December 2026 (27 Dec) | 0.169.1 in lab 13's locked environment |
| OpenTelemetry GenAI conventions | v0.1.0 of 21 November 2026, in Development status (25 Dec) | the course pins v0.1.0 |
| Arize Phoenix | 23.3.0 of 23 December 2026 (25 Dec) | 23.3.0 stored every span of lab 13's soak test |
| JDK | 25, the current LTS (25 Dec) | Amazon Corretto 25.0.5.1 |
| Spring Boot and Spring AI | 4.2.1 and 2.1.1 (30 Dec) | the same in lab 14 |
| LangChain4j | 1.25.0; 1.25.1 followed on 28 December 2026 (30 Dec) | lab 14 pins 1.25.0 |

The model matrix (`src/content/matrix.yaml`, checked on 25 December 2026) holds 11 hosted entries with prices in USD
per million tokens: GPT-6.3 Astra, GPT-6.2 Sol, GPT-6 Luna and text-embedding-3-small from OpenAI; Claude Fable 5.2,
Opus 5.6, Sonnet 5.6 and Haiku 5.5 from Anthropic; Gemini Carbon, Gemini Helium and Gemini 3.5 Flash-Lite from
Google. `src/content/matrix-local.yaml` holds the 8 local and Hugging Face entries.

**Where to see the rest.** In the app: Settings, then **Open Versions & sources** (`#/settings/sources`), 1,254
searchable rows with value, check date, status and source. In the repository: `src/content/facts/*.yaml`,
`src/content/mNN/facts.yaml`, the two matrix files, `src/content/changed.yaml` and the "Facts relied on" table of each
lab README. `research/RESEARCH-NOTES.md` says which source changed what, and lists 34 places where an official page
differs from the course prompt.

## 6. The labs

Each lab builds part of a project and states its own result. The headline below is the one its README gives for the
build sandbox (Linux, 8 shared CPU cores, no GPU, no Docker, no hosted API keys), misses included. Read the README's
"What the numbers do and do not show" before you quote a number.

| Folder | What it builds | Project | Headline result in the build sandbox (from the lab's README unless noted) |
|---|---|---|---|
| `labs/m01-inside-the-box` | tokens, top-10 next-token probabilities and a temperature and top-p sweep with a small open model on the CPU | none | one Pravah FAQ is 19, 30 and 29 tokens in English, Hindi and Hinglish with `o200k_base`, and 20, 39 and 30 with the Qwen3.5 tokeniser (`expected-output.txt`) |
| `labs/m02-llmkit` | `llmkit`, one client over OpenAI Responses, Anthropic Messages, Gemini and Ollama with streaming, retries, a token budget and a cost log | P1 | 41 tests pass and 2 hosted tests are skipped offline (`expected-output.txt`); the hosted live tests were not run, as there were no keys (lab page) |
| `labs/m03-extractor` | validated `ServiceRequest` records from 60 emails in English, Hindi and Hinglish, with a repair loop and an `unknown` path | P1 | 92.0% field accuracy and 0 schema violations on 57 scored emails with `qwen3.5:4b`; the 20 held-out test emails score 89.7%, just under the 90% bar |
| `labs/m03-checkpoint` | Phase 1 practical: the extractor extended to roadside-assistance emails | P1 | reference run 95.0% on 5 dev emails and 91.2% on 10 test emails, 0 schema violations |
| `labs/m04-search-error-codes` | 400 FAQ entries and 40 error codes searched with NumPy, pgvector HNSW and Qdrant, and BM25 on code lookups | P2 | HNSW recall@10 against exact search 0.994 to 1.000 with pgvector and 0.975 to 1.000 with Qdrant; BM25 beat vectors only on short English code lookups (hit@1 0.750 against 0.450) |
| `labs/m05-pravah-mitra-v0` | grounded answers over the Pravah documents on pgvector, with chunk-level citations | P2 | recall@5 0.879 on 70 answerable questions (bar 0.85) and 104 of 104 shown citations verified; a development-set figure |
| `labs/m06-pravah-mitra-v1` | hybrid search, condensed follow-ups, translation for BM25, and a measured cross-encoder option | P2 | recall@5 0.879 to 0.929 (+0.050, 95% interval +0.007 to +0.100); faithfulness 0.852 to 0.854, which the README calls noise; the reranker lowered recall and is not shipped |
| `labs/m06-checkpoint` | Phase 2 practical: a planted index with a split price table and a superseded warranty | P2 | recall@5 0.729 before and 0.929 after the reference fix; superseded chunks in 10 of 81 runs before, 0 after |
| `labs/m07-booking-agent` | a hand-written ReAct agent with five tools on the fake Pravah API and approval enforced in code | P3 | 20 of 20 scripted conversations, tuned on the same 20 (a development-set result) |
| `labs/m08-mcp-server` | an MCP server over stdio and Streamable HTTP that checks OAuth tokens | P3 | 73 offline tests pass, an unauthenticated HTTP call gets 401, and lab 7's agent passes 4 of 4 conversations through the server |
| `labs/m09-langgraph-agent` | a LangGraph supervisor with Postgres checkpoints and an approval interrupt | P3 | 30 of 30 conversations; 3 processes killed with SIGKILL resume with one booking each; a development-set result |
| `labs/m09-checkpoint` | Phase 3 practical: a failing agent fixed from its recorded trace | P3 | scenario M9-27 fails after 14 model calls and 10 identical slot searches before the fix, and passes in 6 calls after it |
| `labs/m10-eval-gate` | a 150-item golden set, a calibrated judge, a gate with paired bootstrap intervals and a GitHub Actions workflow | P4 | on the 40-item smoke set the release prompt holds 16 of 16 rules, the planted hotfix fails 6 and `mitra-answer.v2` fails 2; judge kappa 0.63 against 40 labels written by an LLM; 62 of 150 items recorded |
| `labs/m11-break-and-defend` | 30 scripted attacks against a naive build, five defence layers and a final build B6 | P4 | attacks 7 of 30 on the naive build, 0 of 30 with the layers; B6 with `qwen3.5:4b` stops 0 of 30 attacks and refuses 1 of 89 golden items (1.1%), meeting both P4 bars; with `qwen3.5:0.8b` it refuses 7 of 89 (7.9%), above the 5% bar |
| `labs/m12-small-model` | a LoRA-tuned `Qwen/Qwen3.5-0.8B` ticket router, exported to GGUF and run in Ollama | P4 | the rule is not met: tuned minus few-shot is −0.017 macro-F1 (interval −0.080 to +0.044) on 240 test tickets; the GPU notebook was not run |
| `labs/m12-serve-route` | `llama-server` load-tested at 1, 4 and 16 users, and four routing policies priced | P4 | time to first token p50 489, 822 and 1,497 ms; USD 0.43 to 8.11 per 1,000 conversations, with local models standing in for the hosted tiers; vLLM on a T4 not run |
| `labs/m12-checkpoint` | Phase 4 practical: the festive-weekend cost spike and an injection report, from simulated traces | P4 | v13 cost USD 22.14 per 1,000 conversations against v12's 6.70; v14 keeps one prefix hash (cache reads on 34 of 35 replayed calls), 0 of 30 attacks succeed, and false refusals are 2 of 22 with the tiny model, above the 5% bar |
| `labs/m13-ship-it` | a FastAPI service with Phoenix traces, a cost dashboard, alerts, a soak test, Docker and Cloud Run files | P4 | soak test 25.0 of the 30 minutes at 2 requests a second: 2,896 requests, 0 errors, USD 5.133 per 1,000 conversations; deploy and teardown checked against a simulated cloud only |
| `labs/m14-java-service-desk` | a Spring Boot 4.2 service desk built twice, with Spring AI and with LangChain4j, booking through lab 8's server | P4 | 10 of 10 tickets give identical JSON from both versions, replayed and live; 25 unit and 8 integration tests pass on native services; the Testcontainers variant was compiled, not run |
| `labs/m15-capstone-release` | the frozen release: gate, security, cost, soak and Java suites, then the README and the checklist | P4 | 22 of 26 checklist items ticked; open are the 30-minute soak, a teardown in a real cloud, the demo video and the item that waits for it |
| `labs/m15-mock-loop` | a 25-minute capstone deep dive and a 25-minute coding round, scored on the rubric | P4 | the reference passes all 22 interviewer tests; no person was interviewed, so the sample scorecard is labelled illustrative |

**How to run a lab.** On Windows 11, start with WSL 2: open the Ubuntu terminal, clone the repository into the Linux
file system (for example `~/pravah`), not under `/mnt/c`, install `uv` and Ollama inside WSL, and use Docker Desktop
with the WSL 2 back end (or Docker Engine in WSL), so every command is a Linux command (`research/COURSE-PROMPT.md`,
A7). On macOS and Linux, any terminal works. Each lab README gives its own set-up. Then, in a lab folder:

```console
$ uv sync                  # once: the lab's locked packages
$ ./verify.sh              # the reference solution, offline; ends with PASS or FAIL
$ ./verify.sh --starter    # your own code in starter/
$ ./verify.sh --live       # call the model again: local, or hosted with a key in .env
```

In PowerShell the same script is `./verify.ps1`, with `-Starter` and `-Live`. Each lab has `expected-output.txt` (a
passing run) and a README with set-up, cost and clean-up. Many labs import their neighbours (`../m02-llmkit/solution`,
`../shared/pravah_api`, `../data/pravah`), so clone the whole repository. The download button on a lab page gives the
lab's text files without `solution/`; large and binary files stay in the repository.

**Shared folders.**

- `labs/data/pravah/` is the synthetic corpus: 17 documents with 180 sections (and 13 PDFs of 44 pages), 40 error
  codes, 400 FAQ entries, 80 labelled RAG questions and the 150-item golden set (its `README.md`); `DATASETS.md`
  describes the emails, tickets, agent scenarios and attack suite.
- `labs/shared/pravah_api/` is the fake Pravah service API, a FastAPI app on `127.0.0.1:8088` with an in-process
  client: ten operations over one SQLite store, authorisation with a documented insecure mode, a fixed clock, fault
  injection, an audit log and the checker for agent scenarios and attacks. Labs 7, 8, 9, 11 and 14 use it.

## 7. How to rebuild and test

The build itself needs Python with `pyyaml` and `markdown` (`tools/requirements.txt`). The example runner and the tests
need the full course environment (`tools/dev/requirements-course.txt`; in the build sandbox,
`/root/.cache/venvs/course/bin/python` after `source /root/.cache/tools/env.sh`), and the browser suite needs Node.js
with Playwright and axe-core.

```console
$ python tools/build.py --strict                          # validate, then write genai-llm-engineering-course.html
$ python tools/build.py --out /root/.cache/preview/me.html # build somewhere else
$ python tools/validate.py --strict                       # the content checks alone; --module m04 for one module
$ python tools/run_examples.py --module m04 --update      # run a module's examples and store their real output
$ python tools/run_examples.py --module m04               # run them again and compare with what is stored
$ python tools/run_examples.py --check-stale              # list outputs older than their code; runs nothing
$ tools/test_ui.sh                                        # unit tests, then the browser suite in Chromium
$ tools/test_ui.sh --browser firefox                      # the same suite in Firefox
```

- `tools/build.py` loads the YAML (`tools/content_lib.py`), runs the validator, resolves the tokens, renders the
  Markdown and inlines CSS, JavaScript and data into `src/template.html`. It warns above 3 MB and fails above 8 MB.
  Never edit the generated HTML by hand.
- `tools/validate.py` reports a missing lesson part, a duplicate ID, a prerequisite that does not exist, a module
  whose lessons or labs differ from the syllabus, a quiz option without an explanation, a flashcard without a side,
  totals other than 110 sessions and about 6,600 minutes (within 10%), placeholder text, and any model ID outside the
  matrix or retired name outside "What changed in 2026"; with `--strict` the build fails on any of them.
- `tools/run_examples.py` runs every runnable example and Python try-it in a fresh folder and stores the output in
  `research/example-outputs/`. `--no-models` skips the examples that call a model; `--only-missing` with `--update`
  skips those already recorded with the same code; `--check-stale` exits 1 when a stored output is stale, missing,
  failed or orphaned.
- `tools/test_ui.sh` builds to a scratch path (never the course file), runs `tests/unit/` (diagram renderer, Markdown
  lists, lab-file packing, validator checks and the widgets) and then `tests/ui/run.mjs`, the Playwright suite with
  axe-core scans.
- `tools/dev/setup-sandbox.sh` restores the build sandbox under `/root/.cache`: the Python 3.13.13 environment, Ollama
  0.40.25 and its three models, PostgreSQL 17.12 with pgvector 1.0.0, Qdrant 1.21.0, PowerShell 7.7.1, Playwright
  with Chromium and the Hugging Face models. It is idempotent; a full restore downloads about 10 GB and takes 20 to
  40 minutes (`tools/dev/README.md`). The wrappers `with-ollama`, `with-pg` and `with-qdrant` start a service for the
  length of one command.

Test results, bugs found and fixed, and what was not tested are in **`QA-REPORT.md`**.

| Path | What it holds |
|---|---|
| `genai-llm-engineering-course.html` | the built course |
| `src/content/` | the course as YAML: `course.yaml`, one folder per module (`m01` to `m15`), the matrices, facts, "What changed in 2026", interview, reference, projects and prompts |
| `src/app/`, `src/widgets/`, `src/template.html`, `src/styles.css`, `src/styles-learn.css` | the app shell, the ten simulators and the page template |
| `tools/` | build, validator, example runner, UI test script and `dev/` (sandbox restore) |
| `tests/` | `unit/` and `ui/` |
| `labs/` | 17 labs, 4 checkpoint folders, `data/pravah/` and `shared/` |
| `research/` | the course prompt, `RESEARCH-NOTES.md`, the prompt's sources, `notes/`, widget `recordings/` and the `scripts/` that record them, `example-outputs/` and `qa/` |
| `docs/` | the authoring contract, the app architecture, the agents' briefs and tasks, and `BUILD-STATUS.md` |

## 8. Known limitations

**The file is larger than planned.** The committed `genai-llm-engineering-course.html` is 6,465,679 bytes (6.47 MB,
built from commit `d94282c0`): over the 3 MB aim and under the 8 MB limit. Most of it is the embedded data, 5.76 MB of gzip and base64; inside it, 9.40 MB of the
16.55 MB of JSON are the lab files offered as downloads. Storing the 21 lock files as shared package blocks already cut
the file from 6.72 to 6.03 MB on 30 December (commit `606420ee`).

**Not run in the build sandbox**, which has no hosted API keys, no GPU, no Docker, no cloud account and only Linux:

- **Hosted models.** No lab called OpenAI, Anthropic or Gemini. Hosted request shapes are tested against fixtures
  written from the API references, and every hosted cost is a token count from a local run priced at the dated list
  price. A full `--live` run under the USD 10 cap therefore has no measured spend yet.
- **GPUs.** Lab 12a's QLoRA notebook and lab 12b's vLLM notebook for a T4 were written but not run, so no GPU minutes
  are recorded.
- **Docker and the cloud.** The `compose.yaml` files, lab 13's `Dockerfile` and lab 14's Testcontainers tests did not
  run; the services ran natively instead. Lab 13's `deploy.sh` and `teardown.sh` ran against a simulated cloud CLI
  (9 resources created and 0 left, as lab 15a reports), not Cloud Run.
- **Windows and macOS.** The `verify.ps1` scripts were run with PowerShell 7.7 on Linux, as the lab READMEs record; no
  lab ran on Windows 11 with WSL 2 or on macOS.
- **Safari.** The browser suite runs in Chromium and Firefox; WebKit needs system libraries the sandbox lacks
  (`tools/test_ui.sh`), so Safari on a laptop, iPhone or iPad was not tested.
- **People and video.** No person labelled the calibration answers (labs 6 and 10 use labels written by an LLM), no
  human mock interview took place (lab 15b), and the 5-minute demo video was not recorded (lab 15a).
- **Langfuse.** Ingest of the GenAI spans was tested in Phoenix only.

**Measured shortfalls.**

- **Soak test:** 25.0 of the 30 minutes, because a tool call in the sandbox ends at 30 minutes and the longest recorded
  turns take 7 minutes to finish (lab 13, lab 15a). Its p95 latency of 422.3 s is the build CPU's recorded model time,
  not what a hosted model would give. In lab 13's run, memory rose about 34 MB per 10 minutes in a saw-tooth that 25
  minutes cannot tell from a slow leak; the lab says to soak for hours before a launch.
- **False refusals with the tiny model:** 7 of 89 golden items (7.9%) in lab 11's final build and 2 of 22 in the Phase 4
  checkpoint, above M11's 5% bar. Only `qwen3.5:4b` meets it (1 of 89), and the checkpoint was not run with that model.
- **Lab 12a:** the tuned model did not beat few-shot prompting (−0.017 macro-F1 against a required +0.10), and the
  intent gap is within the noise. The lab recommends keeping the prompted classifier for intents.
- **`mitra-answer.v2` is blocked.** Lab 13 shipped it without a gate run; lab 15a's release caught that, and lab 10's
  gate failed it on 40 items (task success +0.025 [−0.125, +0.175], faithfulness −0.042 [−0.152, +0.060] against a
  −0.10 margin). Lab 13 now ships `mitra-answer.v1`; deciding v2 needs the full 150-item run, several hours on a CPU.
- **Lab 12b's hosted tiers are stand-ins:** `qwen3.5:4b` for the balanced tier and `qwen3.5:0.8b` for the low tier,
  priced at the hosted rates. The cascade's threshold did not transfer: on test it kept 62.5% of tickets at 0.787
  intent accuracy, against 0.929 on validation.
- **Lab 10:** 62 of the 150 golden items are recorded, so the nightly full-set job is skipped with a notice; the
  workflow was linted (actionlint 1.7.12, ShellCheck 0.12.0), not run on GitHub; the release's task success with the
  tiny generator is 0.425.
- **Lab 6:** faithfulness 0.852 to 0.854 passes the "both improve" rule on point estimates only.
- **Development-set results:** labs 5, 7 and 9 report scores on the questions or conversations their designs were
  chosen or tuned on. P3's 100 randomised runs, its held-out test, were not run (`src/content/projects/p3.yaml`).
- **Stand-ins in labs 8 and 14:** lab 8's authorisation server mints tokens directly (no sign-in, PKCE, refresh or key
  rotation) and the server has no TLS, JWKS fetch or per-token rate limit; lab 14's desk API has no sign-in, keeps
  paused approvals in memory and searches vectors only.
- **Lab 15a:** 22 of 26 release items ticked, so its strict verdict is FAIL, with every open item explained.
- **Phase 4 checkpoint:** its traces, metrics and deploy log come from a seeded simulator; the incident build was not
  run against the attack suite.
- **Repeatability:** at temperature 0 with seed 7, three of five re-recorded Module 9 examples reproduced the model's
  calls exactly (`research/qa/examples.md`), so the other two lessons quote single samples; lab 12b found that LoRA
  training is not bit-reproducible across machines.
- **Build checks:** since commit `0121cd78` the validator also checks the authored lab files, the widget recordings
  and the recorded example outputs for retired names and for model IDs that are not in the matrix. It skips the
  labs' recorded model replies (`fixtures/`), vendored environments and run outputs, so a model named only inside a
  recorded reply is not checked.
- **Facts that will move:** 12 facts are secondary (for example Gemini's free-tier limits and the interview-loop
  descriptions of M15), and so is the Kaggle P100's retirement date in "What changed in 2026"; the OpenTelemetry GenAI
  conventions are still in Development; uv 0.14.0 has breaking changes while the lock files were written by 0.13.13.
  Section 6 of `research/RESEARCH-NOTES.md` lists the dated changes ahead.

**What remains.** All 15 modules, 78 lessons, 17 labs and 10 simulators are built, with no placeholders. What is left
needs resources the build sandbox does not have, and most of it is what the labs ask you to do on your own machine:

1. Run the labs' `--live` paths against one free hosted tier, and publish the measured spend.
2. Run lab 12a's QLoRA notebook and lab 12b's vLLM notebook on a free T4, and record the GPU minutes.
3. Record lab 10's full 150-item set for v1 and v2, and let the gate decide v2.
4. Run P3's 100 randomised runs.
5. Run the compose files and lab 14's Testcontainers tests with Docker, and a real Cloud Run deploy and teardown with
   the USD 1 budget alert.
6. Run the full 30-minute soak test (and a longer one) where no 30-minute limit applies.
7. Record the 5-minute demo video.
8. Run the verify scripts on Windows 11 with WSL 2 and on macOS, and open the course in Safari and on an iPhone.
9. Replace the LLM-written labels of labs 6 and 10 with your own.

## 9. Assumptions made while building

- **Dates.** The course was built from 23 to 30 December 2026 and its facts carry their check dates (section 5).
  The story's clock is later: lab 11's fake Pravah API stands at Monday 11 January 2027, the Phase 4 checkpoint's
  incident review happens that morning, and Pravah Mitra goes live on Monday 1 February 2027 in lab 13.
- **Prices.** Hosted prices are the providers' list prices in USD per million tokens, checked on 25 December 2026
  (`src/content/matrix.yaml`; `labs/m02-llmkit/prices.json` for the labs). Lab costs at hosted prices apply them to
  token counts from local runs, and hosted tokenisers count differently. Lab 12b's T4 costs an illustrative USD 0.53
  an hour.
- **Exchange rate.** ₹92.8311 to the US dollar, the FBIL reference rate for 24 December 2026 (fact `fx.usd_inr`), for
  every rupee figure.
- **The learner's laptop.** Windows 11 with WSL 2 and Docker, 16 GB of RAM recommended (8 GB works with 1 to 4B
  models), no NVIDIA GPU, and an iPhone for reading, quizzes and flashcards (`research/COURSE-PROMPT.md`, A3). M12's
  GPU work assumes Kaggle's free T4 x2 (about 30 GPU hours a week) or Colab.
- **Free tiers and the budget.** Gemini API, Groq, OpenRouter's free models, Kaggle, Colab and Hugging Face; paid use
  is optional and capped at USD 10 of prepaid credit with auto-recharge off; in the cloud, a USD 1 budget alert and at
  most one instance. Google publishes no free-tier figures, so Gemini's limits are developer reports, and the course
  sends you to your own Groq console for Groq's.
- **Models behind the recordings.** Every recorded model output comes from a local model on the CPU, through Ollama
  0.40.25 or, for the small-model work of M1 and M12, transformers, mostly at temperature 0 with seed 7. The chat model
  is `qwen3.5:4b`, or `qwen3.5:0.8b` where CPU time mattered more than quality (for example lab 10's gate). Hosted
  behaviour comes from the providers' documentation and shape fixtures.
- **Interview labels.** "How often asked" comes from 99 dated 2026 postings and interview reports read on 25 December
  2026 (`research/notes/interview-frequency.md`).
- **Decisions recorded in `research/RESEARCH-NOTES.md`.** The plan keeps the syllabus's 110 sessions and lesson order
  (section 5). Where an official page contradicts the course prompt, the course follows the page (34 rows in
  section 4): for example, lesson 13.5 gives Cloud Run commands only, because AWS's recommended container route
  creates a load balancer billed by the hour; lessons 9.1 and 9.2 use `create_agent` because `create_react_agent` is
  deprecated; and M8 teaches roots and sampling as deprecated in MCP 2026-07-28. Section 7 of that file records what
  the later labs changed on 29 and 30 December.

## 10. Licences and the fictional scenario

- **The synthetic data** in `labs/data/pravah/` (documents, PDFs, JSONL files, schemas, emails, tickets, templates,
  generators and the dataset cards) is released under Creative Commons Attribution 4.0 International (CC BY 4.0), as
  its `README.md` and `DATASETS.md` state. Suggested attribution: "Pravah synthetic corpus, GenAI Engineering: LLM
  Apps, RAG and Agents (course data, fictional)". The seed data of `labs/shared/pravah_api/` follows it.
- **The fonts** in `labs/data/pravah/tools/fonts/` (Noto Sans and Noto Sans Devanagari, used for the PDFs) are
  © The Noto Project Authors under the SIL Open Font License 1.1; their licence texts sit beside them.
- **Everything else** (the app, the lesson text, the tools and the lab code) has no stated licence: the repository has
  no licence file, and `labs/shared/pravah_api/README.md` records that the course owner decides.
- **Third-party software and models** keep their own licences. The labs install their packages through uv, Maven and
  npm. The matrix lists the local models' licences: Apache 2.0 for Qwen3.5, Gemma 4, gpt-oss, the BGE reranker and
  the ProtectAI guard, and Gemma licence terms for EmbeddingGemma. Arize Phoenix is under Elastic-2.0, which is
  source-available. The page itself uses the system fonts and its own JavaScript; Pyodide is the only outside code it
  loads, and only on request.
- **The scenario is fictional.** Pravah Electric, the Swift and Swift Pro scooters, their prices, warranty terms and
  bulletins, PaySetu, the service centres' details and every customer and adviser are invented for the course.
  Policies and prices are illustrative course documents, not real products, offers or law. Email addresses use
  `example.com` and `example.in`, registration numbers a fictional `ZZ` series, and the attack payloads in lab 11
  target only the fake API and `*.example.com` hosts. The authoring rules forbid claims about a real company's
  internal systems (`docs/AUTHORING.md`, section 9).
