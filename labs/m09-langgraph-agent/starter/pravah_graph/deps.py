"""The earlier labs this lab is built from, put on the import path.

Labs 5 to 8 are folders of code, not installed packages, so this module adds each one's package folder to
`sys.path`: `solution/` in a clone of the repository, else your own `starter/` once that lab passes. Set
MITRA_V0_DIR, MITRA_V1_DIR, BOOKING_AGENT_DIR or PRAVAH_MCP_DIR to use another folder.

| Lab | Package | What this lab uses |
|---|---|---|
| 5 | `mitra` | the 182 chunks, their recorded vectors, the grounded answer prompt and the citation checks |
| 6 | `mitra_v1` | BM25, weighted fusion at 0.8, condensing and translating the question |
| 7 | `booking_agent` | the raw Ollama client and its recordings, span records and redaction, argument checks, error hints, reply checks and hand-over texts |
| 8 | `pravah_mcp` | the MCP server, its client connection and the tool pins |
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

from . import config

LABS = {                     # package -> (lab folder, environment variable, lab number)
    "pravah_mcp": (config.M08, "PRAVAH_MCP_DIR", 8),
    "booking_agent": (config.M07, "BOOKING_AGENT_DIR", 7),
    "mitra_v1": (config.M06, "MITRA_V1_DIR", 6),
    "mitra": (config.M05, "MITRA_V0_DIR", 5),
}


def package_dir(package: str) -> Path:
    """The folder that holds `package`: the lab's solution/, else its starter/."""
    lab, variable, number = LABS[package]
    for sub in ("solution", "starter"):
        if (lab / sub / package / "__init__.py").exists():
            return lab / sub
    raise SystemExit(f"lab {number}'s package {package} was not found under {lab}: keep this lab next to "
                     f"{lab.name}, as in the repository, or set {variable} to that lab's folder")


def ensure() -> dict[str, Path]:
    """Put every earlier lab on the path (once) and return where each package came from."""
    found = {}
    for package in LABS:
        folder = package_dir(package)
        found[package] = folder
        if str(folder) not in sys.path:
            sys.path.append(str(folder))
    os.environ.setdefault("MITRA_V0", str(found["mitra"]))     # lab 6 looks for lab 5 through this variable
    return found


FOUND = ensure()
