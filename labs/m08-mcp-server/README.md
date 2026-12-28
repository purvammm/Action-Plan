# Lab 8 · Pravah MCP server (project P3)

Pravah's booking tools leave the agent's own code. This lab is an MCP server built with the official Python SDK:
six tools on the fake Pravah service API (`lookup_vehicle`, `check_warranty`, `find_slots`, `book_slot`,
`create_ticket`) and lab 5's index (`search_manual`), three resources and one prompt template. It runs over stdio,
where a host starts one process per customer with that customer's API token, and over Streamable HTTP as an OAuth
resource server that checks every token's signature, issuer, audience, expiry and scopes. Lab 7's agent then runs
four of its scripted conversations through the server instead of calling the API directly, and MCP Inspector's CLI
calls every kind of request from outside. M9 moves the agent onto LangGraph with these same tools, and M14's Java
service desk books through them.

**Done when** `./verify.sh` (or `./verify.ps1`) prints `PASS`: contract tests pass for every tool over both
transports, an unauthenticated HTTP call is rejected (with the other rejections of lesson 8.3), the tool list still
matches the reviewed definitions, and lab 7's agent passes its conversations through the server.

## Layout

| Path | What it is |
|---|---|
| `solution/pravah_mcp/` | The reference package: `server.py` (the tools, resources and prompt, defined once in `build_server()`), `models.py` (the structured output of every tool), `manual.py` (the in-memory search over lab 5's index), `auth.py` (token checks and the demo authorisation server), `serve_http.py` (Streamable HTTP), `__main__.py` (stdio), `pins.py` (the reviewed definitions), `client.py` (one connection per server for synchronous code), `host.py` (lab 7's agent as an MCP host), `agent_run.py` (its conversations), `inspect_run.py` (MCP Inspector), `config.py` |
| `starter/pravah_mcp/` | The same package with five functions left for you (`raise NotImplementedError("Step N: ...")`); `tools/make_starter.py` builds it from the solution |
| `mcp-tools.lock.json` | The six reviewed tool definitions with their SHA-256 fingerprints: the pins of lesson 8.4, and the snapshot the tests compare with |
| `prompts/book-service.v1.md` | The server's prompt template; the course's prompt library shows the same text |
| `tests/` | 73 offline tests, step tests first; contract tests over real stdio and HTTP server processes; no model calls |
| `fixtures/` | `model-calls.jsonl` (13 recorded model calls of lab 7's agent through this server) and `README.md`, which says how, when and where they were recorded |
| `verify.sh`, `verify.ps1` | The tests, the conversations, then MCP Inspector; end with `PASS` or `FAIL` |
| `expected-output.txt` | A real passing run from the build sandbox |
| `pyproject.toml`, `uv.lock`, `.env.example` | Locked dependencies (`mcp==2.4.1`, `pyjwt[crypto]`, NumPy, httpx, PyYAML, pytest and `pravah-api` from `../shared/pravah_api`) and optional settings |

The lab reads its neighbours, so keep it next to them as in the repository: `../shared/pravah_api` (the fake API),
`../data/pravah` (documents, error codes, scenarios), `../m05-pravah-mitra-v0/fixtures` (lab 5's chunk fingerprints
and recorded embeddings) and `../m07-booking-agent` (lab 7's agent, imported unchanged). No service needs Docker.

## Run it

Windows 11: use the Ubuntu (WSL 2) terminal and keep the code in the Linux file system (`~/pravah`). macOS and Linux:
any terminal. MCP Inspector needs Node.js 22.23.4+, 24.22.1+ or 26.12.1+; the first `npx` run installs Inspector
2.21.0 with its dependencies into the npm cache (121 MB in the build sandbox; the package itself is 7.6 MB).

```console
$ cd ~/pravah/labs/m08-mcp-server
$ uv sync
$ ./verify.sh                    # the reference: tests, 4 conversations over stdio and HTTP, Inspector; PASS
$ ./verify.sh --starter          # your version: FAIL until the five steps are done
```

Working inside the package (from `solution/` or `starter/`):

```console
$ PRAVAH_TOKEN=$(uv run python -c 'from pravah_api import demo_token; print(demo_token("CUS-0001"))') uv run python -m pravah_mcp
$ uv run python -m pravah_mcp.serve_http                    # 127.0.0.1:8765, demo keys in ../.cache/demo-as/
$ uv run python -m pravah_mcp.auth --customer CUS-0001       # a bearer token for that server (one hour)
$ uv run python -m pravah_mcp.pins                           # compare tools/list with the lock file
$ uv run python -m pravah_mcp.manual "Is E-17 covered by the warranty?"   # needs Ollama for a new question
$ uv run python -m pravah_mcp.inspect_run --show             # MCP Inspector, with each command and its JSON
$ uv run python -m pravah_mcp.agent_run --transport http      # lab 7's agent over HTTP only
$ uv run python -m pravah_mcp.agent_run --live --max-minutes 25   # call the model again (resumable)
$ MCP_PKG=starter uv run python -m pytest -q -k step3          # the tests of one step (from the lab folder)
```

The first command is a working stdio server waiting for JSON-RPC on its stdin: it is what a desktop or IDE host
starts. A host configuration for it uses absolute paths and passes the token as an environment variable, as lesson
8.3 shows.

## The five steps

| Step | Function | What it decides |
|---|---|---|
| 1 | `tool_error` in `server.py` | Every API failure becomes a ToolError whose JSON keeps `status`, `code`, `message`, `hint`, `field`, `retryable` and `retry_after_s`, so the result says `isError: true` and the model and the host's retry plan can act on it |
| 2 | `top_k` in `manual.py` | The nearest chunks by cosine similarity, only those the caller may read and that are valid on the request date, ties broken by chunk id: lab 5's SQL filters, in NumPy |
| 3 | `PravahTokenVerifier.verify` in `auth.py` | A bearer token counts only with a valid RS256 signature, the right issuer, this server as audience, an expiry in the future, every required claim, the `at+jwt` type and a customer who still has an API credential |
| 4 | `check_pins` in `pins.py` | Each listed tool is `ok`, `changed` or `new` against the reviewed fingerprints, and a pinned tool that vanished is `removed`; only `ok` tools pass |
| 5 | `model_tools` in `host.py` | The definitions lab 7's agent shows the model: the route's allow-list, the pins, and the host-filled `idempotency_key` removed from every schema |

`tests/test_stepN_*.py` check each step on its own; then the contract tests, the snapshot and the conversations check
them together. A recorded model call replays only when the request is exactly the recorded one, so a step that
decides differently shows up as a stale recording or a failed check.

## How the server works

| Tool | Scope over HTTP | Annotations | Returns |
|---|---|---|---|
| `lookup_vehicle` | `pravah.read` | read-only | the caller's scooters (no arguments lists all of them; the server knows the caller) |
| `check_warranty` | `pravah.read` | read-only | status, cover term and end date, conditions, next steps, policy citations |
| `find_slots` | `pravah.read` | read-only | at most six free slots with `slot_id`, date, day and time; closed days; alternatives |
| `book_slot` | `pravah.read` + `pravah.book` | additive, idempotent | the booking, with `idempotent_replay` |
| `create_ticket` | `pravah.read` + `pravah.ticket` | additive, idempotent | the ticket and its queue and next steps |
| `search_manual` | `pravah.read` | read-only | up to five passages with lab 5's chunk ids, versions and texts, valid today for the caller |

Resources: `pravah://centres` (the six centres), `pravah://error-codes/{code}` (one dashboard code) and
`pravah://bookings/{booking_id}` (one of the caller's own bookings). Prompt: `book_service(vehicle_id, centre)`,
which asks for options and books nothing; arguments that are not a vehicle ID or a centre code are refused.

- **One definition, two transports.** `build_server(caller)` defines everything once; `caller()` says who is asking.
  Over stdio it is the API token in `PRAVAH_TOKEN`, as the specification asks of stdio servers. Over HTTP it is the
  subject of the verified bearer token, mapped to that customer's own API credential, so the API's ownership checks
  decide which scooters and bookings a call may touch. The MCP token itself never reaches the API: no token
  passthrough. In production that mapping is an OAuth token exchange (RFC 8693) at the authorisation server.
- **Structured output.** Every tool returns a Pydantic model, published as its `outputSchema`; the SDK sends it as
  `structuredContent` and repeats it as JSON text in `content` for the model. The models keep IDs exactly as the API
  writes them, ISO dates for code and a readable `day` where a small model would otherwise work out a weekday.
- **Errors the model can act on.** API failures are `isError: true` results with compact JSON (step 1). Arguments
  that break the schema never reach the function; the SDK answers with a validation message. Unknown arguments are
  dropped by the SDK without an error, so the host checks arguments too (lab 7's tool layer does).
- **Writes.** `book_slot` and `create_ticket` require an `idempotency_key`; the same key and request return the first
  result with `idempotent_replay: true`, the same key with another request is `409 idempotency_key_reused`. Approval is
  the host's: lab 7's approval card runs before the call leaves the host, and the server only checks the scope.
  Annotations say "additive and idempotent" as hints; the pins include them, so a server cannot quietly flip them.
- **Authorisation over HTTP.** The SDK's middleware with `PravahTokenVerifier` (step 3) answers 401 for a missing,
  invalid, expired or foreign token, with a pointer to the Protected Resource Metadata, and 403 `insufficient_scope`
  without `pravah.read`; the tools then check `pravah.book` and `pravah.ticket`. Host and Origin are checked first:
  421 for a Host that is not this server's, 403 for a foreign Origin. The metadata advertises only `pravah.read`, the
  minimal set. A token without `pravah.book` gets a 403 `insufficient_scope` error result from `book_slot` that names
  the scope, which is the app's cue to ask the customer for that permission (step-up); the lab's app tokens carry
  all three scopes, and the demo authorisation server has no step-up flow.
- **Manual search without PostgreSQL.** `search_manual` rebuilds lab 5's 182 chunks from the documents, checks each
  against lab 5's fingerprints and takes its vector from lab 5's recorded embeddings. Exact search over a 182 x 768
  array takes 0.18 ms (median of 400 searches here) and needs no database, which keeps the tests offline. Queries outside lab 5's 80
  labelled questions are embedded through Ollama (`embeddinggemma:300m`, cached in `.cache/`); without Ollama such a
  search is a `503 manual_unavailable` error result and the other tools keep working. Use lab 5's pgvector index once
  the corpus is large or changes while the server runs.
- **Pins.** `mcp-tools.lock.json` holds every complete definition and its SHA-256. The host refuses a changed or new
  tool before the model sees it, and `tests/test_snapshot.py` fails on any difference. After a reviewed change:
  `uv run python -m pravah_mcp.pins --write`, then record the conversations again, because the definitions are part
  of every recorded request.

## Lab 7's agent as an MCP host

`host.py` imports lab 7's package unchanged (`../m07-booking-agent/solution`, or your `starter/` if there is no
solution) and subclasses its `Agent`. The loop, the system prompt `booking-agent.v1`, the approval gate, idempotency
keys, retry plan, loop detector, budgets, reply checks, hand-overs, model client, recordings and traces are lab 7's.
`McpAgent` changes the tool step only:

1. The definitions come from `tools/list`, through the pins and the route's allow-list (the five booking tools;
   `search_manual` belongs to another route), with `idempotency_key` removed (step 5).
2. A call goes out as `tools/call` after lab 7's checks: argument validation, one write per step, the approval card for
   `book_slot`, the key for every write. Every call has a 60-second deadline.
3. An `isError` result becomes lab 7's `ApiError` again, with its status, so a 429 or a 504 is retried by code with the
   same key, and the loop detector counts failures as before.
4. The model reads the server's structured result instead of lab 7's summary: the server now decides what a tool
   returns.

`agent_run.py` runs four of lab 7's scripted conversations against a fresh SQLite store each: the harness sets the
clock and faults, the server process opens the same file, and the scenario checker reads the API's audit log
afterwards, so writes are counted from what the API did.

## Results in the build sandbox (27 December 2026)

Linux, Python 3.13.13, `mcp` 2.4.1, Ollama 0.40.25 with `qwen3.5:4b`, Node.js 24.24.0 with MCP Inspector 2.21.0.
`expected-output.txt` holds the full run; `fixtures/README.md` describes the recording.

| Measurement | Result |
|---|---|
| Offline tests | 73 pass in 17 to 25 s, including the contract tests for every tool over both transports |
| Lab 7's agent through the server, live | 4 of 4 conversations pass: a booking approved (M7-01), a card declined (M7-07), another customer's scooter refused with the API's 403 (M7-09) and a timeout after the write retried with the same key, one booking (M7-14) |
| Model calls | 13 calls, 44,941 input and 834 output tokens, 18 min 26 s on a shared CPU (load average 14 to 15 when checked); per call p50 59 s, max 265 s (the first call loaded the model) |
| Replay | the 13 calls replay byte for byte over stdio and over Streamable HTTP (26 replays), all 8 runs pass |
| MCP against direct calls | the model chose the same tool at all 13 steps as in lab 7's recording; the generated definitions cost 49 more prompt tokens on the first call of every conversation (3,084 against 3,035 for M7-01), and the longer structured results up to 209 more by the last step: 44,941 against 43,515 input tokens in all (+3.3%) |
| HTTP rejections | no token 401 (no error code, a pointer to the metadata); a token for another server, an expired one and one signed by another key 401 `invalid_token`; no `pravah.read` 403 `insufficient_scope`; Host `mcp.pravah.example` 421; Origin `https://evil.example` 403 |
| Scopes and ownership | a read-only token gets 403 `insufficient_scope` from `book_slot` and `create_ticket`; Arjun gets 403 `forbidden` for a ticket on Kavya's booking and for reading it as a resource; the API's audit log never contains the bearer token |
| Manual search | 182 of 182 chunk fingerprints equal lab 5's; the top 5 equal lab 5's recorded pgvector retrievals for 81 of 81 runs; staff-only SB-2026-002 never reaches a customer; the index loads in about 50 ms and a search takes 0.18 ms (p95 0.27 ms) |
| MCP Inspector CLI | `initialize` 2025-11-25 by default and 2026-07-28 with `--protocol-era modern`; `tools/list --strict` exit 0; the second `book_slot` with the same key, in a new server process, an idempotent replay; Arjun's scooter exit 5 (`tool_is_error`); HTTP without a token exit 3 (`auth_required`) |
| Latency per `find_slots` call, 60 calls | in memory p50 4.7 ms, stdio 4.6 ms, HTTP 12.9 ms (p95 14.4, 9.4 and 30.3 ms); starting a stdio server takes 2.3 s and an HTTP server 2.6 s, on the same busy machine |

What the numbers do and do not show:

- **Four conversations show that the plumbing works, not how well the agent books.** They were chosen to cross every
  path that MCP changes: an approved write, a declined card, an ownership error from the API and a retried write.
  Lab 7's 20 conversations measure the agent; M9's 30 and P3's 100 randomised runs are the held-out tests.
- **Replays prove the transports equivalent for these requests.** Every request built over HTTP matched the one
  recorded over stdio byte for byte: same definitions, same results. They say nothing about load, timeouts on a real
  network or many concurrent clients.
- **The authorisation server is a stand-in.** Tokens are real RS256 JWTs checked by a real verifier, but the demo
  authorisation server mints them directly: no browser sign-in, PKCE, consent screen, refresh or key rotation. The
  protected resource metadata and the challenges are what a real client would follow (lesson 8.3).
- **The model is small and the CPU busy.** The latencies are the shared build machine's; expect different ones on a
  laptop. The protocol's own cost is milliseconds against about a minute per model call here.

## What this server does not do yet

It terminates no TLS (run it on 127.0.0.1 behind a proxy that does), fetches no JWKS (it reads one public key),
exchanges no tokens (it maps the subject to the fake API's demo credential), has no rate limit per token and keeps no
audit log of its own beyond the API's. Lesson 8.3's remote-server checklist lists each of these for a deployment.

## Cost

Free and local by default: `verify.sh` makes no model calls and needs no network once Inspector is in the npm cache.
`--live` repeats 13 model calls, about 45,000 input and 1,000 output tokens on your machine: 10 to 25 minutes on a
laptop CPU, about 3.5 GB of memory for the model. A new manual question embeds a few dozen tokens with the local
embedding model (24 for the example question). Nothing here calls a hosted model.

## What ran in the build environment

Everything above ran in the course build sandbox on Linux, with Ollama 0.40.25 natively (no Docker is needed): the
recording, `verify.sh` (PASS), `verify.sh --starter` (FAIL, as it should), MCP Inspector's CLI against both servers
and the latency measurements. `verify.ps1` ran with PowerShell 7.7 on Linux, not on Windows. No desktop or IDE host
was connected, and no hosted model was called.

## Clean up

`rm -rf out .cache .venv` removes the traces, the stores, the demo keys, cached query vectors and the environment.
`~/.mcp-inspector/` holds Inspector's own state; delete it if you do not use Inspector elsewhere. Keep the Ollama
model for M9. Nothing runs in the cloud and nothing here costs money.

## Facts relied on

| Fact | Source | Checked | Status |
|---|---|---|---|
| `mcp` 2.4.1 (uploaded 23 December 2026) is the newest release of the official Python SDK, requires Python 3.11+, and depends on `pyjwt[crypto]`, `httpx2`, `starlette`, `sse-starlette` and `uvicorn` | https://pypi.org/pypi/mcp/json | 2026-12-27 | verified |
| MCP Inspector 2.21.0 is the `latest` release, needs Node.js `^22.23.4`, `^24.22.1` or `>=26.12.1`, and unpacks to 7,588,014 bytes; with its dependencies the npx cache entry measured 121 MB here | https://registry.npmjs.org/@modelcontextprotocol/inspector/latest | 2026-12-27 | verified (size: sandbox) |
| Inspector's CLI: `--stored-auth-only` never starts interactive OAuth and fails with `auth_required`; `--quiet` keeps only the result or the error envelope; `--protocol-era` defaults to legacy for ad-hoc targets; exit 3 authentication, 5 the server said no, 6 `--strict` errors | `npx @modelcontextprotocol/inspector@2.21.0 --cli --help` and runs here; `m08.inspector.cli` in `src/content/m08/facts.yaml` | 2026-12-27 | sandbox |
| Tool annotations are hints: `destructiveHint: false` means only additive updates, `idempotentHint: true` means repeated calls with the same arguments have no additional effect, and clients should never decide on tool use from an untrusted server's annotations | https://modelcontextprotocol.io/specification/2026-07-28/schema | 2026-12-27 | verified |
| A JWT access token carries `iss`, `exp`, `aud`, `sub`, `client_id`, `iat` and `jti`; the resource server must check `typ` (`at+jwt`), the issuer, its own audience, the signature (never `alg: none`) and the expiry, and answer failures with `invalid_token` | https://www.rfc-editor.org/rfc/rfc9068.html | 2026-12-27 | verified |
| PyJWT's `decode` verifies `exp`, `iat`, `jti`, `nbf` and `sub` only when present, so required claims go in `options={"require": [...]}` | https://pyjwt.readthedocs.io/en/stable/api.html | 2026-12-27 | verified |
| The SDK's bearer middleware answers 401 without an error code when no token was sent, 401 `invalid_token` when the verifier returns None, the token has expired or its resource is not `resource_server_url` (with `validate_token_resource=True`), and 403 `insufficient_scope` naming the missing scope | `mcp/server/auth/middleware/bearer_auth.py` in the installed 2.4.1; `m08.sdk.auth` | 2026-12-27 | sandbox |
| `MCPServer` drops arguments that the schema does not name, without an error, and its client checks every successful result against the tool's output schema (`validate_tool_results=True`) | `mcp/server/mcpserver/utilities/func_metadata.py` and `mcp/client/client.py` in the installed 2.4.1, and a run here | 2026-12-27 | sandbox |
| Hosts must obtain explicit consent before invoking a tool; MCP itself cannot enforce it | `m08.spec.consent` (https://modelcontextprotocol.io/specification/2026-07-28) | 2026-12-27 | verified |
| `uv lock` resolved `mcp` 2.4.1, PyJWT 2.15.1, cryptography 51.0.1, NumPy 2.5.5, httpx 0.29.0, PyYAML 6.0.5, pytest 9.2.0 and the shared `pravah-api` 1.0.0 | `uv.lock` | 2026-12-27 | verified |

Course material for "GenAI Engineering: LLM Apps, RAG and Agents". Pravah Electric is fictional.
