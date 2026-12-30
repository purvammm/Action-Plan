"""The hosted back end without a network: llmkit's OpenAI adapter builds the Responses body, this lab adds tools
and their results; a scripted transport plays the Responses event stream."""
import asyncio
import json

import httpx
import pytest

from pravah_ship.backends import Final, HostedBackend, ModelCall, ModelError


def hosted(handler):
    be = HostedBackend("https://api.example.com/v1", "sk-test", "openai", "text-embedding-3-small", 100_000, None)
    be.http = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    return be


AGENT_BODY = {"model": "gpt-6-luna", "think": False, "options": {"temperature": 0, "seed": 7, "num_predict": 300},
              "tools": [{"type": "function", "function": {"name": "find_slots", "description": "Find slots.",
                                                          "parameters": {"type": "object", "properties": {}}}}],
              "messages": [{"role": "system", "content": "You are Pravah Mitra."},
                           {"role": "system", "content": "Signed-in customer: Kavya Joshi (CUS-0001)."},
                           {"role": "user", "content": "Book Baner on Monday"},
                           {"role": "assistant", "content": "", "tool_calls": [
                               {"function": {"name": "find_slots", "arguments": {"centre": "PNQ-BNR"}}}]},
                           {"role": "tool", "tool_name": "find_slots", "content": "{\"slots\": []}"}]}


def test_ollamas_shape_becomes_a_responses_request_with_tools_and_results():
    body = hosted(lambda r: httpx.Response(500)).body(ModelCall(AGENT_BODY, "small", "agent"))
    assert "instructions" not in body                 # billed uncached from GPT-6.2 on: the rules lead the input
    rules = body["input"][0]
    assert rules["role"] == "developer" and rules["content"].startswith("You are Pravah Mitra.")
    assert "CUS-0001" in rules["content"]
    kinds = [i.get("type", i.get("role")) for i in body["input"]]
    assert kinds == ["developer", "user", "function_call", "function_call_output"]
    call, result = body["input"][2], body["input"][3]
    assert call["call_id"] == result["call_id"] and json.loads(call["arguments"]) == {"centre": "PNQ-BNR"}
    assert body["tools"][0] == {"type": "function", "name": "find_slots", "description": "Find slots.",
                                "parameters": {"type": "object", "properties": {}}, "strict": False}
    assert body["max_output_tokens"] == 300 and body["stream"] is True and body["store"] is False


def sse(*events):
    return "".join(f"event: {e['type']}\ndata: {json.dumps(e)}\n\n" for e in events).encode()


def test_text_streams_and_usage_comes_from_the_completed_event():
    def handler(request):
        assert request.headers["authorization"] == "Bearer sk-test"
        completed = {"type": "response.completed", "response": {
            "status": "completed", "model": "gpt-6-luna", "output": [{"type": "message", "content": [
                {"type": "output_text", "text": "Hello there."}]}],
            "usage": {"input_tokens": 120, "input_tokens_details": {"cached_tokens": 100}, "output_tokens": 4}}}
        return httpx.Response(200, headers={"content-type": "text/event-stream"}, content=sse(
            {"type": "response.output_text.delta", "delta": "Hello "},
            {"type": "response.output_text.delta", "delta": "there."}, completed))

    async def run():
        be = hosted(handler)
        return [x async for x in be.stream(ModelCall({**AGENT_BODY, "tools": None}, "small", "answer"))]
    items = asyncio.run(run())
    assert items[:2] == ["Hello ", "there."] and isinstance(items[-1], Final)
    final = items[-1]
    assert (final.input_tokens, final.cached_tokens, final.output_tokens) == (120, 100, 4)


def test_a_tool_call_comes_back_in_ollamas_shape():
    def handler(request):
        return httpx.Response(200, content=sse({"type": "response.completed", "response": {
            "status": "completed", "model": "gpt-6-luna", "usage": {"input_tokens": 50, "output_tokens": 9},
            "output": [{"type": "function_call", "call_id": "call_7", "name": "find_slots",
                        "arguments": "{\"centre\": \"PNQ-BNR\"}"}]}}))

    async def run():
        return [x async for x in hosted(handler).stream(ModelCall(AGENT_BODY, "small", "agent"))]
    final = asyncio.run(run())[-1]
    assert final.finish_reason == "tool_calls"
    assert final.tool_calls == [{"id": "call_7", "function": {"name": "find_slots", "arguments": {"centre": "PNQ-BNR"}}}]


def test_rate_limits_are_retried_once_then_reported_with_a_code():
    calls = []

    def handler(request):
        calls.append(1)
        return httpx.Response(429, headers={"retry-after": "0"}, json={"error": {"message": "slow down"}})

    async def run():
        return [x async for x in hosted(handler).stream(ModelCall(AGENT_BODY, "small", "agent"))]
    with pytest.raises(ModelError) as e:
        asyncio.run(run())
    assert e.value.code == "rate_limited" and e.value.retryable and len(calls) == 2


def test_the_daily_token_budget_stops_a_call_before_it_is_sent():
    be = hosted(lambda r: httpx.Response(200))
    be.budget.daily_tokens = 10

    async def run():
        return [x async for x in be.stream(ModelCall(AGENT_BODY, "small", "agent"))]
    with pytest.raises(ModelError) as e:
        asyncio.run(run())
    assert e.value.code == "budget_exceeded" and not e.value.retryable
