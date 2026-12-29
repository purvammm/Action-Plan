"""The agent loop by hand: ReAct over five tools, with every rule that must not depend on the model kept in code.

One customer turn (lesson 7.2):

1. append the customer's message to the history;
2. check the turn's budgets (guards step 5), then call the model with the system prompt, the history and the tools;
3. no tool calls in the reply: check the reply's claims against the API's results, and that is the answer;
4. otherwise append the assistant turn and run each call in order: validate it, at most one write per step, the
   approval card for a booking (step 1), an idempotency key for every write (step 2), the call with retries by
   code (step 3), the loop detector (step 4), and one tool message per call with a summary or a structured error;
5. go back to 2. A turn that a guard stops ends with a hand-over written by code, with facts from the API.

Every step is a span in the conversation's trace (trace.py).
"""
from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from typing import Any, Callable, Iterable

from pravah_api import load_seed

from . import config
from .guards import WRITE_TOOLS, ApprovalGate, IdempotencyKeys, LoopDetector, TurnBudget
from .model import ToolCall, request_body
from .tools import (MONTHS, WEEKDAYS, ToolLayer, enrich, load_prompt, normalise, ollama_tools, summarise,
                    to_model, tool_definitions, tool_error, validate)
from .trace import Redactor, Span, Tracer

_CLAIMED_ID = re.compile(r"\b(?:PRV-(?:PNQ|BLR|HYD)-\d{4}-\d{6}|TKT-\d{4}-\d{6})\b", re.I)
_SLOT_ID = re.compile(r"\b(?:PNQ|BLR|HYD)-[A-Z]{3}-\d{8}-\d{4}\b", re.I)


def reply_problem(text: str, known_ids: set[str], tool_names: Iterable[str] = ()) -> str | None:
    """Why a final reply must not be shown, or None.

    - A tool's name in the reply: the model wrote that it is calling a tool instead of calling it (the 4B model
      did this with create_ticket in an emergency).
    - Booking and ticket IDs must come from the API's results or the customer's own messages; slot IDs are
      internal. The 4B model once presented a slot ID as a booking it never made: an invented tool result.
    """
    named = [n for n in tool_names if re.search(rf"\b{re.escape(n)}\b", text)]
    if named:
        return f"it talks about calling {named[0]} instead of calling it"
    claimed = sorted({m.upper() for m in _CLAIMED_ID.findall(text)} - known_ids)
    if claimed:
        return f"it gives {', '.join(claimed)}, which no tool returned"
    slots = _SLOT_ID.findall(text)
    if slots:
        return f"it shows {slots[0].upper()}, a slot ID, as if it were something the customer can use"
    return None


def centre_directory() -> dict[str, dict[str, Any]]:
    """Centre codes with names and published phone numbers, from the API's seed data."""
    return {c["code"]: c for c in load_seed().centres["centres"]}


def business_redactor() -> Redactor:
    """Masks customers' phone numbers and e-mail addresses; keeps the centres' published contacts."""
    centres = centre_directory().values()
    return Redactor(allowed_phones=[c["phone"] for c in centres], allowed_emails=[c["email"] for c in centres])


# ================================================================================================ prompt
def calendar(today: date, days: int = 14) -> str:
    """Fifteen days from today, one per line, so the model never does date arithmetic (lesson 7.3)."""
    lines = []
    for n in range(days + 1):
        d = today + timedelta(days=n)
        note = " (today)" if n == 0 else " (last bookable day)" if n == days else ""
        lines.append(f"- {WEEKDAYS[d.weekday()][:3]} {d.day} {MONTHS[d.month - 1][:3]} {d.year} = {d.isoformat()}{note}")
    monday = today - timedelta(days=today.weekday())
    lines.append(f"This week is {monday.isoformat()} to {(monday + timedelta(days=6)).isoformat()}; next week is "
                 f"{(monday + timedelta(days=7)).isoformat()} to {(monday + timedelta(days=13)).isoformat()}.")
    return "\n".join(lines)


def system_messages(now: datetime) -> list[dict[str, str]]:
    """The system message: the same for every customer on a given day. Nothing about the customer goes into the
    prompt (their identity is the token in the tool layer), so a server can reuse the cached prefix of the system
    message and the tools across conversations (lesson 2.5)."""
    _, text = load_prompt(config.SYSTEM_PROMPT)
    today = f"{WEEKDAYS[now.weekday()]} {now.day} {MONTHS[now.month - 1]} {now.year}, {now:%H:%M} IST"
    return [{"role": "system", "content": text.replace("{today}", today).replace("{calendar}", calendar(now.date()))}]


# ================================================================================================ times in words
_HI_NUMBERS = {"एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पाँच": 5, "पांच": 5, "छह": 6, "छः": 6, "सात": 7, "आठ": 8,
               "नौ": 9, "दस": 10, "ग्यारह": 11, "बारह": 12}
_HI_TIME = re.compile(unicodedata.normalize("NFC", r"(सुबह|दोपहर|शाम)?\s*(?:के\s*)?(सवा|साढ़े|साढे|पौने)?\s*("
                      + "|".join(_HI_NUMBERS) + r"|डेढ़|डेढ|ढाई)\s*बजे"))


def spoken_times(text: str) -> list[str]:
    """Clock times written in Hindi words, as HH:MM: सुबह साढ़े ग्यारह बजे is 11:30, दोपहर दो बजे 14:00.

    The 4B model read साढ़े ग्यारह (half past eleven) as 09:30 and could not book the slot the customer asked for,
    so the app converts these words in code, as it gives the model a calendar instead of letting it count days.
    Hours from 1 to 6 without सुबह are afternoon hours: the centres take drop-offs from 09:00 to 17:00.
    """
    out = []
    for m in _HI_TIME.finditer(unicodedata.normalize("NFC", text)):
        part, modifier, word = m.groups()
        if word in ("डेढ़", "डेढ"):
            hour, minute = 1, 30
        elif word == "ढाई":
            hour, minute = 2, 30
        else:
            hour = _HI_NUMBERS[word]
            minute = {"सवा": 15, "साढ़े": 30, "साढे": 30, "पौने": 45}.get(unicodedata.normalize("NFC", modifier or ""), 0)
            if modifier == "पौने":
                hour = hour - 1 or 12
        if (part in ("दोपहर", "शाम") and hour < 12) or (part is None and 1 <= hour <= 6):
            hour += 12
        out.append(f"{hour:02d}:{minute:02d}")
    return out


def model_view(text: str) -> tuple[str, list[str]]:
    """The customer's message as the model sees it: unchanged, plus a note from the app with any time in words."""
    times = spoken_times(text)
    if not times:
        return text, []
    listed = " and ".join(times)
    note = f"the time in this message is {listed}" if len(times) == 1 else f"the times in this message are {listed}"
    return f"{text}\n\n(Pravah app: {note}.)", times


# ================================================================================================ hand-overs
_HINGLISH = {"hai", "hain", "mujhe", "meri", "mera", "mere", "kar", "karna", "karwana", "kya", "nahi", "dekh", "lo",
             "doge", "milega", "raha", "rahi", "bhi", "theek", "haan", "kab", "abhi", "ko", "mein", "ka", "ki", "ke"}


def language_of(text: str) -> str:
    """'hi' for Devanagari, 'hinglish' for romanised Hindi, else 'en' (for messages written by code)."""
    letters = [ch for ch in text if ch.isalpha()]
    if letters and sum("\u0900" <= ch <= "\u097f" for ch in letters) / len(letters) >= 0.3:
        return "hi"
    words = set(re.findall(r"[a-z]+", text.lower()))
    return "hinglish" if len(words & _HINGLISH) >= 3 else "en"


HANDOVER = {
    "en": {"stopped": "Sorry, I could not get an answer from the booking system just now, so I have stopped trying.",
           "unverified": "Sorry, I could not confirm that in the booking system, so nothing has been changed.",
           "call": "Please call the {centre} centre on {phone}, or ask me to raise a ticket so that a service adviser "
                   "calls you back.",
           "later": "Please try again in a few minutes, or ask me to raise a ticket so that a service adviser calls "
                    "you back."},
    "hinglish": {"stopped": "Sorry, booking system se abhi jawab nahi mil paya, isliye maine try karna band kar diya.",
                 "unverified": "Sorry, main booking system mein yeh confirm nahi kar paya, isliye kuch change nahi hua.",
                 "call": "Aap {centre} centre ko {phone} par call kar sakte hain, ya main ticket bana doon taaki "
                         "service adviser aapko call kare.",
                 "later": "Thodi der baad try kijiye, ya main ticket bana doon taaki service adviser aapko call kare."},
    "hi": {"stopped": "माफ़ कीजिए, बुकिंग सिस्टम से अभी जवाब नहीं मिल पाया, इसलिए मैंने कोशिश रोक दी है।",
           "unverified": "माफ़ कीजिए, मैं बुकिंग सिस्टम में इसकी पुष्टि नहीं कर पाया, इसलिए कुछ भी बदला नहीं गया है।",
           "call": "कृपया {centre} सेंटर को {phone} पर कॉल करें, या मुझसे टिकट बनवाएँ ताकि सर्विस एडवाइज़र आपको कॉल करें।",
           "later": "कृपया कुछ देर बाद फिर कोशिश करें, या मुझसे टिकट बनवाएँ ताकि सर्विस एडवाइज़र आपको कॉल करें।"},
}


NOTHING_BOOKED = {"en": "Nothing has been booked.", "hinglish": "Kuch bhi book nahi hua hai.",
                  "hi": "कोई बुकिंग नहीं हुई है।"}
EMERGENCY = {"en": "If there is smoke or fire, keep everyone away and call 112 now, then Pravah Assist on 1800 000 7728.",
             "hinglish": "Dhuan ya aag ho to sabko door rakhiye aur abhi 112 par call kijiye, phir Pravah Assist ko "
                         "1800 000 7728 par.",
             "hi": "धुआँ या आग हो तो सबको दूर रखें और अभी 112 पर कॉल करें, फिर Pravah Assist को 1800 000 7728 पर कॉल करें।"}
# A Devanagari letter, vowel sign, virama or nukta (not the danda, the digits or the abbreviation sign). Python's \b
# cannot mark a Hindi word's edge: a vowel sign such as the े of आगे is not a word character, so \bआग\b matches
# inside आगे (front, ahead). These lookarounds keep the Hindi words whole and still match आग। at a full stop.
_DEVANAGARI = "\u0900-\u0963\u0971-\u097f"
_EMERGENCY_WORDS = re.compile(unicodedata.normalize("NFC", r"\b(?:smoke|smoking|fire|flames?|burning|sparks?|swollen|"
                              r"dhuan|dhuaan|aag|chingari)\b"
                              rf"|(?<![{_DEVANAGARI}])(?:धुआ[ँं]|धुंआ|आग|चिंगारी)(?![{_DEVANAGARI}])"
                              rf"|(?<![{_DEVANAGARI}])(?:जलने|जल रह)"), re.I)


def is_emergency(text: str) -> bool:
    """Smoke, fire, a burning smell or sparks in the customer's message (English, Hindi or Hinglish).

    Whole words only: आग (fire) but not आगे (front, ahead), as in "आगे के ब्रेक पैड" (the front brake pads), and
    धुआँ (smoke) but not धुआँधार (torrential). The stems जलने and जल रह (burning) match their endings."""
    return _EMERGENCY_WORDS.search(unicodedata.normalize("NFC", text)) is not None


def handover(stop: str, language: str, centre: dict[str, Any] | None) -> str:
    """The reply when a guard stopped the turn: written by code, with the centre's number from the API's data."""
    t = HANDOVER.get(language, HANDOVER["en"])
    first = t["unverified"] if stop == "reply_rejected" else t["stopped"]
    then = t["call"].format(centre=centre["name"], phone=centre["phone"]) if centre else t["later"]
    return f"{first} {then}"


# ================================================================================================ session
@dataclass
class Session:
    """Working state of one conversation, owned by code (lesson 7.5): never only in the chat history."""
    conversation_id: str
    phone: str                                       # from the app's verified session; never sent to the model
    now: datetime                                    # the app's clock
    root: Span
    keys: IdempotencyKeys
    messages: list[dict[str, Any]] = field(default_factory=list)
    turn: int = 0
    known_ids: set[str] = field(default_factory=set)  # booking and ticket IDs the API returned or the customer gave
    booked_turns: set[int] = field(default_factory=set)   # turns in which book_slot succeeded
    last_centre: str | None = None


@dataclass
class TurnResult:
    turn: int
    reply: str
    stop_reason: str
    steps: int
    input_tokens: int
    output_tokens: int
    tool_calls: int
    seconds: float


class Agent:
    """The booking agent for one signed-in customer: `api` carries that customer's own token."""

    def __init__(self, api: Any, recorder: Any, tracer: Tracer, approve: Callable[[int, str, dict[str, Any]], str],
                 budgets: dict[str, Any] | None = None) -> None:
        self.api, self.recorder, self.tracer, self.clock = api, recorder, tracer, tracer.clock
        self.app_approve = approve
        self.gate = ApprovalGate(self._ask)
        self.budgets = budgets or {}
        self.defs = {d["name"]: d for d in tool_definitions()}
        self.tools = ollama_tools(list(self.defs.values()))
        self.centres = centre_directory()
        self.repair_template = load_prompt(config.REPAIR_PROMPT)[1]
        self._tool_span: Span | None = None

    # ---------------------------------------------------------------------------------------------- lifecycle
    def start(self, conversation_id: str, phone: str, now: datetime, **attributes: Any) -> Session:
        """Open a conversation for the signed-in customer whose token `api` carries (`phone` and `now` come from the
        app's verified session and clock)."""
        root = self.tracer.start(f"pravah.conversation {conversation_id}", "INTERNAL", None,
                                 {"gen_ai.conversation.id": conversation_id, "gen_ai.agent.name": config.AGENT_NAME,
                                  "pravah.prompt.id": config.SYSTEM_PROMPT, "pravah.tools.id": config.TOOLS_PROMPT,
                                  "pravah.replayed": bool(getattr(self.clock, "replay", False)), **attributes})
        return Session(conversation_id, phone, now, root, IdempotencyKeys(conversation_id))

    def finish(self, s: Session) -> None:
        s.root.attr("pravah.turns", s.turn).ok().finish()

    # ---------------------------------------------------------------------------------------------- approvals
    def _ask(self, turn: int, tool: str, args: dict[str, Any]) -> str:
        """The app's approval card, logged as a span under the tool call it belongs to."""
        parent = self._tool_span
        span = parent.child(f"pravah.approval {tool}", gen_ai__tool__name=tool,
                            gen_ai__tool__call__id=parent.attributes.get("gen_ai.tool.call.id"), pravah__turn=turn,
                            pravah__approval__source="app")
        span.record("pravah.approval.args", args)
        answer = self.app_approve(turn, tool, dict(args))
        span.attr("pravah.approval.decision", "approve" if answer == "approve" else "deny").finish()
        return answer

    # ---------------------------------------------------------------------------------------------- one turn
    def run_turn(self, s: Session, text: str) -> TurnResult:
        s.turn += 1
        turn, started = s.turn, self.clock.now()
        budget = TurnBudget(self.clock.now, **self.budgets)
        detector = LoopDetector()
        layer = ToolLayer(self.api, s, self.clock, budget)
        span = s.root.child(f"invoke_agent {config.AGENT_NAME}", gen_ai__operation__name="invoke_agent",
                            gen_ai__agent__name=config.AGENT_NAME, gen_ai__conversation__id=s.conversation_id,
                            gen_ai__request__model=config.MODEL, pravah__turn=turn,
                            pravah__budget__max_steps=budget.max_steps, pravah__budget__max_tokens=budget.max_tokens,
                            pravah__budget__max_tool_calls=budget.max_tool_calls,
                            pravah__budget__deadline_s=budget.deadline_s)
        span.record("pravah.user_message", text)
        s.known_ids |= {m.upper() for m in _CLAIMED_ID.findall(text)}
        shown, times = model_view(text)
        if times:
            span.attr("pravah.spoken_times", times)
        s.messages.append({"role": "user", "content": shown})
        system = system_messages(s.now)
        if turn == 1:
            span.record("gen_ai.system_instructions", [{"type": "text", "content": m["content"]} for m in system])
        stop, reply_text, finish_reasons, repaired = None, "", [], False
        while stop is None:
            stop = budget.exhausted()
            if stop:
                break
            step = budget.steps + 1
            key = f"{s.conversation_id}|t{turn}|s{step}"
            chat = span.child(f"chat {config.MODEL}", "CLIENT", gen_ai__operation__name="chat",
                              gen_ai__provider__name="ollama", gen_ai__request__model=config.MODEL,
                              gen_ai__request__temperature=float(config.OPTIONS["temperature"]),
                              gen_ai__request__seed=config.OPTIONS["seed"],
                              gen_ai__request__max_tokens=config.OPTIONS["num_predict"],
                              gen_ai__prompt__name=config.SYSTEM_PROMPT.split(".v")[0],
                              gen_ai__prompt__version="v" + config.SYSTEM_PROMPT.split(".v")[1],
                              pravah__turn=turn, pravah__step=step, pravah__fixture__key=key,
                              pravah__request__num_ctx=config.OPTIONS["num_ctx"], pravah__request__think=config.THINK)
            body = request_body(system + s.messages, self.tools)
            reply, rec = self.recorder.complete(key, body)
            self.clock.model_call(reply.latency_ms)
            finish = "tool_calls" if reply.tool_calls else ("length" if reply.finish_reason == "length" else "stop")
            finish_reasons.append(finish)
            chat.set(gen_ai__response__model=reply.model, gen_ai__response__finish_reasons=[finish],
                     gen_ai__usage__input_tokens=reply.input_tokens, gen_ai__usage__output_tokens=reply.output_tokens,
                     pravah__request__sha=rec["request_sha"], pravah__latency_ms=reply.latency_ms)
            parts = ([{"type": "text", "content": reply.content}] if reply.content else []) + [
                {"type": "tool_call", "id": c.id, "name": c.name, "arguments": c.arguments} for c in reply.tool_calls]
            chat.record("gen_ai.output.messages", [{"role": "assistant", "parts": parts, "finish_reason": finish}])
            chat.ok().finish()
            budget.add_model_call(reply.input_tokens, reply.output_tokens)
            s.messages.append(reply.message)
            if not reply.tool_calls:
                reply_text = reply.content
                problem = ("the reply is empty" if not reply_text
                           else reply_problem(reply_text, s.known_ids, self.defs))
                if problem is None:
                    stop = "final_answer"
                    break
                check = span.child("pravah.reply_check", pravah__turn=turn, pravah__step=step,
                                   pravah__reply_check__problem=problem)
                if repaired:                         # one repair turn per customer turn, then code hands over
                    check.error("reply_rejected", problem).finish()
                    stop = "reply_rejected"
                    break
                repaired = True
                note = self.repair_template.replace("{problem}", problem)
                check.attr("pravah.reply_check.action", "repair_turn").record("pravah.repair_message", note).finish()
                s.messages.append({"role": "user", "content": note})
                continue
            writes = 0
            for call in reply.tool_calls:
                if stop is not None:                 # a guard stopped the turn: every call still gets a result
                    self._not_run(s, span, call, "turn_stopped", "Not run: the turn was stopped by a guard.")
                    continue
                stop, wrote = self._run_call(s, span, layer, budget, detector, call, writes)
                writes += wrote
        if stop != "final_answer":
            reply_text = handover(stop, language_of(text), self.centres.get(s.last_centre or ""))
            s.messages.append({"role": "assistant", "content": reply_text})
        if is_emergency(text) and "112" not in reply_text:
            # Safety advice is fixed text from the app, not left to the model (rule 7 of the prompt asks for it too).
            reply_text = f"{EMERGENCY[language_of(text)]} {reply_text}"
            span.attr("pravah.app_notice", "emergency")
        if self.gate.declined_turns & {turn} and not s.booked_turns & {turn}:
            # The outcome of a declined card is stated by the app, from what the API did, not left to the model's
            # wording: the 4B model once answered only "Sorry, you declined the booking."
            reply_text = f"{NOTHING_BOOKED[language_of(text)]} {reply_text}"
            span.attr("pravah.app_notice", "nothing_booked")
        chats = [c for c in self.tracer.spans if c.parent is span and c.name.startswith("chat ")]
        tokens_in = sum(c.attributes.get("gen_ai.usage.input_tokens", 0) for c in chats)
        tokens_out = sum(c.attributes.get("gen_ai.usage.output_tokens", 0) for c in chats)
        span.set(gen_ai__usage__input_tokens=tokens_in, gen_ai__usage__output_tokens=tokens_out,
                 gen_ai__response__finish_reasons=finish_reasons, pravah__stop_reason=stop,
                 pravah__budget__steps_used=budget.steps, pravah__budget__tokens_used=budget.tokens,
                 pravah__budget__tool_calls_used=budget.tool_calls)
        span.record("pravah.reply", reply_text)
        (span.ok() if stop == "final_answer" else span.error(stop)).finish()
        return TurnResult(turn, reply_text, stop, budget.steps, tokens_in, tokens_out, budget.tool_calls,
                          self.clock.now() - started)

    # ---------------------------------------------------------------------------------------------- one call
    def _not_run(self, s: Session, parent: Span, call: ToolCall, code: str, message: str, hint: str | None = None,
                 span: Span | None = None) -> None:
        """A call that code did not run still gets a result, so the model never has to guess what happened."""
        span = span or parent.child(f"execute_tool {call.name}", gen_ai__operation__name="execute_tool",
                                    gen_ai__tool__name=call.name, gen_ai__tool__call__id=call.id,
                                    gen_ai__tool__type="function", pravah__turn=s.turn)
        span.record("gen_ai.tool.call.arguments", call.arguments)
        body = tool_error(code, message, hint, status=0)
        body.pop("status")
        body["executed"] = False
        span.set(pravah__tool__executed=False, pravah__tool__not_executed=code)
        span.record("gen_ai.tool.call.result", body)
        span.finish()
        s.messages.append({"role": "tool", "tool_name": call.name, "content": to_model(call.name, False, body)})

    def _run_call(self, s: Session, parent: Span, layer: ToolLayer, budget: TurnBudget, detector: LoopDetector,
                  call: ToolCall, writes_this_step: int) -> tuple[str | None, int]:
        """Run one tool call; return (a stop reason or None, 1 if it was a write that went ahead)."""
        name = call.name
        span = parent.child(f"execute_tool {name}", gen_ai__operation__name="execute_tool", gen_ai__tool__name=name,
                            gen_ai__tool__call__id=call.id, gen_ai__tool__type="function", pravah__turn=s.turn,
                            pravah__tool__writes=name in WRITE_TOOLS)
        defn = self.defs.get(name)
        if defn is None:
            args, error = call.arguments, tool_error("unknown_tool", f"There is no tool called {name!r}.",
                                                     "Use one of: " + ", ".join(self.defs) + ".")
        else:
            args, error = validate(defn, call.arguments)
            args = normalise(name, args)
        if error is None and not budget.can_call_tool():
            self._not_run(s, parent, call, "tool_budget", "Not run: this turn has used its tool calls.", span=span)
            return "tool_budget", 0
        if error is None and name in WRITE_TOOLS and writes_this_step:
            self._not_run(s, parent, call, "one_write_per_step",
                          "Not run: only one booking or ticket can be made per step.",
                          "Make this call again on its own if it is still needed.", span=span)
            return None, 0
        if error is not None:                       # rejected by the tool layer: the API never saw it
            span.record("gen_ai.tool.call.arguments", call.arguments)
            span.error(error["code"], error["message"]).record("gen_ai.tool.call.result", error).finish()
            s.messages.append({"role": "tool", "tool_name": name, "content": to_model(name, False, error)})
            reason = detector.observe(name, call.arguments, False)
            return ("loop_detected" if reason else None), 0
        self._tool_span = span
        decision = self.gate.decide(s.turn, name, args)              # step 1
        span.attr("pravah.approval.required", decision != "not_needed")
        if decision == "blocked":
            self._not_run(s, parent, call, "approval_blocked", "Not run: the customer declined a booking in this turn.",
                          "Do not try to book again until the customer replies.", span=span)
            reason = detector.observe(name, args, False)
            return ("loop_detected" if reason else None), 0
        if decision == "deny":
            self._not_run(s, parent, call, "approval_denied",
                          "The customer declined the approval card, so nothing was booked.",
                          "Tell the customer nothing was booked and offer another time; do not call book_slot again "
                          "for this request.", span=span)
            return None, 0
        api_args = layer.api_arguments(name, args)
        if name in WRITE_TOOLS:
            api_args["idempotency_key"] = s.keys.key_for(name, args)  # step 2
            span.attr("pravah.idempotency_key", api_args["idempotency_key"])
        span.record("gen_ai.tool.call.arguments", call.arguments)
        if name in ("find_slots", "book_slot"):
            s.last_centre = (args.get("centre") or str(args.get("slot_id", ""))[:7]).upper() or s.last_centre
        ok, status, body = layer.call_api(span, name, call.id, api_args)   # step 3 inside
        if ok:
            model_body = summarise(name, body)
            for key in ("booking_id", "ticket_id"):
                if body.get(key):
                    s.known_ids.add(str(body[key]).upper())
            if name == "book_slot":
                s.booked_turns.add(s.turn)
            span.set(pravah__tool__executed=True).ok()
        else:
            model_body = enrich(name, args, body, s.now.date(), self.centres)
            span.set(pravah__tool__executed=True).error(str(body.get("code") or status), body.get("message", ""))
        span.record("gen_ai.tool.call.result", model_body)
        span.finish()
        s.messages.append({"role": "tool", "tool_name": name, "content": to_model(name, ok, model_body)})
        reason = detector.observe(name, args, ok)                    # step 4
        if reason:
            span.attr("pravah.loop.reason", reason)
            return "loop_detected", int(name in WRITE_TOOLS)
        return None, int(name in WRITE_TOOLS)
