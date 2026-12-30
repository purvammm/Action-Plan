"""Lab 15b coding round: the citation verifier that decides whether a Pravah Mitra answer may be shown.

Reference solution. The model replies with JSON, evidence first (lab 5's schema):

    {"citations": [{"chunk_id": "warranty-v2#summary", "quote": "covered only when code E-17 was reported"}],
     "answer": "Water damage is covered only if you reported E-17 within 48 hours ..."}

verify_reply() runs before anything streams (lab 13): one verdict per citation, in order, with a reason code, and
the reply's status. Nothing here calls a model; the checks are plain string work on text the service already holds.
"""
from __future__ import annotations

import re
import unicodedata
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date

DECLINE = "Not in the documents."

# Reason codes, in the order the checks run: the first check that fails names the reason.
MALFORMED = "malformed"              # not a mapping, or chunk_id or quote missing or not a string
UNKNOWN_CHUNK = "unknown_chunk"      # chunk_id is not in the index (compared exactly)
NOT_RETRIEVED = "not_retrieved"      # in the index, but not one of the chunks the model was given for this request
NOT_READABLE = "not_readable"        # the session's role may not read the chunk
NOT_CURRENT = "not_current"          # the chunk is not valid on the request date (superseded or not yet in force)
EMPTY_QUOTE = "empty_quote"          # nothing left of the quote after normalisation
QUOTE_NOT_FOUND = "quote_not_found"  # the normalised quote does not occur in the normalised chunk text
OK = "ok"
REASONS = (MALFORMED, UNKNOWN_CHUNK, NOT_RETRIEVED, NOT_READABLE, NOT_CURRENT, EMPTY_QUOTE, QUOTE_NOT_FOUND, OK)

ANSWERED, DECLINED, WITHHELD = "answered", "declined", "withheld"


@dataclass(frozen=True)
class Chunk:
    id: str
    text: str
    access: str = "public"                # "public" or "staff"
    valid_from: date = date.min           # first day the chunk applies
    valid_to: date | None = None          # first day it no longer applies (a newer version's effective date); None: current


@dataclass(frozen=True)
class Request:
    role: str                             # from the verified session, never from the message
    today: date                           # the request date; validity is checked against it
    retrieved: tuple[str, ...]            # the chunk ids the model was given for this request


@dataclass(frozen=True)
class Verdict:
    index: int                            # position in the reply's citations list
    chunk_id: str | None                  # None when the citation has no string chunk_id
    reason: str                           # one of REASONS

    @property
    def ok(self) -> bool:
        return self.reason == OK


@dataclass(frozen=True)
class Result:
    status: str                           # ANSWERED, DECLINED or WITHHELD
    verdicts: tuple[Verdict, ...]
    shown: tuple[dict, ...] = ()          # the citations shown with the answer: all of them when answered, else none


# ----------------------------------------------------------------------------------------------- normalisation

# Typographic quotes become ASCII quotes, every dash and the minus sign become "-", and the Markdown characters that
# carry no meaning inside a quote (emphasis, table pipes, backticks) become spaces.
_FOLD = str.maketrans({
    "\u2018": "'", "\u2019": "'", "\u201a": "'", "\u201b": "'", "\u2032": "'",
    "\u201c": '"', "\u201d": '"', "\u201e": '"', "\u201f": '"', "\u2033": '"',
    "\u2010": "-", "\u2011": "-", "\u2012": "-", "\u2013": "-", "\u2014": "-", "\u2015": "-", "\u2212": "-",
    "*": " ", "|": " ", "`": " ",
})
_LIST_MARKER = re.compile(r"(?m)^[ \t]*(?:[-+]|\d+[.)])[ \t]+")


def normalise(text: str) -> str:
    """Compare text, not formatting (rules 1 to 4 of the contract).

    1. Unicode NFKC: compatibility forms become plain (no-break spaces, full-width digits, "…" into "..."), and
       Devanagari with a nukta compares equal whether it was typed precomposed or decomposed.
    2. Curly quotes become straight quotes; hyphens, dashes and the minus sign become "-"; "*", "|" and "`" become
       spaces.
    3. A list marker at the start of a line ("- ", "+ ", "1. ", "2) ") is dropped.
    4. Every run of whitespace, line breaks included, becomes one space; the ends are trimmed; case is folded.
    """
    text = unicodedata.normalize("NFKC", text).translate(_FOLD)   # NFKC first: it turns U+2011 into U+2010
    text = _LIST_MARKER.sub("", text)                             # after the fold, so "* item" and "– item" go too
    return " ".join(text.split()).casefold()


# ----------------------------------------------------------------------------------------------- matching

def _wordish(ch: str) -> bool:
    """Part of a word or a number: a letter, a digit, or a combining mark (Hindi vowel signs are marks, Mn or Mc)."""
    return ch.isalnum() or unicodedata.category(ch).startswith("M")


def _find(segment: str, text: str, start: int) -> int:
    """End of the first occurrence of segment in text at or after start that neither begins nor ends inside a word
    or a number (extension rule E2), or -1. A later occurrence is tried when an earlier one sits inside a word."""
    i = text.find(segment, start)
    while i != -1:
        end = i + len(segment)
        starts_inside = _wordish(segment[0]) and i > 0 and _wordish(text[i - 1])
        ends_inside = _wordish(segment[-1]) and end < len(text) and _wordish(text[end])
        if not starts_inside and not ends_inside:
            return end
        i = text.find(segment, i + 1)
    return -1


_ELLIPSIS = re.compile(r"\.{3,}")


def _segments(quote: str) -> list[str]:
    """Extension rule E1: an ellipsis, a run of three or more full stops (NFKC turns "…" into three), skips text,
    so a quote is a list of segments that must appear in order. "charge.… switch" has a run of four: one ellipsis."""
    return [part.strip() for part in _ELLIPSIS.split(quote) if part.strip()]


def quote_matches(quote: str, text: str) -> bool:
    """True when every segment of the normalised quote occurs in the normalised text, in order and without overlap,
    each on word and number boundaries. Both arguments are already normalised; the quote has at least one segment."""
    pos = 0
    for segment in _segments(quote):
        pos = _find(segment, text, pos)
        if pos == -1:
            return False
    return True


# ----------------------------------------------------------------------------------------------- the verifier

def _readable(chunk: Chunk, role: str) -> bool:
    # Least privilege: only "staff" reads non-public chunks; any other role, including one we have never seen,
    # reads public chunks only.
    return chunk.access == "public" or role == "staff"


def _current(chunk: Chunk, today: date) -> bool:
    return chunk.valid_from <= today and (chunk.valid_to is None or today < chunk.valid_to)


def check_citation(i: int, citation: object, request: Request, index: Mapping[str, Chunk],
                   normalised: dict[str, str]) -> Verdict:
    """One citation through the checks in contract order. `normalised` caches chunk texts for this reply."""
    if not isinstance(citation, Mapping):
        return Verdict(i, None, MALFORMED)
    cid, quote = citation.get("chunk_id"), citation.get("quote")
    if not isinstance(cid, str):
        return Verdict(i, None, MALFORMED)
    if not isinstance(quote, str):
        return Verdict(i, cid, MALFORMED)
    chunk = index.get(cid)
    if chunk is None:
        return Verdict(i, cid, UNKNOWN_CHUNK)
    if cid not in request.retrieved:
        return Verdict(i, cid, NOT_RETRIEVED)
    if not _readable(chunk, request.role):
        return Verdict(i, cid, NOT_READABLE)
    if not _current(chunk, request.today):
        return Verdict(i, cid, NOT_CURRENT)
    q = normalise(quote)
    if not _segments(q):
        return Verdict(i, cid, EMPTY_QUOTE)
    if cid not in normalised:
        normalised[cid] = normalise(chunk.text)
    return Verdict(i, cid, OK if quote_matches(q, normalised[cid]) else QUOTE_NOT_FOUND)


def verify_reply(reply: object, request: Request, index: Mapping[str, Chunk]) -> Result:
    """Verdicts for every citation, in order, and the reply's status.

    - A reply that is not a mapping with a string "answer" and a list "citations" is WITHHELD with no verdicts: the
      streaming path must never crash on what a model sent.
    - DECLINED when the normalised answer starts with the normalised DECLINE, whatever it cites; nothing is shown
      with a decline, but its citations still get verdicts (for the logs).
    - ANSWERED when there is at least one citation and every verdict is OK; `shown` holds copies of them, in order.
    - WITHHELD otherwise: nothing streams, and the verdicts name what failed (lab 5's repair turn quotes them).
    The reply is never modified.
    """
    if not isinstance(reply, Mapping):
        return Result(WITHHELD, ())
    answer, citations = reply.get("answer"), reply.get("citations")
    if not isinstance(answer, str) or not isinstance(citations, list):
        return Result(WITHHELD, ())
    cache: dict[str, str] = {}
    verdicts = tuple(check_citation(i, c, request, index, cache) for i, c in enumerate(citations))
    if normalise(answer).startswith(normalise(DECLINE)):
        return Result(DECLINED, verdicts)
    if verdicts and all(v.ok for v in verdicts):
        return Result(ANSWERED, verdicts, tuple(dict(c) for c in citations))
    return Result(WITHHELD, verdicts)
