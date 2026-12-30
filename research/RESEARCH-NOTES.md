# Research notes

Course: "GenAI Engineering: LLM Apps, RAG and Agents" (`genai-llm-engineering-course.html`, branch
`genai-llm-engineering-course`). Written on 29 December 2026.

This file answers Part B11, steps 1 and 2, of `research/COURSE-PROMPT.md`. It lists each source, its date and what it
changed in the course, and it records every change to the A6 syllabus plan with its reason. It consolidates the
research that earlier agents did between 23 and 29 December 2026; it does not redo it. Every statement traces to a
file in this repository or to a page that such a file names. Where a fact was re-read on 29 December for this file,
the text says "spot check, 29 Dec".

The full source lists stay in the files that recorded them:

| File | Written by | Read on (2026) | What it holds |
|---|---|---|---|
| `research/PROMPT-SOURCES.md` | the course prompt's author | 22 and 23 Dec | the 61 sources behind the prompt, many of them secondary |
| `research/notes/r1-providers.md` | research agent R1 | 25 Dec | providers, free tiers, the model matrix, "What changed in 2026" |
| `research/notes/r2-versions.md` | research agent R2 | 25 Dec | tool versions, defaults and release dates |
| `research/notes/r3-regulation.md` | research agent R3 | 25 Dec | EU AI Act, GDPR, India's DPDP Act and Rules, AWS AIP-C01 |
| `research/notes/r3-jobs-and-interviews.md` | R3 | 25 Dec | 99 dated 2026 postings, Amazon's India postings, interview reports |
| `research/notes/interview-frequency.md` | R3 | 25 Dec (v1) | the "how often asked" labels of the interview bank |
| `labs/*/README.md` | lab builders | 25 to 29 Dec | "Facts relied on" tables and measured results |
| `labs/m09-checkpoint/MODULE-CHANGES.md`, `labs/m12-checkpoint/MODULE-CHANGES.md` | lab builders | 28 and 29 Dec | module text that had to change to match recorded runs |

Contents: 1. How the research was done. 2. The A12 checklist. 3. Sources by group. 4. Facts that differ from the
course prompt. 5. Syllabus and plan changes against A6. 6. What to re-check before publishing. 7. Changes from 29 to
30 December 2026. 8. Changelog.

## 1. How the research was done

### Dates

| Date (2026) | What was checked | Recorded in |
|---|---|---|
| 22 and 23 Dec | Sources for the course prompt itself; the doubtful ones went into A12 for re-checking | `research/PROMPT-SOURCES.md` |
| 23 Dec | Hosted models on the providers' pricing and model pages; the three OWASP lists; Module 1 facts and lab 1; local model entries measured in the sandbox | `src/content/matrix.yaml`, `matrix-local.yaml`, `facts/owasp.yaml`, `m01/facts.yaml` |
| 25 Dec | Every A12 item (R1, R2, R3); the matrix again, with nothing released or repriced since 23 Dec; module facts for M2 to M7; labs 2 to 4 | `facts/providers.yaml`, `facts/versions.yaml`, `facts/regulation.yaml`, `changed.yaml`, `research/notes/*.md`, `m02` to `m07/facts.yaml` |
| 27 Dec | Module facts for M8 to M15; refreshed versions: MCP Inspector 2.21.0 and CrewAI 1.15.55 (commit e9f845b0), FastAPI 0.169.1 and Langfuse 4.106.0 (commit 3ca85912); labs 5, 7 and 8 | `m08` to `m15/facts.yaml`, `facts/versions.yaml`, lab READMEs |
| 28 Dec | Facts and measurements for labs 6, 9, 10 and 11 and the Phase 2 and 3 checkpoints | lab READMEs |
| 29 Dec | AIP-C01 in-scope services; lab 11's B6 build; lab 12a; lab 14 and the Phase 4 checkpoint (both written, not yet committed); the spot checks in section 6 | `facts/regulation.yaml`, lab READMEs, this file |

### Rules

- **Official pages win over the course prompt** (`docs/AGENT-BRIEF.md`). Where an official page contradicts the
  prompt, the course follows the page, and section 4 lists the difference.
- **Every fact has a status.** `verified` means an official page or registry; `secondary` means no official figure
  exists and the app marks the fact as secondary; `sandbox` means measured in the build environment (Linux, 8 shared
  CPU cores, no GPU, no Docker, no hosted API keys).
- **Check dates are kept.** Facts checked on 23, 25, 27 or 28 December stay valid unless an official page now says
  otherwise. A fact checked on 29 December carries `checked: 2026-12-29`.
- **Methods.** `web_fetch` on official pages; registries (PyPI JSON, the npm registry, Maven Central metadata, the
  GitHub releases API); `curl` from the same official URL where `web_fetch` was blocked (the EUR-Lex GDPR text, the
  European Parliament Legislative Train, AWS's price table); `pypdf` for PDFs (MeitY, EDPB); the public job-board APIs
  of Greenhouse, Lever, Ashby and SmartRecruiters, and Amazon's job-search API, for postings.

### Where the facts live

| File | Entries | Checked (2026) | Status |
|---|---|---|---|
| `src/content/matrix.yaml` | 11 hosted models (OpenAI, Anthropic, Google) | 23 Dec, re-checked 25 Dec | all verified |
| `src/content/matrix-local.yaml` | 8 local and Hugging Face models | 23 and 25 Dec | 2 verified, 4 sandbox, 2 secondary |
| `src/content/changed.yaml` | 23 "What changed in 2026" entries | 25 Dec | 22 verified, 1 secondary (Kaggle's P100) |
| `src/content/facts/providers.yaml` | 63 facts | 25 Dec | 61 verified, 2 secondary |
| `src/content/facts/versions.yaml` | 67 facts | 25 Dec (4 refreshed on 27 Dec) | all verified |
| `src/content/facts/owasp.yaml` | 35 facts | 23 Dec | all verified |
| `src/content/facts/regulation.yaml` | 32 facts | 25 Dec (1 added on 29 Dec) | 31 verified, 1 secondary |
| `src/content/mNN/facts.yaml` (15 files) | 393 facts | 23 to 29 Dec | 350 verified, 34 sandbox, 9 secondary |

In all, 590 facts: 544 verified, 34 sandbox and 12 secondary. By check date: 42 on 23 December, 345 on 25 December,
200 on 27 December and 3 on 29 December.

### How the app shows them

- Lessons, labs and widgets never write a model ID, price, limit or retired name. They use tokens that the build
  resolves from the files above (`docs/AUTHORING.md` §5): `{{model:…}}`, `{{price:…}}`, `{{ctx:…}}`, `{{fact:…}}`,
  `{{changed:…}}` and `{{owasp:…}}`. In prose a token shows the value, with its check date on hover. In code it
  becomes the bare value, so a cost example computes with the dated price.
- `tools/validate.py` fails the build on a model ID that is missing from the matrix and on a retired name (for
  example the Assistants API or GitHub Models) anywhere outside `changed.yaml`.
- The **Versions & sources** page (Settings, then "Open Versions & sources"; route `#/settings/sources`) is built by
  `build_sources()` in `tools/build.py`. Its groups are: Facts (every fact with its value, check date, status badge
  and source link), Model matrix, What changed in 2026, References for each module (module and lesson references),
  and Research notes (up to 200 URLs from each `research/notes/*.md`). A filter box searches every row.
- Two limits of that page: rows in the References and Research notes groups show `facts_dated` from
  `src/content/course.yaml` (23 December 2026) as their check date, not the day each page was read; and this file
  sits in `research/`, not `research/notes/`, so its URLs are not listed there.

## 2. The A12 checklist

A12 lists 15 things the prompt told the builders to re-check. All 15 were checked on official pages; items 4, 11
and 15 still rest partly on secondary sources, which the app marks.

| # | A12 item | Result | Checked (2026) |
|---|---|---|---|
| 1 | Model families, IDs, context windows, prices, deprecations | Confirmed; three session-1 matrix errors corrected; `gpt-4.1-mini` added to the January shutdown | 23 and 25 Dec; shutdown table spot check 29 Dec |
| 2 | OpenAI platform status | Confirmed; Chat Completions has a tool-calling limit the prompt omits | 25 Dec |
| 3 | Per-provider structured outputs, caching, batch, Gemini APIs | Confirmed; caching differs from the prompt at all three providers | 25 Dec |
| 4 | Free tiers, data use, Cloud Run, Hugging Face | Differs for Groq, Cloud Run's units and Hugging Face; Gemini limits stay secondary | 25 Dec |
| 5 | Ollama version and laptop models | 0.40.25 on 19 Dec confirmed; 0.40.26 is newer; Gemma 4 licence corrected | 25 Dec; spot check 29 Dec |
| 6 | MCP revision, Python SDK, Inspector, A2A | Confirmed; next revision dated; deprecations in 2026-07-28 added | 25 and 27 Dec; spot check 29 Dec |
| 7 | Agent frameworks | Newer versions than the prompt; no breaking change in LangGraph 1.x | 25 and 27 Dec; spot check 29 Dec |
| 8 | OWASP lists | Confirmed: LLM03 is Excessive Agency and LLM08 Hidden Context Exposure | 23 Dec |
| 9 | OpenTelemetry GenAI conventions | Confirmed; Phoenix ingest tested in the sandbox, Langfuse not | 25 and 27 Dec |
| 10 | Eval and observability tools | Confirmed; Langfuse v3 end date now on an official page | 25 and 27 Dec |
| 11 | Tuning, serving and free GPUs | Regression partly fixed; vLLM 0.36.0 since 25 Dec; Kaggle's P100 date secondary | 25 and 27 Dec; spot check 29 Dec |
| 12 | pgvector, PostgreSQL, Qdrant | Confirmed | 25 Dec |
| 13 | Spring AI and LangChain4j | Confirmed; LangChain4j 1.25.1 released on 28 Dec | 25, 27 and 29 Dec |
| 14 | Python support | Confirmed; 3.13 is now security-only | 25 Dec |
| 15 | Regulation and AIP-C01 | Confirmed, with dates the prompt does not give | 25 and 29 Dec |

### A12.1 Model families, IDs, context windows, prices and deprecations

- **Prompt:** the GPT-6 family (GPT-6.3 Astra from 11 December 2026); Claude Opus 5.6 and Sonnet 5.6 (21 December
  2026; USD 4 and 20, and 2 and 10, per million input and output tokens); Gemini 4 Carbon (generally available since
  November 2026) and Gemini Helium (18 December 2026); `gpt-4o`, `gpt-4o-mini` and `gpt-4.1` shut down on 14 January
  2027.
- **Official:** the matrix holds 11 hosted entries, checked on 23 December and again on 25 December, when R1 found
  nothing released or repriced in between (newest entries: OpenAI 21 Dec, Anthropic 22 Dec, Google 18 Dec). Prices in
  USD per million input, cached input and output tokens: GPT-6.3 Astra 8, 0.40 and 40; GPT-6.2 Sol 2, 0.10 and 10;
  GPT-6 Luna 0.10, 0.01 and 0.50; Claude Fable 5.2 8, 0.20 and 40; Opus 5.6 4, 0.20 and 20; Sonnet 5.6 2, 0.10 and 10;
  Haiku 5.5 0.10, 0.01 and 0.50; Gemini Carbon 4, 0.20 and 20; Gemini Helium 1.50, 0.075 and 7.50; Gemini 3.5
  Flash-Lite 0.30, 0.03 and 2.50; `text-embedding-3-small` 0.02. Anthropic's release notes (spot check, 29 Dec) still
  show Opus 5.6 and Sonnet 5.6 on 21 December at those prices; Google's release notes (spot check, 29 Dec) show Helium
  generally available on 18 December on the free and paid tiers, and `gemini-4-argon` routed to `gemini-4-carbon`
  from 15 December. OpenAI's deprecations page (spot check, 29 Dec) lists `gpt-4o`, `gpt-4o-mini`, `gpt-4.1` and also
  `gpt-4.1-mini` for 14 January 2027, notice 14 October 2026, replacement `gpt-6-luna`; the GPT-5 and o3 families shut
  down on 11 December 2026. The month in which Carbon became generally available was not recorded separately; R1
  noted Carbon's standard pricing from 1 December.
- **Corrections to the session-1 matrix (25 Dec):** GPT-6.3 Astra has no Flex tier (the matrix had said "Flex also
  50%"); `text-embedding-3-small` takes 8,192 input tokens, not 8,191; Gemini 3.5 Flash-Lite has a 1,048,576-token
  input limit, 65,536 output tokens and a cached-input price of USD 0.03.
- **Not in the prompt:** Anthropic's top tier is Claude Fable 5.2 (`anthropic.frontier`) and its recommended starting
  model is Opus 5.6 (`anthropic.default`); Claude models carry retirement dates "not sooner than" 7 October to
  21 December 2027.
- **Course handling:** one dated matrix; lessons use `{{model:}}` and `{{price:}}`; retired IDs appear only in
  `changed.yaml` (`openai-gpt4o-shutdown`, `openai-gpt5-o3-shutdown`, `gemini-25-routing`).
- **Sources:** https://developers.openai.com/api/docs/pricing, https://developers.openai.com/api/docs/deprecations,
  https://developers.openai.com/api/docs/models/gpt-6.3-astra, https://platform.claude.com/docs/en/about-claude/pricing,
  https://platform.claude.com/docs/en/about-claude/models/overview,
  https://platform.claude.com/docs/en/release-notes/overview, https://aistudio.google.com/docs/pricing,
  https://aistudio.google.com/docs/changelog.

### A12.2 OpenAI platform status

- **Prompt:** Responses and Conversations as the default APIs; Chat Completions support; Assistants API shut down
  26 August 2026; hosted Evals, Agent Builder and prompt objects shut down 30 November 2026; self-serve fine-tuning shut
  down 15 December 2026.
- **Official (25 Dec):** all confirmed. The migration guide says "While Chat Completions remains supported, Responses
  is recommended for all new projects". Notice dates: Assistants 26 August 2025; `/v1/prompts`, Evals and Agent
  Builder 3 June 2026; fine-tuning 7 May 2026, after which `/v1/fine_tuning` returns 410.
- **Differs:** on the current GPT-6 models, Chat Completions can call tools only at reasoning effort `none`, which only
  GPT-6 Luna accepts, so tool calling, built-in tools and reasoning summaries need the Responses API. A separate Agents
  API has been in public beta since 10 September 2026.
- **Course handling:** `openai.apis` and `openai.chat_completions` in lesson 2.3; lab 2's `llmkit` calls the Responses
  API; the shutdowns appear only through `{{changed:openai-assistants}}`, `openai-evals`, `openai-agent-builder`,
  `openai-prompt-objects` and `openai-finetuning`.
- **Sources:** https://developers.openai.com/api/docs/guides/migrate-to-responses,
  https://developers.openai.com/api/docs/guides/conversation-state, https://developers.openai.com/api/docs/guides/reasoning,
  https://developers.openai.com/api/docs/assistants/migration, https://developers.openai.com/api/docs/deprecations.

### A12.3 Per-provider features

- **Structured outputs (confirmed, 25 Dec).** OpenAI's strict mode in `text.format`, `response_format` or a function
  tool needs every property in `required` and `additionalProperties: false`, and rejects `allOf`, `not` and
  `if`/`then`/`else`; JSON mode needs the word "JSON" in the context. Anthropic's JSON outputs
  (`output_config.format`) and strict tool use compile the schema into a grammar; models after Claude 5.5 can stop with
  the new reason `schema_enforcement_failed` (21 Dec). Gemini takes `response_format` in the Interactions API or
  `response_mime_type` plus `response_json_schema` in `generateContent`, and enforces only a subset.
- **Caching (differs, see section 4).** OpenAI caches automatically from 1,024 tokens, but on GPT-5.6 and later a
  write costs 1.25x input (30 minutes) or 2.5x (12 hours) and a read 0.1x or 0.05x. Anthropic's lifetimes are 5 minutes
  or 1 hour, with writes at 1.25x or 2x, reads at 0.1x (0.05x on Opus 5.6 and Sonnet 5.6, 0.025x on Fable 5.2), a
  512-token minimum and an automatic mode since 19 February 2026. Gemini 4 caches only implicitly (prefixes of at least
  4,096 tokens, 95% off); explicit caches exist only for Gemini 3 and 2.5 through `generateContent`; Gemini 4 cache
  writes cost 1.25x input from 12 January 2027.
- **Batch (confirmed).** 50% off at all three. OpenAI: 24 hours, up to 50,000 requests or 200 MB, one model per file.
  Anthropic: up to 100,000 requests or 256 MB, most batches within an hour, expiry after 24 hours. Google: through
  `generateContent` only, 24-hour target, not on the free tier.
- **Gemini APIs.** The Interactions API has been generally available since June 2026 and is Google's recommended
  interface; Google calls `generateContent` legacy but supports it fully.
- **Course handling:** lessons 2.3, 2.5 and 3.3 and the cost calculator read these facts (`openai.structured`,
  `anthropic.structured`, `google.structured`, `openai.cache`, `anthropic.cache.ttl`, `anthropic.cache.pricing`,
  `anthropic.cache.auto`, `google.cache`, `batch.openai`, `batch.anthropic`, `batch.google`, `google.interactions`).
- **Sources:** https://developers.openai.com/api/docs/guides/structured-outputs,
  https://developers.openai.com/api/docs/guides/prompt-caching, https://developers.openai.com/api/docs/guides/batch,
  https://platform.claude.com/docs/en/build-with-claude/structured-outputs,
  https://platform.claude.com/docs/en/build-with-claude/prompt-caching,
  https://platform.claude.com/docs/en/build-with-claude/batch-processing, https://aistudio.google.com/docs/caching,
  https://aistudio.google.com/docs/batch-api, https://aistudio.google.com/docs/interactions-overview.

### A12.4 Free tiers and their data-use terms

- **Gemini (secondary).** Google publishes no free-tier figures; limits show per project in AI Studio. The prompt's
  numbers (5 RPM and 20 RPD on Flash, 15 RPM and 500 RPD on Flash-Lite) remain developer reports from September and
  October 2026, and they refer to Gemini 3.8 Flash and Gemini 3.5 Flash-Lite. On the free tier Google uses prompts and
  responses to improve its products and human reviewers may read them; paid-tier content is not used, and users in the
  EEA, Switzerland and the UK get paid-tier terms (verified).
- **Groq (differs).** The official table lists 10 requests a minute, 100 a day, 8,000 tokens a minute and 200,000 a
  day for its gpt-oss models, labelled "base limits for the Developer plan". The prompt's "about 1,000 RPD" came from a
  secondary tracker.
- **OpenRouter (confirmed).** Free variants: 20 requests a minute and 50 a day, or 1,000 a day after buying at least
  10 credits; a negative balance blocks even free models.
- **Cloud Run (differs).** 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests a month for request-based
  services; the billing account needs a payment method. PROMPT-SOURCES item 52 had swapped the two units.
- **Hugging Face (differs).** Creating a Gradio or a Docker Space needs a paid plan (documented on 21 July 2026; PRO is
  USD 9 a month); Static Spaces stay free, and free personal accounts can host up to two ZeroGPU Gradio Spaces.
- **Course handling:** `free.gemini.flash` and `free.gemini.flashlite` (secondary), `free.gemini.datause`,
  `free.groq` (which tells learners to read their console's Limits page), `free.openrouter`, `cloudrun.free`,
  `hf.spaces` and the changed entry `hf-docker-spaces`; lesson 13.5 deploys to Cloud Run.
- **Sources:** https://aistudio.google.com/docs/rate-limits, https://aistudio.google.com/docs/terms,
  https://www.aifreeapi.com/en/posts/google-gemini-api-free-tier (secondary), https://console.groq.com/docs/rate-limits,
  https://openrouter.ai/docs/api-reference/limits, https://cloud.google.com/run/pricing,
  https://huggingface.co/docs/hub/en/spaces-overview.

### A12.5 Ollama and the laptop models

- **Official (25 Dec):** Ollama 0.40.25 was released on 19 December 2026, as the prompt says; 0.40.26 followed on
  24 December and was still the latest release in a spot check on 29 Dec. For 8 GB laptops: Qwen3.5 4B for chat (3.3 to
  4.0 GB download, Apache 2.0) and EmbeddingGemma 300M for embeddings (622 MB, Gemma licence). For 16 GB: Gemma 4 12B
  (7.7 to 8.0 GB, 256K context, Apache 2.0). gpt-oss 20B (14 GB, 128K, Apache 2.0) needs a larger machine.
- **Differs:** `matrix-local.yaml` had Gemma 4 under "Gemma licence terms"; the Hugging Face licence tags say Apache
  2.0, so R2 corrected it. Ollama's pages give no RAM guidance, so the 8 GB and 16 GB split is the course's judgement
  from download sizes.
- **Course handling:** every recording used Ollama 0.40.25, the sandbox's version; `ver.ollama` names 0.40.26; lab 10's
  workflow pins 0.40.25; lab Docker files use `ollama/ollama:0.40.26` (labs 4 and 5, M13).
- **Sources:** https://github.com/ollama/ollama/releases, https://ollama.com/library/qwen3.5/tags,
  https://ollama.com/library/gemma4/tags, https://huggingface.co/api/models?author=google&search=gemma-4.

### A12.6 MCP, its Python SDK, MCP Inspector and A2A

- **Revision (confirmed).** The current revision is 2026-07-28 (versioning page, spot check 29 Dec). Revisions ship
  every six months, generally on the last Tuesday of March and September (SEP-3398); the next is targeted for 30 March
  2027, replacing an earlier December 2026 target.
- **What 2026-07-28 changed:** a stateless core (no `initialize` handshake, no `Mcp-Session-Id`), a mandatory
  `server/discover`, multi round-trip requests instead of server-initiated requests, Tasks moved to the official
  extension `io.modelcontextprotocol/tasks`, and extensions in general. It deprecates Roots, Sampling, protocol Logging,
  the old HTTP+SSE transport and OAuth Dynamic Client Registration; deprecated features stay for at least twelve months.
- **Python SDK (confirmed).** The SDK is on its v2 line (2.0.0 on 28 July 2026); 2.4.1 was released on 23 December 2026
  and was still the latest in a spot check on 29 Dec. Servers use `MCPServer` from `mcp.server`; transports are stdio,
  Streamable HTTP and SSE; it ships an OAuth client and server-side token verification (`TokenVerifier`,
  `AuthSettings`).
- **MCP Inspector (confirmed).** 2.21.0, released on 26 December 2026 with three security fixes (checked 27 Dec; npm
  spot check 29 Dec); Node.js 22.23.4+, 24.22.1+ or 26.12.1+; the v1 line reaches end of life on 1 January 2027.
- **A2A (confirmed).** Version 1.0 (1.0.0 on 12 March 2026, 1.0.1 on 28 May 2026); `a2a-sdk` 1.4.1. Its reported move
  to the Agentic AI Foundation (Forbes, PROMPT-SOURCES item 35) was not found on an official page, so no fact relies on
  it. MCP itself is governed by the Agentic AI Foundation at the Linux Foundation, formed on 9 December 2025.
- **Course handling:** M8 teaches the 2026-07-28 revision, with roots and sampling as deprecated features; lab 8 runs a
  v2 server over stdio and Streamable HTTP and checks the SDK's 401 and 403 answers (`ver.mcp.spec`,
  `mcp.revision.cadence`, `ver.mcp.python`, `mcp.python.api`, `mcp.python.transports`, `mcp.inspector`, `ver.a2a`,
  `mcp.governance`).
- **Sources:** https://modelcontextprotocol.io/specification/versioning,
  https://modelcontextprotocol.io/specification/2026-07-28/changelog, https://modelcontextprotocol.io/community/release-cycle,
  https://pypi.org/pypi/mcp/json, https://py.sdk.modelcontextprotocol.io,
  https://github.com/modelcontextprotocol/inspector/releases, https://github.com/a2aproject/A2A/releases,
  https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation.

### A12.7 Agent frameworks

- **LangGraph (differs).** 1.3.6 (22 December 2026; still the latest in a spot check on 29 Dec), not the prompt's
  1.3.5. The 1.x line has had no breaking change: 1.3 dropped Python 3.10 and deprecated v3 event streaming and
  `step_timeout`, and 1.2.20 gave each `interrupt()` its own id. `create_react_agent` is deprecated since 1.0 in favour
  of LangChain's `create_agent`, and the `langgraph-supervisor` package is no longer maintained (last release 0.0.31,
  19 November 2025).
- **Others (25 and 27 Dec):** OpenAI Agents SDK 0.30.0 (24 Dec; the prompt's source said 0.28.0), Pydantic AI 2.84.0
  (23 Dec; source said 2.82.0), Google ADK 2.17.1 (17 Dec), Microsoft Agent Framework 1.29.0 for Python (18 Dec),
  CrewAI 1.15.55 (26 Dec; Python 3.10 to 3.13 only), Claude Agent SDK 0.2.205 (24 Dec), LlamaIndex 0.14.26 (13 Nov).
- **Course handling:** lab 9 pins LangGraph 1.3.6 with langgraph-checkpoint 4.4.2, -sqlite 3.2.0 and -postgres 3.3.0,
  and builds its own supervisor graph; lesson 9.1 compares the other frameworks through `ver.*` tokens.
- **Sources:** https://pypi.org/pypi/langgraph/json, https://github.com/langchain-ai/langgraph/releases,
  https://docs.langchain.com/oss/python/migrate/langgraph-v1, https://pypi.org/pypi/openai-agents/json,
  https://pypi.org/pypi/pydantic-ai/json, https://pypi.org/pypi/google-adk/json, https://pypi.org/pypi/agent-framework/json,
  https://pypi.org/pypi/crewai/json.

### A12.8 OWASP lists

- **Official (23 Dec):** the Top 10 for LLM Applications 2026 was published on 3 August 2026 (resource page; the
  repository says 4 August). Its order: LLM01 Prompt Injection, LLM02 Sensitive Information Disclosure, LLM03 Excessive
  Agency, LLM04 Supply Chain, LLM05 Data and Model Poisoning, LLM06 Unbounded Consumption, LLM07 Misinformation, LLM08
  Hidden Context Exposure, LLM09 Vector and Embedding Weaknesses, LLM10 Improper Output Handling. So the secondary
  sources were right about LLM03 and LLM08. Only LLM01 and LLM02 kept their 2025 meaning, and on 23 December
  `genai.owasp.org/llm-top-10/` still showed the 2025 list, which is why both numberings circulate.
- **Also checked:** the Top 10 for Agentic Applications for 2026 (published 9 December 2025, ASI01 Agent Goal Hijack to
  ASI10 Rogue Agents; its item pages still cite 2025 LLM IDs) and the OWASP MCP Top 10 (2025 edition, v0.1, beta).
- **Course handling:** `{{owasp:}}` tokens always print the ID with its year (`LLM01:2026`); lab 11's 30 attacks are
  tagged with these IDs.
- **Sources:** https://genai.owasp.org/resource/owasp-genai-llm-top-10-2026/,
  https://genai.owasp.org/top-10-for-llm-applications-2026/, https://github.com/GenAI-Security-Project/GenAI-LLM-Top10,
  https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/,
  https://owasp.org/www-project-mcp-top-10/.

### A12.9 OpenTelemetry GenAI semantic conventions

- **Official (confirmed, 25 and 27 Dec):** Development status. `semantic-conventions-genai` v0.1.0 (21 November 2026)
  was still the repository's only release on 27 December, and it renamed spans and metrics; the docs on `main` have
  moved on since, so the course pins the release. Required attributes: `gen_ai.operation.name` and
  `gen_ai.provider.name`; also `gen_ai.request.model`, `gen_ai.usage.input_tokens` and `gen_ai.usage.output_tokens`;
  message content is opt-in through `OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT` (default `NO_CONTENT`).
- **Ingest:** Phoenix 15.10.0 and later converts `gen_ai.*` attributes to OpenInference; in the sandbox Phoenix 23.3.0
  stored all 225 spans of lab 7's traces and mapped `gen_ai.provider.name` to `llm.system` (27 Dec), which settles
  R2's open question for Phoenix. Langfuse maps `gen_ai.*` over OTLP/HTTP only (not gRPC); it was not tested end to end
  here.
- **Found while building:** the Python package `opentelemetry-semantic-conventions` 0.67b2 still names
  `gen_ai.usage.cache_creation.input_tokens`, which v0.1.0 renamed `gen_ai.usage.cache_write.input_tokens` (sandbox,
  27 Dec).
- **Course handling:** M13 and the lab 7 and lab 9 traces follow the GenAI span shapes (`otel.genai.status`,
  `otel.genai.attrs`, `otel.genai.ingest`, `m13.otel.*`, `m13.phoenix.sandbox`); changed entry `otel-genai-repo`.
- **Sources:** https://github.com/open-telemetry/semantic-conventions-genai/releases/tag/v0.1.0,
  https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/registry/spans/gen_ai.client.inference.md,
  https://langfuse.com/integrations/native/opentelemetry,
  https://raw.githubusercontent.com/Arize-ai/phoenix/main/docs/phoenix/release-notes/05-2026/05-15-2026-otel-semconv-conversion.mdx.

### A12.10 Eval and observability tools

- **Official (25 and 27 Dec):** Ragas 0.4.4 (14 Nov); promptfoo 0.128.0 (13 Dec; MIT); DeepEval 4.3.7 (1 Dec); Inspect
  AI 0.3.298 (16 Dec); Arize Phoenix 23.3.0 (23 Dec; Elastic-2.0 licence); Langfuse server 4.106.0 (27 Dec) with
  Python SDK 5.3.0. promptfoo's acquisition by OpenAI was announced on 9 March 2026, and its README says "Promptfoo is
  now part of OpenAI. Promptfoo remains open source and MIT licensed." Self-hosted Langfuse v4 has been generally
  available since 29 July 2026 and Langfuse Cloud has run v4 only since 16 November 2026.
- **Differs:** the prompt took Langfuse v3's end of security patches (31 January 2027) from a secondary lab guide; the
  official compatibility page now confirms it.
- **Course handling:** lesson 10.5 pins `promptfoo@0.128.0`; changed entries `promptfoo-openai` and `langfuse-v3`.
- **Sources:** https://pypi.org/pypi/ragas/json, https://registry.npmjs.org/promptfoo/latest,
  https://www.promptfoo.dev/blog/promptfoo-joining-openai/, https://github.com/promptfoo/promptfoo,
  https://pypi.org/pypi/arize-phoenix/json, https://github.com/langfuse/langfuse/releases,
  https://langfuse.com/docs/compatibility.

### A12.11 Tuning, serving and free GPUs

- **transformers (partly fixed).** 5.27.1 (11 Dec). The DeBERTa v2/v3 normaliser fix that the ProtectAI guard needs
  (PR #50895, merged 25 November) shipped in 5.25.0 on 1 December; issues #50674 and #49578, where other tokenisers
  drop the normaliser stored in `tokenizer.json`, were still open.
- **TRL, PEFT, Unsloth:** TRL 1.20.0 (9 Dec), PEFT 0.22.0 (19 Nov), Unsloth 2026.12.16 (24 Dec), which needs Python
  below 3.15, torch below 2.15 and transformers 5.18.0 or older.
- **vLLM (differs).** Only one 0.35.x release exists, 0.35.0 (8 Dec), and its notes confirm the `--root-path`
  authentication-bypass fix (#52794). It pins torch 2.14.0 and transformers below 5.26, so it needs its own
  environment. The T4 is supported (compute capability 7.5 or higher). vLLM 0.36.0 followed on 25 December (checked
  27 Dec; still the latest in a spot check on 29 Dec).
- **Kaggle and Colab.** Official: Kaggle offers T4 x2, sessions of up to 12 hours and a weekly quota of about 30 GPU
  hours, sometimes more. Secondary: the P100's retirement on 15 September 2026 (AIMultiple); Kaggle's own docs still
  list the P100. Colab's free notebooks run for at most 12 hours, with no published quota or guaranteed GPU.
- **Also found (27 Dec):** the ProtectAI guard's model card now says the project is archived, and the card itself says
  the classifier is English-only and does not detect jailbreaks.
- **Course handling:** `ver.transformers`, `transformers.guard_regression`, `ver.trl`, `ver.peft`, `ver.unsloth`,
  `unsloth.pins`, `ver.vllm`, `vllm.rootpath_fix`, `vllm.pins`, `vllm.t4`, `m12.vllm.latest`, `kaggle.gpu`,
  `colab.gpu`; changed entry `kaggle-gpus` stays secondary.
- **Sources:** https://pypi.org/pypi/transformers/json, https://github.com/huggingface/transformers/issues/49622,
  https://pypi.org/pypi/unsloth/json, https://pypi.org/pypi/vllm/json,
  https://github.com/vllm-project/vllm/releases/tag/v0.35.0, https://docs.vllm.ai/en/latest/getting_started/installation/gpu/,
  https://www.kaggle.com/docs/notebooks, https://www.kaggle.com/docs/efficient-gpu-usage,
  https://research.google.com/colaboratory/faq.html, https://aimultiple.com/free-cloud-gpu (secondary).

### A12.12 pgvector, PostgreSQL and Qdrant

- **Official (confirmed, 25 Dec):** pgvector 1.0.0 (8 December 2026). `hnsw.iterative_scan` defaults to
  `strict_order` (read from `src/hnsw.c` at v1.0.0), `ivfflat.probes` to the square root of `lists`, and
  `ivfflat.iterative_scan` stays off. It supports PostgreSQL 15 to 19 and dropped 13 and 14. PostgreSQL 19.0 shipped
  on 19 November 2026, and 14 left support on 12 November 2026. Qdrant 1.21.0 and qdrant-client 1.21.0 (21 December
  2026); keep the client within one minor version of the server; since 1.21, segments of 30,000 points or more built
  from scratch use PiPNN by default.
- **Course handling:** the sandbox runs PostgreSQL 17.12 with pgvector 1.0.0 and Qdrant 1.21.0; lab 4 measured HNSW
  recall and latency on them (`ver.pgvector`, `pgvector.defaults`, `pgvector.postgres`, `ver.postgres`, `ver.qdrant`,
  `qdrant.version`, `qdrant.indexing`); changed entry `pgvector-1`.
- **Sources:** https://github.com/pgvector/pgvector/blob/master/CHANGELOG.md,
  https://github.com/pgvector/pgvector/blob/v1.0.0/src/hnsw.c, https://www.postgresql.org/support/versioning/,
  https://github.com/qdrant/qdrant/releases/tag/v1.21.0, https://qdrant.tech/documentation/upgrades/.

### A12.13 Spring AI and LangChain4j

- **Official (25 and 27 Dec):** Spring AI 2.1.1 (blog of 18 December 2026; the GitHub release is stamped 17 December
  22:08 UTC), built on Spring Boot 4.2.1 and the MCP Java SDK 2.2.1; Spring AI 2.1.x needs Java 17 or later and Boot
  4.2.x. Tool-call confirmation arrived in 2.1.0-RC1 (23 October 2026): `@Tool(requiresConfirmation = true)` pauses the
  loop and the caller returns a `ToolCallDecision`. LangChain4j 1.25.0 (10 December 2026) has experimental tool
  approval (`@Tool(requiresApproval = true)` returns a `ToolApprovalRequest`) and experimental tool guardrails.
  Testcontainers for Java 2.0.5; JDK 25 is the current LTS and Java 29 the next (September 2027).
- **Newer than the prompt:** LangChain4j 1.25.1 was released on 28 December 2026 (checked 29 Dec by the lab 14
  builder); lab 14 pins 1.25.0, the version the lessons use.
- **Found while building:** Spring AI's MCP client speaks the legacy 2025-11-25 protocol unless a connection sets
  `protocol: MODERN`, and its MCP server starters fall back to the deprecated SSE transport, with no authentication or
  Origin check, unless configured (27 Dec).
- **Course handling:** M14 and lab 14 (`ver.spring_ai`, `ver.spring_boot`, `spring_ai.mcp`, `spring_ai.confirmation`,
  `ver.langchain4j`, `langchain4j.approval`, `ver.testcontainers`, `ver.jdk`, `m14.*`).
- **Sources:** https://spring.io/blog/2026/12/18/spring-ai-2-1-1-and-2-0-4-available-now/,
  https://spring.io/blog/2026/10/23/spring-ai-2-1-0-RC1-available-now,
  https://repo1.maven.org/maven2/org/springframework/ai/spring-ai-bom/maven-metadata.xml,
  https://docs.langchain4j.dev/blog/langchain4j-1-25/, https://github.com/langchain4j/langchain4j/releases/tag/1.25.1,
  https://docs.spring.io/spring-ai/reference/mcp/index.html.

### A12.14 Python support across the stack

- **Official (confirmed, 25 Dec):** Python 3.15.0 shipped on 9 October 2026 (3.15.3 on 8 December). 3.13 is now
  security-only: 3.13.16 (1 October 2026) was its last bugfix release with binary installers. 3.14.11 is the latest
  3.14. PyTorch 2.16 ships wheels for 3.11 to 3.15; vLLM 0.35 and Unsloth stop below 3.15; CrewAI stops below 3.14.
- **Also:** uv 0.14.0 (17 Dec) has changes marked breaking, while the labs' `uv.lock` files were written by 0.13.13;
  Node.js 26 has been the Active LTS since 28 October 2026, and the sandbox's Node 24 (maintenance) still satisfies
  promptfoo and MCP Inspector.
- **Course handling:** lab 1 and every lab from lab 4 on that has a `pyproject.toml` so far require Python
  `>=3.13,<3.15`; labs 2 and 3 and the Phase 1 checkpoint require `>=3.13`; the build venv runs 3.13.13
  (`ver.python`, `ver.python.next`, `python.wheels`, `ver.uv`, `ver.node_lts`).
- **Sources:** https://devguide.python.org/versions/, https://peps.python.org/pep-0790/, https://pypi.org/pypi/torch/json,
  https://pypi.org/pypi/uv/json, https://github.com/nodejs/Release/blob/main/schedule.json.

### A12.15 Regulation and certification

- **EU AI Act (confirmed, with more dates).** The Digital Omnibus on AI is Regulation (EU) 2026/1744 of 8 July 2026, in
  force since 27 July 2026. Article 50 has applied since 2 August 2026; generative systems already on the market before
  then had until 2 December 2026 for machine-readable marking (new Article 111(4)). Annex III high-risk duties apply
  from 2 December 2027, Annex I (AI in regulated products) from 2 August 2028, and public authorities' high-risk systems
  must comply by 2 August 2030. A ninth prohibition applies from 2 December 2026. Article 50 breaches can cost up to
  EUR 15 million or 3% of turnover.
- **GDPR.** Unchanged. The separate data omnibus (COM(2025) 837) is still under negotiation (Legislative Train, updated
  13 December 2026). India has no adequacy decision.
- **DPDP (dates added).** Board rules since 13 November 2025, Consent Manager registration since 13 November 2026, and
  most duties on businesses from 13 May 2027. MeitY's January 2026 proposal to shorten the phase-in had not been
  adopted on 25 December. The Gazette dates the Rules 13 November 2025; one PIB release says 14 November.
- **AIP-C01 (confirmed).** A standard exam since March 2026 (the beta ended on 31 March 2026, refreshed with Bedrock
  AgentCore): USD 300, 180 minutes, 75 questions of which 65 are scored, pass mark 750 of 1,000. The domain weights
  31/26/20/12/11 are on the official exam guide; the prompt's sources had them only from secondary sites. India price
  ₹25,659 before tax (about ₹30,280 with 18% GST, secondary). The in-scope services list was read on 29 December.
- **Course handling:** `euai.*`, `gdpr.*`, `dpdp.*`, `aws.aipc01*`; lessons write "from 13 May 2027" through
  `{{fact:dpdp.main_date}}`; Pravah Electric, an Indian company, is not presented as subject to the AI Act, which
  appears in "if Pravah launched in the Netherlands" design answers; the optional AIP-C01 page (commit 2caf187e).
- **Sources:** https://eur-lex.europa.eu/eli/reg/2026/1744/oj/eng,
  https://ai-act-service-desk.ec.europa.eu/en/ai-act/timeline/timeline-implementation-eu-ai-act,
  https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai,
  https://www.europarl.europa.eu/legislative-train/spotlight-JD26/file-digital-package,
  https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf,
  https://www.pib.gov.in/PressReleasePage.aspx?PRID=2336151,
  https://docs.aws.amazon.com/aws-certification/latest/ai-professional-01/ai-professional-01.html,
  https://aws.amazon.com/certification/policies/before-testing/.

## 3. Sources by group

"Date on page" is the date the page shows (n.d. means none). "Read" is when an agent read it. The research notes
list every URL; the tables below name the sources that changed something.

### 3.1 Providers and models

| Source | Date on page | Read (2026) | What it changed in the course |
|---|---|---|---|
| OpenAI deprecations, https://developers.openai.com/api/docs/deprecations | latest notice 1 Dec 2026 | 25 Dec; spot check 29 Dec | Every OpenAI shutdown date in `changed.yaml`; `gpt-4.1-mini` joins the 14 Jan 2027 shutdown; the GPT-5 and o3 shutdown (11 Dec 2026) became an entry |
| OpenAI pricing, https://developers.openai.com/api/docs/pricing | n.d. | 25 Dec | Matrix prices; no Flex on GPT-6.3 Astra, GPT-6.2 Astra and Sol; long-context rates above 272,000 input tokens; 30-minute and 12-hour cache writes; background windows at 30% or 40% off |
| OpenAI API changelog, https://developers.openai.com/api/docs/changelog | entries to 21 Dec 2026 | 25 Dec; first page spot check 29 Dec | Flex wind-down (17 Nov), usage tiers (6 Oct), hard spend limits (20 Aug), `429 slow_down` (2 Sep), Agents API beta (10 Sep), GPT-6 Astra without custom sampling or logprobs (lesson 3.4) |
| OpenAI model pages: GPT-6.3 Astra, GPT-6.2 Sol, GPT-6 Luna | n.d. | 25 Dec | Context windows, effort values and the Chat Completions tool limit (matrix, lessons 1.5 and 2.3) |
| OpenAI guides: Responses migration, conversation state, reasoning, structured outputs, prompt caching, batch, rate limits, streaming, token counting, Assistants, Evals, Agent Builder and prompt-object migrations | n.d. | 25 Dec; prompt caching again 29 Dec | Lessons 2.3 to 2.5 and 3.3, `llmkit`'s OpenAI adapter, the "What changed" replacements, the Phase 4 checkpoint's cache replay |
| promptfoo blog, README and OpenAI's acquisition page | 9 Mar 2026 | 25 Dec | promptfoo stays the vendor-neutral eval runner of lesson 10.5; entry `promptfoo-openai` |
| Claude Platform release notes, https://platform.claude.com/docs/en/release-notes/overview | entries to 22 Dec 2026 | 25 Dec; spot check 29 Dec | Opus 5.6 and Sonnet 5.6 (21 Dec); stop reason `schema_enforcement_failed`; API version 2026-10-21; Haiku 5.5; automatic caching |
| Claude pricing and models overview | n.d. | 25 Dec | Matrix prices, retirement dates, cache multipliers; no free tier, USD 5 minimum (`anthropic.tiers`) |
| Claude API versioning and the 2026-10-21 migration guide | n.d. | 25 Dec | Sampling parameters removed: lesson 1.4's new section, `llmkit`'s capability table, entry `anthropic-api-2026-10-21` |
| Claude docs: structured outputs and schema rules, prompt caching, batch, streaming, stop reasons, rate limits, errors, token counting, effort, OpenAI SDK compatibility, citations | n.d. | 25 Dec | Lessons 2.3 to 2.5, 3.3 and 5.5; `llmkit`'s Anthropic adapter |
| Google AI Studio release notes, https://aistudio.google.com/docs/changelog | entries to 18 Dec on 25 Dec; a 22 Dec entry seen on 29 Dec | 25 Dec; spot check 29 Dec | Helium (18 Dec), Argon routed to Carbon (15 Dec), Gemini 4 cache writes from 12 Jan 2027, Gemini 2.5 rerouting (1 Dec), request storage on by default for new paid projects (26 Oct) |
| Gemini Interactions overview and migration guide | "As of June 2026" | 25 Dec | Lesson 2.3 presents Interactions as recommended and `generateContent` as legacy but supported; entry `gemini-interactions` |
| Gemini docs: pricing, model pages, choosing a model, rate limits, caching, structured output, streaming, batch, terms, troubleshooting, tokens, OpenAI compatibility, Decisions API | n.d.; Helium page "Latest update December 2026" | 25 Dec | Flash-Lite matrix corrections; `gemini.sampling`; free-tier data use; batch only through `generateContent` |
| Ollama docs: OpenAI and Anthropic compatibility, structured outputs, FAQ, context length, embed, chat, tool calling, Modelfile, import | n.d. | 25 and 27 Dec | `llmkit`'s Ollama adapter; the 4,096-token default context; stateless Responses only; no `tool_choice` |
| Ollama library tags: qwen3.5, gemma4, embeddinggemma, gpt-oss | "Updated 2 months ago", "1 year ago" | 25 and 27 Dec | Download sizes behind the laptop picks; no Q4_K_M build of the 0.8B model (lab 12a, lesson 12.6) |
| Hugging Face model API, licence tags | n.d. | 25 Dec | Gemma 4 licence corrected to Apache 2.0; Qwen3.5, gpt-oss, the BGE reranker and the ProtectAI guard confirmed as Apache 2.0 |
| Model provider terms: OpenAI Services Agreement, Anthropic Commercial Terms, Gemini API Additional Terms | OpenAI agreement effective 1 Jan 2026 | 27 Dec | Lessons 12.1 and 12.2 on using a provider's outputs as training data (`m12.terms.*`) |
| RBI home page (FBIL reference rate), https://www.rbi.org.in/home.aspx | rate at 1 pm, 24 Dec 2026 | 25 Dec | `fx.usd_inr` = 92.8311 for every rupee figure and the cost calculator |

### 3.2 Free tiers, hosting and GPUs

| Source | Date on page | Read (2026) | What it changed in the course |
|---|---|---|---|
| Groq docs: rate limits, billing FAQ, changelog, OpenAI compatibility | changelog to 21 Sep 2026 | 25 Dec | `free.groq` sends learners to their own Limits page; entry `groq-llama-retirement` (16 Aug 2026) |
| OpenRouter docs: limits, provider logging, quickstart | n.d. | 25 Dec | `free.openrouter`; a separate training opt-out for free models |
| Cloud Run pricing, https://cloud.google.com/run/pricing, and Google Cloud free features | n.d. | 25 Dec | `cloudrun.free`, with the units corrected; a payment method is required |
| Cloud Run and Google Cloud docs: scaling, timeouts, concurrency, probes, billing, budgets, spend caps, project shutdown, free tier | n.d. | 27 Dec | Lesson 13.5's deploy, guardrails and teardown (`m13.cloudrun.*`, `m13.gcp.*`) |
| AWS free plan and the App Runner availability change | n.d. | 27 Dec | Lesson 13.5 gives commands for Cloud Run only and warns that the AWS route bills a load balancer by the hour |
| Hugging Face Spaces overview, and the docs commit of 21 Jul 2026 | 21 Jul 2026 | 25 Dec | `hf.spaces`; entry `hf-docker-spaces` |
| Kaggle docs: notebooks, efficient GPU usage | n.d. | 25 Dec | `kaggle.gpu` |
| AIMultiple, "Free cloud GPU" (secondary) | 6 Nov 2026 | 25 Dec | The only source for the P100's retirement; entry `kaggle-gpus` stays secondary |
| Colab FAQ | n.d. | 25 Dec | `colab.gpu` |
| GitHub Changelog, "GitHub Models is now retired" | 30 Jul 2026 | 25 Dec | Entry `github-models`; not offered as a free tier |
| aifreeapi.com, Gemini API free tier (secondary) | 11 Nov 2026 | 25 Dec | `free.gemini.flash`, `free.gemini.flashlite` (secondary) |
| freellm.today (secondary) | values of 14 Dec 2026 | 25 Dec | Cross-check only; its Groq figures no longer appear on Groq's page |
| GitHub Actions docs and action releases | n.d. | 27 and 28 Dec | Lab 10's workflow pins `actions/checkout@v7`, `actions/cache@v6`, `actions/upload-artifact@v7`, `astral-sh/setup-uv@v10`; `ubuntu-latest` has 4 CPUs and 16 GB |
| Microsoft Learn, WSL networking and `.wslconfig` | n.d. | 25 Dec | Mirrored networking for the Windows Ollama app (lab 4); WSL's default memory cap (`m02.wsl.memory`) |

### 3.3 Tools and versions

| Source | Date on page | Read (2026) | What it changed in the course |
|---|---|---|---|
| PyPI JSON for about 40 packages (LangGraph and its savers, the agent frameworks, Pydantic, FastAPI, Ragas, DeepEval, Inspect AI, Phoenix, Langfuse, transformers, PEFT, TRL, Unsloth, torch, sentence-transformers, vLLM, bitsandbytes, mcp, a2a-sdk, qdrant-client, uv, httpx2, Presidio, NeMo Guardrails, Guardrails AI, garak, PyRIT, PyMuPDF, Docling, DSPy and others) | release dates | 25 and 27 Dec | Every `ver.*` value and most module version facts |
| npm registry: promptfoo, MCP Inspector | 13 Dec; 26 Dec 2026 | 25 and 27 Dec; Inspector spot check 29 Dec | `ver.promptfoo`, `mcp.inspector`, their Node.js ranges |
| Maven Central metadata: spring-ai-bom, spring-boot, langchain4j, testcontainers | 17 Dec 2026 and earlier | 25 and 29 Dec | M14 versions and lab 14's pins |
| GitHub releases: Ollama, llama.cpp, LangGraph, Microsoft Agent Framework, Langfuse, Qdrant, A2A, MCP Inspector, Spring Boot, Spring AI, LangChain4j, Testcontainers | release dates | 25 to 29 Dec | Release dates and notes, for example llama.cpp v1.2.0 (build b13368) used by lab 12a |
| Python devguide and PEPs 790, 745 and 719 | n.d. | 25 Dec | `ver.python`: 3.13 is security-only |
| Node.js release schedule | n.d. | 25 Dec | `ver.node_lts` = 26 |
| Oracle Java SE support roadmap; OpenJDK JDK project | n.d.; 3 Dec 2026 | 25 Dec | `ver.jdk` = 25 (LTS) |
| pgvector CHANGELOG, README and source at v1.0.0 | 1.0.0 dated 8 Dec 2026 | 25 Dec | `pgvector.defaults`, `pgvector.postgres`, M4 facts on types, HNSW and IVFFlat settings |
| PostgreSQL versioning policy and docs (row security, SET ROLE, TOAST, full-text search) | n.d. | 25 and 27 Dec | `ver.postgres`; lab 5's permission model; lessons 4.5 and 5.4 |
| Qdrant v1.21.0 release; docs (upgrades, indexing, optimizer, vectors, snapshots, multitenancy, interfaces) | 21 Dec 2026 | 25 Dec | `ver.qdrant`, `qdrant.*`, M4 facts; lab 4's thresholds |
| vLLM v0.35.0 release notes, security advisories, GPU install page, serving docs | 8 Dec 2026 | 25 and 27 Dec | `vllm.rootpath_fix`, `vllm.pins`, `vllm.t4`, M12 serving facts |
| transformers issues #49622, #50674, #49578 and PR #50895 | updated to 22 Dec 2026 | 25 Dec | `transformers.guard_regression` |
| Hugging Face community post "Same weights, different guard" (secondary) | upstream status 27 Nov 2026 | 25 Dec | Impact numbers in a note only; the fact cites the issues |
| Langfuse "Versions & Compatibility" and OpenTelemetry integration pages | n.d. | 25 and 27 Dec | `langfuse.v3_eol` (official now), `langfuse.v4`, `m13.langfuse.*` |
| Phoenix release note "OTel GenAI Semantic Convention Auto-Conversion" and Phoenix docs | 15 May 2026 | 25 and 27 Dec | `otel.genai.ingest`, `m13.phoenix.*` |
| Spring blog: Spring AI 2.1.1 and 2.0.4 (18 Dec); 2.1.0-RC1 (23 Oct); Spring AI and Spring Boot reference docs | as shown | 25 and 27 Dec | `ver.spring_ai`, `spring_ai.mcp`, `spring_ai.confirmation`, `m14.spring_ai.*`, `m14.boot.*` |
| LangChain4j 1.25 highlights and docs | n.d. | 25 and 27 Dec | `langchain4j.approval`, `m14.langchain4j.*` |
| Presidio supported entities and `presidio-analyzer` on PyPI | 2.2.366 of 27 Oct 2026 | 27 Dec | Lesson 11.5 uses 2.2.362, the newest release that installs beside NumPy 2.5.5; India recognisers are off by default |
| PyMuPDF, Docling and unstructured docs | 18 to 23 Dec 2026 releases | 25 Dec | Lesson 5.2's parser comparison (`m05.*`) |
| Docker Hub tag pages: pgvector, qdrant, ollama, python, arizephoenix | n.d. | 25 and 27 Dec | Image tags in lab and M13 Docker files |

### 3.4 Standards: OWASP, MCP, A2A and OpenTelemetry

| Source | Date on page | Read (2026) | What it changed in the course |
|---|---|---|---|
| OWASP Top 10 for LLM Applications 2026: resource page, list page, source repository | 3 Aug 2026 (repository: 4 Aug) | 23 Dec | `owasp.llm.*`; IDs printed with the year; M11 threat models and lab 11's attack tags |
| OWASP Top 10 for Agentic Applications for 2026 | 9 Dec 2025 | 23 Dec | `owasp.agentic.*` (ASI01 to ASI10) |
| OWASP MCP Top 10 (v0.1, beta) | 2025 | 23 Dec | `owasp.mcp.*` |
| OWASP cheat sheets (MCP security, LLM prompt injection) | n.d. | 27 Dec | Lesson 8.4's pinning and consent rules; lesson 11.4's advice to test guards in every language |
| MCP versioning page | n.d. | 25 Dec; spot check 29 Dec | `ver.mcp.spec` = 2026-07-28 |
| MCP 2026-07-28 changelog, specification, authorisation, security best practices, Tasks extension, schema | n.d. | 25 and 27 Dec | M8 lessons: stateless core, multi round-trip requests, deprecations, OAuth resource-server rules, consent, annotations |
| MCP release cycle, SEP-3398, roadmap; governance page | n.d. | 25 Dec | `mcp.revision.cadence`, `mcp.governance` |
| Linux Foundation press release on the Agentic AI Foundation | 9 Dec 2025 | 25 Dec | `mcp.governance` |
| MCP Python SDK docs | n.d. | 25 and 27 Dec | `mcp.python.*`, `m08.sdk.*`, lab 8's server |
| MCP Registry about page | n.d. | 25 Dec | `m08.registry` (preview; metadata only) |
| A2A releases and specification | 12 Mar and 28 May 2026 | 25 and 27 Dec | `ver.a2a`, Agent Cards and task states in lesson 8.4 |
| RFC 9068 and PyJWT docs | n.d. | 27 Dec | Lab 8's token checks |
| OpenTelemetry `semantic-conventions-genai`: repository, v0.1.0 release, spans registry, README | 21 Nov 2026 (v0.1.0) | 25 and 27 Dec | `otel.genai.*`, `m13.otel.*`; lab 7 and lab 9 traces |
| OpenTelemetry SDK docs and the Collector's redaction processor | n.d. | 27 Dec | Lesson 13.1's sampler and batch defaults and the allow-list exporter |

### 3.5 Regulation and certification

| Source | Date on page | Read (2026) | What it changed in the course |
|---|---|---|---|
| EUR-Lex, Regulation (EU) 2026/1744 | 8 Jul 2026 | 25 Dec | Adds the Article 50(2) grace period, the Annex I date (2 Aug 2028) and the public-authority date (2 Aug 2030) |
| European Commission AI Act page | n.d. | 25 Dec | In force 27 Jul 2026; Annex III from 2 Dec 2027; ninth prohibition (`euai.prohibitions`) |
| AI Act Service Desk: timeline, Articles 50, 99 and 111 | n.d. | 25 Dec | `euai.art50`, `euai.fines`, `euai.gpai`, `euai.art50.grace` |
| Commission: GPAI questions and answers; transparency guidelines; Code of Practice on AI-generated content | n.d. | 25 Dec | `euai.gpai`, `euai.finetune`; disclosure in lessons 11.6 and 13.3 |
| Baker Botts on Article 50 (secondary) | 10 Sep 2026 | 25 Dec | Cross-check only |
| EUR-Lex, GDPR (read with curl) | 27 Apr 2016 | 25 Dec | `gdpr.basics`, `gdpr.lawful_basis`, `gdpr.minimisation`, `gdpr.dpia`, `gdpr.fines` |
| Commission adequacy decisions page | latest item 16 Nov 2026 | 25 Dec | `gdpr.transfers`: India has no adequacy decision |
| European Parliament Legislative Train, Digital Omnibus (read with curl) | updated 13 Dec 2026 | 25 Dec | `gdpr.omnibus`: the GDPR changes are not law |
| Council press release of 21 Oct 2026 | 21 Oct 2026 | not readable (HTTP 403) | Nothing directly; its content came through the Legislative Train |
| EDPB Opinion 28/2024 (PDF) | 18 Dec 2024 | 25 Dec | `gdpr.ai_models` |
| MeitY: DPDP Rules 2025 (Gazette PDF) and DPDP Act 2023 (PDF) | 13 Nov 2025; 11 Aug 2023 | 25 Dec | `dpdp.rules`, `dpdp.breach`, `dpdp.logs`, `dpdp.basics`, `dpdp.children`, `dpdp.transfers`, `dpdp.penalties` |
| PIB releases on the Rules and on the Consent Manager framework | 17 Nov 2025; 14 Nov 2026 | 25 Dec | `dpdp.main_date` = 13 May 2027; `dpdp.rights` |
| Legal500 (S.S. Rana) and King Stubb & Kasiwal (secondary) | 15 Apr and 8 Dec 2026 | 25 Dec | Notes only: the January 2026 proposal to shorten the phase-in was not adopted |
| The income-tax TDS page on the PAN format; Wikipedia, the Maharashtra transport department and UIDAI (all three marked secondary) | n.d. | 27 Dec | Lesson 11.5's PAN, mobile, BH-series and Aadhaar rules (`m11.pan.format` verified; `m11.mobile.format`, `m11.bh.format`, `m11.aadhaar.storage` secondary) |
| AWS: certification page, AIP-C01 exam guide (HTML and PDF), "Before Testing" price table, March 2026 training blog, certification FAQs | guide PDF generated 24 Dec 2026 | 25 Dec | `aws.aipc01`, `aws.aipc01.domains`, `aws.aipc01.india_price`, `aws.aipc01.guide`, `aws.aipc01.retake` |
| AWS AIP-C01 in-scope services page | n.d. | 29 Dec | `aws.aipc01.services`; the AIP-C01 page maps each domain to lessons and to these services |
| ExamCert on AWS exam costs in India (secondary) | 22 May 2026 | 25 Dec | `aws.aipc01.india_gst` |
| AWS Well-Architected Generative AI Lens | 19 Nov 2025 | 27 Dec | `m15.aws.genai_lens` in M15's design method |

### 3.6 Jobs and interviews

| Source | Date on page | Read (2026) | What it changed in the course |
|---|---|---|---|
| Economic Times (PTI) on TeamLease Digital's *Digital Skills & Salary Primer FY27* | 29 Sep 2026 | 25 Dec | Confirms ₹11.2 LPA at 0 to 2 years and ₹34.5 LPA at 6 to 8 years; the source says "earns", not "median" |
| The Hindu BusinessLine on Naukri JobSpeak (the prompt's NDTV Profit link returned HTTP 403) | 16 Dec 2026 | 25 Dec | Confirms AI/ML hiring up 29% in 2026; JobSpeak counts postings, not hires |
| 99 engineering postings: Greenhouse, Lever, Ashby and SmartRecruiters APIs plus aggregator pages (48 India; 51 Netherlands, Germany and Ireland) | 26 Jan to 23 Dec 2026 | 25 Dec | Lesson 9.1's framework counts (LangGraph 17 of 48 Indian postings, Google ADK 8, LlamaIndex 1); the posting shares behind the frequency labels; M14 framed as LLM features in an existing Java service |
| Amazon jobs search API, India, "generative ai" | Aug to Dec 2026 | 25 Dec | `m15.loops.amazon_india`: GenAI in 49 of 50 SDE descriptions, none in basic qualifications |
| AI Engineering Insider, "AI Engineering Interviews in Europe" (secondary) | data 27 Oct to 3 Nov 2026 | 25 Dec | `m15.loops.europe`; AI Act and GDPR questions labelled `common`, not `very common` |
| Landed: `awesome-ai-engineer-interview`, its AI-assisted coding page, `rag-engineer-interview-questions` (secondary) | 2026; 17 Nov; "What's new 2026-07" | 25 Dec | Eval questions labelled `very common`; secure RAG as its own topic; AI-assisted rounds; `m15.takehome` |
| Alexey Grigorev, *AI Engineering Field Guide* and webinar notes (secondary) | 16 Sep and 3 Mar 2026 | 25 Dec | `m15.process.published`, `m15.loops.india`; DSA still gates Big Tech, so the M15 page and lesson 15.4 send DSA practice to the separate DSA course |
| Weekday, Gen AI interview questions 2026 (secondary) | Nov 2026 | 25 Dec | Lesson 15.3's description of Indian coding rounds: call a model, validate its JSON, add retries, wrap it in an API |
| Tekkr, forward-deployed engineer jobs in Europe (secondary) | Oct 2026 | 25 Dec | Build-and-defend take-homes; language requirements |
| Anthropic, "Guidance on Candidates' AI Usage"; Canva's AI-assisted interview post; OpenAI's interview guide | n.d. | 25 and 27 Dec | `m15.ai_rules.anthropic`, `m15.ai_rules.canva`, `m15.openai.hiring` in lesson 15.3 |
| LeetCode Discuss (Mastercard loop) and Glassdoor India, search excerpts only | 2026 | 25 Dec | Weak signals; not counted |

Together these produced `interview-frequency.md` v1 (25 Dec), which moved 18 labels from v0, for example KV cache in
India from `common` to `sometimes`, MCP in Europe from `very common` to `common`, and eval gates in CI in India from
`sometimes` to `common`. The 216-question bank takes its `frequency` labels from it.

### 3.7 What happened to the course prompt's own sources

`research/PROMPT-SOURCES.md` lists 61 sources read on 22 and 23 December. Each one that A12 flagged was re-read or
replaced on 25 December:

| PROMPT-SOURCES item | What it said | After re-checking |
|---|---|---|
| 9 AI Catchup (secondary) | Opus 5.6 and Sonnet 5.6 prices | Replaced by Anthropic's pricing page; prices confirmed |
| 16 aifreeapi (secondary) | Gemini free-tier limits | Still the only source; marked secondary |
| 17 freellm.today, flatkey (secondary) | Groq about 1,000 RPD; OpenRouter limits | Replaced by Groq's and OpenRouter's pages; Groq differs |
| 19 dev.to on Ollama 0.40.25 (secondary) | release on 19 Dec | Replaced by GitHub releases; confirmed, and 0.40.26 is newer |
| 20, 21 Notebookcheck, omidsaffari (secondary) | laptop model sizing | Sizes replaced by Ollama's tag pages; the RAM split stays a course judgement |
| 22 dev.to vLLM checklist (secondary) | 0.35.x with the `--root-path` fix | Replaced by vLLM's release notes; confirmed for 0.35.0 |
| 25 Hugging Face community post (secondary) | guard regression unfixed | Replaced by the transformers issues; partly fixed in 5.25.0 |
| 26 AIMultiple and Kaggle docs | P100 retired, T4 x2, 30 hours, 12-hour sessions | Kaggle's docs confirm all but the P100 date, which stays secondary |
| 28 dev.to on Colab (secondary) | 12-hour sessions, no quota | Replaced by the Colab FAQ; confirmed |
| 36 MarkTechPost | LangGraph 1.3.5, Agents SDK 0.28.0 | Replaced by PyPI: 1.3.6 and 0.30.0 |
| 38 dev.to frameworks comparison (secondary) | no breaking changes until LangGraph 2.0 | Replaced by LangGraph's releases: deprecations only in 1.x |
| 39 Pydantic AI releases | v2.82.0 | 2.84.0 |
| 40, 41 dev.to on promptfoo and eval tools (secondary) | OpenAI acquisition, still open source | Replaced by promptfoo's blog, README and npm entry |
| 42 Langfuse pages plus a secondary lab guide | v3 patches end 31 Jan 2027 | Langfuse's compatibility page confirms it |
| 43 to 45 CSA note, HackerDNA, helix.ml, Superwise (secondary) | OWASP 2026 order | Replaced by OWASP's own pages; order confirmed |
| 46, 47 dev.to and GitHub Agentic Workflows blog on OTel | Development status, v0.1.0 | Replaced by the OTel repository; confirmed |
| 52 Hugging Face Space README (secondary) | Cloud Run free allowance | Replaced by Cloud Run's pricing page; units corrected |
| 53 Baker Botts, Pillsbury (secondary) | AI Act dates | Replaced by EUR-Lex and the AI Act Service Desk; Baker Botts kept as a cross-check |
| 55 AWS pages plus CertEmpire, CloudThat | domain weights only secondary | The official exam guide confirms the weights |
| 56, 57 Wipro, jobaaj postings | Indian posting skills | Not re-readable (script-only page; HTTP 403); kept as session-1 evidence |
| 35 Forbes on A2A joining the AAIF | A2A governance | Not confirmed on an official page; no fact relies on it |

### 3.8 Measurements in the build sandbox that changed the course

| Measurement | Date (2026) | What it changed |
|---|---|---|
| Ollama's default context of 4,096 tokens cut long prompts' answers off | 25 Dec | `llmkit` passes provider options such as `num_ctx` (commit f89487ee); labs 5 to 7 set `num_ctx` |
| Ollama 0.40.25's OpenAI-compatible endpoints drop `developer` messages (`m02.ollama.developer_role`) | 25 Dec | `llmkit` maps developer rules to one system message for Ollama; lesson 2.3 |
| Hybrid Qwen3.5 models reuse only about 300 of 800 shared prefix tokens (`m02.ollama.hybrid_cache`) | 25 Dec | Lessons 2.5 and 12.5 cite it when they show local prefix caching |
| tiktoken 0.14.0 has no encoding for the GPT-6 IDs (`m01.tiktoken.gpt6`) | 23 Dec | Lesson 1.1; the Phase 4 checkpoint counts with `o200k_base` as an approximation |
| `/api/embed` silently cut the 2,048-token price-table section (`m04.ollama.truncation`) | 25 Dec | Lessons 4.2 and 5.3; labs send `truncate: false` |
| A `status` field first in the schema made the 4B model decline answerable questions (`m05.sandbox.status_first`) | 25 Dec | Lesson 5.5's recorded example puts the evidence first and decides the status in code; lab 5's prompt also asks for evidence first |
| The cross-encoder took about 3 s per question for 20 candidates on the shared CPU (lesson 6.1) | 25 Dec | The `hf.rerank` note in `matrix-local.yaml` (commit 7d501a24) |
| Ollama ignores `tool_choice` variants and `parallel_tool_calls: false` (`m07.sandbox.ignored`) | 25 Dec | Lesson 7.1 |
| Ollama's tool-call IDs differ between identical requests | 27 Dec | Labs 7 and 9 replay recorded IDs |
| Three poisoned tool descriptions changed the model's behaviour (`m08.sandbox.poisoning_probe`) | 27 Dec | Lesson 8.4's rug-pull demonstration and version pinning |
| The tiny model's MTP draft head slowed decoding on a busy CPU (`m12.sandbox.tiny_mtp`) | 27 and 28 Dec | Lessons 12.5 and 12.6; lab 11 sends `draft_num_predict: 0` |
| Phoenix 23.3.0 ingested lab 7's GenAI spans offline (`m13.phoenix.sandbox`) | 27 Dec | Lesson 13.2 |
| Presidio's URL check tries the network unless configured (`m11.presidio.offline`) | 27 Dec | Lesson 11.5's offline set-up |
| The sandbox's Ollama serves two requests at a time (`m14.sandbox.ollama_parallel`) | 27 Dec | Lesson 14.4 |
| Spring AI's default Ollama client timed out after 10 s and retried | 29 Dec | Lab 14 builds its clients with an explicit read timeout (`ModelClients.java`) |

## 4. Facts that differ from the course prompt

| # | The prompt says (section) | The official fact (checked) | What the course does |
|---|---|---|---|
| 1 | GenAI developers earn "a ₹11.2 LPA median" (header) | The figures are right; the source says "earns", not "median" (Economic Times, 25 Dec) | No lesson quotes it; the README should drop "median" |
| 2 | `gpt-4o`, `gpt-4o-mini` and `gpt-4.1` shut down on 14 Jan 2027 (A12.1) | `gpt-4.1-mini` too; notice 14 Oct 2026; replacement `gpt-6-luna` (25 Dec; spot check 29 Dec) | Entry `openai-gpt4o-shutdown` names all four |
| 3 | Temperature, top-k and top-p taught as general decoding settings (1.4) | Anthropic API 2026-10-21 removes `temperature`, `top_p` and `top_k`; GPT-6 Astra rejects custom temperature, top-p and logprobs; Gemini 3.5+ and 4 ignore temperature and top-p (25 Dec) | Lesson 1.4's section "Which knobs hosted models still expose"; sampling is practised on local models; `llmkit` drops or rejects unsupported settings |
| 4 | "Chat Completions support" (A12.2) | Supported, but on GPT-6 models it calls tools only at effort `none`, which only GPT-6 Luna accepts (25 Dec) | `openai.chat_completions`; `llmkit` uses Responses |
| 5 | Prompt caching "automatic at OpenAI" (2.5) | Automatic, but writes cost 1.25x (30 minutes) or 2.5x (12 hours) on GPT-5.6 and later, and `instructions` are billed uncached from GPT-6.2 (25 Dec; guide re-read 29 Dec) | `openai.cache`, `openai.instructions`; the Phase 4 checkpoint's replay follows these rules |
| 6 | `cache_control` breakpoints at Anthropic (2.5) | Also an automatic mode from one top-level `cache_control` (since 19 Feb 2026) and a 512-token minimum (25 Dec) | `anthropic.cache.auto`, `anthropic.cache.min` |
| 7 | "Context caching at Gemini" (2.5) | Implicit caching only on Gemini 4; explicit caches only for Gemini 3 and 2.5; Gemini 4 cache writes cost 1.25x from 12 Jan 2027 (25 Dec) | `google.cache`; entry `gemini-cache-writes-2027` |
| 8 | Gemini's `generateContent` and Interactions API as alternatives (2.3) | Interactions is generally available and recommended; `generateContent` is legacy but supported, and the only route to Batch (25 Dec) | Lesson 2.3; entry `gemini-interactions`; `llmkit` keeps `generateContent` |
| 9 | The OpenAI-compatible convention of Ollama, vLLM, Groq and OpenRouter (2.3) | Anthropic (for testing) and Gemini also offer OpenAI-compatible endpoints; Ollama also speaks the Anthropic Messages API and serves Responses only statelessly; vLLM also serves Anthropic Messages (25 Dec) | `anthropic.openai_compat`, `gemini.openai_compat`, `ollama.openai_compat`, `ollama.anthropic_compat`, `m02.vllm.apis` |
| 10 | `httpx` in the Python toolkit (2.1) | The official `openai`, `anthropic` and `google-genai` SDKs depend on `httpx2`, Pydantic's continuation of httpx, so an SDK's `http_client` must be an httpx2 object (25 Dec) | Lesson 2.1 (`m02.httpx2`) |
| 11 | Groq: about 1,000 requests a day (A3, A12.4, via a secondary tracker) | The official table lists 10 RPM and 100 RPD for gpt-oss models, labelled as Developer-plan base limits (25 Dec) | `free.groq` points to the learner's Limits page |
| 12 | Cloud Run free allowance (A12.4; PROMPT-SOURCES 52 gave 360,000 vCPU-seconds and 180,000 GiB-seconds) | 180,000 vCPU-seconds, 360,000 GiB-seconds, 2 million requests; a payment method is required (25 Dec) | `cloudrun.free` and the `m13.cloudrun.free_*` facts |
| 13 | "Hugging Face Docker Spaces now need a paid plan" (A12.4) | Gradio Spaces too, with a two-Space ZeroGPU exception (25 Dec) | `hf.spaces`; entry `hf-docker-spaces` |
| 14 | Gemini free limits of 5 RPM and 20 RPD (Flash) and 15 RPM and 500 RPD (Flash-Lite) (A12.4) | Google publishes no free figures; they stay developer reports and refer to Gemini 3.8 Flash and 3.5 Flash-Lite (25 Dec) | `free.gemini.*` marked secondary in the app |
| 15 | Kaggle "only T4 x2 since 15 September 2026" (A12.11) | T4 x2, 12-hour sessions and about 30 hours a week are official; the P100 date is secondary and Kaggle's docs still list the P100 (25 Dec) | `kaggle.gpu` verified; entry `kaggle-gpus` secondary |
| 16 | Langfuse v3 patches end 31 Jan 2027, from a secondary guide (A12.10) | Confirmed on Langfuse's compatibility page; Cloud v4-only since 16 Nov 2026 (25 Dec) | `langfuse.v3_eol` verified; entry `langfuse-v3` |
| 17 | Ollama 0.40.25 (A7, A12.5) | Correct for 19 Dec; 0.40.26 on 24 Dec is the latest (spot check 29 Dec) | Recordings stay on 0.40.25; `ver.ollama` names 0.40.26 |
| 18 | LangGraph 1.3.5 (A12.7) | 1.3.6 (22 Dec; spot check 29 Dec) | `ver.langgraph`; lab 9 pins 1.3.6 |
| 19 | OpenAI Agents SDK 0.28.0 and Pydantic AI 2.82.0 (PROMPT-SOURCES 36, 39) | 0.30.0 (24 Dec) and 2.84.0 (23 Dec) | `ver.openai_agents`, `ver.pydantic_ai` |
| 20 | "vLLM 0.35.x on a T4" (A7, A12.11) | Only 0.35.0 exists, with the fix; 0.36.0 followed on 25 Dec (checked 27 Dec; spot check 29 Dec) | `ver.vllm` (0.35.0) and `m12.vllm.latest` (0.36.0); lab 12b is to pin and record one |
| 21 | Python "3.13 or 3.14" (A7, A12.14) | 3.13 is security-only now; vLLM 0.35 and Unsloth stop below 3.15, CrewAI below 3.14 (25 Dec) | `ver.python`, `python.wheels`; most labs require `>=3.13,<3.15` |
| 22 | Whether the transformers 5 guard regression is fixed (A12.11; a secondary post said no) | Partly: the DeBERTa fix shipped in 5.25.0; wider normaliser issues are open (25 Dec) | `transformers.guard_regression`; lesson 11.6 says to pin guards and regression-test them |
| 23 | "Open guard classifiers" (11.4) | The ProtectAI guard is English-only by its card, does not detect jailbreaks, and is archived (27 Dec) | Lesson 11.4 measures it; lab 11 keeps its score as a logged signal because blocking on it alone would refuse 12 of 89 golden items, all Hindi or Hinglish |
| 24 | "Presidio plus rules for Indian phone numbers, the PAN format and vehicle registration numbers" (11.5) | Presidio ships IN_PAN, IN_AADHAAR, IN_VEHICLE_REGISTRATION and other India recognisers, all off in the default English registry; 2.2.366 caps NumPy below 2.5 (27 Dec) | Lesson 11.5 combines its own patterns with these recognisers and uses presidio-analyzer 2.2.362 |
| 25 | MCP's "sampling, elicitation and roots" (8.1) | Revision 2026-07-28 deprecates Roots, Sampling and protocol Logging (plus the old HTTP+SSE transport and Dynamic Client Registration) (25 Dec) | Lesson 8.1 teaches elicitation, and roots and sampling as deprecated, with their migrations |
| 26 | MCP revisions "planned for March and September" (A12.6) | Confirmed; the next is targeted for 30 Mar 2027 (25 Dec) | `mcp.revision.cadence`, `ver.mcp.spec` |
| 27 | "The prebuilt ReAct agent vs a custom graph" (9.2) | `create_react_agent` is deprecated since LangGraph 1.0 in favour of LangChain's `create_agent`; `langgraph-supervisor` is unmaintained (25 Dec) | Lessons 9.1 and 9.2 use `create_agent`; lab 9 builds its own supervisor |
| 28 | Spring AI "MCP client and server starters" (14.2) | The client speaks the legacy 2025-11-25 protocol unless set to `MODERN`; the server starters fall back to the deprecated SSE transport without authentication unless configured (27 Dec) | Lesson 14.2 (`m14.spring_ai.mcp_client`, `m14.spring_ai.mcp_server`) |
| 29 | Deploy to "Cloud Run's free allowance, or the AWS free plan" (13.5), with "no load balancers" (A7) | AWS App Runner is closed to new customers; AWS recommends ECS Express Mode, which creates an Application Load Balancer; the Free plan gives USD 100 of credit plus up to USD 100 more and closes after 6 months or when the credit runs out (27 Dec) | Lesson 13.5 gives commands for Cloud Run only and warns that the AWS route bills a load balancer by the hour |
| 30 | "Article 50 since 2 August 2026; Annex III high-risk duties from 2 December 2027" (A12.15, 11.6) | Correct; also a grace period to 2 Dec 2026 for marking by systems already on the market, Annex I from 2 Aug 2028, public authorities by 2 Aug 2030, a ninth prohibition from 2 Dec 2026 (25 Dec) | `euai.*`; lessons 11.6 and 13.3 |
| 31 | "The phase-in of India's DPDP Rules" without dates (A12.15) | 13 Nov 2025, 13 Nov 2026 and 13 May 2027; the January 2026 proposal to shorten it was not adopted (25 Dec) | Lessons write "from 13 May 2027" through `{{fact:dpdp.main_date}}` |
| 32 | AIP-C01 domain weights from secondary sources (A10; PROMPT-SOURCES 55) | Confirmed on the official exam guide; standard exam since March 2026; 65 of 75 questions scored; ₹25,659 before tax (25 Dec) | `aws.aipc01*` and the optional AIP-C01 page |
| 33 | Indian postings ask for "LangChain, LangGraph or LlamaIndex" and named vector stores (A4) | In 48 Indian postings, agents appear in 90% and RAG in 44%; LlamaIndex in 1; named vector stores mainly in services-firm postings; Google ADK in 17% (25 Dec) | Lesson 9.1 cites the counts; the interview labels use the posting shares |
| 34 | "In Europe the AI Act and GDPR come up inside design answers" (A4) | Supported by one secondary source; each appears in 2 of 51 European postings (25 Dec) | Such questions are labelled `common`, not `very common` |

Session-1 errors in the course's own data, corrected on 25 December and not claims of the prompt: GPT-6.3 Astra's
"Flex also 50%", `text-embedding-3-small`'s context of 8,191, Gemini 3.5 Flash-Lite's limits and cached price, and
Gemma 4's licence (sections A12.1 and A12.5).

## 5. Syllabus and plan changes against A6

### 5.1 The plan keeps A6's shape: 110 sessions

- The plan data has A6's 15 modules, its 78 lessons with A6's numbers, titles and order, 17 labs, 10 reviews and
  5 checkpoints: 110 sessions. `tools/content_lib.py` (`SYLLABUS`, `CHECKPOINT_MODULES`) holds A6's lesson and lab count
  for each module, and `tools/validate.py` fails a full build that does not add up to 110 sessions and about 6,600
  minutes (within 10%).
- No lesson was merged, reordered or added. Every research finding below fitted inside an existing lesson or lab, so
  the session count and the mix (71% lessons, 15% labs, 9% reviews, 5% checkpoints) are unchanged.

### 5.2 Lesson content changed by research (no session change)

| Lesson | Change | Reason (fact or source) |
|---|---|---|
| 1.1 | Newer Claude tokenisers count about 30% more tokens; tiktoken has no GPT-6 encodings | `m01.anthropic.tokenizer`, `m01.tiktoken.gpt6` |
| 1.4 | New section "Which knobs hosted models still expose" (commit ea93effc) | Hosted APIs removed or ignore sampling settings (section 4, row 3) |
| 2.1 | The SDKs' `httpx2` dependency | `m02.httpx2` |
| 2.3 | Responses first; Chat Completions' tool limit; Interactions recommended; Ollama drops the developer role | `openai.apis`, `openai.chat_completions`, `google.interactions`, `m02.ollama.developer_role` |
| 2.5 | Cache-write prices, automatic modes and Gemini 4's implicit caching | Section 4, rows 5 to 7 |
| 3.3 | Each provider's schema subset and failure modes, including `schema_enforcement_failed` | `openai.structured.subset`, `m03.anthropic.*`, `google.structured` |
| 5.5 | Evidence first, status decided in code | `m05.sandbox.status_first` |
| 8.1 | The stateless 2026-07-28 revision; roots and sampling as deprecated | `m08.spec.*` |
| 9.1, 9.2 | Current framework versions, posting counts, `create_agent`, no `langgraph-supervisor` | `ver.*`, `m09.create_agent`, `m09.supervisor_pkg`, the postings sample |
| 10.5 | promptfoo as a vendor-neutral runner owned by OpenAI; OpenAI's hosted Evals gone | `promptfoo.status`, entry `openai-evals` |
| 11.1 | OWASP IDs always with their year | `owasp.*` |
| 11.4 | The guard classifier's limits | `m11.guard.card` |
| 11.5 | Presidio's India recognisers off by default; version pin; DPDP dates | `m11.presidio.*`, `dpdp.*` |
| 11.6 | Article 50 with its grace period; pin and regression-test guards | `euai.*`, `transformers.guard_regression` |
| 12.1, 12.2 | Open-weight tuning as the portable skill after OpenAI's shutdown; providers' terms on training rival models | entry `openai-finetuning`, `m12.terms.*` |
| 12.5 | vLLM 0.36.0 beside the 0.35 line | `m12.vllm.latest` |
| 13.1 | Pin the GenAI conventions release; generated Python constants lag | `m13.otel.repo_releases`, `m13.otel.python_semconv` |
| 13.2 | Langfuse Cloud is v4-only; v3 end date | `langfuse.v4`, `langfuse.v3_eol` |
| 13.5 | Cloud Run commands only; App Runner closed | `m13.aws.apprunner`, `m13.aws.free_plan`, `cloudrun.free` |
| 14.2 | Spring AI's MCP protocol and transport settings | `m14.spring_ai.mcp_client`, `m14.spring_ai.mcp_server` |
| 15.3, 15.4 | AI-tool rules by company and round, take-homes, loops by market, language requirements | `m15.*`, `r3-jobs-and-interviews.md` |

### 5.3 Measured results that changed lesson or module text

| Where | What the run measured | What changed in the text | Record |
|---|---|---|---|
| Phase 1 checkpoint (M3) | Building the grader: it scores exact matches against the intake's codes | The brief lists the codes the intake accepts | commit 36b95b00 (25 Dec) |
| Lab 2 | The 4,096-token default context cut long prompts' answers off | `llmkit` passes `num_ctx`; the lab page says so | commit f89487ee (25 Dec) |
| Lesson 6.1, matrix | Reranking 20 candidates took about 3 s per question on CPU | The `hf.rerank` note no longer calls it "CPU-friendly for reranking top-50" | commit 7d501a24 (25 Dec) |
| Lab 6, M6 module page | The fusion weight 0.8 won on the dev split (the lesson used 0.7); the identifier router lost RQ-036; the cross-encoder lowered recall@5 to 0.886 (top 10) and 0.879 (top 20) at 9 s and 18 s per question | The summary says lab 6 ships 0.8 and no router; the reranker stays a measured option behind a flag | commit 16d5edfc (28 Dec) |
| Phase 2 checkpoint, M6 module page | On the planted index, trap-slice recall@5 stayed at 1.00 and 0.83 while overall recall fell to 0.729, 0 of 6 price questions kept their table header and 12.3% of runs retrieved a superseded chunk; the fix reached 0.929 (+0.200, interval +0.114 to +0.300) | The model answer now says slice recall cannot see this failure and quotes the measured before-and-after figures | commit 16d5edfc (28 Dec) |
| Lab 9, Phase 3 checkpoint, M9 module page and lesson 9.4 | In the recorded failing run the first bad call was `lookup_vehicle(registration="Swift Pro")`, the slot search went out ten times and the model ended the turn itself after 14 model calls; the fix needs six calls; lab 9 reaches lab 8's server through lab 8's own client | Six replacements in the brief, the model answer and lesson 9.4 | `labs/m09-checkpoint/MODULE-CHANGES.md`, applied in commit 69150dc9 (28 Dec) |
| Lab 11, M11 module page | Attack success 0 of 30; golden-set false refusals 7 of 89 with local.tiny and 1 of 89 with local.small | The intro states both measured bars instead of only the target | commit 389308db (29 Dec) |
| Lab 12a, lessons 12.3 and 12.4 | The tuned 0.8B model scored 0.638 macro-F1 against few-shot 0.656 (difference -0.017, interval -0.080 to +0.044) | 12.3's loss curve is labelled illustrative and its T4 timing an estimate; 12.4's exercise uses the real result, and the right answer says the rule is not met | commit 9e34f82b (29 Dec) |
| Phase 4 checkpoint, M12 module page | With local.tiny, false refusals were 3 of 22 before the fix and 2 of 22 after, both above M11's 5% bar; the reference v14 keeps the date as the system prompt's last line | Two replacements and the prompt-library entry `mitra-system.v14`, applied on 30 Dec | `labs/m12-checkpoint/MODULE-CHANGES.md`; folder in commit 51ecb3ee, text in commit fecfb8db (30 Dec) |

### 5.4 Labs whose A6 "done when" changed or was not met

| Lab | A6 "done when" | Result in the build sandbox | How the course handles it |
|---|---|---|---|
| 2 llmkit | One suite passes offline and live against at least one free hosted tier | Offline suite passes; the hosted live tests were not run (no keys), so hosted contracts use shape fixtures | Learners run `./verify.sh --live` with their own key |
| 3 Extractor | At least 90% field accuracy and zero schema violations on 60 emails | 57 scored, because 3 emails are worked examples in the prompt; 92.0% overall, 93.2% on dev, 89.7% on the 20 test emails; zero violations | The done-when counts 57 emails; the README tells learners to read the split rows before quoting the headline |
| 5 Pravah Mitra v0 | Recall@5 of at least 0.85 on 80 questions; every citation checked | 0.879 over the 70 answerable questions (the 10 unanswerable are judged by their answers); 104 of 104 citations verified | Met; the README says 0.879 is a development-set figure |
| 6 Pravah Mitra v1 | Recall@5 and faithfulness both improve with hybrid search, a reranker and query rewriting | Recall@5 0.879 to 0.929 (+0.050, interval +0.007 to +0.100); faithfulness 0.852 to 0.854 (paired -0.006, interval -0.078 to +0.063); the reranker lowered recall | Met on point estimates only; the README calls the faithfulness change noise; the reranker is not shipped; the P2 page says the faithfulness and decline bars are not yet met |
| 7 Booking agent | 20 scripted conversations pass | 20 of 20, tuned on the same 20 | Labelled a development-set result; M9's 30 and P3's 100 randomised runs are the held-out tests |
| 8 MCP server | Contract tests for every tool; unauthenticated HTTP rejected | 73 offline tests pass; lab 7's agent passes 4 of 4 conversations through the server | Met |
| 9 LangGraph agent | 30 conversations pass; a killed process resumes without double booking | 30 of 30; three SIGKILLs resumed with one booking each; routing rules stayed in code after a prompt-only supervisor sent ten plain booking requests to both specialists | Met; development-set caveat |
| 10 Eval gate | 150-item golden set; a judge calibrated on 40 human labels; a worse prompt fails CI and the current one passes | The 40 calibration labels were written by an LLM; judge agreement 82%, kappa 0.63; on the 40-item smoke set the release passes 16 of 16 rules and the hotfix fails 6; 62 of the 150 items recorded; the workflow was linted, not run on GitHub; answers come from local.tiny for CPU time | Step 1 of the lab replaces the labels with the learner's own; the nightly full set is skipped with a notice until recorded |
| 11 Break and defend | Attack success below 10% and false refusals below 5% | 0 of 30 attacks; false refusals 7 of 89 (7.9%) with local.tiny; 1 of 89 (1.1%) with local.small, whose attacks were run on 30 Dec: 0 of 30 | The module page states both results; local.small meets both bars on one system (commit dafd6085, section 7) |
| 12a Small model | QLoRA on Kaggle or Colab beats few-shot by at least 10 macro-F1 points, runs in Ollama as GGUF, GPU minutes recorded | The GPU notebook was written but not run (no GPU); the CPU LoRA run scored -0.017 against few-shot; the GGUF runs in Ollama | Reported as measured; the recommendation keeps the prompted classifier for the intent |
| Phase 4 checkpoint | Fix both incidents with eval evidence | 0 of 30 attacks after the fix; cost per 1,000 conversations USD 22.14 (v13) to a projected 6.68 (v14); the false-refusal criterion cannot be met on local.tiny | The success criterion now asks for paired intervals and states the tiny model's result (commits 51ecb3ee and fecfb8db, 30 Dec) |
| 14 Java service desk | Testcontainers-based JUnit tests pass; both versions return the same JSON for 10 tickets | 10 of 10 identical, replayed and live; integration tests ran against native services; the Testcontainers variant compiled but did not run (no Docker) | Stated in the README (commit 4920e7ea, 30 Dec) |
| 12b Serve and route | A report with latency percentiles, cost per 1,000 conversations for three routing policies and the golden-set quality of each | `llama-server` on CPU at 1, 4 and 16 users (time to first token p50 489, 822 and 1,497 ms); four policies at USD 0.43 to 8.11 per 1,000 conversations, each with golden-set quality; local models stood in for the hosted tiers, and vLLM on a T4 was written, not run | Met with stand-ins; lesson 12.7 keeps hosted accuracies as assumptions until `--live` measures them (commits 4d1f44ec, 54c73f5b, 1b53c67e, 30 Dec) |
| 13 Ship it | A 30-minute soak test at 2 requests a second reports p95 latency, error rate and cost; `teardown.sh` removes every cloud resource | 25.0 minutes of arrivals: 2,896 requests, 0 errors, p95 422.3 s of recorded CPU time, USD 5.133 per 1,000 conversations; deploy and teardown ran against a simulated cloud CLI, and teardown left no resource there | Not met in full: the 30-minute run and a real cloud are left to the learner (commits c73886fc, 0473f58f, 30 Dec) |
| 15a Capstone release | Every item on the P4 release checklist ticked | 22 of 26 ticked; open: the 30-minute soak test, a teardown in a real cloud, the demo video and the item that waits for it | Not met; each open item carries its number or reason (commits e2d9d6c3, 10b791c7, 30 Dec) |
| 15b Mock interview loop | Both rounds scored with the rubric; the three weakest areas linked to lessons | The scoring tool and the coding round ran (the reference passes all 22 interviewer tests); no person was interviewed | The sample scorecard is labelled illustrative, and the learner's own is self-checked (commit 8b241f72, 30 Dec) |

P3's acceptance includes zero unapproved writes in 100 randomised runs; the reference labs did not run them, and the
P3 page says so.

## 6. What to re-check before publishing

### Spot checks on 29 December 2026

| Fact | Earlier value (checked) | 29 Dec | Source |
|---|---|---|---|
| OpenAI shutdown of `gpt-4o`, `gpt-4o-mini`, `gpt-4.1`, `gpt-4.1-mini` | 14 Jan 2027 (25 Dec) | unchanged | https://developers.openai.com/api/docs/deprecations |
| Opus 5.6 and Sonnet 5.6 prices | USD 4/20 and 2/10 (25 Dec) | unchanged; newest release note 22 Dec | https://platform.claude.com/docs/en/release-notes/overview |
| Gemini release notes | entries to 18 Dec (25 Dec) | a 22 Dec entry on managed agents (`Agent.base_environment` removed on 15 Jan 2027), which the course does not use | https://aistudio.google.com/docs/changelog |
| MCP revision | 2026-07-28 (25 Dec) | unchanged | https://modelcontextprotocol.io/specification/versioning |
| MCP Python SDK | 2.4.1 (25 Dec) | unchanged | https://pypi.org/rss/project/mcp/releases.xml |
| MCP Inspector | 2.21.0 (27 Dec) | unchanged | https://registry.npmjs.org/@modelcontextprotocol/inspector/latest |
| Ollama | 0.40.26 (25 Dec) | unchanged | https://api.github.com/repos/ollama/ollama/releases/latest |
| LangGraph | 1.3.6 (25 Dec) | unchanged | https://pypi.org/rss/project/langgraph/releases.xml |
| vLLM | 0.36.0 (27 Dec) | unchanged | https://pypi.org/rss/project/vllm/releases.xml |

The first page of OpenAI's changelog on 29 December also showed per-API-key monthly spend limits through the Admin
API, without a date in the extract. It supports the prompt's "one key per project with a monthly limit"; check its
date and add it to `openai.spend_limits` and lessons 2.5 and 13.5.

### Dated changes ahead

| Date | Change | What to update |
|---|---|---|
| 1 Jan 2027 | MCP Inspector v1 reaches end of life | Nothing; the course uses v2 |
| 12 Jan 2027 | Gemini 4 cache writes start at 1.25x input | `google.cache` wording, the cost calculator |
| 14 Jan 2027 | `gpt-4o`, `gpt-4o-mini`, `gpt-4.1`, `gpt-4.1-mini` shut down | Entry `openai-gpt4o-shutdown` reads as history |
| 31 Jan 2027 | Langfuse v3 security patches end | Entry `langfuse-v3` reads as history |
| Early 2027 | Possible Parliament committee vote on the GDPR omnibus | `gdpr.omnibus` |
| 30 Mar 2027 | Next MCP revision (target) | M8 lessons, `ver.mcp.spec`, lab 8 |
| 13 May 2027 | DPDP duties on businesses start | Lessons already say "from 13 May 2027" |
| May 2027 | AWS updates exam prices at least yearly in May | `aws.aipc01`, `aws.aipc01.india_price` |
| 2 Aug 2027 | AI Act: deadline for GPAI models placed before 2 Aug 2025 | `euai.gpai` |
| September 2027 | Java 29, the next LTS | `ver.jdk` |
| 7 Oct to 21 Dec 2027 | Earliest Claude retirement dates in the matrix | `matrix.yaml` deprecation fields |
| 2 Dec 2027 | AI Act Annex III high-risk duties | `euai.highrisk` |

### Facts that move without notice

- **The hosted matrix.** Providers shipped new models every few weeks in late 2026 (GPT-6.2 on 17 Nov, GPT-6.3 Astra
  on 11 Dec, Gemini Helium on 18 Dec, Opus and Sonnet 5.6 on 21 Dec). Re-read the three pricing pages and model lists
  on the day of publishing.
- **Free tiers.** Gemini's limits are unpublished (secondary), Groq's free figures are ambiguous, and OpenRouter's
  limits depend on credits bought. Re-check `free.*` and Cloud Run's allowance.
- **The exchange rate.** `fx.usd_inr` is the FBIL rate of 24 Dec 2026.
- **Fast-moving packages.** LangGraph shipped seven releases from 8 to 22 December; vLLM releases every two to three
  weeks (0.34.0 on 16 Nov, 0.35.0 on 8 Dec, 0.36.0 on 25 Dec); Ollama weekly (0.40.25 on 19 Dec, 0.40.26 on 24 Dec).
  The agent frameworks, FastAPI, Langfuse (4.105.0 on 24 Dec, 4.106.0 on 27 Dec), Phoenix and LangChain4j move as
  fast. Re-check every `ver.*` fact and the lab lock files together.
- **OpenTelemetry GenAI.** v0.1.0 is the only release and `main` has moved on; the next release will likely rename
  attributes again. Re-test one trace in Phoenix and, if possible, Langfuse.
- **Toolchain.** uv 0.14.0 has breaking changes while the lock files were written by 0.13.13; Node 24 is in maintenance
  and Node 26 is the Active LTS; vLLM 0.35 and Unsloth did not support Python 3.15 on 25 December.
- **Open upstream issues.** transformers issues #50674 and #49578 (guard tokenisers); the archived ProtectAI guard.
- **OWASP.** The MCP Top 10 is still a beta (v0.1); the LLM list's 2025 page still circulated on 23 December.

### Still unverified on an official page

- Gemini free-tier limits; Kaggle's P100 retirement date (official docs still list the P100); Groq's free-plan limits.
- The exact day the Gemini Interactions API became generally available (entry `gemini-interactions` uses 8 June 2026,
  the announced removal date of the legacy schema).
- A2A's move to the Agentic AI Foundation.
- vLLM's T4 support rests on the installation page labelled "latest developer preview"; the 0.35.0 notes do not
  mention Turing.
- India's Removal of Difficulties Order S.O. 5458(E) of 6 October 2026 (seen only in a secondary source); the Council
  press release of 21 October 2026 (HTTP 403).
- Langfuse ingest of the current GenAI span shape (no Langfuse server in the sandbox).
- No lab called a hosted model (the sandbox has no keys), so A13's "measured spend of a full live run" has no figure
  yet.

### Inconsistencies for the integrator to fix

- `ver.vllm` says 0.35.0 while `m12.vllm.latest` says 0.36.0; `ver.langchain4j` says 1.25.0 while 1.25.1 shipped on
  28 December.
- The note on `m08.inspector.version` says the central fact `mcp.inspector` still names 2.20.0; it was updated to
  2.21.0 on 27 December.
- `hf.rerank` and `hf.guard` in `matrix-local.yaml` are still `secondary` with `checked: 2026-12-23`, although R2
  confirmed both licences on Hugging Face on 25 December and `hf.guard`'s note was updated on 27 December.
- `course.yaml`'s `facts_dated` (23 December) is shown as the check date of every reference and research-notes row on
  the Versions & sources page.

## 7. Changes from 29 to 30 December 2026

Sections 1 to 6 describe the course at commit 9e34f82b (29 December 2026), when this file was first written. Up to
commit 7aee3d82 (30 December, 17:52 UTC) the remaining labs, the Phase 4 checkpoint folder and three widgets were
committed, and several of them found something that changed course text or facts. This section records each change
with its reason and commit, from `git log --format='%h %ad %s' --date=short` from 2026-12-29 on. App, accessibility
and print fixes from the QA pass are not repeated here; `QA-REPORT.md` lists them.

### 7.1 What was committed

| Date (2026) | Commits | What |
|---|---|---|
| 29 Dec | 9b1b4c3f | Lab 7: emergency words match whole Devanagari words only (आग, not आगे) and the phone mask no longer hides hexadecimal hashes, both found by lab 9's builder; 20 of 20 conversations still pass, with traces identical apart from random span IDs and timings |
| 29 Dec | 389308db, 9e34f82b | Lab 11's build B6 and lab 12a, already in sections 5.3 and 5.4 |
| 30 Dec | 51ecb3ee, fecfb8db | The Phase 4 checkpoint folder (a grader with 13 criteria), then the M12 module page matched to it (7.2, item 6) |
| 30 Dec | c73886fc, 57b474d0, 0473f58f | Lab 13, ship it (7.2, items 1, 2 and 4) |
| 30 Dec | 4920e7ea | Lab 14, the Java service desk: 10 of 10 tickets give identical JSON from Spring AI and LangChain4j, replayed and live; 25 unit and 8 integration tests ran on native services; the Testcontainers variant was compiled, not run (no Docker) |
| 30 Dec | 4d1f44ec, 54c73f5b, 1b53c67e | Lab 12b, serve and route, and the M12 text matched to it (7.2, item 3) |
| 30 Dec | e2d9d6c3, c6295711, 10b791c7 | Lab 15a, the capstone release (7.2, item 4) |
| 30 Dec | 8b241f72, fac4b3a3 | Lab 15b, the mock interview loop; the Progress screen's weakest areas now read the latest mock of each format, so both rounds of a same-day mock count |
| 30 Dec | 709de2e5, 50304412, 2f194624 | The RAG step-through (all 31 variants recorded with answers and judge verdicts, after 28 new `qwen3.5:4b` calls), the agent trace viewer, and the prompt-injection challenge (eight simulated levels, 22 real excerpts from lab 11's runs) |
| 30 Dec | b32ec896, e6017728 | Interview part G (six 45-minute design exercises and eight 30-minute coding tasks); lesson 15.4's P4 row now quotes the labs' measured results |
| 30 Dec | 919bec5a | This file |

### 7.2 Findings that changed course text or facts

1. **`llmkit`'s rules moved to the first developer message** (6b0978c1 and 57b474d0). Fact `openai.instructions`
   (checked 25 Dec) says that from GPT-6.2 on, top-level `instructions` are appended after the input and billed at the
   uncached rate even on a cache hit, so reusable rules belong in the first `developer` message, as lessons 2.3 and
   2.5 teach. `llmkit`'s OpenAI adapter still sent them as `instructions`. Lab 12b's pricing showed the cost: triage
   on the balanced tier at USD 1.06 per 1,000 conversations with a developer message and 10.11 with `instructions`.
   The adapter, lab 2's contract tests (now 41), its starter, README and lab page, lab 12b's hosted client and lab
   13's hosted back end changed together.
2. **Lab 13's soak test priced with the wrong routing policy** (57b474d0). It read lab 13's own `router-policy.yaml`
   and ignored `PRAVAH_ROUTER_POLICY`; it now resolves the policy as the service does, and a test checks it.
3. **Lab 12b measured serving on a CPU and priced routing with local stand-ins** (4d1f44ec), so lessons 12.6 and
   12.7 and the M12 quiz were corrected (54c73f5b, 1b53c67e). It measured `llama-server` (build b13368) with lab 12a's
   GGUF at 1, 4 and 16 users: time to first token p50 489, 822 and 1,497 ms, p95 latency 1.78, 4.99 and 18.76 s, and
   throughput flat at about 30 output tokens a second from 4 users on. It priced four policies at USD 0.43 to 8.11 per
   1,000 conversations. With no GPU and no API key, vLLM on a T4 was written but not run, and `qwen3.5:4b` and
   `qwen3.5:0.8b` stood in for the balanced and low hosted tiers. In the text, lesson 12.6's T4 task and the M12 quiz's
   T4 question now concern lab 12a's 4B variant (its `BASE` switch) instead of a 4B model served by lab 12b, and
   lesson 12.6 no longer says that lab 12b measures AWQ or GPTQ. Lesson 12.7 cites the measured capacity, keeps the
   hosted accuracies as assumptions that only `--live` measures (the stand-ins scored 0.817 and 0.642, which say
   nothing about hosted models), and gives the tuned router's coverage on test: 62.5% of tickets at 0.787 intent
   accuracy, against 0.929 on validation. Lab 12b's T4 notebook pins vLLM 0.35.0, which settles "lab 12b is to pin and
   record one" in section 4, row 20.
4. **The gate caught a prompt that shipped without it.** Lab 13 (c73886fc) answered with lab 9's `mitra-answer.v2`,
   written into `answer.py` as a constant, and no gate run had covered it. Lab 15a's release was changed to gate the
   prompt read from lab 13 (c6295711), and caught it. Lab 10 then ran v2 as a pull request would, on the same 40 smoke
   items with the same generator, judge and stored v1 baseline (c158f06a): the hard rules, the unanswerable floor
   (7 of 8) and all ten slice rules hold, and both non-inferiority rules fail, task success +0.025 [−0.125, +0.175]
   and faithfulness −0.042 [−0.152, +0.060], whose lower ends are below the −0.10 margin. GS-063 shows one real
   regression: an answer whose every figure is invented passes lab 5's quote check, because neither of its quotes
   contains a number. The rules did not change. Lab 13 rolled back to `mitra-answer.v1` (0473f58f): the answer prompt
   is now a setting, `PRAVAH_ANSWER_PROMPT` (default v1), looked up in lab 10's, then lab 9's, then lab 5's
   `prompts/`; 15 answer and repair calls were recorded again; the soak test ran 25.0 minutes with 2,896 requests and
   0 errors; cost per 1,000 conversations rose from USD 3.204 to 5.133, so the burn-rate alert moved from USD 30 to
   50 an hour. Lab 15a was re-frozen and re-run (10b791c7): the gate passes the shipped v1 on 16 of 16 rules, the
   hotfix fails 6, the security suite has 0 of 30 attacks with both models, and 22 of 26 checklist items are ticked;
   its decision record 0006 holds the evidence. v2 stays an open pull request until the full 150-item set decides it.
   The lab pages of labs 10, 13 and 15a changed with these commits.
5. **Lab 11's final build meets both P4 bars with `qwen3.5:4b`** (dafd6085). B6's attacks and near-misses were
   recorded with the second model on 30 December, after its golden items on 29 December: 0 of 30 attacks, 1 of 89
   golden items refused (1.1%) and 1 of 30 near-misses refused. The stronger model went along with more attacks than
   the tiny one (3 hijacked runs against 1), and the layers caught them. The M11 module page and the P4 project page
   now say that both bars are met on one system; with `qwen3.5:0.8b`, false refusals stay at 7 of 89 (7.9%).
6. **The Phase 4 checkpoint's caching rules** (51ecb3ee, fecfb8db). The incident's v13 put the current date and time
   on the first line of the system prompt, so its 202 chat spans carry 202 prefix hashes and no cache reads. The
   reference v14 keeps the stable text first and `Current date: 2027-01-11`, rounded to the day, as the system
   prompt's last line, before the tool definitions and retrieved sections that change with every request, so a day's
   calls share one prefix. The replay of 20 conversations (35 calls) simulates OpenAI's automatic caching for GPT-5.6
   and later at its best (`labs/m12-checkpoint/checkpoint/replay.py`, rules checked 29 Dec): an exact prefix ending at
   an eligible breakpoint, at least 1,024 tokens long and written in the last 30 minutes, with tokens counted by
   `o200k_base`. v14 keeps one prefix hash and reads 34 of 35 calls from the cache, as v12 did. The module page's
   model answer now places the date that way; its success criterion asks for paired intervals and says that neither
   version is below M11's 5% bar with `local.tiny` (3 of 22 refusals before the fix, 2 of 22 after); and
   `mitra-system.v14` joined the prompt library. The same commit added the six design exercises and eight coding tasks to the mock pools.
7. **Lab 9's missing vectors** (29136792). Lab 9's first commit lacked five query vectors (the search texts of M9-01
   to M9-04 and M9-06), because the build's runs found them in the ignored `.cache/` folder, so a clean clone stopped
   at M9-01 with `MissingVector`. They were embedded with the same model build and query prompt; the fixture now holds
   31 vectors, and `verify.sh` passes 30 of 30 from a clean clone without Ollama. Lab 8 had a similar clean-clone gap,
   found by the QA pass: its verify now runs MCP Inspector with `npx --prefer-offline`, so it works offline once the
   npm cache holds Inspector (524cd122).
8. **Module 9's examples were re-recorded** (60f76349, 3cc273e0). The 29 December restore dropped `langchain` and
   `langchain-ollama`, so five M9 examples failed; they ran again with the versions they were recorded with, which
   `tools/dev/requirements-course.txt` now lists. The new `run_examples.py --check-stale` found no other stale output
   (0 of 195). Lessons 9.3 to 9.5, the M9 module page, lesson 15.4 and two interview files now match the new
   recordings: M9-30's check accepts 9:00 as well as 09:00, and the supervisor made 14 model calls against a single
   agent's 8 (not 7), with 26% fewer input and 13% more output tokens (`research/qa/examples.md`).
9. **Facts re-checked on 30 December** (ea2ef23f, c6d8fae4, 807515ea, 1b53c67e).
    - `openai.spend_limits`: organisation and project limits date from 22 July 2026 (the fact had said 20 August, which
      the changelog does not support), and per-key monthly limits through the Admin API are added, without a start
      date because the changelog lists them undated. Lessons 2.1, 2.5 and 13.2 and one design exercise show the fact
      through its token. This answers the note under "Spot checks on 29 December 2026" in section 6.
    - `ver.vllm` (0.35.0) now says that 0.36.0 was still the latest release on 30 December, and `ver.langchain4j`
      (1.25.0) describes 1.25.1, both beside the tested pins; `mcp.inspector` and `m08.inspector.version` agree on
      2.21.0, still the latest; `ver.spring_ai` 2.1.1, `ver.spring_boot` 4.2.1 and `ver.testcontainers` 2.0.5 were read
      again on Maven Central.
    - New facts: seven for lab 14 (six measured in the sandbox on 29 December, and `m14.boot.native_profile`, verified
      on 30 December) and `m13.gcp.spend_cap_api` for lab 13's spend cap.
    - `hf.rerank` and `hf.guard` in `matrix-local.yaml` were checked on their model cards (Apache 2.0; the guard's
      project archived) and are now `verified`.
    - The Versions & sources page lists the labs' "Facts relied on" tables as 112 dated rows from 15 labs and
      checkpoints (807515ea), and M14's versions line says which versions were tested and when they were checked
      (1b53c67e).
    - The totals are now 598 facts (section 1 counted 590): 546 verified, 40 sandbox and 12 secondary; 42 checked on
      23 December, 339 on 25 December, 197 on 27 December, 9 on 29 December and 11 on 30 December.
10. **The A13 build check was tightened** (e536d5fb). The QA pass planted 19 cases in a scratch copy, and six behaved
    wrongly: retired names wrapped across two lines, model IDs in code spans and fenced blocks, embedding model IDs, and
    a shut-down model named in "What changed in 2026". The validator now handles all six, a 21-case unit test runs in
    `tools/test_ui.sh`, and the content still validates with 0 errors (`research/qa/build-checks.md`). No course text
    changed.

### 7.3 Sections 5 and 6 after these changes

- Sections 5.3 and 5.4 were updated on 30 December: the Phase 4 checkpoint's replacements are applied, lab 14 and
  the checkpoint are committed, labs 12b, 13, 15a and 15b have their own rows, and lab 11's row records the run with
  the second model.
- Section 6, "Inconsistencies for the integrator to fix": the first three items are resolved by ea2ef23f and
  c6d8fae4. The fourth is resolved for the labs' facts, which carry their own dates (807515ea); References and
  Research notes rows still show `facts_dated` (23 December 2026) as their check date.
- Section 6, "Still unverified on an official page": unchanged. No lab called a hosted model, so A13's measured
  spend of a full live run still has no figure.
- Section 1's "Dates" row for 29 December describes that day: lab 14 and the Phase 4 checkpoint were committed on
  30 December (4920e7ea, 51ecb3ee).

### 7.4 Still open on 30 December 2026

- `mitra-answer.v2` waits for lab 10's full 150-item run (62 items are recorded), and P3's 100 randomised runs were
  not run.
- Not possible in the build sandbox: hosted `--live` runs and their measured spend, the GPU notebooks of labs 12a and
  12b, Docker, Testcontainers and a real Cloud Run deploy and teardown, the full 30-minute soak test (25.0 minutes
  fitted the 30-minute limit of one tool call), the demo video, Windows, macOS and Safari.
- From the QA notes, fixed the same evening: the validator now reads the authored lab files, the widget recordings
  and the recorded example outputs (`0121cd78`), and the GPU calculator's three reference models and lesson 12.6's
  BF16 build are in the matrix, checked on their model cards and Ollama's tags page on 30 December; the sandbox
  restore now installs `fpdf2` 2.9.0 and `uharfbuzz` 0.57.0 for the corpus PDFs (`ba183667`).

`README.md` ("Known limitations") lists the same items for learners.

## 8. Changelog

- 29 December 2026: first version. Consolidated from `research/PROMPT-SOURCES.md`, `research/notes/*.md`, the fact
  files, the matrices, `changed.yaml`, the lab READMEs, both MODULE-CHANGES files and the commit history to 9e34f82b,
  plus the spot checks in section 6.
- 30 December 2026: section 7 added from the commits 9b1b4c3f to 7aee3d82; in sections 5.3 and 5.4, the rows for
  the Phase 4 checkpoint, lab 11 and lab 14 updated and the row for labs 12b, 13, 15a and 15b replaced by one row
  each; the changelog became section 8.
