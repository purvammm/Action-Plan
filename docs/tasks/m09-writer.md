# Task: module writer for M9 "LangGraph, multi-agent systems and human-in-the-loop"

Read docs/AGENT-BRIEF.md and docs/MODULE-WRITER-BRIEF.md and follow both exactly. If src/content/m09/ already
holds files from an interrupted attempt, review them and continue. Save each lesson as soon as it is written.

You own src/content/m09/ except lab files: l1.yaml … l5.yaml, module.yaml, facts.yaml.

Lessons (A6 M9): 9.1 Choosing a framework (what frameworks add and cost; why the course uses LangGraph; awareness
of the OpenAI Agents SDK, Pydantic AI, Google ADK, Microsoft Agent Framework, CrewAI, the Claude Agent SDK and
LlamaIndex, with versions from facts); 9.2 LangGraph fundamentals (state schemas and reducers, nodes, conditional
edges, the prebuilt ReAct agent vs a custom graph, streaming modes, subgraphs); 9.3 Persistence and
human-in-the-loop (checkpointers SQLite and Postgres, threads, interrupts and resume, editing state, time travel,
durable execution, idempotent side effects across retries); 9.4 Multi-agent patterns (supervisor, handoffs,
hierarchical teams, critique loops, shared vs isolated context, when they cost more than they return;
computer-use and browser agents as awareness); 9.5 Evaluating and debugging agents (task success, tool-call
accuracy, trajectory checks, step and cost budgets, trace replay, a failure taxonomy; embed {{widget:tracer}} in
"How it works"; the widget is built later). Lab "Pravah agent on LangGraph" (P3) is built by a lab builder: lab 9.

Closing session: the Phase 3 CHECKPOINT (AUTHORING §4.1 `checkpoint`): a 15-minute mixed test plus a 45-minute
practical "from a recorded failing trace (a loop plus wrong arguments), find the root cause and fix the tool
design and graph"; set `lab_dir: labs/m09-checkpoint` (built later).

Notes:
- Real runs with the installed langgraph (check its version and APIs; facts ver.langgraph, langgraph.breaking),
  local models through Ollama ({{model:local.small}}; keep runs short), the fake Pravah API in labs/shared/pravah_api
  (README; sys.path import), SQLite and Postgres checkpointers (`services: [pg]`), a real interrupt before
  book_slot and a resume, a killed-and-resumed run that does not double-book (idempotency keys), a supervisor
  routing between a manual expert and a booking agent. Agent prompts say approval happens in the app.
- M7 (src/content/m07/) built the raw loop; M8 (being written in parallel) covers MCP: link back, do not repeat.
- Prepare for must-include questions 24 (human approval and crash recovery) and 25 (evaluate an agent, not only
  its final answer). Story beat: the pre-Diwali booking rush. Cheat sheet: LangGraph.

Validate with --strict (a missing-lab-page error is expected) and run all examples. Final report ≤ 250 words.
