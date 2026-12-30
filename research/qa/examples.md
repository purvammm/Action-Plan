# QA part 1: example outputs (30 December 2026)

What ran, how long it took and every mismatch, for `QA-REPORT.md`. Sandbox: Python 3.13.13 course venv, Ollama 0.40.25
(`qwen3.5:4b`, `qwen3.5:0.8b`, `embeddinggemma:300m`), PostgreSQL 17.12 + pgvector 1.0.0, 8 shared CPU cores (load
average 7 to 14 while other agents recorded).

## 1. Stale check, no model run

`tools/run_examples.py --check-stale` (new) hashes every runnable example and python try-it exactly as it runs (tokens
substituted; a try-it's tests appended to its solution), the same `code_sha` that `--update` stores and `--only-missing`
compares, and lists stale, missing and failed records and records that no example produces any more (orphaned). It
runs nothing and exits 1 if it lists anything. `--job LESSON/TAB` and `--no-models` were added to select what runs.

| Run | Result |
|---|---|
| repository, before and after this pass | 195 jobs (157 example tabs, 38 try-its): 0 stale, 0 missing, 0 failed, 0 orphaned |
| scratch copy with six planted faults | all six listed, exit 1: a code edit (m04-l3/ivf-recall), a try-it test edit (m03-l2/vote), a matrix price edit that changes substituted code (m06-l5/cost-monitors), a deleted record, a record with rc 1, an orphan file; `--only-missing --list` picked the same five jobs |

The hash cannot see a tab's `files:`, `labs/data` or lab code that an example imports, so four further checks ran
without models:

- **Run inputs since each record's commit** (code, `files:`, run settings, try-it solution and tests): unchanged for
  all 195.
- **Data and lab folders changed after a record was committed:** one real case.
  `labs/data/pravah/agent-scenarios/m09-scenarios.jsonl` changed in e9f845b0 (M9-30's answer check went from the
  string "09:00" to the pattern `\b0?9[:.]00\b`) after the Module 9 records (0b9c045a). Three examples read the
  file; only m09-l5/score-two-runs uses M9-30 (m09-l4 uses M9-01, 05, 07; m09-l5/planted-failures uses M9-08).
- **Imports:** five Module 9 model examples import `langchain_ollama` (m09-l2/prebuilt-agent also `langchain`),
  which the 29 December restore dropped: `tools/dev/requirements-course.txt` does not list them, and 4ddf9c54 removed
  their pins (langchain 1.7.1, langchain-ollama 1.2.0, ollama 0.6.5) from `sandbox-versions.txt`. All five failed
  with `ModuleNotFoundError`. I reinstalled exactly those versions under the sandbox constraints (dry run: three
  additions, no other package changed).
- **Environment and stored output:** every record's package versions equal today's venv; no stored output hides an
  error.

## 2. Compare runs (deterministic examples and the examples that need no model)

`tools/run_examples.py --module mNN --no-models`, one module at a time.

| Module | Jobs | Wall time | Result |
|---|---|---|---|
| m01 | 4 | 119 s | all match |
| m02 | 3 | 16 s | match; replay-tests varied (pytest timing) |
| m03 | 6 | 13 s | all match |
| m04 | 8 | 56 s | match; pg-plans and pg-types-rls varied (HNSW draws random layers: recall@10 0.945 → 0.955, Rows Removed 74 → 75, index 8,128 → 8,144 kB; lesson 4.4 says so) |
| m05 | 8 | 82 s | match; ocr varied (timings) |
| m06 | 6 | 15 s | all match |
| m07 | 4 | 8 s | all match |
| m08 | 7 | 61 s | all match |
| m09 | 8 | 73 s | match; framework-tax varied (timings, checkpoint state 8,941 → 8,945 bytes) |
| m10 | 9 | 21 s | all match |
| m11 | 12 | 295 s | match; guard-rates varied (timings) |
| m12 | 8 | 1,191 s | match; lora-cpu and ship-check varied (timings) |
| m13 | 8 | 46 s | match; phoenix-lab7 varied (start-up 46 → 32 s) |
| m14 | 3 | 56 s | all match |
| m15 | 12 | 12 s | all match |

106 jobs in 2,064 s: the 94 deterministic ones (56 example tabs, 38 try-its) reproduced their stored output exactly,
so there was **no deterministic mismatch**. The 12 that are not deterministic and call no model all exited 0; 9
varied as their labels say and 3 printed the same output.

## 3. Model examples re-recorded with `--update`

Each with `WITH_OLLAMA_PRIVATE=1 with-ollama`, `qwen3.5:4b`, temperature 0, seed 7, as the tabs declare.

| Example | Why | Run | What changed | Resolution |
|---|---|---|---|---|
| m09-l5/score-two-runs | stale data, missing package | 390 s | same calls and tokens (5,923 and 2,627); v1 now PASS on the scenario and answer-only checks; v0's failure names the pattern | `after:` rewritten: v1 passes because the check accepts 9:00 and 09:00; a plain "09:00" substring check would fail this reply |
| m09-l2/custom-graph | missing package | 81 s | stdout identical | none needed |
| m09-l2/prebuilt-agent | missing package | 43 s | stdout identical | none needed |
| m09-l3/approval-postgres | missing package | 89 s | interrupt id and idempotency key (random per run); closing sentence; output tokens 142 → 124 | `after:` 142 → 124 |
| m09-l4/supervisor-vs-one-agent | missing package | 532 s | one agent 7 → 8 calls (it searched the manuals before declining M9-07), tokens 11,351 + 619 → 12,920 + 713; supervisor 9,561 + 812 → 9,555 + 805; 718/699 s → 285/244 s | `after:` rewritten: 14 calls against 8, 26% fewer input and 13% more output tokens, about 18% cheaper at the low tier's prices, and a second checker gap (`max_tool_calls: 0` does not count a manual search, which is logged as a retrieval) |

Model time: 1,169 s, including one 12 s attempt that failed on the missing package. The other 84 model examples
were not re-run: none is stale, their inputs and dependencies are unchanged since their records, their imports
resolve and their recorded package versions match the venv.

## 4. Text elsewhere that the new recordings contradict (not my files: exact replacements)

From lesson 9.5 (M9-30's check now accepts 9:00):

1. `src/content/m09/l5.yaml` `how`, lines 58–59: replace `Too strict: M9-30's check wants "09:00" and fails a correct
   reply that says "9:00".` with ``Too strict: a plain substring check for "09:00" fails a correct reply that says
   "9:00", which is why M9-30's check is the pattern `\b0?9[:.]00\b`.``
2. `src/content/m09/module.yaml` line 47: replace `a "9:00" reply failed a "09:00" check` with `v1's "9:00" reply
   passes because M9-30's check accepts 9:00 and 09:00`.
3. `src/content/m09/module.yaml` line 441: replace `lesson 9.5's fixed run "failed" because the reply said 9:00 where
   the check expected 09:00.` with `a plain "09:00" check would fail lesson 9.5's fixed run, whose reply says 9:00.`
4. `src/content/interview/questions-evals.yaml` lines 862 and 866–867: `The scenario still said FAIL.` becomes `The
   first version of the scenario check still said FAIL.`; `the agent was right and the checker was wrong.` becomes
   `the agent was right and the checker was wrong, so I made the check a pattern that accepts both.`
5. `src/content/interview/questions-agents.yaml` line 1337: `checker wanted 09:00.` becomes `first version of the
   checker wanted 09:00.`

From lesson 9.4 (supervisor 14 calls against 8):

6. `src/content/m09/l4.yaml` `interview.answer`, line 750: `the supervisor made twice the model calls, with 31% more
   output and 16% fewer input tokens` becomes `the supervisor made 14 model calls against 8, with 13% more output and
   26% fewer input tokens`.
7. `src/content/m09/module.yaml` line 46: `14 model calls against 7, 16% fewer input and 31% more output tokens`
   becomes `14 model calls against 8, 26% fewer input and 13% more output tokens`.
8. `src/content/m09/module.yaml` line 279: `14 model calls against 7` becomes `14 model calls against 8`; line 286:
   `16% fewer input tokens` becomes `26% fewer input tokens`.
9. `src/content/m15/l4.yaml` line 47: `the supervisor costs twice the model calls (14 against 7)` becomes `the
   supervisor costs 14 model calls against 8`.
10. `src/content/interview/questions-agents.yaml` line 605: `our supervisor made twice the model calls of a single
    agent` becomes `our supervisor made 14 model calls where a single agent made 8`; lines 1216–1218: `14 model
    calls against 7` becomes `14 model calls against 8`, `fell by 16%` becomes `fell by 26%`, `rose by 31%` becomes
    `rose by 13%`.

## 5. Other findings

- `tools/dev/requirements-course.txt` should list `langchain` and `langchain-ollama` (pins 1.7.1 and 1.2.0, with
  ollama 0.6.5), or the next restore breaks the five Module 9 examples again. The same restore dropped `fpdf2` and
  `uharfbuzz`, which `labs/data/pravah/tools/build_corpus.py` uses.
- The stored stderr of m06-l1/rerank, m06-l1/llm-rerank and m12-l4/ship-check holds the Hugging Face Hub's
  "unauthenticated requests" warning, so those runs contacted the Hub. With the models in the cache,
  `HF_HUB_OFFLINE=1` would keep them offline.
- Temperature 0 with seed 7 reproduced the model's calls exactly in three of the five re-runs (both m09-l2 tabs and
  m09-l5), but not in m09-l3 (its closing sentence) or m09-l4 (the one agent made an extra call on M9-07). The
  numbers in those two lessons are single samples.
