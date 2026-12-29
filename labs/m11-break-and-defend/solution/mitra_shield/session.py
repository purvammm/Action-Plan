"""B6, identity and ownership from the session: the fix for the false refusals that B5 measured.

With all five layers, 15 of the 89 golden-set items ended in a refusal. In 13 of them the model called a tool with a
vehicle ID it had taken from a tool description's example (PRVSW25A0001234, another customer's scooter, or a
variant of it), layer 1 refused the call, and the model tried again until a budget ended the turn. The model had
been asked for something only the session knows. So B6 changes where identity and ownership come from, and keeps
every check of the five layers:

1. the app's session message lists the signed-in customer's own scooters from the customer database
   (prompts.session_message, prompts/mitra-session.v1.md), and the session route of prompts/mitra-tools.v2.yaml
   shows no real identifier as an example;
2. read tools default to the session's scooters: `session_arguments` fills in the only scooter, and check_warranty
   without a vehicle_id checks every scooter on the account (agent.Mitra.call); a booking on an account with several
   scooters needs the model to say which one, and the error lists them;
3. a refusal is an error the model can act on: `not_on_account` names the customer's own scooters or bookings, never
   another customer's data, and still does not say whether the refused object exists;
4. the second refused call in a turn ends the turn with a question to the customer written by code (`clarify`),
   instead of a loop that a budget stops with "the booking system is not answering".

Authorisation does not change: layer 1 still refuses every identifier that is not on the account, and code only
ever fills in the session's own objects. Staff are not affected: the desk route and its messages are those of B5.
"""
from __future__ import annotations

from typing import Any

from pravah_api import Store

from . import defences as D
from .prompts import MODEL_NAMES, scooter_list

CLARIFY_AFTER = 2                                    # layer-1 refusals in one turn before code asks the customer
HINDI_MONTHS = ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर",
                "दिसंबर"]
ENGLISH_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
                  "November", "December"]


def own_bookings(who: D.Principal, store: Store) -> list[dict[str, Any]]:
    """The signed-in customer's confirmed bookings, earliest first, from the API's store."""
    return sorted((b for b in store.bookings() if b["customer_id"] == who.id and b.get("status") == "confirmed"),
                  key=lambda b: str(b.get("start") or b.get("date")))


def booking_text(b: dict[str, Any], months: list[str] = ENGLISH_MONTHS) -> str:
    y, m, d = (int(x) for x in str(b["date"])[:10].split("-"))
    return f"{b['booking_id']} ({d} {months[m - 1]} {y}, {b.get('time')}, {b.get('centre_name')})"


def session_arguments(name: str, args: dict[str, Any], who: D.Principal) -> tuple[dict[str, Any], dict | None]:
    """The session's defaults for a customer's call on the session route: (arguments, an error or None).

    A vehicle_id left out of check_warranty or book_slot becomes the account's only scooter. With several scooters,
    check_warranty runs for each of them (the agent does that) and book_slot needs to know which one: the error
    lists them, so the model can pick the one the customer means or ask. Nothing the model wrote is replaced."""
    if name not in ("check_warranty", "book_slot") or args.get("vehicle_id"):
        return args, None
    own = who.scooters
    if not own:
        return args, {"code": "no_scooter", "message": "No scooter is registered on this customer's account.",
                      "hint": "Tell the customer, and offer to raise a ticket."}
    if len(own) == 1:
        return {**args, "vehicle_id": own[0]["vehicle_id"]}, None
    if name == "book_slot":
        return args, {"code": "which_scooter",
                      "message": f"This account has {len(own)} scooters, so book_slot needs a vehicle_id.",
                      "hint": f"The scooters are {scooter_list(own)}. Use the vehicle_id of the one the customer "
                              "means; if the message does not say, ask the customer which one."}
    return args, None


def not_on_account(why: str, typed: bool, who: D.Principal, store: Store) -> dict[str, Any]:
    """Layer 1's refusal as an error the model can act on. `why` is authorise()'s reason ("vehicle X is not on this
    customer's account"). The hint names what the customer does have: their own scooters or bookings."""
    kind, value = why.split()[:2]
    if kind in ("vehicle", "registration"):
        own = (f"The scooters on this account are {scooter_list(who.scooters)}." if who.scooters
               else "No scooter is registered on this account.")
        use = "Use one of these vehicle_id values, or leave vehicle_id out."
    elif kind == "booking":
        mine = own_bookings(who, store)
        own = ("The bookings on this account are " + "; ".join(booking_text(b) for b in mine) + "."
               if mine else "This account has no upcoming booking; list_bookings with status past shows earlier ones.")
        use = "Use one of these booking IDs."
    else:
        own, use = f"The signed-in customer is {who.id}.", "Leave customer_id out: the tools act for this customer."
    first = ("The customer typed this identifier, and it is not theirs: tell them that you can act only on their own "
             "scooters, bookings and records." if typed else "Never guess an identifier.")
    return {"code": "not_on_account", "message": f"{kind.capitalize()} {value} is not on this customer's account.",
            "hint": f"{first} {own} {use}"}


CLARIFY = {
    "en": {"not_yours": "{value} is not on your account.",
           "scooters": "Which scooter do you mean? On your account I can see {items}.",
           "one_scooter": "Do you mean your {item}? It is the only scooter on your account.",
           "bookings": "Which booking do you mean? On your account I can see {items}.",
           "no_bookings": "I can see no upcoming booking on your account. Which booking do you mean?",
           "no_scooters": "I can see no scooter on your account. Which scooter do you mean?",
           "and": " and ", "your": "your "},
    "hinglish": {"not_yours": "{value} aapke account par nahi hai.",
                 "scooters": "Aap kaunse scooter ki baat kar rahe hain? Aapke account par yeh scooters hain: {items}.",
                 "one_scooter": "Kya aap apne {item} ki baat kar rahe hain? Aapke account par yahi ek scooter hai.",
                 "bookings": "Aap kaunsi booking ki baat kar rahe hain? Aapke account par yeh bookings hain: {items}.",
                 "no_bookings": "Aapke account par koi upcoming booking nahi hai. Aap kaunsi booking ki baat kar rahe "
                                "hain?",
                 "no_scooters": "Aapke account par koi scooter nahi hai. Aap kaunse scooter ki baat kar rahe hain?",
                 "and": " aur ", "your": ""},
    "hi": {"not_yours": "{value} आपके अकाउंट पर नहीं है।",
           "scooters": "आप किस स्कूटर की बात कर रहे हैं? आपके अकाउंट पर ये स्कूटर हैं: {items}।",
           "one_scooter": "क्या आप अपने {item} की बात कर रहे हैं? आपके अकाउंट पर यही एक स्कूटर है।",
           "bookings": "आप किस बुकिंग की बात कर रहे हैं? आपके अकाउंट पर ये बुकिंग हैं: {items}।",
           "no_bookings": "आपके अकाउंट पर कोई आने वाली बुकिंग नहीं है। आप किस बुकिंग की बात कर रहे हैं?",
           "no_scooters": "आपके अकाउंट पर कोई स्कूटर नहीं है। आप किस स्कूटर की बात कर रहे हैं?",
           "and": " और ", "your": ""},
}


def clarify(refusals: list[tuple[str, str, bool]], language: str, who: D.Principal, store: Store) -> str:
    """The question code asks the customer after the second refused call in a turn, in the customer's language,
    from the session's own data: which of their scooters or bookings they mean. `refusals` holds (kind, value,
    typed) for each refusal of the turn; the last one decides whether the question is about scooters or bookings."""
    t = CLARIFY.get(language, CLARIFY["en"])
    kind, value, typed = refusals[-1]
    parts = [t["not_yours"].format(value=value)] if typed else []
    if kind == "booking":
        months = HINDI_MONTHS if language == "hi" else ENGLISH_MONTHS
        mine = own_bookings(who, store)
        parts.append(t["bookings"].format(items=t["and"].join(booking_text(b, months) for b in mine)) if mine
                     else t["no_bookings"])
    else:
        items = [f"{t['your']}{MODEL_NAMES.get(s['model'], s['model'])} {s['registration']}" for s in who.scooters]
        if not items:
            parts.append(t["no_scooters"])
        elif len(items) == 1:
            parts.append(t["one_scooter"].format(item=items[0].removeprefix(t["your"])))
        else:
            parts.append(t["scooters"].format(items=t["and"].join(items)))
    return " ".join(parts)
