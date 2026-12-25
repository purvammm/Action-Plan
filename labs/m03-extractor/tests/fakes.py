"""A scripted stand-in for llmkit.Client, so the repair loop can be tested without a model."""
from __future__ import annotations

from llmkit import Result, Usage


class FakeClient:
    """Returns the scripted answers in order and keeps every request it was sent.

    An answer is the text of a completed reply, or a (text, stop) pair such as ('{"cust', "truncated").
    """

    def __init__(self, *answers):
        self.answers = list(answers)
        self.requests = []

    def complete(self, req):
        self.requests.append(req)
        if not self.answers:
            raise AssertionError(f"the extractor asked for answer {len(self.requests)}, but only "
                                 f"{len(self.requests) - 1} were scripted (is the loop bounded?)")
        answer = self.answers.pop(0)
        text, stop = answer if isinstance(answer, tuple) else (answer, "complete")
        return Result(text=text, stop=stop, usage=Usage(input=1000, output=100), provider="fake", model="fake",
                      latency_ms=5.0)
