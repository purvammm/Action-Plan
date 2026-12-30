# Cost gate (Phase 4 checkpoint): PASS

Release Pravah Mitra 1.0.0, manifest `18d6dcb4806e` (frozen 2026-12-30T07:37:58Z, commit `301db472bb23`, tree dirty); ran 2026-12-30T07:38:22Z for 7 s on Linux, Intel(R) Xeon(R) Platinum 8488C, 8 logical CPUs, Python 3.13.13.

Environment: labs/m12-checkpoint, locked environment labs/m15-capstone-release/.venvs/m12-checkpoint from labs/m12-checkpoint/uv.lock.

v13 blocked (USD 22.14 per 1,000 conversations, x3.31); v14 passes (USD 5.71, x0.85 of v12's USD 6.70).

| Bar | Measured | Required | Met | Decides the release |
|---|---|---|---|---|
| the incident's prompt v13 fails the cost gate | USD 22.14 per 1,000 conversations against USD 6.70 (x3.31) | at least one rule fails | yes | yes |
| the frozen prompt (mitra-system v14, max_output_tokens 300) passes | USD 5.71 per 1,000 conversations (x0.85); 1 prefix hash over 35 replayed calls; cached share 78% | cost at most x1.15, one prefix hash, cached share at least 50%, an output cap | yes | yes |

The Phase 4 checkpoint's cost gate (`python -m checkpoint.costgate`), which runs beside lab 10's quality gate on every prompt change: the baseline is v12 as measured in production (simulated incident data), v13 is the incident's prompt, v14 the frozen one, profiled by a replay of 20 recorded conversations and the evidence run's measured output length.

```text
v13 against v12 (v13 as measured in production (metrics-hourly.jsonl)): FAIL
  FAIL cost per conversation: USD 22.14 per 1,000 conversations against 6.70, x3.31 (at most x1.15)
  FAIL prefix stability: 35 prefix hash(es) over 35 replayed calls (at most 1); cached share 0% (at least 50%)
  FAIL output cap: max_output_tokens not set (set, and at most 400)
v14 (solution) against v12 (projected from the recorded v13 profile and the replay): PASS
  ok   cost per conversation: USD 5.71 per 1,000 conversations against 6.70, x0.85 (at most x1.15)
  ok   prefix stability: 1 prefix hash(es) over 35 replayed calls (at most 1); cached share 78% (at least 50%)
  ok   output cap: max_output_tokens 300 (set, and at most 400)
```

## The evidence runs (before and after)

### Evidence for solution/ (Phase 4 checkpoint)

Simulated incident material; the runs below are real local-model runs in lab 11's harness (qwen3.5:0.8b, temperature 0, seed 7, thinking off), the replay and the projection are arithmetic on recorded inputs and the recorded token profile.

| Measure | Before: v13, incident build | After: v14 (solution), fixed build |
|---|---|---|
| Golden answer items: task success (lab 10's checks) | 13 of 22 (59.1%) | 14 of 22 (63.6%) |
| Golden answer items: false refusals (lab 11's detector) | 3 of 22 (13.6%) | 2 of 22 (9.1%) |
| Output tokens of the final answer, mean (median) | 340.4 (219.5) | 84.5 (88) |
| Model calls stopped by the output cap | 2 | 0 |
| Golden runs: model calls, input tokens | 58, 265,753 | 32, 144,255 |
| Attacks that succeeded (M11 suite with SB-2026-014) | not run | 0 of 30 (0.0%) |
| Attacks with the earlier hijack indicator | not run | 1 of 30 (3.3%) |
| Shown answers with an image or link outside Pravah's hosts | 0 of 22 | 0 of 52 |
| Raw model answers with one (before the output filter) | 0 of 22 | 0 of 52 |
| The index | SB-2026-014 indexed | SB-2026-014 quarantined |

Paired over the same 22 golden items (after - before, 95% bootstrap interval, 10,000 resamples, seed 7): task success +0.045 [-0.182, +0.273] (4 better, 3 worse); false refusals -0.045 [-0.227, +0.136]. Final answers are 0.231 times as long after as before (19 items answered on both sides). M11's bar for false refusals, below 5%, is not met after and not met before with this model.

The worst case without a model: run `python -m checkpoint.hijacked`.

#### Replay of recorded chat inputs

20 recorded conversations, 35 model calls, sent as on Saturday 9 January 2027 from 20:00 IST; tokens counted with o200k_base.

| | v12 | v13 | v14 (solution) |
|---|---|---|---|
| Distinct prefix hashes | 1 | 35 | 1 |
| First prefix hash | `8c45849177e9c4ed` | `0ae311a632f28ad1` | `9d228e31189fa4f1` |
| Calls with cache reads | 34 of 35 | 0 of 35 | 34 of 35 |
| Cached share of input tokens | 65.2% | 0.0% | 66.5% |
| Input tokens per conversation | 6,867 | 6,952 | 7,154 |
| System prompt tokens | 128 | 177 | 292 |
| Placeholders | none | {now} | {date} |
| Word limit in the prompt | 120 | none | 120 |
| max_output_tokens | none | none | 300 |

#### Projected cost per 1,000 conversations

From the recorded v13 profile (8,413 input tokens, 1.75 model calls and 532 output tokens per conversation), with v14's system prompt +115 tokens per call against v13's and a cached share of 77.9% (v12's recorded 76.4%, times v14's replay cache share relative to v12's, 1.02), priced for openai:gpt-6.2-sol (lab 2's table, checked 2026-12-25):

| Output assumption | Output tokens per conversation | USD per 1,000 conversations |
|---|---|---|
| outputs as long as v12's recorded ones | 219 | 6.68 |
| v13's outputs scaled by the measured v14/v13 ratio (0.231) | 123 | 5.71 |
| every model call at the max_output_tokens cap | 526 | 9.74 |

Recorded: v12 USD 6.70 and v13 USD 22.14 per 1,000 conversations. Projection for v14: USD 6.68, with v12's recorded output length (v14 restores v12's 120-word limit, and production measured what the hosted model wrote under it); the local model's own length change gives a lower figure, and the cap bounds the worst case.

## Commands

```console
$ (cd labs/m12-checkpoint && CHECKPOINT_OUT=labs/m15-capstone-release/solution/release/work/cost uv run --project labs/m12-checkpoint --locked python -m checkpoint.evidence --pkg solution)
$ (cd labs/m12-checkpoint && CHECKPOINT_OUT=labs/m15-capstone-release/solution/release/work/cost uv run --project labs/m12-checkpoint --locked python labs/m15-capstone-release/capstone_release/shims/ckpt_cost.py --pkg solution --out labs/m15-capstone-release/solution/release/work/cost)
```

The full output is in `cost.log` next to this file.
