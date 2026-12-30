# Recordings

Every model reply this lab's report rests on, recorded in the build sandbox on 29 and 30 December 2026. Each JSONL
file has a sidecar `.meta.json` (or carries the fields on every line) with the model or GGUF file and its SHA-256, the
prompt and schema fingerprints, the decoding parameters, the date, the machine (CPU model, cores, threads) and the
load average sampled every 5 seconds, because the CPU was shared with other jobs. `../solution/pravah_serve/replay.py`
recomputes `results.json` from them and refuses recordings made with another prompt, schema or model file.

| Path | What | Model and parameters |
|---|---|---|
| `bench/c01`, `c04`, `c16` (`.jsonl`, `.meta.json`) | Closed-loop load tests at 1, 4 and 16 users: 120, 240 and 480 streamed routing requests, with the arrival time of every chunk, token counts and the server's own timings and counters | lab 12a's tuned router, rebuilt (GGUF Q8_0), llama-server b13368, `-np N`, 4 threads; temperature 0, at most 96 tokens, thinking off |
| `triage/test-tuned`, `validation-tuned` | The tuned router on the 240 test and 150 validation tickets, with each output token's log-probability and the five alternatives at the intent's positions | as above, one slot |
| `triage/test-balanced`, `validation-balanced` | The balanced tier's stand-in on the same tickets: `router-hosted.v1` and the `routing-record.v1` JSON Schema | the course's local.small (the GGUF Ollama serves for it) in llama-server, temperature 0, seed 0, at most 96 tokens, 3 threads |
| `triage/test-low` | The low tier's stand-in on the test tickets, same request | the course's local.tiny, the same way, 2 threads |
| `golden/answers.jsonl`, `golden/judge.jsonl` | Pravah Mitra v1's answers to lab 10's 40-item smoke set with the balanced tier's stand-in, and lab 10's pinned faithfulness judge on the 28 shown answers (the low tier's stand-in replays lab 10's own recordings) | local.small through Ollama 0.40.25, lab 10's parameters (temperature 0, seed 7) |
| `rebuild/` | Lab 12a's model rebuilt with lab 12a's commands: the training summary, the export record, the rebuilt GGUF in Ollama on the 240 test tickets (`test-ollama.jsonl`; `test-ollama.agreement.json` compares it with lab 12a's transformers replies), and the check of the vLLM packing tool | lab 12a's recipe, FP32 on this CPU |
| `lab13/soak.json` | Lab 13's 60-second replay soak with the recommended policy and two variants: errors, cost per 1,000 conversations, alerts | no model (lab 13's replay back end) |
| `live-check/` | `./verify.sh --live` on 30 December on a different CPU (Intel Xeon Platinum 8488C): the router on 40 test tickets and short load tests; a spot check, not part of `results.json` | as `bench/` |
| `results.json` | Every number of the report, as the replay must reproduce it | |
