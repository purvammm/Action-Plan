"""Write prices.json from the course's dated model matrix (run inside the course repository).

  uv run python tools/make_prices.py ../../src/content

Learners outside the repository edit prices.json by hand from the providers' pricing pages and update `checked`.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import yaml

PROVIDER = {"OpenAI": "openai", "Anthropic": "anthropic", "Google": "gemini", "Ollama": "ollama"}


def main(content: str) -> None:
    root = Path(content)
    models, checked = [], ""
    for name in ("matrix.yaml", "matrix-local.yaml"):
        doc = yaml.safe_load((root / name).read_text(encoding="utf-8"))
        checked = checked or str(doc.get("checked", ""))
        models += doc.get("models", [])
    prices = {}
    for m in models:
        prov = "ollama" if str(m.get("provider", "")).startswith("Ollama") else PROVIDER.get(m.get("provider"))
        if not prov or not m.get("price") or str(m["id"]).startswith(("text-embedding", "embeddinggemma")):
            continue
        p = {k: float(v) for k, v in m["price"].items() if v is not None}
        prices[f"{prov}:{m['id']}"] = p
    out = {"checked": checked, "source": "course model matrix (src/content/matrix*.yaml), USD per 1M tokens, Standard tier",
           "prices": prices}
    Path(__file__).resolve().parent.parent.joinpath("prices.json").write_text(json.dumps(out, indent=1) + "\n", encoding="utf-8")
    print(f"prices.json: {len(prices)} models, checked {checked}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "../../src/content")
