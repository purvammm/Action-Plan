"""The ingestion job as it ran on Saturday night: the planted index. Never edit this file; it is how `run.py planted`
rebuilds the "before" state. starter/ingest.py starts as a copy of it, and that is the file you fix.

What the colleague changed, to make re-indexing faster and simpler:

1. Fixed-size windows instead of lab 5's chunker: the document body is cut into windows of about WINDOW characters
   at line ends, with OVERLAP lines repeated, blind to sections and tables. Window ids are `doc_id#w01`, `#w02`...
2. The 2025 archive folder (archive/2025) was merged back into the source list after docs/. Its warranty-v1.md was
   exported before version 2 existed, so its front matter says `superseded_by: null`; a later source replaces an
   earlier document with the same doc_id.
3. Validity from each document's own front matter only: `valid_to` is the effective date of the document named in
   its own `superseded_by`, else empty (current). Nothing checks the result before it is published.
"""
from __future__ import annotations

import re
from dataclasses import dataclass

from checkpoint import env
from mitra import corpus  # noqa: E402  (lab 6's config has put lab 5's package on the path)

CHUNKER = "fixed-800"                    # stored with every row, as lab 5 does
SOURCES = [env.DATA / "docs", env.ARCHIVE]
WINDOW, OVERLAP = 800, 1                 # characters per window (cut at line ends), lines repeated between windows
HEADING = re.compile(r"^## .+? \{#([\w-]+)\}\s*$")


@dataclass(frozen=True)
class WindowChunk(corpus.Chunk):
    """A fixed-size window: no section, no contextual header. `section` is the labelled section that most of the
    window's characters come from, so that recall can still be scored against the section labels."""

    @property
    def embed_text(self) -> str:
        return self.text


def load_documents(sources=SOURCES) -> list[corpus.Document]:
    """Every document under each source, in order; a later source replaces an earlier document with the same id."""
    by_id: dict[str, corpus.Document] = {}
    for root in sources:
        for doc in corpus.load_documents(root):
            by_id[doc.doc_id] = doc
    return list(by_id.values())


def validate(docs: list[corpus.Document]) -> None:
    """The job published whatever it loaded: no checks."""


def validity(docs: list[corpus.Document]) -> dict[str, tuple[str, str | None]]:
    """valid_from from the effective date; valid_to only from the document's own `superseded_by`."""
    by_id = {d.doc_id: d for d in docs}
    return {d.doc_id: (d.effective_date, by_id[d.superseded_by].effective_date if d.superseded_by in by_id else None)
            for d in docs}


def windows(doc: corpus.Document) -> list[dict]:
    """Windows of about WINDOW characters, cut at line ends, OVERLAP lines repeated, across sections and tables."""
    lines, section = [], None
    for line in doc.body.strip().splitlines():
        m = HEADING.match(line)
        if m:
            section = m.group(1)
        lines.append((line, section))
    first = next((s for _, s in lines if s), "body")
    lines = [(text, s or first) for text, s in lines]
    groups, cur, size = [], [], 0
    for item in lines:
        if cur and size + len(item[0]) + 1 > WINDOW:
            groups.append(cur)
            cur = cur[-OVERLAP:] if OVERLAP else []
            size = sum(len(t) + 1 for t, _ in cur)
        cur.append(item)
        size += len(item[0]) + 1
    if cur:
        groups.append(cur)
    out = []
    for n, group in enumerate(groups, 1):
        weight: dict[str, int] = {}
        for text, s in group:
            weight[s] = weight.get(s, 0) + len(text) + 1
        main = max(weight, key=lambda s: (weight[s], -list(weight).index(s)))
        out.append({"id": f"{doc.doc_id}#w{n:02d}", "section_id": main, "title": "none",
                    "text": "\n".join(t for t, _ in group).strip()})
    return out


def build_chunks(docs: list[corpus.Document]) -> list[corpus.Chunk]:
    valid = validity(docs)
    out = []
    for d in docs:
        valid_from, valid_to = valid[d.doc_id]
        source = d.translation_of or d.doc_id
        for w in windows(d):
            out.append(WindowChunk(id=w["id"], doc_id=d.doc_id, section_id=w["section_id"],
                                   section=f"{source}#{w['section_id']}", title=w["title"], doc_title=d.title,
                                   version=d.version, valid_from=valid_from, valid_to=valid_to, models=d.models,
                                   language=d.language, access=d.access, source_type=d.source_type, text=w["text"]))
    return out
