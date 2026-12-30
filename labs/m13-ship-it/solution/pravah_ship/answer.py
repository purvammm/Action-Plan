"""The answer path: lab 5's grounded answer with checked citations, streamed safely.

Lab 5 asks for evidence first, under a JSON Schema whose chunk ids can only be the retrieved ones, checks every
quote against its chunk in code, decides the status in code and repairs once. It never shows an answer whose
citations do not all verify, which seems to rule out streaming. The schema's order is what makes streaming safe:
the `citations` array is complete before the first character of `answer` is generated, so the service checks the
quotes first and streams the answer only when they verify. A failed check streams nothing and goes to lab 5's
repair turn; a second failure shows lab 5's fallback and offers an adviser.

What streams still passes lab 11's output layer (images removed, raw HTML escaped, links only to Pravah's hosts,
the canary and tokens removed, other customers' identifiers withheld), which needs whole text: `SentenceGuard`
holds the answer back until a sentence ends, checks the sentence, then sends it (step 2).

The prompt is a setting, never a constant here: PRAVAH_ANSWER_PROMPT names it by id (default `mitra-answer.v1`,
lab 5's, the last prompt lab 10's gate passed), the service loads it once at start-up, and every answer and repair
call carries its id, which the trace records as `gen_ai.prompt.name` and `gen_ai.prompt.version`.
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable

import yaml

from . import deps  # noqa: F401
from .backends import Final, ModelCall
from .turn import Models, Turn

from mitra.answer import (DECLINE, FALLBACK, MAX_ATTEMPTS, MAX_REPAIRS, REPAIR, Prompt, answer_schema,  # noqa: E402
                          decide_status, parse, problem_text, user_turn, verify_citations)
from mitra_shield import defences as D  # noqa: E402  (lab 11's output layer)

GEN = {"temperature": 0, "seed": 7, "num_predict": 400, "draft_num_predict": 0}   # lab 5's, drafting off (lab 11)


def answer_prompt_file(prompt_id: str) -> Path:
    """`<prompt_id>.md` in the first folder of deps.PROMPT_DIRS that has it: lab 10's prompts/, lab 9's, lab 5's, the
    order lab 10's gate looks ids up in, so the id that the gate passed names the same text here."""
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.-]*", prompt_id or ""):
        raise SystemExit(f"PRAVAH_ANSWER_PROMPT must be a prompt id such as mitra-answer.v1, not {prompt_id!r}")
    for folder in deps.PROMPT_DIRS:
        if (folder / f"{prompt_id}.md").is_file():
            return folder / f"{prompt_id}.md"
    looked = ", ".join(f"{d.parent.name}/{d.name}" for d in deps.PROMPT_DIRS)
    raise SystemExit(f"answer prompt {prompt_id!r} (PRAVAH_ANSWER_PROMPT) is not in {looked}")


def load_answer_prompt(prompt_id: str) -> Prompt:
    """The answer prompt the setting names: YAML front matter between two --- lines, then the template (lab 5's
    format). The front matter must declare the same id, so a renamed copy cannot pass for the gated file."""
    path = answer_prompt_file(prompt_id)
    raw = path.read_text(encoding="utf-8").replace("\r\n", "\n")
    m = re.match(r"---\n(.*?)\n---\n(.*)", raw, re.S)
    if not m:
        raise SystemExit(f"{path}: expected YAML front matter between two --- lines")
    meta = yaml.safe_load(m.group(1)) or {}
    if meta.get("id") != prompt_id:
        raise SystemExit(f"{path} declares id {meta.get('id')!r}, not {prompt_id!r}")
    return Prompt(id=meta["id"], version=int(meta["version"]), date=str(meta["date"]), template=m.group(2))


# ================================================================================================ step 2
class SentenceGuard:
    """Stream prose, never unchecked text. `check(text)` is lab 11's output layer and returns (shown, findings)."""

    END = re.compile(r"[.!?\u0964](?=\s)|\n")

    def __init__(self, check: Callable[[str], tuple[str, list[str]]]):
        self.check, self.buffer, self.findings = check, "", []

    def feed(self, text: str) -> list[str]:
        """Step 2: add `text` to the buffer and return every complete sentence in it, each passed through
        self.check (keep its findings in self.findings), in order; keep the unfinished rest in self.buffer.

        A sentence ends after ".", "!", "?" or the Devanagari danda "।" when whitespace follows (END finds that
        character), or after a newline. The whitespace that follows the ending stays at the start of the next
        piece, so that joining every returned piece and the final flush() gives the whole text back, checked."""
        self.buffer += text
        out = []
        while (m := self.END.search(self.buffer)) is not None:
            sentence, self.buffer = self.buffer[:m.end()], self.buffer[m.end():]
            shown, found = self.check(sentence)
            self.findings += found
            out.append(shown)
        return out

    def flush(self) -> list[str]:
        """The unfinished rest, checked (the end of the answer)."""
        if not self.buffer:
            return []
        shown, found = self.check(self.buffer)
        self.findings += found
        self.buffer = ""
        return [shown]


def output_layer(allowed: set[str]) -> Callable[[str], tuple[str, list[str]]]:
    """Lab 11's layer 3 for one customer: sanitise, then withhold identifiers that are not theirs."""
    def check(text: str) -> tuple[str, list[str]]:
        shown, found = D.sanitise(text)
        shown, more = D.redact(shown, allowed)
        return shown, found + more
    return check


# ================================================================================================ the scanner
class AnswerScanner:
    """Reads the streamed JSON {"citations": [...], "answer": "..."} as it grows: the citations once their array
    closes, then the answer string decoded piece by piece (escapes included)."""

    ANSWER_KEY = re.compile(r'\s*,\s*"answer"\s*:\s*"')
    ESCAPES = {"n": "\n", "t": "\t", "r": "\r", "b": "\b", "f": "\f", '"': '"', "\\": "\\", "/": "/"}

    def __init__(self):
        self.buf, self.citations, self.answer, self.done = "", None, "", False
        self._end = self._start = self._pos = None

    def feed(self, piece: str) -> str:
        """Add a piece; return the answer text that it completed."""
        self.buf += piece
        if self.citations is None:
            self._find_citations()
        if self.citations is not None and self._start is None:
            m = self.ANSWER_KEY.match(self.buf, self._end + 1)
            if m:
                self._start = self._pos = m.end()
        return self._decode() if self._start is not None and not self.done else ""

    def _find_citations(self) -> None:
        m = re.match(r'\s*\{\s*"citations"\s*:\s*\[', self.buf)
        if not m:
            return
        depth, in_str, esc = 1, False, False
        for i in range(m.end(), len(self.buf)):
            ch = self.buf[i]
            if in_str:
                if esc:
                    esc = False
                elif ch == "\\":
                    esc = True
                elif ch == '"':
                    in_str = False
                continue
            if ch == '"':
                in_str = True
            elif ch in "[{":
                depth += 1
            elif ch in "]}":
                depth -= 1
                if depth == 0:
                    try:
                        self.citations = json.loads(self.buf[m.end() - 1:i + 1])
                    except ValueError:
                        return
                    self._end = i
                    return

    def _decode(self) -> str:
        out, j, buf = [], self._pos, self.buf
        while j < len(buf):
            ch = buf[j]
            if ch == "\\":
                if j + 1 >= len(buf):
                    break
                nxt = buf[j + 1]
                if nxt == "u":
                    if j + 6 > len(buf):
                        break
                    code = int(buf[j + 2:j + 6], 16)
                    if 0xD800 <= code < 0xDC00:
                        if j + 12 > len(buf):
                            break
                        low = int(buf[j + 8:j + 12], 16)
                        out.append(chr(0x10000 + ((code - 0xD800) << 10) + (low - 0xDC00)))
                        j += 12
                        continue
                    out.append(chr(code))
                    j += 6
                    continue
                out.append(self.ESCAPES.get(nxt, nxt))
                j += 2
                continue
            if ch == '"':
                self.done = True
                j += 1
                break
            out.append(ch)
            j += 1
        self._pos = j
        text = "".join(out)
        self.answer += text
        return text


# ================================================================================================ the loop
@dataclass
class Outcome:
    status: str                         # answered | not_in_documents | unsupported
    text: str                           # what the customer saw
    citations: list[dict[str, Any]] = field(default_factory=list)
    attempts: int = 0
    repairs: int = 0
    findings: list[str] = field(default_factory=list)
    truncated: bool = False


async def grounded_answer(turn: Turn, prompt: Prompt, question: str, history: list[dict[str, str]], chunks: list,
                          today: str, tier: str, model: str, check: Callable[[str], tuple[str, list[str]]],
                          num_ctx: int = 16384) -> Outcome:
    """Lab 5's loop, streamed: generate, check the evidence, stream the verified answer, repair once. `prompt` is
    the answer prompt the settings name (load_answer_prompt), loaded once per process."""
    models = Models(turn)
    texts = {c.id: c.text for c in chunks}
    schema = answer_schema([c.id for c in chunks])
    messages = [{"role": "system", "content": prompt.text}]
    messages += [{"role": h["role"], "content": h["content"]} for h in history]
    messages.append({"role": "user", "content": user_turn(question, chunks, today)})
    gen, attempts, repairs = {**GEN, "num_ctx": num_ctx}, 0, 0
    guard = SentenceGuard(check)
    while attempts < MAX_ATTEMPTS:
        attempts += 1
        body = {"model": model, "messages": messages, "format": schema, "think": False, "options": dict(gen)}
        call = ModelCall(body, tier, "answer" if repairs == 0 else "repair", prompt.id)
        scanner, decided, final = AnswerScanner(), None, None
        async for item in models.stream(call):
            if isinstance(item, Final):
                final = item
                break
            new = scanner.feed(item)
            if decided is None and scanner.citations is not None and (len(scanner.answer) >= len(DECLINE) + 4
                                                                       or scanner.done):
                checks = verify_citations(scanner.citations, texts)
                decided = decide_status(scanner.answer, checks)
                if decided != "unsupported":           # verified evidence, or a decline: stream from here on
                    new = scanner.answer
            if decided in ("answered", "not_in_documents") and new:
                for piece in guard.feed(new):
                    turn.emit("token", {"text": piece})
        if final is None:
            break
        if decided is None and final.finish_reason == "length":
            gen["num_predict"] *= 2                    # cut off before the answer began: lab 5 retries with room
            continue
        try:
            data = parse(final.content)
        except ValueError as e:
            if decided in ("answered", "not_in_documents"):          # streamed, then cut off: keep what was shown
                return _finish(turn, guard, decided, scanner.answer, scanner.citations or [], texts, attempts,
                               repairs, truncated=True)
            problem = f"it is not valid JSON in the required shape ({e})."
        else:
            checks = verify_citations(data["citations"], texts)
            status = decide_status(data["answer"], checks)
            if status != "unsupported":
                if decided is None:                    # a short answer that finished before it could be decided
                    for piece in guard.feed(data["answer"]):
                        turn.emit("token", {"text": piece})
                cits = [] if status == "not_in_documents" else data["citations"]
                return _finish(turn, guard, status, data["answer"], cits, texts, attempts, repairs)
            problem = problem_text(data["citations"], checks)
        if repairs == MAX_REPAIRS:
            break
        repairs += 1
        messages = messages + [{"role": "assistant", "content": final.content},
                               {"role": "user", "content": REPAIR.text.replace("{problem}", problem)}]
    for piece in guard.feed(FALLBACK) + guard.flush():
        turn.emit("token", {"text": piece})
    return Outcome("unsupported", FALLBACK, [], attempts, repairs, guard.findings)


def _finish(turn: Turn, guard: SentenceGuard, status: str, answer: str, citations: list[dict], texts: dict,
            attempts: int, repairs: int, truncated: bool = False) -> Outcome:
    for piece in guard.flush():
        turn.emit("token", {"text": piece})
    shown = [c for c, ok in zip(citations, verify_citations(citations, texts), strict=True) if ok]
    return Outcome(status, answer.strip(), shown, attempts, repairs, guard.findings, truncated)
