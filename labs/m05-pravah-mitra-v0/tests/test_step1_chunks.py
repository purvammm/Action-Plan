"""Step 1: heading-aware chunks (corpus.chunk_document). Lesson 5.3."""
from __future__ import annotations

import hashlib
import json
import re

from conftest import FIXTURES


def text_hash(title: str, text: str) -> str:
    """As in tools/record_chunks.py."""
    return hashlib.sha256(json.dumps([title, text], ensure_ascii=False).encode("utf-8")).hexdigest()[:16]


def section_text(doc, section_id):
    from mitra import corpus
    return next(text for _, sid, text in corpus.SECTION.findall(doc.body) if sid == section_id)


def test_step1_one_chunk_per_section(by_doc):
    from mitra import corpus
    doc = by_doc["warranty-v2"]
    out = corpus.chunk_document(doc)
    assert [c["id"] for c in out][:3] == ["warranty-v2#summary", "warranty-v2#scope", "warranty-v2#coverage-periods"]
    assert len(out) == 12, "warranty-v2 has 12 level-2 sections and no long table"
    first = out[0]
    assert set(first) == {"id", "section_id", "title", "text"}
    assert first["section_id"] == "summary" and first["title"] == "Summary"
    assert first["text"] == section_text(doc, "summary").strip(), "a chunk's text is its section's text, stripped"


def test_step1_preamble_is_not_a_chunk(by_doc):
    from mitra import corpus
    texts = [c["text"] for c in corpus.chunk_document(by_doc["price-list-2026"])]
    assert not any("Illustrative course document" in t for t in texts), \
        "the title and disclaimer before the first section are not a chunk"


def test_step1_long_table_split_by_rows_with_header(by_doc):
    from mitra import corpus
    doc = by_doc["price-list-2026"]
    pieces = [c for c in corpus.chunk_document(doc) if c["section_id"] == "price-table"]
    assert [c["id"] for c in pieces] == [f"price-list-2026#price-table/{n}" for n in (1, 2, 3)], \
        "the 58-row price table becomes three pieces, numbered from 1"
    table = [line for line in section_text(doc, "price-table").strip().splitlines() if line.startswith("|")]
    header, rows = table[:2], table[2:]
    assert len(rows) == 58
    seen = []
    for c in pieces:
        lines = c["text"].splitlines()
        assert lines[:2] == header, f"{c['id']} must start with the header row and its separator"
        assert c["title"] == "Parts, labour and service prices", "every piece keeps its section heading"
        seen += lines[2:]
    assert [len(c["text"].splitlines()) - 2 for c in pieces] == [20, 20, 18], "pieces of ROWS_PER_PIECE rows"
    assert seen == rows, "every row appears exactly once, in order"


def test_step1_short_tables_stay_whole(by_doc):
    from mitra import corpus
    ids = [c["id"] for c in corpus.chunk_document(by_doc["manual-swift-pro"])]
    assert "manual-swift-pro#tyre-pressures" in ids and not any("/" in i for i in ids)


def all_chunks(docs):
    """Step 1 over every document: (document, chunk dict) pairs."""
    from mitra import corpus
    return [(d, c) for d in docs for c in corpus.chunk_document(d)]


def test_step1_whole_corpus(docs):
    ids = [c["id"] for _, c in all_chunks(docs)]
    assert len(ids) == 182, "17 documents, 180 sections, the price table in 3 pieces: 182 chunks"
    assert len(set(ids)) == 182, "chunk ids are unique"


def test_step1_chunks_match_the_recorded_run(docs):
    """The recorded answers replay only for the same chunks. fixtures/chunks.json holds a fingerprint of every chunk
    of the reference chunker (heading and text); every chunk id the recorded runs retrieved must exist too."""
    recorded = json.loads((FIXTURES / "chunks.json").read_text(encoding="utf-8"))["chunks"]
    mine = {c["id"]: text_hash(c["title"], c["text"]) for _, c in all_chunks(docs)}
    missing, extra = sorted(set(recorded) - set(mine)), sorted(set(mine) - set(recorded))
    assert not missing and not extra, f"chunk ids differ from the recorded run: missing {missing[:4]}, extra {extra[:4]}"
    differ = [cid for cid, h in mine.items() if recorded[cid] != h]
    assert not differ, f"{len(differ)} chunks differ from the recorded run (heading or text), for example {differ[:4]}"
    used = set()
    for line in (FIXTURES / "answers.jsonl").read_text(encoding="utf-8").splitlines():
        if line.strip():
            used.update(json.loads(line)["chunks"])
    assert used <= set(mine), f"chunk ids the recorded runs used are missing: {sorted(used - set(mine))[:4]}"


def test_step1_ids_cite_sections(docs):
    for d, c in all_chunks(docs):
        assert re.fullmatch(rf"{re.escape(d.doc_id)}#{c['section_id']}(/\d+)?", c["id"]), c["id"]
