"""Settings for lab 12b: paths, the earlier labs this one imports, the serving settings and the routing policies.

The lab builds on three earlier labs and imports them instead of copying them:

- lab 12a (`../m12-small-model`): the tuned router (its GGUF file, its prompts, its ticket data and its scorer);
- lab 10 (`../m10-eval-gate`): the golden set, Pravah Mitra v1's grounded answers and the pinned faithfulness judge;
- lab 2 (`../m02-llmkit`): the provider-neutral client and the dated price table.

Large files stay outside the repository: lab 12a's GGUF in M12_WORK (default ~/.cache/pravah-m12a), this lab's raw
server logs in M12B_WORK (default ~/.cache/pravah-m12b). Everything can be overridden in `.env` (copy
`.env.example`) or the environment.
"""
from __future__ import annotations

import os
import sys
import tomllib
from functools import lru_cache
from pathlib import Path

LAB = Path(__file__).resolve().parents[2]                    # labs/m12-serve-route
PACKAGE_DIR = Path(__file__).resolve().parent.parent.name    # "solution" or "starter"


def load_dotenv(path: Path) -> None:
    """Read KEY=VALUE lines from .env without overriding variables that are already set."""
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            key, sep, value = line.strip().partition("=")
            if sep and key and not key.startswith("#"):
                os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


load_dotenv(LAB / ".env")


def _path(name: str, default: Path) -> Path:
    return Path(os.environ.get(name, str(default))).expanduser()


DATA = _path("PRAVAH_DATA", LAB.parent / "data" / "pravah")
FIXTURES = LAB / "fixtures"
OUT = _path("M12B_OUT", LAB / "out")
WORK = _path("M12B_WORK", Path.home() / ".cache" / "pravah-m12b")       # raw server logs (not needed to verify)
PROMPTS = LAB / "prompts"
POLICIES = LAB / "routing" / "policies.toml"
PRICES = _path("M12B_PRICES", LAB.parent / "m02-llmkit" / "prices.json")

# Lab 12a: the tuned model and the code that scores it. Its package is not an installable distribution, so its folder
# goes on the import path (your own ../m12-small-model/starter works too once it passes: set PRAVAH_ROUTER).
M12A_LAB = LAB.parent / "m12-small-model"
ROUTER_PKG = _path("PRAVAH_ROUTER", M12A_LAB / "solution")
M12A_WORK = _path("M12_WORK", Path.home() / ".cache" / "pravah-m12a")
GGUF = _path("M12B_GGUF", M12A_WORK / "gguf" / "pravah-router-Q8_0.gguf")

# Lab 10: the golden set, the system under test and the judge (put on the path the same way, only when needed).
EVALGATE_PKG = _path("EVALGATE", LAB.parent / "m10-eval-gate" / "solution")

# Serving (laptop path): llama.cpp's llama-server. THREADS defaults to the physical cores of a 4-core, 8-thread
# machine; on a shared or busy CPU fewer threads than logical CPUs avoids the stalls the README describes.
LLAMA_SERVER = os.environ.get("LLAMA_SERVER", "llama-server")
LLAMA_HOST = os.environ.get("LLAMA_HOST", "127.0.0.1")
LLAMA_PORT = int(os.environ.get("LLAMA_PORT", "8091"))
THREADS = int(os.environ.get("M12B_THREADS", "4"))
CTX_PER_SLOT = int(os.environ.get("M12B_CTX_PER_SLOT", "1024"))   # router prompt (about 100 tokens) + 96 out
SERVED_NAME = "pravah-router"                                      # the alias clients put in "model"
OLLAMA_HOST = os.environ.get("OLLAMA_HOST", "http://127.0.0.1:11434")
if "://" not in OLLAMA_HOST:
    OLLAMA_HOST = "http://" + OLLAMA_HOST
os.environ["OLLAMA_HOST"] = OLLAMA_HOST                            # llmkit reads the same variable

LEVELS = (1, 4, 16)                                                # concurrent users
REQUESTS = {1: 120, 4: 240, 16: 480}                               # requests per level (hundreds at 16)
MAX_NEW_TOKENS = 96                                                # as lab 12a's router decodes
DAILY_TOKENS = int(os.environ.get("M12B_DAILY_TOKENS", "4000000"))  # llmkit's budget for live hosted calls


def add_path(folder: Path, package: str, what: str) -> None:
    if not (folder / package / "__init__.py").exists():
        raise SystemExit(f"{what} is missing: expected {folder / package}. Keep the course's labs/ folder together "
                         "(as in the repository) or set the variable named in .env.example.")
    if str(folder) not in sys.path:
        sys.path.insert(0, str(folder))


def router():
    """Lab 12a's modules: (config, data, prompts, evaluate)."""
    add_path(ROUTER_PKG, "pravah_router", "Lab 12a's package")
    os.environ.setdefault("PRAVAH_DATA", str(DATA))
    from pravah_router import config as C12, data as D12, evaluate as E12, prompts as P12
    return C12, D12, P12, E12


@lru_cache(maxsize=None)
def policies() -> dict:
    """routing/policies.toml: the hosted tiers (route and stand-in), the conversation mix, the token profiles, the
    illustrative GPU price and the policies themselves."""
    return tomllib.loads(POLICIES.read_text(encoding="utf-8"))


def tier(name: str) -> dict:
    t = policies()["tiers"][name]
    return {"name": name, **t}


def live_routes() -> dict[str, str]:
    """The hosted route for each tier in a --live run; M12B_ROUTE_<TIER> overrides it (for example a free key's
    model such as gemini:<id>; prices then come from that model's row in the price table)."""
    return {name: os.environ.get(f"M12B_ROUTE_{name.upper()}", t["hosted"]) for name, t in policies()["tiers"].items()}
