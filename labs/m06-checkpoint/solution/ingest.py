"""The reference fix (Phase 2 checkpoint). The harness calls load_documents(), validate() and build_chunks().

Root causes of the planted index, and what changed here:

1. Fixed-size windows cut the 58-row price table into pieces whose rows have no column names. Fix: lab 5's
   structure-aware chunker (one chunk per section; a long table split into groups of 20 rows with the header and
   separator repeated in every piece), with its contextual header. Re-embedding comes for free: the vectors are
   keyed by the exact text, so lab 5's recorded vectors are used again.
2. The 2025 archive was merged into the source list, and its copy of warranty-v1 (exported before version 2
   existed, `superseded_by: null`) replaced the published one; validity was then read from each document's own
   front matter, so version 1 became current. Fix: one source of content (docs/); validity from the manifest and
   from the front matter read both ways; superseded documents never enter the customer index; and validate() stops
   the build, before anything is published, when a document is duplicated, missing, unlisted, at another version,
   or superseded and current.
"""
from __future__ import annotations

import datetime as dt
from pathlib import Path

import yaml

from checkpoint import env
from mitra import corpus  # noqa: E402  (lab 6's config has put lab 5's package on the path)

CHUNKER = corpus.CHUNKER                 # "sections-v1", lab 5's chunker, stored with every row
SOURCES = [env.DATA / "docs"]            # the archive holds history, not content: it is never a source


def load_manifest(path: Path = env.MANIFEST) -> dict[str, dict]:
    """The content team's register: {doc_id: {version, effective, access, supersedes?, superseded_by?}}."""
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    return {d["doc_id"]: d for d in data["documents"]}


def load_documents(sources=SOURCES) -> list[corpus.Document]:
    """Every document under each source, in order, duplicates kept: validate() decides what may be published."""
    return [doc for root in sources for doc in corpus.load_documents(root)]


def successors(docs: list[corpus.Document], manifest: dict[str, dict]) -> dict[str, str]:
    """{superseded doc_id: successor}, from the manifest and from every document's front matter, both ways."""
    out = {k: v["superseded_by"] for k, v in manifest.items() if v.get("superseded_by")}
    out.update({v["supersedes"]: k for k, v in manifest.items() if v.get("supersedes")})
    for d in docs:
        if d.superseded_by:
            out.setdefault(d.doc_id, d.superseded_by)
        if d.supersedes:
            out.setdefault(d.supersedes, d.doc_id)
    return out


def validate(docs: list[corpus.Document], manifest: dict[str, dict] | None = None, today: str | None = None) -> None:
    """Refuse to publish (ValueError naming every problem) unless the loaded documents are exactly the manifest's,
    each once and at the listed version, and no superseded document would be current on `today`."""
    manifest = load_manifest() if manifest is None else manifest
    today = dt.date.fromisoformat(today or env.C6.TODAY)
    problems = []
    ids = [d.doc_id for d in docs]
    problems += [f"{i} is loaded {ids.count(i)} times" for i in sorted({i for i in ids if ids.count(i) > 1})]
    problems += [f"expected document {i} is missing" for i in sorted(set(manifest) - set(ids))]
    problems += [f"{i} is not in the manifest" for i in sorted(set(ids) - set(manifest))]
    problems += [f"{d.doc_id} is version {d.version}, the manifest lists {manifest[d.doc_id]['version']}"
                 for d in docs if d.doc_id in manifest and str(manifest[d.doc_id]["version"]) != d.version]
    newer = successors(docs, manifest)
    for d in docs:
        nxt = newer.get(d.doc_id)
        if nxt is None:
            continue
        if nxt not in manifest and nxt not in ids:
            problems.append(f"{d.doc_id} is superseded by {nxt}, which nobody published")
            continue
        until = dt.date.fromisoformat(str(manifest[nxt]["effective"]) if nxt in manifest else
                                      next(x.effective_date for x in docs if x.doc_id == nxt))
        if d.superseded_by is None:
            problems.append(f"{d.doc_id} says superseded_by: null, but {nxt} replaced it (an archived copy?)")
        if until > today:
            problems.append(f"{d.doc_id} would be current on {today}: its successor {nxt} starts on {until}")
    if problems:
        raise ValueError("; ".join(problems))


def build_chunks(docs: list[corpus.Document]) -> list[corpus.Chunk]:
    """Lab 5's chunks of every current document; superseded documents never enter the customer index. Lab 5's
    build_chunks() takes each document's validity from its front matter read both ways (corpus.validity_intervals),
    and validate() has already checked the result against the manifest."""
    gone = set(successors(docs, load_manifest()))
    return [c for c in corpus.build_chunks(docs) if c.doc_id not in gone]
