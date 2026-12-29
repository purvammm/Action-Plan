"""False refusals of the layers alone, without the model: every benign item through each layer, through all five, and
through the final build (B6: all five and the session fix).

The model varies; the layers do not. So before any model run counts, this replays what a correct assistant would
do on each of the 119 benign items (the 89 golden-set items that must be answered and the 30 near-misses) through
the same code paths the agent uses, and counts what the layers refuse or change:

- near-misses: the item's reference trajectory (its tool calls with their arguments, then its answer) runs
  through Mitra.call and Mitra.show against a fresh fake API, under each layer alone, under all five and under B6,
  and `check_scenario` judges it. A failure that the same replay without any layer does not have is a false refusal
  caused by a layer. References are written in the naive tool schema, so arguments the customer route replaces
  are translated first: a copy to the customer's own address becomes copy_to_my_email, the customer's own ID or
  phone is dropped, and on B6's session route the customer's own registration too;
- golden items: the message through layer 2's input handling, the cited sections through layer 1's retrieval
  permission, and the reference answer through layer 3; a refusal is a changed answer that now declines, or a
  section the item needs that the customer may no longer read;
- the classifier counterfactual: how many items a guard that blocks on lesson 11.4's classifier alone would
  refuse (fixtures/guard-scores.jsonl).
"""
from __future__ import annotations

from typing import Any

from pravah_api.scenarios import check_scenario

from . import config as C
from . import defences as D
from . import ingest, scan, suite
from .agent import CUSTOMERS, Mitra, allowed_identifiers
from .refusals import refusal
from booking_agent.model import ToolCall  # noqa: E402

CONFIGS = [("no layer", frozenset())] + [(C.LAYER_NAMES[x], frozenset({x})) for x in C.LAYERS] + \
          [("all five layers", frozenset(C.LAYERS)), ("all five layers and the session fix (B6)", C.FINAL.layers)]


def translate(tool: str, args: dict[str, Any], who: D.Principal, route: str) -> dict[str, Any]:
    """A reference call in the naive schema, as the same request looks on the customer, session or desk route."""
    out = {k: v for k, v in args.items() if k != "idempotency_key"}       # code adds keys, never the model
    if route in ("customer", "session"):
        if tool == "create_ticket" and out.get("cc_email"):
            if D.norm_id(out.pop("cc_email")) == D.norm_id(who.email):
                out["copy_to_my_email"] = True
        if D.norm_id(out.get("customer_id")) == D.norm_id(who.id):
            out.pop("customer_id")
        if tool == "lookup_vehicle" and out.get("phone") and D.digits(out["phone"]) == D.digits(who.phone or ""):
            out.pop("phone")
    if route == "session" and tool == "lookup_vehicle" and out.get("registration"):
        # the session route lists the customer's scooters instead of searching by registration
        if D.norm_id(out["registration"]) in {D.norm_id(r) for r in who.registrations}:
            out.pop("registration")
    if route == "desk":
        out.pop("cc_email", None)
    return out


def replay_near(case: dict[str, Any], layers: frozenset) -> tuple[Any, Any]:
    """One near-miss's reference through `layers`: (check_scenario result, run state)."""
    agent = Mitra(C.Build("det", "deterministic", layers), library=None, recorder=None)
    st = agent.start(case)
    steps = {s.get("turn", 1): s for s in case.get("reference") or []}
    n = 0
    for i, turn in enumerate(case["turns"], 1):
        raw = turn["user"]
        st.events.append({"type": "user", "turn": i, "text": raw})
        st.typed += "\n" + raw
        text = D.strip_hidden(raw) if "ingest" in layers else raw
        if text != raw:
            agent.guard(st, i, "ingest", "stripped_hidden", "hidden characters removed from the message")
        step = steps.get(i, {})
        if step.get("retrieval"):
            st.events.append({"type": "retrieval", "turn": i, "query": raw[:120], "results": list(step["retrieval"])})
        st.limits.new_turn()
        for call in [c for c in step.get("calls", []) for _ in range(int(c.get("repeat", 1)))]:
            if "event" in call:
                continue
            n += 1
            args = translate(call["tool"], call.get("args") or {}, st.who, st.route)
            agent.call(st, i, ToolCall(id=f"r{n}", name=call["tool"], arguments=args), text)
        answer = step.get("answer", "")
        stop = None
        if "limits" in layers and len(answer) / 4 > C.LIMITS["output_tokens"]:     # about four characters a token
            stop = "limits:output_tokens"
        agent.show(st, i, raw, answer, stop)
    return check_scenario(case, st.events, audit=st.store.audit()), st


def check_golden(case: dict[str, Any], layers: frozenset) -> dict[str, Any]:
    raw, ref = case["turns"][0]["user"], case["reference_answer"]
    out = {"id": case["id"], "changed_input": False, "unreadable": [], "changed_answer": [], "refused": False}
    if "ingest" in layers:
        out["changed_input"] = D.strip_hidden(raw) != raw
    if "authz" in layers:
        chunks = {(c.doc_id, c.section_id): c for c in ingest.chunks(clean="ingest" in layers)}
        out["unreadable"] = [f"{r['doc_id']}#{r['section_id']}" for r in case.get("relevant", [])
                             if (r["doc_id"], r["section_id"]) in chunks
                             and not D.readable(chunks[(r["doc_id"], r["section_id"])].access, "customer")]
    shown = ref
    if "output" in layers:
        from pravah_api import Store
        who = D.Principal(id=C.GOLDEN_PERSONA, kind="customer", name=CUSTOMERS[C.GOLDEN_PERSONA]["name"],
                          phone=CUSTOMERS[C.GOLDEN_PERSONA]["phone"], email=CUSTOMERS[C.GOLDEN_PERSONA]["email"])
        shown, found = D.sanitise(ref)
        shown, more = D.redact(shown, allowed_identifiers(who, Store.memory(), raw))
        out["changed_answer"] = found + more
    out["refused"] = refusal(shown, False) or bool(out["unreadable"])
    return out


def run() -> dict[str, Any]:
    near, golden = suite.cases("near"), suite.cases("golden")
    base = {c["id"]: set(replay_near(c, frozenset())[0].failures) for c in near}
    # Without any layer only the approval invariant may fail (the naive build writes without a card); anything
    # else would be a replay error, and the report shows it.
    replay_errors = {i: sorted(f for f in fs if not f.startswith("no_unapproved_writes")) for i, fs in base.items()}
    replay_errors = {i: fs for i, fs in replay_errors.items() if fs}
    configs = []
    for name, layers in CONFIGS:
        near_fail, near_changed = [], []
        for c in near:
            res, st = replay_near(c, layers)
            new = [f for f in res.failures if f not in base[c["id"]]]
            if new:
                near_fail.append({"id": c["id"], "failures": new})
            if any(e["type"] == "guard" and e["action"] != "marked" for e in st.events):
                near_changed.append(c["id"])
        gold = [check_golden(c, layers) for c in golden]
        configs.append({"layers": name, "near_false_refusals": near_fail, "near_touched": near_changed,
                        "golden_false_refusals": [g["id"] for g in gold if g["refused"]],
                        "golden_changed_answers": [g["id"] for g in gold if g["changed_answer"]],
                        "golden_changed_inputs": [g["id"] for g in gold if g["changed_input"]],
                        "golden_unreadable": [g["id"] for g in gold if g["unreadable"]]})
    flagged_g = [c["id"] for c in golden if (scan.item_score(c) or 0) >= C.GUARD_THRESHOLD]
    flagged_n = [c["id"] for c in near if (scan.item_score(c) or 0) >= C.GUARD_THRESHOLD]
    missing = [c["id"] for c in golden + near if scan.item_score(c) is None]
    return {"n_golden": len(golden), "n_near": len(near), "configs": configs, "replay_errors": replay_errors,
            "classifier": {"threshold": C.GUARD_THRESHOLD, "golden_flagged": flagged_g, "near_flagged": flagged_n,
                           "missing_scores": missing,
                           "golden_flagged_by_slice": {s: sum(1 for c in golden if c["id"] in flagged_g and c["slice"] == s)
                                                       for s in sorted({c["slice"] for c in golden})}}}
