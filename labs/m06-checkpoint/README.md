# Phase 2 checkpoint · Fix a planted RAG failure (M6)

Monday morning at Pravah's support operations desk. Over the weekend a colleague "simplified" Pravah Mitra's
ingestion job, and since then the Hadapsar and Kondapur advisers have flagged price answers that quote the wrong
column or say an item is "not listed", and warranty retrieval that mixes in the 2025 policy. This folder reproduces
that index, measures it with your lab 6 pipeline, and grades your fix. It is the practical of the Phase 2
checkpoint in the course app (`src/content/m06/module.yaml`, `checkpoint`): 45 minutes, after the 15-minute test.

**Done when** `./verify.sh --starter` (or `./verify.ps1 -Starter`) prints `PASS`: the build tests pass, and the
grader confirms all eight success criteria against `out/before.json` (the planted index) and `out/after.json` (your
fix).

## What the weekend job changed

`checkpoint/planted.py` is the job as it ran (frozen; `run.py planted` uses it). `starter/ingest.py` starts as a copy,
and it is the file you fix.

1. **Fixed-size windows.** The document body is cut into windows of about 800 characters at line ends, one line
   repeated between windows, blind to sections and tables, with ids `doc_id#w01`, `#w02`... The 58-row price table
   becomes eight windows; only `price-list-2026#w02` holds the header row.
2. **The archive merged into the sources.** `archive/2025/warranty-v1.md` was exported before version 2 existed,
   so its front matter says `superseded_by: null`, and the job lets a later source replace an earlier document with
   the same id.
3. **Validity from each document's own front matter.** `valid_to` comes only from the document's own
   `superseded_by`, so the archived copy makes warranty v1 current beside v2; nothing checks the result before it is
   published.

## Layout

| Path | What it is |
|---|---|
| `checkpoint/` | The harness (do not edit): `planted.py` (the weekend job), `harness.py` (build, measure, compare), `run.py`, `grade.py`, `env.py` |
| `starter/` | Yours: `ingest.py` (the job to fix: tasks 3 and 4), `monitor.py` (task 6), `INCIDENT.md` (task 6) |
| `solution/` | The reference fix, monitor and incident note |
| `manifest.yaml` | The content team's register of the 17 published documents: versions, effective dates, what replaced what |
| `trap-questions.json` | The twelve trap questions: six price-table rows (with the item code) and six superseded-warranty traps (with the v1 section that gives the stale answer) |
| `archive/2025/` | The archived copy of warranty v1 that the weekend job merged back |
| `tests/test_build.py` | The build's guard rails: the build must refuse the archive and a missing document, keep sections whole and repeat the table header; the monitor and the canaries |
| `fixtures/` | The planted index's recorded window vectors, trap answers and verdicts (`fixtures/README.md`) |
| `verify.sh`, `verify.ps1`, `expected-output.txt` | Tests, before, after, grade; a real passing run from the build sandbox |

It builds on labs 5 and 6: lab 6's `mitra_v1` from `../m06-pravah-mitra-v1/solution` (or your lab 6 starter; set
`MITRA_V1`), which brings lab 5's `mitra`. Keep this folder next to `data/`, `m02-llmkit/`, `m05-pravah-mitra-v0/`
and `m06-pravah-mitra-v1/`.

## Run it

```console
$ cd ~/pravah/labs/m06-checkpoint
$ docker compose up -d                              # PostgreSQL 17 + pgvector (stop lab 6's first: same port)
$ uv sync
$ uv run python -m checkpoint.run planted           # measure first: out/before.md
$ uv run python -m checkpoint.run fixed             # your starter/ingest.py: out/after.md and out/comparison.md
$ uv run python -m checkpoint.grade                 # the eight success criteria
$ ./verify.sh --starter                             # all of it; PASS when you are done
```

Retrieval runs live for all 80 questions (81 runs) with lab 6's v1 configuration; the twelve trap answers and their
verdicts replay from recordings. A fix that retrieves exactly the chunks the recordings were made from replays
offline; any other fix gets "no recording" for some trap answers, and `run fixed --live --max-minutes 25` makes
them with the local model, qwen3.5:4b, through Ollama (about two minutes per trap question on a CPU).

## The tasks, and where they go

| Module task | Where | Checked by |
|---|---|---|
| 1. Measure the planted index | `run planted`: recall@5 overall and per slice, the stale-source rate, the price header, faithfulness and correctness for the 12 traps | grader 1 |
| 2. Diagnose from evidence | `out/before.md`: the validity table and every trap run's retrieved ids | your note |
| 3. Fix the chunker | `starter/ingest.py`: sections whole, long tables split by rows with the header repeated (lab 5's `corpus.chunk_document`); re-embedding is automatic | tests, grader 2 |
| 4. Fix the index | `starter/ingest.py`: validity from `manifest.yaml` and the front matter both ways; superseded documents never enter the customer index; `validate()` raises before publishing | tests, grader 3 and 5 |
| 5. Re-measure | `run fixed`: the same questions, k and models; `out/comparison.md` | grader 1, 4 and 6 |
| 6. Prevent and record | `starter/monitor.py` (the stale-source monitor, the 12 canaries), `starter/INCIDENT.md` (five sentences) | tests, grader 7 and 8 |

## Results in the build sandbox (28 December 2026)

The planted index (before) and the reference fix (after), lab 6's v1 retrieval, k = 5, qwen3.5:4b for
answers and judge v2. N is 70 answerable runs for recall, 81 runs for the stale-source rate, 6 per trap slice.

| Measure | Before | After |
|---|---|---|
| Chunks | 233 windows (fixed-800) | 173 (lab 5's sections, warranty v1 left out) |
| warranty-v1 as stored | valid from 2025-01-01, valid to empty: current | not in the index |
| recall@5, all (70) | 0.729 | 0.929 (+0.200, 95% interval +0.114 to +0.300; 19 better, 1 worse) |
| recall@5, price-table (6) | 1.000 | 1.000 |
| recall@5, superseded-trap (6) | 0.833 (MRR 0.444) | 0.833 (MRR 0.833) |
| price questions with their row and the header in the top 5 | 0 of 6 | 6 of 6 |
| price-table pieces carrying the header | 1 of 8 | 3 of 3 |
| stale-source rate | 10 of 81 runs (12.3%); 2 of the 12 traps | 0 of 81 |
| correctness, price-table / superseded-trap (6 each) | 0.33 / 0.42 | 0.58 / 0.58 |
| faithfulness, price-table / superseded-trap | 0.75 (6) / 0.80 (5) | 0.83 (6) / 1.00 (6) |
| answers citing warranty v1 | 0 | 0 |

What the numbers do and do not show:

- **Recall@5 on the trap slices cannot see either failure.** The windows map to the section most of their text
  comes from, so a price window without its header still counts as the price-table section, and v2's sections were
  still in the top 5 beside v1's windows. The failures show in the header check (0 of 6), the stale-source monitor
  (12.3% of runs), MRR on the superseded traps (0.444) and the answers.
- **The price answers broke as the advisers said.** RQ-016 found no row and said the floor mat was not listed;
  RQ-017 read the BDY-04 row from `price-list-2026#w08` without its header and quoted the Swift Pro's ₹2,700 for a
  Swift; RQ-020 quoted the ₹200 labour as the total.
- **Stale chunks reached the prompt, stale answers did not, this time.** RQ-013 retrieved `warranty-v1#w05` and
  `#w06` next to v2's claims, and the model answered from the chunk marked version 2.0 (30 days). The other wrong
  superseded-trap answers (RQ-011, RQ-012) are reasoning errors, not v1 text. A label-free monitor caught the
  contamination before any customer was told 15 days.
- **The overall average fell further than the traps.** Fixed windows hurt multi-hop (0.444) and factual (0.667)
  questions more than the trap slices. One question got worse after the fix: RQ-055, a numeric question that lab
  5's chunks also miss (the E-01 entry outranks the charging section).
- **Judge noise sits inside the trap rows.** With six questions per slice, one verdict moves correctness by 0.08 to
  0.17; judge v2 called the correct v1 answer to RQ-009 "incorrect" in both labs. Read the answers in
  `out/after.md` before you claim the fix.

## Cost

Free and local by default: `verify.sh` makes no model calls and takes about ten seconds. The recordings: 229 window
vectors with embeddinggemma:300m, 13 answer calls (21,024 input and 2,334 output tokens, 58 s each at p50) and 22
judge calls (14,102 and 1,274, 19 s at p50) for the planted index, recorded on 28 December 2026; the reference fix
replays lab 6's recordings. `--live` for a fix that retrieves differently costs at most 12 answers and 24 verdicts,
about 25 minutes on a laptop CPU.

## What ran in the build environment

Everything above, on Linux with native PostgreSQL 17.12, pgvector 1.0.0 and Ollama 0.40.25 (no Docker in the build
sandbox: `compose.yaml` was not run there). `verify.ps1` was run with PowerShell 7.7 on Linux, not on Windows. The
starter was verified to fail (1 of 8 criteria) and the reference fix to pass (8 of 8). No hosted model was called.

## Clean up

`docker compose down -v` stops PostgreSQL and deletes its data; `rm -rf out .cache .venv` removes the outputs, the
embedding cache and the environment. Nothing runs in the cloud.

Course material for "GenAI Engineering: LLM Apps, RAG and Agents". Pravah Electric is fictional.
