# Task: lab builder for lab 7 "Service-booking agent from scratch" (P3)

Read docs/AGENT-BRIEF.md and docs/LAB-BUILDER-BRIEF.md and follow both. Read the M7 lessons (src/content/m07/*.yaml:
the raw ReAct loop, budgets, loop detection, idempotency keys, structured tool errors, memory), labs/shared/pravah_api
(README, client, tools.py, scenarios.py: the scenario runner and checker) and
labs/data/pravah/agent-scenarios/README.md and m07-scenarios.jsonl (20 scripted conversations with checkable
expectations).

You own labs/m07-booking-agent/, src/content/m07/lab1.yaml, src/content/prompts/m07.yaml.

Syllabus (A6 M7 lab): a raw-SDK agent with lookup_vehicle, check_warranty, find_slots, book_slot (approval
required) and create_ticket against the fake Pravah API; done when 20 scripted conversations pass, including
refusals, approvals, tool errors and a loop-prone case, each with a JSONL trace.

Notes:
- "Raw SDK": the official OpenAI SDK against Ollama's OpenAI-compatible endpoint, or Ollama's native /api/chat
  tools (whichever lessons 7.1-7.2 showed works reliably with {{model:local.small}}); no agent framework. The loop
  enforces in code what must never depend on the model: approval before book_slot (scripted approval decisions are
  UI events, never chat text: agent prompts say approval happens in the app), step and token budgets, loop
  detection, idempotency keys, per-customer authorisation tokens.
- Traces: one JSONL file per conversation, one span per line, shaped like OpenTelemetry GenAI spans so the agent
  trace viewer widget can replay them later: trace_id, span_id, parent_span_id, name, start and end times, status,
  and attributes such as gen_ai.operation.name (chat, execute_tool), gen_ai.provider.name, gen_ai.request.model,
  gen_ai.usage.input_tokens, gen_ai.usage.output_tokens, gen_ai.tool.name, gen_ai.tool.call.id (see the fact
  otel.genai.attrs in src/content/facts/versions.yaml and use the names it records), plus the course's own
  pravah.* attributes for approval decisions and budgets. Content capture is opt-in: record message content only in
  a separate field the viewer can hide, never customer phone numbers in plain text outside the fixtures.
- Model calls are slow on CPU: record every model response to resumable fixtures (model, parameters, date) with
  `WITH_OLLAMA_PRIVATE=1 with-ollama ...` (AUTHORING §1), each tool call under 28 minutes; verify replays the 20
  conversations offline through the real loop and the real fake API, checks each with the scenario checker and
  prints PASS/FAIL; `--live` runs them against the local model again.
- If some scenarios fail with the local model, improve tool design, prompts and code guards honestly (lesson 7.3),
  and report the final pass count; never edit the scenario expectations.

Validate with `tools/validate.py --module m07 --strict` (must pass). Final report ≤ 250 words with measured numbers
(pass count, steps and tokens per conversation, latency).
