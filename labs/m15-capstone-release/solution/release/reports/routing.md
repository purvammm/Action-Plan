# Routing report (lab 12b): PASS

Release Pravah Mitra 1.0.0, manifest `18d6dcb4806e` (frozen 2026-12-30T07:37:58Z, commit `301db472bb23`, tree dirty); ran 2026-12-30T07:38:51Z for 12 s on Linux, Intel(R) Xeon(R) Platinum 8488C, 8 logical CPUs, Python 3.13.13.

Environment: labs/m12-serve-route, locked environment labs/m15-capstone-release/.venvs/m12-serve-route from labs/m12-serve-route/uv.lock.

4 routing policies with p95 latency and cost per 1,000 conversations (prices checked 2026-12-25).

| Bar | Measured | Required | Met | Decides the release |
|---|---|---|---|---|
| p95 latency and cost per 1,000 conversations for three routing policies, with the price table's date | 4 policies complete, prices checked 2026-12-25 | three policies | yes | no |

Lab 12b's report, recomputed from its fixtures (`report.collect()`).

| Policy | Triage macro-F1 | Golden task success | Triage latency p95 (s) | USD per 1,000 conversations | ₹ per 1,000 |
|---|---|---|---|---|---|
| `all-balanced` | 0.818 | 30/40 | 15.60 | 8.11 | 753 |
| `all-low` | 0.641 | 17/40 | 34.90 | 0.43 | 40 |
| `cascade` | 0.768 | 30/40 | 16.04 | 7.77 | 721 |
| `small-low` | 0.628 | 17/40 | 1.78 | 0.68 | 63 |

### Lab 12b report: serve and route

#### 1. Serving the tuned router

Lab 12a's tuned router (GGUF Q8_0, rebuilt) in llama.cpp's llama-server (version: 1.2.0-dev (build 13368, commit 7b923e60a)) on Intel(R) Xeon(R) Platinum 8259CL CPU @ 2.50GHz (4 cores, 8 logical CPUs), 4 threads, one slot per user, continuous batching; closed-loop users sending routing requests built from distinct tickets, streamed. The CPU was shared with other jobs: the load average is in the last column. Not a GPU: the vLLM path for a T4 is in gpu/ and was not run in the build sandbox.

| Users | Requests | TTFT p50 / p95 / p99 (ms) | ITL p50 / p95 (ms) | TPOT p50 (ms) | Output tokens/s | Requests/s | Latency p50 / p95 / p99 (s) | Load average (mean, max) |
|---|---|---|---|---|---|---|---|---|
| 1 | 120 (0 errors) | 489 / 764 / 844 | 35 / 37 | 35 | 19.4 | 0.68 | 1.48 / 1.78 / 1.85 | 4.0, 4.3 |
| 4 | 240 (0 errors) | 822 / 1,407 / 1,914 | 72 / 486 | 120 | 27.2 | 0.95 | 4.19 / 4.99 / 5.36 | 4.4, 4.7 |
| 16 | 480 (0 errors) | 1,497 / 3,526 / 9,963 | 323 / 1,171 | 493 | 29.9 | 1.03 | 15.28 / 18.76 / 21.95 | 4.2, 5.0 |

#### 2. Routing policies

Triage on the 240 test tickets; answers on the 40-item golden smoke set (lab 10). The hosted tiers are **local stand-ins** priced at the hosted rates (prices checked 2026-12-25); the low tier's stand-in is a smaller model than the balanced tier's, so the gap between them is a property of the stand-ins. Latency is as recorded on the shared build CPU. The GPU price is illustrative.

| Policy | Triage macro-F1 | Intent accuracy | Routing fields | Golden task success | Golden faithfulness | Triage latency p50 / p95 / p99 (s) | USD per 1,000 conversations | INR per 1,000 |
|---|---|---|---|---|---|---|---|---|
| `all-balanced` | 0.818 | 0.817 | 0.877 | 30/40 (0.750) | 0.892 | 12.36 / 15.60 / 16.17 | 8.11 | 753 |
| `all-low` | 0.641 | 0.642 | 0.729 | 17/40 (0.425) | 0.852 | 5.89 / 34.90 / 46.47 | 0.43 | 40 |
| `cascade` | 0.768 | 0.775 | 0.843 | 30/40 (0.750) | 0.892 | 1.61 / 16.04 / 17.44 | 7.77 | 721 |
| `small-low` | 0.628 | 0.637 | 0.772 | 17/40 (0.425) | 0.852 | 1.46 / 1.78 / 1.98 | 0.68 | 63 |

| Answer tier | Stand-in | Golden items | Answer latency p50 / p95 / p99 (s) |
|---|---|---|---|
| balanced | `qwen3.5:4b` | 40 | 58.8 / 110.0 / 119.6 |
| low | `qwen3.5:0.8b` | 40 | 68.3 / 348.2 / 458.6 |

| Policy | Triage | Escalations | Self-hosted GPU | Answers | Bookings | Total (USD per 1,000) |
|---|---|---|---|---|---|---|
| `all-balanced` | 1.059 | - | - | 4.939 | 2.112 | 8.11 |
| `all-low` | 0.071 | - | - | 0.247 | 0.113 | 0.43 |
| `cascade` | - | 0.397 | 0.318 | 4.939 | 2.112 | 7.77 |
| `small-low` | - | - | 0.318 | 0.247 | 0.113 | 0.68 |

| Tier | Priced as | Triage stand-in | Answer stand-in | Triage input / output tokens | Cached share | Triage USD per 1,000 (prompt as developer message; as instructions) | Recording: minutes, threads, load average mean (max) |
|---|---|---|---|---|---|---|---|
| balanced | `openai:gpt-6.2-sol` | `ollama:qwen3.5:4b` | `qwen3.5:4b` | 4,843 / 42.7 | 98.7% | 1.06; 10.11 | 46.98, 3, 3.8 (5.92) |
| low | `openai:gpt-6-luna` | `ollama:qwen3.5:0.8b` | `qwen3.5:0.8b` | 4,843 / 31.9 | 98.7% | 0.07; same | 43.04, 2, 10.0 (17.43) |

Cascade threshold 0.78, chosen on validation (coverage 0.560, selective accuracy 0.929 against a target of 0.927, the balanced stand-in's accuracy there); on test: coverage 0.625, selective accuracy 0.787.

| Policy minus `all-balanced` | Macro-F1 [95% interval] | Intent accuracy [95%] | Golden task success [95%] | USD saved per 1,000 | Misrouted more per 1,000 | Break-even USD per misroute |
|---|---|---|---|---|---|---|
| `all-low` | -0.176 [-0.241, -0.118] | -0.175 [-0.237, -0.113] | -0.325 [-0.475, -0.200] | 7.68 | 175 | 0.0439 |
| `cascade` | -0.049 [-0.090, -0.012] | -0.042 [-0.083, +0.000] | +0.000 [+0.000, +0.000] | 0.34 | 42 | 0.0083 |
| `small-low` | -0.190 [-0.255, -0.130] | -0.179 [-0.246, -0.117] | -0.325 [-0.475, -0.200] | 7.43 | 179 | 0.0415 |

#### 3. Lab 13's routing decision

Share of tickets sent to their gold intent's path (`answer` or `agent`), the decision lab 13's router makes; below the path threshold a ticket goes to `answer`, the read-only default.

| Triage system | Validation | Test | Notes |
|---|---|---|---|
| tuned router, every ticket on its intent's path | 88.7% | 77.5% | |
| tuned router, path threshold 0.5 (best on validation) | 92.0% | 80.8% | `classifier.kind: model` |
| lab 13's TF-IDF, path threshold 0.35 (lab 13's) | 70.0% | 81.2% | the recommended policy |
| lab 13's TF-IDF, path threshold 0 (best on validation) | 83.3% | 85.0% | no read-only default |
| balanced stand-in (few-shot) | 94.0% | 92.1% | a hosted call per turn |
| policy `cascade` | - | 88.8% | |
| policy `all-low` | - | 86.2% | |
| policy `small-low` | - | 77.5% | |

Recommended policy: `routing/router-policy.yaml` (lab12b-2026-12-30, `cascade`, classifier `tfidf`), lab 13's checks: pass. Lab 13's 60-second replay soak per variant (recorded 2026-12-30; recommended policy unchanged since the soak):

| Variant | Policy | Tiers | Requests (errors) | USD per 1,000 conversations | Alerts fired |
|---|---|---|---|---|---|
| recommended | `cascade`, tfidf | answer small, agent small | 120 (0) | 3.35 | none |
| answer-large | `cascade`, tfidf | answer large, agent small | 120 (0) | 5.80 | burn_rate |
| all-large | `single`, tfidf | single: large | 120 (0) | 8.17 | burn_rate |

#### 4. The rebuilt model

96 of 219 steps (fp32), best step-048 (validation loss 0.1185), 75.5 minutes, 327.2 core-minutes. Training is not bit-reproducible across machines: the GGUF's SHA-256 differs from lab 12a's. Against lab 12a's recorded Ollama replies on the 240 test tickets: same prompt tokens 240, same reply 192, same intent 210 (against its transformers replies: 192 and 211). Macro-F1 0.628 against lab 12a's 0.628. llama-server and Ollama gave the same reply on 240 of 240.

## Commands

```console
$ (cd labs/m12-serve-route && M12B_OUT=labs/m15-capstone-release/solution/release/work/routing uv run --project labs/m12-serve-route --locked python labs/m15-capstone-release/capstone_release/shims/m12b_routing.py --out labs/m15-capstone-release/solution/release/work/routing)
```

The full output is in `routing.log` next to this file.
