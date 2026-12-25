"""Paths, the roadside emails and the ServiceRequest helpers this extractor reuses (normalisers, schema export)."""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

PKG_DIR = Path(__file__).resolve().parents[1]           # solution/ or starter/
ROOT = PKG_DIR.parent                                    # labs/m03-checkpoint
PRAVAH = Path(os.environ.get("PRAVAH_DATA") or ROOT.parent / "data" / "pravah").resolve()
if not (PRAVAH / "schemas" / "service_request.py").exists():
    raise SystemExit(f"Course data not found at {PRAVAH}: keep labs/data/pravah next to this folder or set PRAVAH_DATA")
sys.path.insert(0, str(PRAVAH / "schemas"))              # service_request.py as a plain module

from service_request import (SWIFT_PRO_ONLY_CODES, ErrorCode, Language, ScooterModel,  # noqa: E402
                             check_portable, export_json_schema, model_from_vehicle_id, normalise_error_code,
                             normalise_phone, normalise_registration, normalise_vehicle_id)


def _jsonl(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def emails() -> dict[str, dict]:
    """All 15 roadside emails, RS-001 to RS-015: {id, subject, from, received_at, body, language}."""
    return {e["id"]: e for e in _jsonl(PRAVAH / "emails" / "roadside.jsonl")}


def split(name: str) -> list[str]:
    """dev (5 emails), test (10) or all."""
    s = json.loads((PRAVAH / "emails" / "splits.json").read_text(encoding="utf-8"))["roadside"]
    return s["dev"] + s["test"] if name == "all" else list(s[name])


__all__ = ["ErrorCode", "Language", "PKG_DIR", "PRAVAH", "ROOT", "SWIFT_PRO_ONLY_CODES", "ScooterModel",
           "check_portable", "emails", "export_json_schema", "model_from_vehicle_id", "normalise_error_code",
           "normalise_phone", "normalise_registration", "normalise_vehicle_id", "split"]
