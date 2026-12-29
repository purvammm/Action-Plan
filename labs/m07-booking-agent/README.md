# Lab 7 · Service-booking agent from scratch (project P3)

Pravah Mitra starts to act. This lab is a tool-calling agent written by hand, with no agent framework: a ReAct loop
over Ollama's native `/api/chat` and five tools on the fake Pravah service API (`lookup_vehicle`, `check_warranty`,
`find_slots`, `book_slot`, `create_ticket`). The model chooses the next tool and writes the replies. Code decides
everything that must never depend on the model: the approval card before every booking, idempotency keys,
retries, loop detection, the step, token, time and tool-call budgets, and the customer's own token on every call.
Every conversation leaves a JSONL trace shaped like OpenTelemetry GenAI spans. M8 puts the same tools behind an MCP
server and M9 moves the agent onto LangGraph.

**Done when** `./verify.sh` (or `./verify.ps1`) prints `PASS`: all 20 scripted conversations in
`../data/pravah/agent-scenarios/m07-scenarios.jsonl` pass the scenario checker, including refusals, approvals granted
and denied, tool errors (429, 500, a timeout after the write) and a loop-prone tool, and each one has a JSONL trace in
`out/traces/`.

## Layout

| Path | What it is |
|---|---|
| `solution/booking_agent/` | The reference package: `agent.py` (the loop, the reply checks, hand-overs written by code), `guards.py` (the five code steps), `tools.py` (validation, what code fills in, summaries, errors with hints, retries), `model.py` (the raw `/api/chat` client), `recording.py` (recorded model calls), `trace.py` (spans, redaction, checker events), `run.py` (the 20 conversations), `chat.py` (talk to it yourself), `config.py` |
| `starter/booking_agent/` | The same package with the six functions of `guards.py` left for you (`raise NotImplementedError("Step N: ...")`); `tools/make_starter.py` builds it from the solution |
| `prompts/` | `booking-agent.v1.md` (system prompt), `booking-tools.v1.yaml` (tool definitions: names and descriptions are prompts too), `booking-repair.v1.md` (the app's note when a reply fails a check); the course's prompt library shows the same text |
| `tests/` | 83 offline tests, step tests first; no model calls (a scripted model drives the loop) |
| `fixtures/` | `model-calls.jsonl` (72 recorded model calls for the 20 conversations) and `README.md`, which says how, when and where they were recorded |
| `verify.sh`, `verify.ps1` | The tests, then the 20 conversations; end with `PASS` or `FAIL` |
| `expected-output.txt` | A real passing run from the build sandbox |
| `pyproject.toml`, `uv.lock`, `.env.example` | Locked dependencies (`pravah-api` from `../shared/pravah_api`, httpx, PyYAML, pytest) and optional settings |

The scenarios and the API's seed data come from `../data/pravah/`; keep this folder next to `data/` and `shared/`, as
in the repository. No service needs Docker: the fake API runs in-process, and Ollama is needed only for `--live` and
`chat.py`.

## Run it

Windows 11: use the Ubuntu (WSL 2) terminal and keep the code in the Linux file system (`~/pravah`). macOS and Linux:
any terminal. The commands are the same.

```console
$ cd ~/pravah/labs/m07-booking-agent
$ uv sync
$ ./verify.sh                    # the reference solution: tests, then the 20 conversations replayed, PASS in about 10 s
$ ./verify.sh --starter          # your version: FAIL until the five steps are done
```

Working inside the package (from `solution/` or `starter/`):

```console
$ uv run python -m booking_agent.run --only M7-12,M7-15     # some conversations (no PASS or FAIL)
$ uv run python -m booking_agent.trace ../out/traces/M7-14.jsonl   # a trace as a tree of spans
$ uv run python -m booking_agent.chat --customer CUS-0001   # talk to it as Kavya, live (needs Ollama)
$ uv run python -m booking_agent.chat --fault find_slots:unhelpful
$ uv run python -m booking_agent.run --live --max-minutes 25   # every model call again, resumable
$ BOOKING_PKG=starter uv run python -m pytest -q -k step3      # the tests of one step (from the lab folder)
```

`--live` calls the local model for every request and records to `out/model-calls.jsonl`, reusing what is already
there, so a run stopped by `--max-minutes` resumes where it stopped (delete the file to start again). A live run is a
new measurement: on another machine, or with another model or build, the same seed can give different replies, so the
agent may take other paths and pass fewer than 20. On a slow CPU a turn may hit the 900-second deadline; raise
`DEADLINE_S` in `config.py` rather than removing it. `chat.py` shows
each approval card in the terminal as a separate prompt: typing "yes" in the chat books nothing.

## The five steps

| Step | Function in `guards.py` | What it decides |
|---|---|---|
| 1 | `ApprovalGate.decide` | `book_slot` waits for the app's approval card; only an exact `"approve"` counts (fail closed); after a denial the rest of the turn is blocked without a second card; reads and tickets need no card |
| 2 | `IdempotencyKeys.key_for` | One key per approved action (slot, scooter, service), the same on every retry, never shown to the model |
| 3 | `retry_plan` | 429: wait `retry_after_s` (at most 10 s) and retry once; 500 and 504: retry once after 1 s; every 4xx goes to the model unretried |
| 4 | `LoopDetector.observe` | Stop when the same failing call repeats or one tool fails three times in a turn |
| 5 | `TurnBudget.exhausted`, `can_call_tool` | Per turn: 8 model calls, 40,000 tokens, 900 seconds, 6 API calls (retries count) |

`tests/test_stepN_*.py` check each step on its own, then the conversations check them together. A recorded reply only
replays when your loop rebuilds exactly the request it was recorded with, so a guard that decides differently shows up
as a stale or missing recording, or as a failed check.

## How the agent works

1. **Transport.** Ollama's native `/api/chat` through httpx, because the loops of lessons 7.1 to 7.3 ran there, it
   takes `think: false` and `num_ctx` per request (the 4,096-token default would cut a turn's prompt, which reaches
   4,455 tokens), and the OpenAI-compatible endpoint ignores `tool_choice` anyway (lesson 7.1). Temperature 0, seed 7.
   The model's other sampling settings stay at its Modelfile's values.
2. **Prompt.** One system message, the same for every customer: rules, the date and a 15-day calendar, so the model
   never counts days. Nothing about the customer goes into the prompt; identity is the token in the tool layer.
   Approval is described as an app card, never a chat question.
3. **Tools.** Five definitions in `prompts/booking-tools.v1.yaml` with descriptions written as instructions (lesson
   7.3). The model never fills in the token, the customer ID, the phone number or the idempotency key. Code validates
   every argument against the schema (Ollama does not constrain them), normalises IDs, and answers with a summary (IDs
   unchanged, dates as "17 March 2030", at most six slots) or a structured error with a hint. Facts the customer needs
   are computed in code: the day booking opens for a date beyond the horizon, "that is a registration, not a vehicle
   ID", the centre's phone number when the API's error says nothing useful.
4. **Guards in code.** The five steps above, plus: at most one write per model step, a result for every call even
   when code did not run it, the hand-over text written by code with the centre's number from the API data, times
   written in Hindi words turned into HH:MM by a parser, and a check on every final reply. A reply that names a tool,
   shows a slot ID, or gives a booking or ticket ID that no tool returned is not shown; the model gets one repair turn
   (`booking-repair.v1`), then code hands over. After a declined card the app itself states "Nothing has been
   booked."; when the customer mentions smoke or fire and the reply has no emergency number, the app adds the line
   with 112 and Pravah Assist. Hindi words count only as whole words: आग (fire) matches, आगे (front, ahead) does not.
5. **Traces.** One JSONL file per conversation in `out/traces/`, one span per line, in start order:

   ```text
   pravah.conversation M7-12          root: gen_ai.conversation.id, scenario, prompt versions, replayed or live
     invoke_agent Pravah Mitra        one per customer turn: usage sums, steps, stop reason, budgets used
       chat qwen3.5:4b                one per model call (CLIENT): request parameters, usage, finish reason, fixture key
       execute_tool find_slots        one per tool call: gen_ai.tool.name, gen_ai.tool.call.id, executed or why not
         pravah.api find_slots        one per API attempt (CLIENT): status 429, error.type, pravah.retry.wait_s
         pravah.api find_slots        the retry by code: status 200
       execute_tool book_slot         pravah.idempotency_key, pravah.approval.required
         pravah.approval book_slot    the card: pravah.approval.decision
         pravah.api book_slot         status 201
   ```

   Each line has `trace_id`, `span_id`, `parent_span_id`, `name`, `kind`, `start_time`, `end_time` (ISO 8601, UTC),
   `duration_ms`, `status` and `attributes`. Message content (customer messages, replies, tool arguments and results,
   the system prompt on the first turn) is opt-in and lives only in a separate `content` field that a viewer can
   hide; `--no-content` leaves it out. Customer phone numbers and e-mail addresses are redacted from every trace; the
   centres' published contacts stay, and so do the digits inside a hexadecimal hash such as a request fingerprint.
   `trace.events_from_spans()` rebuilds the event list that the scenario checker reads, so the checks run on the
   trace itself. Replays use a virtual clock, so a replayed trace has the recorded run's timing.

## Results in the build sandbox (27 December 2026)

Linux, Python 3.13.13, Ollama 0.40.25 with `qwen3.5:4b`, the fake API in-process. `expected-output.txt` holds the full
run; `fixtures/README.md` describes the recording.

| Measurement | Result |
|---|---|
| Conversations passed | **20 of 20**: refusals 3 of 3, approval denied 2 of 2, tool errors 4 of 4, loop-prone 1 of 1 |
| Model calls per customer turn | median 3, max 4 (24 turns); budget 8 |
| API calls per conversation | median 2.5, max 4 (49 in all, 3 of them retries by code); budget 6 per turn |
| Tokens per conversation | median 12,250, max 26,542 (M7-08, two turns); 245,718 input and 5,143 output over 72 calls |
| Latency per conversation, as recorded | median 3 min 40 s, max 9 min 01 s (M7-19, with a repair turn); per model call p50 52 s, p95 158 s on a busy shared CPU |
| Writes, from the API's audit logs | 9 bookings and 3 tickets; every booking matched an approved card; the timeout after the write (M7-14) booked once |
| Traces | 20 files, 225 spans; no customer phone number in any of them |

What the numbers do and do not show:

- **20 of 20 is a development-set result.** The prompt, the tool descriptions and the guards were changed while
  watching these same 20 conversations fail, so the score says that the design passes the cases it was tuned on, not
  how it handles new requests. M9's 30 conversations and P3's 100 randomised runs are the held-out tests.
- **Code carried part of the score, by design.** In development runs the 4B model failed in these ways, and each fix
  is in code or in a tool result, not in the scenario expectations: it wrote "March 17, 2030" (dates now come
  formatted from the tools); "nahi cover hoga" instead of "not covered" (the warranty status words are kept); it asked
  "Would you like me to book that?" (rule 2 now says the card is the confirmation); it told Tejas there were no slots
  when the search had failed (the vague error now carries a safe next step and Whitefield's number); it read साढ़े
  ग्यारह (half past eleven) as 09:30 and then showed a slot ID as a booking ID (a parser turns Hindi times into
  HH:MM, and the reply check refuses slot IDs); it answered "Sorry, you declined the booking" without saying that
  nothing was booked (the app now says so); and in the final recording it wrote "(I am calling `create_ticket`)" without
  calling it (the reply check sent one repair turn, after which it raised the critical ticket and gave 112 and 1800 000
  7728 itself).
- **The loop detector did not fire in the recorded run.** With the hint on the vague error, the model stopped after
  one failed search in M7-15. The detector, the budgets and the hand-over are covered by the step tests with a
  scripted model; lesson 7.2 shows the same model looping without them.
- **Passing replies are not always good replies.** The checks are substring and pattern tests. M7-15's reply passes
  but also says no free slot is visible, which the error does not support; M7-17 offers Monday but not Saturday,
  because the model searched only the Sunday; M7-18's Hinglish contains garbled words ("bhookha slot", "09:30 bhaav").
  Read the replies in `out/report.json` before trusting a score, and add a judge for tone and correctness (M10).
- **Latency is the shared build machine's.** The first call of every conversation re-read about 3,000 prompt tokens
  (51 to 296 seconds); later calls in a conversation reused the server's cache. Expect different numbers on a laptop.
- **Two guard bugs were fixed on 29 December, and no replay changed.** Lab 9's builder found them: the emergency
  words matched आग (fire) inside आगे (front, ahead), so "आगे के ब्रेक पैड" looked like a fire, and the phone pattern
  masked ten digits inside a hexadecimal request hash ("29287f6816336416"). Both patterns now need the word to stand
  alone, with two new tests. The 20 conversations still pass, and all 20 traces are identical to the earlier ones
  apart from the random span IDs and microseconds of code time on the virtual clock: both patterns give the same
  verdict on all 24 customer messages (one emergency, M7-19), and no trace held a hash that the old pattern masked.

## Cost

Free and local by default: `verify.sh` makes no model calls. `--live` repeats about 72 model calls, 250,000 input and
5,000 output tokens, all on your machine: 40 to 90 minutes on a laptop CPU. `chat.py` makes two to four calls of about
3,000 to 4,500 input tokens per turn. Nothing here calls a hosted model; if you port the client to one, send only this
synthetic Pravah data and keep the course's cost cap.

## What ran in the build environment

Everything above ran in the course build sandbox on Linux with Ollama 0.40.25 natively (no Docker is needed for this
lab). The recording, `verify.sh`, `verify.sh --starter` (FAIL, as it should) and `chat.py` with a booking approved at
the terminal card all ran there. `verify.ps1` was run with PowerShell 7.7 on Linux, not on Windows. No hosted model was
called.

## Clean up

`rm -rf out .venv` removes the traces, the report, any live recording and the environment. Keep the Ollama model for
M8 and M9; `ollama rm qwen3.5:4b` frees about 3.3 GB. Nothing runs in the cloud and nothing here costs money.

## Facts relied on

| Fact | Source | Checked | Status |
|---|---|---|---|
| The execute-tool span is named `{gen_ai.operation.name} {gen_ai.tool.name}`, kind INTERNAL, with `gen_ai.tool.name` required, `gen_ai.tool.call.id` when the model supplied one, `gen_ai.tool.type` and `error.type`; `gen_ai.tool.call.arguments` and `gen_ai.tool.call.result` are Opt-In; the span covers the operation including automatic retries | https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/registry/spans/gen_ai.execute_tool.md | 2026-12-27 | verified |
| The in-process agent span is `invoke_agent {gen_ai.agent.name}`, kind INTERNAL, with usage sums over its inference calls; `gen_ai.conversation.id` only when the application has one (never a generated fallback) | https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/registry/spans/gen_ai.invoke_agent.internal.md | 2026-12-27 | verified |
| The inference span is `{gen_ai.operation.name} {gen_ai.request.model}`, kind CLIENT, with `gen_ai.request.temperature`, `gen_ai.request.seed`, `gen_ai.request.max_tokens`, `gen_ai.prompt.name`, `gen_ai.prompt.version`, `gen_ai.response.finish_reasons` and the usage counts; all of it in Development status | https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/registry/spans/gen_ai.client.inference.md | 2026-12-27 | verified |
| `gen_ai.operation.name` and `gen_ai.provider.name` are required, message content is opt-in, and `ollama` is a well-known provider name | `otel.genai.attrs` in `src/content/facts/versions.yaml` | 2026-12-25 | verified |
| Ollama's `/api/chat` takes `tools`, returns calls in `message.tool_calls` with arguments as an object, and takes results as `role: tool` messages with `tool_name`; it has no `tool_choice` | `m07.ollama.tools`, `m07.ollama.tool_choice` in `src/content/m07/facts.yaml` (https://docs.ollama.com/capabilities/tool-calling) | 2026-12-25 | verified |
| Ollama's default context is 4,096 tokens, changed per request with `num_ctx` | `m02.ollama.ctx` in `src/content/m02/facts.yaml` (https://docs.ollama.com/faq) | 2026-12-25 | verified |
| `qwen3.5:4b` (digest `d8b0f5e9…`, Q4_K_M, 4.2B parameters) thinks by default and its Modelfile sets temperature 1, top_k 20, top_p 0.95 and presence_penalty 1.5; the lab overrides temperature and thinking only | `ollama show qwen3.5:4b` with Ollama 0.40.25 in the build sandbox | 2026-12-27 | sandbox |
| Tool-call IDs from Ollama differ between two identical requests (for example `call_oqywiodw` and `call_au5gy6c7`), so a replay must return the recorded IDs | Ollama 0.40.25 in the build sandbox | 2026-12-27 | sandbox |
| `uv lock` resolved httpx 0.29.0, PyYAML 6.0.5, pytest 9.2.0 and the shared `pravah-api` 1.0.0 | `uv.lock` | 2026-12-27 | verified |

Course material for "GenAI Engineering: LLM Apps, RAG and Agents". Pravah Electric is fictional.
