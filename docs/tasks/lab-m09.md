# Task: lab builder for lab 9 "Pravah agent on LangGraph" (P3) and the Phase 3 checkpoint folder

Read docs/AGENT-BRIEF.md and docs/LAB-BUILDER-BRIEF.md and follow both. Read the M9 lessons and module.yaml (its
`checkpoint`), lab 7 (labs/m07-booking-agent: loop, guards, traces), lab 8 (labs/m08-mcp-server: MCP tools and auth),
lab 6 (labs/m06-pravah-mitra-v1: retrieval for the manual expert), labs/shared/pravah_api and
labs/data/pravah/agent-scenarios/ (m09-scenarios.jsonl: 30 conversations; README for the format and checker).

You own labs/m09-langgraph-agent/, labs/m09-checkpoint/, src/content/m09/lab1.yaml, src/content/prompts/m09.yaml.

Syllabus (A6 M9 lab): port the agent with a Postgres checkpointer, an approval interrupt before book_slot and a
supervisor routing between a manual expert (RAG) and a booking agent (MCP tools); done when 30 conversations pass and
a killed process resumes from its checkpoint without double-booking.

Notes:
- LangGraph as installed in the course venv (pin it in the lab's pyproject); Postgres checkpointer via `with-pg`
  here (compose.yaml for learners); the booking agent calls lab 8's MCP server; the manual expert uses lab 6's
  retrieval with an in-memory index over cached embeddings so tests run without a database. Approval decisions are UI
  events (the scenarios script them); agent prompts say approval happens in the app.
- The kill-and-resume test kills the process between the approval and the booking for real (a subprocess), resumes
  from the checkpoint and proves exactly one booking exists (idempotency keys, as lesson 9.3 showed).
- Traces: the same OpenTelemetry-shaped JSONL spans as lab 7 (gen_ai.* attributes, pravah.* for approvals and
  routing), so the agent trace viewer widget can replay runs from both labs.
- Model calls are slow on CPU (about 50 s each under load): record every model response to resumable fixtures
  (model, parameters, date) with `WITH_OLLAMA_PRIVATE=1 with-ollama ...`, keep each tool call under 28 minutes;
  verify replays all 30 conversations offline through the real graph and the real fake API and checks them with the
  scenario checker; `--live` re-runs. Never edit scenario expectations; improve tools, prompts and code guards
  honestly and report the pass count and what you changed.
- Checkpoint folder `labs/m09-checkpoint/`: implement exactly what src/content/m09/module.yaml `checkpoint`
  describes: a recorded failing trace (scenario M9-27: find_slots looping on "Kondapur" and "12/01/2027", a loop plus
  wrong arguments), a starter that reproduces it from recorded model responses, a grader for the learner's fix, verify
  scripts and a reference solution. Report any mismatch with the module text as an exact change.

Validate with `tools/validate.py --module m09 --strict` (must pass). Final report ≤ 250 words with measured numbers.
