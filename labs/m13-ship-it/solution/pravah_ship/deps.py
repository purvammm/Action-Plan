"""The earlier labs this service is built from, put on the import path.

Labs 2 and the shared fake API are installable packages: `uv sync` installs them from `../m02-llmkit/solution` and
`../shared/pravah_api` (path dependencies in pyproject.toml). Labs 5, 6, 7, 11 and 12a are folders of code, not
distributions, so this module adds each one's package folder to `sys.path`, the way labs 9, 10 and 11 do: the lab's
`solution/` in a clone of the repository, else your own `starter/` once that lab passes. Nothing is copied.

| Lab | Package | What the service uses |
|---|---|---|
| 2 | `llmkit` | the dated price table, the daily token budget, the OpenAI adapter and errors of the hosted back end |
| 5 | `mitra` | the chunker, the embedding contract and the recorded chunk vectors, the grounded-answer schema and checks |
| 6 | `mitra_v1` | the v1 retrieval: BM25 and vectors fused at 0.8, condensed follow-ups, Hindi and Hinglish translated |
| 7 | `booking_agent` | the raw agent loop's pieces (through lab 11), the emergency rule and the hand-over texts |
| 11 | `mitra_shield` | the B6 build: five defence layers, identity from the session, the agent loop, SB-2026-014 ingested clean |
| 12a | `pravah_router` | the 12 intents, the training tickets and the router prompts, for the policy in router-policy.yaml |

The answer prompt is a setting (PRAVAH_ANSWER_PROMPT, default `mitra-answer.v1`, lab 5's). Its id is looked up in
PROMPT_DIRS in the order lab 10's gate uses (lab 10's prompts/, then lab 9's, then lab 5's), so the id the gate
passed names the same file here; a folder that is missing is skipped.

Set MITRA_SHIELD_DIR or PRAVAH_ROUTER_DIR to use another folder (for example your own starter/).
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

LAB = Path(__file__).resolve().parents[2]            # labs/m13-ship-it
LABS = LAB.parent                                    # labs/

PACKAGES = {                                         # package -> (lab folder, environment variable, lab number)
    "mitra_shield": (LABS / "m11-break-and-defend", "MITRA_SHIELD_DIR", "11"),
    "pravah_router": (LABS / "m12-small-model", "PRAVAH_ROUTER_DIR", "12a"),
}
INSTALLED = {                                        # uv installs these; a bare checkout can still find them
    "llmkit": LABS / "m02-llmkit" / "solution" / "src",
    "pravah_api": LABS / "shared" / "pravah_api" / "src",
}
PROMPT_DIRS = (LABS / "m10-eval-gate" / "prompts", LABS / "m09-langgraph-agent" / "prompts",
               LABS / "m05-pravah-mitra-v0" / "prompts")   # answer prompts by id, in lab 10's lookup order


def package_dir(package: str) -> Path:
    """The folder that holds `package`: the environment variable's folder, else the lab's solution/, else starter/."""
    lab, variable, number = PACKAGES[package]
    if os.environ.get(variable):
        return Path(os.environ[variable]).expanduser().resolve()
    for sub in ("solution", "starter"):
        if (lab / sub / package / "__init__.py").exists():
            return lab / sub
    raise SystemExit(f"lab {number}'s package {package} was not found under {lab}: keep this lab next to {lab.name}, "
                     f"as in the repository, or set {variable} to the folder that contains {package}/")


def ensure() -> dict[str, Path]:
    """Put every earlier lab on the path (once) and return where each package came from."""
    found: dict[str, Path] = {}
    for package, src in INSTALLED.items():
        try:
            __import__(package)
        except ImportError:
            if src.is_dir() and str(src) not in sys.path:
                sys.path.append(str(src))
        found[package] = src
    for package in PACKAGES:
        folder = package_dir(package)
        found[package] = folder
        if str(folder) not in sys.path:
            sys.path.append(str(folder))
    import mitra_shield.config  # noqa: F401  lab 11's settings put labs 6 and 7 on the path, and lab 6's lab 5
    return found


# Lab 5 fixes the request date when it is imported (customers always search as of that day, row-level security and
# the effective-date filter included). The service's date is PRAVAH_TODAY: in the labs the fake API's fixed clock.
os.environ.setdefault("MITRA_TODAY", os.environ.get("PRAVAH_TODAY", "2027-01-11"))
FOUND = ensure()
