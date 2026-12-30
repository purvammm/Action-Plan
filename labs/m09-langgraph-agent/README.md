# Lab 9 · Pravah agent on LangGraph (project P3)

The pre-Diwali rush is coming, and Pravah Mitra's booking agent must survive it: approvals that wait while the
customer rides, servers that restart under load, and questions that belong to the manuals, not to the booking
system. This lab moves the lab 7 agent onto LangGraph as a small team: a **supervisor** that plans each customer
turn, a read-only **manual expert** (lab 6's hybrid retrieval and lab 5's grounded answers) and a **booking agent**
whose tools come from lab 8's MCP server. Every graph step is checkpointed in Postgres, every booking and
cancellation pauses on an approval interrupt that the app answers, and a process killed at the worst moment resumes
from its checkpoint without booking twice.

**Done when** `./verify.sh` (or `./verify.ps1`) prints `PASS` for your `starter/` (`--starter`): the offline tests
pass, all 30 scripted conversations in `../data/pravah/agent-scenarios/m09-scenarios.jsonl` pass the scenario
checker, and the three conversations whose process is killed with SIGKILL (while the approval card waits, after the
approval but before `book_slot`, and after `book_slot` wrote but before its node returned) resume from their
Postgres checkpoint with exactly one booking.

## Layout

| Path | What it is |
|---|---|
| `solution/pravah_graph/` | The reference package: `graph.py` (the team: supervisor, routing rules, reply), `booking.py` (the booking agent's subgraph: model, approval interrupt, tools, reply checks, hand-over), `guards.py` (idempotency keys, the next-step router, the repeat guard, retries), `expert.py`, `manual.py` and `ground.py` (the manual expert), `mcp_server.py` and `mcp_tools.py` (lab 8's server with three more tools, and the host side), `llm.py` (recorded model calls), `tracing.py` (journal-backed spans), `app.py` and `worker.py` (the app around the graph: approval cards, kills and resumes), `run.py` (the 30 conversations), `session.py`, `config.py`, `deps.py`, `scripted.py` (the tests' model) |
| `starter/pravah_graph/` | The same package with five functions left for you (`raise NotImplementedError("Step N: ...")`); `tools/make_starter.py` builds it from the solution |
| `prompts/` | `supervisor.v1.md`, `booking-agent.v2.md` (lab 7's v1, ported), `mitra-answer.v2.md` (lab 5's v1 plus three rules); the course's prompt library shows the same text |
| `mcp-tools.lock.json` | The reviewed definitions of the booking agent's nine MCP tools (lab 8's six and this lab's three), pinned by SHA-256 |
| `tests/` | 69 offline tests, step tests first; no model, no Ollama, no Postgres (a scripted model drives the real graph, MCP server and fake API) |
| `fixtures/` | `model-calls.jsonl` (155 recorded model calls), `query-embeddings.npz` (31 search vectors) and `README.md`, which says how, when and where they were recorded |
| `compose.yaml` | PostgreSQL 17 for the checkpoints (and Ollama, optional) on 127.0.0.1 |
| `verify.sh`, `verify.ps1`, `expected-output.txt` | The tests, then the 30 conversations; end with `PASS` or `FAIL`; a real passing run from the build sandbox |
| `pyproject.toml`, `uv.lock`, `.env.example` | Locked dependencies (LangGraph and its savers pinned exactly, lab 8's MCP SDK, the shared API and llmkit as path dependencies) and optional settings |

## What comes from where

This lab is built from the earlier labs rather than copied from them. `pravah_graph/deps.py` puts each one's package
on the import path: its `solution/` in a clone of the repository, or your own `starter/` once that lab passes.

| Lab | Package | What this lab uses |
|---|---|---|
| 2 | `llmkit` | the request and result types that labs 5 and 6 speak |
| 5 | `mitra` | the 182 chunks of `labs/data/pravah/docs`, their recorded `embeddinggemma` vectors, the grounded answer loop (evidence first, every quote checked in code) |
| 6 | `mitra_v1` | BM25, weighted fusion at 0.8, condensing follow-ups and translating Hindi and Hinglish |
| 7 | `booking_agent` | the raw Ollama client, request fingerprints and recordings, span records, argument checks, error hints, reply checks, the calendar, Hindi time words and the hand-over texts |
| 8 | `pravah_mcp` | the MCP server (six tools, unchanged where the model sees them), its stdio client and the pin check |

Keep this folder next to `data/`, `shared/`, `m02-llmkit/` and `m05-` to `m08-`, as in the repository.

## Run it

Windows 11: use the Ubuntu (WSL 2) terminal and keep the code in the Linux file system (`~/pravah`); Docker Desktop
with the WSL 2 back end, or Docker Engine inside WSL, runs Postgres. macOS and Linux: any terminal. The commands are
the same.

```console
$ cd ~/pravah/labs/m09-langgraph-agent
$ uv sync
$ docker compose up -d                 # PostgreSQL 17 on 127.0.0.1:5432 for the checkpoints
$ ./verify.sh                          # the reference solution: tests, then the 30 conversations, PASS in about 2 min
$ ./verify.sh --starter                # your version: FAIL until the five steps are done
$ ./verify.sh --sqlite                 # no Docker: checkpoints in out/checkpoints.db instead
```

Working inside the package (from `solution/` or `starter/`):

```console
$ uv run python -m pravah_graph.run --only M9-12,M9-27          # some conversations (no PASS or FAIL)
$ uv run python -m pravah_graph.tracing ../out/traces/M9-12.jsonl  # a trace as a tree of spans
$ uv run python -m pravah_graph.mcp_tools                          # the server's tools against the lock file
$ uv run python -m pravah_graph.run --live --max-minutes 25        # every model call again, resumable
$ GRAPH_PKG=starter uv run python -m pytest -q -k step2            # the tests of one step (from the lab folder)
```

`--live` calls the local model for every request and records to `out/model-calls.jsonl`, reusing what is already
there, so a run stopped by `--max-minutes` resumes where it stopped (delete the file to start again). A live run is
a new measurement: on another machine, or with another model or build, the same seed can give different replies, so
the team may take other paths and pass fewer than 30.

## The five steps

| Step | Function | What it decides |
|---|---|---|
| 1 | `guards.idempotency_key` | One key per approved write, `apv-` plus 24 hex digits of a SHA-256 over the thread, the tool-call ID, the tool and the validated arguments: the same in every process, after a retry, a resume or a kill; never `uuid4()` |
| 2 | `booking.approval` | The approval card before `book_slot` and `cancel_booking`: built by code from the validated arguments, `interrupt(card, response_schema=Decision)`, approve to the tools, deny with a result for every pending call; nothing before `interrupt()` writes, because the node runs again from its first line on resume |
| 3 | `guards.next_step` | After each model call: the step and token budget first, then the repeat guard (the same failing call again), then the card for a write, else the tools |
| 4 | `graph.plan_from` | The supervisor's structured decision (`route` from an enum, one task per specialist) as the plan code executes: a fixed order, no agent twice, an unknown route to the booking agent alone, an agent with no task dropped |
| 5 | `manual.ManualIndex.search` | Lab 6's v1 ranking in NumPy over the chunks the customer may read today: the best cosine over the query vectors, BM25 on the lexical text, weighted fusion at 0.8, ties by id |

`tests/test_stepN_*.py` check each step on its own (step 2 through the real team graph with a scripted model), then
the conversations check them together. A recorded reply only replays when your graph rebuilds exactly the request
it was recorded with, so a step that decides differently shows up as a stale or missing recording, or as a failed
check, never as an old reply scored against a new request.

## How the team works

```text
START -> supervisor -> [manual_expert] -> [booking_agent] -> reply -> END        (each specialist only if planned)

booking_agent (a subgraph on the same checkpointer):
  START -> agent -> next_step:  check    -> finish | agent (one repair turn) | handover
                                approval -> tools | agent (declined)       interrupt(): the app's card
                                tools    -> agent | handover               budgets, a tool that keeps failing
```

1. **Plan once, in code.** The supervisor makes one structured decision per customer turn (JSON Schema in Ollama's
   `format`): `route` from `manual_expert`, `booking_agent`, `both` or `neither`, and a task for each specialist.
   Code turns it into a plan (step 4), then applies three rules for what only the booking agent can do: smoke, fire,
   sparks or a swollen battery go to it alone with lab 7's emergency instruction; a complaint or a request for
   compensation goes to it alone, which raises a ticket because only a person decides on compensation; and a message
   that names a registration, vehicle ID or booking ID always includes it, because only it can read records. The
   reply is assembled by code from the specialists' answers, so no model can drop a booking ID on the way, and an
   off-topic message gets a decline written by code. Lesson 9.4's supervisor decided again after every specialist;
   this one plans once, so a turn costs one supervisor call.
2. **Isolated context.** The manual expert sees the question (and the earlier turns, to condense a follow-up); the
   booking agent sees its own history and this turn's message, plus the supervisor's task when the request has a
   part for the other specialist. The manual expert has no tools at all.
3. **Durable state.** The team state (messages, plan, answers, the booking agent's own history, the IDs seen) and
   the booking agent's state (steps, tokens, API calls, approvals, the stop reason) are typed dicts with reducers,
   checkpointed after every step with `durability="sync"` in Postgres (`PostgresSaver`, thread
   `conv-<scenario>-<customer>`). The customer's token, the MCP connection, the model client and the tracer travel
   in the runtime context (`context_schema=Session`) and never reach the checkpoint tables; a test checks the token.
4. **Approval as an interrupt.** `booking.approval` pauses the whole team with a card that code wrote. The app shows
   it and resumes the thread with `Command(resume={"decision": ...})`, from any process; an answer outside the
   schema is refused and the thread stays paused. Approval is a UI event: the prompts say that the app asks, and the
   scripted customers never answer "shall I book it?" in chat.
5. **Kill and resume, for real.** M9-10, M9-11 and M9-12 run each graph run in its own process (`worker.py`), and the
   app kills one with SIGKILL at the scripted point. M9-10: the card waits, the process dies, and an hour later (the
   API's clock moves on 60 minutes) a new process applies the decision. M9-11: killed after the approval, before
   `book_slot`. M9-12: killed after `book_slot` wrote, before its node returned; a third process resumes with
   `invoke(None)`, the tools node runs again from its first line, and the API answers the repeated call with the
   first booking because the key comes from durable state:

   ```text
   pravah.run start            [process=p1, run.kind=start]
     plan supervisor           [plan.route=both]
     invoke_agent booking_agent      lookup_vehicle, list_bookings, find_slots, then book_slot
   pravah.approval book_slot   [approval.decision=approve]
   pravah.run resume  ERROR    [process=p2, run.kind=resume, type=process_killed]
     execute_tool book_slot  ERROR   [idempotency_key=apv-839eda9c6f93ae6ae5116d4e]
       pravah.api book_slot    [api.status=201]
   pravah.crash  ERROR         [crash.point=after_write]
   pravah.run recover          [process=p3, run.kind=recover]
     execute_tool book_slot    [idempotency_key=apv-839eda9c6f93ae6ae5116d4e]
       pravah.api book_slot    [api.status=200, api.idempotent_replay=True]
   ```

   `tests/test_kill_resume.py` repeats M9-12 with a scripted model and a control: with keys made by `uuid4()` inside
   the node, lesson 9.3's case 1, the same kill books twice and the checker fails the run.
6. **Lab 7's policy, unchanged where it matters.** Arguments are checked against each tool's schema before the call,
   identifiers the model could only have invented are refused (in M9-27 it looked up `MH12ZZ0042`, the example in
   lab 8's tool description), one write per model step, retries by code (429, 500 and 504, at most once, the same
   key), a result for every tool call even when code did not run it, budgets per turn (8 booking agent calls, 8 MCP
   calls, 60,000 tokens; the scenarios allow 12 model calls in a turn, supervisor included), the repeat guard and a
   hand-over written by code, a check on every reply (no tool names, no slot IDs, no ID that no tool returned) with
   one repair turn, and notices written by code (nothing booked after a declined card, the cancellation cut-off, the
   emergency numbers, the ID of a booking mentioned by its day).
7. **Tools over MCP.** One stdio server process per conversation, started with the customer's token in its
   environment, so the API's ownership checks decide what a call may touch. The host checks every listed tool
   against `mcp-tools.lock.json` before the model sees it and removes the idempotency key from the schemas: the model
   never fills it in. Lab 8's six tools are unchanged where the model sees them; `find_slots` and `book_slot` allow a
   null estimate in their output schema (lab 8's required a number, so a warranty inspection failed after the API had
   answered), and `list_bookings`, `get_booking` and `cancel_booking` are new, in lab 8's style. The server reports
   version 1.1.0.
8. **The manual expert.** Lab 6's shipped retrieval over an in-memory index (182 chunks, exact search, the
   customer's access level and today's date as filters, so the superseded warranty v1 and the staff bulletins never
   score), then lab 5's grounded answer with `mitra-answer.v2` and four checks in code: table rows aligned to the
   chunk, the customer's script, a decline that quotes its own answer sent back once, and a total that must add up
   from the quoted price rows (code does the sum).
9. **Traces.** One JSONL file per conversation in `out/traces/`, lab 7's OpenTelemetry-shaped span records
   (`gen_ai.*` attributes, `pravah.*` for plans, routes, approvals, kills and resumes), written through a journal so
   that a killed process leaves its open spans, which are closed as `process_killed`. Customer phone numbers and
   e-mail addresses are redacted; the centres' published numbers stay. `tracing.events_from_spans()` rebuilds the
   event list that the scenario checker reads, so the checks run on the trace itself, and the agent trace viewer can
   replay these runs beside lab 7's.

## Results in the build sandbox (28 December 2026)

Linux, Python 3.13.13, LangGraph 1.3.6, PostgreSQL 17.12, Ollama 0.40.25 with `qwen3.5:4b` for every agent.
`expected-output.txt` holds the full run; `fixtures/README.md` describes the recording.

| Measurement | Result |
|---|---|
| Conversations passed | **30 of 30**: routing 8 of 8, approvals granted 5 of 5, denied 1 of 1, crash and resume 3 of 3, double-booking traps 6 of 6, tool errors 2 of 2 |
| Kill and resume | 3 processes killed with SIGKILL, 6 spans closed as `process_killed`; one booking each; M9-12's resumed call came back as an idempotent replay |
| Model calls per customer turn | median 5, max 7 (34 turns, all agents); 34 supervisor, 105 booking agent and 16 manual expert calls |
| Tokens per conversation | median 16,056, max 36,877 (M9-17, two turns); 493,709 input and 11,935 output in all |
| Model time per conversation, as recorded | median 6 min 37 s, max 18 min 01 s; per call p50 35 s, p95 341 s on a shared 8-core CPU |
| Writes, from the API's audit logs | 14 bookings, 2 cancellations, 2 tickets; 19 approval cards (1 declined); every write matched an approved card |
| Code at work | 1 retry and 2 idempotent replays (M9-12 and M9-13's timeout after the write), 3 reply repairs (M9-14, M9-18, M9-28), 4 manual-expert repairs (M9-02, M9-03, M9-06 twice), 3 routing rules (M9-24, M9-26, M9-29), 0 hand-overs |
| Traces | 30 files, 603 spans, 75 MCP calls; no customer phone number or e-mail address in any of them |
| `verify.sh` | about 2 minutes: 69 tests in 35 s, then the 30 conversations replayed with Postgres checkpoints |

What the numbers do and do not show:

- **30 of 30 is a development-set result.** The prompts, the rules and the checks were changed while watching these
  30 conversations fail, so the score says the design passes the cases it was tuned on. P3's 100 randomised runs
  (`../data/pravah/agent-scenarios/p3-random-runs.jsonl`) and the M11 attack suite are the held-out tests.
- **Code carried part of the score, by design.** Each fix is in code, a tool result or a prompt, never in the
  scenario expectations. The supervisor sent "is the battery on TG07ZZ7102 still under warranty?" (M9-26) and the
  Hinglish question about a battery past 31,000 km (M9-24) to the manual expert alone, which can only quote the
  policy, and a complaint asking for compensation (M9-29) to it as well: the routing rules now add the booking
  agent. A second version of the supervisor's prompt that tried to teach the same distinctions in words sent ten
  plain booking requests to both specialists when tried on all 30 first turns, so it was rejected and the rules
  stayed in code. The 4B model resolved "tomorrow" as 18 January (M9-27): the app now writes the date of "tomorrow"
  next to the message, as lab 7 does for Hindi time words. It answered "Not in the documents." while quoting the
  wear-parts exclusion word for word (M9-03), and added a Swift Pro service and brake pads to ₹1,049 and then
  ₹1,649 instead of ₹1,799 (M9-06): checks 3 and 4 send such answers back. A warranty inspection has no estimate, and
  lab 8's output schema required one, so `find_slots` failed after the API had answered (M9-27).
- **The hand-over never fired in the recorded runs.** No turn reached a budget and no call repeated a failure; the
  step budget, the repeat guard and the hand-over are covered by the step tests with a scripted model, and the M9
  checkpoint shows the same model looping without them.
- **Passing replies are not always good replies.** The checks are substring and pattern tests. M9-02 answers a
  Hinglish question in English (the script check only refused Devanagari), and M9-24 puts an English paragraph from
  the manual expert before the booking agent's Hinglish one; M9-27
  booked a diagnostic scan (₹199) where the customer asked for an inspection; M9-09 calls the booking card a
  "cancellation card" in Hindi; M9-13 misspells Gachibowli in Devanagari; M9-14's Hinglish says "Meri Swift Pro"
  (my) for the customer's scooter; M9-18 adds a manual answer about brake squeal to a booking request. Read the
  replies in `out/report.json` before trusting a score, and add a judge for tone and correctness (M10).
- **Latency is the shared build machine's.** The first booking-agent call of a conversation reads about 3,700
  prompt tokens (instructions, calendar and eight tool definitions): 3 to 7 minutes in the busy early session, 25
  to 71 seconds in the quieter final one. Later calls in a conversation reuse the server's cache and read only the
  new messages. Expect different numbers on a laptop.

## Not carried over from lab 7

`booking-agent.v2` keeps lab 7's rules for bookings, E-17 and replies, and adds rules for existing bookings,
cancellations and moves. It no longer carries lab 7's rules 5 to 7: another customer's scooter is refused by the
API's ownership checks (403) behind the customer's token, and the emergency rule is now a routing rule in code with
the 112 line added by code. The refusal to help with tampering (removing the speed limiter) is not in this lab's
prompt or code, and no M9 conversation tests it: M11's guardrails and attack suite cover it for P3.

## Cost

Free and local by default: `verify.sh` makes no model calls. `--live` repeats about 155 model calls, 494,000 input
and 12,000 output tokens, all on your machine: 2 to 4 hours on a laptop CPU, so run it in sessions with
`--max-minutes`. It also embeds any new search text with `embeddinggemma:300m` (a fraction of a second each).
Nothing here calls a hosted model; if you port the client to one, send only this synthetic Pravah data and keep the
course's cost cap.

## What ran in the build environment

Everything above ran in the course build sandbox on Linux: the recording with Ollama 0.40.25 natively, PostgreSQL
17.12 started by the sandbox's wrapper instead of `docker compose` (the sandbox has no Docker; `compose.yaml` was
written for learners and not run), `verify.sh` with Postgres (PASS), `verify.sh --starter` (FAIL, as it should) and
`verify.sh --sqlite`. `verify.ps1` was run with PowerShell 7.7 on Linux, not on Windows. No hosted model was called.

## Clean up

`docker compose down -v` stops Postgres and deletes the checkpoints; `rm -rf out .cache .venv` removes the traces,
stores, reports, any live recording, locally made embeddings and the environment. Keep the Ollama models for M10
and M11; `ollama rm qwen3.5:4b` frees about 3.3 GB. Nothing runs in the cloud and nothing here costs money.

## Facts relied on

| Fact | Source | Checked | Status |
|---|---|---|---|
| LangGraph 1.3.6 (22 December 2026) is the newest release; the savers are langgraph-checkpoint 4.4.2, langgraph-checkpoint-sqlite 3.2.0 and langgraph-checkpoint-postgres 3.3.0 | https://pypi.org/pypi/langgraph/json; `m09.ver.checkpointers` in `src/content/m09/facts.yaml`; `uv.lock` | 2026-12-28 | verified |
| `interrupt(value, response_schema=...)` validates the resume value; `durability="sync"` writes each checkpoint before the next step; `invoke(..., version="v2")` returns `.value` and `.interrupts`; `context_schema` is never checkpointed | `src/content/m09/module.yaml` (cheat sheet) and lesson 9.3, run with these releases | 2026-12-25 | verified |
| Code before `interrupt()` runs again on resume, and a resumed node starts from its first line | https://docs.langchain.com/oss/python/langgraph/interrupts | 2026-12-25 | verified |
| The default recursion limit is 10,007 super-steps, so the graph passes its own (40) as a fuse behind its budgets | `m09.recursion_limit` in `src/content/m09/facts.yaml` | 2026-12-25 | verified |
| The MCP Python SDK 2.4.1 (lab 8's pin) serves the tools over stdio; the host pins tool definitions by SHA-256 | `labs/m08-mcp-server/README.md`, `mcp-tools.lock.json` | 2026-12-27 | verified |
| `qwen3.5:4b` (digest `d8b0f5e9…`, Q4_K_M) lists no `draft_num_predict` and decoded at 9.0 and 9.1 tokens per second with and without `draft_num_predict: 0` (identical text); the 0.8B model lists `draft_num_predict 2` and decoded at 23.9 and 32.4 | `ollama show` and a measurement with Ollama 0.40.25 in the build sandbox | 2026-12-28 | sandbox |
| Tool-call IDs from Ollama differ between identical requests, so a replay must return the recorded IDs | Ollama 0.40.25 in the build sandbox (lab 7) | 2026-12-27 | sandbox |

Course material for "GenAI Engineering: LLM Apps, RAG and Agents". Pravah Electric is fictional.
