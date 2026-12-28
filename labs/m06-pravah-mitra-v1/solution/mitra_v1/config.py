"""Settings for Pravah Mitra v1: where lab 5's package is, the shipped retrieval configuration, the models and paths.

Lab 6 builds on lab 5 by importing its `mitra` package (chunks, embeddings and their cache, the pgvector table with
row-level security, the grounded prompt and the citation checks), not by copying it. Lab 5's package is not an
installable distribution, so this module puts its folder on the import path: `../m05-pravah-mitra-v0/solution`
in a clone, or your own `../m05-pravah-mitra-v0/starter` once lab 5 passes (set MITRA_V0 to choose another).

Everything can be overridden in `.env` (copy `.env.example`) or the environment. Changing TODAY, K, a model, a prompt
or the shipped configuration changes the requests, so the recorded fixtures no longer replay: re-record with --live.
"""
from __future__ import annotations

import os
import sys
from dataclasses import dataclass, replace
from pathlib import Path

LAB = Path(__file__).resolve().parents[2]            # labs/m06-pravah-mitra-v1


def load_dotenv(path: Path) -> None:
    """Read KEY=VALUE lines from .env without overriding variables that are already set."""
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            key, sep, value = line.strip().partition("=")
            if sep and key and not key.startswith("#"):
                os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


load_dotenv(LAB / ".env")                            # before lab 5's config reads the same variables

V0_LAB = LAB.parent / "m05-pravah-mitra-v0"


def _v0_package() -> Path:
    if os.environ.get("MITRA_V0"):
        return Path(os.environ["MITRA_V0"]).expanduser().resolve()
    for folder in (V0_LAB / "solution", V0_LAB / "starter"):
        if (folder / "mitra" / "__init__.py").exists():
            return folder
    return V0_LAB / "solution"


V0_PKG = _v0_package()
if not (V0_PKG / "mitra" / "__init__.py").exists():
    raise SystemExit(f"Lab 5's package is missing: expected {V0_PKG / 'mitra'}. Keep labs/m05-pravah-mitra-v0 next to "
                     "this lab (as in the repository), or set MITRA_V0 to the folder that contains your mitra/.")
if str(V0_PKG) not in sys.path:
    sys.path.insert(0, str(V0_PKG))

from mitra import config as V0  # noqa: E402  lab 5's settings: data, database, Ollama, request date, k, models

DATA, DATABASE_URL, OLLAMA_HOST, TODAY, K = V0.DATA, V0.DATABASE_URL, V0.OLLAMA_HOST, V0.TODAY, V0.K
EMBED_MODEL, CHAT_MODEL, TABLE = V0.EMBED_MODEL, V0.CHAT_MODEL, V0.TABLE
JUDGE_MODEL = CHAT_MODEL                             # local.small, pinned by digest in every report (lesson 10.4)
REWRITE_MODEL = CHAT_MODEL                           # condensing and translation: local.small (lesson 6.2)
LIVE_MODEL = os.environ.get("LIVE_MODEL", f"ollama:{CHAT_MODEL}")   # generation for --live (an llmkit route)
DAILY_TOKENS = int(os.environ.get("MITRA_DAILY_TOKENS", "1500000"))

PROMPTS, FIXTURES, CACHE, OUT = LAB / "prompts", LAB / "fixtures", LAB / ".cache", LAB / "out"
SPLIT = LAB / "split.json"
V0_FIXTURES = V0_LAB / "fixtures"                    # lab 5's recorded vectors and answers (the "before")
PRICES = LAB.parent / "m02-llmkit" / "prices.json"

CANDIDATES = 50          # each leg's window; at this corpus size it covers most readable chunks (see hybrid.py)
RANKING_DEPTH = 10       # sections kept per run for error analysis (as lab 5)


@dataclass(frozen=True)
class Settings:
    """One retrieval configuration. `v1` below is what ships; the others are the measured alternatives."""
    name: str
    vectors: bool = True             # the dense leg (lab 5's pgvector search)
    lexical: bool = False            # the BM25 leg over the chunks the session may read
    fusion: str = "none"             # none | weighted | rrf
    alpha: float = 0.7               # weight on the dense leg after min-max (weighted fusion)
    rrf_k: int = 60
    router: bool = False             # pin error-code-reference#e-NN for a code E-NN in the search text
    condense: bool = False           # follow-ups: search with the standalone question
    translate: bool = False          # Hindi and Hinglish: English to BM25, both queries to the vectors
    rerank: int = 0                  # 0 = off; else cross-encoder over the first stage's top N
    window: int = 0                  # 0 = min-max over every readable chunk; N = over each leg's top N only


ALPHA_GRID = [round(a / 10, 1) for a in range(11)]  # searched on the dev split only (evaluate.choose_alpha)
ALPHA = 0.8              # what that search chose: the best dev recall@5, ties broken by dev MRR@5

V0_SETTINGS = Settings("v0: vectors (lab 5)")
V1_SETTINGS = Settings("v1: hybrid 0.8 + condense + translate", lexical=True, fusion="weighted", alpha=ALPHA,
                       condense=True, translate=True)
STAGES = [               # cumulative, in the order lab 6 adds them; the last one is v1
    V0_SETTINGS,
    Settings("+ BM25, weighted fusion 0.8", lexical=True, fusion="weighted", alpha=ALPHA),
    Settings("+ condense follow-ups", lexical=True, fusion="weighted", alpha=ALPHA, condense=True),
    V1_SETTINGS,
]
OPTIONS = [              # measured on top of v1 and not shipped (the dev split did not support them)
    replace(V1_SETTINGS, name="v1 + identifier router", router=True),
    replace(V1_SETTINGS, name="v1 + cross-encoder, top 10", rerank=10),
    replace(V1_SETTINGS, name="v1 + cross-encoder, top 20", rerank=20),
]
COMPARED = [             # other first stages, for the comparison with lessons 6.1 and 6.2
    Settings("BM25 only", vectors=False, lexical=True),
    Settings("RRF k=60", lexical=True, fusion="rrf"),
    Settings("weighted 0.7 (lesson 6.1)", lexical=True, fusion="weighted", alpha=0.7),
    Settings("vectors + condense + translate", condense=True, translate=True),
    replace(V1_SETTINGS, name="v1 with RRF k=60 instead", fusion="rrf"),
    replace(V1_SETTINGS, name="v1, min-max over each leg's top 50", window=CANDIDATES),
]
