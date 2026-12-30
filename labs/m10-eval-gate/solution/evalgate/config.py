"""Settings for lab 10's eval gate: where the system under test comes from, the models, and the files the gate reads.

The system under test is Pravah Mitra v1 from lab 6, imported rather than copied: lab 6's shipped retrieval, lab 5's
grounded answer loop with its citation checks, and lab 6's faithfulness judge. Lab 6's package is not an installable
distribution, so this module puts its folder on the import path: `../m06-pravah-mitra-v1/solution` in a clone, or
your own `../m06-pravah-mitra-v1/starter` once lab 6 passes (set MITRA_V1 to choose another). Lab 6's config then
puts lab 5's package on the path in the same way.

What this branch ships (the answer prompt and the generator) is read from release.toml, and the gate's rules from
gate.toml; the environment can override the prompt (GATE_PROMPT) for a one-off comparison.
"""
from __future__ import annotations

import os
import sys
import tomllib
from pathlib import Path

LAB = Path(__file__).resolve().parents[2]            # labs/m10-eval-gate


def load_dotenv(path: Path) -> None:
    """Read KEY=VALUE lines from .env without overriding variables that are already set."""
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            key, sep, value = line.strip().partition("=")
            if sep and key and not key.startswith("#"):
                os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


load_dotenv(LAB / ".env")                            # before labs 5 and 6 read the same variables

V1_LAB = LAB.parent / "m06-pravah-mitra-v1"


def _v1_package() -> Path:
    if os.environ.get("MITRA_V1"):
        return Path(os.environ["MITRA_V1"]).expanduser().resolve()
    for folder in (V1_LAB / "solution", V1_LAB / "starter"):
        if (folder / "mitra_v1" / "__init__.py").exists():
            return folder
    return V1_LAB / "solution"


V1_PKG = _v1_package()
if not (V1_PKG / "mitra_v1" / "__init__.py").exists():
    raise SystemExit(f"Lab 6's package is missing: expected {V1_PKG / 'mitra_v1'}. Keep labs/m06-pravah-mitra-v1 next "
                     "to this lab (as in the repository), or set MITRA_V1 to the folder that contains your mitra_v1/.")
if str(V1_PKG) not in sys.path:
    sys.path.insert(0, str(V1_PKG))

from mitra_v1 import config as V1  # noqa: E402  lab 6's settings, which import lab 5's

DATA, TODAY, K, OLLAMA_HOST = V1.DATA, V1.TODAY, V1.K, V1.OLLAMA_HOST
EMBED_MODEL = V1.EMBED_MODEL                         # local.embed, lab 5's recorded chunk vectors
REWRITE_MODEL = V1.REWRITE_MODEL                     # local.small: lab 6's translations for BM25
JUDGE_MODEL = V1.JUDGE_MODEL                         # local.small: lab 6's faithfulness judge v2, pinned
RETRIEVAL = V1.V1_SETTINGS                           # lab 6's shipped configuration, unchanged
V0_FIXTURES = V1.V0_FIXTURES                         # lab 5's recorded vectors of the 182 chunks

GOLDEN = DATA / "golden-set.jsonl"
CHECKS = LAB / "golden" / "checks.yaml"              # the grading notes as code, item by item
SMOKE = LAB / "golden" / "smoke.json"                # the 40-item stratified smoke set for pull requests
PROMPTS = LAB / "prompts"                            # this lab's prompts (the planted hotfix)
M09_PROMPTS = LAB.parent / "m09-langgraph-agent" / "prompts"   # lab 9's: mitra-answer.v2, which lab 13's service ships
V0_PROMPTS = V1.V0_LAB / "prompts"                   # lab 5's: mitra-answer.v1, the release and the stored baseline
PROMPT_DIRS = (PROMPTS, M09_PROMPTS, V0_PROMPTS)     # where an answer prompt id is looked up, in this order
FIXTURES, CACHE, OUT = LAB / "fixtures", LAB / ".cache", LAB / "out"
BASELINE = LAB / "baseline"
LABELS = LAB / "labels"
RELEASE, RULES = LAB / "release.toml", LAB / "gate.toml"
PRICES = LAB.parent / "m02-llmkit" / "prices.json"
DAILY_TOKENS = int(os.environ.get("GATE_DAILY_TOKENS", "2000000"))


def release() -> dict:
    """What this branch ships: {"answer_prompt", "generator"}; GATE_PROMPT overrides the prompt for one run."""
    rel = tomllib.loads(RELEASE.read_text(encoding="utf-8"))
    if os.environ.get("GATE_PROMPT"):
        rel["answer_prompt"] = os.environ["GATE_PROMPT"]
    return rel


def rules() -> dict:
    return tomllib.loads(RULES.read_text(encoding="utf-8"))
