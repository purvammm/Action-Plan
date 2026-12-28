"""The manual expert's grounded answer: lab 5's loop and checks, prompt v2, and four more checks in code.

Lab 5's `answer_question` asks for evidence first under a schema whose chunk ids can only be the retrieved ones,
checks every quote against its chunk in code, decides the status in code, repairs once, and never shows an answer
whose citations do not all verify. This module keeps all of that (lab 5's repair note, schema, quote check and
status rule are imported, not copied). The prompt is `mitra-answer.v2`: lab 5's v1 with three sentences added after
the M9 conversations (quote a table row whole; state the total when asked; reply in the customer's script and keep
figures as the documents write them, "4 h 15 min"). And code adds four checks the 4B model needs:

1. **Table rows are aligned, never trusted.** The model often quotes a table row with a column left out:
   "| Battery pack | 5 years or 50,000 km |" for the row "| Battery pack | 3 years or 30,000 km | 5 years or
   50,000 km |". Lab 5 rejects that, rightly, and after a failed repair shows no answer at all. `align()` replaces
   such a quote with the chunk's own row when one row contains every cell the model quoted (a header and a row
   become two citations, as lab 5's prompt asks). The quote shown is always a verbatim passage of the chunk, and
   lab 5's check still runs on it.
2. **The script matches the customer's.** For a customer who writes Hinglish in the Latin alphabet, an answer in
   Devanagari ("4 घंटे 15 मिनट") is sent back once with a note; for a Hindi question the answer must be mostly
   Devanagari. A verified answer in the wrong script is still shown after the repair turn rather than no answer.
3. **A decline may not quote its own answer.** Lab 5 shows any answer that starts with "Not in the documents." as
   a decline, whatever it cites. In M9-03 the 4B model quoted the warranty's wear-parts exclusion word for word and
   still began with that sentence, so the customer saw a decline and no citation. A decline whose quotes verify is
   sent back once; a second decline is shown as it is.
4. **A total adds up in code.** When the customer asks for a total, code reads the price rows the answer quotes
   (the scooter's column and the fitting labour) and does the sum; an answer whose total differs gets a repair turn
   of its own that gives the sum, and never reaches the customer. The 4B model left out an amount in M9-06 twice.
"""
from __future__ import annotations

import re
from typing import Any

from . import deps  # noqa: F401

from mitra.answer import (FALLBACK, GEN, MAX_ATTEMPTS, MAX_REPAIRS, REPAIR, Attempt, Outcome, Prompt,  # noqa: E402
                          answer_schema, decide_status, flat, parse, problem_text, user_turn, verify_citations)
from mitra_v1 import lexical  # noqa: E402
from mitra_v1.rewrite import detect_language  # noqa: E402
from llmkit import LLMRequest, Message  # noqa: E402

from .config import ANSWER_PROMPT  # noqa: E402
from .session import load_prompt  # noqa: E402

SYSTEM = Prompt(id=ANSWER_PROMPT, version=2, date="2026-12-28", template=load_prompt(ANSWER_PROMPT))


def request(messages: list[Message], schema: dict, gen: dict) -> LLMRequest:
    """Lab 5's request, with lab 9's version of the answer prompt."""
    return LLMRequest(system=SYSTEM.text, messages=messages, json_schema=schema, schema_name="grounded_answer",
                      feature=SYSTEM.id, **gen)

DEVANAGARI = re.compile(r"[\u0900-\u097F]+")
PIECE = re.compile(r"/\d+$")                         # lab 5 split a table of more than 30 lines into pieces
ROWS_SHOWN = 6
DECLINED_WITH_EVIDENCE = ('it begins with "Not in the documents." and yet quotes, word for word, a passage that '
                          "answers the question. If your quotes answer it, answer from them and leave that sentence "
                          'out; if they do not, give no citations and keep "Not in the documents."')


def compress(chunk: Any, search: str) -> Any:
    """A piece of a long table (lab 5's chunker split it) as the model sees it: the header and the six rows that
    best match the search text (BM25 over the rows), in their order. In M9-06 the 4B model read the 20-row piece of
    the price table and took the diagnostic scan (row 5) for the periodic service (row 1). Every row shown is a row
    of the chunk, and quotes are still checked against the whole chunk. A piece with no matching row is shown whole."""
    if not PIECE.search(chunk.id):
        return chunk
    lines = chunk.text.splitlines()
    rows = [i for i, line in enumerate(lines) if line.startswith("|")][2:]
    if len(rows) <= ROWS_SHOWN:
        return chunk
    scores = lexical.BM25([lexical.tokenize(lines[i]) for i in rows]).scores(lexical.tokenize(search))
    if not scores.any():
        return chunk
    best = sorted(range(len(rows)), key=lambda n: (-scores[n], n))[:ROWS_SHOWN]
    keep = {rows[n] for n in best if scores[n] > 0}
    text = "\n".join(line for i, line in enumerate(lines) if not line.startswith("|") or i in keep
                     or i in (rows[0] - 2, rows[0] - 1))
    from dataclasses import replace
    return replace(chunk, text=text)


def _cells(line: str) -> list[str]:
    cells = [x.strip() for x in line.strip().strip("|").split("|")]
    return [c for c in cells if c and not set(c) <= set("-: ")]


def align(citations: list[dict[str, Any]], chunks: dict[str, str]) -> list[dict[str, Any]]:
    """Replace a table quote that fails lab 5's check by the chunk's own rows, when every line of the quote has
    two or more cells and exactly the rows that contain all of them exist; leave every other citation unchanged."""
    out: list[dict[str, Any]] = []
    for c in citations:
        text, quote = chunks.get(c.get("chunk_id")), str(c.get("quote", ""))
        if text is None or "|" not in quote or (flat(quote) and flat(quote) in flat(text)):
            out.append(c)
            continue
        rows = [line for line in text.splitlines() if line.strip().startswith("|")]
        mapped: list[str] = []
        for qline in quote.splitlines():
            cells = _cells(qline)
            if not cells:
                continue                             # a separator line such as |---|---|
            hits = [r for r in rows if all(flat(cell) in flat(r) for cell in cells)] if len(cells) >= 2 else []
            if len(hits) != 1:
                mapped = []
                break
            mapped.append(hits[0])
        if not mapped:
            out.append(c)
            continue
        out += [{"chunk_id": c["chunk_id"], "quote": row, "aligned_from": quote} for row in dict.fromkeys(mapped)]
    return out


def script_problem(question: str, answer: str) -> str | None:
    """Why the answer's script does not match the customer's, or None."""
    lang = detect_language(question)
    letters = [ch for ch in answer if ch.isalpha()]
    deva = sum(1 for ch in letters if "\u0900" <= ch <= "\u097f")
    if lang == "hinglish" and deva:
        words = ", ".join(dict.fromkeys(DEVANAGARI.findall(answer)))[:80]
        return (f"part of it is in Devanagari script ({words}), but the customer writes Hinglish in the Latin "
                "alphabet. Write the whole answer in Hinglish in the Latin alphabet, with no Devanagari letters.")
    if lang == "hi" and letters and deva / len(letters) < 0.5:
        return "the customer writes Hindi in Devanagari script; write the answer in Hindi in Devanagari script."
    return None


TOTAL_ASKED = re.compile(r"\b(?:total|in all|altogether|kul|milakar|milake)\b|कुल", re.I)
ITEM_CODE = re.compile(r"^\|\s*([A-Z]{3}-\d{2})\s*\|")
PRO = re.compile(r"swift\s*pro|स्विफ्ट\s*प्रो", re.I)
SWIFT = re.compile(r"\bswift\b|स्विफ्ट", re.I)


def rupees(cell: str) -> int | None:
    """A price cell as rupees: "1,799" -> 1799; "Free" and "incl." -> 0; "n/a" or anything else -> None."""
    text = cell.strip().lower()
    if text in ("free", "incl.", "incl", "included"):
        return 0
    digits = text.replace(",", "")
    return int(digits) if digits.isdigit() else None


def price_columns(text: str) -> dict[str, int] | None:
    """Where the price list's columns are in a chunk's table header: Swift, Swift Pro and fitting labour."""
    for line in text.splitlines():
        cells = [x.strip().lower() for x in line.strip().strip("|").split("|")] if line.startswith("|") else []
        found = {"Swift": cells.index("swift (₹)") if "swift (₹)" in cells else None,
                 "Swift Pro": cells.index("swift pro (₹)") if "swift pro (₹)" in cells else None,
                 "labour": next((i for i, c in enumerate(cells) if "labour" in c), None)}
        if None not in found.values():
            return found
    return None


def price_rows(citations: list[dict[str, Any]], checks: list[bool], chunks: dict[str, str]) -> list[dict[str, Any]]:
    """The price-list rows that the answer's verified quotes contain, each read whole from its chunk (a quote may
    leave cells out) with the chunk's own header."""
    rows: dict[str, dict[str, Any]] = {}
    for c, ok in zip(citations, checks, strict=True):
        text = chunks.get(c.get("chunk_id"))
        columns = price_columns(text) if ok and text else None
        if not columns:
            continue
        whole = {m[1]: line for line in text.splitlines() if (m := ITEM_CODE.match(line))}
        for line in str(c.get("quote", "")).splitlines():
            m = ITEM_CODE.match(line.strip())
            if m and m[1] in whole:
                cells = [x.strip() for x in whole[m[1]].strip().strip("|").split("|")]
                rows[m[1]] = {"code": m[1], "item": cells[1],
                              **{name: rupees(cells[i]) if i < len(cells) else None for name, i in columns.items()}}
    return list(rows.values())


def total_problem(question: str, answer: str, citations: list[dict[str, Any]], checks: list[bool],
                  chunks: dict[str, str]) -> str | None:
    """Check 4: when the customer asks for a total, the total must add up from the price rows the answer quotes.

    Code reads the quoted rows with the table's header (the scooter's own price column plus fitting labour) and does
    the sum; the model only has to state it. In M9-06 the 4B model added the periodic service to the pads' labour
    and left out the pads (₹1,049), and on another run added the pads but not their labour (₹1,649), where the rows
    it quoted give ₹899 + ₹750 + ₹150 = ₹1,799. Returns the repair note, or None when nothing needs checking."""
    if not TOTAL_ASKED.search(question):
        return None
    model = "Swift Pro" if PRO.search(question) else "Swift" if SWIFT.search(question) else None
    rows = price_rows(citations, checks, chunks) if model else []
    if not rows or any(r[model] is None or r["labour"] is None for r in rows):
        return None
    total = sum(r[model] + r["labour"] for r in rows)
    stated = {int(n.replace(",", "")) for n in re.findall(r"\d[\d,]*\d|\d", answer)}
    if total in stated:
        return None
    parts = " + ".join(f"{r['code']} {r['item']} ₹{r[model]:,}" + (f" and its fitting labour ₹{r['labour']:,}"
                                                                   if r["labour"] else "") for r in rows)
    return (f"the total does not add up from the rows you quote for the {model}: {parts} make ₹{total:,}. If those "
            f"are the items the customer asked about, state ₹{total:,} as the total; if not, quote the right rows.")


def answer_question(client: Any, question: str, history: list[dict[str, str]], hits: list[Any], today: str,
                    language_of: str | None = None, originals: dict[str, str] | None = None) -> Outcome:
    """Lab 5's answer loop with align() before the quote check and checks 2 to 4 after it.

    `question` is what the model answers; `language_of` is the customer's own text, whose script the answer must
    match (the question itself when not given); `hits` are the chunks as the model sees them, `originals` the full
    chunk texts that every quote is checked against (the hits' own texts when not given).

    Repairs: lab 5's one repair turn for a failed quote check, the wrong script or a decline that quotes its answer
    (checks 2 and 3), and one more for a total that does not add up (check 4), all within lab 5's MAX_ATTEMPTS.
    """
    texts = originals or {c.id: c.text for c in hits}
    schema = answer_schema([c.id for c in hits])
    messages = [Message(role=h["role"], content=h["content"]) for h in history]
    messages.append(Message(role="user", content=user_turn(question, hits, today)))
    gen, attempts, shown_anyway = dict(GEN), [], None
    repairs = {"lab5": 0, "total": 0}                   # repair turns sent, by budget
    budget = {"lab5": MAX_REPAIRS, "total": 1}
    while len(attempts) < MAX_ATTEMPTS:
        res = client.complete(request(messages, schema, gen))
        a = Attempt(res.text, res.stop, res.usage.input, res.usage.output, res.latency_ms)
        attempts.append(a)
        used = sum(repairs.values())
        if res.stop == "truncated":
            a.problem = f"cut off after {res.usage.output} output tokens"
            gen["max_output_tokens"] *= 2
            continue
        kind = "lab5"
        try:
            data = parse(res.text)
        except ValueError as e:
            a.problem = f"it is not valid JSON in the required shape ({e})."
        else:
            data["citations"] = align(data["citations"], texts)
            a.checks = verify_citations(data["citations"], texts)
            a.status = decide_status(data["answer"], a.checks)
            if a.status == "not_in_documents" and any(a.checks) and repairs["lab5"] < budget["lab5"]:
                a.problem = DECLINED_WITH_EVIDENCE       # check 3: a decline that quotes its own answer
            elif a.status == "not_in_documents":
                return Outcome(a.status, data["answer"].strip(), [], attempts, used, len(data["citations"]))
            elif a.status == "answered":
                shown = [{**c, "ok": ok} for c, ok in zip(data["citations"], a.checks, strict=True)]
                wrong = script_problem(language_of or question, data["answer"])
                total = total_problem(question, data["answer"], data["citations"], a.checks, texts)
                if wrong is None and total is None:
                    return Outcome(a.status, data["answer"].strip(), shown, attempts, used)
                if total is None:                         # check 2 only: the right figures in the wrong script
                    shown_anyway = Outcome(a.status, data["answer"].strip(), shown, attempts, used)
                a.problem = " Also, ".join(p for p in (wrong, total) if p)
                if total is not None and repairs["total"] < budget["total"]:
                    kind = "total"
            else:
                a.problem = problem_text(data["citations"], a.checks)
        if repairs[kind] >= budget[kind]:
            break
        repairs[kind] += 1
        messages = messages + [Message(role="assistant", content=res.text),
                               Message(role="user", content=REPAIR.text.replace("{problem}", a.problem))]
    if shown_anyway is not None:                      # verified, in the wrong script: better than no answer
        shown_anyway.repairs = sum(repairs.values())
        return shown_anyway
    return Outcome("unsupported", FALLBACK, [], attempts, sum(repairs.values()))
