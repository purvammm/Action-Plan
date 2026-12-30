# Authoring contract for "GenAI Engineering: LLM Apps, RAG and Agents"

This file is the contract between content writers, lab builders and the app. The app
(`src/app/`) renders exactly what is described here; the validator (`tools/validate.py`)
enforces it; the example runner (`tools/run_examples.py`) produces every output shown.

Course source of truth: `prompts/05-generative-ai-llm-engineering.md` on the
`skill-course-prompts` branch (Part A = course, Part B = build standard). Read the parts
that concern your task.

---

## 1. Build environment (sandbox notes for agents)

- **Restore first if anything is missing:** `tools/dev/setup-sandbox.sh` (idempotent, about a minute
  on a complete sandbox; see `tools/dev/README.md`). Commands that need the environment start with
  `source /root/.cache/tools/env.sh` (sets `UV_PYTHON`, `UV_CACHE_DIR`, `HF_HOME`, `NODE_PATH`,
  `PLAYWRIGHT_BROWSERS_PATH`, the Maven repo and PATH for `psql`, `pwsh` and the wrappers).
  Lab builders who need another tool (llama.cpp, an extra model) add an idempotent
  `tools/dev/setup.d/NN-<name>.sh` and run it; the main script runs every file there.
- **Python venv (use this for everything):** `/root/.cache/venvs/course/bin/python` (3.13.13).
  Installed: torch 2.16 (CPU), transformers 5.27, sentence-transformers 6.3, tokenizers,
  tiktoken, numpy, scipy, scikit-learn, umap-learn, pandas, matplotlib, pydantic 2, httpx,
  openai 3.76, anthropic 2.25, google-genai, mcp, langgraph, langgraph-checkpoint-sqlite,
  fastapi, uvicorn, pytest, rank-bm25, qdrant-client, psycopg[binary], pgvector, pyyaml,
  markdown, jsonschema, opentelemetry-sdk, zstandard. Add packages with
  `uv pip install --python /root/.cache/venvs/course/bin/python <pkg>` if you need more.
- **uv** 0.13.13 for lab projects (`uv init`, `uv add`, `uv lock`, `uv run`).
- **Background processes do not survive between tool calls, and `/tmp` is wiped between
  calls.** Each call also has its own network namespace. So start services *inside the same
  command* with these wrappers (they start the service, run your command, stop it):
  - `/root/.cache/tools/bin/with-ollama <cmd...>` — Ollama 0.40.25 on `127.0.0.1:11434`.
    Pulled models: `qwen3.5:4b` (local.small), `qwen3.5:0.8b` (local.tiny),
    `embeddinggemma:300m` (local.embed, 768 dims). Pull others with
    `with-ollama /root/.cache/tools/bin/ollama pull <tag>` (keep it small; CPU only).
    The OpenAI SDK works against `http://127.0.0.1:11434/v1` (Chat Completions **and**
    Responses), the Anthropic SDK works against `http://127.0.0.1:11434` (Messages API; pass
    `thinking={"type": "disabled"}` for speed). Native API: `/api/chat`, `/api/generate`,
    `/api/embed`. For qwen3.5 send `"think": false` (native) or
    `reasoning_effort="none"` / `reasoning={"effort": "none"}` (OpenAI-compatible) unless you
    want thinking tokens. CPU speed: about 10 tokens/s for qwen3.5:4b, faster for 0.8b.
  - `/root/.cache/tools/bin/with-pg <cmd...>` — ephemeral PostgreSQL 17.12 + pgvector 1.0.0,
    fresh empty database each time. Exports `DATABASE_URL=postgresql://pravah:pravah@127.0.0.1:5432/pravah`
    and `PG*` variables; `psql` is on `PATH` inside the wrapper.
  - `/root/.cache/tools/bin/with-qdrant <cmd...>` — ephemeral Qdrant 1.21.0 on `127.0.0.1:6333`.
  - Wrappers nest: `with-ollama with-pg python script.py`.
  - `with-ollama` shares one server on port 11434 between concurrent tool calls; the call that started it
    waits for the others before stopping it. For long recording runs, use a private server instead:
    `WITH_OLLAMA_PRIVATE=1 with-ollama <cmd>` starts one on a free port and exports `OLLAMA_HOST` (your code
    must read `OLLAMA_HOST`; code that hard-codes 11434 will not see it). Keep each tool call under about
    28 minutes and make long runs resumable (record to a file, skip what is already recorded).
- **No Docker, no GPU** in the sandbox. Write Docker/compose files for learners, but verify with
  the native services above. Anything that cannot run here is labelled honestly (see §6).
- PowerShell 7.7.1: `/root/.cache/tools/pwsh/pwsh` (to test `verify.ps1`).
- Java 25 + Maven 3.9 (via mise). `~/.m2` is read-only: always pass
  `-Dmaven.repo.local=/root/.cache/m2`.
- Node 24. Playwright + axe-core + js-yaml: `NODE_PATH=/root/.cache/node-tools/node_modules`,
  `PLAYWRIGHT_BROWSERS_PATH=/root/.cache/ms-playwright` (Chromium works headless).
- Writable places: the repo (`/projects/sandbox/Action-Plan`), `/root/.cache`, `/tmp` (per call).
  Keep big artefacts (models, venvs, caches) in `/root/.cache`, never in the repo.
- Today is **29 December 2026**. Facts must be checked against official sources now
  (web_fetch works); do not rely on memory for versions, prices, limits, API shapes or dates.

---

## 2. Files and ownership

```
src/content/
  course.yaml                 course meta, phases, paces            (integrator)
  matrix.yaml                 dated model matrix: hosted models + prices (research R1)
  matrix-local.yaml           local + Hugging Face entries, merged by the loader (research R2)
  changed.yaml                "What changed in 2026"                (research R1)
  facts/providers.yaml        provider/API/free-tier facts           (research R1)
  facts/versions.yaml         tool versions and defaults             (research R2)
  facts/owasp.yaml            OWASP LLM 2026, Agentic and MCP lists  (research R3)
  facts/regulation.yaml       EU AI Act, DPDP, GDPR, AIP-C01         (research R3)
  mNN/module.yaml             module meta, intro, objectives, summary, cheat sheet, quiz,
                              references, review or checkpoint        (module writer)
  mNN/lK.yaml                 lesson K of module NN (l1.yaml, l2.yaml, ...)  (module writer)
  mNN/facts.yaml              optional module facts, keys prefixed mNN.   (module writer)
  mNN/lab1.yaml (lab2.yaml)   lab page(s)                            (lab builder)
  interview/*.yaml            question bank, drills, designs, mocks, rubric, certification
  reference/*.yaml            glossary, command quick reference, checklists
  projects/p1.yaml..p4.yaml   portfolio projects
  prompts/*.yaml              library of every versioned prompt used in the course
labs/
  data/pravah/                shared synthetic data:
    README.md, docs/, error-codes.jsonl, faq.jsonl, rag-questions.jsonl, golden-set.jsonl,
    tools/                                                     (documents writer D1)
    DATASETS.md, emails/, tickets/, agent-scenarios/, attacks/  (datasets writer D2)
    api/                      seed data for the fake booking API (infrastructure K1)
  shared/                     reusable lab code: pravah_api (fake booking API)  (K1)
  m02-llmkit/solution/        llmkit, the provider-neutral client (K1)
  mNN-short-name/             one lab (lab builder)
research/
  RESEARCH-NOTES.md, notes/*.md, recordings/*.json, scripts/*.py, example-outputs/*.json
```

Write only the files you own. Never edit another writer's files; if you need a change there,
say so in your final report.

---

## 3. YAML rules

- One YAML document per file, UTF-8. Use block scalars (`|`) for any multi-line text.
- Rich text fields are **Markdown** (CommonMark subset: paragraphs, `**bold**`, `*italic*`,
  `` `code` ``, links, `-`/`1.` lists, tables, fenced code with a language, `###` headings).
  Do not use `#`/`##` headings inside fields (the app owns those levels).
- Quote plain scalars that start with `` ` ``, `*`, `&`, `!`, `%`, `@`, `{`, `[`, `>`, `|`, `#`,
  or contain `: `. Never leave values like `yes`, `no`, `on`, `off`, `true`, `false`, `null` unquoted (YAML turns them into booleans or null, even as ids).
- Callouts inside Markdown: a blockquote whose first line is a marker:
  `> [!TIP]`, `> [!WATCH]` (watch out), `> [!INTERVIEW]`, `> [!PROD]` (in production),
  `> [!NOTE]`, `> [!SIMPLIFIED]` (marks a simplification).
- Terminal sessions: fenced block with language `console`; prompt lines start with `$ `,
  everything else is output. Use `powershell` for PowerShell, `sql`, `python`, `java`, `yaml`,
  `json`, `toml`, `bash`, `dockerfile`, `text`.

---

## 4. Content types

### 4.1 Module (`mNN/module.yaml`)

```yaml
id: m04
num: 4
title: Embeddings and vector search
phase: 2
tagline: Builds the retrieval layer from first principles before any framework hides it.
story: |            # 2-4 sentences: where the Pravah story is in this module (A11 escalation)
intro: |            # 150-300 words, Markdown
objectives:         # "By the end of this module you can" (4-7 items)
  - Explain ...
summary: |          # one-screen summary, 200-400 words, Markdown (tables welcome)
cheatsheets:        # one or more cheat sheets owned by this module (printable)
  - id: cs-hnsw-pgvector
    title: HNSW, IVF and pgvector SQL
    body: |         # Markdown: dense tables, commands, formulas
refs:               # 2-5 authoritative references for the whole module
  - title: pgvector README
    url: https://github.com/pgvector/pgvector
quiz:               # 10-15 questions; see §4.4. Must include >=2 multi, >=1 order, >=1 match, >=2 short
  - ...
review:             # modules that close with a review (M1, M2, M4, M5, M7, M8, M10, M11, M13, M14)
  id: m04-review
  title: Review — embeddings and vector search
  minutes: 60
  spoken:           # the 10-minute spoken answer
    prompt: Explain to an interviewer how you would choose between pgvector and Qdrant ...
    points: [ ... 4-7 points a strong answer covers ... ]
    model_answer: |
  focus: |          # what to revisit if weak (links by lesson id: [4.3](#/learn/m04/l3))
checkpoint:         # instead of review in M3, M6, M9, M12, M15
  id: m06-checkpoint
  title: Phase 2 checkpoint
  minutes: 60
  test_minutes: 15
  practical:
    title: Fix a planted RAG failure
    minutes: 45
    brief: |        # the situation, Markdown
    tasks: [ ... ]
    success: [ ... ] # success criteria (self-check list)
    model_answer: |
    lab_dir: labs/m06-checkpoint     # optional, created by the lab builder
```

The app generates the mixed quiz for reviews/checkpoints from this and earlier modules'
quizzes (weighted to weak areas), plus due flashcards and the weakest topic.

### 4.2 Lesson (`mNN/lK.yaml`) — all parts required, in this order

```yaml
id: m04-l3                 # must match file: m04/l3.yaml
num: "4.3"
title: Nearest-neighbour search
minutes: 60                # 45-60
label: Core                # Core | High priority | Good to know
prereqs: [m04-l1]          # lesson ids (may be empty)
summary: One line used in lists and search.
simple: |                  # 1. "In simple words": 2-4 sentences, no jargon
analogy:                   # 2. "Real-world analogy"
  text: |                  #    one short paragraph
  limit: |                 #    one sentence: where the analogy stops being accurate
how: |                     # 3. "How it works": precise; 700-1,500 words; ### subheadings;
                           #    embed diagrams with {{diagram:<id>}} and widgets with {{widget:<id>}}
                           #    on their own line
diagrams:                  #    optional but expected wherever a picture helps (see §7)
  - id: hnsw-layers
    ...
example:                   # 4. "Worked example"
  intro: |                 #    what we are about to run and why
  tabs:                    #    one or more variants (e.g. NumPy | pgvector, or Windows | macOS)
    - id: exact-topk       #    unique within lesson
      label: NumPy
      lang: python
      file: exact_topk.py  #    file name used when running/downloading (optional)
      run: python          #    python | shell | sql | java | none   (see §6)
      services: []         #    any of: ollama, pg, qdrant
      deterministic: true  #    false when output comes from a model or timing
      timeout: 120
      files:               #    optional extra files written next to the code before running
        - name: faq.jsonl
          content: |
      code: |
  after: |                 #    explanation of the real output (refer to numbers that are stable)
tryit:                     # 5. "Try it": 1-3 active tasks (see §4.5); learner commits before reveal
  - ...
mistakes:                  # 6. "Common mistakes": 3-6 items
  - mistake: Normalising query vectors but not document vectors.
    fix: Normalise both, or use cosine distance in the index.
production: |              # 7. "In production": trade-offs, performance, cost, security (200-400 words)
deeper: |                  # 8. "Go deeper" (optional content, but the field is required; collapsed in the app)
interview:                 # 9. "Say this in the interview"
  answer: |                #    30-45 seconds spoken: 80-130 words, first person, crisp
  followups:               #    exactly 2
    - q: ...
      a: ...
    - q: ...
      a: ...
recall:                    # 10. "Quick recall"
  line: One sentence to remember.
  cards:                   #     2-4 flashcards; they join the deck when the lesson is completed
    - front: ...
      back: ...
quick:                     # 11. three quick questions shown at the end (types: single | multi | short)
  - ...
refs:                      # 12. "Official references": 1-3 primary sources
  - title: ...
    url: https://...
```

Length guide for a 60-minute session: about 2,000-3,000 words across all parts. The
reader is a Java/SQL developer with basic Python and academic ML (see A3). Explain new
Python idioms briefly when you use them.

### 4.3 Lab page (`mNN/lab1.yaml`) — written by lab builders

```yaml
id: m05-lab1
num: Lab 5
title: Pravah Mitra v0
project: P2                 # P1 | P2 | P3 | P4 | null
minutes: 60
dir: labs/m05-pravah-mitra-v0
goal: |
done_when: |                # the acceptance condition from the syllabus
cost: |                     # expected token use and cost; local by default
setup: |                    # Markdown with exact commands; OS tabs only where commands differ
steps:                      # numbered steps with exact commands
  - title: ...
    body: |
expected_output: |          # copied from expected-output.txt (real)
verify: |                   # how to run verify.sh / verify.ps1 and what PASS looks like
troubleshooting:            # the three most likely failures
  - problem: ...
    fix: ...
cleanup: |                  # with cost warnings for anything in the cloud
reflection: One question.
checklist: [ ... ]          # acceptance checklist items the learner ticks
```

### 4.4 Quiz questions (module `quiz`, lesson `quick`, interview practice, certification)

Every option has a `why`. Types:

```yaml
- id: m04-q01
  type: single
  q: Which index setting trades recall for latency at query time?
  options:
    - text: "`ef_search`"
      why: Correct. It sets the size of the candidate list during search.
    - text: "`M`"
      why: Build-time graph degree; changing it needs a rebuild.
  answer: 0
- id: m04-q02
  type: multi
  q: ...
  options: [ {text, why}, ... ]
  answer: [0, 2]
- id: m04-q03
  type: order
  q: Put the RAG ingestion steps in order.
  items: [Parse, Clean, Chunk, Embed, Index]   # correct order; the app shuffles
  why: ...
- id: m04-q04
  type: match
  q: Match the metric to what it measures.
  pairs:
    - {left: recall@k, right: Share of relevant items found in the top k}
  why: ...
- id: m04-q05
  type: short
  q: Name the pgvector index type built from a multi-layer proximity graph.
  accept: [hnsw, "hierarchical navigable small world"]   # case/space/punctuation-insensitive
  why: ...
```

Lesson `quick` questions use ids `mNN-lK-k1..k3`; module quiz ids `mNN-qNN`.

### 4.5 Try-it tasks (`tryit` items)

All have `id` (unique in lesson), `type`, `prompt` (Markdown) and `reveal` (Markdown
explanation or model answer). The learner must commit an answer before the reveal.

| type | extra fields | auto-checked |
|---|---|---|
| `predict` | `code?`, then either `options`+`answer` or `accept` | yes |
| `choose` | `options` (each with `why`) + `answer` | yes |
| `fill` | `code` with `____` blanks, `blanks: [[accepted...], ...]` | yes |
| `fixbug` | `code` (buggy), `options`+`answer` (which fix) or `accept`, `solution` (code) | yes |
| `order` | `items` (correct order) | yes |
| `command` | `accept` (strings; `re:` prefix = regex) | yes |
| `numeric` | `answer` (number), `tolerance` (relative, e.g. 0.05) or `abs_tol`, `unit?` | yes |
| `selfcheck` | `checklist` (3-6 items), `model_answer` | no — shown as "Self-checked" |
| `python` | `starter`, `tests` (plain `assert` lines), `solution`, `file` | real run via Pyodide on demand, or offline via downloaded script + pytest |

Prefer auto-checkable tasks. Use `selfcheck` for designs and spoken answers. Use `python`
only for small pure-Python tasks (BPE merge step, cosine top-k, BM25, RRF, chunker,
Pydantic repair): the runner executes `solution` + `tests` to prove the task is solvable.

### 4.6 Interview bank (`interview/questions-*.yaml`)

```yaml
questions:
  - id: iq-rag-07                # iq-<category>-NN, unique
    category: rag                # fundamentals | apis-prompting | embeddings | rag | agents | evals |
                                 # safety | finetuning | serving | observability | java |
                                 # system-design | behavioural
    type: debugging              # concept | debugging | design | coding | behavioural
    difficulty: 2                # 1 easy, 2 medium, 3 hard
    frequency: very common       # very common | common | sometimes | rare (from recent reports)
    must: 17                     # only for the 36 must-include questions (A10), 1-36
    modules: [m05, m06]
    q: Your RAG assistant gives a wrong answer. Debug it step by step.
    answer: |                    # model answer, Markdown, 120-300 words (designs longer)
    why: |                       # why this answer works (what the interviewer is checking)
    followups:                   # exactly 2
      - {q: ..., a: ...}
      - {q: ..., a: ...}
    evidence: optional note on where this is asked (report/source), no copied text
```

Category counts (A10) are minimums: fundamentals 24, apis-prompting 18, embeddings 14, rag 28,
agents 24, evals 14, safety 16, finetuning 12, serving 14, observability 10, java 6,
system-design 10, behavioural 10 (total ≥ 200).

### 4.7 Other interview files

- `interview/drills.yaml` → `drills: [{id, title, minutes, modules, scenario, evidence, questions: [{q: ...}], root_cause, fix, prevention, model_answer}]` (timed scenario and troubleshooting drills, A10).
- `interview/designs.yaml` → `designs: [{id, title, minutes: 45, prompt, clarify: [...], estimates, architecture, diagram (AUTHORING §7 spec, optional), deep_dive, safety_cost_ops, followups: [{q,a}], rubric_notes}]` and `coding: [{id, title, minutes: 30, prompt, starter, tests, solution, explain}]` (Python; `solution` + `tests` must pass when run together).
- `interview/mocks.yaml` → `formats: [{id, title, minutes, structure: [{label, minutes}], instructions, pool: [...]}]`, `rubric: {pass_rule, dimensions: [{id, label, anchors: {"1": ..., "2": ..., "3": ..., "4": ...}}]}`, `star: [{id, project, theme, prompt, hints: [...]}]`.
- `interview/certification.yaml` → `aipc01: {title, status, overview, domains: [{name, weight, lessons: [...], aws_services: [...]}], booking, practice: [30 questions in §4.4 format, ids aip-q01..aip-q30]}`. Practice questions are labelled "Practice, not official" by the app.

### 4.8 Reference and projects

- `reference/glossary.yaml` → `terms: [{term, aliases: [US spellings, abbreviations], def, lesson?: m04-l3, see?: [...]}]` (≥ 120 terms).
- `reference/commands.yaml` → `groups: [{id, title, items: [{cmd, what, lang, os?: linux|macos|windows|all}]}]`.
- `reference/checklists.yaml` → `checklists: [{id, title, intro, printable: true, sections: [{title, items: [...]}]}]` (design-review checklist, launch checklist).
- `projects/pN.yaml` → `{id: P2, title, modules, problem, features, stack, milestones: [{id, title, lab, items}], acceptance, stretch, rubric: [{criterion, levels: {"1","2","3","4"}}], readme_template, resume_bullets, publish}`.
- `prompts/<owner>.yaml` → `prompts: [{id: extractor.v3, title, module, lab?, version, purpose, model_key?, template, variables: [...], changelog: [...], tests}]` — every versioned prompt used in the course.

---

## 5. Tokens (never hard-code models, prices, limits or retired names)

Lessons, labs and widgets **never** write a model ID, a price or a rate limit in prose or
code. They use tokens that the build resolves from dated data:

| Token | Renders | Source |
|---|---|---|
| `{{model:openai.balanced}}` | the model ID, linked to the matrix, with its check date | `matrix.yaml` |
| `{{modelname:openai.balanced}}` | the marketing name | `matrix.yaml` |
| `{{price:openai.balanced:input}}` | `USD 1.00 / 1M input tokens` (fields: `input`, `cached_input`, `output`) | `matrix.yaml` |
| `{{ctx:openai.balanced}}` | context window, e.g. `400K tokens` | `matrix.yaml` |
| `{{fact:<key>}}` | a dated fact (value + check date on hover) | `facts/*.yaml`, `mNN/facts.yaml` |
| `{{changed:<id>}}` | inline summary of a retirement/shutdown, linked to "What changed in 2026" | `changed.yaml` |
| `{{owasp:LLM01}}` | `LLM01:2026 Prompt Injection` (also `ASI01`… agentic, `MCP01`… MCP list) | `facts/owasp.yaml` keys `owasp.llm.LLM01`, `owasp.agentic.ASI01`, `owasp.mcp.MCP01` |
| `{{usd:1.25}}` | `USD 1.25 (illustrative)` for hypothetical arithmetic | — |
| `{{diagram:<id>}}`, `{{widget:<id>}}` | block embeds (own line) | lesson / app |

In **code**, tokens are substituted at build time before the example runs, so
`model="{{model:local.small}}"` runs as `model="qwen3.5:4b"`.
Prices and numeric facts work in code too: `{{price:openai.balanced:input}}` becomes the dated
USD price per 1M tokens as a bare number (for example `2`), `{{fact:fx.usd_inr}}` becomes the
fact's `number` field (for example `92.8311`) and `{{usd:1.25}}` becomes `1.25`. So a cost
example writes `PRICE_IN = {{price:openai.balanced:input}}` instead of a literal price.

**Model keys** (values filled by research; local ones are fixed now):

| key | meaning |
|---|---|
| `openai.frontier` (GPT-6.3 Astra), `openai.balanced` (GPT-6.2 Sol), `openai.low` (GPT-6 Luna) | OpenAI tiers (verified 23 Dec 2026) |
| `anthropic.frontier` (Fable 5.2), `anthropic.default` (Opus 5.6, Anthropic's recommended start), `anthropic.balanced` (Sonnet 5.6), `anthropic.low` (Haiku 5.5) | Anthropic tiers |
| `google.frontier` (Gemini Carbon), `google.balanced` (Gemini Helium), `google.low` (Gemini 3.5 Flash-Lite) | Google Gemini tiers |
| `openai.embed` (text-embedding-3-small) | hosted embedding model |
| (no keys for Groq or OpenRouter: describe their free tiers with `{{fact:free.groq}}` / `{{fact:free.openrouter}}`) | |
| `local.small` = `qwen3.5:4b` | Ollama, 8 GB laptops (used for all recordings) |
| `local.tiny` = `qwen3.5:0.8b` | Ollama, fastest, for tests |
| `local.medium` = `gemma4:12b` | Ollama, 16 GB laptops |
| `local.oss` = `gpt-oss:20b` | OpenAI open-weight, needs about 16 GB+ |
| `local.embed` = `embeddinggemma:300m` | Ollama embedding model (768 dims, multilingual) |
| `hf.small` = `Qwen/Qwen3.5-0.8B` | small model for `transformers` on CPU (M1, M12); 752M params, vocab 248,077; loads as `Qwen3_5ForCausalLM` (hybrid gated-DeltaNet + attention layers) in about 16 s |
| `hf.rerank` = `BAAI/bge-reranker-v2-m3` | multilingual cross-encoder reranker (sentence-transformers `CrossEncoder`) |
| `hf.guard` = `protectai/deberta-v3-base-prompt-injection-v2` | open prompt-injection classifier |

Hugging Face downloads go to `/root/.cache/huggingface` (already holds `Qwen/Qwen3.5-0.8B`).

If you need another key, add it to your report; the integrator adds it to the matrix.

**Central fact keys** (filled by research; use them, do not redefine):
`fx.usd_inr`, `openai.apis`, `openai.chat_completions`, `openai.structured`,
`openai.cache`, `anthropic.structured`, `anthropic.cache.ttl`, `anthropic.cache.pricing`,
`google.cache`, `google.structured`, `google.interactions`, `batch.openai`,
`batch.anthropic`, `batch.google`, `free.gemini.flash`, `free.gemini.flashlite`,
`free.gemini.datause`, `free.groq`, `free.openrouter`, `cloudrun.free`, `hf.spaces`,
`kaggle.gpu`, `colab.gpu`, `ver.python`, `ver.python.next`, `ver.uv`, `ver.ollama`,
`ver.llamacpp`, `ver.pgvector`, `ver.postgres`, `ver.qdrant`, `ver.mcp.spec`,
`ver.mcp.python`, `ver.a2a`, `ver.langgraph`, `ver.openai_agents`, `ver.pydantic_ai`,
`ver.google_adk`, `ver.ms_agent_framework`, `ver.crewai`, `ver.llamaindex`,
`ver.pydantic`, `ver.fastapi`, `ver.ragas`, `ver.promptfoo`, `ver.deepeval`,
`ver.inspect_ai`, `ver.phoenix`, `ver.langfuse`, `ver.transformers`, `ver.peft`,
`ver.trl`, `ver.unsloth`, `ver.vllm`, `ver.otel_genai`, `ver.spring_ai`,
`ver.spring_boot`, `ver.langchain4j`, `ver.jdk`, `ver.testcontainers`, `ver.node_lts`,
`ver.torch`, `ver.sentence_transformers`, `pgvector.defaults`, `otel.genai.status`,
`mcp.governance`, `promptfoo.status`, `langfuse.v3_eol`, `euai.art50`, `euai.highrisk`,
`dpdp.rules`, `aws.aipc01`.

Module facts: put anything else (with source and check date) in `mNN/facts.yaml`:

```yaml
- key: m08.inspector.cmd          # must start with your module id
  value: "npx @modelcontextprotocol/inspector"
  source: https://modelcontextprotocol.io/docs/tools/inspector
  checked: 2026-12-23
  status: verified                # verified (official page) | secondary (marked as such) | sandbox (run here)
  note: optional
```

**Retired names** (for example `gpt-4o`, `gpt-4o-mini`, `gpt-4.1`, the Assistants API,
GitHub Models, Agent Builder, hosted OpenAI Evals, OpenAI self-serve fine-tuning) may appear
**only** in `changed.yaml`. Elsewhere use `{{changed:<id>}}` (ids: `openai-assistants`,
`openai-evals`, `openai-agent-builder`, `openai-prompt-objects`, `openai-finetuning`,
`openai-gpt4o-shutdown`, `github-models`, `hf-docker-spaces`, `langfuse-v3`). The
validator fails the build otherwise.

---

## 6. Worked examples must be real

- Every `example.tabs[*]` with `run` other than `none` is executed by
  `tools/run_examples.py`, which stores the real output in
  `research/example-outputs/<lesson-id>--<tab-id>.json`. The app shows that output under the
  code with "Ran on <date> · <environment>" (and model + parameters for model calls).
  **Do not paste outputs into YAML.** Run:
  `/root/.cache/venvs/course/bin/python tools/run_examples.py --module m04 --update`
  then read the outputs and write the `after:` text to match them.
- `run: python` runs the code with the course venv in a fresh temp dir; `labs/data/pravah`
  is reachable as `./data` (symlink). `run: shell` runs `bash -e`. `run: sql` runs the code
  with `psql -X -v ON_ERROR_STOP=1` on a fresh pgvector database. `run: java` runs
  `java <file>.java` (JDK 25 single-file programs).
- Model calls: use the local models through Ollama (`services: [ollama]`), set
  `deterministic: false`, pass `temperature: 0` and a `seed`, keep outputs short, and set
  `model:` (a matrix key) and `params:` on the tab so the label is accurate:
  ```yaml
  model: local.small
  params: {temperature: 0, seed: 7, think: false}
  ```
  The OpenAI and Anthropic SDK examples can run for real against Ollama's compatible
  endpoints; say so in `intro`/`after` ("run here against a local model through Ollama's
  OpenAI-compatible endpoint; with a hosted key you change only `base_url` and `model`").
- `run: none` requires `reason:` (for example "needs a Gemini API key", "needs an NVIDIA GPU",
  "Windows-only command"). The app labels it **Illustrative (not run)**. Use it only when
  running is impossible here.
- Keep outputs under about 40 lines. Print what teaches; avoid timings unless the point is
  timing (then `deterministic: false`).
- **Self-contained examples.** While the shared dataset in `labs/data/pravah/` is being written,
  lesson examples must carry their own small data (inline in `code`, or in `files:`). Keep the
  data consistent with §10.
- **Memory.** Every `with-ollama` call starts its own server and loads the model (about 3.5 GB
  for `local.small`, 1.5 GB for `local.tiny`) and many agents share 30 GB of RAM. Use
  `local.tiny` where quality does not matter, run all model examples of a module in one
  `run_examples.py` call, and if a run is killed (exit 137) or times out, wait a minute and retry.
- Python examples run with the course venv; packages not installed there are not available
  to the learner's offline path either, so list extra packages in the example's `intro`.

---

## 7. Diagrams (inline SVG generated by the app)

Each diagram needs `id`, `title`, `alt` (a full text description for screen readers) and
`type`. The app draws it with theme colours and the course motif, and keeps it readable at
320 px (flows switch to vertical on narrow screens).

```yaml
- id: rag-baseline
  title: The baseline RAG pipeline
  alt: The question is embedded, the vector store returns the top five chunks, ...
  type: flow                 # flow | sequence | stack | bars | grid | timeline | svg
  direction: lr              # lr | tb
  nodes:
    - {id: q, label: Question, icon: user}
    - {id: emb, label: Embed query, icon: model, sub: local.embed}
    - {id: vs, label: pgvector, icon: db}
    - {id: llm, label: Generate, icon: model}
  edges:
    - {from: q, to: emb}
    - {from: emb, to: vs, label: top-k}
    - {from: llm, to: q, label: tokens, style: dashed}   # dashed = streamed tokens
```

- `icon`: `doc` (stacked sheets), `db` (vector store: dotted-grid cylinder), `sql`
  (relational database), `tool` (wrench in a box), `guard` (shield), `agent` (looped arrow),
  `model` (token tiles), `user`, `api`, `cache`, `queue`, `code`, `chart`, `lock`, `gpu`,
  `browser`, `mail`, `check`, `none`.
- Edge `style`: `solid` (call, default), `dashed` (streamed tokens), `dotted` (async/optional).
  Optional `tone: warn` marks an attack or failure path.
- `sequence`: `actors: [{id, label, icon}]`, `steps: [{from, to, label, style?, note?}]`.
- `stack`: `layers: [{label, sub?, tone?: accent|muted|warn|ok}]` (top to bottom).
- `bars`: `unit`, `bars: [{label, value, note?}]` (horizontal bars; values must be real).
- `grid`: `rows: [...]`, `cols: [...]`, `values: [[...]]` (0-1), `caption` (heatmap).
- `timeline`: `unit`, `lanes: [{label, segments: [{from, to, label, tone?}]}]` (Gantt).
- `svg`: `svg: |` raw `<svg viewBox=...>` using only `currentColor` and CSS variables
  `var(--fg)`, `var(--muted)`, `var(--accent)`, `var(--accent-soft)`, `var(--surface)`,
  `var(--border)`, `var(--warn)`, `var(--ok)`; text at least 12px; include `<title>`.

---

## 8. Widgets (interactive, built by lab builders)

Embed with `{{widget:<id>}}` on its own line in `how` (or a lab page). Ids:
`tokeniser` (1.1), `sampling` (1.4), `embedmap` (4.1), `chunking` (5.3), `ragstep` (6.1),
`injection` (11.2), `tracer` (9.5), `scorecard` (10.4), `costcalc` (2.5, 12.7),
`gpucalc` (12.3, 12.5). Widgets also appear under Practice → Simulators.

---

## 9. Style

- **British/Indian English** in prose: practise (verb), practice (noun), optimise, behaviour,
  colour, analyse, centre, licence (noun), tokeniser, programme only for TV. Code and API
  names stay as they are (`normalize`, `color`). The glossary carries US aliases for search.
- Plain English: short sentences, one idea per paragraph, every term defined at first use,
  no filler, no hype, no "delve/leverage/robust/landscape/pivotal". Mark simplifications with
  `> [!SIMPLIFIED]`.
- Voice: a staff AI engineer in a design review. Precise about mechanisms; honest about what
  is unsolved (prompt injection, judge bias, hallucination); always tie choices to cost,
  latency and risk. Measure before claiming.
- Never claim anything about a real company's internal systems. Real products and APIs are
  fine when you describe their public documentation.
- Original writing only: no copied text from courses, books or docs; link instead.
- No placeholders: no TODO, TBD, lorem ipsum, "coming soon", "[insert", stub lessons.

---

## 10. The running scenario (keep every detail consistent)

**Pravah Electric** — a fictional electric-scooter maker from Pune. Assistant: **Pravah Mitra**.

- Service centres (code): Baner `PNQ-BNR` and Hadapsar `PNQ-HDP` (Pune); HSR Layout `BLR-HSR`
  and Whitefield `BLR-WFD` (Bengaluru); Gachibowli `HYD-GCB` and Kondapur `HYD-KDP` (Hyderabad).
- Scooters: **Swift** and **Swift Pro**. Dashboard error codes `E-01` to `E-40`. Anchors:
  `E-01` battery over-temperature (charging paused); `E-04` charger not detected;
  `E-07` motor controller over-current; `E-12` throttle sensor fault;
  `E-17` water ingress detected at the charging port or battery connector (the monsoon story);
  `E-22` brake sensor fault (regenerative braking disabled); `E-31` battery cell imbalance;
  `E-40` firmware (OTA) update failed. The full list lives in `labs/data/pravah/error-codes.jsonl`.
- IDs: booking `PRV-PNQ-2027-004512` (city code PNQ, BLR, HYD); vehicle `PRVSW25A0001234`
  (`SW` Swift, `SP` Swift Pro, `25` model year); registration numbers in a clearly fictional
  series: `MH12ZZ0042`, `KA03ZZ0917`, `TG07ZZ0311`.
- Prices (illustrative, ₹, GST included): periodic service ₹899; battery health check ₹299;
  brake pads ₹650 (Swift) / ₹750 (Swift Pro); portable charger ₹4,500; roadside call-out
  ₹499 (free within city limits during warranty).
- Warranty: current policy **v2, effective 1 April 2026**: battery 3 years or 30,000 km (Swift),
  5 years or 50,000 km (Swift Pro); water damage covered only when E-17 was reported within
  48 hours and the vehicle was not submerged above the floorboard. The superseded **v1
  (2025)** gave both models 3 years or 30,000 km and had no E-17 clause — the source of wrong
  answers in M6.
- Payments: **PaySetu**, a fictional UPI provider sandbox.
- Customers (anchor records, identical everywhere):

  | Customer | id | Centre | Model | Vehicle ID | Registration | Phone (fictional) |
  |---|---|---|---|---|---|---|
  | Kavya Joshi | `CUS-0001` | Baner `PNQ-BNR` | Swift Pro | `PRVSP25A0000871` | `MH12ZZ0042` | `+91 98765 40001` |
  | Arjun Rao | `CUS-0002` | Whitefield `BLR-WFD` | Swift | `PRVSW25A0001234` | `KA03ZZ0917` | `+91 98765 40002` |
  | Farhan Ali | `CUS-0003` | Kondapur `HYD-KDP` | Swift Pro | `PRVSP25A0002210` | `TG07ZZ0311` | `+91 98765 40003` |

  Kavya owns booking `PRV-PNQ-2027-004512` (periodic service, Baner). Other customers use ids
  `CUS-0004` onwards. Email domains: `example.com` / `example.in` only.
  Staff: service advisers at each centre; the Java service-desk team joins in M14.
- Story beats: M3 monsoon water-ingress email backlog; M5 assistant launch; M6 wrong answers
  from the superseded warranty; M9 pre-Diwali booking rush; M11 injection planted in a dealer's
  service bulletin; M12 cost spike during a festive advertising weekend; M13 production launch;
  M14 the Java service-desk team joins.
- Policies and prices are illustrative course documents, never real products or law.

---

## 11. Validate before you finish

```bash
cd /projects/sandbox/Action-Plan
/root/.cache/venvs/course/bin/python tools/validate.py --module m04      # your module
/root/.cache/venvs/course/bin/python tools/run_examples.py --module m04 --update
/root/.cache/venvs/course/bin/python tools/validate.py --module m04 --strict
```

`--strict` also requires every runnable example to have a recorded output. Fix every
error; warnings about spelling are advisory but should be rare.
