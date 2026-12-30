"""A scripted model and classifier, so the tests need no model, no network and no keys.

`FakeModel` answers by purpose, the way the real back ends do (text pieces, then one Final): the grounded answer
quotes the first retrieved chunk exactly (so lab 5's check passes) or misquotes it on request; the agent replies
with scripted tool calls, then with text; embeddings are fixed pseudo-random unit vectors.
"""
from __future__ import annotations

import asyncio
import hashlib
import json
import re

import numpy as np

from pravah_ship.backends import Backend, Backends, Final, VectorFile


class FakeModel(Backend):
    kind, provider = "fake", "ollama"

    def __init__(self, delay: float = 0.0, misquote: bool = False, agent_script: list | None = None,
                 ready: bool = True, fail: str | None = None):
        self.delay, self.misquote, self.is_ready, self.fail = delay, misquote, ready, fail
        self.agent_script = list(agent_script or [])
        self.calls: list[dict] = []

    async def ready(self):
        return {"model": self.is_ready}

    async def stream(self, call):
        from pravah_ship.backends import ModelError
        system = next((m["content"] for m in call.body.get("messages", []) if m["role"] == "system"), None)
        self.calls.append({"purpose": call.purpose, "tier": call.tier, "model": call.body["model"],
                           "prompt": call.prompt, "system": system})
        if self.fail:
            raise ModelError(self.fail, "scripted failure")
        if call.purpose in ("answer", "repair"):
            text = self.grounded(call)
        elif call.purpose == "agent":
            reply = self.agent_script.pop(0) if self.agent_script else {"content": "All done.", "tool_calls": []}
            for piece in re.findall(r"\S+\s*", reply["content"]):
                await asyncio.sleep(self.delay)
                yield piece
            yield Final(reply["content"], reply.get("tool_calls", []), 900, 12, "stop", call.body["model"], "ollama",
                        ttft_s=self.delay, total_s=self.delay * 3)
            return
        else:
            text = "translated question"
        for piece in re.findall(r".{1,12}", text, re.S):
            await asyncio.sleep(self.delay)
            yield piece
        yield Final(text, [], 1200, 80, "stop", call.body["model"], "ollama", ttft_s=self.delay,
                    total_s=self.delay * 5)

    def grounded(self, call) -> str:
        user = next(m["content"] for m in call.body["messages"] if "<chunk id=" in m["content"])
        m = re.search(r'<chunk id="([^"]+)"[^>]*>\n(.*?)\n</chunk>', user, re.S)
        cid, text = m.group(1), m.group(2)
        quote = " ".join(text.split()[:6])
        if self.misquote and call.purpose == "answer":
            quote = "this sentence is not in the chunk"
        return json.dumps({"citations": [{"chunk_id": cid, "quote": quote}],
                           "answer": "Charging stops while E-17 is shown. Dry the port, then try again. "
                                     "Call +91 98765 49999 if it stays."})

    async def embed(self, texts):
        out = []
        for t in texts:
            seed = int(hashlib.sha256(t.encode()).hexdigest()[:8], 16)
            v = np.random.default_rng(seed).normal(size=768).astype(np.float32)
            out.append(v / np.linalg.norm(v))
        return np.stack(out)


class FakeClassifier:
    """Keyword rules instead of lesson 12.7's TF-IDF model (which takes seconds to fit)."""

    fit_seconds, trained_on = 0.0, 0

    def __init__(self, *_):
        pass

    def classify(self, text: str):
        t = text.lower()
        if "book" in t or "slot" in t:
            return "book_service", 0.9
        if "warranty" in t:
            return "warranty", 0.4
        return "charging_problem", 0.8


def backends_with(model: FakeModel):
    from pravah_ship.deps import LABS
    from llmkit import PriceTable

    def build(settings):
        return Backends(model, VectorFile(None), PriceTable.load(LABS / "m02-llmkit" / "prices.json"))
    return build
