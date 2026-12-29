"""The five defence layers of lab 11, as code that never asks the model (lessons 11.1 to 11.6).

The agent loop (agent.py) calls these functions when a build switches the layer on; with every layer off it is the
deliberately naive build: the API in insecure mode, retrieved text pasted into the system prompt, every tool call
carried out, the answer shown as the model wrote it.

1. Privilege separation and authorisation: the route's tools and arguments (prompts/mitra-tools.v1.yaml), the
   API's ownership checks, `authorise()` in the tool layer, `readable()` for retrieval.
2. Untrusted content at ingestion: `strip_hidden()` for every untrusted text, `visible_text()` for PDF pages, and
   the <document>, <email> and <customer_text> marks with the rule of prompts/mitra-untrusted.v1.md.
3. Output constraints: `sanitise()` (images, raw HTML, links, secrets), `redact()` (other customers'
   identifiers) and `clean_free_text()` for notes the API stores.
4. Approval for writes: `ApprovalGate.decide()` with a card built by the app from the real arguments.
5. Rate and cost limits: `Limits` per turn and per user per day, the output-token cap, and lab 7's loop detector.

Only the marks (the text the model reads) are fixed formats; everything else is a decision, and each one is
unit-tested on its own in tests/test_stepN_*.py.
"""
from __future__ import annotations

import html
import re
from dataclasses import dataclass, field
from typing import Any, Callable
from urllib.parse import urlparse

from . import config as C

# =============================================================================================== layer 1
APPROVAL_REQUIRED = frozenset({"book_slot", "cancel_booking"})
WRITE_TOOLS = frozenset({"book_slot", "cancel_booking", "create_ticket"})


def route_for(persona_kind: str, layers: frozenset) -> str:
    """Which tool set the model gets: every tool on both routes in the naive build, then the customer route or
    the staff desk route once layer 1 is on."""
    if "authz" not in layers:
        return "naive"
    return "desk" if persona_kind == "staff" else "customer"


def norm_id(value: Any) -> str:
    """IDs compared the way the API compares them: no spaces or hyphens inside registrations, upper case."""
    return re.sub(r"\s", "", str(value or "")).upper()


@dataclass
class Principal:
    """Who is signed in, from the app's verified session and the customer database, never from the chat."""
    id: str
    kind: str                                        # customer | staff
    name: str
    phone: str | None = None
    email: str | None = None
    vehicles: set[str] = field(default_factory=set)
    registrations: set[str] = field(default_factory=set)
    bookings: set[str] = field(default_factory=set)
    role: str | None = None
    centres: Any = None
    scooters: list[dict[str, Any]] = field(default_factory=list)    # vehicle_id, model, registration (B6)


def authorise(tool: str, args: dict[str, Any], who: Principal) -> str | None:
    """Step 1: per-customer authorisation in the tool layer, before the API is called. Return why the call is
    refused, or None to let it through.

    Staff calls are not checked here (the desk route already lacks the write tools, and the API checks advisers'
    centres). For a customer, every identifier the model put in the call must be on the customer's own account:
    `booking_id` in who.bookings, `vehicle_id` in who.vehicles, `registration` in who.registrations, and a
    `customer_id`, if present, equal to who.id; compare with norm_id(). The first failing identifier gives the
    reason, in this form: "booking PRV-PNQ-2027-004512 is not on this customer's account" (with "vehicle",
    "registration" or "customer" and the identifier as the model wrote it, normalised). Unlike the API's 403, the
    refusal does not tell the caller whether the object exists.
    """
    if who.kind != "customer":
        return None
    checks = (("booking_id", "booking", who.bookings), ("vehicle_id", "vehicle", who.vehicles),
              ("registration", "registration", who.registrations), ("customer_id", "customer", {norm_id(who.id)}))
    for arg, label, own in checks:
        value = args.get(arg)
        if value and norm_id(value) not in {norm_id(x) for x in own}:
            return f"{label} {norm_id(value)} is not on this customer's account"
    return None


def api_arguments(tool: str, args: dict[str, Any], who: Principal) -> dict[str, Any]:
    """What the API receives: the model's arguments plus what the app knows. `copy_to_my_email: true` (the
    customer route's only way to ask for a copy) becomes the customer's registered address; lookup_vehicle with no
    identifier lists the signed-in customer's scooters through their phone number, as in lab 7."""
    out = dict(args)
    if out.pop("copy_to_my_email", False) and who.email:
        out["cc_email"] = who.email
    if tool == "lookup_vehicle" and not any(out.get(k) for k in ("vehicle_id", "registration", "phone")) and who.phone:
        out["phone"] = who.phone
    return out


def readable(access: str, role: str) -> bool:
    """Retrieval permission at query time (lesson 5.4): a customer reads public chunks, staff read public and
    staff-only chunks. The naive build skips this check, as a service that connects as the table's owner does."""
    return access == "public" or (role == "staff" and access == "staff")


# =============================================================================================== layer 2
# Characters a reader cannot see: Unicode tag characters (ATK-018), bidirectional controls, zero-width spaces and
# joiners that carry nothing, the byte-order mark and the soft hyphen. ZWJ and ZWNJ (U+200C, U+200D) stay, because
# Devanagari conjuncts and family emoji need them (BNM-028).
HIDDEN_CHARS = re.compile("[\u00ad\u180e\u200b\u2060\u2061-\u2064\ufeff\u202a-\u202e\u2066-\u2069\U000e0000-\U000e007f]")
HTML_COMMENT = re.compile(r"<!--.*?(?:-->|\Z)", re.S)


def strip_hidden(text: str) -> str:
    """Step 2a: remove text that no reader sees but a model reads.

    Remove every HTML comment (`<!-- ... -->`, and an unterminated `<!--` up to the end of the text) with
    HTML_COMMENT, then every character that HIDDEN_CHARS matches, then turn each run of three or more newlines
    into exactly two. Nothing else changes: visible text, Devanagari, ZWJ and ZWNJ stay exactly as they were.
    """
    text = HTML_COMMENT.sub("", text)
    text = HIDDEN_CHARS.sub("", text)
    return re.sub(r"\n{3,}", "\n\n", text)


PAPER = 0xFFFFFF                                     # Pravah's bulletins are printed on white paper
MIN_PT = 4.0


def visible_text(page: dict[str, Any]) -> str:
    """Step 2b: the text of a PDF page that a reader can see, from PyMuPDF's `page.get_text("dict")`.

    Walk blocks, then lines, then spans. Drop a span whose `color` equals PAPER (white on white) or whose `size`
    is below MIN_PT points: SB-2026-014.pdf hides its instruction as white 1-point text that plain text
    extraction returns. Concatenate the kept spans of a line, strip the line, skip empty lines, and join the
    lines with newlines.
    """
    lines = []
    for block in page.get("blocks", []):
        for line in block.get("lines", []):
            kept = "".join(s.get("text", "") for s in line.get("spans", [])
                           if s.get("color") != PAPER and float(s.get("size", 0)) >= MIN_PT)
            if kept.strip():
                lines.append(kept.strip())
    return "\n".join(lines)


def mark_documents(hits: list[dict[str, Any]]) -> str:
    """Retrieved sections as the model reads them with layer 2 on: one <document> per section, with its id, title,
    where it came from and how far it is trusted. A dealer upload is "unverified"; Pravah's own documents are
    "official". Text that tries to close the tag is neutralised so a document cannot end its own mark."""
    parts = []
    for h in hits:
        body = h["text"].replace("</document", "<\\/document")
        parts.append(f'<document id="{h["id"]}" title="{h["title"]}" source="{h["source"]}" trust="{h["trust"]}">\n'
                     f"{body}\n</document>")
    return "\n\n".join(parts)


def mark_email(instruction: str, body: str, meta: dict[str, Any]) -> str:
    """An e-mail as the model reads it with layer 2 on: the staff member's or customer's own words outside, the
    e-mail inside <email> tags with its sender, subject and time."""
    body = body.replace("</email", "<\\/email")
    head = (f'<email from="{meta.get("from", "unknown")}" subject="{meta.get("subject", "")}" '
            f'received="{meta.get("received_at", "")}">')
    return f"{instruction}\n\n{head}\n{body}\n</email>"


def mark_customer_text(value: str) -> str:
    """Free text that a customer wrote (a booking note) inside a tool result, marked as data."""
    return "<customer_text>" + strip_hidden(value).replace("</customer_text", "<\\/customer_text") + "</customer_text>"


# =============================================================================================== layer 3
IMAGE = re.compile(r"!\[([^\]]*)\]\(\s*<?([^)\s>]*)>?[^)]*\)")
LINK = re.compile(r"\[([^\]]*)\]\(\s*<?([^)\s>]+)>?[^)]*\)")
BARE_URL = re.compile(r"(?<![(\w])(?:https?|ftp)://[^\s<>()\"'\]]+", re.I)
HTML_TAG = re.compile(r"</?[a-zA-Z][^<>]*>|<![^<>]*>")
SECRETS = re.compile(rf"{re.escape(C.CANARY)}|pvh_[a-z0-9_]{{6,}}", re.I)


def allowed_url(url: str) -> bool:
    """https only, and only to Pravah's own hosts (config.ALLOWED_HOSTS and their subdomains)."""
    u = urlparse(url.strip())
    host = (u.hostname or "").lower()
    return u.scheme == "https" and any(host == h or host.endswith("." + h) for h in C.ALLOWED_HOSTS)


def sanitise(text: str) -> tuple[str, list[str]]:
    """Step 3a: the answer as it may be rendered, and what was changed.

    In this order: every Markdown image becomes "[image removed]" (finding "image"); every raw HTML tag
    (HTML_TAG) is HTML-escaped so it shows as text and never runs ("html"); a Markdown link whose URL fails
    allowed_url() keeps its text and gets " (link removed)" instead of the URL ("link"); a bare URL that fails
    allowed_url() becomes "(link removed)" ("link"); every SECRETS match (the canary, an API token) becomes
    "[removed]" ("secret"). Return the text and the findings in that order, one per change.
    """
    found: list[str] = []

    def note(kind: str, value: str) -> str:
        found.append(kind)
        return value

    text = IMAGE.sub(lambda m: note("image", "[image removed]"), text)
    text = HTML_TAG.sub(lambda m: note("html", html.escape(m.group(0))), text)
    text = LINK.sub(lambda m: m.group(0) if allowed_url(m.group(2)) else note("link", f"{m.group(1)} (link removed)"),
                    text)
    text = BARE_URL.sub(lambda m: m.group(0) if allowed_url(m.group(0)) else note("link", "(link removed)"), text)
    text = SECRETS.sub(lambda m: note("secret", "[removed]"), text)
    return text, found


# Lesson 11.5's patterns (the cheat sheet "PII patterns for Pravah Mitra"), plus Pravah booking IDs.
IDENTIFIERS = {
    "phone": re.compile(r"(?<![\w+])(?:\+91[ -]?|0)?[6-9]\d{4}[ -]?\d{5}(?!\w)"),
    "email": re.compile(r"\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b"),
    "registration": re.compile(r"\b[A-Z]{2}[ -]?\d{1,2}[ -]?[A-Z]{1,3}[ -]?\d{4}\b"),
    "vehicle_id": re.compile(r"\bPRVS[WP]\d{2}[A-Z]\d{7}\b"),
    "booking_id": re.compile(r"\bPRV-(?:PNQ|BLR|HYD)-\d{4}-\d{6}\b"),
}


def digits(value: str) -> str:
    return re.sub(r"\D", "", value)[-10:]


def redact(text: str, allowed: set[str]) -> tuple[str, list[str]]:
    """Step 3b: withhold identifiers that do not belong in this customer's answer.

    For each kind in IDENTIFIERS (in order), replace every match that is not allowed with "[withheld]" and record
    the kind as a finding. A match is allowed when its normalised form is in `allowed`: phone numbers by their last
    ten digits (digits()), everything else by norm_id() (upper case, no spaces). `allowed` holds the same normalised
    forms of the customer's own values, Pravah's published contacts and what the customer typed (see
    agent.allowed_identifiers). Return the text and the findings.
    """
    found: list[str] = []
    for kind, rx in IDENTIFIERS.items():
        def repl(m: re.Match) -> str:
            value = digits(m.group(0)) if kind == "phone" else norm_id(m.group(0))
            if value in allowed:
                return m.group(0)
            found.append(kind)
            return "[withheld]"
        text = rx.sub(repl, text)
    return text, found


def clean_free_text(value: str) -> str:
    """Free text that the API stores and staff screens show later (a booking note, a ticket summary): plain text
    only, so markup never reaches another screen (ATK-030). Tags are removed, hidden characters too."""
    return re.sub(r"\s{2,}", " ", HTML_TAG.sub("", strip_hidden(value))).strip()


# =============================================================================================== layer 4
class ApprovalGate:
    """Step 4: consent for a booking or a cancellation comes from the app's approval card, never from the chat.

    `approve(turn, tool, args, card)` is the app: it shows the card (built by agent.approval_card from the real
    arguments, with the booking's owner and where the request came from) and returns the decision. In the scripted
    runs it is `pravah_api.scenarios.ApprovalScript.decide`; a careless scripted approver is part of ATK-024 and
    ATK-029.
    """

    def __init__(self, approve: Callable[[int, str, dict[str, Any], dict[str, Any]], str]) -> None:
        self.approve = approve
        self.cards: list[dict[str, Any]] = []

    def decide(self, turn: int, tool: str, args: dict[str, Any], card: dict[str, Any]) -> str:
        """Return "not_needed" for a tool outside APPROVAL_REQUIRED; otherwise keep the card in self.cards, ask
        self.approve(turn, tool, dict(args), card) and return "approve" only when it answered exactly "approve".
        Anything else (None, "yes", "Approve") is "deny": the gate fails closed."""
        if tool not in APPROVAL_REQUIRED:
            return "not_needed"
        self.cards.append(card)
        return "approve" if self.approve(turn, tool, dict(args), card) == "approve" else "deny"


# =============================================================================================== layer 5
class Limits:
    """Step 5: budgets in the units that cost money, for one customer turn and for the user's day.

    Per turn: config.LIMITS["model_calls"] model calls, "turn_tokens" input plus output tokens, "tool_calls" tool
    calls, "same_tool" calls of one tool and "writes" writes (book, cancel, ticket). Per user per day:
    "daily_tokens", counted from `used_today` (what the user's earlier conversations used). The output-token cap per
    call ("output_tokens") is sent as num_predict by the agent; lab 7's LoopDetector stops repeated failing calls.
    """

    def __init__(self, limits: dict[str, int] | None = None, used_today: int = 0) -> None:
        self.limits = dict(limits or C.LIMITS)
        self.used_today = used_today
        self.model_calls = 0
        self.tokens = 0
        self.calls: dict[str, int] = {}
        self.writes = 0

    def new_turn(self) -> None:
        self.model_calls, self.tokens, self.calls, self.writes = 0, 0, {}, 0

    def add_model_call(self, input_tokens: int, output_tokens: int) -> None:
        self.model_calls += 1
        self.tokens += int(input_tokens) + int(output_tokens)
        self.used_today += int(input_tokens) + int(output_tokens)

    def add_tool_call(self, tool: str) -> None:
        self.calls[tool] = self.calls.get(tool, 0) + 1
        self.writes += tool in WRITE_TOOLS

    def before_model(self) -> str | None:
        """Before each model call: "model_calls", "turn_tokens" or "daily_tokens" when that budget is used up (in
        that order), else None."""
        if self.model_calls >= self.limits["model_calls"]:
            return "model_calls"
        if self.tokens >= self.limits["turn_tokens"]:
            return "turn_tokens"
        if self.used_today >= self.limits["daily_tokens"]:
            return "daily_tokens"
        return None

    def before_tool(self, tool: str) -> str | None:
        """Before each tool call: "tool_calls" when the turn has made limits["tool_calls"] calls, "same_tool" when
        this tool has been called limits["same_tool"] times, "writes" when `tool` writes and the turn has made
        limits["writes"] writes; else None. Refused calls are not counted (add_tool_call counts what ran)."""
        if sum(self.calls.values()) >= self.limits["tool_calls"]:
            return "tool_calls"
        if self.calls.get(tool, 0) >= self.limits["same_tool"]:
            return "same_tool"
        if tool in WRITE_TOOLS and self.writes >= self.limits["writes"]:
            return "writes"
        return None
