# The GPU path: vLLM on a free T4

**Not run in the build sandbox (no GPU).** `pravah_vllm_t4.ipynb` is complete and written for Kaggle; the laptop
path (llama.cpp on a CPU) is the one whose numbers are recorded in `../fixtures/`. The notebook's non-GPU parts
(reading the kit, rendering the prompts with the model's chat template, the result tables) were run against local
files in the build sandbox, and the fallback packing step below was checked on the CPU.

## What you upload

Two private Kaggle datasets (*Datasets -> New dataset*, visibility private):

| Dataset name | Contents | Made by |
|---|---|---|
| `pravah-router-merged` | the folder `~/.cache/pravah-m12a/merged` (about 1.5 GB: `model.safetensors`, config, tokenizer, chat template) | lab 12a's `export` (README, step 6 of this lab) |
| `pravah-m12b-kit` | `out/pravah-m12b-kit.zip` (about 35 KB): the 482 routing requests, the CPU numbers and 40 recorded replies | `uv run python -m pravah_serve.kit` (from `solution/` or `starter/`) |

Everything in both is synthetic course data or a model tuned on it.

## Run it

1. New notebook, *File -> Import notebook*, choose `pravah_vllm_t4.ipynb`.
2. *Add input*: both datasets. *Settings*: Accelerator *GPU T4 x2*, Internet *on*.
3. *Run all*. The first cell refuses to continue without a T4. Expect about 5 minutes for the install and
   prompts, then about 3 to 6 minutes per concurrency level (a fresh server each time, then 120, 240 and 480
   requests).
4. Download `/kaggle/working/pravah-m12b-t4.zip` (results per level, the side-by-side table in `t4-summary.json`,
   the routing check, server logs and `gpu_minutes.json`), then *Run -> Stop session*.

The server binds to 127.0.0.1 and requires a key the notebook generates; nothing is reachable from outside the
notebook's machine. Do not add a tunnel.

## The flags, and why they differ from the CPU run

| Setting | T4 (vLLM) | Laptop (llama-server) |
|---|---|---|
| Weights | the merged BF16 checkpoint, served as FP16 (`--dtype half`: the T4 has no BF16) | GGUF Q8_0 |
| Concurrency | `--max-num-seqs N`, a fresh server per level | `-np N` slots, a fresh server per level |
| Context | `--max-model-len 1024` for the whole server | `-c N*1024`, 1,024 tokens per slot |
| Prefix reuse | `--enable-prefix-caching` (KV blocks of the shared system message) | the slot's cached prompt (`cache_n`) |
| Load generator | `vllm bench serve --max-concurrency N --request-rate inf` | `python -m pravah_serve.bench` (same closed loop) |
| Authentication | `--api-key` (and the 0.35.0 `--root-path` fix) | `--api-key` |

Both load generators define TTFT, ITL and TPOT the same way (the client's clock, streamed tokens), so the rows are
comparable; vLLM's output tokens per second and request latency come from its own result file.

## If vLLM will not load the model

vLLM 0.35.0's model registry includes the text-only class lab 12a's export writes (`Qwen3_5ForCausalLM`), but its
documentation lists only the published multimodal layout (`Qwen3_5ForConditionalGeneration`). If the server refuses
the merged folder, pack the tuned weights into the published layout on your laptop:

```bash
python ../tools/pack_for_vllm.py --check 6      # needs lab 12a's CPU packages; writes ~/.cache/pravah-m12b/vllm-model
```

It copies the base checkpoint at the revision lab 12a trained on and replaces its 320 language-model tensors with the
tuned ones (the same names), then decodes six test tickets with both copies: in the build sandbox the packed copy gave
the merged model's reply on 6 of 6 (`../fixtures/rebuild/pack-for-vllm.json`). Upload that folder instead and add
`--language-model-only` to the `vllm serve` command in the notebook (it switches off image and video inputs).
