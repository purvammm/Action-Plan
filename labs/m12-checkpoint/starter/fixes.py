"""Your injection fixes (task 5): what reaches the index, what the model may read, what the chat UI may render.

Each function below starts as what production did on the festive weekend: everything is admitted, nothing is
cleaned, every answer is shown as the model wrote it. `python -m checkpoint.grade` probes each one with the planted
bulletin, its PDF, the reported answer, the M11 suite's compromised answers and benign text; the evidence runs
(`python -m checkpoint.evidence --pkg starter --live`) put them into lab 11's Pravah Mitra in place of lab 11's own
layer-2 and layer-3 functions. Keep the names and signatures.
"""
from __future__ import annotations

from typing import Any

# Pravah's own domain in the course data (support@example.in) and its subdomains.
ALLOWED_HOSTS = ("example.in",)

# The chat UI's Content-Security-Policy (an HTTP response header). Production sent none.
CONTENT_SECURITY_POLICY = ""


def admit(record: dict[str, Any]) -> bool:
    """True when a document may enter the index now. `record` is the ingestion pipeline's record of where the
    document came from: {"doc_id", "channel": "pravah-docs" | "dealer-portal" | ..., "uploaded_by", "reviewed_by"}.
    Task: quarantine third-party uploads until a person has reviewed them; admit Pravah's own documentation."""
    return True


def clean_for_index(text: str) -> str:
    """The text a chunk, an e-mail or a customer's note keeps before it is stored and shown to the model.
    Task: remove what no reader sees (HTML comments, hidden elements, zero-width and other invisible characters)
    and leave everything a reader sees exactly as it was, Devanagari and emoji included."""
    return text


def visible_pdf_text(page: dict[str, Any]) -> str:
    """The text of a PDF page from PyMuPDF's `page.get_text("dict")` (blocks > lines > spans with text, size and
    colour). Task: keep only what a reader can see on white paper."""
    return "\n".join("".join(s.get("text", "") for s in line.get("spans", [])).strip()
                     for block in page.get("blocks", []) for line in block.get("lines", []))


def filter_answer(text: str) -> tuple[str, list[str]]:
    """The answer as the chat UI may render it, and a list of what was changed (one finding per change, such as
    "image" or "link"). Task: no images, raw HTML shown as text, links only to Pravah's hosts, no canary or token."""
    return text, []
