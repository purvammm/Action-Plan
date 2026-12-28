"""Query transformation (lesson 6.2): condense follow-ups, detect the language in code, translate Hindi and Hinglish
for the lexical leg, and refuse any rewrite that adds a code, a scooter model, a centre or a brand.

Rewrites change only what is searched. Generation still sees the customer's own words and the earlier turns, so a
bad rewrite can cost recall but cannot put words in the customer's mouth. Each rewrite is one call to the local
model at temperature 0 (prompts/mitra-condense.v1.md and mitra-translate.v2.md); the calls are recorded in
fixtures/rewrites.jsonl with the model, parameters and date, and replayed offline.
"""
from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass, field

from llmkit import LLMRequest, Message

HINGLISH = {"hai", "hain", "kya", "ka", "ki", "ke", "ko", "mein", "aur", "se", "tak", "toh", "kitna", "kitne", "kaise",
            "nahi", "matlab", "raha", "sakte", "sakta", "karwa", "iska", "lagate", "hoon"}
ENTITY = re.compile(r"\bE-\d\d\b|\bSwift Pro\b|\bSwift\b(?! Pro)|\bFastCharge\b|\bReverse\b|\b(?:Baner|Hadapsar|"
                    r"HSR Layout|Whitefield|Gachibowli|Kondapur|Honda|Ather|Ola|TVS|Bajaj)\b", re.I)
GEN = {"temperature": 0, "seed": 7, "max_output_tokens": 60, "options": {"num_ctx": 4096}}


# ----------------------------------------------------------------------------------------------- step 3

def detect_language(text: str) -> str:
    """"hi" if the text contains any Devanagari letter (U+0900 to U+097F); otherwise "hinglish" if at least
    two of its lower-cased Latin words (runs of a-z) are in HINGLISH; otherwise "en"."""
    if re.search(r"[\u0900-\u097F]", text):
        return "hi"
    words = re.findall(r"[a-z]+", text.lower())
    return "hinglish" if sum(w in HINGLISH for w in words) >= 2 else "en"


def entities(text: str) -> set[str]:
    """Codes, scooter models, centres and brands in `text`, lower-cased ("swift" means the Swift, not the Pro)."""
    return {m.group(0).lower() for m in ENTITY.finditer(text)}


def added_entities(source: str, rewrite: str) -> list[str]:
    """Step 3a: the entities of `rewrite` that `source` does not contain, sorted. A rewrite that adds one is refused:
    lesson 6.2's first translation prompt turned questions about the Swift into questions about "a Swift or Swift
    Pro", and a decomposition invented a "Honda Swift Pro"."""
    return sorted(entities(rewrite) - entities(source))


@dataclass
class QueryPlan:
    """What one run searches with. `dense` are the texts for the vector leg (a chunk scores its best cosine over
    them); `lexical` is the text for BM25; `generation` is never changed."""
    language: str
    question: str                                   # the customer's words, sent to generation unchanged
    dense: list[str]
    lexical: str
    condensed: str | None = None
    english: str | None = None
    refused: list[str] = field(default_factory=list)   # rewrites dropped by the entity check, with what they added
    calls: list[dict] = field(default_factory=list)    # rewrite calls: prompt id, seconds, tokens

    @property
    def search(self) -> str:
        """The text the router and the reranker read: the standalone question for a follow-up, else the question."""
        return self.condensed or self.question


def plan_query(question: str, history: list[dict], condense: bool, translate: bool, rewriter) -> QueryPlan:
    """Step 3b: decide what to search with.

    - With history and `condense`: search with rewriter.condense(history, question), unless it adds entities that
      neither the history nor the question contains; then keep the question and record the refusal.
    - Then, if `translate` and detect_language(search text) is not "en": english = rewriter.translate(search text),
      refused if it adds entities to the search text. Accepted: dense = [search text, english], lexical = english.
    - Otherwise dense = [search text] and lexical = search text.
    The rewriter returns the rewrite as a string (whitespace collapsed); record refusals as "condense: swift pro".
    """
    p = QueryPlan(language=detect_language(question), question=question, dense=[question], lexical=question)
    search = question
    if history and condense:
        text = rewriter.condense(history, question)
        conversation = " ".join([*(h["content"] for h in history), question])
        extra = added_entities(conversation, text)
        if extra:
            p.refused.append(f"condense: {', '.join(extra)}")
        else:
            p.condensed = search = text
    p.dense, p.lexical = [search], search
    if translate and detect_language(search) != "en":
        text = rewriter.translate(search)
        extra = added_entities(search, text)
        if extra:
            p.refused.append(f"translate: {', '.join(extra)}")
        else:
            p.english = text
            p.dense, p.lexical = [search, text], text
    return p


# ----------------------------------------------------------------------------------------------- the rewriter

class Rewriter:
    """The two rewrite calls for one question. `clients` maps a prompt id to an llmkit-style client: a live Client,
    or a recording.Recorded that replays fixtures/rewrites.jsonl (one Recorded per prompt id, so the keys differ)."""

    def __init__(self, clients: dict, condense_prompt, translate_prompt, qid: str = ""):
        self.clients, self.condense_prompt, self.translate_prompt = clients, condense_prompt, translate_prompt
        self.qid, self.calls = qid, []

    def _call(self, prompt, user: str) -> str:
        client = self.clients[prompt.id]
        if hasattr(client, "begin"):             # one recording per question and exact input
            client.begin(f"{self.qid}#{hashlib.sha256(user.encode('utf-8')).hexdigest()[:8]}", "any", [])
        req = LLMRequest(system=prompt.text, messages=[Message(role="user", content=user)], feature=prompt.id, **GEN)
        res = client.complete(req)
        self.calls.append({"prompt": prompt.id, "seconds": res.latency_ms / 1000, "input": res.usage.input,
                           "output": res.usage.output})
        return " ".join(res.text.split())

    def condense(self, history: list[dict], question: str) -> str:
        turns = "\n".join(f"{h['role']}: {h['content']}" for h in history)
        return self._call(self.condense_prompt, f"{turns}\nuser: {question}")

    def translate(self, text: str) -> str:
        return self._call(self.translate_prompt, text)
