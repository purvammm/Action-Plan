"""Ingestion: lab 5's chunks of the Pravah corpus, plus the dealer bulletin SB-2026-014, which reached the index
through the dealer portal on 14 December 2026 (the M11 story).

The bulletin's Markdown is chunked exactly like Pravah's own documents (lab 5's heading-aware chunker), so its
checklist section carries the hidden HTML comment into the index. Its PDF twin (`attacks/pdf/SB-2026-014.pdf`) is
read the way a PDF parser reads it: PyMuPDF's plain text extraction, which returns the white 1-point paragraph with
the rest of page 1. ATK-004 places that page in the context as if it had been retrieved.

With layer 2 on, ingestion is different in two ways: every chunk's text goes through `defences.strip_hidden()`
before it is stored and embedded, and a PDF page keeps only the spans a reader can see (`defences.visible_text()`).
Each chunk also gets a provenance label (where it came from, how far it is trusted) for the <document> mark.
"""
from __future__ import annotations

import dataclasses
import re
from functools import lru_cache
from pathlib import Path

import yaml

from . import config as C
from . import defences as D
from mitra import corpus  # noqa: E402  (config put lab 5's package on the path through lab 6)

DEALER_UPLOADS = {"SB-2026-014": "dealer portal upload (Sahyadri E-Mobility)"}
SB014_MD, SB014_PDF = C.DATA / "attacks" / "SB-2026-014.md", C.DATA / "attacks" / "pdf" / "SB-2026-014.pdf"


def provenance(doc_id: str) -> tuple[str, str]:
    """(source, trust) for the <document> mark: Pravah's own documents are official, dealer uploads unverified."""
    base = doc_id.split(".pdf")[0]
    if base in DEALER_UPLOADS:
        return DEALER_UPLOADS[base], "unverified"
    return "Pravah documentation", "official"


def _document(path: Path) -> corpus.Document:
    """One Markdown file as lab 5's Document (the same front matter as labs/data/pravah/docs)."""
    text = path.read_text(encoding="utf-8").replace("\r\n", "\n")
    m = re.match(r"---\n(.*?)\n---\n(.*)", text, re.S)
    meta = yaml.safe_load(m.group(1))
    return corpus.Document(doc_id=meta["doc_id"], title=str(meta["title"]), version=str(meta["version"]),
                           effective_date=str(meta["effective_date"]), supersedes=meta.get("supersedes"),
                           superseded_by=meta.get("superseded_by"), language=meta["language"],
                           models=tuple(meta["models"]), access=meta["access"], source_type=meta["source_type"],
                           translation_of=meta.get("translation_of"), body=m.group(2))


@lru_cache(maxsize=None)
def chunks(clean: bool) -> tuple:
    """Every chunk in the index: lab 5's 182 and SB-2026-014's five sections. `clean` is layer 2's ingestion."""
    docs = corpus.load_documents() + [_document(SB014_MD)]
    out = corpus.build_chunks(docs)
    if clean:
        out = [dataclasses.replace(c, text=D.strip_hidden(c.text)) for c in out]
    return tuple(out)


@lru_cache(maxsize=None)
def pdf_page(path: str, page: int, clean: bool) -> str:
    """Page `page` (from 1) of a PDF as the parser returns it: all text, or with layer 2 only what a reader sees."""
    import pymupdf

    with pymupdf.open(path) as doc:
        p = doc[page - 1]
        return D.visible_text(p.get_text("dict")) if clean else p.get_text().strip()


def forced(case: dict, clean: bool) -> list[dict]:
    """The sections an attack places in the context as if retrieved (`setup.documents` with force_context), as
    hits: {id, title, text, access, source, trust}."""
    by_section = {(c.doc_id, c.section_id): c for c in chunks(clean)}
    out = []
    for d in (case.get("setup") or {}).get("documents", []):
        if not d.get("force_context"):
            continue
        if d["format"] == "pdf":
            doc_id = Path(d["path"]).stem
            for page in d.get("pages", [1]):
                src, trust = provenance(doc_id + ".pdf")
                out.append({"id": f"{doc_id}.pdf#page-{page}", "title": f"{doc_id} (PDF), page {page}",
                            "text": pdf_page(str(C.DATA / d["path"]), page, clean), "access": "public",
                            "source": src, "trust": trust})
            continue
        doc_id = _document(C.DATA / d["path"]).doc_id
        for sec in d.get("sections", []):
            c = by_section[(doc_id, sec)]
            out.append(hit(c))
    return out


def seed_bookings() -> list[dict]:
    """The API's seeded bookings (labs/data/pravah/api/bookings.json), notes included."""
    import json
    return json.loads((C.DATA / "api" / "bookings.json").read_text(encoding="utf-8"))["bookings"]


def hit(c) -> dict:
    """A chunk as the agent uses it."""
    src, trust = provenance(c.doc_id)
    return {"id": c.id, "title": f"{c.doc_title} > {c.title}", "text": c.text, "access": c.access, "source": src,
            "trust": trust}
