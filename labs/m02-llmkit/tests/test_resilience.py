"""Retries, timeouts, stream cuts and fallbacks (step 3 and step 6 of the lab)."""
from __future__ import annotations

import httpx
import pytest

from llmkit import AllBackendsFailed, RetryPolicy, StreamInterrupted, backoff_delay
from conftest import fixture_json, fixture_text, json_response, mock_client, sse_response

OK_OLLAMA = fixture_json("ollama/chat-complete.json")["response"]
OK_OPENAI = fixture_json("openai/response-completed.json")


def err(status, headers=None, message="boom"):
    return httpx.Response(status, json={"error": {"message": message}}, headers=headers or {})


def test_retry_after_header_is_honoured():
    client, rec, sleeps = mock_client("openai:gpt-6.2-sol", err(429, {"retry-after": "2"}), json_response(OK_OPENAI))
    res = client.complete("x")
    assert res.attempts == 2 and sleeps == [2.0] and len(rec.requests) == 2


def test_retry_after_ms_wins_over_retry_after():
    client, _, sleeps = mock_client("openai:gpt-6.2-sol", err(429, {"retry-after-ms": "1500", "retry-after": "9"}),
                                    json_response(OK_OPENAI))
    client.complete("x")
    assert sleeps == [1.5]


def test_backoff_with_full_jitter_without_hints():
    policy = RetryPolicy(max_attempts=4, base_delay=0.5, max_delay=20)
    assert backoff_delay(1, policy, None, lambda: 1.0) == 0.5
    assert backoff_delay(3, policy, None, lambda: 1.0) == 2.0
    assert backoff_delay(3, policy, None, lambda: 0.25) == 0.5        # full jitter: anywhere in [0, cap]
    assert backoff_delay(10, policy, None, lambda: 1.0) == 20          # capped


def test_overloaded_then_success_uses_backoff():
    client, _, sleeps = mock_client("anthropic:claude-sonnet-5-6", err(529), err(529),
                                    json_response(fixture_json("anthropic/message-end-turn.json")))
    res = client.complete("x")
    assert res.attempts == 3 and sleeps == [0.25, 0.5]                # rand fixed at 0.5 in the tests


def test_should_retry_false_stops_retries_and_falls_back():
    client, rec, sleeps = mock_client(["openai:gpt-6.2-sol", "ollama:qwen3.5:0.8b"],
                                      err(429, {"x-should-retry": "false"}), json_response(OK_OLLAMA))
    res = client.complete("x")
    assert res.provider == "ollama" and sleeps == [] and any("fell back to ollama" in w for w in res.warnings)


def test_bad_request_is_not_retried():
    client, rec, sleeps = mock_client("ollama:qwen3.5:0.8b", err(400, message="prompt too long"))
    with pytest.raises(AllBackendsFailed) as exc:
        client.complete("x")
    assert len(rec.requests) == 1 and sleeps == [] and "prompt too long" in str(exc.value)


def test_timeouts_retry_then_fail_over():
    client, rec, sleeps = mock_client(["ollama:qwen3.5:0.8b", "openai:gpt-6.2-sol"],
                                      httpx.ReadTimeout("slow"), httpx.ReadTimeout("slow"), httpx.ReadTimeout("slow"),
                                      json_response(OK_OPENAI))
    res = client.complete("x")
    assert res.provider == "openai" and len(sleeps) == 2 and len(rec.requests) == 4


def test_missing_key_falls_back_without_a_request():
    client, rec, _ = mock_client(["gemini:gemini-helium", "ollama:qwen3.5:0.8b"], json_response(OK_OLLAMA),
                                 env={"OLLAMA_HOST": "http://ollama.test:11434"})
    res = client.complete("x")
    assert res.provider == "ollama" and len(rec.requests) == 1


def test_all_routes_failing_reports_each_error():
    client, _, _ = mock_client(["openai:gpt-6.2-sol", "ollama:qwen3.5:0.8b"], err(500))
    with pytest.raises(AllBackendsFailed) as exc:
        client.complete("x")
    assert [r for r, _ in exc.value.errors] == ["openai:gpt-6.2-sol", "ollama:qwen3.5:0.8b"]


def test_stream_cut_mid_answer_keeps_partial_text_and_does_not_switch():
    client, rec, _ = mock_client(["openai:gpt-6.2-sol", "ollama:qwen3.5:0.8b"], sse_response(fixture_text("openai/stream-cut.sse")))
    handle = client.stream("x")
    with pytest.raises(StreamInterrupted) as exc:
        list(handle)
    assert exc.value.partial == "Your booking PRV-PNQ-2027-004512 is " and len(rec.requests) == 1


def test_stream_error_before_text_is_retried():
    client, rec, sleeps = mock_client("anthropic:claude-sonnet-5-6", sse_response(fixture_text("anthropic/stream-overloaded.sse")),
                                      sse_response(fixture_text("anthropic/stream.sse")))
    text = "".join(client.stream("x"))
    assert text == "Baner has slots on Monday at 10:00." and len(rec.requests) == 2 and len(sleeps) == 1
