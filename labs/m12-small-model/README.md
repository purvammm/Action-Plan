# Lab 12a · Small model, narrow job

Pravah's festive advertising weekend is coming, and ticket triage still runs on a long few-shot prompt. Can a small
open model, tuned on 1,164 labelled tickets, route tickets better than the same model prompted with 36 examples?
This lab answers with a measurement: LoRA (or QLoRA on a free T4) on `Qwen/Qwen3.5-0.8B`, evaluated against the same
base model prompted few-shot on the same 240 held-out test tickets, then exported to GGUF and run in Ollama.

**Syllabus "done when":** the tuned model beats the same base model prompted few-shot by at least 10 macro-F1 points,
runs in Ollama as GGUF, and the notebook records the GPU minutes used. `./verify.sh --run <your run>` checks the
first condition; `notebook/pravah_qlora_t4.ipynb` writes `gpu_minutes.json`; `python -m pravah_router.ollama_check`
checks the second.

## Result in the build sandbox (29 December 2026)

The CPU path ran for real on an 8-core Intel Xeon (Sapphire Rapids, shared with other jobs at a load average of
about 9). The GPU notebook was **not run in the build sandbox (no GPU)**. All numbers are on the 240 test tickets,
whose 24 template families never appear in training.

| | Few-shot base | LoRA-tuned (transformers) | Tuned GGUF Q8_0 in Ollama |
|---|---|---|---|
| Macro-F1, 12 intents | 0.656 | 0.638 | 0.628 |
| Field accuracy (5 routing fields) | 0.731 | 0.779 | 0.778 |
| `centre` / `error_codes` / `urgency` | 0.921 / 0.812 / 0.642 | 0.992 / 0.954 / 0.700 | 0.992 / 0.954 / 0.700 |
| Valid JSON | 1.000 | 1.000 | 1.000 |
| Prompt tokens per ticket | 4,825 | 96 | 96 |
| Seconds per ticket | 2.6 (transformers, cached prefix) | 2.3 (transformers) | 0.79 (llama.cpp in Ollama) |

**The rule is not met.** Tuned minus few-shot is **-0.017 macro-F1, 95% paired bootstrap interval [-0.080,
+0.044]** (2,000 resamples; 29 tickets right only for the tuned model, 30 only for few-shot). The GGUF copy: -0.028
[-0.092, +0.035]. Tuning won where it usually wins, on format and extraction (field accuracy +0.048, error codes
+0.142, a prompt 50 times shorter: 96 tokens against 4,825, and 0.79 s per ticket in Ollama), and the intent gap is
within the noise, but it did not learn the intent boundaries that the held-out families test: all 11 "stopped in
floodwater" tickets (RSD-6, roadside by the precedence rule) went to `water_ingress`, and none of the 11 "what does
this code mean" tickets (GEN-6) was classed `general_enquiry` (9 went to `roadside_assistance`). Few-shot reads the precedence rule and the "not this" notes in its prompt; the tuned
model only saw 48 training families. The base model's few-shot score here (0.656) is also higher than the indicative
0.618 in `labs/data/pravah/DATASETS.md`, which constrained the reply to an intent id and used the shorter
`intents.json` examples.

**Validation decided the recipe, and it already showed the problem** (150 tickets, 12 unseen families):

| Variant (`fixtures/validation-*.jsonl`) | Macro-F1 | vs few-shot | Field accuracy |
|---|---|---|---|
| Few-shot base | 0.685 | | 0.773 |
| LoRA, one-paragraph prompt, step 48 (shipped) | 0.699 | +0.015 | 0.869 |
| Same run at step 96 (validation loss rising) | 0.549 | -0.136 | 0.820 |
| LoRA trained with the label guide as system prompt (`--recipe guide`), step 24 | 0.669 | -0.016 | 0.820 |
| That adapter given the guide and the 36 examples | 0.724 | +0.039 | 0.836 |

No variant came within reach of +0.10 on validation, so only the first recipe was scored on test (once). What would
change the answer: a bigger base model on the T4 (the notebook's `BASE` switch; the 4B model scored 0.866 few-shot on
a 60-ticket sample in DATASETS.md, so its bar is higher too), and training data with more ways of asking per intent,
especially the boundary cases (lesson 12.2). The honest conclusion for Pravah today: keep the prompted classifier for
the intent, consider the tuned model for the extraction fields and cost, and re-measure when the data grows.

**Other measured numbers.** Training: 48.9 minutes on the CPU (351 core-minutes) in two resumable sessions; early
stopping after 110 of 219 planned steps; the selected adapter is from step 48 (0.66 epochs, the lowest validation
loss), 10,822,656 LoRA parameters, 42 MB. GGUF: 1,517 MB in BF16, 812 MB as Q8_0, 535 MB as Q4_K_M. Ollama counted
the same prompt tokens as transformers on 240 of 240 tickets (the same prompt), and the Q8_0 copy gave the same reply
on 232 of 240 (Q4_K_M: 202, macro-F1 0.608). All CPU work recorded in `fixtures/` took 145 minutes; with probes and two
training attempts killed for memory, the build used about 3.3 hours of CPU.

## Layout

| Path | What it is |
|---|---|
| `notebook/pravah_qlora_t4.ipynb` | The GPU path: QLoRA on a Kaggle or Colab T4 on the full `ServiceRequest` JSON, GPU-minute timer, evaluation, merge, GGUF, Modelfile. Not run in the build sandbox (no GPU) |
| `solution/pravah_router/` | The reference package: `data`, `prompts`, `train` (CPU LoRA, resumable), `predict`, `evaluate`, `export` (merge, GGUF, Ollama), `ollama_check`, `replay` (verify), `kit` (the notebook's upload) |
| `starter/pravah_router/` | The same package with five functions to write (steps 1 to 5) |
| `prompts/` | Six versioned prompts (YAML front matter + template), the same text as the course's prompt library |
| `fixtures/` | The recorded run: every reply, training logs, export records and `results.json` ([fixtures/README.md](fixtures/README.md)) |
| `tests/` | Offline tests: the five steps, the prompts and the fixtures |
| `tools/make_starter.py` | Rebuilds `starter/` from `solution/` (maintainers) |
| `verify.sh`, `verify.ps1`, `expected-output.txt` | Verification and a real captured run |

## Set up

Windows 11: run everything in the Ubuntu (WSL 2) terminal, in the Linux file system (`~/pravah`). macOS and Linux:
any terminal. You need `uv`; the CPU path also needs Ollama and about 10 GB of free disk.

```bash
cd ~/pravah/labs/m12-small-model
uv sync                    # verify only: numpy, PyYAML, Pydantic, httpx, pytest
uv sync --extra train      # the CPU path: PyTorch (CPU build), transformers 5.27.1, PEFT 0.22.0; about 1 GB
./verify.sh                # replays the recorded run: PASS, and the rule reported as not met
```

## Steps

1. **Run the replay.** `./verify.sh` runs the tests on `solution/` and recomputes every number in
   `fixtures/results.json` from the recorded replies. Read the table: where does tuning win, where does it lose?
2. **Step 1, the target** (`starter/pravah_router/data.py`, `routing_target`): one line of compact JSON with the five
   routing fields in a fixed order (evidence first: centre and codes, then the intent, then what follows from it).
3. **Step 2, the loss mask** (`train.py`, `encode`): token ids of the chat-rendered prompt and of the target plus
   `<|im_end|>`, with -100 on every prompt position so the loss covers the answer only.
4. **Step 3, the parser** (`evaluate.py`, `parse_output`): the first JSON object of a reply, or the fields that can
   be salvaged from a broken one, never an exception. Both systems go through it.
5. **Step 4, macro-F1** (`per_intent_f1`): precision, recall and F1 per intent; macro-F1 is their plain mean.
6. **Step 5, the paired bootstrap** (`paired_bootstrap`): 2,000 resamples of the tickets, both systems scored on
   the same resample. Then `./verify.sh --starter` must print PASS.
   The package commands below run from the package folder: `starter/` (your code) or, in a clone, `solution/`.
7. **The GPU path** (the syllabus path). `cd starter && uv run python -m pravah_router.kit` writes
   `out/pravah-m12a-kit.zip` (in the lab folder).
   In Kaggle (Settings: Accelerator GPU T4 x2, Internet on) or Colab (Runtime: T4 GPU), open
   `notebook/pravah_qlora_t4.ipynb`, upload the kit, and run all cells. It records GPU minutes per stage in
   `gpu_minutes.json`, scores few-shot and QLoRA-tuned on the 240 test tickets, merges, converts to GGUF and writes a
   Modelfile. Download `out/` and `gguf/`, then on your laptop:
   `ollama create pravah-intent -f gguf/Modelfile` and
   `./verify.sh --run <download>/out/predictions --kind intake`.
8. **The CPU path** (no GPU account, or to compare). About 75 minutes on an 8-core server with fast BF16 (AMX);
   several times longer on a laptop CPU, which trains in FP32:

   ```bash
   cd starter                                                  # or solution/ in a clone
   uv run python -m pravah_router.train --max-minutes 25      # repeat until "training complete"
   uv run python -m pravah_router.predict --system tuned --split test
   uv run python -m pravah_router.predict --system fewshot --split test
   uv run python -m pravah_router.evaluate                     # the table and the rule for your run
   uv run python -m pravah_router.export --llama-cpp ~/llama.cpp   # merge, GGUF Q8_0, ollama create pravah-router
   uv run python -m pravah_router.ollama_check                 # the GGUF in Ollama against transformers
   cd .. && ./verify.sh --run out/predictions && ./verify.sh --live
   ```

   llama.cpp: the converter comes from the source tree at the tag you use, the quantiser from the release for your
   system (the build used b13368, which is release v1.2.0):

   ```bash
   git clone --depth 1 --branch b13368 https://github.com/ggml-org/llama.cpp ~/llama.cpp
   curl -L -o /tmp/llama-bin.tar.gz https://github.com/ggml-org/llama.cpp/releases/download/b13368/llama-b13368-bin-ubuntu-x64.tar.gz
   mkdir -p ~/llama.cpp/bin && tar -xzf /tmp/llama-bin.tar.gz -C ~/llama.cpp/bin --strip-components 1
   export LLAMA_QUANTIZE=~/llama.cpp/bin/llama-quantize
   ```

   On macOS use `llama-b13368-bin-macos-arm64.tar.gz`. Without the quantiser, `export` writes Q8_0 with the
   converter's own `--outtype q8_0`.

## How the comparison is kept fair

- **Same tickets, same parser, same scorer.** Both systems answer the same 240 test tickets; replies go through
  `parse_output`, `normalise` and the shared schema's `score_fields`.
- **Same instruction, same decoding.** The few-shot prompt (`router-fewshot.v1`) starts with the tuned model's
  one-paragraph instruction (`router.v1`), then adds the field rules, the precedence rule, the 12 intent definitions
  with their "not this" notes and 36 examples: one clean training ticket per intent and language, each from a
  different family, the same 36 for every ticket. Both decode greedily, one ticket at a time, until `<|im_end|>` or
  96 tokens, with thinking off; the system prompt's cache is computed once and copied per ticket.
- **Validation chooses, test confirms once.** Checkpoints and recipes were compared on the 150 validation tickets;
  the test split was scored once for the tuned model.
- **The shipped artefact is measured.** The GGUF in Ollama was scored on all 240 test tickets, not only the
  adapter in the notebook.

## Troubleshooting

- **The run is killed (exit code 137) or the laptop freezes while training.** Peak memory is about 11 GB with
  micro-batch 4. Close other programs, give WSL 2 at least 14 GB (`memory=14GB` under `[wsl2]` in
  `%UserProfile%\.wslconfig`, then `wsl --shutdown`), or set `micro_batch=2, accumulation=8` in `TrainConfig`;
  `--max-minutes` checkpoints mean nothing is lost.
- **Ollama answers with "Thinking Process:" instead of JSON.** The request did not send `"think": false`. Ollama
  0.40 renders the chat template stored in the GGUF (it ignores a Modelfile TEMPLATE for this model), and without
  the flag that template opens a thinking block. `ollama run pravah-router --think=false` in the terminal; the lab's
  code always sends the flag.
- **`convert_hf_to_gguf.py` fails on the merged model, or Ollama cannot load the GGUF.** Use the same llama.cpp tag
  for the converter and the quantiser, keep `--no-mtp` (the merged checkpoint has no multi-token-prediction head,
  but its config still declares one), and check that `export` merged into the 16-bit base, not the 4-bit one.

## Clean up

`rm -rf out .venv`; delete `~/.cache/pravah-m12a` (checkpoints, merged model and GGUF files, about 5 GB) and
`ollama rm pravah-router pravah-router:q4_k_m`. On Kaggle or Colab, download what you need and stop the session so
the GPU quota is not used up while idle; delete the uploaded kit dataset if you no longer need it. Nothing here is
billed.

## Facts relied on

| Fact | Source | Checked |
|---|---|---|
| `Qwen/Qwen3.5-0.8B`, revision `2fc06364715b967f1860aea9cf38778875588b17`, Apache 2.0, 752,393,024 parameters | https://huggingface.co/Qwen/Qwen3.5-0.8B | 29 Dec 2026, sandbox |
| transformers 5.27.1, PEFT 0.22.0, TRL 1.20.0, bitsandbytes 0.51.0, Unsloth 2026.12.16 (needs transformers 5.18.0 or older) | `src/content/facts/versions.yaml`, `src/content/m12/facts.yaml` | 25 and 27 Dec 2026 |
| llama.cpp v1.2.0 is build b13368 (`nightly-tag.txt` of the release); prebuilt CPU binaries for Linux x64, macOS arm64 and Windows x64 | https://github.com/ggml-org/llama.cpp/releases/tag/v1.2.0 | 29 Dec 2026 |
| `convert_hf_to_gguf.py` maps `Qwen3_5ForCausalLM` to the `qwen35` architecture and has `--no-mtp` | llama.cpp b13368 source, `conversion/qwen.py` | 29 Dec 2026, sandbox |
| Ollama 0.40.25 imports the GGUF (runner `llamacpp`, family `qwen35`), uses the GGUF's own chat template, and with `"think": false` builds the same prompt as `apply_chat_template(..., enable_thinking=False)` | run in the sandbox | 29 Dec 2026, sandbox |
| Kaggle T4 x2 sessions and quota; Colab free GPUs not guaranteed | `kaggle.gpu`, `colab.gpu` in `src/content/facts/providers.yaml` | 25 Dec 2026 |

Model card for the tuned model: base `Qwen/Qwen3.5-0.8B` (Apache 2.0, inherited); LoRA r=16, alpha 32, all linear
layers, 1,164 synthetic Pravah tickets (CC BY 4.0), no teacher-model outputs; intended for routing course tickets,
not for answering customers or deciding warranty claims; measured as above.
