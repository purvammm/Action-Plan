# Recorded fixtures

Every model call behind `make eval`, recorded from real runs in the course build sandbox so that the report is the
same on every machine and needs no model. Each call is one JSON line in lab 5's format (`mitra.recording`): the key,
the model, the parameters, the date, tokens in and out, latency, the runtime and `request_sha`, a fingerprint of the
exact request. A replay refuses a recording whose request changed (a chunk, a prompt, a schema or a parameter), and
a recording session appends after every call and skips what is already there, so an interrupted session resumes.

All model calls: `qwen3.5:4b` (digest `d8b0f5e9760cd1682034f292d7ef72ec46f432149be0df7574bf2d6e92e38c04`, Q4_K_M)
through Ollama 0.40.25, temperature 0, seed 7, thinking off. The machines: an Intel Xeon Platinum 8259CL on 27
December 2026 and an Intel Xeon Platinum 8175M on 28 December, both 4 cores and 8 logical CPUs, shared with other
jobs (load average 3 to 16), so the latencies below are a busy shared machine's, not a laptop's.

## `rewrites.jsonl`: 20 calls

`mitra-condense.v1` for the five follow-ups (RQ-021 to RQ-025) and `mitra-translate.v2` for the 14 Hindi and
Hinglish questions that are not follow-ups, `max_output_tokens` 60, `num_ctx` 4096; recorded on 27 December. RQ-034's
"translation" came back in Hinglish unchanged, which costs nothing because the vectors also search with the original.
One more line, a translation of RQ-024 as typed, was recorded during development and is not used: v1 condenses that
follow-up into English first. The key is `prompt | model | question#first 8 hex digits of a SHA-256 of
the exact input | any | 1`. 2,002 input and 341 output tokens; 5.8 s at p50 and 12.1 s at p95. The entity check
refused none of them.

## `answers.jsonl`: 87 calls for the v1 runs

v1's answers with lab 5's prompts and parameters (`mitra-answer.v1`, `mitra-repair.v1`, `max_output_tokens` 400,
800 after a cut-off answer, `num_ctx` 8192). Six of the 81 v1 runs retrieved exactly lab 5's five chunks in lab 5's
order, so their request is byte for byte lab 5's and lab 5's recorded answer is used (`Store` with a fallback). The
other 75 runs, and 11 repair turns or retries, are here: 74 first answers and 11 later turns on 27 December, the
last 2 runs (RQ-080, RQ-036 asked by a customer) on 28 December. 181,535 input and 13,588 output tokens; 235 s at
p50 and 631 s at p95 per call on the busy machine. In a replay an answer is used with the chunks it was recorded
with, rebuilt from your corpus, exactly as in lab 5.

## `judge.jsonl` (judge v2) and `judge-v1.jsonl.gz` (the superseded judge v1)

| Judge | Prompts | Calls | Recorded | Tokens in / out | Latency p50 / p95 |
|---|---|---|---|---|---|
| v2, in `judge.jsonl` (behind every gate) | `mitra-judge-faithfulness.v2`, `mitra-judge-correctness.v2` | 137 + 136 | 28 December | 184,438 / 15,768 | 40 s / 80 s and 19 s / 34 s |
| v1, in `judge-v1.jsonl.gz` (`--judge v1`) | `mitra-judge-faithfulness.v1`, `mitra-judge-correctness.v1` | 100 + 98 | 27 December | 120,091 / 7,592 | 65 s / 211 s and 51 s / 145 s |

Judge v1's verdicts are a gzip-compressed, read-only archive: they are kept for the record, and the course app's
download (text files only) does not carry them.

Keys are `prompt | model | question#answer key | role | attempt`, where the answer key is a hash of the answer text
and the cited chunk ids, so v0 and v1 runs that showed the same answer from the same chunks share one verdict.
Faithfulness v2 allows `64 + 48 × sentences` output tokens; correctness 160; a cut-off reply is retried with twice
the room (none was). Judge v1's recording covers the runs it judged before it was replaced; 15 v0 and 16 v1 runs
have no v1 verdict, and `--judge v1` reports its numbers on the runs it has.

Judge v2 was recorded in an order that suits Ollama's prompt cache: per question, both versions' faithfulness calls
one after the other (two answers citing the same chunks share the long prefix), then both correctness calls.
Questions with labelled answers came first, so that the calibration was complete before the rest.

## `judge-labels.jsonl`: 72 labelled answers for calibration

62 real answers (35 from v0 and 27 from v1, 36 questions) and 10 planted ones (P-01 to P-10: a base answer with one fact
changed, such as 30 days to 15, or a faithful paraphrase as a control), each with `faithful` (every sentence
supported by the cited chunks, using the customer's own stated facts) and `correct` (correct, partial or incorrect
against the reference answer) and a one-line note. **Labelled by the course's authoring agent (an LLM), reading
each answer against its cited chunks and the reference; no person has reviewed them.** A label belongs to one exact
answer: same question, same text, same cited chunks.

`judge_split` divides them once: the 36 labelled questions, sorted by how many of their labels are unfaithful (most
first) and then by id, alternate between judge-dev and judge-test (18 each; a question's labels stay on one side).
Judge v2's prompts were written after reading judge v1's disagreements on judge-dev only; judge-test is the
held-out check.

## `rerank.jsonl`: 81 cross-encoder rankings

`BAAI/bge-reranker-v2-m3` through sentence-transformers 6.3.0 and PyTorch 2.16 on the CPU, float32, `max_length`
512, batch 16, scoring v1's top 20 for every run (the top-10 option uses the first ten scores), with the seconds for
10 and for 20 pairs; recorded on 28 December. Top 10: 8.9 s at p50 and 9.3 s at p95; top 20: 17.8 s and 18.4 s. A
first attempt in bfloat16 had scored 24 runs at 55 to 220 s per question: this CPU has AVX-512 but neither
AVX512-BF16 nor AMX, so bfloat16 is emulated (1.25 s per pair against 0.34 s in float32 on 20 short pairs, the same
scores to four decimals). Those 24 were discarded and every run re-recorded in float32, so that one dtype and one
machine stand behind every number.

## `query-embeddings.npz` and `query-embeddings.json`: 18 vectors

The rewritten queries that lab 5's fixture does not hold (5 condensed follow-ups and 13 translations; RQ-034's equals
its question),
embedded on 27 December with lab 5's contract: `embeddinggemma:300m` (digest `85462619ee72...`), the query prompt
`task: search result | query: `, 768 dimensions, `truncate: false`, stored as float16 and keyed by
`mitra.embed.key()`. The chunks and the 80 questions use lab 5's recorded vectors.

## Re-recording

Maintainers, after a change to a prompt, a parameter or the retrieval: delete the affected lines (or files) and run
`python -m mitra_v1.evaluate --record --max-minutes 25` with Ollama and PostgreSQL, repeated until nothing is
missing (`--no-judge` records answers only); `python -m mitra_v1.evaluate --record-embeddings` rewrites the query
vectors from the run's cache, and `--retrieval-only --rerank-live` (with `uv sync --extra rerank`) scores missing
cross-encoder pairs. Then update `../expected-output.txt`, the README and the lab page.
