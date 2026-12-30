# Recorded model calls and search vectors

`model-calls.jsonl` holds every model call that the team graph made in the 30 scripted conversations, recorded from
real runs in the course build sandbox, so that `verify.sh` replays the conversations offline through the real graph,
the real MCP server and the real fake API and gives the same result on every machine. `query-embeddings.npz` holds
the vectors of the manual expert's search texts that labs 5 and 6 did not record.

## `model-calls.jsonl`: 155 calls for 30 conversations

One JSON line per call, in conversation order, then in the order the calls were recorded.

| Field | Meaning |
|---|---|
| `key` | `conversation\|turn\|agent\|step`, for example `M9-17\|t2\|booking_agent\|s3`: the third call of the booking agent in the second customer turn of M9-17. Steps come from the graph's checkpointed state, so a process that resumes a thread after a kill computes the same keys |
| `agent` | `supervisor` (one structured plan per turn), `manual_expert` (lab 6's rewrites and lab 5's grounded answers) or `booking_agent` |
| `request_sha` | the first 16 hex digits of a SHA-256 over the exact request: model, messages, tool definitions, `think`, options and, for structured output, the JSON Schema in `format` |
| `messages_sha`, `tools_sha` | a short hash per message and one for the tool definitions, so a stale replay can say which message changed |
| `reply` | the assistant turn as Ollama returned it: `content` and `tool_calls` (each with its `id`, `name` and `arguments`) |
| `finish_reason`, `input_tokens`, `output_tokens`, `latency_ms` | Ollama's `done_reason`, `prompt_eval_count` (the whole prompt, cached part included), `eval_count`, and the wall-clock time of the call |
| `model`, `digest`, `runtime` | `qwen3.5:4b` (digest `d8b0f5e9760cd1682034f292d7ef72ec46f432149be0df7574bf2d6e92e38c04`, Q4_K_M, the course's `local.small`), `ollama 0.40.25` |
| `params` | `think: false`, `temperature: 0`, `seed: 7` and the agent's own limits: supervisor `num_predict: 200`, `num_ctx: 4096`; booking agent `num_predict: 600`, `num_ctx: 8192`; manual expert answers `num_predict: 400`, `num_ctx: 8192` (lab 5's settings), lab 6's rewrites `num_predict: 60`, `num_ctx: 4096`. The other sampling settings are the Modelfile's (top_k 20, top_p 0.95, presence_penalty 1.5) |
| `structured_output` | true when the request carried a JSON Schema in `format`: the supervisor's plan and the manual expert's evidence-first answer |
| `prompts` | the prompt versions the lab was configured with when the call was recorded: `supervisor.v1`, `booking-agent.v2`, `mitra-answer.v2` (two early rewrite calls say `mitra-answer.v1 (lab 5)`, which they never used; the request fingerprint is what proves a call matches today's prompts) |
| `recorded`, `recorded_at` | the date and time of the call (UTC) |

A replay looks each call up by its key and refuses it when the request your code builds has a different
fingerprint: a changed prompt, tool definition, tool result, routing decision, guard decision or message order makes
the call stale instead of letting an old reply answer a new request. The error names the first message that
differs, for example `M9-27|t1|booking_agent|s4: the request differs from the recording (message 10 (tool) differs)`.
A conversation that goes further than the recording stops with `no recorded model call`.

Tool-call IDs (`call_0ssuffir`) are Ollama's and differ between two identical requests, so the replay returns the
recorded ones; the idempotency keys, which hash the thread and the tool-call ID, are therefore the same in every
replay and in every process that resumes a thread.

The fixtures contain no customer phone numbers or e-mail addresses: the model never receives them (identity is the
customer's token in the MCP server's environment, and tool results leave contact details out), and the traces
redact them.

## How it was recorded

```console
$ cd solution
$ WITH_OLLAMA_PRIVATE=1 with-ollama uv run python -m pravah_graph.run --sqlite \
      --record ../fixtures/model-calls.jsonl --max-minutes 16 --only M9-03,M9-04,...
```

`--record` reuses every call already in the file whose request still matches and calls the model only for the rest,
so each session of at most 26 minutes resumed where the previous one stopped. The sessions ran on 28 December 2026
between 05:25 and 11:48 UTC: an earlier build session recorded 91 of the calls (05:25 to 09:50, two sessions in
parallel, each with its own Ollama 0.40.25 server on a private port), and the final session recorded the other 64
after the code and prompt changes listed in the README (10:50 to 11:48). The kill-and-resume conversations record
from their worker processes into the same file. `with-ollama` and `WITH_OLLAMA_PRIVATE` are the build sandbox's
wrappers; on your machine, `uv run python -m pravah_graph.run --live` does the same against your Ollama.

The file was then compacted to the 155 calls that the final replay uses: re-recording appends a new line for a key
whose request changed, and the older lines for those keys were removed. Nothing in a kept line was edited.

| Measured | Value |
|---|---|
| Calls | 155 for 30 conversations and 34 customer turns: 34 supervisor plans, 105 booking agent calls, 16 manual expert calls (2 rewrites, 14 answers and repairs) |
| Tokens | 493,709 input and 11,935 output; at most 5,636 input tokens in one call |
| Latency per call | p50 35 s, p95 341 s, max 428 s; supervisor p50 14 s, booking agent p50 45 s, manual expert p50 61 s; 3 h 26 min in all |
| Replies | 77 tool calls requested (3 replies with two or more calls in parallel, 8 with text and a tool call together), every `done_reason` `stop` |
| Machine | an Intel Xeon with 8 logical CPUs shared with other build jobs; booking agent calls took p50 73 s in the busy earlier session and 23 s in the quieter final one |

The 0.8B model's Modelfile in the sandbox turns on speculative drafting (`draft_num_predict 2`), which lesson 12.6
measured slowing a CPU down; `qwen3.5:4b` has no draft head, and a measurement on 28 December 2026 gave the same
decode speed with and without `draft_num_predict: 0` (9.0 and 9.1 tokens per second, identical text), so the
recordings do not set it.

## `query-embeddings.npz`

Unit vectors (float16) for the 31 search texts of the manual expert that labs 5 and 6 had not recorded: the
supervisor's tasks and lab 6's translations of the M9 questions. They are keyed by lab 5's `mitra.embed.key()`, which
hashes the embedding model's digest, the query prompt and the text, and were made with `embeddinggemma:300m` (digest
`85462619ee72…`, 768 dimensions) through Ollama on 28 December 2026; `query-embeddings.json` says the same. Five of them (the search texts of M9-01
to M9-04 and M9-06) were added on 30 December 2026: the first commit lacked them, because the build's runs found them
in the ignored `.cache/` folder, so a clean clone stopped at M9-01 with `MissingVector`. They were embedded with the
same model build and query prompt, which the key includes, and every conversation replays as before. The 182
chunk vectors come from lab 5's own fixtures.
