# Fixtures: the recordings behind the replay back end

| File | What it is |
|---|---|
| `model-calls.jsonl` | 23 real model calls: every call the conversations of `../soak-mix.yaml` make, one JSON line each |
| `vectors.npz`, `vectors.json` | 4 embedding vectors for search texts that labs 5, 6 and 11 had not recorded (lab 5's format) |

## How they were made

On 29 December 2026 in the build sandbox: Linux, an 8-core Intel Xeon Platinum 8488C shared with other jobs (load
average 12.5 to 22.4 while these calls ran), Ollama 0.40.25 on CPU with `OLLAMA_NUM_PARALLEL=1`, the course's
local.tiny (`qwen3.5:0.8b`, digest `de63045f2975`) for both tiers and local.embed (`embeddinggemma:300m`) for
vectors. Every call used temperature 0, seed 7, `num_ctx` 16,384, `draft_num_predict` 0 and thinking off. The
service itself made them, over HTTP, with the Ollama back end in recording mode:

```console
$ cd solution
$ uv run python -m pravah_ship.soak --backend ollama --record fixtures/model-calls.jsonl --once --concurrency 1 \
    --max-minutes 22 --deadline 1500 --max-streams 4 --out ../out/record
```

Recording is resumable: a call already in the file is replayed at once and anything else is called live and
appended, so three sessions (22, 23 and 6 minutes) filled the file. One recording was made again: the first take
of RQ-058 ran while the machine's load average was 28.7 and took 665 s for 189 tokens; it was removed and recorded
a second time (63 s at a load of about 14), because the replay is meant to reproduce how this model behaves on
this machine, not one contention spike. Nothing else was edited.

## What a line holds

`request_sha` (the fingerprint of everything the model saw and every setting: model, messages, tools, JSON Schema,
think, options), `messages_sha` (one short hash per message, so a replay that misses can say where the request
changed), `purpose` (answer, repair, rewrite or agent), `tier`, `prompt`, `first` (the conversation and path that
first made the call), `model`, `provider`, `params`, `reply` (content and tool calls), `t_ms` and `pieces` (every
streamed text piece and the millisecond it arrived), `ttft_ms`, `total_ms`, `finish_reason`, `input_tokens`,
`cached_tokens` (Ollama's reused prompt prefix), `output_tokens`, `runtime`, `load_average`, `recorded`,
`recorded_at`.

The replay back end releases each piece at its recorded offset (`PRAVAH_REPLAY_SPEED` 1, the default, is the
recorded timing; verify.sh compresses it 20 times) and waits until `total_ms` before the final message, so tool
calls take as long as they took. A request whose fingerprint is not in the file is an error event, never a guess.

## What the recorded timing means

These are a 0.8B model's timings on a busy shared CPU: grounded answers took a median of 87 s (up to 237 s) and an
agent call 132 s (up to 302 s, most of it the prefill of about 5,200 prompt tokens). A hosted model answers in a
few seconds. So a soak test on these recordings measures the service under long-lived streams (about 300 in flight
at 2 requests per second), its error rate, memory and the time to its first event, not the latency a customer would
see in production. The token counts are the local tokeniser's; cost.py prices them at the hosted tiers' prices as
an estimate.

## Recording your own

Change a prompt, the model, `num_ctx` or a conversation in `soak-mix.yaml`, and the affected requests no longer
match: the replay says which call is missing. Record again with the command above (delete the file to start from
nothing); expect 30 to 60 minutes on a laptop CPU, less on an idle one.
