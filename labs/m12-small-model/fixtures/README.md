# Recorded fixtures

Every reply behind `./verify.sh`, recorded in the course build sandbox on 29 December 2026 from real runs, so the
measurement replays offline and gives the same numbers on every machine. All tickets are fictional course data.

## Predictions (`<split>-<system>.jsonl`)

One JSON line per ticket: `id`, `system`, `split`, `output` (the reply exactly as decoded, special tokens removed),
`n_prompt_tokens`, `n_output_tokens`, `finish` (`stop` at `<|im_end|>`, else `length`), `prefix_cached`, `seconds`.
Each transformers file has a `.meta.json` sidecar: base model and revision, runtime, dtype, prompt id and the first
16 hex digits of its SHA-256, decoding, the data fingerprint, the adapter and its SHA-256, and the minutes and load
average of each session.

| File | System | Prompt | Notes |
|---|---|---|---|
| `test-fewshot.jsonl` | base `Qwen/Qwen3.5-0.8B` | `router-fewshot.v1` (4,759 system tokens) | 10.8 min, load 10.3 |
| `test-tuned.jsonl` | base + LoRA `step-048`, merged in BF16 | `router.v1` (30 system tokens) | 9.3 min, load 10.1 |
| `test-ollama.jsonl` | the same model as GGUF Q8_0 in Ollama 0.40.25 | Modelfile SYSTEM = `router.v1` | 3.2 min; `/api/chat`, `think: false`, temperature 0, seed 0 |
| `test-ollama-q4_k_m.jsonl` | the same as GGUF Q4_K_M | as above | 3.3 min |
| `validation-fewshot.jsonl` | base | `router-fewshot.v1` | |
| `validation-tuned.jsonl` | LoRA `step-048` (lowest validation loss) | `router.v1` | the shipped recipe |
| `validation-tuned-step-096.jsonl` | LoRA `step-096` of the same run | `router.v1` | after two worse validation-loss checks |
| `validation-guide.jsonl` | LoRA trained with the label guide (`--recipe guide`), `step-024` | `router-guide.v1` | second recipe |
| `validation-guide-fewshot-prompt.jsonl` | that adapter | `router-fewshot.v1` | the guide plus the 36 examples |

Decoding for every transformers file: greedy (`do_sample=False`), at most 96 new tokens, stop at `<|im_end|>`, thinking
off (the chat template's empty think block), batch 1, the system prompt computed once and its cache copied per ticket,
BF16 weights, transformers 5.27.1 and torch 2.16.0 (CPU) with 8 threads.

`test-ollama*.agreement.json` compare the Ollama replies with `test-tuned.jsonl` ticket by ticket: the same prompt
token count on 240 of 240, the same reply on 232 (Q8_0) and 202 (Q4_K_M), with the differing replies listed.

## Runs

- `train-short.json`: the shipped run (`python -m pravah_router.train`): configuration, LoRA size, the loss and
  learning rate of every step, the validation loss every 24 steps, the sessions with their minutes, core-minutes and
  load average, and the library versions. 48.9 minutes, early stop at step 110 of 219, best adapter `step-048`.
- `train-guide.json`: the second recipe (`--recipe guide`), 37.3 minutes, best adapter `step-024`.
- `export-Q8_0.json`, `export-Q4_K_M.json`: the GGUF files' sizes and SHA-256 digests, how they were quantised
  (llama.cpp b13368's `llama-quantize`), the Modelfile and the minutes per stage.
- `results.json`: every number `./verify.sh` recomputes from the replies above (266 values); the replay passes when
  your evaluation code reproduces them (bootstrap bounds within 0.02, everything else exactly).

## How it was recorded

`M12_WORK=/root/.cache/m12a-work/run python -m pravah_router.train --max-minutes 25`, run three times (the third
applied the early-stopping rule added between sessions), then `predict` for each file above, `export` for Q4_K_M and
Q8_0 inside `WITH_OLLAMA_PRIVATE=1 with-ollama`, and `ollama_check` for both. `--recipe guide` ran in a second work
folder; two earlier attempts of it at micro-batch 4 were killed for memory and are not part of the fixtures. The
large files (adapters of 42 MB each, the merged model, GGUF files of 0.5 to 1.5 GB) stayed in `/root/.cache`, outside
the repository.
