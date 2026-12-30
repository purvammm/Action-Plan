# Fixtures: the recordings behind the replay back end

| File | What it is |
|---|---|
| `model-calls.jsonl` | 25 real model calls: every call the conversations of `../soak-mix.yaml` make with the answer prompt the service ships (`mitra-answer.v1`), one JSON line each |
| `vectors.npz`, `vectors.json` | 4 embedding vectors for search texts that labs 5, 6 and 11 had not recorded (lab 5's format) |

## How they were made

The service itself made every call, over HTTP, with the Ollama back end in recording mode, in the build sandbox:
Linux, an 8-core Intel Xeon Platinum 8488C shared with other jobs, Ollama 0.40.25 on CPU with
`OLLAMA_NUM_PARALLEL=1`, the course's local.tiny (`qwen3.5:0.8b`, digest `de63045f2975`) for both tiers and
local.embed (`embeddinggemma:300m`) for vectors. Every call used temperature 0, seed 7, `num_ctx` 16,384,
`draft_num_predict` 0 and thinking off.

```console
$ cd solution
$ uv run python -m pravah_ship.soak --backend ollama --record fixtures/model-calls.jsonl --once --concurrency 1 \
    --max-minutes 21 --deadline 1500 --max-streams 4 --out ../out/record-v1
```

Recording is resumable: a call already in the file is replayed at once and anything else is called live and
appended. The file holds two sessions:

| Calls | Prompt | Recorded | Load average while they ran |
|---|---|---|---|
| 8 agent calls (AG-01, AG-02, AG-04) and 2 translations for BM25 (RQ-008, RQ-051) | `mitra-app.v1`, `mitra-translate.v2` | 29 December 2026, three sessions of 22, 23 and 6 minutes | 12.5 to 22.4 |
| 15 answer and repair calls (the nine RQ conversations) | `mitra-answer.v1`, lab 5's | 30 December 2026, one session of 3 minutes | 1.6 to 4.0 |

On 29 December the answer and repair calls were recorded with lab 9's `mitra-answer.v2`, the prompt the service then
shipped although no run of lab 10's gate had covered it. Lab 15a's capstone release caught that, and the service went
back to `mitra-answer.v1` (README, "The answer prompt"). Changing the prompt changes the system message of every answer
call and so its fingerprint, and a repair call repeats the answer it repairs, so exactly those 13 recordings stopped
matching. They were removed and the nine answer conversations recorded again with v1, on the same model build with the
same parameters; the agent and translation calls do not contain the answer prompt and were kept byte for byte. With
v1 the nine questions made 15 calls instead of 13: RQ-026, which the documents cannot answer, ran out of tokens three
times (400, 800 and 1,600 output tokens) before the fallback, and RQ-006, RQ-051, RQ-055 and RQ-058 needed a repair
turn. One take of RQ-058 from the first session was also removed earlier, because it ran at a load average of 28.7;
nothing else was edited.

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

These are a 0.8B model's timings on a shared CPU, at two very different loads. The agent calls were recorded on a busy
machine: 132 s at the median (up to 302 s, most of it the prefill of about 5,200 prompt tokens). The answer calls
were recorded on a quiet one: 10.6 s at the median (up to 47 s) for prompts of about 1,800 tokens, where v2's answer
calls had taken 87 s at the median on the busy machine the day before. So the two paths' latencies describe
different machine states and cannot be compared with each other. A hosted model answers in a few seconds. A soak
test on these recordings measures the service under long-lived streams (about 190 in flight at 2 requests per
second), its error rate, memory and the time to its first event, not the latency a customer would see in production.
The token counts are the local tokeniser's; cost.py prices them at the hosted tiers' prices as an estimate.

## Recording your own

Change the answer prompt (`PRAVAH_ANSWER_PROMPT`), the model, `num_ctx` or a conversation in `soak-mix.yaml`, and the
affected requests no longer match: the replay says which call is missing. Remove the recordings that changed (or
delete the file to start from nothing) and record again with the command above; expect a few minutes for the
answers on an idle laptop CPU, and 30 to 60 minutes for everything on a busy one.
