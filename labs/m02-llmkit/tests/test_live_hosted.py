"""Live tests against hosted providers (./verify.sh --live). Each sends one tiny prompt per provider that has a key
in .env, so a full run costs a fraction of a US cent on paid tiers and nothing on free tiers."""
from __future__ import annotations

import os
from pathlib import Path

import pytest

from llmkit import Client, PriceTable

ROUTES = {"GEMINI_API_KEY": "gemini:gemini-3.5-flash-lite", "OPENAI_API_KEY": "openai:gpt-6-luna",
          "ANTHROPIC_API_KEY": "anthropic:claude-haiku-5-5"}


def load_env() -> dict[str, str]:
    env = dict(os.environ)
    path = Path(__file__).resolve().parent.parent / ".env"
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, _, v = line.partition("=")
                env.setdefault(k.strip(), v.strip())
    return env


ENV = load_env()
AVAILABLE = [route for key, route in ROUTES.items() if ENV.get(key)]


@pytest.mark.live
def test_at_least_one_hosted_key():
    assert AVAILABLE, "add at least one key to .env (the Gemini free tier is enough)"


@pytest.mark.live
@pytest.mark.parametrize("route", AVAILABLE or ["none"])
def test_hosted_complete_and_cost(route):
    if route == "none":
        pytest.skip("no hosted key")
    prices = PriceTable.load(Path(__file__).resolve().parent.parent / "prices.json")
    res = Client(route, env=ENV, prices=prices).complete("Reply with the single word READY.", max_output_tokens=16)
    assert res.text.strip() and res.usage.input > 0 and res.usage.output > 0
    assert res.cost_usd is not None and res.cost_usd < 0.01
