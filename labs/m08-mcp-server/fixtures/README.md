# Recorded fixtures

## `model-calls.jsonl`: 13 model calls of lab 7's agent through this server

Every model call that lab 7's agent made while it ran four of lab 7's scripted conversations (M7-01, M7-07, M7-09
and M7-14 in `../data/pravah/agent-scenarios/m07-scenarios.jsonl`) with its tools behind this MCP server over stdio:
one JSON line per call, in lab 7's recording format (`booking_agent/recording.py`).

| Field | Meaning |
|---|---|
| `key` | `conversation\|turn\|step`, for example `M7-14\|t1\|s3` |
| `request_sha`, `messages_sha`, `tools_sha` | the first 16 hex digits of a SHA-256 over the exact request (model, messages, tool definitions, `think`, options), 8 per message and 8 for the tool definitions |
| `reply` | the assistant message as Ollama returned it: `content` and `tool_calls` |
| `finish_reason`, `input_tokens`, `output_tokens`, `latency_ms` | Ollama's `done_reason`, `prompt_eval_count`, `eval_count`, and the wall-clock time of the call |
| `model`, `digest`, `params`, `runtime` | `qwen3.5:4b` (digest `d8b0f5e9760cd1682034f292d7ef72ec46f432149be0df7574bf2d6e92e38c04`, Q4_K_M), `think` false, temperature 0, seed 7, `num_predict` 600, `num_ctx` 8192; `ollama 0.40.25` |
| `prompts` | lab 7's `booking-agent.v1` and `booking-repair.v1`, and the tool definitions of `pravah-booking 1.0.0` from `tools/list` (pinned in `../mcp-tools.lock.json`) |
| `recorded`, `recorded_at` | the date and time of the call in UTC |

A replay rebuilds each request from lab 7's loop, the server's `tools/list` and the server's results, and refuses a
reply whose `request_sha` differs, naming the first message that changed. So a changed tool description, schema or
result, a guard that decides differently or another prompt makes the recording stale instead of scoring an old reply.
The requests carry no customer contact details: lab 7's system prompt holds none, and the replies were checked for
phone numbers (`tests/test_agent_replay.py`). Message contents are not stored here, only their hashes.

**How it was recorded.** In the course build sandbox (Linux, Intel Xeon, 8 logical CPUs shared with other jobs, load
average 14 to 15 when checked), with a private Ollama server:

```console
$ cd solution
$ uv run python -m pravah_mcp.agent_run --record ../fixtures/model-calls.jsonl --transport stdio --max-minutes 16
```

The recording appends after every call and reuses calls already in the file, so an interrupted session resumes where
it stopped; this one finished in one session, from 23:57 on 27 December 2026 to 00:11 on 28 December 2026 (UTC),
which is why `recorded` shows both dates. All four conversations passed the scenario checker live.

| Measured | Value |
|---|---|
| Calls | 13: M7-01 3, M7-07 4, M7-09 2, M7-14 4 |
| Tokens | 44,941 input and 834 output |
| Latency per call | p50 59 s, max 265 s (the first call of the session loaded the model) |
| Time per conversation | 5 min 36 s, 4 min 22 s, 2 min 34 s and 5 min 53 s; 18 min 26 s in all |

**Replays.** `verify.sh` replays the 13 calls over stdio and again over Streamable HTTP, with a bearer token per
customer, and every request matched its recording on both transports. Compared with lab 7's own recording of the same
four conversations (direct calls, hand-written definitions), the model chose the same tool at all 13 steps.

## Re-recording

Maintainers, after a reviewed change to a tool definition, a tool result, lab 7's prompts or the parameters: write the
pins again (`uv run python -m pravah_mcp.pins --write` in `solution/`), delete this file (or its stale lines) and run
the command above with Ollama and `qwen3.5:4b`; then update `../expected-output.txt`, the numbers in `../README.md`
and on the lab page. A learner's `./verify.sh --live` records into `out/model-calls.jsonl` instead and never touches
this file.
