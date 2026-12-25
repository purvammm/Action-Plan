# Task: module writer for M8 "The Model Context Protocol"

Read docs/AGENT-BRIEF.md and docs/MODULE-WRITER-BRIEF.md and follow both exactly. If src/content/m08/ already
holds files from an interrupted attempt, review them and continue. Save each lesson as soon as it is written.

You own src/content/m08/ except lab files: l1.yaml … l4.yaml, module.yaml, facts.yaml.

Lessons (A6 M8): 8.1 MCP architecture (hosts, clients and servers; tools, resources and prompts; sampling,
elicitation and roots; stdio and Streamable HTTP; the 2026-07-28 revision: stateless core, multi round-trip
requests, extensions, Tasks as an extension; governance under the Linux Foundation's Agentic AI Foundation);
8.2 Building an MCP server in Python (official SDK, tools from typed functions, structured tool output, resources
and prompt templates, errors, testing with MCP Inspector, versioning); 8.3 Clients, hosts and remote servers
(connecting your own agent, desktop and IDE hosts, tool discovery and cached tool lists, progress and
cancellation, Streamable HTTP deployment, OAuth-based authorisation and scopes); 8.4 MCP security and alternatives
(token passthrough, the confused deputy, tool poisoning, rug-pull updates, over-broad scopes, allow-lists and
version pinning, OWASP guidance for MCP; when direct function calling, OpenAPI tools or A2A delegation fit
better). Closing session: review. Lab "Pravah MCP server" (P3) is built by a lab builder: call it lab 8.

Notes:
- Facts first: src/content/facts/versions.yaml (ver.mcp.spec, ver.mcp.python, mcp.governance, mcp.revision.cadence,
  mcp.inspector, mcp.python.transports, ver.a2a) and src/content/facts/owasp.yaml (the MCP list; use {{owasp:MCPnn}}).
  Verify anything new on modelcontextprotocol.io and the SDK's docs; check that the installed `mcp` package's API
  matches what you write (the course venv has it).
- Real runs: a small MCP server with the official Python SDK exposing Pravah tools from labs/shared/pravah_api
  (lookup_vehicle, check_warranty, find_slots), a client session over stdio, the same server over Streamable HTTP
  started inside the example, tool discovery, structured output, an error, and an unauthenticated HTTP call being
  rejected. Try MCP Inspector's CLI mode (`npx @modelcontextprotocol/inspector --cli ...`) and run it for real if it
  works here; otherwise `run: none` with a reason.
- M7 (src/content/m07/) built the raw tool loop: link back; show how an MCP client turns tool lists into the same
  tool definitions.
- Prepare for must-include question 23 (hosts, clients, servers and primitives; the risks MCP adds and how to
  reduce them). Story: Pravah's booking tools become an MCP server that several assistants share.
- Cheat sheet: MCP.

Validate with --strict (a missing-lab-page error is expected) and run all examples. Final report ≤ 250 words.
