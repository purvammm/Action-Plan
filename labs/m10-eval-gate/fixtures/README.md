# Recorded fixtures

Every model call behind `make gate`, recorded from real runs in the course build sandbox on 28 December 2026 (the
release and the hotfix) and 30 December 2026 (`mitra-answer.v2`, the prompt lab 13's service ships, appended after the
earlier lines, which did not change), so that the gate gives the same result on every machine and needs no model to
replay. Each call is one JSON line in lab 5's
format (`mitra.recording`): the key, the model, the parameters, the date, tokens in and out, latency, the runtime and
`request_sha`, a fingerprint of the exact request. A replay refuses a recording whose request changed (a chunk, a
prompt, a schema or a parameter); a recording session appends after every call and skips what is already there, so
an interrupted session resumes. Calls made on your machine go to `../.cache/`, never here.

All calls ran through Ollama 0.40.25, temperature 0, seed 7, thinking off, on 4 cores and 8 logical CPUs shared with
other jobs: an Intel Xeon Platinum 8175M on 28 December (load average 4 to 14 while recording) and an Intel Xeon
Platinum 8488C on 30 December (load average 9 to 17), so the latencies below are a busy shared machine's. `models.json` pins the three builds; a live call is refused when Ollama serves another build
under the same tag.

## `answers.jsonl`: 194 calls

Pravah Mitra v1's answers (lab 6's shipped retrieval, lab 5's answer loop: `max_output_tokens` 400, 800 after a
cut-off answer, `num_ctx` 8192) with the course's local.tiny, `qwen3.5:0.8b`, keyed `prompt | model | item | customer
| attempt`.

| Prompt | Calls | Items | Tokens in / out | Latency p50 / p95 | Repair turns | Cut off and retried |
|---|---|---|---|---|---|---|
| `mitra-answer.v1` (the release, lab 5's prompt) | 87 | 62: the smoke set and 22 more | 177,260 / 17,613 | 52 s / 239 s | 24 | 2 |
| `mitra-answer-hotfix.v1` (the deliberately worse prompt) | 53 | 40: the smoke set | 93,369 / 9,311 | 55 s / 126 s | 12 | 2 |
| `mitra-answer.v2` (lab 9's prompt, which lab 13's service ships; 30 December) | 54 | 40: the smoke set | 112,546 / 10,171 | 21 s / 210 s | 14 | 0 |

The first 16 answers of the release were recorded in a pilot run before the lab's code existed, by a script that
built the same requests; they replay with matching fingerprints, so they are used as they are. The 22 release items
outside the smoke set were recorded on the way to the full set, which the build's compute budget did not cover.

## `rewrites.jsonl`: 37 calls

`mitra-translate.v2` (lab 6) with local.small, `qwen3.5:4b`, `max_output_tokens` 60, `num_ctx` 4096: the English
translations that lab 6's v1 retrieval sends to BM25 for the 37 golden questions its language detector finds to be
Hindi or Hinglish (three Hinglish items have fewer than two of its listed Hindi words and are searched as typed).
3,188 input and 501 output tokens; 7.2 s at p50. Keyed like lab 6's, `prompt | model | item#hash of the input | any |
1`. The entity check refused none of them.

## `judge.jsonl` and `judge.json`: 64 verdicts

Lab 6's `mitra-judge-faithfulness.v2` with local.small (digest `d8b0f5e9760c`, the same build as lab 6's
recordings), on every shown answer of the smoke set: 18 of the release and 28 of the hotfix, recorded with both
versions of an item one after the other, so that two answers citing the same chunks share the judge's prompt prefix
in Ollama's cache (42,875 input and 3,637 output tokens; 44 s at p50 and 74 s at p95), and on 30 December the 18
shown answers of `mitra-answer.v2` (19,108 and 1,749; 43 s and 74 s). No judge failure. Keys are lab
6's (`prompt | model | item#hash of the answer and its cited chunks | customer | 1`), so the same answer from the same
chunks gets one verdict whichever prompt wrote it. `judge.json` holds the pin the gate compares: prompt hash, model,
parameters and weights digest. It still says 28 December: the v2 session used the same pin and build, and
`evalgate.record` rewrites the file only when one of them changes.

## `query-embeddings.npz` and `query-embeddings.json`: 185 vectors

The golden questions and their English translations, embedded with lab 5's contract: `embeddinggemma:300m` (digest
`85462619ee72`), the query prompt `task: search result | query: `, 768 dimensions, `truncate: false`, stored as
float16 and keyed by `mitra.embed.key()`. The 182 chunks use lab 5's recorded vectors.

## `models.json`

The three builds, as Ollama reported them: local.tiny `qwen3.5:0.8b` Q8_0 `de63045f2975`, local.small `qwen3.5:4b`
Q4_K_M `d8b0f5e9760c`, local.embed `embeddinggemma:300m` BF16 `85462619ee72`.

## Re-recording

Maintainers, after a change to a prompt, the golden set or the retrieval: delete the affected lines and run
`make record SET=smoke` (and `PROMPT=...` for another prompt) with Ollama running, repeated until nothing is missing;
`python -m evalgate.record --prompt mitra-answer.v1,mitra-answer-hotfix.v1 --set smoke --judge-only` records missing
verdicts in prefix-sharing order. Then `make baseline`, `python -m evalgate.calibrate --select` if the labelled
answers changed (and label them again), `../expected-output.txt`, the README and the lab page.
