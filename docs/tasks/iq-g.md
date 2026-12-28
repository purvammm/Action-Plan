# Task: interview part G: designs.yaml (the six timed design exercises and the coding pool)

Read docs/AGENT-BRIEF.md and docs/INTERVIEW-WRITER-BRIEF.md and follow both. You own src/content/interview/designs.yaml.
If it exists from an interrupted attempt, review and continue. Read research/COURSE-PROMPT.md A10 ("Design and coding
exercises", mock-interview formats), AUTHORING §4.7, src/app/36-interview.js (what the app shows for designs and
coding), M15 lessons 15.1 (design method, worked designs) and 15.3 (coding rounds), and the bank's
questions-system-design.yaml (ten other designs; do not repeat them).

- `designs:` the six A10 exercises, each a 45-minute timed design with `id, title, minutes: 45, prompt, clarify,
  estimates, architecture, diagram (AUTHORING §7 spec), deep_dive, safety_cost_ops, followups, rubric_notes`: a support
  assistant for 10 lakh users with RAG, tools and human handover; document Q&A with document-level permissions; extraction
  of 1 crore invoices a month with batch APIs; an LLM gateway with routing, caching and budgets; a multilingual voice
  booking assistant; an evaluation platform shared by many teams. Estimates use {{price:...}}, {{fact:fx.usd_inr}},
  {{fact:batch.openai}} style tokens and {{usd:...}} for illustrative arithmetic; cite the course's measurements where
  they ground a choice. Where M15 lesson 15.1 already works through a design (document Q&A, LLM gateway), keep this
  version consistent with it but written as an interview exercise with rubric notes, not a copy.
- `coding:` the practical coding pool: the six 15.3 tasks as interview variants with a different twist so the lesson's
  solutions are not the answers (for example BM25 with incremental indexing, weighted RRF with ties, a table-aware
  chunker, a repair loop that reports errors per field, a token-bucket async caller, a paired-bootstrap eval harness),
  plus an agent loop with two tools and a step budget, and an SSE endpoint in FastAPI with cancellation. Each has
  `id, title, minutes: 30, prompt, starter, tests, solution, explain`; `solution` + `tests` must pass when run
  together with /root/.cache/venvs/course/bin/python (pytest-style plain asserts; the FastAPI one may use
  fastapi.testclient), and `starter` must fail the tests.

Validate (`tools/validate.py --quiet`: no errors from your files), run every coding task's solution and tests (and the
starter, which must fail), and check in a preview build that Interview → Designs and the coding pool render with zero
console errors. Final report ≤ 250 words.
