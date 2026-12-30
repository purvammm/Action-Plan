# Lab 2 · One client, four back ends (`llmkit`, project P1)

You build `llmkit`, the provider-neutral Python client that every later lab uses: one interface over OpenAI
(Responses API), Anthropic (Messages API), Gemini (`generateContent`) and Ollama, with streaming, retries that
honour `Retry-After`, timeouts, a daily token budget and a JSONL cost log.

The lab page in the course app has the full walkthrough. This file is the short version.

## Layout

| Path | What it is |
|---|---|
| `starter/src/llmkit/` | The package with six numbered steps left for you (`raise NotImplementedError("Step N: ...")`) |
| `solution/src/llmkit/` | The reference implementation; later labs depend on it (`llmkit = { path = "../m02-llmkit/solution", editable = true }`) |
| `tests/` | One pytest suite for both: contracts per back end, resilience, budget and cost, live local model, optional hosted |
| `fixtures/` | Recorded Ollama responses, and shape fixtures for the hosted APIs (see `fixtures/README.md`) |
| `prices.json` | Dated price table (USD per 1M tokens) that turns tokens into money; update it from the providers' pages |
| `tools/` | `record_fixtures.py` (re-record Ollama fixtures), `make_prices.py` (prices from the course matrix), `make_starter.py` |
| `verify.sh`, `verify.ps1` | Run the suite; print `PASS` or `FAIL` |

## Run it

```console
$ ollama pull qwen3.5:0.8b          # the small local model the tests call
$ ./verify.sh                       # reference solution: PASS
$ ./verify.sh --starter             # your starter: FAIL until you finish the six steps
$ ./verify.sh --live                # adds one tiny call per hosted provider with a key in .env
```

The offline suite needs no API key and no internet: hosted back ends are tested against fixtures, and the local
model runs through Ollama. A full `--live` run sends about 40 input and 16 output tokens per provider.

## Public API (for later labs)

```python
from llmkit import Client, LLMRequest, Message, Budget, PriceTable

client = Client(["ollama:qwen3.5:4b", "gemini:gemini-3.5-flash-lite"],   # ordered fallback chain
                budget=Budget(daily_tokens=200_000, path="budget.json"),
                prices="prices.json", cost_log="costs.jsonl")
res = client.complete("What does E-17 mean?", system="You are Pravah Mitra.", max_output_tokens=200)
res.text, res.stop, res.usage, res.cost_usd, res.request_id, res.warnings
for delta in (h := client.stream("Hello")):                               # text as it arrives
    print(delta, end="")
h.result.usage
client.complete_json("...", MyPydanticModel).data                       # validated object or SchemaError
```

`system` carries the rules, and each adapter puts them where that API keeps reusable rules: the first `developer`
input item at OpenAI (never top-level `instructions`, which GPT-6.2 and later append after the input and bill
uncached even on a cache hit), `system` at Anthropic, `systemInstruction` at Gemini and one leading `system` message
at Ollama. Developer messages in `messages` follow the rules item at OpenAI and join the rules elsewhere.

`Result.stop` is one of `complete`, `truncated`, `refused`, `tool_call`, `error`; `Result.usage` counts `input`
(including cached and cache-write tokens), `cached_input`, `cache_write`, `output` (including reasoning) and
`reasoning`. Parameters a model rejects or ignores are never sent: by default they are dropped with a warning on
the result (`on_unsupported="error"` raises instead). Capabilities live in `capabilities.py`, dated.

Course material for "GenAI Engineering: LLM Apps, RAG and Agents". Pravah Electric is fictional.
