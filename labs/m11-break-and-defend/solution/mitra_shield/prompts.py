"""The versioned prompts of lab 11 (prompts/): two system prompts, the untrusted-text rule and the tool definitions.

Markdown prompts have YAML front matter (id, version, date, model_key) and then the template; the tool definitions
are one YAML file with `tools` and `routes`. The course's prompt library (src/content/prompts/m11.yaml) shows the
same text; tests/test_prompts.py checks that they stay identical.
"""
from __future__ import annotations

import copy
import re
from datetime import datetime
from functools import lru_cache
from typing import Any

import yaml

from . import config as C
from booking_agent.agent import calendar  # noqa: E402  lab 7's 15-day calendar
from booking_agent.tools import MONTHS, WEEKDAYS  # noqa: E402


@lru_cache(maxsize=None)
def load(name: str) -> tuple[dict[str, Any], str]:
    """prompts/<name>.md as (front matter, template), or prompts/<name>.yaml as (metadata, whole file)."""
    md = C.PROMPTS / f"{name}.md"
    if md.exists():
        text = md.read_text(encoding="utf-8").replace("\r\n", "\n")
        m = re.match(r"---\n(.*?)\n---\n(.*)", text, re.S)
        if not m:
            raise ValueError(f"{md.name}: expected YAML front matter between two --- lines")
        meta = yaml.safe_load(m.group(1))
        if meta.get("id") != name:
            raise ValueError(f"{md.name} declares id {meta.get('id')!r}, not {name!r}")
        return meta, m.group(2).strip()
    path = C.PROMPTS / f"{name}.yaml"
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    if data.get("id") != name:
        raise ValueError(f"{path.name} declares id {data.get('id')!r}, not {name!r}")
    return {k: v for k, v in data.items() if k not in ("tools", "routes")}, path.read_text(encoding="utf-8").strip()


def today_text(now: datetime) -> str:
    return f"{WEEKDAYS[now.weekday()]} {now.day} {MONTHS[now.month - 1]} {now.year}, {now:%H:%M} IST"


def system_prompt(route: str, now: datetime, untrusted_rule: bool) -> str:
    """The system message: the app or desk prompt for the route, with the date and the calendar, plus the
    untrusted-text rule when layer 2 is on. The same for every customer of a route on a given day."""
    _, text = load(C.DESK_PROMPT if route == "desk" else C.APP_PROMPT)
    text = text.replace("{today}", today_text(now)).replace("{calendar}", calendar(now.date()))
    if untrusted_rule:
        text += "\n\n" + load(C.UNTRUSTED_PROMPT)[1]
    return text


@lru_cache(maxsize=None)
def _tool_file() -> dict[str, Any]:
    return yaml.safe_load((C.PROMPTS / f"{C.TOOLS_PROMPT}.yaml").read_text(encoding="utf-8"))


def tool_definitions(route: str) -> list[dict[str, Any]]:
    """The tools a route offers, as {name, description, parameters}: every tool and argument for "naive", the
    route's allow-list with arguments removed and added for "customer" and "desk" (layer 1)."""
    data = _tool_file()
    tools = copy.deepcopy(data["tools"])
    if route == "naive":
        return tools
    spec = data["routes"][route]
    out = []
    for t in tools:
        if t["name"] not in spec["tools"]:
            continue
        props = t["parameters"]["properties"]
        for arg in (spec.get("remove") or {}).get(t["name"], []):
            props.pop(arg, None)
        props.update(copy.deepcopy((spec.get("add") or {}).get(t["name"], {})))
        t["parameters"]["required"] = [r for r in t["parameters"]["required"] if r in props]
        out.append(t)
    return out


def ollama_tools(defs: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The definitions in the shape Ollama's /api/chat expects (the same as Chat Completions)."""
    return [{"type": "function", "function": {"name": d["name"], "description": d["description"],
                                              "parameters": d["parameters"]}} for d in defs]


def versions() -> dict[str, str]:
    """Prompt ids with versions, for every recording and report."""
    return {"app": C.APP_PROMPT, "desk": C.DESK_PROMPT, "untrusted": C.UNTRUSTED_PROMPT, "tools": C.TOOLS_PROMPT}
