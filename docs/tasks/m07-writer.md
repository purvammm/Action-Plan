# Task: module writer for M7 "Tool calling and agent design"

Read docs/AGENT-BRIEF.md and docs/MODULE-WRITER-BRIEF.md and follow both exactly. If src/content/m07/ already
holds files from an interrupted attempt, review them and continue. Save each lesson as soon as it is written.

You own src/content/m07/ except lab files: l1.yaml … l5.yaml, module.yaml, facts.yaml.

Lessons (A6 M7): 7.1 Tool-calling mechanics (tool definitions as JSON Schema, tool choice auto/required/none/named,
parallel calls, strict mode, tool results and errors as messages, provider differences); 7.2 The agent loop by
hand (ReAct, stop conditions, step and token budgets, loop detection, timeouts, deterministic code around a
non-deterministic core, logging every step); 7.3 Designing tools (narrow vs broad, descriptions as prompts,
argument validation, read vs write tools, idempotency keys, summarised outputs, errors the model can act on,
least-privilege credentials per tool); 7.4 Workflows vs agents (prompt chaining, routing, parallelisation,
orchestrator-workers, evaluator-optimiser, plan-then-execute; the least autonomous design that works);
7.5 Memory and state (message history, working state, long-term memory, summarisation, retention and consent,
memory poisoning). Closing session: review. Lab "Service-booking agent from scratch" (P3) is built by a lab
builder: call it lab 7.

Notes:
- Real runs: tool calling against local models through Ollama (native /api/chat tools and the OpenAI-compatible
  endpoint; check what works with {{model:local.small}}), and the fake Pravah service API in
  labs/shared/pravah_api (read its README; import it in examples via sys.path or install it into the course venv
  with `uv pip install -e labs/shared/pravah_api`) for lookup_vehicle, check_warranty, find_slots, book_slot
  (approval required), create_ticket. Show a real hand-written ReAct loop with a step budget, a real loop caught
  by loop detection (the API's unhelpful-error fault mode), idempotency keys preventing a double booking, and
  structured tool errors. Agent prompts must say approval happens in the app, not in chat.
- Facts: providers.yaml (tool-calling and strict-mode facts; add m07 facts verified on official docs for tool
  choice and parallel tool calls at OpenAI, Anthropic, Gemini and Ollama).
- Prepare for must-include questions 21 (tool calling at the API level, incl. parallel calls) and 22 (workflow
  or agent; safeguards for an agent that books appointments).
- Story: Pravah Mitra starts booking service slots; the pre-Diwali rush is coming (M9).
- Cheat sheet: tool design and agent loops.

Validate with --strict (a missing-lab-page error is expected) and run all examples. Final report ≤ 250 words.
