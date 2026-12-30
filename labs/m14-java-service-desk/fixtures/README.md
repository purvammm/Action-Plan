# Recorded model calls for lab 14

Two JSONL files of real Ollama responses, recorded in the course build sandbox on 29 December 2026 and replayed by
`OllamaReplayServer` (`solution/src/test/java/.../support/`), a stand-in for Ollama's `POST /api/chat` and
`POST /api/embed` that both frameworks reach through their own Ollama clients.

| File | Lines | What | Recorded with |
|---|---|---|---|
| `triage-recorded.jsonl` | 10 | The ten tickets of `RecordedTickets.IDS` under prompt `desk-triage.v1` | the Spring AI desk, 17:20 to 17:34 UTC |
| `desk-calls.jsonl` | 12 | Two answers (`desk-answer.v1`), three booking conversations of three calls each (`desk-booking.v1`, two for Spring AI and LangChain4j, one for the "already approved" message) and one query embedding | the integration tests in record mode, 19:13 to 19:36 UTC |

Every line holds `key`, `ticket_id` (triage only), `prompt_version`, `model`, `params`, `recorded_at` (UTC),
`recorded_with`, the canonical `request` and Ollama's full `response` (message, `done_reason`, durations,
`prompt_eval_count`, `eval_count`).

## Model and parameters

- Chat: `qwen3.5:4b` through Ollama 0.40.25 (CPU), temperature 0, seed 7, `num_predict` 200, thinking off
  (`think: false`). Triage sends the JSON Schema of `prompts/desk-triage.v1.schema.json` as Ollama's `format`.
- Embeddings: `embeddinggemma:300m`, with the model card's query prompt. Chunk and labelled-question vectors are not
  here: the desk reuses lab 5's recording (`labs/m05-pravah-mitra-v0/fixtures/embeddings.npz`), keyed by lab 5's
  embedding key, because it embeds exactly lab 5's inputs.
- Token use: triage 3,795 input and 440 output tokens (about 380 and 44 per ticket); the other calls 17,732 input and
  793 output tokens (a booking call carries 1,090 to 1,870 input tokens: the system prompt, two tool definitions and
  the conversation so far).
- Time per call, from Ollama's `total_duration`: triage 15 to 306 s, booking 20 to 165 s, answers 150 to 351 s. The
  sandbox shared 8 CPU cores with other build jobs (load average 12 to 18), so expect much less on a laptop.

## The key

A recording is found by a SHA-256 over the canonical request: the model, the think flag, the sampling options (an
empty list such as LangChain4j's `"stop": []` counts as absent, and `0`, `0.0` and `0.00` are one number), the
`format` schema, every message's role and text (and tool calls by name and arguments, without ids), and the tool
definitions sorted by name. Field order, keep-alive and how a client spells numbers do not count. So one triage
recording answers Spring AI and LangChain4j alike only when both send the same question: `TriageParityTest` counts
two uses of every recording, and fails with "no recording" if a prompt, the schema or an option changes.

## Recording again

Only after a deliberate change of a prompt, the schema, the model or its settings, with Ollama and both models
running (README, "Start the services"):

```bash
rm fixtures/triage-recorded.jsonl fixtures/desk-calls.jsonl
./verify.sh --record          # resumable: a stopped run keeps what it recorded and continues from there
```

Review the new lines in the pull request like code. Everything recorded is synthetic course data.
