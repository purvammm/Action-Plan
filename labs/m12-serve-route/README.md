# Lab 12b · Serve and route

The festive advertising weekend is coming and Pravah's triage bill grows with every ticket. Lab 12a tuned a 0.8B
model to route tickets. This lab serves it like a production model server, finds out how many users one server
carries before latency breaks, and prices routing policies that send intents to the small model and open questions
to a hosted model: what each costs per 1,000 conversations, how fast it answers, and how good it is on the 240 test
tickets and on lab 10's golden set.

**Syllabus "done when":** a report shows latency percentiles, cost per 1,000 conversations for three routing
policies and the golden-set quality of each. `./verify.sh` recomputes that report from the recordings in
`fixtures/` (`out/report.md`); `uv run python -m pravah_serve.report` prints it.

## Result in the build sandbox (29 and 30 December 2026)

**What ran here:** lab 12a's model rebuilt with lab 12a's own commands; llama.cpp's `llama-server` (build b13368) on a
CPU with the tuned GGUF, load-tested at 1, 4 and 16 users; the tuned router, and local stand-ins for the hosted
tiers, on the 150 validation and 240 test tickets; the golden smoke set (lab 10, 40 items) for both answer tiers; lab
13's replay soak with the recommended policy. **What did not run here:** vLLM on a T4 (`gpu/`, no GPU) and the hosted
models (no API keys). The hosted tiers were stood in for by the course's local models, priced at the hosted rates and
labelled "stand-in" everywhere: the course's `local.small` (`qwen3.5:4b`) for the balanced tier (`openai.balanced`
in the course matrix) and `local.tiny` (`qwen3.5:0.8b`), a deliberately weaker model, for the low tier
(`openai.low`). The gap between the two tiers below is a
property of those stand-ins; only `--live` measures the hosted models.

### Serving: one llama-server, 1, 4 and 16 users

Intel Xeon Platinum 8259CL (4 cores, 8 logical CPUs), 4 threads, one slot per user, continuous batching, the tuned
router as GGUF Q8_0; closed-loop users, each sending the next routing request (the `router.v1` prompt and a ticket
never sent before) as soon as its reply finishes; streamed. Other jobs shared the CPU, so the load average of every
run is recorded (last column).

| Users | Requests | TTFT p50 / p95 / p99 (ms) | ITL p50 / p95 (ms) | TPOT p50 (ms) | Output tokens/s | Requests/s | Latency p50 / p95 / p99 (s) | Load average (mean, max) |
|---|---|---|---|---|---|---|---|---|
| 1 | 120 (0 errors) | 489 / 764 / 844 | 35 / 37 | 35 | 19.4 | 0.68 | 1.48 / 1.78 / 1.85 | 4.0, 4.3 |
| 4 | 240 (0 errors) | 822 / 1,407 / 1,914 | 72 / 486 | 120 | 27.2 | 0.95 | 4.19 / 4.99 / 5.36 | 4.4, 4.7 |
| 16 | 480 (0 errors) | 1,497 / 3,526 / 9,963 | 323 / 1,171 | 493 | 29.9 | 1.03 | 15.28 / 18.76 / 21.95 | 4.2, 5.0 |

A request is about 96 prompt tokens and 29 output tokens, and 36% of the prompt tokens came from the slot's cache
(the shared system message). Throughput stops growing after 4 users: the server turns out about 30 tokens a second
whatever the queue, so a 16th user waits 15 seconds for a reply that takes 1.5 s alone. On this CPU the capacity at
a 5-second p95 is about 4 users, roughly 1 request a second. A spot check with `./verify.sh --live` on 30 December,
on a newer 4-core Xeon (8488C) at a load average of 3, ran the same server about twice as fast (30.5 output tokens/s
at 1 user, 66.8 at 16, p95 8.8 s at 16 users over 64 requests; `fixtures/live-check/`): hardware moves these numbers
more than any flag.

### Routing: four policies

Triage on the 240 test tickets (lab 12a's scorer); answers on lab 10's 40-item golden smoke set (task success by
lab 10's checks, faithfulness by its pinned judge); cost per 1,000 conversations from the measured token profiles,
the cached share and the dated prices (`../m02-llmkit/prices.json`, checked 25 December 2026) under OpenAI's
prompt-cache rules for GPT-5.6 and later (reads from 1,024 tokens; the rest of a long prompt written at 1.25 times
the input price), with a T4 at an illustrative USD 0.53 an hour carrying 40,000 conversations a day. Stand-in latencies are as recorded on the build
CPU (the low tier's at a load average of 10).

| Policy | Triage macro-F1 | Intent accuracy | Routing fields | Golden task success | Golden faithfulness | Triage latency p50 / p95 / p99 (s) | USD per 1,000 | INR per 1,000 |
|---|---|---|---|---|---|---|---|---|
| `all-balanced`: everything to the balanced tier | 0.818 | 0.817 | 0.877 | 30/40 | 0.892 | 12.36 / 15.60 / 16.17 | 8.11 | 753 |
| `all-low`: everything to the low tier | 0.641 | 0.642 | 0.729 | 17/40 | 0.852 | 5.89 / 34.90 / 46.47 | 0.43 | 40 |
| `cascade`: tuned router first, unsure tickets and answers to the balanced tier | 0.768 | 0.775 | 0.843 | 30/40 | 0.892 | 1.61 / 16.04 / 17.44 | 7.77 | 721 |
| `small-low`: tuned router alone, answers by the low tier | 0.628 | 0.637 | 0.772 | 17/40 | 0.852 | 1.46 / 1.78 / 1.98 | 0.68 | 63 |

Answer latency on the golden set (p50 / p95): 58.8 / 110.0 s for the balanced stand-in, 68.3 / 348.2 s for the low
one, both on the shared CPU.

- **The cascade's threshold did not transfer.** Chosen on validation (0.78: the tuned router keeps 56% of tickets at
  0.929 intent accuracy, the balanced stand-in's own 0.927), it kept 62.5% of the test tickets at only 0.787. The
  test split's 24 template families never appear in training, and the router is confidently wrong on some of them.
  Against `all-balanced` the cascade loses 0.042 intent accuracy (95% paired interval -0.083 to 0.000).
- **Triage is not where the money is.** Answers and bookings are USD 7.05 of `all-balanced`'s 8.11 per 1,000
  conversations; the balanced tier's triage is 1.06, because 98.7% of the few-shot prompt is a stable prefix sent
  as the first developer message. Sent as top-level `instructions`, which GPT-6.2 Sol bills uncached on every call,
  the same triage would cost 10.11. The cascade can save at most the triage line minus the GPU (USD 0.74) and saves
  USD 0.34 at its coverage, while misrouting 42 more tickets per 1,000: it pays only if fixing a misrouted ticket
  costs an adviser less than about USD 0.008. The answer tier decides the bill, and the low tier's stand-in
  completed 13 fewer golden items of 40 (-0.325, interval -0.475 to -0.200).

### Lab 13's routing decision and the recommended policy

Lab 13's service decides a path (`answer` or `agent`) from a classifier's intent and probability. On that decision,
lab 12a's tuned router at its best validation path threshold (0.5) put 92.0% of validation and 80.8% of test tickets
on the right path; lab 13's TF-IDF classifier at its threshold of 0.35 put 70.0% and 81.2%. The split that chose the
tuned router did not predict the split that tested it, and the tuned router costs a model call per turn.
`routing/router-policy.yaml` is the recommendation, in lab 13's schema: keep the TF-IDF classifier and lab 13's tier
rule until the hosted tiers are measured. Moving answers to the large tier, which the stand-ins favour, raised lab
13's replay soak from USD 3.35 to 5.80 per 1,000 conversations and fired its burn-rate alert (`fixtures/lab13/`).

### The rebuilt model

The sandbox had been reset, so lab 12a's model was rebuilt with its own commands (`tools/rebuild_m12a.py train`,
four resumable sessions, then `export`): 96 of 219 steps before early stopping, the adapter from step 48 (validation
loss 0.1185; lab 12a's was 0.1175), 75.5 minutes and 327 core-minutes in FP32 on this CPU, which lacks the BF16
instructions lab 12a's machine had. **Training is not bit-reproducible across machines**: the GGUF differs from lab
12a's, and against lab 12a's recorded Ollama replies on the 240 test tickets the rebuilt one gave the same prompt
tokens on 240, the same reply on 192 and the same intent on 210 (macro-F1 0.628 against lab 12a's 0.628). This lab
uses the rebuilt model throughout; llama-server and Ollama gave the same reply on 240 of 240 with it.

CPU time: 75.5 minutes to rebuild the model, then 202 minutes of recorded model time (triage 129, load tests 15,
golden set 52, the Ollama check 6) on 2 to 4 threads, with the load average beside every recording.

## Layout

| Path | What it is |
|---|---|
| `solution/pravah_serve/` | The reference package: `server` (llama-server), `bench` (load test), `metrics`, `triage` (tuned router with logprobs), `hosted` (hosted tiers or stand-ins), `cascade`, `golden` (lab 10's harness), `cost`, `policies`, `paths` (lab 13's decision), `report`, `replay` (verify), `kit` (the GPU upload) |
| `starter/pravah_serve/` | The same package with six functions to write (steps 1 to 5) |
| `routing/policies.toml` | The tiers, their stand-ins, the conversation mix, the token profiles, the illustrative GPU price and the four policies |
| `routing/router-policy.yaml` | The recommended policy in lab 13's schema |
| `prompts/router-hosted.v1.md` | The hosted tiers' prompt (the course's prompt library has the same text) |
| `fixtures/` | Every recorded reply and run: `bench/`, `triage/`, `golden/`, `rebuild/`, `lab13/`, `live-check/` and `results.json` |
| `gpu/` | The vLLM notebook for a Kaggle T4 and its README. Not run in the build sandbox (no GPU) |
| `tools/` | `rebuild_m12a.py` (lab 12a's commands, resumable), `lab13_soak.py`, `pack_for_vllm.py`, `make_starter.py` |
| `tests/`, `verify.sh`, `verify.ps1`, `expected-output.txt` | Offline tests, verification and a real captured run |

## Set up

Windows 11: everything in the Ubuntu (WSL 2) terminal, in the Linux file system (`~/pravah`). macOS and Linux: any
terminal. Keep the course's `labs/` folder together: this lab imports labs 2, 5, 6, 10 and 12a and the shared data.

```bash
cd ~/pravah/labs/m12-serve-route
uv sync                    # numpy, PyYAML, Pydantic, httpx, scikit-learn, pytest and llmkit (lab 2)
./verify.sh                # the recorded run replayed: PASS
```

For the live steps you also need lab 12a's GGUF (`~/.cache/pravah-m12a/gguf/pravah-router-Q8_0.gguf`, from lab
12a's `export`), Ollama with the course's local models, and llama.cpp's `llama-server` from the release lab 12a
used:

```bash
curl -L -o /tmp/llama-bin.tar.gz https://github.com/ggml-org/llama.cpp/releases/download/b13368/llama-b13368-bin-ubuntu-x64.tar.gz
mkdir -p ~/llama.cpp/bin && tar -xzf /tmp/llama-bin.tar.gz -C ~/llama.cpp/bin --strip-components 1
export LLAMA_SERVER=~/llama.cpp/bin/llama-server
ollama pull qwen3.5:0.8b && ollama pull qwen3.5:4b
```

On macOS use `llama-b13368-bin-macos-arm64.tar.gz` (Metal) or `brew install llama.cpp`.

## Steps

The package commands run from the package folder: `starter/` (your code) or `solution/`.

1. **Replay the measurement.** `./verify.sh` runs the tests on `solution/` and recomputes every number in
   `fixtures/results.json` from the recordings. Open `out/report.md` and find the three numbers that decide the
   policy: the cascade's coverage on test, the answer tier's share of the cost, and the golden gap between tiers.
2. **Step 1, percentiles** (`metrics.py`, `percentiles`): p50, p95 and p99 with linear interpolation, NaN for an
   empty list.
3. **Step 2, one request's timings** (`request_metrics`): TTFT, the inter-token gaps and TPOT from the client's
   timestamps of a streamed reply.
4. **Step 3, the router's confidence** (`cascade.py`, `intent_confidence`): the probability of the intent's own
   tokens, from the recorded log-probabilities, never a number the model writes.
5. **Step 4, the threshold** (`choose_threshold`): the lowest confidence whose kept tickets reach the target
   accuracy on validation.
6. **Step 5, cost** (`cost.py`, `call_usd` and `cacheable`): a call's price from tokens, the cached share and a
   price row, and the part of a stable prefix a provider's cache can serve. Then `./verify.sh --starter` prints PASS.
7. **Serve and load-test.** `uv run python -m pravah_serve.server --slots 4` serves the router (`--print` shows the
   command and why each flag is there); `uv run python -m pravah_serve.bench --out ../out/bench` runs 1, 4 and 16
   users (about 15 minutes on a 4-core CPU; `--levels 4 --requests 60` for a quick look). Compare your table with
   the recorded one; note your CPU and its load.
8. **Record the triage.** `uv run python -m pravah_serve.triage --split validation --out ../out/triage/validation-tuned.jsonl`
   (and `--split test`) records the router's replies with token log-probabilities. The stand-ins:
   `uv run python -m pravah_serve.hosted --tier low --split test --out ../out/triage/test-low.jsonl` (each recorder
   resumes where it stopped; the balanced stand-in needs about 45 minutes on a CPU for 240 tickets).
9. **The golden set.** `uv run python -m pravah_serve.golden show` prints both answer tiers from the recordings;
   `golden record --tier balanced` re-records with Ollama (about 40 minutes on a CPU).
10. **The report.** `uv run python -m pravah_serve.report` writes `out/report.md`.
11. **The GPU path.** `uv run python -m pravah_serve.kit`, then follow `gpu/README.md`: vLLM 0.35.0 on a free
    Kaggle T4 with `vllm serve` and `vllm bench serve` at the same three levels. Not run in the build sandbox.
12. **Hand the policy to lab 13** (below), then think about the reflection question on the lab page.

## How the comparison is kept fair

- **Same tickets, same parser, same scorer.** Every policy is scored on the same 240 test tickets with lab 12a's
  parser and scorer; the golden set is lab 10's, with its checks and pinned judge unchanged.
- **Same request for every hosted tier.** `router-hosted.v1` (lab 12a's few-shot prompt plus a schema paragraph),
  the strict JSON Schema `routing-record.v1`, temperature 0 and at most 96 output tokens; only the model changes.
- **Validation chooses, test confirms once.** The cascade's threshold and the path threshold are chosen on the 150
  validation tickets and applied to test once; differences against the reference policy carry paired intervals.
- **Realistic load.** Real routing prompts, no repeated ticket within a level (a repeat would hit the prompt cache
  and look faster than traffic), a fresh server per level, streamed replies, hundreds of requests at 16 users.
- **The machine travels with the numbers.** CPU model, threads, slots and the load average sampled every 5 seconds
  are in every `.meta.json`.

## Use the recommended policy in lab 13

`routing/router-policy.yaml` is written in lab 13's schema and passes lab 13's start-up checks (`tests/` repeats
them). Point lab 13 at it without copying:

```bash
cd ../m13-ship-it/solution            # lab 13 resolves the path below from its own folder, labs/m13-ship-it
export PRAVAH_ROUTER_POLICY=../m12-serve-route/routing/router-policy.yaml
uv run uvicorn pravah_ship.service:app --port 8080
uv run python -m pravah_ship.soak --minutes 1 --replay-speed 20 --deadline 600 --max-streams 600
```

The soak against the replay back end ran with 0 errors in 120 requests (`fixtures/lab13/soak.json`;
`python tools/lab13_soak.py` repeats it with two variants). Two changes are measured but not recommended yet:

- `tiers: {answer: large, agent: small}` puts every answer on the large tier: USD 5.80 instead of 3.35 per 1,000
  conversations in the soak, and lab 13's burn-rate alert (sized for its default policy) fires. Run the hosted tiers
  with `--live` first; if the low tier trails on the golden set, change the tier and the alert together.
- `classifier.kind: model` with `path_threshold: 0.5` uses the tuned router (and `threshold: 0.78`, this lab's
  cascade threshold). Lab 13's recorded fixtures hold no router calls, so record before a replay soak
  (`PRAVAH_BACKEND=ollama` with lab 13's `--record`).

## Run the hosted tiers (--live)

With a key in your shell (never in a file you commit) and only synthetic Pravah data:

```bash
export OPENAI_API_KEY=...                  # or M12B_ROUTE_BALANCED=gemini:<model your free key can call>
uv run python -m pravah_serve.hosted --tier balanced --split validation --live
uv run python -m pravah_serve.hosted --tier balanced --split test --live
uv run python -m pravah_serve.hosted --tier low --split test --live
uv run python -m pravah_serve.golden record --tier balanced --live
uv run python -m pravah_serve.golden record --tier low --live
uv run python -m pravah_serve.policies --live
```

Expected use at the 25 December 2026 prices: about 3.05 million input tokens (630 triage calls, 98.7% of each a
cacheable prefix) and 25,000 output tokens for the triage, plus about 230,000 input and 17,000 output tokens for the
golden answers: about USD 0.81 on the OpenAI tiers in `routing/policies.toml`, plus any reasoning tokens (the request
asks for the lowest effort each model accepts). llmkit stops at `M12B_DAILY_TOKENS` (4 million by default) and logs
every call's cost in `out/costs.jsonl`. The judge stays local. `./verify.sh --live` is different: it re-runs llama-server and Ollama on
your machine (no key, about 3 minutes).

## Troubleshooting

- **`llama-server` is slow or stalls at 16 users.** It shares the CPU with everything else: use about one thread per
  physical core (`M12B_THREADS`), close other model servers (Ollama keeps a model loaded for 5 minutes), and read
  the load average in the `.meta.json` before comparing numbers.
- **A stand-in recording takes minutes per ticket.** The few-shot prompt is 4,843 tokens. The recorder runs the
  stand-in's GGUF in llama-server, which reuses the 4,782-token prefix from ticket to ticket (`cache_n`) and saves it
  between sessions; `--backend ollama` goes through Ollama, which in the build sandbox re-read the whole prompt for
  every ticket. Keep the default, or record fewer tickets with `--limit`.
- **`./verify.sh` fails with "has changed since the recording".** A prompt, the schema or the GGUF differs from what
  the fixtures were recorded with. Undo the change, or record again and run the report with `--write` to store new
  numbers.
- **`--live` replies differ from the recording on a few tickets.** Greedy decoding of the same file is repeatable
  on one machine, but another CPU or GPU rounds differently (the spot check matched 38 of 40 replies and 39 of 40
  intents on a different CPU). Many differences mean another model file: check `M12B_GGUF`.

## Clean up

`rm -rf out .venv`; `~/.cache/pravah-m12b` holds server logs, saved prompt caches (about 500 MB) and the packed vLLM
copy (1.75 GB). Stop any `llama-server` you started. On Kaggle, download the results and stop the session, and delete
the uploaded datasets when you no longer need them. A `--live` run is billed per token: check `out/costs.jsonl`.

## Facts relied on

| Fact | Source | Checked |
|---|---|---|
| llama.cpp b13368 (release v1.2.0): `-np` slots with continuous batching, `--api-key`, `--metrics`, `--slot-save-path`, `/slots` save and restore, `logprobs` with `top_logprobs`, `chat_template_kwargs` | run in the sandbox (`fixtures/bench/*.meta.json`) | 29 Dec 2026, sandbox |
| vLLM 0.35.0 (`ver.vllm`) has the `--root-path` authentication fix (`vllm.rootpath_fix`), needs compute capability 7.5 (the T4 is 7.5, `vllm.t4`) and pins its own torch and transformers (`vllm.pins`); 0.36.0 followed on 25 December (`m12.vllm.latest`) | `src/content/facts/versions.yaml`, `src/content/m12/facts.yaml` | 25 and 27 Dec 2026 |
| `vllm bench serve`: `--backend vllm --endpoint /v1/completions`, `--dataset-name custom` with one `prompt` per JSONL line and `--skip-chat-template`, `--custom-output-len`, `--max-concurrency`, `--request-rate inf`, `--num-warmups`, `--percentile-metrics ttft,tpot,itl,e2el`, `--metric-percentiles 50,95,99`, `--save-result`; the key comes from `OPENAI_API_KEY`; results as `p95_ttft_ms` and so on | https://docs.vllm.ai/en/stable/cli/bench/serve.html, https://docs.vllm.ai/en/stable/benchmarking/cli.html, vLLM v0.35.0 source (`vllm/benchmarks/serve.py`, `lib/endpoint_request_func.py`) | 30 Dec 2026 |
| vLLM 0.35.0 registers `Qwen3_5ForCausalLM` and `Qwen3_5ForConditionalGeneration`; the documentation lists the second, with LoRA support; `--language-model-only` switches off multimodal inputs | https://docs.vllm.ai/en/stable/models/supported_models.html, v0.35.0 `model_executor/models/registry.py` and `config/multimodal.py` | 30 Dec 2026 |
| T4: FP16 tensor cores, no BF16 (`m12.t4.specs`); Kaggle T4 x2 sessions and quota (`kaggle.gpu`) | course facts | 25 and 27 Dec 2026 |
| OpenAI's prompt cache on GPT-5.6 and later: prefixes from 1,024 visible tokens, cached tokens reported at the exact eligible boundary (128-token rounding only on earlier models), implicit mode writing each prompt up to its latest message at 1.25 times input (30-minute lifetime), reads at 0.1 times input (0.05 on GPT-6.2 Sol), and top-level `instructions` appended after the input and billed uncached on GPT-6.2 and later; a leading developer message is a cache lookup boundary | https://developers.openai.com/api/docs/guides/prompt-caching (course fact `openai.cache`, checked 25 Dec) | 30 Dec 2026 |
| Prices per 1M tokens for the two OpenAI tiers, and the rupee rate (`fx.usd_inr`, 92.8311) | `../m02-llmkit/prices.json` and the course matrix | 25 Dec 2026 |
