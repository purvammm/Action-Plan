# Task: lab builder for lab 12a "Small model, narrow job" (P4)

Read docs/AGENT-BRIEF.md and docs/LAB-BUILDER-BRIEF.md and follow both. Read the M12 lessons (src/content/m12/l1-l4:
when to tune, data preparation, LoRA and QLoRA settings and memory, evaluation and GGUF export; module facts in
src/content/m12/facts.yaml), labs/data/pravah/DATASETS.md (tickets: train 1,200, validation 150, test 240 with whole
template families held out; few-shot baselines macro-F1 0.618 for {{model:local.tiny}} on all 240 test tickets and
0.866 for {{model:local.small}} on 60) and labs/data/pravah/schemas/ (intents.json, ServiceRequest).

You own labs/m12-small-model/, src/content/m12/lab1.yaml, src/content/prompts/m12.yaml.

Syllabus (A6 M12 lab 1): QLoRA-tune a small open model on Kaggle or Colab to classify Pravah tickets into 12 intents
and fill the service-request JSON; done when it beats the same base model prompted few-shot by at least 10 macro-F1
points, runs in Ollama as GGUF, and the notebook records GPU minutes used.

Two paths, both complete:
- GPU path (the syllabus path, cannot run here): a Kaggle/Colab notebook with QLoRA on a free T4 (PEFT, TRL,
  bitsandbytes 4-bit NF4, fp16 not bf16 on a T4, Unsloth optional), timing cells that record GPU minutes, evaluation,
  merge, GGUF export and a Modelfile. Write it exactly as a learner would run it, versions pinned from the facts
  (ver.peft, ver.trl, ver.transformers, ver.unsloth, unsloth.pins, kaggle.gpu, colab.gpu); label it "not run in the
  build sandbox (no GPU)".
- CPU path (runs here, for real): LoRA (no 4-bit) on {{model:hf.small}} with transformers and PEFT on CPU, short
  sequences, a compact JSON target (intent plus the fields that matter for routing), trained in resumable chunks
  (checkpoint every few minutes; each tool call under 28 minutes; at most about 4 hours of CPU in all, so pick
  epochs, sequence length and target size to fit and record CPU minutes). Evaluate on the held-out test split against
  the same base model prompted few-shot (same prompt, same examples, same decoding), report macro-F1 per intent with
  a paired bootstrap interval and JSON field accuracy, then export to GGUF (llama.cpp's convert script and, if needed,
  a prebuilt llama.cpp release for quantisation, installed by an idempotent tools/dev/setup.d/NN-llamacpp.sh under
  /root/.cache) and run it in Ollama (`ollama create` from the GGUF; the M12 writer found Ollama does not quantise a
  GGUF on import) to confirm the Ollama copy gives the same predictions on a sample.
- Keep large artefacts (weights, adapters above a few MB, GGUF files) under /root/.cache, never in the repo; commit
  small adapters only if under about 5 MB, otherwise the scripts that recreate them plus recorded predictions as
  fixtures so verify can replay the evaluation offline.
- verify: offline replay of the recorded predictions and metrics (PASS when the tuned model beats the few-shot
  baseline by at least 10 macro-F1 points on the same tickets); `--live` re-runs inference in Ollama.

Validate with `tools/validate.py --module m12 --strict` (an error about the second lab page, lab 12b, is expected).
Final report ≤ 250 words with measured numbers (macro-F1 base vs tuned with interval, field accuracy, CPU minutes,
GGUF size, Ollama check).
