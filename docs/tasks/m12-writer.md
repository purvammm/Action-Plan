# Task: module writer for M12 "Fine-tuning, serving and optimisation"

Read docs/AGENT-BRIEF.md and docs/MODULE-WRITER-BRIEF.md and follow both exactly. If src/content/m12/ already
holds files from an interrupted attempt, review them and continue. Save each lesson as soon as it is written.

You own src/content/m12/ except lab files: l1.yaml … l7.yaml, module.yaml, facts.yaml.

Lessons (A6 M12): 12.1 When to fine-tune and when not to (prompting, RAG and tools first; what tuning changes and
what it does not; distillation; {{changed:openai-finetuning}} makes open-weight tuning the portable skill);
12.2 Preparing training data (task definition, chat-format datasets and templates, quality over quantity,
synthetic data from a teacher model and its licence terms, de-duplication, splits, contamination checks, PII
scrubbing); 12.3 LoRA and QLoRA with PEFT and TRL (rank, alpha, target modules, 4-bit NF4 and paged optimisers,
memory maths for a 16 GB T4, SFTTrainer settings, learning rate and epochs, overfitting signs, Unsloth for speed,
DPO on a small preference set, GRPO in concept; embed {{widget:gpucalc}} — it exists); 12.4 Evaluating and
shipping a tuned model (task metrics vs the base model and a prompted frontier model, regression on general
ability, merging vs serving adapters, GGUF export for Ollama, model cards and licences); 12.5 Inference and
serving engines (prefill vs decode, memory-bound decoding, KV-cache maths, time to first token and inter-token
latency; vLLM: PagedAttention, continuous batching, prefix caching, LoRA adapters, OpenAI-compatible server; the
llama.cpp server; SGLang and TensorRT-LLM as awareness); 12.6 Quantisation and speed techniques (INT8 and INT4:
GPTQ, AWQ, GGUF k-quants; FP8, MXFP4, NVFP4; KV-cache quantisation; measuring quality loss; speculative decoding,
prefix caching, shorter outputs, structured-output overhead); 12.7 Cost, routing and capacity (model cascades and
routers, semantic caches, batch processing, cost per resolved conversation, self-hosting vs API break-even, load
testing with realistic prompts, p50/p95/p99, graceful degradation; embed {{widget:costcalc}} — it exists). Labs
"Small model, narrow job" and "Serve and route" (P4) are built by lab builders: call them labs 12a and 12b.

Closing session: the Phase 4 CHECKPOINT (AUTHORING §4.1 `checkpoint`): a 15-minute mixed test plus a 45-minute
practical "an incident review in which costs tripled overnight and a user reported an injection; find both causes
in recorded traces, fix them and show eval evidence"; set `lab_dir: labs/m12-checkpoint` (built later). The raw
material exists: labs/data/pravah/attacks/incident-m12/ (read its README: 170 traces, cost per conversation up
3.3 times after a prompt change put a dynamic timestamp at the start of the prompt and lengthened outputs, plus
an injection report). Write the brief to match it.

Notes:
- No GPU here. Run what runs on CPU for real and label the rest: a tiny LoRA with PEFT (and TRL's SFTTrainer if it
  works) on {{model:hf.small}} for a handful of steps on short sequences, showing trainable-parameter counts and
  memory; real memory maths checked against research/recordings/gpucalc.json (measured weights and Ollama memory);
  real TTFT, inter-token latency and throughput measurements of local models through Ollama at 1 and 4 concurrent
  requests; quantisation quality and speed comparisons where Ollama has variants of the same model (pull only
  small ones). vLLM and QLoRA on a T4 are `run: none` with a reason, written exactly as a learner would run them on
  Kaggle or Colab (facts: ver.vllm, vllm.t4, vllm.pins, vllm.rootpath_fix, ver.peft, ver.trl, ver.unsloth,
  unsloth.pins, ver.transformers, kaggle.gpu, colab.gpu; {{changed:kaggle-gpus}}).
- Real data: labs/data/pravah/tickets/ (12-intent tickets; DATASETS.md records the few-shot baselines: macro-F1
  0.618 for {{model:local.tiny}} on 240 test tickets and 0.866 for {{model:local.small}} on 60).
- Prepare for must-include questions 31 (when to fine-tune; LoRA and QLoRA and where the memory savings come
  from), 32 (continuous batching and PagedAttention), 33 (quantisation: INT4, FP8, GGUF) and 34 (routing between a
  small and a large model). Story beat: a cost spike during a festive advertising weekend.
- Cheat sheets: LoRA and QLoRA settings; vLLM flags and quantisation formats.

Validate with --strict (missing-lab-page errors are expected) and run all examples. Final report ≤ 250 words.

Measurement note: other agents share the 8-core CPU. Record `os.getloadavg()` next to every latency or
throughput number you report, prefer the median of several runs, run timing examples on a private Ollama server
(`WITH_OLLAMA_PRIVATE=1 with-ollama ...`, AUTHORING §1), and say in the `after:` text that the numbers come from a
shared CPU. Keep each tool call under 28 minutes; the LoRA example must finish in a few minutes on CPU.
