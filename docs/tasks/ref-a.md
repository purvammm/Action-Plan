# Task: reference pages: glossary (120+ terms), command and API quick reference, checklists

Read docs/AGENT-BRIEF.md first. Then research/COURSE-PROMPT.md A11 (cheat sheets, glossary, extra pages: design-review
checklist and printable launch checklist), B2 (Reference screen), B8 (content quality), docs/AUTHORING.md §4.8, §5
(tokens), §9 (style) and src/app/37-reference.js (what the app shows). You own src/content/reference/glossary.yaml,
commands.yaml and checklists.yaml. If they exist from an interrupted attempt, review and continue.

- glossary.yaml: `terms: [{term, aliases, def, lesson, see}]`, at least 120 terms across all 15 modules: every term a
  lesson defines that a learner may look up later (tokeniser, BPE, KV cache, top-p, min-p, logprobs, structured outputs,
  prompt caching, embedding, HNSW, ef_search, IVF, BM25, RRF, cross-encoder, recall@k, nDCG, faithfulness, chunking,
  HyDE, GraphRAG, ReAct, tool calling, idempotency key, MCP, Streamable HTTP, confused deputy, tool poisoning, rug pull,
  LangGraph checkpointer, interrupt, memory poisoning, plan-then-execute, golden set, LLM-as-judge, Cohen's kappa,
  bootstrap interval, prompt injection, indirect injection, exfiltration, excessive agency, guardrail, PII, DPDP,
  LoRA, QLoRA, NF4, DPO, GRPO, GGUF, PagedAttention, continuous batching, speculative decoding, TTFT, p95, OpenTelemetry
  GenAI conventions, SSE, Spring AI advisor, AiServices, ...). `def` is one to three plain sentences in the course's own
  words; `lesson` is the id of the lesson that teaches it (check that it exists); `aliases` carry US spellings and
  abbreviations for search (tokenizer, optimize, LLM-as-a-judge); `see` lists related terms that exist in the file.
- commands.yaml: `groups: [{id, title, items: [{cmd, what, lang, os}]}]`: the commands and API calls the course really
  uses, taken from the lessons' worked examples and the labs' READMEs (uv, Ollama, llama.cpp, psql and pgvector SQL,
  Qdrant, pytest and the labs' verify scripts, promptfoo, MCP Inspector, Phoenix, Docker and Compose, gcloud deploy and
  teardown, Maven, git for the eval gate). Copy commands exactly from where they ran; use `{{model:...}}` tokens for
  model IDs (the build resolves tokens in `cmd`); mark `os` only where commands differ (Windows 11 with WSL 2 first).
- checklists.yaml: `checklists: [{id, title, intro, printable: true, sections: [{title, items}]}]`: a design-review
  checklist for LLM features and a printable launch checklist, each item a concrete check tied to what the course
  teaches (evals and gates, retrieval quality, injection and exfiltration defences, PII and logging, cost caps and
  budgets, latency budgets, fallbacks and human handover, AI disclosure under EU AI Act Article 50 with
  {{fact:euai.art50}}, observability and alerts, rollback and teardown).

Validate (`tools/validate.py --quiet`: no errors from your files) and check in a preview build (`tools/build.py --out
/root/.cache/preview/<you>.html`) that Reference → Glossary, Commands and Checklists render and search finds terms by
their aliases, with zero console errors. Final report ≤ 250 words.
