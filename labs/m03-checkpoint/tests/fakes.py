"""A scripted stand-in for llmkit.Client, so the repair loop can be tested without a model."""
from __future__ import annotations

from llmkit import Result, Usage


class FakeClient:
    """Returns the scripted answers in order (text, or (text, stop)) and keeps every request it was sent."""

    def __init__(self, *answers):
        self.answers, self.requests = list(answers), []

    def complete(self, req):
        self.requests.append(req)
        if not self.answers:
            raise AssertionError(f"answer {len(self.requests)} was requested but only {len(self.requests) - 1} "
                                 "were scripted: is the repair loop bounded?")
        answer = self.answers.pop(0)
        text, stop = answer if isinstance(answer, tuple) else (answer, "complete")
        return Result(text=text, stop=stop, usage=Usage(input=800, output=120), provider="fake", model="fake",
                      latency_ms=5.0)
