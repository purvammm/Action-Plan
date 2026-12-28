# Lab 6 · Pravah Mitra v1 (project P2)

Pravah Mitra v1 adds hybrid search, query rewriting and a measured cross-encoder option to lab 5's v0, and measures
retrieval and generation before and after on the 80 labelled questions. Everything else stays lab 5's: the same
182 chunks, the same embeddings and their cache, the same pgvector table with row-level security, the same k of 5,
the same grounded prompt with checked citations and the same generation model and parameters. Every difference
between v0 and v1 therefore comes from retrieval.

**Done when** `make eval` (or `./verify.sh`, `./verify.ps1`) prints `PASS`: recall@5 and faithfulness are both
higher for v1 than for v0 on the 80-question set, no customer run retrieved a staff-only or superseded chunk, every
shown citation verifies, and the comparison report is written to `out/report.md` and `out/report.json`.

## Layout

| Path | What it is |
|---|---|
| `solution/mitra_v1/` | The reference package: `lexical.py` (BM25), `hybrid.py` (fusion, the identifier router), `rewrite.py` (condensing, language detection, translation, the entity check), `retrieve.py` (the v1 retriever over lab 5's table), `rerank.py` (the cross-encoder option), `judge.py` (faithfulness, correctness, key facts), `stats.py` (paired bootstrap, kappa), `evaluate.py` (the harness), `report.py` (the comparison report), `pipeline.py`, `vectors.py`, `recording.py`, `prompts.py`, `measure.py`, `config.py` |
| `starter/mitra_v1/` | The same package with eight functions in five steps left for you (`raise NotImplementedError("Step N: ...")`); `tools/make_starter.py` builds it from the solution |
| `prompts/` | `mitra-condense.v1`, `mitra-translate.v2`, `mitra-judge-faithfulness.v2` and `mitra-judge-correctness.v2` (with the superseded judge `.v1` files); the course's prompt library shows the same text. Generation uses lab 5's prompts, unchanged |
| `split.json` | The dev/test split of the 80 questions, defined once before any tuning |
| `tests/` | 38 offline tests named by step; no model calls; the permission test needs PostgreSQL |
| `fixtures/` | Recorded rewrites, v1 answers, judge v2's verdicts (judge v1's in a gzip archive), cross-encoder scores, the rewritten queries' vectors and the judge's calibration labels; `fixtures/README.md` says how each was made |
| `Makefile` | `make eval` (the report), `make retrieval`, `make test`, `make verify`, `make live`, `make rerank`, `make clean`; `PKG=starter` for yours |
| `compose.yaml` | PostgreSQL 17 with pgvector 1.0.0 on 127.0.0.1, and an optional Ollama |
| `verify.sh`, `verify.ps1`, `expected-output.txt` | The tests, then the evaluation; a real passing run from the build sandbox |
| `pyproject.toml`, `uv.lock`, `.env.example` | Locked dependencies; the optional `rerank` extra adds sentence-transformers and a CPU build of PyTorch |

Lab 6 builds on lab 5 by importing its `mitra` package (chunks, embeddings, store, grounded answers, citation
checks, metrics) from `../m05-pravah-mitra-v0/solution`, or from your own `../m05-pravah-mitra-v0/starter` once
lab 5 passes; set `MITRA_V0` to choose another folder. Lab 5's recorded answers are v0 here, and lab 5's recorded
vectors serve both versions. Keep this folder next to `data/`, `m02-llmkit/` and `m05-pravah-mitra-v0/`.

## Run it

Windows 11: the Ubuntu (WSL 2) terminal, Docker Desktop with the WSL 2 back end, code in `~/pravah`. macOS and
Linux: any terminal with Docker.

```console
$ cd ~/pravah/labs/m06-pravah-mitra-v1
$ docker compose up -d            # PostgreSQL 17 + pgvector on 127.0.0.1:5432 (stop lab 5's first)
$ uv sync
$ make eval                       # the reference solution: every recording replayed, PASS in about 6 s
$ make verify PKG=starter         # your version: FAIL until the five steps are done
```

Working inside the package (from `solution/` or `starter/`):

```console
$ uv run python -m mitra_v1.evaluate --retrieval-only           # every configuration on dev, test and all
$ uv run python -m mitra_v1.evaluate --only RQ-021,RQ-044       # a few questions (no PASS or FAIL)
$ uv run python -m mitra_v1.evaluate --judge v1                 # the superseded judge, replayed (in a clone)
$ uv run python -m mitra_v1.evaluate --live --max-minutes 25    # answers and verdicts again, resumable
$ uv sync --extra rerank && uv run --extra rerank python -m mitra_v1.evaluate --retrieval-only --rerank-live
```

`--live` writes to `out/` (`answers-v0.jsonl`, `answers.jsonl`, `rewrites.jsonl`, `judge.jsonl`) and reuses what is
already there, so a session stopped by `--max-minutes` resumes where it stopped. `LIVE_MODEL` in `.env` picks the
answer model; rewrites and the judge always use the local model, so their numbers stay comparable.

## The five steps

| Step | Function | What it decides |
|---|---|---|
| 1a | `lexical.BM25.compute_idf` | Okapi IDF with a floor for terms in more than half the chunks (0.25 × the mean IDF), as `rank-bm25` does |
| 1b | `lexical.BM25.scores` | One BM25 score per chunk (k1 1.5, b 0.75); a repeated query token counts each time |
| 2a | `hybrid.weighted` | `alpha × minmax(dense) + (1 − alpha) × minmax(lexical)`, over the same chunks in the same order |
| 2b | `hybrid.rrf` | Reciprocal rank fusion, `1 / (k + rank)` summed over the lists, ties broken by id |
| 3a | `rewrite.added_entities` | The codes, scooter models, centres and brands a rewrite adds; a rewrite that adds one is refused |
| 3b | `rewrite.plan_query` | What a run searches with: the condensed follow-up, and for Hindi or Hinglish the English translation for BM25 with both texts for the vectors; generation always sees the customer's words |
| 4 | `judge.faithfulness_score` | The share of an answer's sentences the judge marked supported; nothing to check is `None`, never 0 or 1 |
| 5 | `stats.paired_bootstrap` | The mean paired difference with a 95% percentile interval (2,000 resamples, seed 0) |

The tests in `tests/test_stepN_*.py` check each step alone; the evaluation then checks them together, and every
recorded rewrite, answer and verdict replays only when your code rebuilds the exact request it was recorded with.

## What v1 does

1. **Two legs over the same rows.** The dense leg is lab 5's pgvector search. The lexical leg is BM25 over exactly
   the chunk ids that PostgreSQL returns for the session's role and the request's date, so a staff-only bulletin
   never contributes a score, or even a document frequency, to a customer's search (`tests/test_retrieval_permissions.py`).
2. **Weighted fusion, alpha 0.8.** Min-max over every readable chunk (167 for a customer, 173 for an adviser), then
   `0.8 × dense + 0.2 × BM25`, ties broken by chunk id. Over each leg's top 50 instead, recall is the same.
3. **Rewrites only where a trigger says so.** Follow-ups (a history exists) are condensed into one standalone
   question; Hindi (Devanagari) and Hinglish (two or more listed Roman Hindi words), detected in code, are translated
   to English for BM25 while the vectors search with both texts. Every rewrite is checked for added codes, models,
   centres and brands, and the customer's own words go to generation unchanged.
4. **The options are measured, not shipped.** The identifier router pins `error-code-reference#e-NN` for a code in
   the question; the cross-encoder reorders v1's top 10 or 20. The report prints both.
5. **Generation metrics with a calibrated local judge.** Faithfulness: the judge reads the customer's message, the
   chunks the shown answer cites (sorted by id) and the answer split into sentences, and copies the deciding words
   before each verdict. Correctness: the judge compares the answer with the reference answer, never the chunks.
   Declines and the hand-over message are scored in code. Key facts: the reference's amounts with units, found in
   the answer or not. The judge is calibrated against 72 labelled answers (below).

## Results in the build sandbox (27 and 28 December 2026)

Linux, Python 3.13.13, PostgreSQL 17.12 with pgvector 1.0.0, Ollama 0.40.25, run natively because the sandbox has no
Docker. Recall is over the 70 answerable questions (dev 35, test 35); the paired intervals are 95% bootstrap
intervals over questions. `expected-output.txt` and `out/report.md` hold everything.

| Retrieval configuration | R@5 dev | R@5 test | R@5 all | MRR@5 | nDCG@5 |
|---|---|---|---|---|---|
| v0: vectors (lab 5) | 0.871 | 0.886 | 0.879 | 0.840 | 0.829 |
| + BM25, weighted fusion 0.8 | 0.871 | 0.914 | 0.893 | 0.839 | 0.836 |
| + condense follow-ups | 0.900 | 0.943 | 0.921 | 0.871 | 0.861 |
| **v1: + translate Hindi and Hinglish for BM25** | **0.900** | **0.957** | **0.929** | **0.888** | **0.869** |
| v1 + identifier router (option) | 0.900 | 0.943 | 0.921 | 0.860 | 0.858 |
| v1 + cross-encoder over the top 10 (option) | 0.871 | 0.900 | 0.886 | 0.817 | 0.824 |
| v1 + cross-encoder over the top 20 (option) | 0.871 | 0.886 | 0.879 | 0.802 | 0.814 |
| vectors + condense + translate, no BM25 | 0.900 | 0.957 | 0.929 | 0.860 | 0.850 |
| equal-weight RRF (k 60), no rewrites | 0.814 | 0.886 | 0.850 | 0.768 | 0.772 |
| BM25 only | 0.786 | 0.771 | 0.779 | 0.644 | 0.662 |

| v0 against v1, paired | n | v0 | v1 | v1 − v0 [95% interval] |
|---|---|---|---|---|
| recall@5 | 70 | 0.879 | 0.929 | +0.050 [+0.007, +0.100]; 4 questions better, none worse |
| MRR@5 | 70 | 0.840 | 0.888 | +0.048 [−0.007, +0.106] |
| faithfulness (judge v2) | 70 / 70 shown | 0.852 | 0.854 | −0.006 [−0.078, +0.063] over the 67 runs both showed |
| correctness (judge v2) | 81 | 0.568 | 0.636 | +0.068 [−0.006, +0.142] |
| declines on the 11 runs that must decline | 11 | 6 | 8 | answerable runs declined or withheld: 5 → 3 |

Which stages helped, plainly:

- **The rewrites did most of the work.** Condensing gained RQ-023 and RQ-024, and translating RQ-044's Hindi for
  BM25 found one of its two sections. Follow-ups went from 0.20 to 0.80 recall@5 and from 0.20 to 0.70 correctness
  (5 questions).
- **BM25 helped ranking more than recall.** Alone it gained one question, RQ-022, whose "pillion" matched the
  tyre-pressure table (a test question; dev stayed at 0.871). With the rewrites in place, vectors without BM25 reach
  the same 0.929, because the condensed RQ-022 finds the table too; BM25 then raises MRR from 0.860 to 0.888.
- **The weight came from the dev split.** Every alpha from 0.4 to 1.0 gave 0.900 dev recall@5; dev MRR@5 peaked at
  0.8 (0.857), so v1 ships 0.8, not lesson 6.1's 0.7 (dev MRR 0.838). Test was not used to choose.
- **The router and the cross-encoder lowered recall**, as in lesson 6.1. The router lost one question: for the
  adviser's RQ-036 it pinned `error-code-reference#e-22` and pushed a bulletin section the labels require out of the
  top 5. The cross-encoder took 9 s per question for the top 10 and 18 s for the top 20 at p50 on this CPU and
  lowered recall@5 to 0.886 and 0.879: it lost RQ-012, RQ-023, RQ-044, RQ-050 and RQ-051 and gained RQ-037. With
  0.979 of the must-cite sections already in v1's top 20 and 0.929 in its top 5, the most any reranker could add was
  5 points, and its idea of relevance differs from the labels.
- **Faithfulness did not measurably change.** 0.852 to 0.854 passes the gate by 0.002; the paired interval runs from
  −0.078 to +0.063. v1 changed the context, not the generator, and the judge agrees with the labels on 78% of
  answers. The labels alone point the same way as correctness: on the 36 questions labelled in both versions, 27 of
  35 v0 answers and 28 of 33 v1 answers are faithful, and 26 against 29 runs correct.

What the numbers do and do not show:

- **The gate's faithfulness "improvement" is noise.** The syllabus asks for both metrics to improve; this run meets
  it on the point estimates, and the interval says a rerun with another judge or seed could reverse it. Read the
  correctness and follow-up rows for the real effect of v1.
- **The first judge reversed the conclusion.** Judge v1 (a reason, then one true or false per sentence, no customer
  message) said faithfulness fell from 0.761 to 0.707. Against the labels it agreed on 66% of answers (kappa 0.32)
  and failed 40% of good ones, for example marking "₹750 + ₹150 = ₹900" unsupported and calling a ₹0 labour charge a
  contradiction of "no fitting charge". Judge v2 was written after reading judge v1's errors on the judge-dev
  questions only; on the held-out judge-test questions it agrees on 77% (kappa 0.44, against 64% and 0.31 for v1).
  `--judge v1` replays the old verdicts.
- **The correctness judge is weak.** 60% agreement, kappa 0.25: it calls complete answers "partial" when the
  reference has details the question did not ask for. Treat correctness as a direction, and read the verdicts.
- **The labels are not human labels.** The 72 calibration labels were written by the course's authoring agent
  (an LLM) reading each answer against its cited chunks and the reference; no person has reviewed them. Lab 10
  measures judges against human labels.
- **Test is not untouched.** Lessons 6.1 and 6.2 measured fusion and rewrites on all 80 questions; the lab chose only
  the fusion weight, on dev. Multi-hop faithfulness fell from 0.77 to 0.40: v1's answers cited fewer of the chunks
  they used (the judge counts an uncited fact as unsupported), and the judge misread two of them.

## Cost

Free and local by default: `make eval` makes no model calls. It replays 20 rewrites, 87 v1 answer calls (lab 5's
96 calls are v0), 471 judge calls (273 by judge v2, 198 by the superseded v1) and 81 cross-encoder rankings.
`--live` repeats about 476 calls (v0 and v1 answers, rewrites, judge v2), about 580,000 input and 45,000 output
tokens; in the build sandbox that was 6.7 hours of answer calls on a busy shared CPU and 2.5 hours of judge calls,
so plan on six to nine hours on a laptop, in 25-minute sessions. With a hosted low-tier model for the answers
(`LIVE_MODEL`), the answer calls (about 400,000 input and 30,000 output tokens) cost a few US cents to about 20 US
cents at the low-tier prices in `../m02-llmkit/prices.json` (checked 25 December 2026); the judge and the rewrites
stay local. Live runs use llmkit's daily token budget (`MITRA_DAILY_TOKENS`, default 1,500,000, in
`.cache/budget.json`) and cost log (`out/costs.jsonl`). Send only this synthetic Pravah text to a hosted model.

## What ran in the build environment

Everything above ran in the course build sandbox on Linux with native PostgreSQL 17.12, pgvector 1.0.0 and Ollama
0.40.25, because it has no Docker: `compose.yaml` was written for you but not run there. `verify.ps1` was run with
PowerShell 7.7 on Linux, not on Windows. The live paths ran for real with the local models: they recorded every
fixture. The cross-encoder ran with sentence-transformers 6.3.0 and PyTorch 2.16 on the CPU. No hosted model was
called (there are no keys in the sandbox). The course app's download carries text files only, so it has no recorded
vectors, no judge v1 archive and no `uv.lock`; that path was rehearsed by embedding all 280 texts again (about a
minute): recall@5 stayed 0.879 against 0.929, every answer and verdict replayed, and the run passed.

## Clean up

`docker compose down -v` stops PostgreSQL and deletes its data. `make clean` (or `rm -rf out .cache`) removes the
outputs, your embedding cache and the token budget; `rm -rf .venv` the environment. The cross-encoder's 2.3 GB of
weights live in your Hugging Face cache (`~/.cache/huggingface`); delete `models--BAAI--bge-reranker-v2-m3` there
if you do not need it. Keep both Ollama models for the checkpoint and M10. Nothing runs in the cloud; if you put an
API key in `.env` for `--live`, delete it when you are done.

## Facts relied on

| Fact | Source | Checked | Status |
|---|---|---|---|
| BM25 Okapi with k1 1.5, b 0.75 and an IDF floor of epsilon 0.25 × the mean IDF, as in `rank-bm25` 0.2.2's `BM25Okapi` | the package source, checked against it in `tests/test_step1_bm25.py` | 2026-12-27 | sandbox |
| `CrossEncoder(model, max_length=...)` scores (query, passage) pairs; bge-reranker-v2-m3 is a multilingual cross-encoder | `m06.st.crossencoder`, `m06.bge_reranker` in `src/content/m06/facts.yaml` | 2026-12-25 | verified |
| On an Intel Xeon Platinum 8175M (AVX-512 without AVX512-BF16 or AMX), bfloat16 took 1.25 s per pair and float32 0.34 s for 20 short pairs, with the same scores to four decimals | PyTorch 2.16 CPU in the build sandbox | 2026-12-28 | sandbox |
| Ollama reuses the cached prompt prefix of a slot: a repeated 1,883-token judge prompt took 0.3 s of prompt evaluation against 57.6 s the first time | Ollama 0.40.25 in the build sandbox | 2026-12-27 | sandbox |
| Ragas-style faithfulness, context precision and recall, and answer relevance definitions | `m06.ragas.*` in `src/content/m06/facts.yaml` | 2026-12-25 | verified |

Course material for "GenAI Engineering: LLM Apps, RAG and Agents". Pravah Electric is fictional.
