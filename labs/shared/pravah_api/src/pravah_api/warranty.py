"""Warranty policy version 2 (effective 1 April 2026) as executable rules.

Source: ``labs/data/pravah/docs/warranty-v2.md``. Version 2 applies to every claim raised on or after
1 April 2026, so the API never applies the superseded version 1. The result separates the cover period
from the conditions that keep the warranty valid, and for water damage it evaluates the E-17 clause
(reported within 48 hours, not submerged above the floorboard, not charged while E-17 was shown).
The service centre still makes the final decision after an inspection; ``covered: true`` means the
recorded facts meet the policy.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any

from .schedule import IST, MONTHS

COMPONENTS = ("vehicle", "battery", "charger", "accessories", "water_damage", "brake_pads", "tyres",
              "drive_belt", "roadside_assistance")
WEAR_PARTS = {"brake_pads": "Brake pads and brake shoes", "tyres": "Tyres and valves",
              "drive_belt": "The Swift Pro drive belt"}
POLICY = {"doc_id": "warranty-v2", "version": "2.0", "effective_date": "2026-04-01",
          "applies": "Version 2 applies to every claim raised on or after 1 April 2026, including scooters bought in 2025."}
MODEL_NAMES = {"swift": "Swift", "swift_pro": "Swift Pro"}
_RANK = {"not_covered": 4, "expired": 3, "needs_review": 2, "conditional": 1, "covered": 0}


def fmt(d: date) -> str:
    return f"{d.day} {MONTHS[d.month - 1]} {d.year}"


def fmt_dt(dt: datetime) -> str:
    dt = dt.astimezone(IST)
    return f"{fmt(dt.date())} {dt:%H:%M}"


def add_years(d: date, years: int) -> date:
    try:
        return d.replace(year=d.year + years)
    except ValueError:  # 29 February
        return d.replace(year=d.year + years, day=28)


def add_months(d: date, months: int) -> date:
    m = d.month - 1 + months
    y, m = d.year + m // 12, m % 12 + 1
    for day in (d.day, 30, 29, 28):
        try:
            return date(y, m, day)
        except ValueError:
            continue
    raise ValueError(d)


def _version(v: str | None) -> tuple[int, ...]:
    try:
        return tuple(int(x) for x in str(v or "0").split("."))
    except ValueError:
        return (0,)


def _period(component: str, model: str) -> tuple[str, int, int | None]:
    """(term text, months, km limit)."""
    if component == "battery":
        return ("5 years or 50,000 km", 60, 50000) if model == "swift_pro" else ("3 years or 30,000 km", 36, 30000)
    if component == "charger":
        return ("1 year", 12, None)
    if component == "accessories":
        return ("6 months", 6, None)
    return ("3 years or 30,000 km", 36, 30000)


def _cover(component: str, vehicle: dict[str, Any], today: date) -> dict[str, Any]:
    model = vehicle["model"]
    term, months, km_limit = _period(component, model)
    start = date.fromisoformat(vehicle["sale_date"])
    basis = "first sale"
    if component == "charger" and (vehicle.get("charger") or {}).get("purchased"):
        start, basis = date.fromisoformat(vehicle["charger"]["purchased"]), "charger purchase"
    if component == "accessories":
        items = vehicle.get("accessories") or []
        if items:
            start = max(date.fromisoformat(a["purchased"]) for a in items)
            basis = "latest accessory purchase"
    end = add_months(start, months) - timedelta(days=1)
    odo = int(vehicle.get("odometer_km", 0))
    cover: dict[str, Any] = {"term": term, "basis": basis, "start_date": start.isoformat(), "end_date": end.isoformat(),
                             "days_left": max(0, (end - today).days)}
    if km_limit:
        cover.update({"km_limit": km_limit, "odometer_km": odo, "km_left": max(0, km_limit - odo)})
    by_time = today > end
    by_km = bool(km_limit) and odo >= km_limit
    cover["active"] = not (by_time or by_km)
    cover["ended_by"] = "time" if by_time else ("distance" if by_km else None)
    return cover


def evaluate(vehicle: dict[str, Any], component: str, now: datetime, events: list[dict[str, Any]],
             required_software: dict[str, Any]) -> dict[str, Any]:
    today = now.date()
    model = vehicle["model"]
    name = MODEL_NAMES[model]
    res: dict[str, Any] = {"vehicle_id": vehicle["vehicle_id"], "model": model, "component": component,
                           "as_of": today.isoformat(), "policy": POLICY, "status": "covered", "covered": True,
                           "summary": "", "cover": None, "conditions": [], "reasons": [], "warnings": [],
                           "next_steps": [], "citations": []}
    statuses: list[str] = []

    def cite(*ids: str) -> None:
        for i in ids:
            if i not in res["citations"]:
                res["citations"].append(i)

    # Commercial use and wear parts are outside this policy whatever the dates say.
    if vehicle.get("usage") == "commercial":
        statuses.append("not_covered")
        res["reasons"].append("This scooter is registered for commercial use (a delivery fleet). Rental, ride-hailing "
                              "and delivery scooters are covered by a separate fleet policy, not by this warranty.")
        res["next_steps"].append("Ask the fleet account manager or a service adviser about the fleet policy.")
        cite("warranty-v2#exclusions")
    if component in WEAR_PARTS:
        statuses.append("not_covered")
        if component == "drive_belt" and model == "swift":
            res["reasons"].append("The Swift has no drive belt; its hub motor drives the rear wheel.")
        else:
            res["reasons"].append(f"{WEAR_PARTS[component]} are wear parts and are not covered by the warranty, "
                                  "even while it runs; they are charged at price-list prices.")
        cite("warranty-v2#exclusions", "price-list-2026#warranty-work")

    if component not in WEAR_PARTS:
        cover_component = component if component in ("battery", "charger", "accessories") else "vehicle"
        cover = _cover(cover_component, vehicle, today)
        res["cover"] = cover
        cite("warranty-v2#coverage-periods")
        if component == "battery":
            cite("warranty-v2#battery-cover")
        if cover["active"]:
            res["reasons"].append(
                f"{_label(component, name)} cover is {cover['term']} from {cover['basis']} "
                f"({fmt(date.fromisoformat(cover['start_date']))}); it runs until {fmt(date.fromisoformat(cover['end_date']))}"
                + (f" or {cover['km_limit']:,} km (odometer {cover['odometer_km']:,} km)" if cover.get("km_limit") else "")
                + ", whichever comes first.")
        else:
            statuses.append("expired")
            if cover["ended_by"] == "distance":
                res["reasons"].append(f"{_label(component, name)} cover ({cover['term']}) has ended: the odometer reads "
                                      f"{cover['odometer_km']:,} km, past the {cover['km_limit']:,} km limit.")
            else:
                res["reasons"].append(f"{_label(component, name)} cover ({cover['term']} from {cover['basis']}) ended on "
                                      f"{fmt(date.fromisoformat(cover['end_date']))}.")
        _ownership(vehicle, res, statuses, cite)
        _upkeep(vehicle, today, required_software, res, statuses, cite)

    if component == "battery" and "expired" not in statuses:
        res["conditions"].append({"id": "state_of_health", "text": "A manufacturing defect is confirmed or the state "
                                  "of health is below 70% in a Pravah battery health check", "met": None,
                                  "detail": "Measured at a service centre (battery health check ₹299, free when it leads "
                                            "to an approved warranty repair)."})
    if component == "water_damage":
        _water(vehicle, now, events, res, statuses, cite)
    if component == "roadside_assistance" and res["cover"] and res["cover"]["active"]:
        res["reasons"].append("Pravah Assist call-outs within city limits (25 km by road of a Pravah service centre) "
                              "are free while the vehicle warranty runs, including towing to the nearest centre. "
                              "Outside city limits a call-out costs ₹499 plus ₹30 per km beyond; roadside puncture "
                              "repair costs ₹249.")
        cite("warranty-v2#roadside", "roadside-assistance#charges")

    status = max(statuses, key=_RANK.get) if statuses else "covered"
    if status == "covered" and any(c["met"] is None for c in res["conditions"]) and component == "water_damage":
        status = "conditional"
    res["status"] = status
    res["covered"] = {"covered": True, "not_covered": False, "expired": False}.get(status)
    res["summary"] = _summary(status, component, name, res)
    return res


def _label(component: str, name: str) -> str:
    return {"battery": f"{name} battery pack", "charger": "Portable charger", "accessories": "Genuine accessories",
            "water_damage": "Vehicle (water damage to the charging port, seals and battery connector)",
            "roadside_assistance": "Vehicle (free roadside call-outs)"}.get(component, f"{name} vehicle")


def _ownership(vehicle: dict[str, Any], res: dict[str, Any], statuses: list[str], cite: Any) -> None:
    own = vehicle.get("ownership") or {}
    if int(own.get("owner_number", 1)) < 2:
        return
    rc = date.fromisoformat(own["rc_transfer_date"])
    reg = own.get("transfer_registered_on")
    ok = bool(reg) and (date.fromisoformat(reg) - rc).days <= 30
    cite("warranty-v2#transfer")
    if ok:
        res["conditions"].append({"id": "transfer_registered", "text": "Transfer to the new owner registered within "
                                  "30 days of the change on the registration certificate", "met": True,
                                  "detail": f"Ownership changed on {fmt(rc)}; transfer registered on "
                                            f"{fmt(date.fromisoformat(reg))}."})
    elif own.get("pre_purchase_inspection_on"):
        res["conditions"].append({"id": "transfer_registered", "text": "Late transfer: pre-purchase inspection passed",
                                  "met": True, "detail": f"Inspection passed on "
                                                         f"{fmt(date.fromisoformat(own['pre_purchase_inspection_on']))}."})
    else:
        statuses.append("needs_review")
        when = f"on {fmt(date.fromisoformat(reg))}" if reg else "not yet"
        res["conditions"].append({"id": "transfer_registered", "text": "Transfer registered within 30 days, or a "
                                  "pre-purchase inspection passed", "met": False,
                                  "detail": f"Ownership changed on {fmt(rc)}; the transfer was registered {when}, more "
                                            "than 30 days later, and no pre-purchase inspection is recorded."})
        res["reasons"].append("The transfer was registered more than 30 days after the change of ownership, so the "
                              "remaining cover continues only after the scooter passes a pre-purchase inspection (₹599).")
        res["next_steps"].append("Book a pre-purchase inspection (service type pre_purchase_inspection, ₹599).")


def _upkeep(vehicle: dict[str, Any], today: date, required: dict[str, Any], res: dict[str, Any],
            statuses: list[str], cite: Any) -> None:
    due = vehicle.get("next_service_due") or {}
    if due:
        late_date = date.fromisoformat(due["date"]) + timedelta(days=30)
        late_km = int(due["odometer_km"]) + 500
        odo = int(vehicle.get("odometer_km", 0))
        if today > late_date or odo > late_km:
            statuses.append("needs_review")
            cite("warranty-v2#conditions")
            res["conditions"].append({"id": "service_on_time", "text": "Periodic services done within 30 days or 500 km "
                                      "of their due date", "met": False,
                                      "detail": f"The service due on {fmt(date.fromisoformat(due['date']))} or at "
                                                f"{int(due['odometer_km']):,} km has not been done."})
            res["warnings"].append("A periodic service is overdue. A service adviser decides how this affects a claim.")
            res["next_steps"].append("Book the overdue periodic service.")
    if required and _version(vehicle.get("software_version")) < _version(required["version"]) \
            and today > date.fromisoformat(required["install_by"]):
        statuses.append("needs_review")
        cite("warranty-v2#conditions", f"{required['bulletin']}#summary")
        res["conditions"].append({"id": "required_update", "text": "Required software updates installed within 30 days "
                                  "of release", "met": False,
                                  "detail": f"Vehicle software {required['version']} (Required, released "
                                            f"{fmt(date.fromisoformat(required['released']))}) was due by "
                                            f"{fmt(date.fromisoformat(required['install_by']))}; this scooter runs "
                                            f"{vehicle.get('software_version')}."})
        res["warnings"].append(f"Install vehicle software {required['version']} now; it is free, over the air or at "
                               "any service centre.")
        res["next_steps"].append(f"Install software {required['version']} (free).")


def _water(vehicle: dict[str, Any], now: datetime, events: list[dict[str, Any]], res: dict[str, Any],
           statuses: list[str], cite: Any) -> None:
    cite("warranty-v2#water-damage")
    e17 = [e for e in events if e.get("code") == "E-17"]
    open_events = [e for e in e17 if e.get("status") == "open"]
    res["history"] = [{"first_seen": e["first_seen"], "reported_at": e.get("reported_at"), "status": e["status"],
                       "outcome": e.get("outcome")} for e in e17 if e.get("status") != "open"]
    if not open_events:
        res["conditions"] += [
            {"id": "reported_within_48h", "text": "E-17 reported to Pravah within 48 hours of first appearing",
             "met": None, "detail": "No open E-17 event is recorded for this scooter."},
            {"id": "not_submerged", "text": "Not submerged above the floorboard", "met": None,
             "detail": "Checked at the inspection (water marks and the immersion log)."},
            {"id": "not_charged_with_e17", "text": "Not charged while E-17 was displayed", "met": None, "detail": ""}]
        res["reasons"].append("Water damage to the charging port, seals and battery connector is covered only when E-17 "
                              "was reported within 48 hours and the scooter was not submerged above the floorboard.")
        res["next_steps"].append("If E-17 appears: do not charge, move the scooter out of water, and report E-17 "
                                 "within 48 hours (Pravah app, Pravah Assist 1800 000 7728 or any centre).")
        statuses.append("conditional")
        return
    ev = open_events[-1]
    first = datetime.fromisoformat(ev["first_seen"])
    deadline = first + timedelta(hours=48)
    reported = datetime.fromisoformat(ev["reported_at"]) if ev.get("reported_at") else None
    info: dict[str, Any] = {"event_id": ev["event_id"], "first_seen": ev["first_seen"],
                            "report_deadline": deadline.isoformat(), "reported_at": ev.get("reported_at"),
                            "report_channel": ev.get("report_channel")}
    if reported:
        hours = round((reported - first).total_seconds() / 3600, 1)
        info["hours_to_report"] = hours
        met: bool | None = reported <= deadline
        detail = f"E-17 first appeared {fmt_dt(first)} and was reported {fmt_dt(reported)}, {hours:g} hours later."
    elif now <= deadline:
        left = round((deadline - now).total_seconds() / 3600, 1)
        info["hours_left_to_report"] = left
        met = None
        detail = (f"E-17 first appeared {fmt_dt(first)} and has not been reported yet. Report it before "
                  f"{fmt_dt(deadline)} ({left:g} hours left).")
        res["next_steps"].insert(0, f"Report E-17 now, before {fmt_dt(deadline)}: a water_ingress ticket with E-17 "
                                    "counts as the report.")
    else:
        met = False
        detail = (f"E-17 first appeared {fmt_dt(first)}; the 48-hour reporting window closed at {fmt_dt(deadline)} "
                  "and it has not been reported.")
    sub = ev.get("submerged_above_floorboard")
    charged = ev.get("charged_while_displayed")
    res["conditions"] += [
        {"id": "reported_within_48h", "text": "E-17 reported to Pravah within 48 hours of first appearing",
         "met": met, "detail": detail},
        {"id": "not_submerged", "text": "Not submerged above the floorboard",
         "met": None if sub is None else not sub,
         "detail": "Checked at the inspection (water marks and the immersion log)." if sub is None else
                   ("The inspection found water above the floorboard." if sub else
                    "The inspection found no water above the floorboard.")},
        {"id": "not_charged_with_e17", "text": "Not charged while E-17 was displayed",
         "met": None if charged is None else not charged,
         "detail": "The diagnostic log shows charging while E-17 was displayed." if charged else
                   "The diagnostic log shows no charging while E-17 was displayed."}]
    res["e17"] = info
    mets = [c["met"] for c in res["conditions"] if c["id"] in ("reported_within_48h", "not_submerged",
                                                                "not_charged_with_e17")]
    if any(m is False for m in mets):
        statuses.append("not_covered")
        res["reasons"].append("At least one condition of the E-17 water damage clause is not met, so water damage from "
                              "this event is not covered.")
    elif any(m is None for m in mets):
        statuses.append("conditional")
        res["reasons"].append("Water damage from this event is covered only if every condition below is met; the "
                              "service centre confirms at the inspection.")
        res["next_steps"].append("Do not charge the scooter. Book a warranty inspection; the centre inspects within "
                                 "3 working days and decides within 7 working days.")
        cite("warranty-v2#claims")
    else:
        res["reasons"].append("All conditions of the E-17 water damage clause are met for this event.")


def _summary(status: str, component: str, name: str, res: dict[str, Any]) -> str:
    label = _label(component, name)
    cover = res.get("cover") or {}
    end = fmt(date.fromisoformat(cover["end_date"])) if cover.get("end_date") else None
    if status == "covered":
        if component == "water_damage":
            return "Water damage from the open E-17 event meets every condition of the policy."
        return f"{label}: covered until {end}" + (f" or {cover['km_limit']:,} km" if cover.get("km_limit") else "") + "."
    if status == "expired":
        return f"{label}: cover has ended ({'distance limit reached' if cover.get('ended_by') == 'distance' else 'ended on ' + str(end)})."
    if status == "not_covered":
        return res["reasons"][-1] if res["reasons"] else f"{label}: not covered."
    if status == "needs_review":
        return f"{label}: within the cover period, but a condition of the policy is not met; a service adviser decides."
    return f"{label}: covered only if the conditions listed are met."
