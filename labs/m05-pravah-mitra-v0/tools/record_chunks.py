"""Maintainers: write fixtures/chunks.json, a fingerprint of every chunk the reference chunker makes (id, heading
and a hash of the text), so the step 1 tests can name the chunks that differ from the recorded run, also in the
course app's download, which carries no recorded vectors. Run it after changing the chunker or the documents:

  uv run python tools/record_chunks.py
"""
from __future__ import annotations

import hashlib
import json
import sys
import time
from pathlib import Path

LAB = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(LAB / "solution"))

from mitra import corpus  # noqa: E402


def text_hash(title: str, text: str) -> str:
    return hashlib.sha256(json.dumps([title, text], ensure_ascii=False).encode("utf-8")).hexdigest()[:16]


def main() -> None:
    chunks = {c["id"]: text_hash(c["title"], c["text"])
              for d in corpus.load_documents() for c in corpus.chunk_document(d)}
    out = {"what": "id -> first 16 hex digits of SHA-256 over [heading, text] for every chunk of the reference "
                   "chunker; tests/test_step1_chunks.py compares yours with it",
           "chunker": corpus.CHUNKER, "recorded": time.strftime("%Y-%m-%d"), "count": len(chunks), "chunks": chunks}
    path = LAB / "fixtures" / "chunks.json"
    path.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {path.relative_to(LAB)} with {len(chunks)} chunks")


if __name__ == "__main__":
    main()
