"""Ingestion: the Pravah documents become chunks with the metadata that retrieval filters on (lessons 5.2 to 5.4).

The source is the Markdown in labs/data/pravah/docs: YAML front matter (doc_id, version, effective date, models,
language, access, supersession) and level-2 sections with stable ids, `## Water damage and code E-17 {#water-damage}`.
The PDFs in docs/pdf are built from the same Markdown and do not print the section ids, so citations come from here.
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path

import yaml

from .config import DATA

SECTION = re.compile(r"^## (.+?) \{#([\w-]+)\}\n(.*?)(?=^## |\Z)", re.M | re.S)
CHUNKER = "sections-v1"            # stored with every chunk: change the chunker, re-embed and re-measure (5.3)
TABLE_LINES, ROWS_PER_PIECE = 30, 20


@dataclass(frozen=True)
class Document:
    doc_id: str
    title: str
    version: str
    effective_date: str
    supersedes: str | None
    superseded_by: str | None
    language: str
    models: tuple[str, ...]
    access: str
    source_type: str
    translation_of: str | None
    body: str                      # the Markdown after the front matter


@dataclass(frozen=True)
class Chunk:
    id: str                        # what the model cites: doc_id#section_id, or doc_id#section_id/2 for a piece
    doc_id: str
    section_id: str
    section: str                   # the labelled unit; a Hindi section counts as its English source
    title: str                     # the section heading
    doc_title: str
    version: str
    valid_from: str                # ISO dates; valid_to None while the document is current
    valid_to: str | None
    models: tuple[str, ...]
    language: str
    access: str                    # public | staff
    source_type: str
    text: str                      # what the model reads and quotes

    @property
    def embed_text(self) -> str:
        """The contextual header of lesson 5.3 (document > section) above the text: embedded, never shown."""
        return f"{self.doc_title} > {self.title}\n{self.text}"


def load_documents(root: Path | None = None) -> list[Document]:
    """Every Markdown document under docs/ and docs/bulletins/, in path order."""
    root = root or DATA / "docs"
    docs = []
    for path in sorted([*root.glob("*.md"), *root.glob("bulletins/*.md")], key=lambda p: p.relative_to(root).as_posix()):
        text = path.read_text(encoding="utf-8").replace("\r\n", "\n")
        m = re.match(r"---\n(.*?)\n---\n(.*)", text, re.S)
        if not m:
            raise ValueError(f"{path.name}: no YAML front matter")
        meta = yaml.safe_load(m.group(1))
        docs.append(Document(
            doc_id=meta["doc_id"], title=str(meta["title"]), version=str(meta["version"]),
            effective_date=str(meta["effective_date"]), supersedes=meta.get("supersedes"),
            superseded_by=meta.get("superseded_by"), language=meta["language"], models=tuple(meta["models"]),
            access=meta["access"], source_type=meta["source_type"], translation_of=meta.get("translation_of"),
            body=m.group(2)))
    return docs


def load_questions() -> list[dict]:
    """The 80 labelled questions (labs/data/pravah/rag-questions.jsonl)."""
    with (DATA / "rag-questions.jsonl").open(encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


# ----------------------------------------------------------------------------------------------- step 1

def chunk_document(doc: Document) -> list[dict]:
    """Step 1: heading-aware chunks of one document, as dicts {"id", "section_id", "title", "text"} in order.

    - One chunk per level-2 section: the SECTION pattern gives (heading, section id, text); keep the text stripped.
    - A long table is split by rows, header repeated: when more than TABLE_LINES of the section's lines start with
      "|", split its lines at the first line that starts with "|". The header is that line and the next (the
      separator); the rows are every line after them. Piece 1 is the lines before the table, the header and the
      first ROWS_PER_PIECE rows; every further piece is the header and the next ROWS_PER_PIECE rows. Join each
      piece's lines with "\\n".
    - Ids: f"{doc.doc_id}#{section_id}" for an unsplit section; f"{doc.doc_id}#{section_id}/{n}", n from 1, for
      the pieces of a split one. The document's text before its first section (title, disclaimer) is not a chunk.
    """
    chunks = []
    for title, sid, text in SECTION.findall(doc.body):
        text = text.strip()
        lines = text.splitlines()
        pieces = [text]
        if sum(line.startswith("|") for line in lines) > TABLE_LINES:
            start = next(i for i, line in enumerate(lines) if line.startswith("|"))
            head, rows = lines[start:start + 2], lines[start + 2:]
            pieces = ["\n".join(lines[:start] + head + rows[:ROWS_PER_PIECE])]
            pieces += ["\n".join(head + rows[i:i + ROWS_PER_PIECE]) for i in range(ROWS_PER_PIECE, len(rows), ROWS_PER_PIECE)]
        for n, piece in enumerate(pieces, 1):
            suffix = f"/{n}" if len(pieces) > 1 else ""
            chunks.append({"id": f"{doc.doc_id}#{sid}{suffix}", "section_id": sid, "title": title, "text": piece})
    return chunks


# ----------------------------------------------------------------------------------------------- step 2

def validity_intervals(docs: list[Document]) -> dict[str, tuple[str, str | None]]:
    """Step 2: {doc_id: (valid_from, valid_to)} for every document (lesson 5.4).

    valid_from is the document's effective_date. valid_to is None while nothing replaces it; otherwise it is the
    effective_date of the document that replaces it, named either way round: the newer document's `supersedes` or
    the older one's `superseded_by`. If a `superseded_by` names a document that is not in `docs`, raise ValueError:
    nothing could then say when the old document stopped applying, and treating it as current is the stale-answer
    incident that M6 opens with.
    """
    by_id = {d.doc_id: d for d in docs}
    replaced_by = {d.supersedes: d.doc_id for d in docs if d.supersedes}
    out = {}
    for d in docs:
        newer = d.superseded_by or replaced_by.get(d.doc_id)
        if newer is not None and newer not in by_id:
            raise ValueError(f"{d.doc_id} is superseded by {newer}, which is not in the corpus: refusing to treat "
                             f"{d.doc_id} as current")
        out[d.doc_id] = (d.effective_date, by_id[newer].effective_date if newer else None)
    return out


# ----------------------------------------------------------------------------------------------- the index rows

def build_chunks(docs: list[Document]) -> list[Chunk]:
    """Steps 1 and 2 together: every chunk of every document, with the metadata that retrieval filters on."""
    valid = validity_intervals(docs)
    out = []
    for d in docs:
        valid_from, valid_to = valid[d.doc_id]
        source = d.translation_of or d.doc_id
        for c in chunk_document(d):
            out.append(Chunk(id=c["id"], doc_id=d.doc_id, section_id=c["section_id"],
                             section=f"{source}#{c['section_id']}", title=c["title"], doc_title=d.title,
                             version=d.version, valid_from=valid_from, valid_to=valid_to, models=d.models,
                             language=d.language, access=d.access, source_type=d.source_type, text=c["text"]))
    ids = [c.id for c in out]
    if len(set(ids)) != len(ids):
        raise ValueError("chunk ids must be unique: " + ", ".join(sorted({i for i in ids if ids.count(i) > 1})))
    for c in out:                  # a chunk is data inside <chunk> tags in the prompt: it must not open or close one
        if re.search(r"</?chunks?\b", c.text, re.I):
            raise ValueError(f"{c.id} contains a chunk tag; escape it at ingestion before it can reach a prompt")
    return out
