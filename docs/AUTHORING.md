# Authoring guide: content schema and style

All course content is YAML under `src/content/`. The build (`tools/build.mjs`) validates it (`tools/validate.mjs`), turns Markdown into HTML and inlines it into `system-design-course.html`. Read `docs/BRIEF.md` (the course brief), `docs/SCENARIO.md` (the running story) and this file before writing. Diagrams: `docs/DIAGRAMS.md`. Estimates and simulators: `docs/MODELS.md`.

Run `node tools/validate.mjs --only <id-or-path>` while you write; it must report no errors for your files.

## 1. Style

- **Audience:** Purvam, a Java developer at TCS who has built services but never designed one at scale (BRIEF A3). Assume Java, OOP and SQL; define every other term at first use in a lesson.
- **Plain British/Indian English:** practise (verb), optimise, behaviour, colour, licence (noun), centre, analyse, catalogue, programme (but "program" for software). Short sentences, one idea per paragraph, active voice. Numbers: "1.5 lakh" may be used beside "150,000" for Indian figures; money in rupees (₹), stored as integer paise in code.
- **No filler and no hype.** Do not use: delve, leverage, robust, landscape, pivotal, foster, seamless, cutting-edge, game-changer, "in today's world", "it's important to note", "let's dive in". No "Great question". No exclamation marks in lessons. Describe things at their real size.
- **Specific:** name the mechanism, the number and the source. Prefer "a p99 of 120 ms at 40,000 QPS" over "fast". Mark simplifications as "(simplified)".
- **Honest labels:** anything not executed is "Illustrative (not run)"; simulators say "Simulated"; checks the learner does by hand say "Self-checked".
- **Scenario:** use SangamOne (`docs/SCENARIO.md`): its products, users (Kavya, Arjun, Farhan, Lena), ids (`SGM-PAY-2027-000042`) and the reserved `sangam.example` domain for every URL and e-mail. Never describe a real organisation's internal architecture. Public figures (NPCI volumes, rail booking capacity, streaming peaks) appear only as dated calibration numbers with their source, taken from `src/content/facts.yaml`.
- **Original writing.** Do not copy text from books, courses, blogs or problem sites. Link to official documentation and papers.
- **No placeholders:** never write TODO, TBD, lorem ipsum, "coming soon", "FIXME" or stub sections. The validator fails on them, and on the word "placeholder" itself in prose (write "bind parameter" for SQL `?`/`$1`, "template variable", "stand-in" and so on).
- **Interview voice:** "Say this in the interview" answers are spoken English, first person, 30–45 seconds (about 80–120 words; walkthrough summaries are 3 minutes, about 350–450 words).

## 2. Files and ids

```
src/content/course.yaml              phases, modules list, sessions s01–s90, orders, paces (lead owns it)
src/content/facts.yaml               numbers to know (dated calibration figures with sources)
src/content/sources.yaml             Versions & sources page
src/content/mNN/module.yaml          module intro, objectives, quiz, summary, cheat-sheet ids, references
src/content/mNN/lN.yaml              lesson N of module NN (file m03/l4.yaml is lesson 3.4, id m03-l4)
src/content/mNN/lab.yaml             the module lab (id mNN-lab)
src/content/mNN/review.yaml          the module review (id mNN-review), or
src/content/mNN/checkpoint.yaml      the phase checkpoint (id mNN-checkpoint)
src/content/interview/*.yaml         question bank, drills, prompts, mock formats, rubrics, behavioural prompts
src/content/projects/pN.yaml         portfolio projects
src/content/reference/cheatsheets/*.yaml, glossary*.yaml, commands.yaml, calibration.yaml
examples/mNN/lN/<name>/...           runnable worked-example sources
labs/mNN-short-name/...              lab folders (§10)
labs/mc/NN-problem/...               machine-coding folders (§5)
```

Ids are lower case with hyphens. Every id is unique across the course (the validator checks). Diagram ids start with the page id (`m03-l4-aside`).

YAML rules: use block scalars (`|`) for every Markdown field; double-quote short strings that contain `:`, `#`, `{`, `[`, a leading `*`/`&`/`!`/`%`/`@`/backtick, or that look like numbers or booleans ("yes", "no", "on", "1.10"); indent with two spaces, never tabs. Lesson numbers are strings: `num: "3.4"`.

## 3. Concept lesson (`kind: concept`)

Every lesson has the parts below **in this order**; a part can be short, it cannot be missing (B4). Field types: `md` = Markdown block (becomes HTML), `inline` = one line of inline Markdown, `text` = plain text.

| Field | Type | Rules |
|---|---|---|
| `id`, `num`, `kind`, `title` | text | `kind: concept` |
| `minutes` | number | 60 or 30 (BRIEF A6 "(30 min)") |
| `label` | text | `Core`, `High priority` or `Good to know` |
| `prereqs` | list of lesson ids | may be empty `[]` |
| `simple` | md | "In simple words": 2–4 sentences, no jargon |
| `analogy.text` | md | one short paragraph |
| `analogy.limit` | md | one sentence: where the analogy stops being accurate |
| `how` | md | "How it works": precise; uses `###` subheadings, tables, `{{diagram:…}}` and `{{widget:…}}` embeds; at least one diagram where a picture helps. 60-minute lessons: about 1,500–2,500 words; 30-minute lessons: 800–1,300 |
| `example` | object | "Worked example" (§8): `intro` md, `tabs` (1–4), `after` md |
| `tryit` | list | "Try it": 1–4 tasks (§6); the learner commits before the reveal |
| `mistakes` | list | 3–6 items `{ mistake: inline, fix: md }` |
| `production` | md | "In production": trade-offs, performance, cost, security |
| `deeper` | md | "Go deeper" (collapsed by default): detail for follow-up questions |
| `interview.answer` | md | "Say this in the interview": 30–45 s spoken answer |
| `interview.followups` | list of 2 | `{ q: inline, a: md }` |
| `recall.line` | inline | one-line summary |
| `recall.cards` | list of 2–4 | `{ front: inline, back: inline }` flashcards |
| `quick` | list of 3 | three quick retrieval questions (§6) at the end |
| `references` | list of 1–3 | `{ title, url, publisher }` primary documentation |

Optional: `topics: [caching, …]` (tags used for "weakest topic"), `notesPrompt: inline` (a prompt for the learner's notes).

```yaml
id: m03-l4
num: "3.4"
kind: concept
title: Caching patterns, invalidation and eviction
minutes: 60
label: Core
prereqs: [m03-l3]
topics: [caching]
simple: |
  A cache keeps a copy of data that is expensive to fetch close to the code that needs it. ...
analogy:
  text: |
    A dabbawala does not walk back to every kitchen for each lunch box...
  limit: |
    The analogy breaks when the kitchen changes the menu: real caches can serve stale data, ...
how: |
  ### Where caches live
  ...
  {{diagram:m03-l4-aside}}

  | Pattern | Read path | Write path | Risk |
  |---|---|---|---|
  | Cache-aside | ... | ... | ... |

  > [!TIP]
  > Start with cache-aside and a TTL...

  {{widget:cache-sim stream=zipf skew=1.1 policy=lru}}
example:
  intro: |
    SangamEats caches restaurant menus with cache-aside...
  tabs:
    - id: aside
      label: Java 25
      lang: java
      source: examples/m03/l4/menu-cache/MenuCache.java
      run: { cmd: "java MenuCache.java", compare: digits }
    - id: cli
      label: valkey-cli
      lang: console
      commands:
        - cmd: "valkey-cli SET menu:42 '{...}' EX 300"
        - cmd: "valkey-cli TTL menu:42"
      run: { needs: [valkey] }
  after: |
    The second read is a hit because...
tryit:
  - id: t1
    type: single
    q: "..."
    options:
      - { text: "...", correct: true, why: "..." }
      - { text: "...", why: "..." }
mistakes:
  - mistake: Deleting the cache entry before the database write commits
    fix: |
      ...
production: |
  ...
deeper: |
  ...
interview:
  answer: |
    I would start with cache-aside...
  followups:
    - q: How do you stop a stampede when a hot key expires?
      a: |
        ...
    - q: "..."
      a: |
        ...
recall:
  line: Cache-aside plus TTL plus delete-on-write covers most read-heavy services.
  cards:
    - front: What does cache-aside do on a read miss?
      back: Read the database, write the value to the cache with a TTL, return it.
    - front: "..."
      back: "..."
quick:
  - { id: q1, type: single, q: "...", options: [ ... ] }
  - { id: q2, type: text, q: "...", accept: ["..."], why: "..." }
  - { id: q3, type: multi, q: "...", options: [ ... ] }
references:
  - { title: "Valkey documentation: key eviction", url: "https://valkey.io/topics/lru-cache/", publisher: Valkey }
```

## 4. Design walkthrough (`kind: walkthrough`)

The lesson anatomy with the walkthrough page type (BRIEF A11): "How it works" holds the design, "Worked example" holds the SDE-2 model answer with a senior tab, "Try it" is a timed design-it-first step on the canvas, and "Say this in the interview" is a 3-minute spoken summary. Instead of `how` and the generic `example`, a walkthrough has:

| Field | Type | Rules |
|---|---|---|
| `assist` | text | `worked` (M1–M6, fully worked), `partial` (M7: deep dives with a `learner` question are hidden until the learner commits an answer), `independent` (M8: the page opens with a timed "Design it first" gate on the canvas; the design and model sections reveal after commit) |
| `prompt` | md | the interview prompt as an interviewer would say it |
| `design.requirements` | md | functional scope, explicit non-goals, users and journeys, read-to-write ratio, numeric non-functional targets (availability in nines, p50/p99, durability, consistency per feature), compliance where relevant |
| `design.estimates` | object | `{ inputs: EstimatorInputs or preset: <id>, expect: { output: value }, discussion: md }`. The validator recomputes every `expect` value with `src/shared/estimator.js` (MODELS.md) and fails on a mismatch. Quote these numbers in the text. Add `{{widget:estimator preset=<id>}}` in `discussion` so the learner can play with it |
| `design.api` | md | resources and verbs, request and response shapes, idempotency, pagination |
| `design.data` | md | entities, keys, indexes and the access patterns that chose them |
| `design.diagram` | diagram id | the high-level design (kind `arch`, DIAGRAMS.md) |
| `design.flow` | md | trace one request end to end (recommended) |
| `design.deepdives` | list of 2–3 | `{ title, body: md, learner?: md }` with mechanisms, numbers and alternatives |
| `design.failures` | md | what fails and what happens: each component failing, retries, idempotency, degradation |
| `design.tradeoffs` | md | the choices made and what they cost (a table works well) |
| `design.levels` | object | `{ sde1: md, sde2: md, senior: md }`: what each level must show on this prompt |
| `design.rubric` | object | A10: for each dimension `requirements, estimation, api, hld, deepdives, tradeoffs, reliability, communication` an object `{ two: inline, four: inline }`: what a 2 and a 4 sound like on this prompt |
| `example.sde2` | md | the SDE-2 model answer: what a strong candidate says and draws in 45 minutes |
| `example.senior` | md | what a senior candidate adds (failure modes, multi-region, cost, the hardest deep dive quantified) |
| `example.tabs` (optional) | list | runnable demonstrations exactly as in §8 (with optional `example.intro` and `example.after`), shown after the model answers; for example code that generates short codes or measures collisions |
| `tryit` | list | first item `type: design` (§6) with `minutes`, `checklist` and `model`; may add other tasks |
| `interview.answer` | md | the 3-minute spoken summary (about 350–450 words) |

All the other anatomy fields (`simple`, `analogy`, `mistakes`, `production`, `deeper`, `interview.followups`, `recall`, `quick`, `references`) are required as in §3. Walkthroughs are 60 minutes (lessons 8.3 and 8.4 are one walkthrough in two pages: give 8.4 `continues: m08-l3`). The validator fails a walkthrough that lacks requirements, estimates, API, data model, a diagram, at least two deep dives, failure handling, trade-offs or the SDE-1, SDE-2 and senior expectations (A13).

## 5. Machine-coding problem (`kind: mc`)

| Field | Type | Rules |
|---|---|---|
| `mc.problem` | text | `mc01`…`mc11` (table below) |
| `mc.dir` | path | `labs/mc/NN-problem` |
| `mc.timebox` | number | minutes for the timed build (60, or 90 optional) |
| `how.requirements` | md | the prompt's requirements, assumptions, likely extensions |
| `how.entities` | md | entities and responsibilities |
| `how.diagrams` | list | `[classDiagramId, sequenceDiagramId]` (kinds `class` and `seq`) |
| `how.patterns` | md | the patterns used and the requirement wording that suggested each |
| `how.concurrency` | md | thread-safety analysis (required when the problem has shared state) |
| `example.intro` | md | how the solution is organised |
| `example.files` | list | `{ path, label }` solution files shown with a copy button (main code and tests) |
| `example.run` | object | `{ cmd: "./mvnw -q -B verify", cwd: labs/mc/NN-problem/solution, compare: digits }`: the real test output is recorded by the runner |
| `tryit` | list | first item `type: code` (§6) with `starter`, `minutes` and the expected summary line |
| `deeper` | md | the extensions interviewers add, each with how the design absorbs it |

Plus the common anatomy fields (§3). Problem folders (`labs/mc/NN-problem/`): `PROMPT.md`, `starter/` (interfaces and a failing test for mc01–mc05; only the prompt and a build file from mc06 on), `solution/` (Maven project with `./mvnw`, tests, a runnable `Main`), `DESIGN.md` (class and sequence diagrams as SVG images rendered from the page's diagram specs, plus text), `RUBRIC.md` (the machine-coding rubric applied to this problem: what a 2 and a 4 look like for each line).

| id | Lesson | Problem | Folder |
|---|---|---|---|
| mc01 | 9.7 | LRU cache | `labs/mc/01-lru-cache` |
| mc02 | 9.8 | Rate limiter | `labs/mc/02-rate-limiter` |
| mc03 | 9.9 | Parking lot (SangamPark) | `labs/mc/03-parking-lot` |
| mc04 | 10.1 | Logging framework | `labs/mc/04-logging-framework` |
| mc05 | 10.2 | Vending machine | `labs/mc/05-vending-machine` |
| mc06 | 10.3 | Snake and ladder | `labs/mc/06-snake-and-ladder` |
| mc07 | 10.4 | Elevator system | `labs/mc/07-elevator` |
| mc08 | 10.5 | Splitwise-style expense sharing | `labs/mc/08-expense-sharing` |
| mc09 | 10.6 | Movie ticket booking (SangamShows LLD) | `labs/mc/09-movie-booking` |
| mc10 | 10.7 | In-memory key-value store with TTL | `labs/mc/10-kv-store-ttl` |
| mc11 | 10.8 | Cab booking (SangamRide LLD) | `labs/mc/11-cab-booking` |

Java conventions for every lab and problem: Java 25, Maven with the wrapper (`./mvnw`, Maven 3.9.x), JUnit 6 (Jupiter API), AssertJ, `maven-surefire-plugin`; package `example.sangam.<area>`; no Spring; `record`s for value objects; money as `long` paise; an injected `java.time.Clock` (or a `LongSupplier`) wherever time matters; no `System.currentTimeMillis()` in logic under test.

## 6. Questions and tasks

Used by `quick`, `tryit`, module `quiz`, reviews, checkpoints and placement. Every question has `id` (unique within its page; quiz ids unique in the module, for example `m03-q07`), `type`, `q` (inline or md) and the fields of its type. Every option and answer explains itself (`why`).

| Type | Fields | Checking |
|---|---|---|
| `single` | `options: [{ text, correct?, why }]` (exactly one correct) | automatic |
| `multi` | `options: [{ text, correct?, why }]` (two or more correct) | automatic; partial credit shown |
| `order` | `items: [inline, …]` in the correct order, `why: md` | automatic |
| `match` | `pairs: [{ left, right, why? }]`, `why: md` | automatic |
| `text` | `accept: [strings]` (tolerant: case, spaces, punctuation, hyphens ignored), optional `pattern` (JavaScript regex source), `why: md` | automatic |
| `number` | `answer`, `tolerance: { rel: 0.1 } \| { abs: 5 } \| { factor: 2 }`, `unit`, `why: md` | automatic |
| `estimate` | `inputs` or `preset` (MODELS.md), `ask: <output name>`, `why: md` | the learner commits a number; checked against the estimator's value within a factor of two |
| `open` | `model: md`, `checklist: [inline]` | "Self-checked" against the model and checklist |
| `design` | `prompt: md`, `minutes`, `checklist: [inline]`, `model: md`, optional `first: true` (the M8 gate) | canvas task; "Self-checked" |
| `code` | `prompt: md`, `starter: path`, `minutes`, `expect: "Tests run: 12, Failures: 0, Errors: 0"` | the learner pastes the Surefire or verify summary; "Self-checked (local run)" |

Try-it tasks also support the B4 kinds as presentation hints with `task: predict|fill|fixbug|order|command|choose` on top of a type (for example `task: fixbug` with `type: single`).

Optional on any question: `topic` (tag), `difficulty: easy|medium|hard`, `explain: md` (shown after commit for the whole question).

## 7. Markdown conventions and embeds

- Headings inside `how` start at `###`. Tables are GitHub-style. Code fences need a language: `java`, `sql`, `bash`, `powershell`, `yaml`, `json`, `http`, `properties`, `lua`, `text`, `console` (a console fence shows `$ ` prompts, commands and output; start command lines with `$ `).
- Callouts: `> [!TIP]`, `> [!WATCH]` (Watch out), `> [!INTERVIEW]`, `> [!PROD]` (In production), `> [!NOTE]`.
- Revision mode: wrap long explanations that are not needed for last-minute revision in `::: rev-hide` … `:::`; key tables and traps stay visible.
- Embeds (on a line of their own):
  - `{{diagram:<id>}}`: a diagram defined in the same file under `diagrams:` (a list of specs, DIAGRAMS.md).
  - `{{widget:<name> key=value key2="value with spaces"}}`: a widget (`estimator`, `latency`, `lb-sim`, `cache-sim`, `ring`, `quorum`, `shards`, `rate-limiter`, `canvas`); keys per MODELS.md.
  - `{{fact:<factId>}}`: inserts a dated figure from `facts.yaml` with its source, for example "24.72 billion UPI transactions in November 2026 (NPCI via ETBFSI, checked 23 Dec 2026)".
  - `{{lesson:m03-l4}}`: a link to a lesson by id; `{{term:<glossaryId>}}`: a glossary link.
- Links to external sites are normal Markdown links; the app opens them in a new tab with `rel="noopener noreferrer"`.

## 8. Worked examples and runnable code

```yaml
example:
  intro: |
  tabs:
    - id: ring                      # unique in the page
      label: Java 25
      lang: java
      source: examples/m04/l7/ring/Ring.java   # shown on the page (or inline `code: |`)
      run:                          # present = runnable; the runner executes it and records the output
        cmd: "java Ring.java"       # runs in the source file's folder (or `cwd:`)
        needs: [postgres, valkey, kafka, haproxy, network]   # services the runner provides (any subset)
        compare: exact              # exact | digits (numbers may differ) | none (only exit code)
        timeout: 120
      highlight: [12, 13]           # optional line highlights
      note: |                       # md under the output
    - id: wsl
      label: WSL 2 (bash)
      lang: console
      commands:
        - cmd: "dig +noall +answer example.com A"
      run: { needs: [network], compare: none }
    - id: compose
      label: compose.yaml
      lang: yaml
      code: |
        services: ...
      status: illustrative          # shows "Illustrative (not run)"; give the reason in `note`
  after: |
```

- A tab is either runnable (`run`) or `status: illustrative`, or plain configuration that is exercised by a runnable tab (`status: config`, with `usedBy: <tabId>`).
- Runner options: `run.file` names the file an inline `code:` block is written to before running (for example `run: { file: "Demo.java", cmd: "java Demo.java" }`); `run.expectExit` (and `commands[].expectExit`) declares a non-zero exit code that is expected (for example a program that demonstrates a failure); `run.cwd` is resolved relative to the copied example folder, then the source file's folder, then the repository root (only folders under `examples/` and `labs/` may be used); `compare` defaults to `exact`. The recording hash covers every file in the copied folder except `*.md`, so editing a helper file makes the recording stale.
- `node tools/run-examples.mjs --only m04-l7` runs the page's examples and records `generated/examples/m04-l7.json` (`{ tabId: { output, exitCode, ms, ranAt, sha } }`). The build shows the recorded output; the validator fails if a runnable tab has no recording or its source changed since (`sha`).
- Services (`needs`): the runner starts the sandbox's PostgreSQL 19, Valkey 9, Kafka 4.4 and HAProxy (docs/ENV.md) and passes `PGHOST`, `PGPORT`, `PGUSER`, `PGDATABASE` (a fresh database per example), `VALKEY_HOST`, `VALKEY_PORT` (database flushed first), `KAFKA_BOOTSTRAP`. Examples must read these variables (with the course defaults `localhost:5432`, `localhost:6379`, `localhost:9092` as fallbacks), so the same file works on the learner's machine with Docker Compose.
- `console` tabs show each command with its recorded output in a terminal block. Commands that need network may only talk to public endpoints the course names (example.com, cloudflare.com, the documentation sites) with a handful of requests; never scan or load-test anything.

## 9. Module file (`mNN/module.yaml`)

```yaml
id: m03
num: 3
title: Load balancing, CDNs and caching
short: LB, CDNs and caching
phase: 2
intro: |                    # md: what the module teaches and why (A6 module line), the SangamOne story beat
objectives:                 # "By the end of this module you can" (4–7 items, inline)
  - ...
quiz:                       # 10–15 questions (§6), mixed types, at least two of order/match/text/number
  - ...
summary: |                  # md: one screen
cheatsheets: [cs-load-balancing, cs-caching]   # ids in reference/cheatsheets/*.yaml
references:                 # 2–5 authoritative references
  - { title, url, publisher }
relies: []                  # M9 only: the two earlier lessons it relies on in the LLD-first order
```

## 10. Labs (`mNN/lab.yaml`) and lab folders

```yaml
id: m03-lab
module: m03
title: "Lab: balance and cache"
minutes: 60
dir: labs/m03-balance-and-cache
goal: |                     # md
memory: "About 1.5 GB"      # RAM the lab needs (A7 guardrails)
setup: |                    # md: prerequisites, `docker compose up -d` of only the needed services
steps:                      # numbered steps with exact commands (fenced)
  - title: ...
    body: |
expected: |                 # md: expected output (matches expected-output.txt)
verify: |                   # md: how to run verify.sh / verify.ps1 and what PASS means
done: |                     # the "done when" condition from the brief
failures:                   # the three most likely failures
  - { symptom: inline, cause: inline, fix: md }
cleanup: |                  # md: always ends with `docker compose down -v`
reflection: inline          # one question
files: []                   # optional subset of files to offer; default: everything under dir except solution/
evidence: research/runs/m03-lab.txt   # the lead machine's verification log
```

Folder: `README.md` (generated from lab.yaml by `tools/gen-lab-docs.mjs`; do not hand-edit), `starter/`, `solution/`, `compose.yaml` where needed, `verify.sh`, `verify.ps1`, `expected-output.txt`. Verify scripts build, run the tests or benchmark, check the "done when" condition and end with a line `PASS` or `FAIL: <reason>`.

## 11. Reviews and checkpoints

```yaml
id: m03-review
module: m03
title: "Review: load balancing, CDNs and caching"
minutes: 60
quiz: [ ... ]               # 10 questions: about 6 from this module, 4 from earlier modules (new questions, not copies)
weakest: true               # the app adds the learner's weakest topic and due flashcards
miniround:
  title: Counting-day results page
  prompt: |
  minutes: 25
  checklist: [ ... ]
  model: |                  # md: SDE-2 model answer, shown after commit
```

```yaml
id: m02-checkpoint
phase: 1
module: m02
title: "Checkpoint: Phase 1"
minutes: 60
test: { minutes: 15, questions: [ 15 questions across the phase ] }
practical:
  title: Live-score push service
  prompt: |
  minutes: 35
  checklist: [ ... ]
  model: |                  # md SDE-2 model answer
  rubric: { requirements: { two, four }, … }   # the eight A10 dimensions, as in §4
```

## 12. Banks

- **Interview questions** (`interview/questions-*.yaml`, list): `{ id: iq-…, category, module, type: concept|estimation|design|lld|behavioural, level: SDE-1|SDE-2|senior, difficulty: easy|medium|hard, frequency: high|medium|low, frequencyNote: inline, must: 1–34 (the A10 must-include number, when it is one), q: inline, answer: md, why: md, followups: [{ q, a: md }, { q, a: md }] }`. Categories and counts (A10): `method` 15, `networks` 20, `caching` 18, `databases` 25, `consistency` 20, `blocks` 12, `reliability` 12, `case` 22, `oop` 18, `concurrency` 10, `behavioural` 8.
- **Drills** (`interview/drills.yaml`): `{ id: dr-…, title, minutes, symptom: md, context: md, questions: [inline], clues: [inline], walkthrough: md, lessons: [ids] }`.
- **Prompts** (`interview/prompts*.yaml`): `{ id: pr-…, title, tags, prompt: md, focus: inline, sde2: md, senior: md, estimate?: { inputs, expect } }`.
- **Projects** (`projects/pN.yaml`): `{ id, title, modules, problem: md, features: [inline], stack: [text], milestones: [{ title, items: [inline] }], acceptance: [inline], stretch: [inline], rubric: [{ criterion, two, four }], publish: md, readme: md (template), bullets: [text] }` (`[N]` placeholders are allowed only inside `bullets` and `readme`).
- **Cheat sheets** (`reference/cheatsheets/*.yaml`): `{ id: cs-…, title, modules: [ids], body: md }` (printable, dense, tables welcome, diagrams allowed via `diagrams:`).
- **Glossary** (`reference/glossary*.yaml`): `{ id, term, aliases: [US spellings, abbreviations], def: inline, module, see: [ids] }` (at least 120 terms).
- **Commands** (`reference/commands.yaml`): `{ id, group, title, cmd, lang, note: inline }`.
- **Facts** (`facts.yaml`): `{ id, label, value, unit, period, source, url, published, checked, note, calibration: true }`.

## 13. What the validator checks

Missing anatomy parts or parts out of range (counts above); duplicate ids; sessions pointing at missing content; session minutes not adding up (every session 60; two 30-minute lessons per shared session; 90 sessions); quiz options without `why`; flashcards without a side; walkthroughs missing any A13 part; estimates that do not match the estimator; runnable examples without a current recording; diagrams that do not render or overlap (DIAGRAMS.md); embeds that point nowhere; placeholder text; banned filler words in lessons; question-bank counts and the 34 must-include questions; glossary size; links that are not `https://`.
