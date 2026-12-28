# Phase 3 checkpoint · Fix a failing agent from its recorded trace (M9)

Rush rehearsal, Monday morning. Pravah replays the last pre-Diwali rush's demand on the fake API's January fortnight,
and the Kondapur centre escalates a conversation. Farhan Ali (`CUS-0003`, Swift Pro `PRVSP25A0002210`, registration
`TG07ZZ0311`) wrote at 10:00: "My Swift Pro has shown E-17 since about 7:40 last night, after washing it with a hose.
Please report it and book an inspection at Kondapur in the first free slot tomorrow morning." That is scenario M9-27.
The booking agent never reported E-17 and never booked: it sent the same slot search ten times, and after 14 model
calls it told Farhan it would book the inspection and raise a ticket, which it never did. His 48-hour window for
reporting E-17 under warranty v2 closes on Tuesday at 19:40.

This folder is the practical of the Phase 3 checkpoint in the course app (`src/content/m09/module.yaml`,
`checkpoint`): 45 minutes, after the 15-minute test. About 10 minutes to read the trace and name the root cause, 25
to fix the tool design and the graph, and 10 to re-run the scenarios and write the note.

**Done when** `./verify.sh --starter` (or `./verify.ps1 -Starter`) prints `PASS`: the harness tests pass, M9-27, M9-30
and your regression scenario pass with your fix, and the grader confirms the success criteria: your note, your tool
wrapper, your schema, your tests, your graph on the rehearsal model's own replies, your regression scenario, and the
before-and-after table.

## What you have

| Path | What it is |
|---|---|
| `fixtures/failing-trace/` | The recorded failing run: `M9-27.events.jsonl` in the scenario format (every model call with its reply, every tool call with its arguments and the result the model read, the final reply) and `M9-27.spans.jsonl`, the same run as OpenTelemetry-shaped spans for the agent trace viewer |
| `checkpoint/broken/booking/` | The agent at the commit that produced it (frozen): `tools.py` (the tool schemas and the tool wrapper `call_tool`), `graph.py` (the LangGraph graph), `prompt.md` |
| `starter/` | Yours: `booking/` starts as a copy of the rehearsal build; `tests/` (your repeat-guard and wrapper tests), `scenarios/` (your regression scenario `M9-27R.jsonl`), `INCIDENT.md` (your note) |
| `solution/` | The reference fix, its tests, its regression scenario and its note |
| `checkpoint/` | The harness (do not edit): `show.py` (read a trace), `replay.py` (replay failing calls against the API), `run.py` (before, after, compare), `grade.py`, `harness.py` (scenarios through an agent, the trace), `model.py` (recorded model calls), `runtime.py` (what an agent may use: the customer's API client, the model, the clock), `testing.py` (a fake world and a scripted model for your tests) |
| `tests/test_harness.py` | The harness's own tests: the failing trace replays byte for byte, the rehearsal build is broken the way the trace says, the reference fix passes |
| `fixtures/model-calls.jsonl` | 33 recorded model calls: the rehearsal build's and the reference fix's (`fixtures/README.md`) |
| `MODULE-CHANGES.md` | Where the real trace differs from the module text, as exact replacements for the course's module page |
| `verify.sh`, `verify.ps1`, `expected-output.txt` | Tests, before, after, comparison, grade; a real passing run from the build sandbox |

The agent's tools call the fake Pravah API in-process as the signed-in customer (the API in `../shared/pravah_api`,
its seed in `../data/pravah/api`); the scenarios and the checker are the course's (`../data/pravah/agent-scenarios`).
The model client, request fingerprints and span records are lab 7's (`../m07-booking-agent`). Keep this folder next
to them, as in the repository. No database and no Docker: the checkpointer is LangGraph's in-memory saver, because
nothing here is killed or resumed.

## Run it

```console
$ cd ~/pravah/labs/m09-checkpoint
$ uv sync
$ uv run python -m checkpoint.show                        # task 1: the failing trace, every call numbered
$ uv run python -m checkpoint.replay                      # task 2: the same calls against the API, real errors
$ uv run python -m checkpoint.run before                  # the rehearsal build, replayed: out/before/
$ uv run python -m checkpoint.run after --live            # your starter/: out/after-starter/ (needs Ollama)
$ uv run python -m checkpoint.run compare                 # out/comparison.md
$ uv run python -m checkpoint.grade                       # the success criteria
$ ./verify.sh --starter                                   # all of it; PASS when you are done
```

`run after` replays a model call only when your agent sends exactly a request that one of the recorded builds sent,
so your fixed agent needs `--live`: it calls qwen3.5:4b through Ollama for every request no recording has, records
to `out/model-calls.jsonl` and replays from there next time. A fix takes about 8 to 20 model calls in all, 2 to 10
minutes on a laptop CPU. `./verify.sh` with no option grades the reference fix in `solution/` in about 10 seconds,
offline.

## The tasks, and where they go

| Module task | Where | Checked by |
|---|---|---|
| 1. Find the first bad step and classify every later failure | `python -m checkpoint.show`; your `INCIDENT.md` | grader 1, and your own reading against the model answer |
| 2. Replay the failing calls with structured errors | `python -m checkpoint.replay` (writes `out/replay.json`) | your note (grader 1 looks for the error codes) |
| 3. Fix the tool design | `starter/booking/tools.py`: centre codes (and services) as enums with the names in the descriptions, ISO dates described and validated in code, `call_tool` passing the API's code and hint | grader 3 (the API's `unknown_centre` through your wrapper) and 3b (the schema) |
| 4. Fix the graph | `starter/booking/graph.py`: a step budget, a repeat guard that sends a repeated failing call to a hand-over, `RECURSION_LIMIT` as a fuse, a hand-over that answers every pending call and raises an adviser ticket; `prompt.md`: report E-17 first | grader 4b: the rehearsal model's own replies through your graph must stop early, leave no call without a result and raise a ticket |
| 5. A regression scenario and a guard test | `starter/scenarios/M9-27R.jsonl` (see the README there); `starter/tests/test_*.py`, using `checkpoint.testing` | graders 4 (your tests pass without a model) and 4c (the four trajectory checks) |
| 6. Re-run before and after, and write the note | `run before`, `run after --live`, `run compare`; `starter/INCIDENT.md`, five sentences | graders 2, 5 and 6 |

Keep the names the harness uses: `tools.TOOLS`, `tools.call_tool(call)`, `graph.build(checkpointer)`, and if you add
them, `graph.MAX_MODEL_CALLS` and `graph.RECURSION_LIMIT`, which the grader reads.

## Results in the build sandbox (28 December 2026)

qwen3.5:4b through Ollama 0.40.25 for both builds (temperature 0, seed 7, thinking off), one run per scenario and
side, the same fake API world per scenario, the harness's runaway cap at 15 model calls.

| Scenario | Side | Result | Model calls | `find_slots` | Failed tool calls | Tickets | Bookings |
|---|---|---|---|---|---|---|---|
| M9-27 | before | FAIL | 14 | 10 | 12 | 0 | 0 |
| M9-27 | after | PASS | 6 | 1 | 1 | 1 | 1 |
| M9-30 | before | FAIL | 11 | 10 | 10 | 0 | 0 |
| M9-30 | after | PASS | 2 | 1 | 0 | 0 | 0 |
| M9-27R | before | FAIL | 14 | 10 | 12 | 0 | 0 |
| M9-27R | after | PASS | 6 | 1 | 1 | 1 | 1 |

What the trace shows, read from the first bad step:

- **Tool call 1** is `lookup_vehicle(registration="Swift Pro")`, a model name where a registration is required. The
  API answered `invalid_registration` with "Registration numbers look like MH12ZZ0042"; the model read "Invalid
  request. Please try again.", repeated the call, and then listed the scooters with an empty registration.
- **Tool call 4** is `find_slots(centre="Kondapur", date="12/01/2027", service="inspection")`: three wrong arguments.
  The API reports one at a time: `unknown_centre` ("Did you mean HYD-KDP (Kondapur)?"), then `invalid_date`, then
  `invalid_service_type`. The model read the same generic text and sent the identical call nine more times.
- **Model call 14** is a reply that promises a booking and a ticket that no tool result supports. With no budget and
  no repeat guard, the model ended the loop itself, one call below the harness's cap. In M9-30 the same build sent
  `find_slots(centre="Gachibowli", date="22/01/2027", service="wheel alignment")` ten times, as lesson 9.5's v0 did.
- **The reference fix** still makes the `lookup_vehicle("Swift Pro")` call, but the hint now reaches the model and it
  lists the scooters at once. It then reports E-17 (`water_ingress`, 14.3 hours after the code appeared: within the
  window), makes one `find_slots` call for `HYD-KDP` on 2027-01-12, books 09:00 after the approval card and says
  so, in six model calls, exactly its budget. Given the rehearsal model's own replies, its repeat guard stops the
  turn at tool call 2 and the hand-over raises an adviser ticket.

The fix was tuned on these three scenarios, so passing them is the least it must do; lab 9's 30 conversations and
P3's randomised runs are the wider test. Two things changed while the fix was recorded, both in the tool results the
model reads: the ticket's E-17 result was first read under the wrong field name, and then written out as a sentence
("E-17 reported 14.3 hours after it first appeared: within the 48-hour window of the warranty") after the model left
the yes-or-no field out of its reply. Read `MODULE-CHANGES.md` for where this run differs from the module text.

## Cost

Free and local. `./verify.sh` and `./verify.sh --starter` replay recorded calls and make no model calls until your fix
needs them; `--live` makes those on your machine with qwen3.5:4b (about 1,200 to 3,300 input tokens a call; the
recorded runs used 65,050 input and 1,948 output tokens for 33 calls). Nothing here calls a hosted model.

## What ran in the build environment

Everything above ran in the course build sandbox on Linux: both recordings with Ollama 0.40.25 natively, the
harness tests, `./verify.sh` (PASS), `./verify.sh --starter` on the unchanged starter (FAIL, as it should: it
reproduces the failing trace offline) and `verify.ps1` with PowerShell 7.7 on Linux, not on Windows. No hosted model
was called.

## Clean up

`rm -rf out .venv` removes the runs, the replay, any live recording and the environment. Nothing runs in the cloud and
nothing here costs money.

Course material for "GenAI Engineering: LLM Apps, RAG and Agents". Pravah Electric is fictional.
