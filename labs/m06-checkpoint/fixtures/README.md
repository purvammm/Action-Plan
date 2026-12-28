# Recorded fixtures

The planted index's model calls, recorded in the course build sandbox on 28 December 2026 so that the checkpoint
measures the "before" state offline. The "after" state of the reference fix needs no recording of its own: its
chunks are lab 5's, its retrieval is lab 6's v1, so every request is byte for byte one that labs 5 and 6 recorded,
and the harness finds it there (`checkpoint/harness.py`, `ChainStore`). A recording counts only for an identical
request (`request_sha`), never for a similar one.

## `embeddings.npz` and `embeddings.json`: 229 vectors

The planted index's fixed-size windows: 233 windows of about 800 characters and 229 distinct texts, because four
windows of the Swift manual are word for word the same as four of the Swift Pro manual (the shared monsoon,
troubleshooting and charging passages), and the window does not carry the document's name. `embeddinggemma:300m` (digest `85462619ee72...`) through Ollama 0.40.25's
`/api/embed` with `truncate: false`, the document prompt `title: none | text: ` (the weekend job dropped the section
headings and lab 5's contextual header), 768 dimensions, stored as float16 and keyed by `mitra.embed.key()`. The
questions and their rewrites use the vectors recorded in labs 5 and 6.

## `answers.jsonl`: 13 calls for the 12 trap runs

Lab 5's prompts and parameters (`mitra-answer.v1`, repair turn `mitra-repair.v1`), `qwen3.5:4b` (digest
`d8b0f5e9760c...`), temperature 0, seed 7, `max_output_tokens` 400, `num_ctx` 8192, thinking off, over the five
chunks that lab 6's v1 retrieval returned from the planted index. RQ-009 failed its quote check twice and shows the
hand-over message. 21,024 input and 2,334 output tokens; 58 s at p50 and 69 s at p95 per call on an Intel Xeon
Platinum 8175M (4 cores, 8 logical CPUs) shared with other jobs.

## `judge.jsonl`: 22 calls

Lab 6's judge v2 (`mitra-judge-faithfulness.v2`, `mitra-judge-correctness.v2`), same model and settings, for the
eleven shown answers; the hand-over is scored in code. 14,102 input and 1,274 output tokens; 19 s at p50 and 33 s
at p95.

## Re-recording

Maintainers, after a change to the planted job, the corpus or a prompt: delete the files and run
`python -m checkpoint.run planted --record --max-minutes 25` with Ollama and PostgreSQL (it embeds the windows,
records the answers and verdicts, and writes `embeddings.npz`), then update `../expected-output.txt`, the README and,
if a number moved, `solution/INCIDENT.md`.
