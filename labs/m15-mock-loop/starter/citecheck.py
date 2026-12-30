"""Lab 15b coding round (25 minutes): the citation verifier that decides whether a Pravah Mitra answer may be shown.

Pravah Mitra streams an answer only after its citations check out (labs 5 and 13). The model replies with JSON,
evidence first:

    {"citations": [{"chunk_id": "warranty-v2#summary", "quote": "covered only when code E-17 was reported"}],
     "answer": "Water damage is covered only if you reported E-17 within 48 hours ..."}

Write normalise() and verify_reply() below. The types, the reason codes and the status names are given; keep their
names, because the interviewer's tests import them. Add any helpers you like.

THE CONTRACT

verify_reply(reply, request, index) returns a Result: one Verdict per citation, in the order given, and a status.

Each citation goes through these checks in this order; the first one that fails names its reason:

    malformed        not a mapping, or chunk_id or quote missing or not a string (the verdict's chunk_id is the
                     citation's chunk_id when that is a string, otherwise None)
    unknown_chunk    chunk_id is not a key of `index` (ids are compared exactly: no trimming, no case folding)
    not_retrieved    the chunk is in the index but not in request.retrieved (the model was not given it)
    not_readable     only the role "staff" may read a chunk whose access is not "public"; every other role,
                     including one you have never seen, reads public chunks only
    not_current      the chunk does not apply on request.today: valid_from <= today, and valid_to is None or
                     today < valid_to (valid_to is the day a newer version takes effect)
    empty_quote      nothing is left of the quote after normalise()
    quote_not_found  normalise(quote) does not occur in normalise(chunk.text)
    ok               none of the above

The status:

    withheld   the reply is not a mapping with a string "answer" and a list "citations": no verdicts at all
    declined   normalise(answer) starts with normalise(DECLINE), whatever it cites; nothing is shown, but its
               citations still get verdicts (they go to the logs)
    answered   at least one citation, and every verdict is ok; Result.shown holds copies of the citations, in order
    withheld   anything else: nothing streams (lab 5's repair turn names the failing citations)

Never modify the reply, and never raise on what a model might send.

normalise(text) applies four rules, so that formatting never decides a match:

    1. Unicode NFKC (unicodedata.normalize): no-break spaces, full-width digits and "…" become plain characters,
       and Hindi typed with a precomposed nukta (फ़ as one code point) equals the stored, decomposed form.
    2. Curly quotes become straight quotes (‘ ’ ‚ ‛ ′ to ', “ ” „ ‟ ″ to "); hyphens, dashes and the minus sign
       (U+2010 to U+2015, U+2212) become "-"; the Markdown characters "*", "|" and "`" become spaces.
    3. A list marker at the start of a line ("- ", "+ ", "1. ", "2) ", after any indentation) is dropped.
    4. Every run of whitespace, line breaks included, becomes one space; the ends are trimmed; case is folded
       (str.casefold).

EXTENSION (only once the contract above passes your tests)

    E1  An ellipsis, a run of three or more full stops ("…" becomes three under NFKC), skips text: the quote is then
        a list of segments that must occur in order, without overlapping. A quote with no segment left is empty.
    E2  A segment must not begin or end inside a word or a number: if its first character is a letter, a digit or
        a combining mark, the character before the match must not be one, and the same at its end. So "₹29" does
        not match inside "₹299", and "कर" does not match inside "करें" (Hindi vowel signs are combining marks,
        Unicode category M). When one occurrence fails this, try the next one.
"""
from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date

DECLINE = "Not in the documents."

# Reason codes, in the order the checks run.
MALFORMED = "malformed"
UNKNOWN_CHUNK = "unknown_chunk"
NOT_RETRIEVED = "not_retrieved"
NOT_READABLE = "not_readable"
NOT_CURRENT = "not_current"
EMPTY_QUOTE = "empty_quote"
QUOTE_NOT_FOUND = "quote_not_found"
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


def normalise(text: str) -> str:
    """Rules 1 to 4 of the contract."""
    raise NotImplementedError("normalise() is not written yet: rules 1 to 4 of the contract")


def verify_reply(reply: object, request: Request, index: Mapping[str, Chunk]) -> Result:
    """One Verdict per citation, in order, and the reply's status (see the contract)."""
    raise NotImplementedError("verify_reply() is not written yet: the checks in contract order, then the status")
