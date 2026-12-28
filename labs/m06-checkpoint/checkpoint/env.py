"""Paths and imports. The checkpoint builds on lab 6 (`mitra_v1`), which builds on lab 5 (`mitra`): this module puts
lab 6's package on the import path (`../m06-pravah-mitra-v1/solution` in a clone, or your own `starter` once lab 6
passes; set MITRA_V1 to choose another folder), and lab 6's config adds lab 5's.
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

LAB = Path(__file__).resolve().parents[1]            # labs/m06-checkpoint


def load_dotenv(path: Path) -> None:
    """Read KEY=VALUE lines from .env without overriding variables that are already set."""
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            key, sep, value = line.strip().partition("=")
            if sep and key and not key.startswith("#"):
                os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


load_dotenv(LAB / ".env")                            # before labs 5 and 6 read the same variables

LAB6 = LAB.parent / "m06-pravah-mitra-v1"


def _v1_package() -> Path:
    if os.environ.get("MITRA_V1"):
        return Path(os.environ["MITRA_V1"]).expanduser().resolve()
    for folder in (LAB6 / "solution", LAB6 / "starter"):
        if (folder / "mitra_v1" / "__init__.py").exists():
            return folder
    return LAB6 / "solution"


V1_PKG = _v1_package()
if not (V1_PKG / "mitra_v1" / "__init__.py").exists():
    raise SystemExit(f"Lab 6's package is missing: expected {V1_PKG / 'mitra_v1'}. Keep labs/m06-pravah-mitra-v1 next "
                     "to this folder (as in the repository), or set MITRA_V1 to the folder that contains mitra_v1/.")
if str(V1_PKG) not in sys.path:
    sys.path.insert(0, str(V1_PKG))
if str(LAB) not in sys.path:
    sys.path.insert(0, str(LAB))

from mitra_v1 import config as C6  # noqa: E402  lab 6's settings (and, through them, lab 5's)

DATA = C6.DATA                                       # labs/data/pravah
ARCHIVE = LAB / "archive" / "2025"                   # the folder the weekend job merged back into its sources
MANIFEST = LAB / "manifest.yaml"                     # the content team's register of published documents
TRAPS = LAB / "trap-questions.json"
FIXTURES, CACHE, OUT = LAB / "fixtures", LAB / ".cache", LAB / "out"
PACKAGES = ("starter", "solution")
