# Recordings of the Phase 3 checkpoint

## `failing-trace/`: the incident

`M9-27.events.jsonl` and `M9-27.spans.jsonl` are the run that the checkpoint starts from: Farhan Ali's E-17 report
and inspection request (scenario M9-27) through the rehearsal build of the booking agent (`checkpoint/broken`), on
qwen3.5:4b through Ollama 0.40.25, recorded on 28 December 2026.

- `.events.jsonl` is the scenario format of `labs/data/pravah/agent-scenarios/README.md`, one event per line: the
  customer's message, the route to the booking agent, each model call (with its reply, tokens and latency), each tool
  call with the arguments the model wrote and its result as the model read it, and the final reply. `check_scenario`
  reads it as it is.
- `.spans.jsonl` is the same run as lab 7's OpenTelemetry-shaped span records (`gen_ai.*` attributes, content in a
  separate `content` field), for the agent trace viewer and for `python -m booking_agent.trace` in lab 7.

Both are rebuilt byte for byte when `python -m checkpoint.run before` replays the recordings; `tests/test_harness.py`
checks that. The results show what the rehearsal build's tool wrapper passed to the model, not the API's own errors:
`python -m checkpoint.replay` recovers those (task 2).

## `model-calls.jsonl`: 33 calls

One JSON line per model call, looked up by `request_sha` (a SHA-256 over the exact `/api/chat` body: model, messages,
tool definitions, `think` and options), so one file serves both builds and any request your fix makes exactly as one
of them did.

| Build | Calls | Scenarios |
|---|---|---|
| `rehearsal build (checkpoint/broken)` | 25 | M9-27 (14 calls) and M9-30 (11); the regression scenario M9-27R sends the same requests as M9-27 |
| `reference fix (solution)` | 8 | M9-27 (6 calls) and M9-30 (2); M9-27R again the same as M9-27 |

Fields as in lab 9's `fixtures/README.md`: `key` (`scenario|agent|turn|step`), `build`, `request_sha`, `messages_sha`,
`tools_sha`, `reply` (content and tool calls with Ollama's IDs), `finish_reason`, `input_tokens`, `output_tokens`,
`latency_ms`, `model` and `digest` (`qwen3.5:4b`, `d8b0f5e9760c…`), `params` (`think: false`, `temperature: 0`,
`seed: 7`, `num_predict: 600`, `num_ctx: 8192`; the Modelfile's top_k 20, top_p 0.95 and presence_penalty 1.5 stay),
`runtime` (`ollama 0.40.25`), `recorded` and `recorded_at`.

Recorded on 28 December 2026 between 12:31 and 12:49 UTC in the course build sandbox (8 shared CPU cores), with
`python -m checkpoint.run before|after --pkg solution --record fixtures/model-calls.jsonl`, one Ollama server per
session on a private port. 65,050 input and 1,948 output tokens; a call took p50 15 s and at most 55 s. The reference
fix was recorded three times while it was being written (a ticket field the 4B model never mentioned, then a reply
rule); the file was compacted to the calls the final runs use, and nothing in a kept line was edited except the
`build` label.
