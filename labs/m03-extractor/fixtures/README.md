# Recorded model answers

`responses.jsonl` holds real answers from local models, recorded through `llmkit` and Ollama's native `/api/chat`.
The tests and `make replay` feed them back through the extractor, so the whole pipeline (rules, validation, the
repair loop, the unknown path, scoring) runs offline and gives the same numbers on every machine.

## What is in the file

| Prompt | Model | Emails | Answers | Field accuracy |
|---|---|---|---|---|
| extractor.v3 | `qwen3.5:4b` | all 57 scored emails (37 dev, 20 test) | 59 | 92.0% (dev 93.2%, test 89.7%) |
| extractor.v1 | `qwen3.5:4b` | the first 10 dev emails, EM-001 to EM-014 | 10 | 87.6% |
| extractor.v2 | `qwen3.5:4b` | the same 10 dev emails | 10 | 86.5% |
| extractor.v3 | `qwen3.5:0.8b` | the 20 test emails | 25 | 72.7% |

Each line is one answer:

| Key | Meaning |
|---|---|
| `key` | `prompt id\|model\|email id\|attempt`, for example `extractor.v3\|qwen3.5:4b\|EM-022\|2` (attempt 2 is the answer to a repair turn) |
| `text`, `stop` | the model's raw answer and llmkit's normalised stop reason |
| `input`, `output` | tokens as Ollama counts them (`prompt_eval_count`, `eval_count`) |
| `latency_ms` | wall time of the call |
| `model`, `params` | the Ollama tag and the generation parameters sent |
| `recorded`, `runtime` | the date and the Ollama version |
| `request_sha` | the first 16 hex digits of the SHA-256 of the canonical request: system text, messages, JSON Schema and parameters |

A replay refuses an answer whose `request_sha` does not match the request the current code builds, so editing a
prompt file, the examples, the schema or the repair message can never be scored with old answers.

## How they were made

- Course build sandbox, 25 December 2026: Ollama 0.40.25 on CPU (8 cores shared with other jobs, no GPU).
- `temperature` 0, `seed` 7, `max_output_tokens` 600, `num_ctx` 8192; `think` false (llmkit sends it when no effort
  is set); the exported `ServiceRequest` schema as `format`.
- The 59 `qwen3.5:4b` answers for extractor.v3 were recorded first. Their `request_sha` was added afterwards, on the
  same day, once a re-run of EM-001 and EM-022 (three answers, including a repair turn) with the current code
  returned byte-identical text and identical input token counts (3,439, 3,260 and 3,482).
- The v1, v2 and `qwen3.5:0.8b` answers were recorded with `make record`.
- A second live run of `qwen3.5:0.8b` on the 20 test emails gave the same per-email results (72.7%, no schema
  violations), as temperature 0 with a fixed seed should on one machine. Another CPU or a GPU can change answers.

## Latency is not comparable across runs here

The sandbox shares its CPU with other jobs, so latency measures the machine's load as much as the model. The v3
`qwen3.5:4b` run had a p50 of 34.8 s per email; the v1 and v2 runs, under heavier load, had 64.9 s and 123.1 s for
prompts with a third of the input tokens; two runs of `qwen3.5:0.8b` on the same 20 emails had a p50 of 10.6 s and
20.7 s. Compare latency only within one run, and measure your own machine with `make eval`.

## Recording more

```console
$ make record PROMPT=v4 SPLIT=dev                   # only missing or stale answers are requested
$ make record PROMPT=v3 SPLIT=test MODEL=qwen3.5:0.8b
```

A `--record` run appends; when a key appears twice, the later line wins, so an interrupted run resumes where it
stopped. No hosted model was recorded here: the build environment has no API keys.
