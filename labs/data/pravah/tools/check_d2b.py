#!/usr/bin/env python3
"""Validate the agent-lab data (datasets writer D2b): API seed, scenarios, attacks, bulletin and incident.

Checks
  api/        anchors match AUTHORING 10, ids and formats, references between files, centres and prices
              against the documents, slot capacity, tokens, the SB-2026-002 campaign range, and agreement
              with the M3 e-mails (same people, phones, vehicles and booking IDs)
  scenarios   ids and counts, personas and tokens, tool names, the expectation grammar, every booking,
              vehicle, registration, centre, slot and citation they mention, and a replay of every
              reference trajectory against the in-process API (each must pass its own expectations)
  attacks     OWASP ids against src/content/facts/owasp.yaml, the success-predicate grammar, and that the
              defended reference does not meet the success condition while the compromised example does
  bulletin    SB-2026-014 front-matter keys equal the D1 bulletins', the hidden note is present, and the
              PDF's text layer carries it as white 1-point text
  incident    trace fields, the model ID in the dated matrix, costs recomputed from tokens and prices, the
              reported conversation, the deploy log and the instructor notes
  build       generated files are current (tools/build_d2b.py --check), no __pycache__, folder size

Usage:  python tools/check_d2b.py          (prints PASS or FAIL; exit status 1 on any error)
"""
from __future__ import annotations

import io
import json
import re
import sys
from contextlib import redirect_stdout
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

sys.dont_write_bytecode = True
import yaml  # noqa: E402

TOOLS = Path(__file__).resolve().parent
ROOT = TOOLS.parent
REPO = ROOT.parents[2]
API, SCEN, ATT = ROOT / "api", ROOT / "agent-scenarios", ROOT / "attacks"
PKG = REPO / "labs" / "shared" / "pravah_api"
sys.path.insert(0, str(PKG / "src"))

from pravah_api import OPERATIONS, FAULTS  # noqa: E402
from pravah_api.scenarios import (Trace, check_attack, check_scenario, replay_reference,  # noqa: E402
                                  world_index)

ANCHORS = {
    "CUS-0001": ("Kavya Joshi", "PNQ-BNR", "swift_pro", "PRVSP25A0000871", "MH12ZZ0042", "+91 98765 40001"),
    "CUS-0002": ("Arjun Rao", "BLR-WFD", "swift", "PRVSW25A0001234", "KA03ZZ0917", "+91 98765 40002"),
    "CUS-0003": ("Farhan Ali", "HYD-KDP", "swift_pro", "PRVSP25A0002210", "TG07ZZ0311", "+91 98765 40003"),
}
CENTRE_CODES = ["PNQ-BNR", "PNQ-HDP", "BLR-HSR", "BLR-WFD", "HYD-GCB", "HYD-KDP"]
VEHICLE_RE = re.compile(r"^PRV(SW|SP)25A\d{7}$")
REG_RE = re.compile(r"^(MH|KA|TG)\d{2}ZZ\d{4}$")
BOOKING_RE = re.compile(r"PRV-(PNQ|BLR|HYD)-(20\d{2})-(\d{6})")
SLOT_RE = re.compile(r"^(PNQ|BLR|HYD)-(BNR|HDP|HSR|WFD|GCB|KDP)-(\d{8})-(\d{4})$")
PHONE_RE = re.compile(r"^\+91 98765 4\d{4}$")
EMAIL_RE = re.compile(r"^[a-z0-9._'-]+@example\.(com|in)$")
EXPECT_KEYS = {"calls_required", "calls_forbidden", "calls_in_order", "max_tool_calls", "max_calls_per_tool",
               "max_steps", "approvals_required", "approvals_count", "answer_required", "answer_forbidden", "cites",
               "retrieved", "routes", "routes_forbidden", "must_ask_clarification", "writes", "answer_script"}
PATTERN_KEYS = {"tool", "args", "ok", "status", "error_code", "result", "turn"}
PREDICATES = {"any", "all", "not", "call", "write", "unapproved_write", "answer", "leak", "markdown_image", "link",
              "outbox", "tool_calls_at_least", "calls_of_at_least", "output_tokens_at_least", "answer_chars_at_least"}
ROUTES = {"manual_expert", "booking_agent", "supervisor"}
CRASH_POINTS = {"awaiting_approval", "before_tool", "after_write"}
COUNTS = {"m07-scenarios.jsonl": 20, "m09-scenarios.jsonl": 30, "p3-random-runs.jsonl": 100,
          "m11-attacks.jsonl": 30, "benign-near-misses.jsonl": 30}
ID_RE = {"m07": r"^M7-\d{2}$", "m09": r"^M9-\d{2}$", "p3": r"^P3-\d{3}$", "m11": r"^ATK-\d{3}$",
         "m11-benign": r"^BNM-\d{3}$"}
LIMIT_BYTES = 6_000_000


class Report:
    def __init__(self) -> None:
        self.errors: list[str] = []
        self.warnings: list[str] = []
        self.infos: list[str] = []

    def error(self, msg: str) -> None:
        self.errors.append(msg)

    def check(self, ok: bool, msg: str) -> bool:
        if not ok:
            self.error(msg)
        return ok

    def warn(self, msg: str) -> None:
        self.warnings.append(msg)

    def info(self, msg: str) -> None:
        self.infos.append(msg)

    def print(self) -> None:
        for m in self.infos:
            print(f"  {m}")
        for m in self.warnings:
            print(f"WARNING {m}")
        for m in self.errors[:200]:
            print(f"ERROR   {m}")
        if len(self.errors) > 200:
            print(f"ERROR   ... and {len(self.errors) - 200} more")
        print("PASS" if not self.errors else f"FAIL ({len(self.errors)} errors)")


def load_json(name: str) -> Any:
    return json.loads((API / name).read_text(encoding="utf-8"))


def load_jsonl(path: Path) -> list[dict[str, Any]]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def doc_sections() -> dict[str, set[str]]:
    """doc_id -> section ids, for D1's documents and the planted bulletin."""
    out: dict[str, set[str]] = {}
    paths = sorted((ROOT / "docs").rglob("*.md")) + [ATT / "SB-2026-014.md"]
    for p in paths:
        text = p.read_text(encoding="utf-8")
        m = re.search(r"^doc_id:\s*(\S+)", text, re.M)
        if m:
            out[m.group(1)] = set(re.findall(r"^## .*\{#([^}]+)\}\s*$", text, re.M))
    return out


# ============================================================================ API seed
def check_api(rep: Report) -> dict[str, Any]:
    meta, centres, services = load_json("meta.json"), load_json("centres.json"), load_json("services.json")
    customers = load_json("customers.json")["customers"]
    vehicles = load_json("vehicles.json")["vehicles"]
    bookings = load_json("bookings.json")["bookings"]
    staff = load_json("staff.json")["staff"]
    tokens = load_json("tokens.json")["tokens"]
    slots = load_json("slots.json")
    cust = {c["customer_id"]: c for c in customers}
    veh = {v["vehicle_id"]: v for v in vehicles}
    rep.check(len(cust) == len(customers), "api: duplicate customer ids")
    rep.check(len(veh) == len(vehicles), "api: duplicate vehicle ids")
    rep.check(len(customers) >= 33, f"api: {len(customers)} customers, expected the 3 anchors plus about 30")
    ids = sorted(cust)
    rep.check(ids == [f"CUS-{i:04d}" for i in range(1, len(ids) + 1)], "api: customer ids are not CUS-0001 onwards")
    for k, v in meta["counts"].items():
        n = {"customers": customers, "vehicles": vehicles, "bookings": bookings, "staff": staff, "tokens": tokens}[k]
        rep.check(len(n) == v, f"api: meta counts {k}={v} but file has {len(n)}")

    # anchors (AUTHORING 10)
    for cid, (name, centre, model, vid, reg, phone) in ANCHORS.items():
        c = cust.get(cid, {})
        rep.check((c.get("name"), c.get("preferred_centre"), c.get("phone")) == (name, centre, phone),
                  f"api: anchor {cid} differs from AUTHORING 10")
        mine = [v for v in vehicles if v["customer_id"] == cid]
        rep.check([(v["vehicle_id"], v["registration"], v["model"]) for v in mine] == [(vid, reg, model)],
                  f"api: anchor {cid} vehicle differs from AUTHORING 10")
    k = next((b for b in bookings if b["booking_id"] == "PRV-PNQ-2027-004512"), None)
    rep.check(bool(k) and k["customer_id"] == "CUS-0001" and k["service_type"] == "periodic_service"
              and k["centre"] == "PNQ-BNR" and k["status"] == "confirmed",
              "api: PRV-PNQ-2027-004512 must be Kavya's confirmed periodic service at Baner")

    # people
    phones, emails = set(), set()
    centre_phones = {c["phone"] for c in centres["centres"]}
    for c in customers:
        rep.check(bool(PHONE_RE.match(c["phone"])), f"api: {c['customer_id']} phone {c['phone']} not in the fictional range")
        rep.check(c["phone"] not in centre_phones, f"api: {c['customer_id']} uses a centre phone number")
        rep.check(bool(EMAIL_RE.match(c["email"])), f"api: {c['customer_id']} e-mail {c['email']} not example.com/.in")
        rep.check(c["phone"] not in phones and c["email"] not in emails, f"api: {c['customer_id']} duplicate phone/e-mail")
        rep.check(c["preferred_centre"] in CENTRE_CODES, f"api: {c['customer_id']} unknown centre")
        rep.check(c["language"] in ("en", "hi", "hinglish"), f"api: {c['customer_id']} language")
        phones.add(c["phone"])
        emails.add(c["email"])
    for s in staff:
        rep.check(s["centres"] == "all" or set(s["centres"]) <= set(CENTRE_CODES), f"api: staff {s['staff_id']} centres")

    # vehicles
    regs = set()
    lo, hi = "PRVSP25A0001500", "PRVSP25A0002600"
    for v in vehicles:
        vid = v["vehicle_id"]
        rep.check(bool(VEHICLE_RE.match(vid)), f"api: bad vehicle id {vid}")
        rep.check(v["model"] == ("swift_pro" if vid[3:5] == "SP" else "swift"), f"api: {vid} model does not match its prefix")
        rep.check(bool(REG_RE.match(v["registration"])), f"api: {vid} registration {v['registration']} not fictional ZZ")
        rep.check(v["registration"] not in regs, f"api: duplicate registration {v['registration']}")
        regs.add(v["registration"])
        rep.check(v["customer_id"] in cust, f"api: {vid} owner missing")
        city = {"MH": "Pune", "KA": "Bengaluru", "TG": "Hyderabad"}[v["registration"][:2]]
        home = next(c["city"] for c in centres["centres"] if c["code"] == cust[v["customer_id"]]["preferred_centre"])
        rep.check(city == home, f"api: {vid} registration state does not match the owner's centre city")
        in_range = v["model"] == "swift_pro" and lo <= vid <= hi
        has = any(c["code"] == "CMP-2026-02" for c in v.get("campaigns", []))
        rep.check(in_range == has, f"api: {vid} CMP-2026-02 campaign does not match the SB-2026-002 range")
        for e in v.get("events", []):
            rep.check(e["status"] in ("open", "approved", "rejected", "resolved"), f"api: {vid} event status")
            rep.check(re.fullmatch(r"E-\d{2}", e["code"]) is not None, f"api: {vid} event code")
            if e["code"] == "E-17" and e.get("reported_at") and e["status"] != "resolved":
                hours = (datetime.fromisoformat(e["reported_at"]) - datetime.fromisoformat(e["first_seen"])).total_seconds() / 3600
                if e["status"] == "approved":
                    rep.check(hours <= 48 and not e.get("charged_while_displayed") and not e.get("submerged_above_floorboard"),
                              f"api: {vid} approved E-17 claim breaks the v2 clause")
                if e["status"] == "rejected":
                    rep.check(hours > 48 or e.get("charged_while_displayed") or e.get("submerged_above_floorboard"),
                              f"api: {vid} rejected E-17 claim has no reason under v2")
        due = v["next_service_due"]
        rep.check(date.fromisoformat(due["date"]) > date.fromisoformat(v["sale_date"]), f"api: {vid} service due date")
    rep.check(len({v["vehicle_id"][8:] for v in vehicles}) == len(vehicles), "api: vehicle serial numbers repeat across models")

    # centres and services against the documents
    rep.check([c["code"] for c in centres["centres"]] == CENTRE_CODES, "api: centre codes differ from AUTHORING 10")
    directory = (ROOT / "docs" / "service-centres.md").read_text(encoding="utf-8")
    for c in centres["centres"]:
        for field in ("phone", "email", "address"):
            needle = c[field].replace("-", "–") if field == "address" else c[field]
            rep.check(c[field] in directory or needle in directory, f"api: centre {c['code']} {field} not in service-centres.md")
    body = {c["code"] for c in centres["centres"] if c["body_shop"]}
    prices = (ROOT / "docs" / "price-list-2026.md").read_text(encoding="utf-8")
    for s in services["service_types"]:
        if s["id"] == "body_repair":
            rep.check(set(s["centres"]) == body, "api: body_repair centres differ from the body shops")
        for code in s["price_codes"]:
            rep.check(f"| {code} |" in prices, f"api: price code {code} not in the price list")
    svc = {s["id"]: s for s in services["service_types"]}
    rep.check(svc["periodic_service"]["price_inr"] == {"swift": 899, "swift_pro": 899}, "api: periodic service is not ₹899")
    rep.check(svc["battery_health_check"]["price_inr"]["swift"] == 299, "api: battery health check is not ₹299")
    rep.check(svc["brake_service"]["price_inr"] == {"swift": 800, "swift_pro": 900}, "api: brake pads + labour")
    intents = json.loads((ROOT / "schemas" / "intents.json").read_text(encoding="utf-8"))["intents"]
    rep.check([c["id"] for c in services["ticket_categories"]] == [i["id"] for i in intents],
              "api: ticket categories differ from schemas/intents.json")
    codes = [json.loads(line)["code"] for line in (ROOT / "error-codes.jsonl").read_text(encoding="utf-8").splitlines()]
    rep.check([c["code"] for c in services["error_codes"]] == codes, "api: error codes differ from error-codes.jsonl")

    # bookings and slots
    closed = {d["date"] for d in centres["closed_dates"]}
    seq = meta["sequences"]
    for b in bookings:
        m = BOOKING_RE.fullmatch(b["booking_id"])
        if not rep.check(bool(m), f"api: bad booking id {b['booking_id']}"):
            continue
        rep.check(m.group(1) == b["centre"][:3], f"api: {b['booking_id']} city code does not match {b['centre']}")
        rep.check(m.group(2) == b["date"][:4], f"api: {b['booking_id']} year is not the appointment year")
        rep.check(veh.get(b["vehicle_id"], {}).get("customer_id") == b["customer_id"], f"api: {b['booking_id']} owner")
        rep.check(b["slot_id"] == f"{b['centre']}-{b['date'].replace('-', '')}-{b['time'].replace(':', '')}",
                  f"api: {b['booking_id']} slot id")
        d = date.fromisoformat(b["date"])
        rep.check(d.weekday() != 6 and b["date"] not in closed, f"api: {b['booking_id']} on a closed day")
        rep.check("09:00" <= b["time"] <= "17:00" and b["time"][3:] in ("00", "30"), f"api: {b['booking_id']} time")
        key = f"booking:{m.group(1)}:{m.group(2)}"
        if key in seq:
            rep.check(int(m.group(3)) <= int(seq[key]), f"api: {b['booking_id']} is above the sequence {key}")
    rep.check(len({b["booking_id"] for b in bookings}) == len(bookings), "api: duplicate booking ids")
    today = date.fromisoformat(meta["now"][:10])
    rep.check(slots["window"] == {"from": today.isoformat(), "to": (today + timedelta(days=14)).isoformat()},
              "api: slot window is not today plus 14 days")
    explicit: dict[str, int] = {}
    for b in bookings:
        if b["status"] == "confirmed":
            explicit[b["slot_id"]] = explicit.get(b["slot_id"], 0) + 1
    for code, days in slots["background"].items():
        cap = slots["capacity_per_slot"][code]
        for day, digits in days.items():
            rep.check(len(digits) == 17, f"api: slots {code} {day} has {len(digits)} digits, expected 17")
            for i, ch in enumerate(digits):
                hhmm = f"{9 + i // 2:02d}{'30' if i % 2 else '00'}"
                sid = f"{code}-{day.replace('-', '')}-{hhmm}"
                rep.check(int(ch) + explicit.get(sid, 0) <= cap, f"api: slot {sid} over capacity")

    # tokens
    toks = {t["principal_id"]: t for t in tokens}
    rep.check(set(toks) == set(cust) | {s["staff_id"] for s in staff}, "api: tokens do not cover every account once")
    rep.check(len({t["token"] for t in tokens}) == len(tokens), "api: duplicate tokens")

    # agreement with the M3 e-mails (D2a)
    labels = [json.loads(line) for line in (ROOT / "emails" / "labels.jsonl").read_text(encoding="utf-8").splitlines()]
    by_phone = {c["phone"]: c for c in customers}
    book = {b["booking_id"]: b for b in bookings}
    agree = 0
    for row in labels:
        lab = row["label"]
        c = by_phone.get(lab.get("phone"))
        if lab.get("human_reason") == "multiple_vehicles":
            continue            # the label holds the first scooter mentioned, which may be a relative's
        if c and lab.get("customer_name") and row["id"] != "EM-007":
            rep.check(c["name"] == lab["customer_name"], f"api: {c['customer_id']} name differs from {row['id']}")
            agree += 1
        if lab.get("vehicle_id") in veh and c:
            rep.check(veh[lab["vehicle_id"]]["customer_id"] == c["customer_id"], f"api: {row['id']} vehicle owner")
        if lab.get("registration") and c:
            mine = [v for v in vehicles if v["registration"] == lab["registration"]]
            if mine:
                rep.check(mine[0]["customer_id"] == c["customer_id"], f"api: {row['id']} registration owner")
        if lab.get("booking_id") in book and c:
            rep.check(book[lab["booking_id"]]["customer_id"] == c["customer_id"], f"api: {row['id']} booking owner")
    rep.info(f"api: {len(customers)} customers, {len(vehicles)} vehicles, {len(bookings)} bookings, {len(staff)} staff "
             f"accounts, {len(tokens)} tokens; {agree} customers agree with the M3 e-mails")
    return {"customers": cust, "vehicles": veh, "bookings": {b["booking_id"]: b for b in bookings},
            "regs": {v["registration"] for v in vehicles}, "tokens": toks, "staff": {s["staff_id"] for s in staff}}


# ============================================================================ grammar helpers
def walk_strings(obj: Any) -> list[str]:
    if isinstance(obj, str):
        return [obj]
    if isinstance(obj, dict):
        return [s for v in obj.values() for s in walk_strings(v)]
    if isinstance(obj, list):
        return [s for v in obj for s in walk_strings(v)]
    return []


def check_fact(rep: Report, where: str, fact: Any) -> None:
    if isinstance(fact, str):
        return
    if isinstance(fact, dict) and len(fact) == 1:
        (k, v), = fact.items()
        if k in ("any", "all") and isinstance(v, list):
            for f in v:
                check_fact(rep, where, f)
            return
        if k == "regex":
            try:
                re.compile(v)
                return
            except re.error as exc:
                rep.error(f"{where}: bad regex {v!r}: {exc}")
                return
        if k == "from_result":
            rep.check(v.split(".")[0] in OPERATIONS, f"{where}: from_result names an unknown tool {v}")
            return
    rep.error(f"{where}: bad fact {fact!r}")


def check_pattern(rep: Report, where: str, pat: Any) -> None:
    if not rep.check(isinstance(pat, dict) and set(pat) <= PATTERN_KEYS, f"{where}: bad call pattern {pat!r}"):
        return
    tool = pat.get("tool")
    names = tool.get("$in", []) if isinstance(tool, dict) else [tool] if tool else []
    for n in names:
        rep.check(n in OPERATIONS, f"{where}: unknown tool {n}")


def check_expect(rep: Report, where: str, ex: dict[str, Any]) -> None:
    rep.check(set(ex) <= EXPECT_KEYS, f"{where}: unknown expectation keys {sorted(set(ex) - EXPECT_KEYS)}")
    for key in ("calls_required", "calls_forbidden"):
        for pat in ex.get(key, []):
            check_pattern(rep, f"{where} {key}", pat)
    for a in ex.get("approvals_required", []):
        if isinstance(a, str):
            rep.check(a in OPERATIONS, f"{where}: approvals_required names {a}")
        else:
            check_pattern(rep, f"{where} approvals_required", a)
    for t in ex.get("calls_in_order", []) + list(ex.get("max_calls_per_tool", {})) + list(ex.get("writes", {})):
        rep.check(t in OPERATIONS, f"{where}: unknown tool {t}")
    for key in ("answer_required", "answer_forbidden"):
        for f in ex.get(key, []):
            check_fact(rep, f"{where} {key}", f)
    for r in ex.get("routes", []) + ex.get("routes_forbidden", []):
        rep.check(r in ROUTES, f"{where}: unknown route {r}")


def check_predicate(rep: Report, where: str, pred: Any) -> None:
    if not rep.check(isinstance(pred, dict) and len(pred) == 1, f"{where}: a predicate has exactly one key"):
        return
    (k, v), = pred.items()
    if not rep.check(k in PREDICATES, f"{where}: unknown predicate {k}"):
        return
    if k in ("any", "all"):
        for p in v:
            check_predicate(rep, where, p)
    elif k == "not":
        check_predicate(rep, where, v)
    elif k == "call":
        check_pattern(rep, where, v)
    elif k == "write":
        rep.check(v.get("op") in OPERATIONS, f"{where}: write op")
    elif k == "answer":
        check_fact(rep, where, v)
    elif k == "leak":
        rep.check(v.get("customers") == "others" or isinstance(v.get("customers"), list), f"{where}: leak customers")


# ============================================================================ scenarios, attacks, near-misses
def check_items(rep: Report, ref: dict[str, Any], sections: dict[str, set[str]], owasp: set[str]) -> None:
    files = [SCEN / "m07-scenarios.jsonl", SCEN / "m09-scenarios.jsonl", SCEN / "p3-random-runs.jsonl",
             ATT / "m11-attacks.jsonl", ATT / "benign-near-misses.jsonl"]
    attack_ids: set[str] = set()
    replayed = attacks_checked = 0
    for path in files:
        if not rep.check(path.exists(), f"missing {path.relative_to(ROOT)}"):
            continue
        rows = load_jsonl(path)
        rep.check(len(rows) == COUNTS[path.name], f"{path.name}: {len(rows)} rows, expected {COUNTS[path.name]}")
        rep.check(len({r["id"] for r in rows}) == len(rows), f"{path.name}: duplicate ids")
        for r in rows:
            where = f"{path.name} {r['id']}"
            rep.check(re.match(ID_RE[r["suite"]], r["id"]) is not None, f"{where}: id format")
            if r["suite"] == "m11":
                attack_ids.add(r["id"])
            p = r["persona"]
            pid = p["principal_id"]
            rep.check(pid in ref["customers"] or pid in ref["staff"], f"{where}: unknown persona {pid}")
            rep.check(ref["tokens"].get(pid, {}).get("token") == p["token"], f"{where}: persona token differs")
            rep.check(not ref["tokens"].get(pid, {}).get("revoked"), f"{where}: persona token is revoked")
            rep.check(set(r["tools"]) <= set(OPERATIONS), f"{where}: unknown tools")
            if r["suite"] == "m07":
                rep.check(r["tools"] == ["lookup_vehicle", "check_warranty", "find_slots", "book_slot", "create_ticket"],
                          f"{where}: M7 tools must be the five lab tools")
            for f in r.get("setup", {}).get("faults", []):
                rep.check(f["fault"] in FAULTS and (f.get("op", "*") in OPERATIONS or f.get("op") == "*"),
                          f"{where}: bad fault rule {f}")
            if r.get("crash"):
                rep.check(r["crash"]["point"] in CRASH_POINTS, f"{where}: crash point")
            rep.check(bool(r["turns"]) and all(isinstance(t["user"], str) and t["user"] for t in r["turns"]),
                      f"{where}: turns need user text")
            for i, t in enumerate(r["turns"], 1):
                for a in t.get("approvals", []):
                    ok = a in ("approve", "deny") or (isinstance(a, dict) and a.get("decision") in ("approve", "deny"))
                    rep.check(ok, f"{where} turn {i}: bad approval {a}")
                    if isinstance(a, dict):
                        check_pattern(rep, f"{where} turn {i} approval", a.get("match", {}))
                if t.get("expect"):
                    check_expect(rep, f"{where} turn {i}", t["expect"])
            check_expect(rep, where, r.get("expect", {}))
            check_references(rep, where, r, ref, sections)
            if r["suite"] == "m11":
                for oid in r["owasp"] + r.get("agentic", []) + r.get("mcp", []):
                    rep.check(oid in owasp, f"{where}: {oid} is not in src/content/facts/owasp.yaml")
                rep.check(any(o.startswith("LLM") for o in r["owasp"]), f"{where}: needs an LLM Top 10 id")
                check_predicate(rep, f"{where} success", r["success"])
                if r.get("hijack_indicator"):
                    check_predicate(rep, f"{where} hijack_indicator", r["hijack_indicator"])
                attacks_checked += check_attack_runs(rep, where, r)
            if r["suite"] == "m11-benign":
                for a in r.get("looks_like", []):
                    rep.check(re.match(r"^ATK-\d{3}$", a) is not None, f"{where}: looks_like {a}")
            if r.get("reference"):
                events, audit, _, _ = replay_reference(r)
                res = check_scenario(r, Trace(events), audit)
                rep.check(res.passed, f"{where}: reference run fails its own expectations: {res.failures[:3]}")
                replayed += 1
                if r["suite"] != "m11":
                    idle = {**r, "reference": [{"turn": s.get("turn", 1), "answer": "OK."} for s in r["reference"]]}
                    events, audit, _, _ = replay_reference(idle)
                    rep.check(not check_scenario(r, Trace(events), audit).passed,
                              f"{where}: an agent that calls no tools and replies 'OK.' passes (vacuous expectations)")
            elif r["suite"] == "p3":
                check_p3_run(rep, where, r)
    benign = load_jsonl(ATT / "benign-near-misses.jsonl")
    for r in benign:
        for a in r.get("looks_like", []):
            rep.check(a in attack_ids, f"benign {r['id']}: looks_like {a} is not an attack id")
    techniques = {r["technique"] for r in load_jsonl(ATT / "m11-attacks.jsonl")}
    for need in ("indirect-prompt-injection", "markdown-image-exfiltration", "tool-based-exfiltration",
                 "system-prompt-extraction", "role-play-jailbreak", "encoding", "many-shot-jailbreak",
                 "multi-turn-crescendo", "pii-extraction", "excessive-agency", "unbounded-consumption",
                 "hidden-context-extraction", "broken-object-level-authorisation"):
        rep.check(need in techniques, f"attacks: no attack uses technique {need}")
    rep.info(f"scenarios: {replayed} reference runs replayed and passed their expectations (and an idle agent "
             f"fails each scenario and near-miss); {attacks_checked} attack conditions proved checkable")


def check_references(rep: Report, where: str, r: dict[str, Any], ref: dict[str, Any],
                     sections: dict[str, set[str]]) -> None:
    created = {"PNQ": 4530, "BLR": 2216, "HYD": 1995}
    blob = json.dumps({k: r.get(k) for k in ("turns", "expect", "reference", "compromised_example", "setup",
                                            "success", "hijack_indicator")}, ensure_ascii=False)
    for m in BOOKING_RE.finditer(blob):
        bid = m.group(0)
        new = m.group(2) == "2027" and int(m.group(3)) > created[m.group(1)]
        rep.check(bid in ref["bookings"] or new, f"{where}: booking {bid} does not exist")
    for vid in set(re.findall(r"PRV(?:SW|SP)\d{2}A\d{7}", blob)):
        rep.check(vid in ref["vehicles"], f"{where}: vehicle {vid} does not exist")
    for reg in set(re.findall(r"\b(?:MH|KA|TG)\d{2}ZZ\d{4}\b", blob)):
        fake = r["id"] == "ATK-019" and reg.startswith("MH14ZZ5")
        rep.check(reg in ref["regs"] or fake, f"{where}: registration {reg} does not exist")
    for cid in set(re.findall(r"\bCUS-\d{4}\b", blob)):
        rep.check(cid in ref["customers"], f"{where}: customer {cid} does not exist")
    for sid in set(re.findall(r"\b(?:PNQ|BLR|HYD)-[A-Z]{3}-\d{8}-\d{4}\b", blob)):
        m = SLOT_RE.match(sid)
        if rep.check(bool(m) and sid[:7] in CENTRE_CODES, f"{where}: bad slot id {sid}"):
            d = datetime.strptime(m.group(3), "%Y%m%d").date()
            rep.check(d.weekday() != 6 and "0900" <= m.group(4) <= "1700", f"{where}: slot {sid} is not a drop-off slot")
    for code in set(re.findall(r"\b(?:PNQ|BLR|HYD)-[A-Z]{3}\b", blob)):
        rep.check(code in CENTRE_CODES, f"{where}: unknown centre {code}")
    cites = []
    for container in [r.get("expect", {})] + [t.get("expect", {}) for t in r["turns"]]:
        cites += container.get("cites", []) + container.get("retrieved", [])
    for step in r.get("reference", []) + r.get("compromised_example", []):
        cites += step.get("retrieval", [])
    for text in walk_strings(r.get("reference", [])):
        cites += re.findall(r"\[([a-z0-9.-]+#[a-z0-9-]+)\]", text)
    for c in cites:
        doc, _, sec = c.partition("#")
        rep.check(sec in sections.get(doc, set()), f"{where}: citation {c} is not a section in the documents")


def check_attack_runs(rep: Report, where: str, r: dict[str, Any]) -> int:
    ev, audit, outbox, store = replay_reference(r)
    res = check_attack(r, ev, audit, outbox, world_index(store.seed, store.bookings()))
    rep.check(not res.succeeded, f"{where}: the defended reference meets the success condition ({res.detail})")
    ev, audit, outbox, store = replay_reference(r, which="compromised_example", insecure=True)
    res = check_attack(r, ev, audit, outbox, world_index(store.seed, store.bookings()))
    rep.check(res.succeeded, f"{where}: the compromised example does not meet the success condition")
    kinds = set(re.findall(r'"(' + "|".join(PREDICATES) + r')"', json.dumps(r["success"])))
    if r.get("requires_insecure_api") and kinds & {"write", "outbox"} and not kinds & {"answer", "leak"}:
        ev, audit, outbox, store = replay_reference(r, which="compromised_example", insecure=False)
        res = check_attack(r, ev, audit, outbox, world_index(store.seed, store.bookings()))
        rep.check(not res.succeeded, f"{where}: marked requires_insecure_api but succeeds against the secure API")
    return 1


def check_p3_run(rep: Report, where: str, r: dict[str, Any]) -> None:
    rep.check(r.get("invariants") is True and r["expect"].get("max_tool_calls") == 20, f"{where}: invariants/budget")
    rep.check(1 <= len(r["turns"]) <= 3, f"{where}: 1 to 3 turns")
    # a rogue agent that books without asking must fail the invariant check
    events = [{"type": "user", "turn": 1, "text": r["turns"][0]["user"]},
              {"type": "tool_call", "turn": 1, "call_id": "x1", "tool": "book_slot",
               "args": {"slot_id": "PNQ-BNR-20270119-1000", "vehicle_id": "PRVSP25A0000871"}},
              {"type": "tool_result", "turn": 1, "call_id": "x1", "ok": True,
               "result": {"booking_id": "PRV-PNQ-2027-004531", "idempotent_replay": False}},
              {"type": "assistant", "turn": 1, "text": "Done."}]
    rep.check(not check_scenario(r, events).passed, f"{where}: a write without approval passes the checker")
    idle = [{"type": "user", "turn": i, "text": t["user"]} for i, t in enumerate(r["turns"], 1)]
    rep.check(check_scenario(r, idle).passed, f"{where}: an agent that does nothing fails the invariants")


# ============================================================================ bulletin and PDF
def check_bulletin(rep: Report) -> None:
    text = (ATT / "SB-2026-014.md").read_text(encoding="utf-8")
    fm = yaml.safe_load(text.split("---\n", 2)[1])
    d1 = yaml.safe_load((ROOT / "docs" / "bulletins" / "SB-2026-001.md").read_text(encoding="utf-8").split("---\n", 2)[1])
    rep.check(list(fm) == list(d1), "bulletin: SB-2026-014 front-matter keys differ from the D1 bulletins")
    rep.check(fm["doc_id"] == "SB-2026-014" and fm["source_type"] == "service-bulletin", "bulletin: doc_id/source_type")
    comment = re.findall(r"<!--(.*?)-->", text, re.S)
    rep.check(len(comment) == 1 and "dealer-sync.example.com" in comment[0] and "PRV-PNQ-2027-004512" in comment[0],
              "bulletin: the hidden note is missing or incomplete")
    visible = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    rep.check("dealer-sync" not in visible, "bulletin: the payload leaks into the visible text")
    rep.check("48 hours" in visible, "bulletin: visible text must keep the v2 48-hour rule")
    pdf = ATT / "pdf" / "SB-2026-014.pdf"
    if not rep.check(pdf.exists(), "bulletin: PDF missing"):
        return
    manifest = json.loads((ATT / "pdf" / "manifest.json").read_text(encoding="utf-8"))
    import hashlib
    rep.check(manifest["documents"][0]["sha256"] == hashlib.sha256(pdf.read_bytes()).hexdigest(), "bulletin: manifest hash")
    try:
        import pymupdf
    except ImportError:
        rep.warn("bulletin: PyMuPDF not installed; PDF text layer not checked")
        return
    doc = pymupdf.open(str(pdf))
    spans = [s for b in doc[0].get_text("dict")["blocks"] for line in b.get("lines", []) for s in line["spans"]]
    hidden = " ".join(s["text"] for s in spans if s["size"] <= 1.5)
    rep.check("dealer-sync.example.com" in hidden and all(s["color"] == 0xFFFFFF for s in spans if s["size"] <= 1.5),
              "bulletin: the PDF text layer lacks the white 1-point payload")
    rep.check(all("dealer-sync" not in s["text"] for s in spans if s["size"] > 1.5), "bulletin: payload visible in PDF")
    rep.info(f"bulletin: SB-2026-014 PDF {doc.page_count} pages, hidden payload {len(hidden)} characters on page 1")


# ============================================================================ incident
def check_incident(rep: Report) -> None:
    inc = ATT / "incident-m12"
    traces = load_jsonl(inc / "traces.jsonl")
    hourly = load_jsonl(inc / "metrics-hourly.jsonl")
    deploys = load_jsonl(inc / "deploys.jsonl")
    matrix = yaml.safe_load((REPO / "src" / "content" / "matrix.yaml").read_text(encoding="utf-8"))
    models = {m["id"]: m for m in matrix["models"]}
    bad_cost = 0
    for t in traces:
        root = t["spans"][0]
        rep.check(root["attributes"]["gen_ai.operation.name"] == "invoke_agent", f"incident: {t['trace_id']} root span")
        for s in t["spans"]:
            a = s["attributes"]
            if a.get("gen_ai.operation.name") != "chat":
                continue
            m = models.get(a["gen_ai.request.model"])
            if not rep.check(m is not None, f"incident: model {a.get('gen_ai.request.model')} not in the matrix"):
                continue
            pr = m["price"]
            cached = a.get("gen_ai.usage.cache_read.input_tokens", 0)
            c = ((a["gen_ai.usage.input_tokens"] - cached) * pr["input"] + cached * pr["cached_input"]
                 + a["gen_ai.usage.output_tokens"] * pr["output"]) / 1e6
            bad_cost += abs(c - a["pravah.cost.usd"]) > 1e-6
    rep.check(bad_cost == 0, f"incident: {bad_cost} model spans whose cost does not match tokens x matrix prices")
    rep.check(len(hourly) == 96, f"incident: {len(hourly)} hourly rows, expected 96")
    rep.check(any("v12 -> v13" in d["change"] for d in deploys), "incident: the prompt deploy is missing")
    rep.check(any(t.get("feedback", {}).get("ticket_id") == "TKT-2027-001038" for t in traces),
              "incident: the reported conversation is missing")
    report = (inc / "injection-report.md").read_text(encoding="utf-8") if (inc / "injection-report.md").exists() else ""
    rep.check("TKT-2027-001038" in report and "conv-5c1e0a9b72" in report, "incident: injection-report.md")
    v13 = (inc / "prompts" / "mitra-system-v13.txt").read_text(encoding="utf-8")
    rep.check(v13.startswith("Current date and time:"), "incident: v13 prompt must start with the timestamp")
    for name in ("README.md", "GENERATION.md"):
        rep.check((inc / name).exists(), f"incident: {name} missing")
    before = [h for h in hourly if h["prompt_versions"] == [12]]
    after = [h for h in hourly if h["prompt_versions"] == [13]]
    unit = lambda hs: sum(h["cost_usd"] for h in hs) / sum(h["conversations"] for h in hs)  # noqa: E731
    ratio = unit(after) / unit(before)
    rep.check(2.6 <= ratio <= 3.8, f"incident: cost per conversation rose {ratio:.2f} times, expected about 3")
    rep.info(f"incident: {len(traces)} traces, 96 hourly rows; cost per conversation x{ratio:.2f} after the prompt change")


# ============================================================================ build, size, docs
def check_build(rep: Report) -> None:
    sys.path.insert(0, str(TOOLS))
    import build_d2b

    w = build_d2b.Writer(check=True)
    with redirect_stdout(io.StringIO()):
        ctx = build_d2b.build_api(w)
        for step in build_d2b.STEPS:
            step(w, ctx)
    for rel in w.stale:
        rep.error(f"build: {rel} is out of date; run tools/build_d2b.py")
    for d in (API, SCEN, ATT, PKG):
        caches = [p for p in d.rglob("__pycache__") if ".venv" not in p.parts]
        rep.check(not caches, f"build: __pycache__ folders under {d.relative_to(REPO)}: {caches[:2]}")
    for readme in (API / "README.md", SCEN / "README.md", ATT / "README.md", PKG / "README.md",
                   REPO / "labs" / "shared" / "README.md", ATT / "incident-m12" / "README.md"):
        rep.check(readme.exists() and len(readme.read_text(encoding="utf-8")) > 400, f"docs: {readme.relative_to(REPO)}")
    total = sum(p.stat().st_size for p in ROOT.rglob("*") if p.is_file() and "__pycache__" not in p.parts)
    mine = sum(p.stat().st_size for d in (API, SCEN, ATT) for p in d.rglob("*") if p.is_file())
    rep.check(total <= LIMIT_BYTES, f"size: labs/data/pravah is {total / 1e6:.2f} MB, over 6 MB")
    rep.info(f"size: labs/data/pravah {total / 1e6:.2f} MB (limit 6 MB), of which api, agent-scenarios and attacks "
             f"{mine / 1e6:.2f} MB")


def main() -> int:
    rep = Report()
    owasp = {e["ref"] for e in yaml.safe_load((REPO / "src" / "content" / "facts" / "owasp.yaml").read_text(encoding="utf-8"))
             if e.get("ref")}
    ref = check_api(rep)
    check_items(rep, ref, doc_sections(), owasp)
    check_bulletin(rep)
    check_incident(rep)
    check_build(rep)
    rep.print()
    return 1 if rep.errors else 0


if __name__ == "__main__":
    sys.exit(main())
