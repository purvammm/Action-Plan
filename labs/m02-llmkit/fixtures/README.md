# Fixtures

Two kinds of recorded responses, both replayed offline by the tests with `httpx.MockTransport`:

| Folder | What it is | How it was made |
|---|---|---|
| `ollama/` | **Recorded calls**: real responses from a local model through Ollama's `/api/chat` | `tools/record_fixtures.py`, run against Ollama 0.40.25 with `qwen3.5:0.8b`, temperature 0, seed 7, on 25 December 2026. Each file names the model, options and date. |
| `openai/`, `anthropic/`, `gemini/` | **Shape fixtures from the API reference, not recorded calls**: response bodies and event streams written by hand to match each provider's documented format (Responses API, Messages API version 2026-10-21, `generateContent`) | Written for the course on 25 December 2026 from the official API references. They test that llmkit maps requests and parses responses correctly; they say nothing about model quality. |

Re-record the Ollama fixtures after upgrading Ollama or changing the model:

```console
$ uv run python tools/record_fixtures.py
```

Run the live tests (hosted back ends, your own keys in `.env`) with `./verify.sh --live`.
