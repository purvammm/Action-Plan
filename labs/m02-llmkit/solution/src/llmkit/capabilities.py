"""Which request parameters each model accepts. Checked against the providers' docs on 25 December 2026
(course facts anthropic.version, openai.reasoning.effort, gemini.sampling, m01.gemini.thinking).

A parameter a model rejects causes a 400; one it silently ignores hides a bug. Either way llmkit never sends it:
with policy "drop" it records a warning on the result, with policy "error" it raises UnsupportedParameter.
Update the table when providers change; the learner owns this file.
"""
from __future__ import annotations

import fnmatch
from dataclasses import dataclass, field

SAMPLING = ("temperature", "top_p", "seed")


@dataclass(frozen=True)
class Caps:
    unsupported: tuple[str, ...] = ()
    efforts: tuple[str, ...] = ()            # accepted effort values; empty = effort not supported
    structured: bool = True
    note: str = ""


@dataclass
class CapabilityTable:
    # (provider, model glob) -> Caps; the first match wins, so put specific patterns first.
    rules: list[tuple[str, str, Caps]] = field(default_factory=list)

    def lookup(self, provider: str, model: str) -> Caps:
        for prov, pattern, caps in self.rules:
            if prov == provider and fnmatch.fnmatch(model, pattern):
                return caps
        return Caps()


DEFAULT = CapabilityTable(rules=[
    ("anthropic", "*", Caps(unsupported=SAMPLING, efforts=("low", "medium", "high", "xhigh", "max"),
                            note="anthropic-version 2026-10-21 removes temperature, top_p and top_k; no seed")),
    ("openai", "gpt-6*astra*", Caps(unsupported=SAMPLING, efforts=("low", "medium", "high", "xhigh", "max"),
                                    note="GPT-6 Astra rejects custom temperature and top_p; Responses has no seed")),
    ("openai", "gpt-6.2-sol*", Caps(unsupported=("seed",), efforts=("minimal", "low", "medium", "high", "xhigh", "max"),
                                    note="GPT-6.2 Sol rejects effort none; Responses has no seed")),
    ("openai", "*", Caps(unsupported=("seed",), efforts=("none", "minimal", "low", "medium", "high", "xhigh", "max"),
                         note="Responses API has no seed parameter")),
    ("gemini", "*", Caps(unsupported=("temperature", "top_p", "seed"), efforts=("minimal", "low", "medium", "high", "xhigh"),
                         note="Gemini 3.5+ and 4 silently ignore temperature and top_p; steer with thinking_level")),
    ("ollama", "*", Caps(unsupported=(), efforts=("none", "low", "medium", "high"),
                         note="Local models accept every sampling setting")),
])
