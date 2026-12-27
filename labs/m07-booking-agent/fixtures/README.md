# Recorded model calls

`model-calls.jsonl` holds every model call the agent made in the 20 scripted conversations, recorded from real runs
in the course build sandbox, so that `verify.sh` replays the conversations offline through the real loop and the real
fake API and gives the same result on every machine.

## `model-calls.jsonl`: 72 calls for 20 conversations

One JSON line per call, in conversation, turn and step order.

| Field | Meaning |
|---|---|
| `key` | `conversation\|turn\|step`, for example `M7-08\|t2\|s1`: the first model call of the second customer turn of M7-08 |
| `request_sha` | the first 16 hex digits of a SHA-256 over the exact request: model, system message, history, tool definitions, `think` and options |
| `messages_sha`, `tools_sha` | a short hash per message and one for the tool definitions, so a stale replay can say which message changed |
| `reply` | the assistant turn as the server returned it: `content` and `tool_calls` (each with its `id`, `name` and `arguments` as an object) |
| `finish_reason`, `input_tokens`, `output_tokens`, `latency_ms` | Ollama's `done_reason`, `prompt_eval_count` (the whole prompt, cached part included), `eval_count`, and the wall-clock time of the call |
| `model`, `digest`, `runtime` | `qwen3.5:4b` (digest `d8b0f5e9760cd1682034f292d7ef72ec46f432149be0df7574bf2d6e92e38c04`, Q4_K_M, the course's `local.small`), `ollama 0.40.25` |
| `params` | `think: false`, `temperature: 0`, `seed: 7`, `num_predict: 600`, `num_ctx: 8192`; the other sampling settings are the Modelfile's (top_k 20, top_p 0.95, presence_penalty 1.5) |
| `prompts` | `booking-agent.v1` (system), `booking-tools.v1` (tool definitions), `booking-repair.v1` (the app's note after a reply that fails a check) |
| `recorded`, `recorded_at` | the date and time of the call (UTC) |

A replay looks each call up by its key and refuses it when the request your code builds has a different fingerprint:
a changed prompt, tool description, summary, error hint, guard decision or message order makes the call stale instead
of letting an old reply answer a new request. The error names the first message that differs, for example
`M7-12|t1|s3: the request differs from the recording (message 5 (tool) differs)`. A conversation that goes further
than the recording (one more model call than was recorded) stops with `no recorded model call`.

The fixtures contain no customer phone numbers or e-mail addresses: the model never receives them (the tool layer
adds the signed-in customer's phone number for "list my scooters" after the model's call, and summaries leave contact
details out), and the traces redact them.

## How it was recorded

```console
$ cd solution
$ WITH_OLLAMA_PRIVATE=1 with-ollama uv run python -m booking_agent.run --record ../fixtures/model-calls.jsonl --max-minutes 21
```

repeated four times on 27 December 2026 between 19:46 and 21:03 UTC, each session reusing what was already recorded,
then once more for M7-19 after its repair turn was added (`--only M7-19`: the first call replayed, the next two were
recorded). One Ollama 0.40.25 server per session on a private port, one conversation at a time, on an Intel Xeon
Platinum 8259CL with 8 logical CPUs shared with other jobs at a load average of 3 to 14.

| Measured | Value |
|---|---|
| Calls | 72 (20 conversations, 24 customer turns) |
| Tokens | 245,718 input and 5,143 output; 3,000 to 3,070 input tokens on the first call of a conversation, at most 4,455 on any call |
| Latency per call | p50 52 s, p95 158 s, max 296 s; first call of a conversation p50 77 s, later calls p50 47 s |
| Replies | 48 tool calls requested (one reply with two calls in parallel), 2 replies with text and a tool call together, every `done_reason` `stop` |

The first call of each conversation is the slowest because the server has to read the whole prompt, about 3,000
tokens of instructions, calendar and tool definitions. Later calls in the same conversation extend the previous prompt,
so Ollama reuses its cached state and reads only the new messages. Across conversations it did not, although the
system message and the tools are the same for every customer: the first call took 51 to 296 seconds every time. A
likely reason is the model's architecture: qwen3.5 mixes attention with gated DeltaNet layers, whose recurrent state
cannot simply be cut back to a shared prefix. A hosted API with prompt caching would bill and serve that prefix from
its cache.

These are the figures of a busy shared server, not of a laptop; expect your own run to differ.
