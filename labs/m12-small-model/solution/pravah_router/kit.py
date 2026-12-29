"""Pack what the notebook needs into one zip for Kaggle or Colab: this package, prompts/ and the ticket data.

    uv run python -m pravah_router.kit                # -> out/pravah-m12a-kit.zip (about 1 MB)

Upload the zip to the notebook (Kaggle: Add Input -> Upload -> New dataset; Colab: the Files pane), and the first
cells unpack it and point PRAVAH_DATA and M12_PROMPTS at it. Only synthetic course data is packed; no keys, no
model weights.
"""
from __future__ import annotations

import sys
import zipfile
from pathlib import Path

from . import config as C

DATA_FILES = ["tickets/train.jsonl", "tickets/validation.jsonl", "tickets/test.jsonl", "tickets/label-noise.jsonl",
              "schemas/__init__.py", "schemas/service_request.py", "schemas/roadside_request.py", "schemas/intents.json",
              "README.md"]


def build(out: Path) -> Path:
    pkg = Path(__file__).resolve().parent
    out.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted(pkg.glob("*.py")):
            z.write(f, f"kit/pravah_router/{f.name}")
        for f in sorted(C.PROMPTS.glob("*.md")):
            z.write(f, f"kit/prompts/{f.name}")
        for rel in DATA_FILES:
            z.write(C.DATA / rel, f"kit/data/pravah/{rel}")
    return out


def main(argv: list[str] | None = None) -> int:
    out = build(C.OUT / "pravah-m12a-kit.zip")
    with zipfile.ZipFile(out) as z:
        n = len(z.namelist())
    print(f"wrote {out} ({out.stat().st_size / 1e6:.1f} MB, {n} files): upload it to Kaggle or Colab")
    return 0


if __name__ == "__main__":
    sys.exit(main())
