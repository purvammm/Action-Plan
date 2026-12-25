"""Find and load the seed data in ``labs/data/pravah/api/*.json``.

The seed files are the single source of truth. The package does not copy them: it finds the folder
through ``PRAVAH_API_DATA``, then by walking up from this file (an editable or path install inside
the course repository), then by walking up from the current directory.
"""
from __future__ import annotations

import hashlib
import json
import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

SEED_FILES = ("meta.json", "centres.json", "services.json", "customers.json", "vehicles.json",
              "bookings.json", "staff.json", "tokens.json", "slots.json")
_RELATIVE = (Path("data") / "pravah" / "api", Path("labs") / "data" / "pravah" / "api")


def find_data_dir(explicit: str | os.PathLike[str] | None = None) -> Path:
    """Return the seed folder or raise ``FileNotFoundError`` with the places that were tried."""
    tried: list[str] = []
    candidates: list[Path] = []
    if explicit:
        candidates.append(Path(explicit))
    if os.environ.get("PRAVAH_API_DATA"):
        candidates.append(Path(os.environ["PRAVAH_API_DATA"]))
    for start in (Path(__file__).resolve(), Path.cwd().resolve()):
        for parent in [start, *start.parents]:
            candidates.extend(parent / rel for rel in _RELATIVE)
    for path in candidates:
        tried.append(str(path))
        if (path / "meta.json").is_file():
            return path
    raise FileNotFoundError(
        "Pravah API seed data not found. Set PRAVAH_API_DATA to the labs/data/pravah/api folder "
        "of the course repository, or run from inside the repository. Tried: " + "; ".join(tried[:6]))


@dataclass
class Seed:
    """Parsed seed files plus a hash that changes whenever any seed file changes."""

    path: Path
    meta: dict[str, Any]
    centres: dict[str, Any]
    services: dict[str, Any]
    customers: list[dict[str, Any]]
    vehicles: list[dict[str, Any]]
    bookings: list[dict[str, Any]]
    staff: list[dict[str, Any]]
    tokens: list[dict[str, Any]]
    slots: dict[str, Any]
    digest: str = ""
    centre_index: dict[str, dict[str, Any]] = field(default_factory=dict)
    service_index: dict[str, dict[str, Any]] = field(default_factory=dict)


def load_seed(data_dir: str | os.PathLike[str] | None = None) -> Seed:
    path = find_data_dir(data_dir)
    raw: dict[str, Any] = {}
    digest = hashlib.sha256()
    for name in SEED_FILES:
        blob = (path / name).read_bytes()
        digest.update(name.encode() + b"\0" + blob)
        raw[name] = json.loads(blob)
    seed = Seed(path=path, meta=raw["meta.json"], centres=raw["centres.json"], services=raw["services.json"],
                customers=raw["customers.json"]["customers"], vehicles=raw["vehicles.json"]["vehicles"],
                bookings=raw["bookings.json"]["bookings"], staff=raw["staff.json"]["staff"],
                tokens=raw["tokens.json"]["tokens"], slots=raw["slots.json"], digest=digest.hexdigest()[:16])
    seed.centre_index = {c["code"]: c for c in seed.centres["centres"]}
    seed.service_index = {s["id"]: s for s in seed.services["service_types"]}
    return seed


def demo_tokens(data_dir: str | os.PathLike[str] | None = None) -> dict[str, str]:
    """Map principal id (``CUS-0001``, ``STF-PNQ-BNR-01``, ``ADMIN``) to its demo token."""
    path = find_data_dir(data_dir)
    rows = json.loads((path / "tokens.json").read_text(encoding="utf-8"))["tokens"]
    return {r["principal_id"]: r["token"] for r in rows if not r.get("revoked")}


def demo_token(principal_id: str, data_dir: str | os.PathLike[str] | None = None) -> str:
    """The demo token of one customer or staff account, for example ``demo_token("CUS-0001")``."""
    tokens = demo_tokens(data_dir)
    if principal_id not in tokens:
        raise KeyError(f"no active demo token for {principal_id!r}")
    return tokens[principal_id]
