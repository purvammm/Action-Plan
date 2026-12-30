# Soak test (lab 13): PASS

Release Pravah Mitra 1.0.0, manifest `18d6dcb4806e` (frozen 2026-12-30T07:37:58Z, commit `301db472bb23`, tree dirty); ran 2026-12-30T07:39:40Z for 1628 s on Linux, Intel(R) Xeon(R) Platinum 8488C, 8 logical CPUs, Python 3.13.13.

Environment: labs/m13-ship-it, locked environment labs/m15-capstone-release/.venvs/m13-ship-it from labs/m13-ship-it/uv.lock.

25.0 of 30 minutes at 2 requests/s: 2,871 requests, errors 0 (0.00%), p95 422.2 s, USD 3.213 per 1,000 conversations.

| Bar | Measured | Required | Met | Decides the release |
|---|---|---|---|---|
| error rate in the soak test | 0 of 2,871 (0.00%) | below 1% | yes | yes |
| every path ran (answer, agent, approval, hand-over) | agent, answer, approval, handover | all four | yes | yes |
| no alert rule fired (alerts.yaml: cost ratio, burn rate, error rate) | none | none | yes | yes |
| the soak test's duration (arrivals at a fixed rate) | 25.0 of 30 minutes | at least 30 minutes at the recorded timing | **no** | no |

Lab 13's soak test (`python -m pravah_ship.soak`) against the replay back end: real recorded answers streamed with their recorded timing (replay speed 1), a fixed open-loop rate of 2 requests per second, the service started by the test itself with routing policy lab12b-2026-12-30 (lab 12b, labs/m12-serve-route/routing/router-policy.yaml).

| Measure | Result |
|---|---|
| Duration | 25.0 minutes of arrivals (target 30), 27.0 minutes in all |
| Requests | 2,871 in 2,639 conversations; 129 still in flight at the end were left out |
| Errors | 0 (0.00%) |
| Latency p50 / p95 / p99 | 90.6 s / 422.2 s / 422.3 s |
| First event p95 / first token p50, p95 | 0.010 s / 65.8 s, 422.2 s |
| Service overhead p95 | 0.038 s |
| Cost at hosted prices | USD 3.213 per 1,000 conversations (₹298 at 92.8311); small tier as openai:gpt-6-luna, large tier as openai:gpt-6.2-sol; prices checked 2026-12-25 |
| Tokens | 14,217,239 in, 650,981 out, 4,484 replayed calls |
| Memory (service RSS) | 222.1 MB after warm-up, 571.4 MB at the end, peak 571.4 MB |
| Alerts fired | none |

| Path | Requests | p50 (s) | p95 (s) |
|---|---|---|---|
| agent | 589 | 398.867 | 422.257 |
| answer | 1911 | 90.638 | 282.594 |
| approval | 232 | 14.52 | 14.523 |
| handover | 139 | 0.008 | 0.009 |

## Lab 13's report

Window 1499.5 s of a 25.0-minute target (25.0 min); 2871 requests, 2639 conversations; errors 0 (0.00%).

| Measure | p50 | p95 | p99 |
|---|---|---|---|
| latency (s) | 90.639 | 422.25 | 422.257 |
| time to first event (s) | 0.008 | 0.01 | 0.016 |
| time to first token (s) | 65.777 | 422.249 | |
| service overhead: latency minus model time (s) | 0.014 | 0.038 | 0.053 |

| Path | n | p50 (s) | p95 (s) |
|---|---|---|---|
| agent | 589 | 398.867 | 422.257 |
| answer | 1911 | 90.638 | 282.594 |
| approval | 232 | 14.52 | 14.523 |
| handover | 139 | 0.008 | 0.009 |

Cost at hosted prices (checked 2026-12-25, {'small': 'openai:gpt-6-luna', 'large': 'openai:gpt-6.2-sol'}): USD 8.4784 in all, **USD 3.213 per 1,000 conversations**, from 4484 recorded model calls (14,217,239 input and 650,981 output tokens).

Memory (service RSS): 222.1 MB after warm-up, 571.4 MB at the end, peak 571.4 MB; steady state (from 782 s, once requests in flight and conversations held stopped growing, to 1490 s) 494.6 to 571.4 MB, slope 61.15 MB per 10 minutes; threads peak 182, file descriptors peak 314; load average up to 2.18.

Client schedule: requests left on time (p50 0.001 s late, p99 0.002 s, worst 0.035 s); 129 still in flight when the run stopped waiting were left out; latency of the 2398 requests that started before the first of those: p50 126.817 s, p95 422.251 s, p99 422.258 s.

Outcomes: answered 1947, awaiting_approval 254, handover 139, unsupported 531

Alerts over the run's minutes: none fired

## The dashboard from the spans

### Pravah Mitra cost dashboard (spans.jsonl)

2871 requests in 2639 conversations; 0 errors (0.00%); p50 90.63 s, p95 422.24 s; USD 8.4784 at hosted prices (checked 2026-12-25), **USD 3.213 per 1,000 conversations**.

| Minute | Requests | Errors | p50 (s) | p95 (s) | Conversations | Cost (USD) | per 1,000 conv. |
|---|---|---|---|---|---|---|---|
| 0 | 121 | 0 | 127.83 | 422.24 | 121 | 0.4051 | 3.348 |
| 1 | 120 | 0 | 127.32 | 422.24 | 120 | 0.4042 | 3.368 |
| 2 | 120 | 0 | 127.32 | 422.24 | 120 | 0.4042 | 3.368 |
| 3 | 120 | 0 | 127.32 | 422.24 | 120 | 0.4042 | 3.368 |
| 4 | 120 | 0 | 108.72 | 422.24 | 120 | 0.3706 | 3.088 |
| 5 | 120 | 0 | 108.72 | 422.24 | 120 | 0.3671 | 3.059 |
| 6 | 120 | 0 | 108.76 | 422.24 | 120 | 0.3597 | 2.997 |
| 7 | 120 | 0 | 90.63 | 422.24 | 120 | 0.3638 | 3.032 |
| 8 | 120 | 0 | 108.72 | 422.24 | 120 | 0.3796 | 3.163 |
| 9 | 120 | 0 | 108.72 | 422.24 | 120 | 0.3582 | 2.985 |
| 10 | 120 | 0 | 108.72 | 422.24 | 120 | 0.3854 | 3.212 |
| 11 | 120 | 0 | 108.72 | 422.24 | 120 | 0.3584 | 2.986 |
| 12 | 120 | 0 | 90.63 | 422.24 | 120 | 0.3723 | 3.102 |
| 13 | 120 | 0 | 126.81 | 422.24 | 120 | 0.3713 | 3.094 |
| 14 | 120 | 0 | 108.72 | 422.24 | 120 | 0.3672 | 3.060 |
| 15 | 120 | 0 | 126.81 | 422.24 | 120 | 0.3690 | 3.075 |
| 16 | 120 | 0 | 108.72 | 422.24 | 120 | 0.3672 | 3.060 |
| 17 | 120 | 0 | 90.63 | 422.24 | 120 | 0.3669 | 3.057 |
| 18 | 120 | 0 | 108.72 | 422.24 | 120 | 0.3644 | 3.037 |
| 19 | 119 | 0 | 90.63 | 422.24 | 119 | 0.3667 | 3.082 |
| 20 | 106 | 0 | 90.63 | 282.59 | 106 | 0.2292 | 2.163 |
| 21 | 103 | 0 | 90.63 | 247.63 | 103 | 0.2304 | 2.237 |
| 22 | 99 | 0 | 90.63 | 247.63 | 99 | 0.1892 | 1.912 |
| 23 | 88 | 0 | 68.65 | 163.88 | 88 | 0.1724 | 1.959 |
| 24 | 75 | 0 | 68.65 | 127.86 | 75 | 0.1521 | 2.028 |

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
