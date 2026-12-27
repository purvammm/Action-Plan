# Task: lab builder for lab 8 "Pravah MCP server" (P3)

Read docs/AGENT-BRIEF.md and docs/LAB-BUILDER-BRIEF.md and follow both. Read the M8 lessons (src/content/m08/*.yaml:
the SDK server, stdio and Streamable HTTP, the auth checks of lesson 8.3, pinning of lesson 8.4) and module facts,
labs/shared/pravah_api (README, tools.py), lab 7 (labs/m07-booking-agent: README, the agent loop) and lab 5
(labs/m05-pravah-mitra-v0: retrieval code and cached embeddings).

You own labs/m08-mcp-server/, src/content/m08/lab1.yaml, src/content/prompts/m08.yaml (only if the lab adds versioned
prompts).

Syllabus (A6 M8 lab): expose the booking tools and manual search over stdio and Streamable HTTP, and call them from
the M7 agent and MCP Inspector; done when contract tests pass for every tool and an unauthenticated HTTP call is
rejected.

Notes:
- Server with the official MCP Python SDK (installed in the course venv; pin the version in the lab's
  pyproject): tools lookup_vehicle, check_warranty, find_slots, book_slot (write: idempotency key, and approval stays
  with the host app), create_ticket and search_manual (grounded chunks with ids from lab 5's index; use an in-memory
  search over lab 5's cached embeddings so tests run without PostgreSQL, and document that), plus at least one
  resource (for example the service-centre list) and one prompt template. Structured tool output and errors the
  model can act on.
- Streamable HTTP with authorisation as lesson 8.3 built it (reject no token, wrong audience, missing scope,
  wrong Host, foreign Origin); per-customer tokens map to the fake API's tokens so a customer cannot touch another
  customer's booking.
- Contract tests for every tool over both transports (pytest, offline, no model), the auth rejection tests, a tool
  list snapshot test (the pinned definitions of lesson 8.4: a changed description fails the test), and a live
  check that lab 7's agent can run a booking conversation through the MCP client instead of direct calls (record
  its model calls to fixtures; replay offline). Run MCP Inspector's CLI (`npx @modelcontextprotocol/inspector@2.21.0
  --cli ...`, Node 24 here) against the stdio server for real and capture the output in expected-output.txt.
- Model calls are slow on CPU: use `WITH_OLLAMA_PRIVATE=1 with-ollama ...` for recording (AUTHORING §1), keep each
  tool call under 28 minutes, make recording resumable.

Validate with `tools/validate.py --module m08 --strict` (must pass). Final report ≤ 250 words with measured numbers.
