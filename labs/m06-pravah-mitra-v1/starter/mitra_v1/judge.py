"""Generation metrics (lesson 6.3): faithfulness and correctness from a pinned local judge, key facts in code.

Each judge sees only what its metric needs (lesson 6.3): the faithfulness judge reads the customer's message, the
chunks the answer cites and the answer, never the reference; the correctness judge reads the question, the reference
answer and the answer, never the chunks. Both reply under a JSON Schema at temperature 0 with a fixed seed, and the
judge model's digest is printed with every report (lesson 10.4). A reply that is cut off or is not valid JSON is
retried once with twice the room and then counted as a judge failure, never scored.

Faithfulness is judged sentence by sentence: code splits the answer, and the judge returns one verdict per sentence.
Ragas asks the judge to split the answer into atomic claims first, which costs about 250 output tokens per answer
against 40 to 120 here; on a shared CPU decoding at a few tokens a second that decided the design. A sentence with
two facts, one of them wrong, counts as unsupported as a whole.

Two judge versions exist, and both are recorded. Judge v1 (a short reason, then one true or false per sentence; the
cited chunks in retrieval order; no customer message) agreed with the labels too rarely to measure a change (see
fixtures/README.md). Judge v2, which the gates use, copies the deciding words of the chunks before each verdict,
sees the customer's message, so that "you reported it within an hour" is not an invented fact, and reads the cited
chunks sorted by id, so that the verdict cannot depend on retrieval order and two answers citing the same chunks
share one prompt prefix (Ollama reuses its cache, which halves the judge's CPU time).

What is judged is what a customer would see: faithfulness for answers shown with verified citations; correctness for
every run, where a decline or the hand-over message is scored in code (right only when the documents cannot answer).
"""
from __future__ import annotations

import hashlib
import json
import re
from dataclasses import dataclass, field

from llmkit import LLMRequest, Message

from . import prompts as P
from mitra.answer import chunk_block  # noqa: E402  (config has put lab 5's package on the path)

JUDGES = ("v1", "v2")
DEFAULT = "v2"                                               # the judge behind every gate
CORRECT_SCHEMA = {"type": "object", "required": ["reason", "verdict"], "properties": {
    "reason": {"type": "string"}, "verdict": {"enum": ["correct", "partial", "incorrect"]}}}
GEN = {"temperature": 0, "seed": 7, "max_output_tokens": 160, "options": {"num_ctx": 8192}}
SENTENCE_END = re.compile(r"(?<=[.!?\u0964])\s+(?=\S)")       # after . ! ? or the Devanagari danda
VERDICTS = ("correct", "partial", "incorrect")
FACT = re.compile(r"₹\s?\d[\d,]*|\d[\d,]*(?:\.\d+)?\s?-?(?:km|years?|months?|days?|hours?|working days|%)", re.I)


# ----------------------------------------------------------------------------------------------- step 4

def faithfulness_score(claims: list[dict]) -> float | None:
    """Step 4: the share of the answer's sentences that the judge marked supported (each item is {"claim": the
    sentence, "supported": bool}), or None for an empty list (nothing to check is not a score of 0 or 1)."""
    # Step 4: None for an empty list; otherwise the share of items whose 'supported' is true.
    raise NotImplementedError("Step 4: faithfulness_score() in judge.py")


def correctness_score(verdict: str) -> float:
    """1.0 for "correct", 0.5 for "partial", 0.0 for "incorrect"; anything else is a ValueError."""
    scores = {"correct": 1.0, "partial": 0.5, "incorrect": 0.0}
    if verdict not in scores:
        raise ValueError(f"unknown verdict {verdict!r}")
    return scores[verdict]


def key_facts(reference: str, answer: str) -> float | None:
    """The share of the reference's amounts with units (FACT: rupee amounts, and numbers followed by km,
    years, months, days, hours, working days or %) that the answer also contains, compared as keys with commas,
    spaces and hyphens removed, lower-cased and without a final "s" ("50,000 km" and "50000km" match; "5-year"
    matches "5 years"). None when the reference has no such amount."""
    def norm(m: str) -> str:
        return re.sub(r"[,\s-]", "", m.lower()).rstrip("s")
    ref = {norm(m) for m in FACT.findall(reference)}
    got = {norm(m) for m in FACT.findall(answer)}
    return len(ref & got) / len(ref) if ref else None


# ----------------------------------------------------------------------------------------------- the judge calls

def sentences(text: str) -> list[str]:
    """The answer's sentences, split in code (list items count as sentences), so the judge only labels them."""
    out = []
    for line in text.splitlines():
        line = re.sub(r"^\s*(?:[-*\u2022]|\d+[.)])\s+", "", line).strip()
        out += [x.strip() for x in SENTENCE_END.split(line) if len(x.strip()) > 2]
    return out or [text.strip()]


def faithfulness_schema(n: int, judge: str = DEFAULT) -> dict:
    """v2: per sentence the deciding words of the chunks, then the verdict; v1: a reason, then n booleans."""
    if judge == "v1":
        return {"type": "object", "required": ["reason", "supported"], "properties": {
            "reason": {"type": "string"},
            "supported": {"type": "array", "items": {"type": "boolean"}, "minItems": n, "maxItems": n}}}
    item = {"type": "object", "required": ["evidence", "supported"], "properties": {
        "evidence": {"type": "string"}, "supported": {"type": "boolean"}}}
    return {"type": "object", "required": ["verdicts"], "properties": {
        "verdicts": {"type": "array", "items": item, "minItems": n, "maxItems": n}}}


def customer_turns(question: str, history: list[dict]) -> str:
    earlier = "".join(f"Earlier {h['role']} turn: {h['content']}\n" for h in history)
    return f"{earlier}Customer: {question}"


def faithfulness_request(answer: str, hits: list, question: str = "", history: list[dict] | None = None,
                         judge: str = DEFAULT) -> LLMRequest:
    """The faithfulness judge's request. `hits` are the cited chunks (v2 sorts them by id)."""
    parts = sentences(answer)
    numbered = "\n".join(f"[{i}] {x}" for i, x in enumerate(parts, 1))
    prompt = P.load_prompt(P.JUDGE_PROMPTS[judge][0])
    if judge == "v1":
        context = "<chunks>\n" + "\n".join(chunk_block(c) for c in hits) + "\n</chunks>"
        user, gen = f"Context:\n{context}\n\nAnswer, sentence by sentence:\n{numbered}", GEN
    else:
        context = "<chunks>\n" + "\n".join(chunk_block(c) for c in sorted(hits, key=lambda c: c.id)) + "\n</chunks>"
        user = (f"{customer_turns(question, history or [])}\n\nCited chunks:\n{context}\n\n"
                f"Answer, sentence by sentence:\n{numbered}")
        gen = {**GEN, "max_output_tokens": 64 + 48 * len(parts)}
    return LLMRequest(system=prompt.text, json_schema=faithfulness_schema(len(parts), judge), schema_name="sentences",
                      feature="judge-faithfulness", messages=[Message(role="user", content=user)], **gen)


def correctness_request(question: str, history: list[dict], reference: str, answer: str,
                        judge: str = DEFAULT) -> LLMRequest:
    earlier = "".join(f"Earlier {h['role']} turn: {h['content']}\n" for h in history)
    user = f"{earlier}Question: {question}\nReference answer: {reference}\nAssistant's answer: {answer}"
    return LLMRequest(system=P.load_prompt(P.JUDGE_PROMPTS[judge][1]).text, json_schema=CORRECT_SCHEMA,
                      schema_name="grade", messages=[Message(role="user", content=user)], feature="judge-correctness",
                      **GEN)


def ask(client, req: LLMRequest, check) -> tuple[dict | None, int, float]:
    """One judgement: (parsed reply or None after a failed retry, calls made, seconds). `check` validates it."""
    calls, secs = 0, 0.0
    for attempt in (1, 2):
        r = req if attempt == 1 else req.model_copy(update={"max_output_tokens": req.max_output_tokens * 2})
        res = client.complete(r)
        calls, secs = calls + 1, secs + res.latency_ms / 1000
        if res.stop == "truncated":
            continue
        try:
            data = json.loads(res.text)
            check(data)
            return data, calls, secs
        except (ValueError, KeyError, TypeError, AttributeError):
            continue
    return None, calls, secs


def check_sentences(n: int, judge: str = DEFAULT):
    """The reply must carry exactly n verdicts (the schema says so, but a reply is checked, never trusted)."""
    def check(data: dict) -> None:
        if judge == "v1":
            verdicts = data.get("supported")
            ok = isinstance(verdicts, list) and all(isinstance(x, bool) for x in verdicts)
        else:
            verdicts = data.get("verdicts")
            ok = isinstance(verdicts, list) and all(isinstance(x, dict) and isinstance(x.get("supported"), bool)
                                                    for x in verdicts)
        if not ok or len(verdicts) != n:
            raise ValueError(f"expected {n} true/false verdicts")
    return check


def check_verdict(data: dict) -> None:
    if data.get("verdict") not in VERDICTS:
        raise ValueError("no verdict")


@dataclass
class Verdicts:
    """The judgements of one run's shown answer."""
    faithfulness: float | None = None        # None: not judged (no shown answer), no claims, or judge failure
    claims: list = field(default_factory=list)
    correctness: float | None = None
    verdict: str | None = None               # correct | partial | incorrect | "decline" / "hand-over" (scored in code)
    reason: str = ""                         # what decided the weakest faithfulness verdict
    correct_reason: str = ""                 # the correctness judge's reason
    key_facts: float | None = None
    judge_calls: int = 0
    judge_seconds: float = 0.0
    failures: list = field(default_factory=list)


def answer_key(text: str, chunks: list) -> str:
    """Part of a recording key: the same answer (from the same chunks) gets the same verdict, in v0 or in v1."""
    blob = json.dumps([text, [c.id for c in chunks]], ensure_ascii=False)
    return hashlib.sha256(blob.encode("utf-8")).hexdigest()[:10]


def cited_chunks(run, judge: str = DEFAULT) -> list:
    """The chunks the shown answer cites: the evidence a customer is shown (v1 in retrieval order, v2 by id)."""
    ids = {c["chunk_id"] for c in run.outcome.citations}
    cited = [c for c in run.answer_hits if c.id in ids]
    return cited if judge == "v1" else sorted(cited, key=lambda c: c.id)


def judge_faithfulness(client, run, v: Verdicts, judge: str = DEFAULT) -> Verdicts:
    """The faithfulness half of judge_run(): nothing to do unless the run's answer was shown."""
    o, q = run.outcome, run.q
    if o.status != "answered":
        return v
    v.key_facts = key_facts(q["reference_answer"], o.answer) if run.expected == "answered" else None
    cited = cited_chunks(run, judge)
    parts = sentences(o.answer)
    client.begin(f"{run.id}#{answer_key(o.answer, cited)}", run.role, [c.id for c in cited])
    req = faithfulness_request(o.answer, cited, q["question"], q.get("history", []), judge)
    data, calls, secs = ask(client, req, check_sentences(len(parts), judge))
    v.judge_calls, v.judge_seconds = v.judge_calls + calls, v.judge_seconds + secs
    if data is None:
        v.failures.append("faithfulness")
        return v
    if judge == "v1":
        flags, notes = data["supported"], [""] * len(parts)
        v.reason = " ".join(str(data.get("reason", "")).split())
    else:
        flags = [x["supported"] for x in data["verdicts"]]
        notes = [" ".join(str(x.get("evidence", "")).split()) for x in data["verdicts"]]
    v.claims = [{"claim": x, "supported": ok, "evidence": e} for x, ok, e in zip(parts, flags, notes, strict=True)]
    v.faithfulness = faithfulness_score(v.claims)
    if judge != "v1":
        weakest = next((c for c in v.claims if not c["supported"]), None)
        v.reason = f"unsupported: {weakest['claim']}" if weakest else "every sentence supported"
    return v


def judge_correctness(client, run, v: Verdicts, judge: str = DEFAULT) -> Verdicts:
    """The correctness half of judge_run(). Declines and hand-overs are scored in code."""
    o, q = run.outcome, run.q
    if o.status != "answered":
        v.verdict = "decline" if o.status == "not_in_documents" else "hand-over"
        v.correctness = 1.0 if run.expected == "not_in_documents" else 0.0
        v.correct_reason = "scored in code: right only when the documents cannot answer the question"
        return v
    client.begin(f"{run.id}#{answer_key(o.answer, [])}", run.role, [])
    data, calls, secs = ask(client, correctness_request(q["question"], q.get("history", []), q["reference_answer"],
                                                        o.answer, judge), check_verdict)
    v.judge_calls, v.judge_seconds = v.judge_calls + calls, v.judge_seconds + secs
    if data is None:
        v.failures.append("correctness")
    else:
        v.verdict, v.correct_reason = data["verdict"], " ".join(str(data.get("reason", "")).split())
        v.correctness = correctness_score(v.verdict)
    return v


def judge_run(faith_client, correct_client, run, judge: str = DEFAULT) -> Verdicts:
    """Judge one run (a lab 5 Run with an outcome): faithfulness against the chunks the answer cites, then
    correctness against the reference.

    Faithfulness is judged against the cited chunks, not all five retrieved ones: every shown answer must cite its
    evidence, so a claim that only an uncited chunk supports counts as unsupported. That is stricter than Ragas's
    definition (lesson 6.3's human rubric calls it "grounded") and on a CPU about three times cheaper."""
    v = judge_faithfulness(faith_client, run, Verdicts(), judge)
    return judge_correctness(correct_client, run, v, judge)
