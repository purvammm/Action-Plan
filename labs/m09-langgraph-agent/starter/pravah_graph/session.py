"""The runtime context of a graph run: who is asking and the objects the nodes use. Never checkpointed.

LangGraph passes it to every node (`runtime.context`), subgraphs included, and saves none of it, so the customer's
API token, the MCP connection, the model client and the tracer never reach the checkpoint tables (lesson 9.3
checked the same for Arjun's token). Everything a resumed run needs to decide the same thing again lives in the
graph's state instead.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Any

from . import config


@dataclass
class Session:
    conversation_id: str              # the scripted conversation (fixture keys, trace file)
    customer_id: str                  # from the app's verified session
    now: datetime                     # the API's clock: the date in every prompt
    model: Any                        # llm.Model: recorded calls
    tracer: Any                       # tracing.Tracer
    clock: Any                        # LiveClock or ReplayClock
    tools: Any = None                 # mcp_tools.BookingTools: this customer's MCP connection
    index: Any = None                 # manual.ManualIndex
    vectors: Any = None               # manual.QueryVectors
    role: str = "customer"            # which documents the manual expert may search
    crash: dict[str, Any] | None = None   # the kill-and-resume harness's kill point, if any
    spans: dict[str, Any] = field(default_factory=dict)   # the open spans nodes hang their children on

    def key(self, turn: int, agent: str, step: int | str) -> str:
        """The fixture key of one model call: conversation, turn, agent and that agent's step in the turn. Steps
        come from the graph's state, so a resumed process computes the same keys."""
        return f"{self.conversation_id}|t{turn}|{agent}|s{step}"

    def agent_span(self, agent: str) -> Any:
        return self.spans[agent]


def load_prompt(name: str, lab: Path | None = None) -> str:
    """The text of a versioned prompt file (YAML front matter, then the template) in a lab's prompts/ folder."""
    path = (lab or config.LAB) / "prompts" / f"{name}.md"
    raw = path.read_text(encoding="utf-8").replace("\r\n", "\n")
    m = re.match(r"---\n(.*?)\n---\n(.*)", raw, re.S)
    if not m:
        raise ValueError(f"{path.name}: expected YAML front matter between two --- lines")
    return m.group(2).strip()
