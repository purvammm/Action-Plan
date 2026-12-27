"""Grounded generation (lesson 5.5): assemble the retrieved chunks with their ids, ask for evidence first under a
schema whose chunk_id must be one of the retrieved ids, check every quote in code, decide the status in code, and
repair once when a quote fails. An answer whose citations do not all verify is never shown to a customer.
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass, field

import yaml
from llmkit import LLMRequest, Message

from .config import ANSWER_PROMPT, PROMPTS, REPAIR_PROMPT
from .corpus import Chunk

GEN = {"temperature": 0, "seed": 7, "max_output_tokens": 400, "options": {"num_ctx": 8192}}
MAX_ATTEMPTS, MAX_REPAIRS = 3, 1           # a cut-off answer is retried with more room; a failed check is repaired once
DECLINE = "Not in the documents"
FALLBACK = ("I could not check an answer against Pravah's documents, so I will not guess. Pravah Assist "
            "(1800 000 7728) or your service centre can help.")


@dataclass(frozen=True)
class Prompt:
    id: str
    version: int
    date: str
    template: str                          # the text after the front matter, exactly as in the file

    @property
    def text(self) -> str:
        return self.template.strip()


def load_prompt(name: str) -> Prompt:
    """Read prompts/<name>.md: YAML front matter between two --- lines, then the template."""
    path = PROMPTS / f"{name}.md"
    text = path.read_text(encoding="utf-8").replace("\r\n", "\n")
    m = re.match(r"---\n(.*?)\n---\n(.*)", text, re.S)
    if not m:
        raise ValueError(f"{path.name}: expected YAML front matter between two --- lines")
    meta = yaml.safe_load(m.group(1))
    if meta["id"] != name:
        raise ValueError(f"{path.name} declares id {meta['id']!r}")
    return Prompt(id=meta["id"], version=int(meta["version"]), date=str(meta["date"]), template=m.group(2))


SYSTEM, REPAIR = load_prompt(ANSWER_PROMPT), load_prompt(REPAIR_PROMPT)


def chunk_block(c: Chunk) -> str:
    """One retrieved chunk as the model sees it: data inside a tag that carries its id, document, version, date."""
    return (f'<chunk id="{c.id}" document="{c.doc_title}" version="{c.version}" effective="{c.valid_from}">\n'
            f"{c.text}\n</chunk>")


def user_turn(question: str, hits: list[Chunk], today: str) -> str:
    """The chunks best first, then the date of the request and the question."""
    blocks = "\n".join(chunk_block(c) for c in hits)
    return f"<chunks>\n{blocks}\n</chunks>\n\nToday is {today}.\nQuestion: {question}"


def answer_schema(chunk_ids: list[str], strict: bool = False) -> dict:
    """Evidence first, then the answer; chunk_id can only be one of the retrieved ids (constrained decoding).

    Ollama turns this schema into a grammar as it stands, and the recorded answers were made with it. The strict
    structured-output modes of the hosted APIs also want `additionalProperties: false` on every object and a type
    beside the enum (the portable subset in labs/data/pravah/DATASETS.md), so `strict=True` adds both for them."""
    item = {"type": "object", "required": ["chunk_id", "quote"], "properties": {
        "chunk_id": {"enum": list(chunk_ids)}, "quote": {"type": "string"}}}
    schema = {"type": "object", "required": ["citations", "answer"], "properties": {
        "citations": {"type": "array", "items": item}, "answer": {"type": "string"}}}
    if strict:
        item["properties"]["chunk_id"] = {"type": "string", "enum": list(chunk_ids)}
        item["additionalProperties"] = schema["additionalProperties"] = False
    return schema


def flat(text: str) -> str:
    """Compare text, not formatting: drop list markers, emphasis and table pipes, collapse whitespace (lesson 5.5)."""
    text = re.sub(r"(?m)^\s*(?:[-+]|\d+\.)\s+", "", text)
    return " ".join(re.sub(r"[*|`]", " ", text).split()).lower()


# ----------------------------------------------------------------------------------------------- step 5

def verify_citations(citations: list[dict], chunks: dict[str, str]) -> list[bool]:
    """Step 5a: one bool per citation, in order. A citation ({"chunk_id", "quote"}) is ok when its chunk_id is one
    of the retrieved chunks (the keys of `chunks`, which map id to text) and its quote, after flat(), is non-empty
    and appears in flat() of that chunk's text."""
    # Step 5a: for each citation look up chunks.get(c.get('chunk_id')); it is True only when that text exists
    #   and the flat() quote is non-empty and inside the flat() text.
    raise NotImplementedError("Step 5a: verify_citations() in answer.py")


def decide_status(answer: str, checks: list[bool]) -> str:
    """Step 5b: the status, decided in code. "not_in_documents" when the answer starts with DECLINE (ignore case
    and leading whitespace), whatever its citations; otherwise "answered" when there is at least one citation and
    every check is True; otherwise "unsupported", which is never shown to a customer."""
    # Step 5b: test the decline first (answer.strip().lower().startswith(DECLINE.lower())); then 'answered'
    #   needs at least one check and all of them True; anything else is 'unsupported'.
    raise NotImplementedError("Step 5b: decide_status() in answer.py")


# ----------------------------------------------------------------------------------------------- the loop

@dataclass
class Attempt:
    text: str
    stop: str
    tokens_in: int
    tokens_out: int
    latency_ms: float
    status: str | None = None              # None when the answer could not be parsed
    checks: list[bool] = field(default_factory=list)
    problem: str | None = None


@dataclass
class Outcome:
    status: str                            # answered | not_in_documents | unsupported
    answer: str                            # what the user sees
    citations: list[dict]                  # shown with the answer: {chunk_id, quote, ok}; empty unless answered
    attempts: list[Attempt]
    repairs: int = 0                       # repair turns sent (at most MAX_REPAIRS)
    declined_with_citations: int = 0       # citations a decline attached anyway (rule 3 says none): not shown


def parse(text: str) -> dict:
    data = json.loads(text)
    ok = isinstance(data, dict) and isinstance(data.get("answer"), str) and isinstance(data.get("citations"), list) \
        and all(isinstance(c, dict) and isinstance(c.get("chunk_id"), str) and isinstance(c.get("quote"), str)
                for c in data["citations"])
    if not ok:
        raise ValueError("the answer does not have the schema's shape")
    return data


def problem_text(citations: list[dict], checks: list[bool]) -> str:
    """What the repair turn tells the model: the quotes that failed, or that it cited nothing."""
    failed = [c for c, ok in zip(citations, checks, strict=True) if not ok]
    if not failed:
        return "it gives no citation for its facts."
    lines = "\n".join(f'- {c["chunk_id"]}: "{" ".join(c["quote"].split())}"' for c in failed)
    return f"these quotes are not copied exactly from the chunks they cite:\n{lines}"


def request(messages: list[Message], schema: dict, gen: dict) -> LLMRequest:
    return LLMRequest(system=SYSTEM.text, messages=messages, json_schema=schema, schema_name="grounded_answer",
                      feature="mitra-answer", **gen)


def answer_question(client, question: str, history: list[dict], hits: list[Chunk], today: str,
                    strict: bool = False) -> Outcome:
    """Generate, check every citation, repair once if the check fails, and return what the user may see.
    `strict` asks for the hosted APIs' form of the schema (see answer_schema)."""
    texts = {c.id: c.text for c in hits}
    schema = answer_schema([c.id for c in hits], strict)
    messages = [Message(role=h["role"], content=h["content"]) for h in history]
    messages.append(Message(role="user", content=user_turn(question, hits, today)))
    gen, attempts, repairs = dict(GEN), [], 0
    while len(attempts) < MAX_ATTEMPTS:
        res = client.complete(request(messages, schema, gen))
        a = Attempt(res.text, res.stop, res.usage.input, res.usage.output, res.latency_ms)
        attempts.append(a)
        if res.stop == "truncated":                      # cut off: not the model's mistake, so no repair turn
            a.problem = f"cut off after {res.usage.output} output tokens"
            gen["max_output_tokens"] *= 2
            continue
        try:
            data = parse(res.text)
        except ValueError as e:                           # json.JSONDecodeError is a ValueError
            a.problem = f"it is not valid JSON in the required shape ({e})."
        else:
            a.checks = verify_citations(data["citations"], texts)
            a.status = decide_status(data["answer"], a.checks)
            if a.status == "not_in_documents":
                return Outcome(a.status, data["answer"].strip(), [], attempts, repairs, len(data["citations"]))
            if a.status == "answered":
                shown = [{**c, "ok": ok} for c, ok in zip(data["citations"], a.checks, strict=True)]
                return Outcome(a.status, data["answer"].strip(), shown, attempts, repairs)
            a.problem = problem_text(data["citations"], a.checks)
        if repairs == MAX_REPAIRS:
            break
        repairs += 1
        messages = messages + [Message(role="assistant", content=res.text),
                               Message(role="user", content=REPAIR.text.replace("{problem}", a.problem))]
    return Outcome("unsupported", FALLBACK, [], attempts, repairs)
