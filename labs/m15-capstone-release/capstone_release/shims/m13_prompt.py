"""The answer prompt lab 13's service ships, read from the service's own code: what the release's eval gate measures.

Runs inside lab 13's locked environment (uv run --project ../m13-ship-it --locked), from lab 13's solution/:

    python shims/m13_prompt.py         # one JSON line: id, version, date, the file, the SHA-256 of the text

Nothing is copied and no id is written here: `pravah_ship.answer` is imported, so the prompt is `answer.SYSTEM`, the
object the answer path builds every request from, and the file is the one lab 13 read it from (`deps.ANSWER_V2`
today). If lab 13 changes its prompt, the next release gates the new one.
"""
from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path


def main() -> int:
    sys.path.insert(0, str(Path.cwd()))          # lab 13's solution/ (the runner starts us there)
    from pravah_ship import answer, deps

    p = answer.SYSTEM
    files = [v for k, v in vars(deps).items() if k.startswith("ANSWER") and isinstance(v, Path)]
    source = next((f for f in files if f.exists() and p.text in f.read_text(encoding="utf-8").replace("\r\n", "\n")),
                  None)
    print(json.dumps({"id": p.id, "version": p.version, "date": p.date, "constant": answer.ANSWER_ID,
                      "file": str(source.resolve()) if source else None,
                      "text_sha256": hashlib.sha256(p.text.encode("utf-8")).hexdigest()}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
