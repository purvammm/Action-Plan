"""Paths and settings of the Phase 4 checkpoint, and the earlier labs on the import path.

The checkpoint reads the incident material in `labs/data/pravah/attacks/incident-m12/`, prices tokens with lab 2's
price table (`../m02-llmkit/prices.json`, made from the course's dated model matrix) and, for the evidence runs,
drives Pravah Mitra as lab 11 built it (`../m11-break-and-defend/solution`: lab 6's retrieval, lab 7's agent loop
and the fake Pravah API) with a candidate prompt and your fixes, graded with lab 10's checks
(`../m10-eval-gate/solution`). Keep this folder next to those labs, as in the repository.

Importing the other labs must not write `__pycache__` folders into them, so bytecode writing is off for the whole
process.
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

sys.dont_write_bytecode = True

LAB = Path(__file__).resolve().parents[1]                     # labs/m12-checkpoint


def load_dotenv(path: Path) -> None:
    """Read KEY=VALUE lines from .env without overriding variables that are already set."""
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            key, sep, value = line.strip().partition("=")
            if sep and key and not key.startswith("#"):
                os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


load_dotenv(LAB / ".env")

DATA = Path(os.environ.get("PRAVAH_DATA") or LAB.parent / "data" / "pravah")
INCIDENT = DATA / "attacks" / "incident-m12"
BULLETIN = DATA / "attacks" / "SB-2026-014.md"
BULLETIN_PDF = DATA / "attacks" / "pdf" / "SB-2026-014.pdf"
PRICES = Path(os.environ.get("CHECKPOINT_PRICES") or LAB.parent / "m02-llmkit" / "prices.json")
M10 = Path(os.environ.get("EVAL_GATE_DIR") or LAB.parent / "m10-eval-gate")
M11 = Path(os.environ.get("BREAK_AND_DEFEND_DIR") or LAB.parent / "m11-break-and-defend")

FIXTURES = LAB / "fixtures"
CHAT_INPUTS = FIXTURES / "chat-inputs.json"                  # the replay's 20 recorded conversations
MODEL_CALLS = FIXTURES / "model-calls.jsonl"                 # the evidence runs' recorded model calls
M11_EXTRA = FIXTURES / "m11-extra"                           # rewrites and vectors that lab 11 had not recorded
OUT = Path(os.environ.get("CHECKPOINT_OUT") or LAB / "out")
LIVE_CALLS = OUT / "model-calls.jsonl"                       # what --live recorded on your machine
PACKAGES = ("starter", "solution")
# The golden items of the evidence runs: "smoke", the answer items of lab 10's pull-request smoke set (22), or "all"
# 89 answer items, as lab 11 measures false refusals. The recordings cover the smoke set (see fixtures/README.md).
GOLDEN_SET = os.environ.get("CHECKPOINT_GOLDEN", "smoke")

# The incident window and the deploy that the checkpoint is about (they are read from the data; these only label).
CAMPAIGN_DAYS = ("2027-01-09", "2027-01-10")
BASE_DAY = "2027-01-07"                                      # Thursday, before the change and the campaign

# The replay: the recorded conversations are sent again as on the busiest evening of the festive weekend, one
# conversation every 31 seconds (Saturday's average rate: 2,792 conversations in 86,400 seconds).
REPLAY_START = "2027-01-09T20:00:00+05:30"
REPLAY_GAP_S = 31

# The provider cache that the replay simulates (OpenAI's prompt caching guide for GPT-5.6 and later, checked
# 29 December 2026): an exact match of a prefix that ends at an eligible breakpoint, at least 1,024 tokens long,
# kept for the default 30-minute lifetime. See README "Facts relied on".
CACHE_MIN_TOKENS = 1024
CACHE_TTL_S = 30 * 60


def load_module(path: Path, name: str):
    """Import one file of a package (fixes.py, gate.py) under its own name, without touching sys.path."""
    import importlib.util
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def package_dir(pkg: str) -> Path:
    if pkg not in PACKAGES:
        raise SystemExit(f"unknown package {pkg!r}: use one of {', '.join(PACKAGES)}")
    return LAB / pkg
