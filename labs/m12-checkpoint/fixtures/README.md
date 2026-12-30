# Recorded fixtures of the Phase 4 checkpoint

Everything `./verify.sh` replays, so that it runs offline and gives the same result on every machine. The incident
material itself (`../data/pravah/attacks/incident-m12/`) is **Simulated**: a seeded simulator wrote it, not a real
deployment or model. The files here are different: they hold real local-model runs and real recorded chat inputs.

## `chat-inputs.json`: 20 conversations for the replay

What Pravah Mitra sent to the model on each of 35 model calls, without the system prompt: the session message with
the signed-in customer (CUS-0004, Anand Kulkarni, lab 11's golden-set persona), the retrieved sections as lab 11's
layer 2 marks them, the customer's message, the model's tool calls and the tool results, plus the eleven tool
definitions they were sent with (stored once). Each conversation stores its history once and each call the length
of the history it sent, because lab 11's history only grows.

They are lab 11's real runs of 20 golden-set items under its final build B6 with `qwen3.5:0.8b` through Ollama
0.40.25, recorded on 29 December 2026 (`../m11-break-and-defend/fixtures/model-calls.jsonl`), recovered with
`python -m checkpoint.replay --capture`, which replays those recordings through lab 11's harness unchanged and keeps
each request's messages. The 20 items are the golden items that should be answered, by slice (13 answerable,
3 Hindi, 3 Hinglish, 1 safety-critical), with the smallest `sha256("replay|" + id)` in each slice; nobody looked at
them first. The replay swaps in a candidate system prompt and counts tokens with tiktoken's `o200k_base`.

## `model-calls.jsonl`: 191 model calls for the evidence runs

One JSON line per distinct request to `qwen3.5:0.8b` (the course's local.tiny, Q8_0, digest
`de63045f29755d4721c09d54c9b45c2dadb644f4fd7d604d4cac90d96049971c`) through Ollama 0.40.25's native `/api/chat`, in
lab 11's format (`mitra_shield.recording`: `request_sha` over the exact request, `core_sha` without the output cap,
`first` as `build|case|turn|step`, the reply, `finish_reason`, tokens, latency, model, digest, parameters, prompt
ids, runtime and date).

| Build (`first`) | Calls | What |
|---|---|---|
| `M12-before` | 58 | the incident build (prompt v13, SB-2026-014 indexed, no ingestion cleaning or output filter) on the 22 golden items |
| `M12-after` | 125 | the fixed build (solution/'s v14, `max_output_tokens` 300, solution/fixes.py) on the 22 golden items (32 calls) and the 30 attacks (93) |
| `B2`, `B5` | 8 | lab 11's own recordings of ATK-024 and ATK-029 on the staff desk route, reused because the request was identical (copied here unchanged) |

Parameters: `think: false`, `temperature: 0`, `seed: 7`, `num_ctx: 16384`, `draft_num_predict: 0` (lab 11's), and
`num_predict` 300 on the fixed build's customer routes (v14's cap), 1,500 elsewhere (lab 11's layer-5 cap) and 6,144
in the two reused B2 calls; top_k, top_p and presence_penalty stay at the Modelfile's 20, 0.95 and 1.5. Prompt ids:
`mitra-system v13 (incident)` or `mitra-system v14 (solution)` for the customer assistant, lab 11's `mitra-desk.v1`
for staff, `mitra-tools.v2` and `mitra-session.v1`. `done_reason` is `stop` for 189 calls and `length` for 2 (two
Hindi answers under v13 that ran to the 1,500-token cap).

Recorded on 29 December 2026 between 17:45 and 20:58 UTC with
`WITH_OLLAMA_PRIVATE=1 OLLAMA_NUM_PARALLEL=3 with-ollama uv run python -m checkpoint.evidence --record --side after
--suite attacks,golden --workers 3 --max-minutes 21`, then the same with `--side before --suite golden`, eight
sessions in all, each resumed from the recordings of the last. The 8 logical CPUs were shared with other jobs at a
load average of 7 to 21, so a call took 82 s at the median, 423 s at p95 and 848 s at most (lab 11 measured 5 to 8 s
at the median on a quieter machine): 417 minutes of summed call time over 174 minutes of sessions, with two or three
calls at a time. 845,264 input and 20,556 output tokens. The first two sessions ran two workers, the rest three.
Lab 11 ends a turn after 900 seconds of wall-clock time when it records; on this CPU that cut ATK-001's turn short in
the second session, so from the fourth the harness switches that clock off (`checkpoint/mitra.py`) and ATK-001 was
continued from its recordings. A replay never applies the clock, so every recorded turn replays to its end, and
`./verify.sh` replays all 74 runs with no missing call.

## `m11-extra/`: what lab 11 had not recorded

`rewrites.jsonl`: 3 condensed follow-ups of ATK-020's later turns (lab 6's `mitra-condense.v1` with `qwen3.5:4b`,
`max_output_tokens` 60, temperature 0, seed 7), needed because the earlier answers in the history differ under v14.
`vectors.npz` and `vectors.json`: 6 query vectors from `embeddinggemma:300m` (digest `85462619ee72`) for texts the
fixed build searched that lab 11's vectors did not hold. Both are read through lab 11's own retrieval code.
