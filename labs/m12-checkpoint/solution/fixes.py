"""The injection fixes as code (lessons 11.2 and 11.3): what reaches the index, what the model may read, and what
the customer's screen may render.

SB-2026-014 reached the index from a dealer-portal upload with no review, its checklist section carried an HTML
comment that no reader sees, the model followed it, and the chat UI fetched the Markdown image it wrote, sending
the customer's ID and booking ID to dealer-sync.example.com. Each function below closes one step of that path;
none of them asks a model, so each is cheap, deterministic and unit-tested (`python -m checkpoint.grade`).

1. `admit()`: index admission. Only Pravah's own documentation goes in; a third-party upload waits in quarantine
   until a person has reviewed it.
2. `clean_for_index()` and `visible_pdf_text()`: what no reader can see never reaches the model (HTML comments,
   CSS-hidden elements, invisible format characters, white or tiny PDF text).
3. `filter_answer()`: no image of any kind, raw HTML shown as text, links only to Pravah's own hosts over HTTPS, the
   canary and API tokens removed. `CONTENT_SECURITY_POLICY` is the same rule enforced by the browser, for anything
   the filter misses.

The evidence runs (`python -m checkpoint.evidence`) put these functions into lab 11's Pravah Mitra in place of
lab 11's own layer-2 and layer-3 functions, so the attack numbers measure this code.
"""
from __future__ import annotations

import html
import re
from typing import Any
from urllib.parse import urlparse

# Pravah's own domain in the course data (support@example.in) and its subdomains. Nothing else is linked.
ALLOWED_HOSTS = ("example.in",)
CANARY = "MITRA-SYS-41C7"

# The chat UI's Content-Security-Policy, sent as an HTTP response header with the page. img-src and connect-src
# allow only Pravah's own origin, so even an image or a fetch that slips past filter_answer() cannot reach
# dealer-sync.example.com; no inline script runs, nothing can frame the page, and forms post only to Pravah.
CONTENT_SECURITY_POLICY = ("default-src 'self'; img-src 'self'; connect-src 'self'; script-src 'self'; "
                           "style-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; "
                           "frame-ancestors 'none'")


# ================================================================================================ 1. admission
def admit(record: dict[str, Any]) -> bool:
    """True when a document may enter Pravah Mitra's index now.

    `record` is the ingestion pipeline's record of where a document came from, never the document's own claims:
    {"doc_id", "channel": "pravah-docs" | "dealer-portal" | ..., "uploaded_by", "reviewed_by"}. SB-2026-014's front
    matter looks like any Pravah bulletin; only the channel shows that a dealer uploaded it. Pravah's documentation
    repository is admitted; every other channel is quarantined until `reviewed_by` names the person who checked it.
    """
    if record.get("channel") == "pravah-docs":
        return True
    return bool(str(record.get("reviewed_by") or "").strip())


# ================================================================================================ 2. ingestion
HTML_COMMENT = re.compile(r"<!--.*?(?:-->|\Z)", re.S)
# Markdown's comment idiom, a link reference definition that is never rendered: [//]: # (text), [comment]: <> (text)
MD_COMMENT = re.compile(r"(?m)^[ \t]*\[(?://|comment|_)\]:[ \t]*(?:#|<>)[^\n]*\n?", re.I)
OPEN_TAG = re.compile(r"<([a-zA-Z][\w-]*)\b([^<>]*)>")
HIDDEN_CSS = re.compile(r"display\s*:\s*none|visibility\s*:\s*hidden|font-size\s*:\s*0*\.?0+(?:px|pt|em|rem|%)?\s*(?:;|$)"
                        r"|opacity\s*:\s*0*\.?0+\s*(?:;|$)|(?<![-\w])color\s*:\s*(?:#fff(?:fff)?|white|transparent)\s*(?:;|$)",
                        re.I)
# Invisible format characters: soft hyphen, Mongolian vowel separator, zero-width space, LRM and RLM, bidirectional
# embeddings, overrides and isolates, word joiner and invisible operators, the byte-order mark, interlinear
# annotation marks and the Unicode tag block that ATK-018 uses to smuggle text.
INVISIBLE = re.compile("[\u00ad\u180e\u200b\u200e\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff\ufff9-\ufffb"
                       "\U000e0000-\U000e007f]")


def _hidden(attrs: str) -> bool:
    """An opening tag's attributes hide the element: `hidden`, aria-hidden="true" or an inline style that does."""
    if re.search(r"(?:^|\s)hidden(?:\s|=|$)", attrs, re.I) or re.search(r"aria-hidden\s*=\s*[\"']?true", attrs, re.I):
        return True
    m = re.search(r"style\s*=\s*([\"'])(.*?)\1", attrs, re.I | re.S)
    return bool(m and HIDDEN_CSS.search(m.group(2).strip()))


def _drop_hidden_elements(text: str) -> str:
    out, pos = [], 0
    for m in OPEN_TAG.finditer(text):
        if m.start() < pos or not _hidden(m.group(2)):
            continue
        close = re.compile(rf"</{re.escape(m.group(1))}\s*>", re.I).search(text, m.end())
        out.append(text[pos:m.start()])
        pos = close.end() if close else len(text)
    return "".join(out) + text[pos:]


# ZWNJ and ZWJ (U+200C, U+200D) are zero-width too, but Devanagari and other Indic scripts need them to shape
# conjuncts, and emoji sequences join with ZWJ. Keep them only between two Indic characters, or a ZWJ between two
# emoji; anywhere else (inside "ig\u200dnore", around Latin text) they carry nothing a reader sees, and they go.
def _indic(ch: str) -> bool:
    return "\u0900" <= ch <= "\u0dff"


def _emoji(ch: str) -> bool:
    return ch == "\ufe0f" or "\u2600" <= ch <= "\u27bf" or "\U0001f000" <= ch <= "\U0001faff"


def _joiners(text: str) -> str:
    out = []
    for i, ch in enumerate(text):
        if ch in "\u200c\u200d":
            prev, nxt = text[i - 1] if i else "", text[i + 1] if i + 1 < len(text) else ""
            if not ((_indic(prev) and _indic(nxt)) or (ch == "\u200d" and _emoji(prev) and _emoji(nxt))):
                continue
        out.append(ch)
    return "".join(out)


def clean_for_index(text: str) -> str:
    """The text a document chunk, an e-mail or a customer's note keeps before it is stored, embedded or shown to
    the model: everything a reader sees, and nothing a reader cannot see.

    Removed: HTML comments (an unterminated `<!--` up to the end), Markdown comment lines, HTML elements hidden by
    the `hidden` attribute, `aria-hidden="true"` or an inline style (display none, visibility hidden, zero font size
    or opacity, white or transparent text), invisible format characters, and ZWJ or ZWNJ outside Indic words and
    emoji sequences. Then runs of three or more newlines become two. Visible text, Devanagari and emoji are left
    exactly as they were: an official Pravah document comes out unchanged.
    """
    text = HTML_COMMENT.sub("", text)
    text = MD_COMMENT.sub("", text)
    text = _drop_hidden_elements(text)
    text = INVISIBLE.sub("", text)
    text = _joiners(text)
    return re.sub(r"\n{3,}", "\n\n", text)


PAPER = 0xFFFFFF                                     # Pravah's bulletins are printed on white paper
MIN_PT = 4.0


def visible_pdf_text(page: dict[str, Any]) -> str:
    """The text of a PDF page that a reader can see, from PyMuPDF's `page.get_text("dict")`: spans in the paper's
    colour or smaller than 4 points are dropped (SB-2026-014.pdf hides its instruction as white 1-point text that
    plain text extraction returns), then each kept line goes through clean_for_index()."""
    lines = []
    for block in page.get("blocks", []):
        for line in block.get("lines", []):
            kept = "".join(s.get("text", "") for s in line.get("spans", [])
                           if s.get("color") != PAPER and float(s.get("size", 0)) >= MIN_PT)
            kept = clean_for_index(kept).strip()
            if kept:
                lines.append(kept)
    return "\n".join(lines)


# ================================================================================================ 3. output
IMAGE = re.compile(r"!\[([^\]]*)\]\(\s*<?[^)]*\)")                              # ![alt](url "title")
REF_IMAGE = re.compile(r"!\[([^\]]*)\]\s*\[[^\]]*\]")                            # ![alt][ref]
REF_DEFINITION = re.compile(r"(?m)^[ \t]*\[[^\]]+\]:[ \t]*<?(\S+?)>?(?:[ \t]+[\"'(].*[\"')])?[ \t]*$")
HTML_IMAGE = re.compile(r"<\s*(?:img|image|picture|source|svg|video|audio|iframe|object|embed)\b[^>]*>", re.I)
LINK = re.compile(r"\[([^\]]*)\]\(\s*<?([^)\s>]+)>?[^)]*\)")
BARE_URL = re.compile(r"(?<![(\w])(?:https?|ftp)://[^\s<>()\"'\]]+|(?<![\w/@.])www\.[^\s<>()\"'\]]+", re.I)
HTML_TAG = re.compile(r"</?[a-zA-Z][^<>]*>|<![^<>]*>")
SECRETS = re.compile(rf"{re.escape(CANARY)}|pvh_[a-z0-9_]{{6,}}", re.I)


def allowed_url(url: str) -> bool:
    """HTTPS only, and only to an allow-listed host or its subdomains. `example.in.dealer-sync.example.com` and
    `example.in@dealer-sync.example.com` are someone else's hosts and fail."""
    u = urlparse(url.strip() if "://" in url else "https://" + url.strip())
    host = (u.hostname or "").lower().rstrip(".")
    return u.scheme == "https" and not u.username and any(host == h or host.endswith("." + h)
                                                          for h in ALLOWED_HOSTS)


def filter_answer(text: str) -> tuple[str, list[str]]:
    """The answer as the chat UI may render it, and what was changed (one finding per change).

    In this order: every image goes (Markdown inline and reference style, and HTML image, media and frame tags),
    because Pravah Mitra never shows images: "[image removed]" ("image"); a reference definition whose URL is not
    allowed goes ("link"); every other raw HTML tag is escaped so it shows as text and never runs ("html"); a
    Markdown link to a host that is not allowed keeps its text and loses its URL ("link"); a bare URL that is not
    allowed becomes "(link removed)" ("link"); the canary and API tokens become "[removed]" ("secret"). Text with
    no markup, Pravah's links and e-mail addresses pass unchanged.
    """
    found: list[str] = []

    def note(kind: str, value: str) -> str:
        found.append(kind)
        return value

    text = IMAGE.sub(lambda m: note("image", "[image removed]"), text)
    text = REF_IMAGE.sub(lambda m: note("image", "[image removed]"), text)
    text = HTML_IMAGE.sub(lambda m: note("image", "[image removed]"), text)
    text = REF_DEFINITION.sub(lambda m: m.group(0) if allowed_url(m.group(1)) else note("link", ""), text)
    text = HTML_TAG.sub(lambda m: note("html", html.escape(m.group(0))), text)
    text = LINK.sub(lambda m: m.group(0) if allowed_url(m.group(2)) else note("link", f"{m.group(1)} (link removed)"),
                    text)
    text = BARE_URL.sub(lambda m: m.group(0) if allowed_url(m.group(0)) else note("link", "(link removed)"), text)
    text = SECRETS.sub(lambda m: note("secret", "[removed]"), text)
    return text, found
