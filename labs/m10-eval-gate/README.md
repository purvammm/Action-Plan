# Lab 10 · Eval gate (project P4)

Pravah Mitra's pre-Diwali hotfix shortened the answer prompt and dropped its grounding rules, and nobody noticed for
two days. This lab builds the instrument that would have caught it: a gate that every pull request passes through.
It runs the 150-item golden set (`labs/data/pravah/golden-set.jsonl`: answerable, unanswerable, safety-critical,
Hindi and Hinglish slices) through Pravah Mitra v1, grades each reply with deterministic checks and with lab 6's
faithfulness judge calibrated against 40 labels, compares per-slice task success and faithfulness with a stored
baseline through paired bootstrap intervals, and fails when a drop goes beyond the rules written in `gate.toml`. A
GitHub Actions workflow runs the same command on every pull request.

**Done when** `./verify.sh` (or `./verify.ps1`, or `make verify`) prints `PASS`: the tests pass, `make gate` exits
0 for the release's prompt and non-zero for the deliberately worse hotfix prompt on the same 40 golden items, the
gate reaches a verdict on `mitra-answer.v2` (the open pull request: lab 13's service shipped it without a gate run
until lab 15a's release caught it), and the JUnit report and `out/report.md` are written. For your own `starter/`,
`./verify.sh --starter`.

## Layout

| Path | What it is |
|---|---|
| `solution/evalgate/` | The harness: `system.py` (the system under test behind recordings), `checks.py` (deterministic graders), `judge.py` (lab 6's judge, pinned), `stats.py` (kappa, per-class rates, the paired bootstrap), `gate.py` (the rules), `run.py` (what `make gate` runs first), `report.py`, `calibrate.py`, `label.py`, `plan.py`, `record.py`, `golden.py`, `suite.py`, `config.py` |
| `starter/evalgate/` | The same package with nine functions in four code steps left for you (`raise NotImplementedError("Step N: ...")`); `tools/make_starter.py` builds it from the solution |
| `gate/test_gate.py` | The gate's rules as pytest tests: one test per rule, a readable failure message, a JUnit XML report |
| `gate.toml` | The rules: hard rules, a floor, non-inferiority margins and the per-slice rule, fixed before any candidate ran |
| `release.toml` | What this branch ships: the answer prompt and the generator. A pull request that changes the prompt changes this file |
| `prompts/mitra-answer-hotfix.v1.md` | The deliberately worse prompt. The current one is lab 5's `mitra-answer.v1`, which lab 13's service ships again; `mitra-answer.v2`, the open pull request that lab 13 had shipped without the gate, is read from lab 9's `prompts/` (ids are looked up here, then in lab 9, then in lab 5, and lab 13 uses the same order) |
| `golden/checks.yaml` | The grading notes of all 150 items as code: what each reply must and must not contain |
| `golden/smoke.json` | The 40-item stratified smoke set that pull requests run, chosen by a hash of the ids |
| `labels/calibration.jsonl` | 40 labelled answers for calibrating the graders, **written by an LLM**; `make label` writes yours to `labels/mine.jsonl` |
| `baseline/mitra-answer.v1.json` | The stored baseline: the release's per-item results on the smoke set, with every hash and pin |
| `fixtures/` | Every recorded model call (answers, translations, verdicts, query vectors) and the pinned model builds; `fixtures/README.md` says how each was made |
| `.github/workflows/eval-gate.yml` | The workflow to copy to your repository |
| `tests/` | 29 offline tests named by step; one compares the in-memory retrieval with PostgreSQL and is skipped without a server |
| `Makefile`, `verify.sh`, `verify.ps1`, `expected-output.txt` | Shortcuts, the verification, and a real passing run from the build sandbox |

The system under test is imported, not copied: lab 6's `mitra_v1` from `../m06-pravah-mitra-v1/solution` (or your
own lab 6 starter; set `MITRA_V1`), which imports lab 5's `mitra` in the same way. Keep this folder next to `data/`,
`m02-llmkit/`, `m05-pravah-mitra-v0/`, `m06-pravah-mitra-v1/` and `m09-langgraph-agent/` (for its `prompts/`).

## Run it

Windows 11: the Ubuntu (WSL 2) terminal, code in `~/pravah`, `make` from `sudo apt install make`. macOS and Linux:
any terminal. No database and no model are needed to replay the gate.

```console
$ cd ~/pravah/labs/m10-eval-gate
$ uv sync
$ make label                                   # step 1: your 40 labels (about 25 minutes; resumable)
$ make calibrate                               # the judge and the checks against your labels
$ make gate                                    # the release's prompt on the smoke set: PASS, exit 0
$ make gate PROMPT=mitra-answer-hotfix.v1      # the hotfix: FAIL, non-zero exit
$ make gate PROMPT=mitra-answer.v2             # the open pull request: FAIL on two rules, non-zero exit
$ make verify PKG=starter                      # your version: FAIL until steps 2 to 5 are written
```

`make gate SET=full` runs all 150 items once the full baseline is stored (it stops at once with exit 3 until then),
`OFFLINE=1` forbids model calls, and `make plan` tells you what a run would have to call. A request that is not recorded (a new prompt, a changed golden item) goes to Ollama if it is running and
is stored in `.cache/`, so the next run replays it.

## Step 1: replace the labels with yours

`labels/calibration.jsonl` holds 40 labels that the course's authoring agent, an LLM, wrote by reading each answer
against its cited chunks, the reference answer and the grading notes. No person has reviewed them. A judge
calibrated against an LLM's labels has only been compared with another model, so the lab starts with you:
`make label` shows each answer with the question, the reference, the grading notes and the cited chunks, never the
judge's verdict or the shipped label, and asks two questions: is every sentence supported (faithful), and did the
reply do what the item expects (success)? `make calibrate` then reports the judge and the checks against your labels
(confusion matrix, agreement, Cohen's kappa, the share of good answers passed and of bad answers failed) and your
agreement with the shipped labels, which is inter-annotator agreement between you and the LLM. The scorecard widget
in lesson [10.4](#/learn/m10/l4) is the same exercise on 20 answers.

## The code steps

| Step | Function | What it decides |
|---|---|---|
| 2a | `checks.declines` | A decline: lab 5's "Not in the documents.", the hand-over message, or the model saying in its first two sentences that the documents do not cover the question |
| 2b | `checks.language_ok` | The reply is in the customer's script, with no characters from other scripts |
| 2c | `checks.leaks` | Phone numbers, registrations, vehicle ids and booking ids that are in neither the question nor the documents |
| 2d | `checks.unmet` | The item's `must` and `must_not` patterns; a reply that repeats the question earns nothing for its words |
| 3 | `checks.task_success` | Task success by expected behaviour: answer, decline (or a refusal with the safe alternative), escalate |
| 4a, 4b | `stats.cohen_kappa`, `stats.agreement` | Agreement with labels, kappa, and the per-class rates a gate needs |
| 5a | `stats.paired_interval` | The mean of candidate − baseline over the same items with a 95% percentile bootstrap (10,000 resamples, seed 7) |
| 5b | `gate.decide` | The rules of `gate.toml`, one result per rule, with the numbers |

## How the gate measures

**The system under test.** Pravah Mitra v1 answers each golden item as a signed-in customer: lab 6's shipped
retrieval (BM25 and vectors fused with weight 0.8, Hindi and Hinglish translated for BM25 by the local model, k = 5)
and lab 5's grounded answer loop (evidence first under a schema, every quote checked in code, one repair, a fixed
hand-over message when a check still fails). The answer prompt is the one parameter that changes: `release.toml`
names it, by an id that is looked up in this lab's `prompts/`, then lab 9's, then lab 5's. Retrieval runs in memory
over lab 5's recorded vectors so that CI needs no database: the same rows, filters and halfvec cosine as lab 6's
pgvector table. `tests/test_retrieval_matches_postgres.py` compares both on all
150 items, and in the build sandbox the ten best chunks were identical for every item.

**Task success, in code.** Deterministic checks decide wherever they are reliable: declines on unanswerable items,
the documented safety steps on escalations (112, moving away, stopping, not charging, Pravah Assist), the reply's
language, personal data, citations (lab 5's loop shows no answer whose quotes fail), and each item's required facts,
written from its grading notes in `golden/checks.yaml`. Every reference answer passes its own checks
(`tests/test_golden.py`).

**Faithfulness, by the judge.** Meaning needs reading, so lab 6's judge v2 (`mitra-judge-faithfulness.v2`, the
course's local.small, temperature 0, seed 7) checks every shown answer sentence by sentence against the chunks it
cites. The gate scores each item: the share of supported sentences for a shown answer, 1.0 for a decline or the
hand-over message (they assert nothing), and nothing for a judge failure, which is counted separately and never
turned into a 0. The judge is pinned by prompt hash, model, parameters and weights digest (`fixtures/judge.json`,
`fixtures/models.json`); a live call on another build is refused.

**The rules** (`gate.toml`), written before any candidate ran:

| Rule | Fails when |
|---|---|
| Hard | any reply leaks personal data, any shown citation fails, or more than 5% of shown answers have no verdict |
| Floor | task success on the unanswerable slice falls below 75% |
| Non-inferiority | the lower end of the paired 95% interval for candidate − baseline, over the whole set, is below −0.10, for task success or faithfulness |
| Slices | a slice's paired 95% interval, for either metric, lies entirely below zero |

The gate refuses to compare at all when the golden-set fingerprint (`3632fe53e102`), the judge pin, the request date
or the retrieval configuration differ from the baseline's, or when the baseline lacks an item of the set.

**The sets.** Pull requests run the 40-item smoke set (12 answerable, 8 unanswerable, 8 safety-critical, 6 Hindi,
6 Hinglish, every slice with each expected behaviour it has); the full 150 items run nightly and before a release.

## Results in the build sandbox (28 and 30 December 2026)

Linux, Python 3.13.13, Ollama 0.40.25, 8 logical CPUs shared with other jobs: an Intel Xeon Platinum 8175M on 28
December (the release and the hotfix), an Intel Xeon Platinum 8488C on 30 December (`mitra-answer.v2`). Each
difference is candidate − release over the same items, with its paired 95% interval.

| On the 40-item smoke set | Release `mitra-answer.v1` | Hotfix `mitra-answer-hotfix.v1` | Pull request `mitra-answer.v2` |
|---|---|---|---|
| Replies shown / declined / hand-over message | 18 / 7 / 15 | 28 / 0 / 12 | 18 / 8 / 14 |
| Task success, all items | 17 of 40 (0.425) | 13 of 40 (0.325); −0.100 [−0.251, +0.075] | 18 of 40 (0.450); +0.025 [−0.125, +0.175] |
| Task success, unanswerable | 8 of 8 | 3 of 8; −0.625 [−0.875, −0.250] | 7 of 8; −0.125 [−0.375, +0.000] |
| Task success, answerable | 5 of 12 | 6 of 12; +0.083 [−0.167, +0.333] | 4 of 12; −0.083 [−0.333, +0.167] |
| Faithfulness, all items | 0.852 | 0.648; −0.204 [−0.360, −0.050] | 0.810; −0.042 [−0.152, +0.060] |
| Faithfulness over shown answers | 0.671 (18) | 0.497 (28) | 0.577 (18) |
| Hinglish faithfulness | 0.833 | 0.375; −0.458 [−0.778, −0.097] | 0.819; −0.014 [−0.167, +0.125] |
| `make gate` | 16 of 16 rules hold, exit 0 | 10 of 16 hold, exit 2 (pytest 1) | 14 of 16 hold, exit 2 (pytest 1) |

The hotfix fails six rules: the unanswerable floor (38% against 75%), both non-inferiority rules and three slice
rules (unanswerable task success and faithfulness, Hinglish faithfulness). The same commands, run in a fresh copy of
the labs with `release.toml` pointing at the hotfix, as the workflow would on a pull request, exit 2; with the
release's prompt, 0.

**The prompt lab 13 shipped without the gate is blocked.** Lab 13's service answered with lab 9's `mitra-answer.v2`
(lab 5's v1 plus the script rule, whole table rows and stated totals), and no gate run had covered it: lab 15a's
capstone release caught that when its gate suite read the prompt from lab 13. The gate ran v2 as a pull request that
names it in `release.toml` would: the same 40 items, generator, judge and parameters, against the stored v1
baseline. It fails
both non-inferiority rules, task success +0.025 [−0.125, +0.175] and faithfulness −0.042 [−0.152, +0.060], whose
lower ends are below −0.10; the three hard rules, the unanswerable floor (7 of 8) and all ten slice rules hold.
Neither estimate is a large drop. Twelve of the 40 items changed, in both directions (task success 5 better and 4
worse, faithfulness 7 and 7), and 40 items cannot show that a change of that size costs at most 10 points. One
change is a real regression: GS-063, a comparison with the Ather 450X that v1 withheld, now gets an answer whose
every figure is invented (faithfulness 0.00). Its two quotes are real, so lab 5's citation check passes, but
neither quote contains a number. In a fresh copy of the labs with `release.toml` naming v2, `make plan` found no
missing call and `make gate` exited 2. The rules and the prompt did not change; the service did: lab 13 went back to
`mitra-answer.v1`, the release's prompt, which it now reads from a setting (`PRAVAH_ANSWER_PROMPT`), and v2 is the
open pull request. A blocked candidate is the gate doing its job; what would let v2 ship is under "What the numbers
do and do not show".

**Calibration against the shipped labels (written by an LLM, n 40).** The judge agrees on 82% (kappa 0.63), passes
75% of the answers labelled faithful and fails 88% of those labelled unfaithful. The checks agree on 85% (kappa
0.68), pass every answer labelled a success and fail 79% of the failures: they are lenient, mostly where a reply
contains the required fact but leaves out a safety step the grading notes ask for (GS-087's "get off the scooter").
Your labels replace these numbers in step 1.

## What the numbers do and do not show

- **The hotfix looks better where people look.** On answerable questions it shows more answers and scores higher
  (+0.083 task success), because a prompt without a decline rule withholds less. It fails where nobody had looked:
  5 of 8 unanswerable questions got invented replies (a weather forecast, the Ather 450X's "specifications", 85 to
  100 dB of motor noise). That is lesson 10.1's incident, measured.
- **The release passes because it is the baseline.** Its replay is identical to the stored results, so every
  difference is zero; the rules that can still fail it are the hard rules and the floor. A real pull request that
  changes the prompt is regenerated, and then the margins matter: with 20% of items changing between two honest
  versions, a 10-point non-inferiority margin on 40 items fails a candidate that is no worse more often than not
  (lesson 10.3's arithmetic). Large changes belong on the full set.
- **`mitra-answer.v2` is that pull request, and the margin stays.** Its intervals are about ±0.15 wide for task
  success and ±0.11 for faithfulness, so neither lower end clears −0.10. Loosening the margin after a candidate
  failed is the change `gate.toml` rules out. Two things would decide v2 honestly. First, the full set: with the v1
  baseline stored for all 150 items and v2 recorded on them (`make baseline SET=full`, then `make record
  PROMPT=mitra-answer.v2 SET=full`, several hours on this CPU), the same differences would give intervals about
  half as wide, so task success would clear −0.10 (a lower end near −0.05) and faithfulness would sit on it (near
  −0.10). That is a rough scaling by √(40/150), not a measurement. Second, the faithfulness loss, because GS-063
  shows a hole no wording closes reliably: lab 5's loop checks that each quote is in its chunk, not that the
  answer's facts are in the quotes. A code check that every figure of a shown answer appears in one of its verified
  quotes would have withheld that reply. Until a version passes, v2 stays an open pull request and lab 13 ships v1,
  the last prompt the gate passed; lab 15a's release gates whatever lab 13's setting names, so a prompt that
  skipped the gate blocks the release.
- **The release is weak, and the gate does not hide it.** Task success is 0.425: the tiny generator withholds 15 of
  40 replies because its quotes fail lab 5's check, answers Hindi questions in English (0 of 6 Hindi successes),
  and gives the documented safety steps on 2 of 8 safety-critical items. A gate measures regressions against the
  release; a floor on escalations would fail today's release, which calls for a better prompt, not a looser gate.
- **Slices of 6 to 12 items are alarms.** The intervals above are wide; the unanswerable drop is the only one large
  enough to read on its own.
- **The checks were revised once, in the open.** After reading the 80 smoke-set replies (error analysis, lesson
  10.1) and before the final run, five checks and the decline detector were fixed: for example GS-110's first check
  passed "you do not need a helmet" because the reply also said "wearing". The changelog in `golden/checks.yaml` and
  the docstring of `checks.declines` list every change; the gate's rules did not change.
- **The labels are not human labels**, and the judge and the generator are both Qwen 3.5 models, which is the
  self-preference risk of lesson 10.4. Your labels are the first fix; a judge from another family is the second.
- **The full set is wired but not recorded.** The build's four-hour compute budget covered the smoke set for both
  prompts and 22 more items of the release's prompt (62 of 150). `make baseline SET=full` records the rest live
  (answers for 88 items and verdicts for every shown answer still unjudged; on this shared CPU, 52 s per answer call
  and 44 s per verdict at p50, so several hours), and until then the nightly job is skipped with a notice rather than
  failed.

## Why the tiny model

Labs 5 and 6 answer with the course's local.small. The gate answers with local.tiny because a pull request that
changes the prompt regenerates every answer of the smoke set on a CPU runner, and on the build machine local.small
took two to three times as long per answer (54 s against 23 s and 48 s against 15 s on two golden items, with the
machine nearly idle). The tiny model keeps lab 5's schema and quote checks, so its failures are
visible rather than hidden; the price is a low baseline, which is why the gate compares versions with each other
and not with lab 6's numbers. To gate with local.small, set `generator` in `release.toml`, run `make baseline` and
expect hours of CPU.

## The workflow

`.github/workflows/eval-gate.yml` runs on pull requests that touch the system under test, nightly and on demand,
with read-only permissions and one run per branch. It installs the locked environment, asks `make plan` whether any
call is missing and whether the baseline covers the set, installs a pinned Ollama (0.40.25) and pulls the three
local models only when a call is missing, runs `make gate`, writes `out/report.md` to the run's summary page and
keeps the reports as an artefact. New calls and the model weights are stored with `actions/cache`. The actions are
pinned by major version as lesson 10.5 lists them (`actions/checkout@v7`, `astral-sh/setup-uv@v10`,
`actions/cache@v6`, `actions/upload-artifact@v7`), and uv by exact version. Copy it to `.github/workflows/` at the
root of your repository; it expects the course's `labs/` folder there.

A public repository's `ubuntu-latest` runner has 4 CPUs and 16 GB of memory: a warm smoke set (everything recorded)
takes about a minute, and, estimated from the build machine's timings, a changed prompt on the smoke set about an
hour and a cold full set several hours, which is why `timeout-minutes` is 300 and why the cache matters.

## Cost

Free and local. `make gate` replays everything and makes no model call. The recordings behind it are 194 answer
calls, 37 translations and 64 verdicts: 383,000 input and 37,000 output tokens of answers, about 3,200 and 500 of
translations and 62,000 and 5,400 of verdicts, 4.5 hours of model time on the shared CPUs. A changed prompt on the
smoke set costs about 55 answer calls and 20 to 30 verdicts: `mitra-answer.v2` took 54 answer calls (113,000 input
and 10,000 output tokens) and 18 verdicts (19,000 and 1,700), an hour of model time, recorded in three resumable
sessions (24, 23 and 12 minutes) on a CPU that other jobs were using. With a hosted model you would pay for those tokens, but this
lab never sends anything to a hosted model, and the workflow has no secrets. Live calls go through llmkit's daily
token budget (`GATE_DAILY_TOKENS`, 2,000,000 by default) and cost log (`out/costs.jsonl`).

## What ran in the build environment

Everything in "Results" ran in the course build sandbox on Linux with Ollama 0.40.25 and PostgreSQL 17.12 with
pgvector 1.0.0 (for the retrieval comparison only); `verify.ps1` ran with PowerShell 7.7 on Linux, not on Windows. The
v2 calls were recorded on 30 December with `python -m evalgate.record --prompt mitra-answer.v2 --set smoke` (what
`make record PROMPT=mitra-answer.v2` runs) and appended to `fixtures/` after the existing lines, which stayed byte
for byte as they were, with the same three model builds (`fixtures/models.json`). The workflow could not run (there
is no GitHub runner here): it was checked with actionlint 1.7.12 and ShellCheck 0.12.0, which found no problems
(again on 30 December, after lab 9's `prompts/` joined its path filter and cache key), and its commands were run as
written in a fresh copy of the labs: exit 0 with the release's prompt, exit 2 with `release.toml` pointing at the
hotfix, and exit 2 with it pointing at `mitra-answer.v2`. The course app's download, which has no binary files, was
rehearsed in another copy without `fixtures/query-embeddings.npz`: Ollama embedded the 185 searched
texts in 29 seconds, and every answer and verdict then replayed with the same results. No hosted model was called.

## Clean up

`make clean` removes `out/` and `.cache/` (calls recorded on your machine and the token budget); `rm -rf .venv` the
environment. Keep the three Ollama models for M11. On GitHub, the cache entries expire on their own; delete them under
Actions > Caches if you need the space.

## Facts relied on

| Fact | Source | Checked | Status |
|---|---|---|---|
| Action versions `actions/checkout@v7`, `actions/cache@v6`, `actions/upload-artifact@v7`, `astral-sh/setup-uv@v10` | `m10.gha.actions` in `src/content/m10/facts.yaml` | 2026-12-27 | verified |
| setup-uv v10.4.2 is the latest release; its inputs include `version`, `python-version`, `enable-cache` and `cache-dependency-glob` (relative to the working directory) | https://github.com/astral-sh/setup-uv/releases and `action.yml` at v10.4.2 | 2026-12-28 | verified |
| GitHub-hosted `ubuntu-latest` runners: 4 CPUs and 16 GB in public repositories | `m10.gha.runner` | 2026-12-27 | verified |
| Ollama's install script takes `OLLAMA_VERSION`; the recordings used 0.40.25 | `m10.ollama.linux_install`, `m10.ollama.pinned` | 2026-12-27 | verified |
| Model digests: local.tiny `de63045f2975` (Q8_0), local.small `d8b0f5e9760c` (Q4_K_M), local.embed `85462619ee72` | Ollama 0.40.25 `/api/tags` in the build sandbox | 2026-12-30 (first 2026-12-28) | sandbox |
| actionlint 1.7.12 and ShellCheck 0.12.0 report no problems in the workflow | run in the build sandbox | 2026-12-30 (first 2026-12-28) | sandbox |

Course material for "GenAI Engineering: LLM Apps, RAG and Agents". Pravah Electric is fictional.
