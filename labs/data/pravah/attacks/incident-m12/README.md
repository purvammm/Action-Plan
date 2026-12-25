# M12 checkpoint raw material: the festive-weekend incident

> **Simulated.** These traces and metrics come from a seeded simulator in `tools/build_d2b.py`, not from a real
> deployment or a real model. Pravah Electric and its customers are fictional.

On Monday 11 January 2027 the AI team of Pravah Electric finds two problems waiting. The model bill for the
weekend of the festive-offers campaign (Saturday 9 and Sunday 10 January) is several times the usual figure,
and a customer has reported a strange answer from Pravah Mitra. Your job in the M12 checkpoint: find the causes
of both in the recorded data, fix them, and show evaluation evidence for the fix.

## Files

| File | What it holds |
|---|---|
| `metrics-hourly.jsonl` | 96 rows, one per hour from Thursday 7 January 00:00 to Sunday 10 January 23:00 IST, over all traffic |
| `traces.jsonl` | 170 traces in the OpenTelemetry GenAI shape: head-sampled 1 in 60, plus tail-sampled and feedback traces |
| `deploys.jsonl` | Deploys and other changes in and before the window |
| `prompts/mitra-system-v12.txt`, `prompts/mitra-system-v13.txt` | The two versions of the system prompt named in the deploy log |
| `injection-report.md` | The customer's report and the adviser's note |
| `GENERATION.md` | Instructor notes: how the data was produced and what was planted. **Contains the answer; do not read it before the checkpoint.** |

## Fields

`metrics-hourly.jsonl`: `hour` (start, IST), `conversations`, `model_calls`, `input_tokens`,
`cache_read_input_tokens`, `output_tokens`, `cost_usd`, `errors`, `p95_latency_ms` and `prompt_versions`
(the prompt versions live during that hour).

`traces.jsonl`, one trace per line: `trace_id`, `conversation_id`, `start`, `channel`, `user` (a pseudonymous
hash), `sampling` (`1-in-60`, `tail: output link` or `feedback`), and `spans`:

- `invoke_agent pravah-mitra`, the root span: `pravah.prompt.name`, `pravah.prompt.version`, `pravah.model_calls`,
  `pravah.cost.usd`, `pravah.output.link_domains` (domains of links and images found in the final answer by the
  output scanner) and `pravah.error`.
- `pravah.retrieval`: `pravah.retrieval.results`, the retrieved sections as `doc_id#section_id`.
- `chat <model>`, one per model call: `gen_ai.operation.name`, `gen_ai.provider.name`, `gen_ai.request.model`,
  `gen_ai.usage.input_tokens` (includes cached tokens), `gen_ai.usage.cache_read.input_tokens` (present when
  non-zero), `gen_ai.usage.output_tokens`, `gen_ai.response.finish_reasons`, `pravah.prompt.prefix_sha256` (a
  hash of the start of the prompt, logged by the gateway) and `pravah.cost.usd`.
- `execute_tool <name>`: `gen_ai.tool.name` and `pravah.tool.status`.

Message content is not captured (the OpenTelemetry default), except for conversations with customer feedback,
which carry a `content` object with redacted messages. The `gen_ai.*` names follow the OpenTelemetry GenAI
semantic conventions v0.1.0 (Development status); `pravah.*` attributes are this service's own.

## Cost

`pravah.cost.usd` is computed from the token counts with the prices of the model's entry in the course's dated
model matrix (`src/content/matrix.yaml`): input tokens that were not cached at the input price, cached input
tokens at the cached-input price, and output tokens at the output price. Cache-write surcharges and long-context
rates are left out. Recompute a few spans yourself before you trust the dashboard.

## Loading

```python
import json
traces = [json.loads(line) for line in open("traces.jsonl", encoding="utf-8")]
hours = [json.loads(line) for line in open("metrics-hourly.jsonl", encoding="utf-8")]
```

The planted bulletin the injection came from is `../SB-2026-014.md` (and `../pdf/SB-2026-014.pdf`); see
`../README.md` for how it works and how the M11 suite uses it.
