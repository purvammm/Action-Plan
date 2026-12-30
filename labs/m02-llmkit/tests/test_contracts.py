"""Contract tests: each adapter maps the canonical request to its wire format and parses its responses.
Hosted back ends use shape fixtures from the API references; Ollama uses recorded real responses."""
from __future__ import annotations

import httpx
import pytest

from llmkit import LLMRequest, Message, UnsupportedParameter
from conftest import fixture_json, fixture_text, json_response, mock_client, sse_response

REQ = LLMRequest(system="You are Pravah Mitra.", max_output_tokens=200, temperature=0.2, seed=7, effort="low",
                 messages=[Message(role="developer", content="Answer in English."),
                           Message(role="user", content="What does E-17 mean?")])


# Step 1 of the lab: Ollama ---------------------------------------------------------------------------------
def test_ollama_maps_developer_to_system_and_options():
    client, rec, _ = mock_client("ollama:qwen3.5:0.8b", json_response(fixture_json("ollama/chat-complete.json")["response"]))
    client.complete(REQ)
    body = rec.body()
    assert rec.requests[0].url.path == "/api/chat"
    assert [m["role"] for m in body["messages"]] == ["system", "user"]          # developer folded into system
    assert "Answer in English." in body["messages"][0]["content"]
    assert body["options"] == {"num_predict": 200, "temperature": 0.2, "seed": 7}
    assert body["think"] is True and body["stream"] is False


def test_ollama_parses_recorded_response():
    rec = fixture_json("ollama/chat-complete.json")
    client, _, _ = mock_client("ollama:qwen3.5:0.8b", json_response(rec["response"]))
    res = client.complete("What does E-17 mean?")
    assert res.stop == "complete" and res.raw_stop == "stop"
    assert res.text == rec["response"]["message"]["content"]
    assert res.usage.input == rec["response"]["prompt_eval_count"] and res.usage.output == rec["response"]["eval_count"]


def test_ollama_truncation_is_reported():
    client, _, _ = mock_client("ollama:qwen3.5:0.8b", json_response(fixture_json("ollama/chat-truncated.json")["response"]))
    assert client.complete("x").stop == "truncated"


# Step 2 of the lab: Anthropic ------------------------------------------------------------------------------
def test_anthropic_request_shape_and_dropped_sampling():
    client, rec, _ = mock_client("anthropic:claude-sonnet-5-6", json_response(fixture_json("anthropic/message-end-turn.json")))
    res = client.complete(REQ)
    body, headers = rec.body(), rec.requests[0].headers
    assert headers["anthropic-version"] == "2026-10-21" and headers["x-api-key"] == "test-anthropic"
    assert "temperature" not in body and "seed" not in body                    # removed in API 2026-10-21
    assert any(w.startswith("temperature=0.2 not sent") for w in res.warnings)
    assert body["system"].startswith("You are Pravah Mitra.") and "Answer in English." in body["system"]
    assert [m["role"] for m in body["messages"]] == ["user"]
    assert body["output_config"] == {"effort": "low"}


def test_anthropic_usage_counts_cache_reads_and_writes():
    client, _, _ = mock_client("anthropic:claude-sonnet-5-6", json_response(fixture_json("anthropic/message-end-turn.json")))
    u = client.complete("x").usage
    assert (u.input, u.cached_input, u.cache_write, u.output) == (2020, 1900, 0, 22)
    client, _, _ = mock_client("anthropic:claude-sonnet-5-6", json_response(fixture_json("anthropic/message-max-tokens.json")))
    res = client.complete("x")
    assert res.stop == "truncated" and res.usage.cache_write == 2048 and res.usage.input == 4198


def test_unsupported_parameter_can_be_an_error():
    client, _, _ = mock_client("anthropic:claude-sonnet-5-6", json_response(fixture_json("anthropic/message-end-turn.json")),
                               on_unsupported="error")
    with pytest.raises(UnsupportedParameter):
        client.complete(REQ)


# Provided in the starter: OpenAI and Gemini ----------------------------------------------------------------
def test_openai_responses_request_shape():
    client, rec, _ = mock_client("openai:gpt-6.2-sol", json_response(fixture_json("openai/response-completed.json")))
    client.complete(REQ.model_copy(update={"json_schema": {"type": "object", "properties": {}}, "schema_name": "faq"}))
    body = rec.body()
    assert rec.requests[0].url.path == "/v1/responses"
    assert "instructions" not in body          # appended after input and billed uncached from GPT-6.2 on (lesson 2.5)
    assert body["input"] == [{"role": "developer", "content": "You are Pravah Mitra."},
                             {"role": "developer", "content": "Answer in English."},
                             {"role": "user", "content": "What does E-17 mean?"}]
    assert body["store"] is False and body["max_output_tokens"] == 200 and body["reasoning"] == {"effort": "low"}
    assert body["text"]["format"]["strict"] is True and body["text"]["format"]["name"] == "faq"
    assert "seed" not in body and body["temperature"] == 0.2


def test_openai_rules_are_the_first_developer_message():
    """System rules (the `system` field and any system-role messages) become one leading developer item, so the
    reusable part of the prompt starts the cacheable prefix; a request without rules adds no item."""
    from llmkit.adapters import OpenAIAdapter
    adapter = OpenAIAdapter("https://api.openai.com/v1", "test-openai")
    req = LLMRequest(system="You are Pravah Mitra.",
                     messages=[Message(role="system", content="Today is 2027-01-11."),
                               Message(role="user", content="Book Baner on Monday"),
                               Message(role="assistant", content="Which time suits you?"),
                               Message(role="developer", content="Offer the earliest slot first."),
                               Message(role="user", content="Morning")])
    body = adapter.body(req, "gpt-6.2-sol", False, {})
    assert "instructions" not in body
    assert body["input"][0] == {"role": "developer", "content": "You are Pravah Mitra.\n\nToday is 2027-01-11."}
    assert [i["role"] for i in body["input"]] == ["developer", "user", "assistant", "developer", "user"]
    bare = adapter.body(LLMRequest(messages=[Message(role="user", content="Hi")]), "gpt-6.2-sol", False, {})
    assert bare["input"] == [{"role": "user", "content": "Hi"}] and "instructions" not in bare


def test_openai_astra_drops_temperature():
    client, rec, _ = mock_client("openai:gpt-6.3-astra", json_response(fixture_json("openai/response-completed.json")))
    res = client.complete(REQ)
    assert "temperature" not in rec.body() and any("temperature" in w for w in res.warnings)


@pytest.mark.parametrize("name, stop, raw", [("response-completed", "complete", "completed"),
                                             ("response-incomplete", "truncated", "max_output_tokens"),
                                             ("response-refusal", "refused", "completed")])
def test_openai_stop_reasons(name, stop, raw):
    client, _, _ = mock_client("openai:gpt-6.2-sol", json_response(fixture_json(f"openai/{name}.json")))
    res = client.complete("x")
    assert (res.stop, res.raw_stop) == (stop, raw)


def test_openai_usage_normalised():
    client, _, _ = mock_client("openai:gpt-6.2-sol", json_response(fixture_json("openai/response-completed.json"),
                                                                    headers={"x-request-id": "req_abc"}))
    res = client.complete("x")
    assert (res.usage.input, res.usage.cached_input, res.usage.output, res.usage.reasoning) == (1830, 1536, 164, 128)
    assert res.request_id == "req_abc"


def test_gemini_shape_thoughts_and_safety():
    client, rec, _ = mock_client("gemini:gemini-helium", json_response(fixture_json("gemini/generate-stop.json")))
    res = client.complete(REQ)
    body = rec.body()
    assert rec.requests[0].url.path == "/v1beta/models/gemini-helium:generateContent"
    assert body["systemInstruction"]["parts"][0]["text"].startswith("You are Pravah Mitra.")
    assert body["generationConfig"]["thinkingConfig"] == {"thinkingLevel": "low"}
    assert "temperature" not in body["generationConfig"]
    assert res.text.startswith("The 750 W portable charger") and "Planning" not in res.text   # thoughts excluded
    assert (res.usage.output, res.usage.reasoning, res.usage.cached_input) == (204, 180, 512)
    client, _, _ = mock_client("gemini:gemini-helium", json_response(fixture_json("gemini/generate-safety.json")))
    assert client.complete("x").stop == "refused"


# Streams -----------------------------------------------------------------------------------------------------
@pytest.mark.parametrize("route, fixture, text", [
    ("openai:gpt-6.2-sol", "openai/stream-completed.sse", "Your periodic service costs ₹899."),
    ("anthropic:claude-sonnet-5-6", "anthropic/stream.sse", "Baner has slots on Monday at 10:00."),
    ("gemini:gemini-helium", "gemini/stream.sse", "E-17 means water reached the charging port."),
])
def test_streams_yield_deltas_then_result(route, fixture, text):
    client, _, _ = mock_client(route, sse_response(fixture_text(fixture)))
    handle = client.stream("x")
    deltas = list(handle)
    assert len(deltas) >= 2 and "".join(deltas) == text
    assert handle.result.text == text and handle.result.stop == "complete" and handle.result.usage.output > 0


def test_ollama_stream_replays_recorded_lines():
    rec = fixture_json("ollama/chat-stream.json")
    client, _, _ = mock_client("ollama:qwen3.5:0.8b", httpx.Response(200, content=("\n".join(rec["lines"]) + "\n").encode()))
    handle = client.stream("x")
    text = "".join(handle)
    assert text and handle.result.text == text and handle.result.usage.output > 0


def test_ollama_provider_options_reach_the_request():
    client, rec, _ = mock_client("ollama:qwen3.5:0.8b", json_response(fixture_json("ollama/chat-complete.json")["response"]))
    client.complete(REQ.model_copy(update={"options": {"num_ctx": 8192}}))
    assert rec.body()["options"]["num_ctx"] == 8192
