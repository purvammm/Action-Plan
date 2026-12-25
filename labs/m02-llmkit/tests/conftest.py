"""Shared test helpers: fixture loading, a mock HTTP transport and a local-Ollama check."""
from __future__ import annotations

import json
import os
from pathlib import Path

import httpx
import pytest

from llmkit import Client, RetryPolicy

FIXTURES = Path(__file__).resolve().parent.parent / "fixtures"
FAKE_ENV = {"OPENAI_API_KEY": "test-openai", "ANTHROPIC_API_KEY": "test-anthropic", "GEMINI_API_KEY": "test-gemini",
            "OLLAMA_HOST": "http://ollama.test:11434"}


def fixture_json(rel: str):
    return json.loads((FIXTURES / rel).read_text(encoding="utf-8"))


def fixture_text(rel: str) -> str:
    return (FIXTURES / rel).read_text(encoding="utf-8")


class Recorder:
    """A MockTransport handler that replays queued responses and records every request it sees."""

    def __init__(self, *responses):
        self.queue = list(responses)
        self.requests: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        item = self.queue.pop(0) if len(self.queue) > 1 else self.queue[0]
        if isinstance(item, Exception):
            raise item
        return item

    def body(self, i: int = -1) -> dict:
        return json.loads(self.requests[i].content)


def mock_client(routes, *responses, **kw):
    rec = Recorder(*responses)
    sleeps: list[float] = []
    client = Client(routes, http=httpx.Client(transport=httpx.MockTransport(rec)), env=kw.pop("env", FAKE_ENV),
                    retry=kw.pop("retry", RetryPolicy(max_attempts=3, base_delay=0.5)), sleep=sleeps.append,
                    rand=kw.pop("rand", lambda: 0.5), **kw)
    return client, rec, sleeps


def json_response(data, status=200, headers=None):
    return httpx.Response(status, json=data, headers=headers or {})


def sse_response(text: str, status=200):
    return httpx.Response(status, content=text.encode("utf-8"), headers={"content-type": "text/event-stream"})


def ollama_host() -> str:
    host = os.environ.get("OLLAMA_HOST", "http://127.0.0.1:11434")
    return host if "://" in host else "http://" + host


@pytest.fixture(scope="session")
def local_model() -> str:
    """The local model for the live-local tests; fails (not skips) when Ollama is not reachable."""
    model = os.environ.get("LLMKIT_TEST_MODEL", "qwen3.5:0.8b")
    try:
        tags = httpx.get(f"{ollama_host()}/api/tags", timeout=5).json()
    except httpx.HTTPError as exc:
        pytest.fail(f"Ollama is not reachable at {ollama_host()} ({exc}). Start it with `ollama serve`.")
    names = {m.get("name") for m in tags.get("models", [])}
    if model not in names:
        pytest.fail(f"model {model} is not pulled: run `ollama pull {model}`")
    return model


def pytest_addoption(parser):
    parser.addoption("--live", action="store_true", help="also run the tests that call hosted providers")


def pytest_collection_modifyitems(config, items):
    if config.getoption("--live"):
        return
    skip = pytest.mark.skip(reason="hosted-provider test: run with ./verify.sh --live")
    for item in items:
        if "live" in item.keywords:
            item.add_marker(skip)
