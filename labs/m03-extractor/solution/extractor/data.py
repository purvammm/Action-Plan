"""Where the course data lives, and loaders for the labelled emails."""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

LAB = Path(__file__).resolve().parents[2]
PRAVAH = Path(os.environ.get("PRAVAH_DATA") or LAB.parent / "data" / "pravah").resolve()
if not (PRAVAH / "schemas" / "service_request.py").exists():
    raise SystemExit(f"Course data not found at {PRAVAH}: keep labs/data/pravah next to this lab or set PRAVAH_DATA")
sys.path.insert(0, str(PRAVAH))

from schemas.service_request import (CRITICAL_CODES, SCORED_FIELDS, ServiceRequest, export_json_schema,  # noqa: E402
                                     model_from_vehicle_id, normalise_vehicle_id, score_fields)


def _jsonl(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def emails() -> dict[str, dict]:
    return {e["id"]: e for e in _jsonl(PRAVAH / "emails" / "emails.jsonl")}


def labels() -> dict[str, dict]:
    return {row["id"]: row for row in _jsonl(PRAVAH / "emails" / "labels.jsonl")}


def split(name: str) -> list[str]:
    s = json.loads((PRAVAH / "emails" / "splits.json").read_text(encoding="utf-8"))["emails"]
    return s["dev"] + s["test"] if name == "all" else list(s[name])


__all__ = ["CRITICAL_CODES", "LAB", "PRAVAH", "SCORED_FIELDS", "ServiceRequest", "emails", "export_json_schema",
           "labels", "model_from_vehicle_id", "normalise_vehicle_id", "score_fields", "split"]
