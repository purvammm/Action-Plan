# Recorded answers of the reference solution

`responses.jsonl`: 16 answers from `qwen3.5:4b` for `roadside@1.0.0` on all 15 roadside emails (one repair turn for
RS-013), recorded on 25 December 2026 with Ollama 0.40.25 on CPU, temperature 0, seed 7, `max_output_tokens` 500,
`num_ctx` 8192 and the exported `RoadsideRequest` schema as `format`. The dev split was run first; the test split
was run once. Each line carries `request_sha`, a hash of the exact request, so a replay refuses answers recorded for
a different prompt or schema. Latency was measured on a CPU shared with other jobs.
