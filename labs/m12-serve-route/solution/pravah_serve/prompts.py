"""The prompts this lab sends, and the JSON Schema the hosted tiers answer under.

- The tuned small model gets lab 12a's `router.v1` (the one-paragraph instruction it was trained with) as the system
  message and the ticket as the user message. llama-server and vLLM do not read an Ollama Modelfile, so the client
  sends the system message itself; `chat_template_kwargs: {"enable_thinking": false}` renders the same prompt the
  adapter was trained on (the empty think block), which the token counts confirm.
- The hosted tiers get `router-hosted.v1` (prompts/ in this lab): lab 12a's few-shot prompt (label guide plus the 36
  fixed examples) with a first paragraph that names the schema, sent with `routing-record.v1`, a strict JSON Schema
  whose enums come from the shared ServiceRequest schema. A hosted model would be called with structured outputs
  (lesson 3.3), so the stand-ins are too: Ollama turns the schema into a grammar.
"""
from __future__ import annotations

import re
from functools import lru_cache
from typing import Any, get_args

import yaml

from . import config as C
from .common import sha16

HOSTED = "router-hosted.v1"
TUNED = "router.v1"
SCHEMA_ID = "routing-record.v1"
ROUTING_FIELDS = ("centre", "error_codes", "issue_category", "urgency", "human_reason")


@lru_cache(maxsize=None)
def load(name: str) -> tuple[dict[str, Any], str]:
    """prompts/<name>.md as (front matter, template)."""
    text = (C.PROMPTS / f"{name}.md").read_text(encoding="utf-8").replace("\r\n", "\n")
    m = re.match(r"---\n(.*?)\n---\n(.*)", text, re.S)
    if not m:
        raise ValueError(f"{name}.md: expected YAML front matter between two --- lines")
    meta = yaml.safe_load(m.group(1))
    if meta.get("id") != name:
        raise ValueError(f"{name}.md declares id {meta.get('id')!r}")
    return meta, m.group(2).strip()


@lru_cache(maxsize=None)
def system_text(name: str) -> str:
    """The rendered system message. router.v1 comes from lab 12a; router-hosted.v1 is filled with lab 12a's rule,
    intent list and 36 examples, exactly as its few-shot prompt is."""
    _, D, P, _ = C.router()
    if name == TUNED:
        return P.system_text(TUNED)
    template = load(name)[1]
    return (template.replace("{rule}", D.intents_spec()["rule"])
            .replace("{intents}", P.intents_block())
            .replace("{examples}", P.examples_block("routing")))


@lru_cache(maxsize=None)
def routing_schema() -> dict[str, Any]:
    """routing-record.v1: the five routing keys, all required, in the order the examples write them, with the enums
    of the shared ServiceRequest schema. Inside the portable subset (no patterns, no formats)."""
    _, _, _, E = C.router()
    S = E.schema()
    enum = lambda lit: {"type": "string", "enum": list(get_args(lit))}           # noqa: E731
    props = {"centre": enum(S.CentreCode),
             "error_codes": {"type": "array", "items": enum(S.ErrorCode)},
             "issue_category": enum(S.IssueCategory),
             "urgency": enum(S.Urgency),
             "human_reason": enum(S.HumanReason)}
    return {"type": "object", "properties": props, "required": list(props), "additionalProperties": False}


def schema_sha() -> str:
    import json
    return sha16(json.dumps(routing_schema(), sort_keys=True))


def messages(name: str, ticket_text: str) -> list[dict[str, str]]:
    return [{"role": "system", "content": system_text(name)}, {"role": "user", "content": ticket_text}]
