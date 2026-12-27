# Task: interview bank part C: agents, tool calling, MCP and multi-agent systems (24) and evaluation (14)

Read docs/AGENT-BRIEF.md and docs/INTERVIEW-WRITER-BRIEF.md and follow both. You own
src/content/interview/questions-agents.yaml and src/content/interview/questions-evals.yaml (top-level key
`questions:`). If they exist from an interrupted attempt, review and continue. Read the existing bank files in
src/content/interview/ for style and to avoid duplicates.

- agents: at least 24 questions (ids iq-agents-01…), modules m07, m08, m09: tool-calling mechanics and parallel
  calls, the agent loop, tool design, workflows vs agents, memory and state, MCP architecture and security,
  framework choice, LangGraph persistence and interrupts, multi-agent patterns, agent evaluation and debugging.
  Must-include questions 21-25 (A10) go here, each with `must: N`.
- evals: at least 14 questions (ids iq-evals-01…), module m10: the eval loop, golden datasets, metrics and
  statistics (bootstrap, paired comparison, sample size), LLM-as-judge and its biases and calibration, eval tooling
  and CI gates, online evaluation. Must-include questions 26 and 27 go here.
- Use the course's real measurements: M7 (a workflow made the same bookings as an agent with under a tenth of the
  tokens; loop detection; a new idempotency key per retry double-booked), M8 (generated OpenAPI tools: 25 tools and
  2,407 prompt tokens against 3 tools and 762; a rug-pull update leaked a customer's data in 1 of 3 turns and pinning
  blocked it), M9 (supervisor and single agent both 3 of 3 with 14 vs 7 model calls; an answer-only grader passed 4
  of 6 planted failures), M10 (judge kappa, position-bias swaps, the paired bootstrap interval that included zero)
  — read the lessons' `after:` text for exact numbers. Debugging questions should feel like real loops (an agent
  looping on find_slots after an unhelpful error; an email that makes the agent reveal another customer's booking;
  judge scores that jumped after an unpinned judge model changed).

Validate (`tools/validate.py --quiet`: no errors from your files). Final report ≤ 250 words.
