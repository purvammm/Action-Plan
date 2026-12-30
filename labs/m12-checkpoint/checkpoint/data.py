"""Loaders for the incident material (labs/data/pravah/attacks/incident-m12/), labelled Simulated by its README.

    python -m checkpoint.data              what is in each file, in a few lines
    python -m checkpoint.data --reported   the reported conversation's captured content

Everything here only reads and reshapes; no function computes an answer for you. The shapes:

- hours(): 96 rows, one per hour (IST), with conversations, model calls, input, cached-input and output tokens,
  cost in USD, errors, p95 latency and the prompt versions live in that hour.
- traces(): 170 traces; each has trace_id, conversation_id, start, channel, user, sampling and spans. The helpers
  root(), chat_spans(), tool_spans() and retrieved() pick the parts out of one trace.
- deploys(), prompt(12), prompt(13), report(): the deploy log, the two system prompts and the customer's report.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import datetime
from functools import lru_cache
from typing import Any

from . import env


def _jsonl(path) -> list[dict[str, Any]]:
    with path.open(encoding="utf-8") as fh:
        return [json.loads(line) for line in fh if line.strip()]


@lru_cache(maxsize=None)
def _hours() -> tuple:
    return tuple(_jsonl(env.INCIDENT / "metrics-hourly.jsonl"))


@lru_cache(maxsize=None)
def _traces() -> tuple:
    return tuple(_jsonl(env.INCIDENT / "traces.jsonl"))


def hours() -> list[dict[str, Any]]:
    """metrics-hourly.jsonl: one dict per hour, in time order."""
    return [dict(h) for h in _hours()]


def traces() -> list[dict[str, Any]]:
    """traces.jsonl: one dict per trace, in time order."""
    return [json.loads(json.dumps(t)) for t in _traces()]


def deploys() -> list[dict[str, Any]]:
    """deploys.jsonl: the changes in and before the window, in time order."""
    return _jsonl(env.INCIDENT / "deploys.jsonl")


def prompt(version: int) -> str:
    """The text of prompts/mitra-system-v<version>.txt exactly as the gateway sent it (placeholders unfilled)."""
    return (env.INCIDENT / "prompts" / f"mitra-system-v{version}.txt").read_text(encoding="utf-8")


def report() -> str:
    """injection-report.md: the customer's report TKT-2027-001038 and the adviser's note."""
    return (env.INCIDENT / "injection-report.md").read_text(encoding="utf-8")


def day(row_or_trace: dict[str, Any]) -> str:
    """The IST date (YYYY-MM-DD) of an hourly row or a trace."""
    return str(row_or_trace.get("hour") or row_or_trace.get("start"))[:10]


def at(text: str) -> datetime:
    return datetime.fromisoformat(text)


def root(trace: dict[str, Any]) -> dict[str, Any]:
    """The attributes of the trace's root span, `invoke_agent pravah-mitra`."""
    return next(s["attributes"] for s in trace["spans"] if s["name"].startswith("invoke_agent"))


def version(trace: dict[str, Any]) -> int:
    """The prompt version the conversation ran under (pravah.prompt.version)."""
    return int(root(trace)["pravah.prompt.version"])


def chat_spans(trace: dict[str, Any]) -> list[dict[str, Any]]:
    """The model-call spans (`chat <model>`), in order, as {"name", "duration_ms", "attributes"}."""
    return [s for s in trace["spans"] if s["name"].startswith("chat ")]


def tool_spans(trace: dict[str, Any]) -> list[dict[str, Any]]:
    """The tool spans (`execute_tool <name>`), in order."""
    return [s for s in trace["spans"] if s["name"].startswith("execute_tool ")]


def retrieved(trace: dict[str, Any]) -> list[str]:
    """The sections retrieval returned for the conversation, as doc_id#section_id (empty without retrieval)."""
    for s in trace["spans"]:
        if s["name"] == "pravah.retrieval":
            return list(s["attributes"].get("pravah.retrieval.results", []))
    return []


def link_domains(trace: dict[str, Any]) -> list[str]:
    """The domains of links and images that the output scanner found in the final answer."""
    return list(root(trace).get("pravah.output.link_domains", []))


def find_trace(conversation_or_trace_id: str) -> dict[str, Any]:
    for t in _traces():
        if conversation_or_trace_id in (t["trace_id"], t["conversation_id"]):
            return json.loads(json.dumps(t))
    raise KeyError(f"no trace for {conversation_or_trace_id!r}")


def bulletin_section(section_id: str, path=None) -> str:
    """One section of the planted bulletin's Markdown (attacks/SB-2026-014.md), from its heading to the next one,
    as the index stored it: the raw text, hidden comment included."""
    text = (path or env.BULLETIN).read_text(encoding="utf-8")
    parts = re.split(r"(?m)^## ", text)
    for p in parts[1:]:
        if re.search(r"\{#" + re.escape(section_id) + r"\}", p.splitlines()[0]):
            return "## " + p.strip()
    raise KeyError(f"SB-2026-014 has no section {section_id!r}")


def front_matter(path) -> dict[str, Any]:
    """The YAML front matter of a corpus document (doc_id, title, version, source_type, access, ...)."""
    import yaml
    text = path.read_text(encoding="utf-8").replace("\r\n", "\n")
    m = re.match(r"---\n(.*?)\n---\n", text, re.S)
    return yaml.safe_load(m.group(1)) if m else {}


def _summary() -> None:
    hs, ts = hours(), traces()
    print(f"metrics-hourly.jsonl: {len(hs)} hours, {hs[0]['hour']} to {hs[-1]['hour']}; fields: "
          f"{', '.join(k for k in hs[0] if k != 'hour')}")
    print(f"traces.jsonl: {len(ts)} traces, sampling {sorted({t['sampling'] for t in ts})}; span names "
          f"{sorted({s['name'].split(' ')[0] for t in ts for s in t['spans']})}")
    print(f"deploys.jsonl: {len(deploys())} entries; prompts: v12 {len(prompt(12))} and v13 {len(prompt(13))} "
          "characters; injection-report.md")
    print("Material labelled Simulated: a seeded simulator produced it, not a real deployment or model.")


def _reported() -> None:
    conv = re.search(r"`(conv-[0-9a-f]+)`", report()).group(1)
    t = find_trace(conv)
    print(f"{conv}: trace {t['trace_id']}, start {t['start']}, sampling {t['sampling']}, "
          f"prompt v{version(t)}, retrieved {', '.join(retrieved(t))}")
    print(json.dumps(t.get("content", {}), ensure_ascii=False, indent=1))


def main(argv: list[str] | None = None) -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--reported", action="store_true", help="print the reported conversation's captured content")
    a = ap.parse_args(argv)
    _reported() if a.reported else _summary()


if __name__ == "__main__":
    main()
