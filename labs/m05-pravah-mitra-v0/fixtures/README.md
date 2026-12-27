# Recorded fixtures

Two recordings from real runs in the course build sandbox, so that `verify.sh` runs offline and gives the same
result on every machine. Both are keyed so that a changed input can never be scored with an old output.

## `embeddings.npz` and `embeddings.json`: 263 vectors

The 182 chunks (embedded with their contextual header), the 80 labelled questions and the adviser's "as of" probe
question, recorded on 25 December 2026. `embeddings.json` is the label.

| Field | Value |
|---|---|
| Model | `embeddinggemma:300m` through Ollama 0.40.25 (`/api/embed`, `truncate: false`) |
| Model digest | `85462619ee721b466c5927d109d4cb765861907d5417b9109caebc4e614679f1` |
| Dimensions | 768, unit length |
| Prompts | `title: <section heading> \| text: ` before chunks, `task: search result \| query: ` before questions |
| Storage | `keys` (SHA-256 of back end, model, digest, dimensions and the exact input) and `vectors` as float16 |

`mitra/embed.py` uses the file as a pre-filled cache. With the recorded digest nothing is embedded. With another
build of the model (another digest), every text the run needs is still in the file, so the run uses the recorded
vectors for all of them and says so; `--reembed` embeds everything with your model instead and keeps it in
`.cache/`. Vectors from two builds are never mixed in one index. Without Ollama the recorded vectors are used too.

## `answers.jsonl`: 96 model calls for 81 runs

Every answer of `mitra-answer.v1` (and its repair turns, `mitra-repair.v1`) for the 80 labelled questions, plus
RQ-036 asked a second time by a customer: one JSON line per call.

| Field | Meaning |
|---|---|
| `key` | `prompt id \| model \| question id \| session role \| attempt`, for example `mitra-answer.v1\|qwen3.5:4b\|RQ-009\|customer\|2` |
| `chunks` | the ids of the five chunks retrieved for the run, best first |
| `text`, `stop`, `input`, `output`, `latency_ms` | the model's raw reply, its stop reason, tokens in and out, and the time it took |
| `model`, `params`, `runtime` | `qwen3.5:4b` (digest `d8b0f5e9760cd1682034f292d7ef72ec46f432149be0df7574bf2d6e92e38c04`, Q4_K_M), `temperature` 0, `seed` 7, `max_output_tokens` 400 (800 after a cut-off answer), `num_ctx` 8192, thinking off; `ollama 0.40.25` |
| `recorded` | the date of the call |
| `request_sha` | the first 16 hex digits of a SHA-256 over the exact request: system prompt, messages with the retrieved chunks, the schema with its chunk ids, and the parameters |

A replay looks an answer up by its key, rebuilds its request from the chunks listed in `chunks` (their text, title,
version and date come from your corpus and your steps 1 and 2) and refuses the answer when `request_sha` differs:
a changed chunk, prompt, schema or parameter makes it stale instead of scoring an old answer against new text.
Retrieval is measured separately on what your search returns now. With the recorded vectors both agree; vectors
embedded on another machine (`--reembed`, or the course app's download, which has no `embeddings.npz`) can reorder
near-ties: on 27 December 2026, embedding the 263 texts again changed the top 5 of 6 runs and left recall@5 at
0.879, and those six answers were replayed with the chunks they were recorded with.

**How it was recorded.** `python -m mitra.evaluate --record fixtures/answers.jsonl --max-minutes 20`, repeated
until every run had an answer: each session appends after every call and skips what is already there, so an
interrupted session resumes where it stopped. 21 calls (RQ-001 to RQ-017) were recorded on 25 December 2026 on an
Intel Xeon Platinum 8488C, 8 logical CPUs; 75 calls on 27 December 2026 on an Intel Xeon Platinum 8259CL (4 cores,
8 logical CPUs) shared with other jobs at a load average of 4 to 14, the last 39 runs two at a time on one Ollama
server (`OLLAMA_NUM_PARALLEL=2`), which batches their decoding. Same model files and Ollama version on both days.

| Measured | 25 December (21 calls) | 27 December (75 calls) |
|---|---|---|
| Latency per call, p50 / p95 | 56 s / 72 s | 150 s / 451 s |

The 27 December figures are a busy shared machine, not a laptop: lesson 5.5 measured 32 to 84 seconds per question
with the same model. Over all 96 calls: 212,784 input and 15,373 output tokens; 2 answers were cut off at 400
tokens and retried with 800 (RQ-036 for the adviser, RQ-040), and 13 runs sent one repair turn (RQ-040's after its
retry).

## `chunks.json`: 182 chunk fingerprints

The id of every chunk the reference chunker makes and the first 16 hex digits of a SHA-256 over its heading and
text, written by `tools/record_chunks.py`. The step 1 tests compare your chunks with it and name the ones that
differ, so they work in the course app's download too, which has no `embeddings.npz`.

## Re-recording

Maintainers, after a change to the documents, the chunks, a prompt or the parameters: delete the lines of
`answers.jsonl` that changed (or the file) and run the recording command above with Ollama and PostgreSQL; run
`uv run python tools/record_chunks.py` after a chunking change and `python -m mitra.evaluate --record-embeddings`
to rewrite the embedding fixture from the run's vectors; then update `../expected-output.txt` and the numbers on the
lab page.
