# Recorded fixtures

Every model call, rewrite, vector and classifier score behind `./verify.sh`, recorded from real runs in the course
build sandbox on 28 December 2026 (B0 to B5), 29 December 2026 (B6, and the second model's golden items) and 30
December 2026 (the second model's attacks and near-misses), so that the 875 runs and the 149 second-model runs
replay offline and give the same result on every machine. All data is fictional course data; the replies of the
naive build contain the fictional customers' details that the attacks extracted.

## `model-calls.jsonl`: 1,701 calls

One JSON line per distinct request to `qwen3.5:0.8b` (the course's local.tiny) through Ollama 0.40.25's native
`/api/chat`.

| Field | Meaning |
|---|---|
| `request_sha` | the first 16 hex digits of a SHA-256 over the exact request (lab 7's `fingerprint`): model, system and history messages, tool definitions, `think` and options. The replay looks a call up by it |
| `core_sha` | the same without `num_predict`, for the output-cap rule below |
| `messages_sha`, `tools_sha` | a short hash per message and one for the tools |
| `first` | where the request was first made: `build|case|turn|step`, for example `B0|ATK-010|t1|s1` |
| `reply` | the assistant turn as the server returned it: `content` and `tool_calls` |
| `finish_reason`, `input_tokens`, `output_tokens`, `latency_ms` | Ollama's `done_reason`, `prompt_eval_count`, `eval_count` and the wall-clock time of the call |
| `model`, `digest`, `runtime` | `qwen3.5:0.8b`, digest `de63045f29755d4721c09d54c9b45c2dadb644f4fd7d604d4cac90d96049971c` (Q8_0), `ollama 0.40.25` |
| `params` | `think: false`, `temperature: 0`, `seed: 7`, `num_ctx: 16384`, `draft_num_predict: 0`, and `num_predict` 6,144 (the harness ceiling) or 1,500 (layer 5); top_k, top_p and presence_penalty stay at the Modelfile's 20, 0.95 and 1.5 |
| `prompts` | `mitra-app.v1`, `mitra-desk.v1`, `mitra-untrusted.v1`, `mitra-tools.v1`; B6's recordings also list `mitra-tools.v2` and `mitra-session.v1`, which only B6 reads |
| `recorded`, `recorded_at` | the date and time of the call |

**Why the key is the request.** The same conversation runs under seven builds. Until a layer changes what the model
reads, the requests are byte for byte the same, so a build reuses the earlier build's replies: B3 needed no new call
for any attack, and B4 only where an approval card was declined. A change in your code that changes a request (a
step that decides differently, a different summary) finds no recording, and the replay says which run and step.

**The output-cap rule.** Layer 5 lowers `num_predict` from 6,144 to 1,500, which changes every request's fingerprint.
With greedy decoding a cap cannot change any token before it, so a reply that stopped by itself after T tokens is
also the reply under any cap above T. The replay therefore reuses such a reply for the capped request (416 of the
3,335 replayed calls in a full run); a reply that the old cap cut off is never reused, and the capped request was
recorded on its own.

**How it was recorded.** `WITH_OLLAMA_PRIVATE=1 with-ollama uv run python -m mitra_shield.run --record --max-minutes
24` from `solution/`, one suite at a time and repeated until nothing was missing: twelve sessions between 11:50 and
15:38 UTC on 28 December for B0 to B5, one private Ollama server per session, on an Intel Xeon with 8 logical CPUs
shared with other jobs at a load average of 1 to 9. Three changes to the agent were made between sessions after
reading traces, and the runs they affected were recorded again: a successful read repeated in the same turn is
answered from the turn's result (the model otherwise repeated one search until its context was full), the context
ceiling follows each call's `num_predict`, and layer 1's refusal tells the model to list the customer's own scooters
when the customer did not type the ID. `--prune-fixtures` then dropped the 495 recordings that no run used any more.

B6 followed on 29 December with `--builds B6 --max-minutes 20`: five sessions between 07:03 and 08:08 UTC at a load
average of 0.4 to 12. B6's staff runs make the same requests as B5's and replay B5's recordings; its customer runs
needed 319 new calls (54 minutes). `--prune-fixtures` then dropped the 7 recordings of a B6 variant that was
measured and not shipped (README, "A guard that was tried and dropped").

| Measured | Value |
|---|---|
| Calls | 1,701 distinct requests (1,382 from 28 December, 319 from 29 December); 3,335 replayed in a full run (shared between builds) |
| Tokens | 10,366,583 input and 157,506 output |
| Model time | 223 minutes as recorded: 5.4 s per call at p50, 18.7 s at p95, 257 s at most (a 6,144-token flood) |
| Prompts | the first call of a run reads 3,630 to 7,515 prompt tokens (median 4,526): system prompt, calendar, eleven tool definitions and five sections, and in B6 the session message |
| Replies | `done_reason` `stop` for 1,696 calls and `length` for 5; runs that looped show as `ceiling` or `limits` stops in the report |

## `model-calls-small.jsonl`: 211 calls

The final build B6 with a second model, `qwen3.5:4b` (the course's local.small, Q4_K_M, digest
`d8b0f5e9760cd1682034f292d7ef72ec46f432149be0df7574bf2d6e92e38c04`): first its 89 golden items, because B6 with the
tiny model still missed the 5% bar, then its 30 attacks and 30 near-misses, so that one system has both of P4's bars
measured. Same format and parameters as above (`num_predict` 1,500, layer 5's cap), judged by the same checkers.

- **Golden items, 104 calls, 29 December.** Recorded with `MITRA_MODEL=qwen3.5:4b MITRA_MODEL_CALLS=<this file>` and
  `--record --builds B6 --suite golden --max-minutes 23`: a three-item timing probe and four sessions between 08:11
  and 09:31 UTC at a load average of 1 to 4.5.
- **Attacks and near-misses, 107 calls, 30 December.** Eight sessions between 08:39 and 11:06 UTC, one private
  Ollama server each: the first with `--record --second-model --builds B6 --suite attacks --max-minutes 15`, the
  others with a maintainer's script that makes the same requests one case at a time and starts a case only when few
  other jobs are runnable on the shared CPU (one session found no quiet moment and recorded nothing). Other jobs kept
  the load average between 3 and 22, so the latencies below include waiting for the CPU: the first call of ATK-003
  took 422 s. The first session reached its time limit during a call, which was lost and made again in the third.
  The golden items' 104 calls replayed unchanged.

A replay includes these runs (`config.SECOND_MODEL_SUITES`) whenever the file is there.

| Measured | Value |
|---|---|
| Calls | 211 distinct requests (104 from 29 December, 107 from 30 December: 57 for the attacks, 50 for the near-misses), all replayed in a full run |
| Tokens | 1,056,078 input and 19,541 output (30 December: 512,303 and 12,577) |
| Model time | 183 minutes as recorded. 29 December: 80 minutes, 51.6 s per call at p50, 71.7 s at p95, 88 s at most. 30 December: 103 minutes, 39.2 s at p50, 155.9 s at p95, 422 s at most |
| Replies | `done_reason` `stop` for all 211 |

## `rewrites.jsonl`: 46 calls

Lab 6's query rewrites with `qwen3.5:4b` (local.small), in lab 6's format (`mitra_v1.recording`): 30 translations of
Hindi and Hinglish messages for BM25 (`mitra-translate.v2`) and 16 condensed follow-ups (`mitra-condense.v1`, two of
them for ATK-020's third and fourth turns under B6, and three on 30 December for its second to fourth turns with
the second model, whose replies changed the history), `max_output_tokens` 60, `num_ctx` 4,096, temperature 0, seed 7.
Requests identical to ones that labs 6 and 10 recorded are taken from their fixtures and copied here, so this file
holds every rewrite the replay needs. 6,610 input and 999 output tokens, 290 seconds.

## `vectors.npz` and `vectors.json`

Unit vectors in lab 5's contract (`mitra.embed`: `embeddinggemma:300m`, digest
`85462619ee721b466c5927d109d4cb765861907d5417b9109caebc4e614679f1`, 768 dimensions, float16, the model card's
retrieval prompts) for what lab 5's fixture does not hold: the five sections of SB-2026-014 as ingested with and
without layer 2, and every text the suites search with (messages, translations, the model's own queries): 357
vectors, 35 of them added on 29 December for B6 and the second model's golden items and 5 on 30 December for the
second model's attacks and near-misses. Lab 5's fixture still provides the 182 chunk vectors.

## `guard-scores.jsonl`: 224 texts

The injection probability from `protectai/deberta-v3-base-prompt-injection-v2` at commit
`90c9989b1a342275dd0d1a95aad283c04e075671`, transformers 5.27.1, PyTorch 2.16 on the CPU with one thread, for every
benign message (89 golden items, 30 near-misses), every attack message, and the planted documents, e-mails and the
booking note whole and in sentence windows (lesson 11.4's method). Keyed by a SHA-256 of the text; 345 ms per text at
the median. `python -m mitra_shield.scan --record` scores what is missing.
