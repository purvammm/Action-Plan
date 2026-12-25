# Task: lab builder for lab 2 "One client, four back ends" (P1)

Read docs/AGENT-BRIEF.md and docs/LAB-BUILDER-BRIEF.md and follow both exactly. If labs/m02-llmkit/ already
holds files from an interrupted attempt, review them and continue. Save work as you go.

You own labs/m02-llmkit/, src/content/m02/lab1.yaml and src/content/prompts/m02.yaml (only if the lab uses
versioned prompts). Read the M2 lessons first (src/content/m02/*.yaml) and the provider facts in
src/content/facts/providers.yaml (anthropic.version removes temperature/top_p/top_k; openai.reasoning.effort;
streaming event names; rate-limit headers; error shapes; token counting) and research/notes/r1-providers.md.

Syllabus (A6): `llmkit`, one interface over OpenAI, Anthropic, Gemini and Ollama with streaming, retries
(backoff with jitter, honouring Retry-After), timeouts, a daily token budget and JSONL cost logs; done when one
pytest suite passes offline against Ollama and fixtures, and live against at least one free hosted tier.

Design:
- solution/ is an installable package `llmkit` (src layout): later labs depend on it as
  `llmkit = { path = "../m02-llmkit/solution", editable = true }`. Small typed public API (Pydantic v2):
  `Client` with `complete()`, `stream()`, `complete_json(schema)`; a per-model capability table (accepted
  parameters; drop or reject unsupported ones explicitly, never silently); `Budget` (daily tokens, hard stop);
  `CostLog` (JSONL: time, provider, model, tokens in/out/cached, latency, USD cost from a dated price-table file
  the learner can update); ordered fallback chain.
- Official SDKs: OpenAI (Responses), Anthropic (Messages), google-genai; Ollama via native or OpenAI-compatible
  API. Offline tests: recorded fixtures (JSONL from real local Ollama runs; hosted back ends replay HTTP shapes
  from the official API references with respx/httpx MockTransport, labelled in fixtures/README.md as "shape
  fixtures from the API reference, not recorded calls"), fault injection (429 + Retry-After, timeouts, 500s,
  stream cut mid-way), budget tests. Live tests only with `--live` and keys in `.env` (Gemini free tier first);
  they cannot run here: say so on the lab page.
- verify.sh / verify.ps1: offline suite (fixtures + local Ollama with {{model:local.tiny}}; `with-ollama`
  here), short summary, PASS/FAIL; `--starter` runs the learner's starter (fails honestly); `--live` adds live.
- Starter: numbered steps matching the lab page (`# Step 3: ...`, `raise NotImplementedError("Step 3: ...")`;
  the validator rejects the word TODO in app content).
- Lab page (AUTHORING §4.3) for a realistic 60 minutes.

Final report ≤ 250 words, including llmkit's public API for later lab builders.
