# Task: lab builder for lab 12b "Serve and route" (P4)

Read docs/AGENT-BRIEF.md and docs/LAB-BUILDER-BRIEF.md and follow both. If labs/m12-serve-route/ or
src/content/m12/lab2.yaml exist from an interrupted attempt, review them and continue.

Read first: the M12 lessons l5 (serving engines, prefill and decode, TTFT and ITL, vLLM flags), l6 (quantisation),
l7 (cost, routing and capacity: its router-cost script marks the hosted accuracies `ASSUMED until Lab 12b measures
them`, and its load test), src/content/m12/facts.yaml; lab 12a (labs/m12-small-model: README "Result in the build
sandbox", the CPU recipe, `export`, `ollama_check`, fixtures/results.json); lab 10's golden set and smoke set
(labs/m10-eval-gate); the measured token profiles (lab 5 grounded answer 2,627 in and 190 out; lab 7 booking about
12,300 in and 257 out; the few-shot triage prompt) and the dated matrix (src/content/matrix.yaml).

You own labs/m12-serve-route/, src/content/m12/lab2.yaml, src/content/prompts/m12b.yaml (new file; prompt ids must not
collide with src/content/prompts/m12.yaml) and, if you need one, tools/dev/setup.d/40-<name>.sh.

Syllabus (A6 M12 lab 2): serve the tuned model with vLLM on a free T4 (or llama.cpp on the laptop), benchmark time to
first token and throughput at 1, 4 and 16 concurrent users, then route intents to the small model and open questions
to a hosted model; done when a report shows latency percentiles, cost per 1,000 conversations for three routing
policies and the golden-set quality of each.

Notes:
- The sandbox was reset: lab 12a's adapter, merged model and GGUF under /root/.cache/pravah-m12a are gone. Recreate
  them with lab 12a's own commands (`train --max-minutes 25` until "training complete", then `export`), and check the
  recreated GGUF against lab 12a's recorded Ollama predictions on the test tickets (report agreement; if training is
  not bit-reproducible, say so and use the recreated model consistently). Keep artefacts under /root/.cache.
- Laptop path (runs here, for real): llama.cpp `llama-server` (b13368 in /root/.cache/llama.cpp, from
  tools/dev/setup.d/30-llamacpp.sh) on CPU, several slots and continuous batching, serving the tuned GGUF. Benchmark
  TTFT, inter-token latency, output tokens per second and request latency p50, p95 and p99 at 1, 4 and 16 concurrent
  users with realistic prompts (the routing prompt on test tickets); hundreds of requests at 16. Record the CPU model,
  thread settings and the load average with every run, because other agents share the 8 cores; say so in the report.
- GPU path (the syllabus path, cannot run here): vLLM on a Kaggle T4 (versions and flags from the facts: `ver.vllm`,
  the `--root-path` fix, T4 limits, fp16 not bf16), `vllm serve` with the M12 flags and `vllm bench serve` at the same
  three concurrency levels, written completely as a notebook or script the learner runs, labelled "not run in the build
  sandbox (no GPU)".
- Routing: at least three policies, for example all to {{model:openai.balanced}}, all to {{model:openai.low}}, and a
  cascade (the tuned small model for triage when its confidence clears a threshold chosen on validation, open questions
  to a hosted model). Measure quality for each policy on the 240 test tickets (triage) and on the golden set (answers;
  the 40-item smoke set is acceptable if the full set does not fit the budget, with N stated). No hosted keys here: use
  a local stand-in for each hosted tier ({{model:local.small}} through Ollama), priced at the hosted tier's rates from
  the matrix and labelled "stand-in" everywhere; `--live` runs the real hosted tiers on a free key for the learner.
  Cost per 1,000 conversations from the measured token profiles, cached share and the dated prices; an illustrative T4
  hourly price as lesson 12.7 does. Report latency percentiles per policy as well.
- Record every model reply as fixtures (model, parameters, date); verify replays offline and recomputes every number
  in the report; `--live` re-runs against llama-server and Ollama. Budget: about 1 hour of CPU to recreate the model,
  at most about 3 hours of model time for benchmarks and evaluations; each tool call under 28 minutes; resumable.
- The lab page uses tokens for models and prices (AUTHORING §5) and states plainly what ran here and what did not.
- After measuring, give in your final report the exact replacement text for lesson 12.7's `ACCURACY = ... # ASSUMED`
  line and the sentences that say "Lab 12b measures ...", instead of editing the lesson.

Validate with `tools/validate.py --module m12 --strict` (must pass now that both lab pages exist). Final report ≤ 250
words with measured numbers (TTFT, throughput and p95 at 1, 4, 16; cost per 1,000 conversations and quality per
policy; CPU minutes; load average).
