# Soak test (lab 13): PASS

Release Pravah Mitra 1.0.0, manifest `9dbcab5f3201` (frozen 2026-12-30T12:51:46Z, commit `4c3e0d8b9feb`, tree dirty); ran 2026-12-30T12:53:49Z for 1628 s on Linux, Intel(R) Xeon(R) Platinum 8488C, 8 logical CPUs, Python 3.13.13.

Environment: labs/m13-ship-it, locked environment labs/m15-capstone-release/.venvs/m13-ship-it from labs/m13-ship-it/uv.lock.

25.0 of 30 minutes at 2 requests/s: 2,896 requests, errors 0 (0.00%), p95 422.3 s, USD 5.133 per 1,000 conversations.

| Bar | Measured | Required | Met | Decides the release |
|---|---|---|---|---|
| error rate in the soak test | 0 of 2,896 (0.00%) | below 1% | yes | yes |
| every path ran (answer, agent, approval, hand-over) | agent, answer, approval, handover | all four | yes | yes |
| no alert rule fired (alerts.yaml: cost ratio, burn rate, error rate) | none | none | yes | yes |
| the answer and repair calls under load used the prompt this release's gate ran (gen_ai.prompt.name and .version on their spans) | mitra-answer.v1 on 3,043 answer and repair calls; the gate ran mitra-answer.v1 | only the gated prompt | yes | yes |
| the soak test's duration (arrivals at a fixed rate) | 25.0 of 30 minutes | at least 30 minutes at the recorded timing | **no** | no |

Lab 13's soak test (`python -m pravah_ship.soak`) against the replay back end: real recorded answers streamed with their recorded timing (replay speed 1), a fixed open-loop rate of 2 requests per second, the service started by the test itself with routing policy lab12b-2026-12-30 (lab 12b, labs/m12-serve-route/routing/router-policy.yaml).

| Measure | Result |
|---|---|
| Duration | 25.0 minutes of arrivals (target 30), 27.0 minutes in all |
| Requests | 2,896 in 2,664 conversations; 104 still in flight at the end were left out |
| Errors | 0 (0.00%) |
| Latency p50 / p95 / p99 | 14.5 s / 422.3 s / 422.3 s |
| First event p95 / first token p50, p95 | 0.009 s / 14.5 s, 422.3 s |
| Service overhead p95 | 0.039 s |
| Cost at hosted prices | USD 5.133 per 1,000 conversations (₹477 at 92.8311); small tier as openai:gpt-6-luna, large tier as openai:gpt-6.2-sol; prices checked 2026-12-25 |
| Tokens | 15,124,696 in, 1,071,937 out, 5,091 replayed calls |
| Memory (service RSS) | 215.2 MB after warm-up, 551.0 MB at the end, peak 551.0 MB |
| Alerts fired | none |
| Answer prompt on the spans | mitra-answer.v1 on 3,043 answer and repair calls (the gate ran mitra-answer.v1) |

| Path | Requests | p50 (s) | p95 (s) |
|---|---|---|---|
| agent | 589 | 398.868 | 422.257 |
| answer | 1936 | 13.166 | 85.583 |
| approval | 232 | 14.52 | 14.523 |
| handover | 139 | 0.007 | 0.009 |

## Lab 13's report

Window 1499.5 s of a 25.0-minute target (25.0 min); 2896 requests, 2664 conversations; errors 0 (0.00%).

| Measure | p50 | p95 | p99 |
|---|---|---|---|
| latency (s) | 14.521 | 422.252 | 422.257 |
| time to first event (s) | 0.007 | 0.009 | 0.013 |
| time to first token (s) | 14.518 | 422.251 | |
| service overhead: latency minus model time (s) | 0.013 | 0.039 | 0.047 |

| Path | n | p50 (s) | p95 (s) |
|---|---|---|---|
| agent | 589 | 398.868 | 422.257 |
| answer | 1936 | 13.166 | 85.583 |
| approval | 232 | 14.52 | 14.523 |
| handover | 139 | 0.007 | 0.009 |

Cost at hosted prices (checked 2026-12-25, {'small': 'openai:gpt-6-luna', 'large': 'openai:gpt-6.2-sol'}): USD 13.6754 in all, **USD 5.133 per 1,000 conversations**, from 5091 recorded model calls (15,124,696 input and 1,071,937 output tokens).

Memory (service RSS): 215.2 MB after warm-up, 551.0 MB at the end, peak 551.0 MB; steady state (from 782 s, once requests in flight and conversations held stopped growing, to 1490 s) 480.6 to 551.0 MB, slope 40.77 MB per 10 minutes; threads peak 182, file descriptors peak 207; load average up to 3.26.

Client schedule: requests left on time (p50 0.001 s late, p99 0.002 s, worst 0.049 s); 104 still in flight when the run stopped waiting were left out; latency of the 2398 requests that started before the first of those: p50 16.319 s, p95 422.252 s, p99 422.257 s.

Outcomes: answered 1535, awaiting_approval 254, handover 139, unsupported 968

Alerts over the run's minutes: none fired

## The dashboard from the spans

### Pravah Mitra cost dashboard (spans.jsonl)

2896 requests in 2664 conversations; 0 errors (0.00%); p50 14.51 s, p95 422.24 s; USD 13.6754 at hosted prices (checked 2026-12-25), **USD 5.133 per 1,000 conversations**.

| Minute | Requests | Errors | p50 (s) | p95 (s) | Conversations | Cost (USD) | per 1,000 conv. |
|---|---|---|---|---|---|---|---|
| 0 | 121 | 0 | 16.31 | 422.24 | 121 | 0.6235 | 5.153 |
| 1 | 120 | 0 | 16.31 | 422.24 | 120 | 0.6226 | 5.188 |
| 2 | 120 | 0 | 16.31 | 422.24 | 120 | 0.6226 | 5.188 |
| 3 | 120 | 0 | 16.31 | 422.24 | 120 | 0.6226 | 5.188 |
| 4 | 120 | 0 | 16.31 | 422.24 | 120 | 0.5812 | 4.844 |
| 5 | 120 | 0 | 14.51 | 422.24 | 120 | 0.5551 | 4.626 |
| 6 | 120 | 0 | 15.41 | 422.24 | 120 | 0.5434 | 4.528 |
| 7 | 120 | 0 | 14.52 | 422.24 | 120 | 0.5763 | 4.803 |
| 8 | 120 | 0 | 16.31 | 422.25 | 120 | 0.5677 | 4.731 |
| 9 | 120 | 0 | 14.51 | 422.24 | 120 | 0.5687 | 4.739 |
| 10 | 120 | 0 | 16.31 | 422.24 | 120 | 0.5754 | 4.795 |
| 11 | 120 | 0 | 15.41 | 422.24 | 120 | 0.5689 | 4.741 |
| 12 | 120 | 0 | 14.51 | 422.24 | 120 | 0.5623 | 4.686 |
| 13 | 120 | 0 | 16.31 | 422.25 | 120 | 0.5819 | 4.850 |
| 14 | 120 | 0 | 14.51 | 422.25 | 120 | 0.5551 | 4.626 |
| 15 | 120 | 0 | 16.31 | 422.24 | 120 | 0.5772 | 4.810 |
| 16 | 120 | 0 | 14.51 | 422.25 | 120 | 0.5551 | 4.626 |
| 17 | 120 | 0 | 15.41 | 422.24 | 120 | 0.5550 | 4.625 |
| 18 | 120 | 0 | 14.51 | 422.25 | 120 | 0.5767 | 4.806 |
| 19 | 119 | 0 | 16.31 | 422.25 | 119 | 0.5549 | 4.663 |
| 20 | 106 | 0 | 14.51 | 247.63 | 106 | 0.4397 | 4.148 |
| 21 | 103 | 0 | 14.51 | 247.63 | 103 | 0.4204 | 4.081 |
| 22 | 103 | 0 | 14.51 | 247.63 | 103 | 0.4378 | 4.250 |
| 23 | 93 | 0 | 13.16 | 65.30 | 93 | 0.4100 | 4.408 |
| 24 | 91 | 0 | 13.16 | 85.58 | 91 | 0.4212 | 4.629 |

| Alert rule | Severity | Fired for minutes |
|---|---|---|
| cost_per_conversation_ratio | page | none |
| burn_rate | page | none |
| error_rate | page | none |

## Commands

```console
$ (cd labs/m13-ship-it/solution && PKG=solution PRAVAH_ROUTER_POLICY=labs/m12-serve-route/routing/router-policy.yaml uv run --project labs/m13-ship-it --locked python -m pravah_ship.soak --minutes 25 --rate 2 --deadline 600 --max-streams 600 --replay-speed 1 --out labs/m15-capstone-release/solution/release/work/soak --stop-after 27)
$ (cd labs/m13-ship-it/solution && PKG=solution PRAVAH_ROUTER_POLICY=labs/m12-serve-route/routing/router-policy.yaml uv run --project labs/m13-ship-it --locked python -m pravah_ship.dashboard --spans labs/m15-capstone-release/solution/release/work/soak/spans.jsonl --out labs/m15-capstone-release/solution/release/work/soak/dashboard)
```

The full output is in `soak.log` next to this file.
