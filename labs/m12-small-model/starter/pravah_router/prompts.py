"""The four versioned prompts in prompts/ and the chat rendering both systems share.

Each Markdown file has YAML front matter (id, version, date, model_key, path) and then the template. The course's
prompt library (src/content/prompts/m12.yaml) shows the same text; tests/test_prompts.py checks they stay identical.

Both systems read the same label guide: the instruction, the rule for each field, the precedence rule and the 12
intent definitions with their "not this" notes (router-guide.v1 or intake-guide.v1). The few-shot baseline gets
36 worked examples after it (router-fewshot.v1 or intake-fewshot.v1 = the guide + the examples); the tuned model
gets the guide alone and carries 1,164 examples in its LoRA weights instead. Both then see the same user turn and
decode the same way, so the comparison changes one thing: examples in the prompt against examples in the weights.
router.v1 and intake.v1, the one-paragraph instruction alone, are the first recipe the lab measured.
"""
from __future__ import annotations

import hashlib
import re
from functools import lru_cache
from typing import Any

import yaml

from . import config as C
from . import data as D


@lru_cache(maxsize=None)
def load(name: str) -> tuple[dict[str, Any], str]:
    """prompts/<name>.md as (front matter, template)."""
    path = C.PROMPTS / f"{name}.md"
    text = path.read_text(encoding="utf-8").replace("\r\n", "\n")
    m = re.match(r"---\n(.*?)\n---\n(.*)", text, re.S)
    if not m:
        raise ValueError(f"{path.name}: expected YAML front matter between two --- lines")
    meta = yaml.safe_load(m.group(1))
    if meta.get("id") != name:
        raise ValueError(f"{path.name} declares id {meta.get('id')!r}, not {name!r}")
    return meta, m.group(2).strip()


def intents_block() -> str:
    return "\n".join(f"- {i['id']}: {i['definition']} Not this: {i['not_this']}" for i in D.intents_spec()["intents"])


def examples_block(kind: str) -> str:
    return "\n\n".join(f"{D.user_message(r, 'intake') if kind == 'intake' else 'Ticket: ' + r['text']}\n"
                       f"JSON: {D.target(r, kind)}" for r in D.fewshot_examples())


@lru_cache(maxsize=None)
def system_text(prompt: str) -> str:
    """The rendered system message of a prompt id: placeholders {rule}, {intents} and {examples} filled from
    intents.json and the 36 fixed examples. The kind of target follows from the id (router-* or intake-*)."""
    kind = "intake" if prompt.startswith("intake") else "routing"
    template = load(prompt)[1]
    return (template.replace("{rule}", D.intents_spec()["rule"])
            .replace("{intents}", intents_block())
            .replace("{examples}", examples_block(kind)))


def prompt_id(kind: str, system: str) -> str:
    """The prompt a system uses: "tuned", "fewshot" or "short" (see config.TARGETS)."""
    return C.TARGETS[kind][system]


def system_prompt(kind: str, system: str) -> str:
    return system_text(prompt_id(kind, system))


def sha(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]


def messages(kind: str, prompt: str, row: dict[str, Any]) -> list[dict[str, str]]:
    """The chat for one ticket under a prompt id."""
    return [{"role": "system", "content": system_text(prompt)},
            {"role": "user", "content": D.user_message(row, kind)}]


def render(tok, msgs: list[dict[str, str]]) -> str:
    """The exact text the model reads: Qwen3.5's chat template with thinking off, which ends the prompt with an
    empty <think></think> block. Ollama renders the same text when a request sends "think": false."""
    return tok.apply_chat_template(msgs, tokenize=False, add_generation_prompt=True, enable_thinking=False)
