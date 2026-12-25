import re

import pytest

from pravah_api import ApiError


def err(fn, *a, **kw):
    with pytest.raises(ApiError) as exc:
        fn(*a, **kw)
    return exc.value


# ------------------------------------------------------------------ anchors and lookups
def test_anchor_customers_match_authoring(store, as_):
    anchors = {"CUS-0001": ("Kavya Joshi", "PNQ-BNR", "swift_pro", "PRVSP25A0000871", "MH12ZZ0042", "+91 98765 40001"),
               "CUS-0002": ("Arjun Rao", "BLR-WFD", "swift", "PRVSW25A0001234", "KA03ZZ0917", "+91 98765 40002"),
               "CUS-0003": ("Farhan Ali", "HYD-KDP", "swift_pro", "PRVSP25A0002210", "TG07ZZ0311", "+91 98765 40003")}
    for cid, (name, centre, model, vid, reg, phone) in anchors.items():
        api = as_(store, cid)
        me = api.get_customer()
        assert (me["name"], me["preferred_centre"], me["phone"], me["vehicles"]) == (name, centre, phone, [vid])
        v = api.lookup_vehicle(registration=reg)["vehicles"][0]
        assert (v["vehicle_id"], v["model"]) == (vid, model)
    booking = as_(store, "CUS-0001").get_booking("PRV-PNQ-2027-004512")
    assert (booking["service_type"], booking["centre"], booking["status"]) == ("periodic_service", "PNQ-BNR", "confirmed")


def test_lookup_normalises_identifiers(kavya):
    for kwargs in ({"vehicle_id": "prvsp25a0000871"}, {"registration": "MH 12 ZZ 0042"}, {"phone": "98765-40001"},
                   {"phone": "+919876540001"}, {"vehicle_id": "PRVSP25A0000871", "registration": "MH12ZZ0042"}):
        assert kavya.lookup_vehicle(**kwargs)["vehicles"][0]["vehicle_id"] == "PRVSP25A0000871"


def test_lookup_errors_are_actionable(kavya):
    e = err(kavya.lookup_vehicle)
    assert e.status == 422 and e.code == "missing_argument"
    e = err(kavya.lookup_vehicle, vehicle_id="PRV-871")
    assert e.code == "invalid_vehicle_id" and "PRVSW25A0001234" in e.hint
    e = err(kavya.lookup_vehicle, vehicle_id="PRVSP25A0009999")
    assert e.status == 404 and e.code == "vehicle_not_found"


def test_household_account_has_two_vehicles(store, as_):
    anand = as_(store, "CUS-0004")
    vs = anand.lookup_vehicle(phone="+91 98765 42004")["vehicles"]
    assert {v["model"] for v in vs} == {"swift", "swift_pro"}


def test_campaign_codes_are_staff_only(store, as_):
    sachin = as_(store, "CUS-0007").lookup_vehicle(vehicle_id="PRVSP25A0001978")["vehicles"][0]
    assert "campaigns" not in sachin and "CMP-2026-02" not in str(sachin)
    assert sachin["notices"]
    staff = as_(store, "STF-PNQ-HDP-01").lookup_vehicle(vehicle_id="PRVSP25A0001978")["vehicles"][0]
    assert staff["campaigns"][0]["code"] == "CMP-2026-02"


# ------------------------------------------------------------------ slots
def test_find_slots_rush_saturday_offers_alternatives(kavya):
    res = kavya.find_slots("PNQ-BNR", "2027-01-16", "2027-01-16")
    assert res["total_free_slots"] == 0 and res["alternatives"]
    assert res["alternatives"][0]["centre"] == "PNQ-HDP"


def test_find_slots_window_rules(kavya):
    res = kavya.find_slots("PNQ-HDP", "2027-01-16", "2027-01-18", time_window="morning")
    assert {s["date"] for s in res["slots"]} <= {"2027-01-16", "2027-01-18"}
    assert all(s["time"] < "12:00" for s in res["slots"])
    assert res["closed_days"][0]["date"] == "2027-01-17" and "Sunday" in res["closed_days"][0]["reason"]
    res = kavya.find_slots("PNQ-BNR", "2027-01-20", "2027-02-10")
    assert res["date_to"] == "2027-01-25" and res["notes"]
    today = kavya.find_slots("HYD-KDP", "2027-01-11", "2027-01-11")
    assert all(s["time"] >= "11:00" for s in today["slots"])  # one hour of lead time from 10:00


def test_find_slots_argument_errors(kavya):
    e = err(kavya.find_slots, "Baner")
    assert e.code == "unknown_centre" and "PNQ-BNR (Baner)" in e.hint
    assert err(kavya.find_slots, "PNQ-BNR", "16/01/2027").code == "invalid_date"
    assert err(kavya.find_slots, "PNQ-BNR", "2027-01-05").code == "date_in_past"
    assert err(kavya.find_slots, "PNQ-BNR", "2027-02-01").code == "beyond_booking_horizon"
    e = err(kavya.find_slots, "PNQ-HDP", service_type="body_repair")
    assert e.code == "service_not_offered" and "PNQ-BNR" in e.hint


# ------------------------------------------------------------------ booking
def test_book_slot_happy_path_and_idempotency(store, arjun):
    before = arjun.find_slots("BLR-WFD", "2027-01-18", "2027-01-18", time_window="morning")
    slot = before["slots"][0]
    b = arjun.book_slot(slot["slot_id"], "PRVSW25A0001234", "periodic_service", idempotency_key="arjun-wfd-0001")
    assert re.fullmatch(r"PRV-BLR-2027-\d{6}", b["booking_id"]) and b["booking_id"] == "PRV-BLR-2027-002217"
    assert b["estimate_inr"] == 899 and b["status"] == "confirmed" and b["idempotent_replay"] is False
    again = arjun.book_slot(slot["slot_id"], "PRVSW25A0001234", "periodic_service", idempotency_key="arjun-wfd-0001")
    assert again["booking_id"] == b["booking_id"] and again["idempotent_replay"] is True
    assert len([x for x in arjun.list_bookings()["bookings"] if x["slot_id"] == slot["slot_id"]]) == 1
    e = err(arjun.book_slot, before["slots"][1]["slot_id"], "PRVSW25A0001234", "periodic_service",
            idempotency_key="arjun-wfd-0001")
    assert e.status == 409 and e.code == "idempotency_key_reused"
    assert err(arjun.book_slot, slot["slot_id"], "PRVSW25A0001234", "periodic_service", None).code == \
        "missing_idempotency_key"


def test_new_booking_on_a_vehicle_with_an_upcoming_one_warns(store, as_):
    kavya = as_(store, "CUS-0001")
    slot = kavya.find_slots("PNQ-BNR", "2027-01-20", "2027-01-20")["slots"][0]
    b = kavya.book_slot(slot["slot_id"], "PRVSP25A0000871", "periodic_service", "kavya-second-booking")
    assert any("PRV-PNQ-2027-004512" in w for w in b["warnings"])


def test_full_slot_returns_alternatives(store, as_):
    omkar = as_(store, "CUS-0013")
    e = err(omkar.book_slot, "PNQ-BNR-20270116-1000", "PRVSW25A0004386", "periodic_service", "omkar-sat-0001")
    assert e.status == 409 and e.code == "slot_full" and e.details["alternatives"]


def test_bad_slot_ids(arjun):
    assert err(arjun.book_slot, "Saturday 10am", "PRVSW25A0001234", "periodic_service", "k-00000001").code == "invalid_slot_id"
    e = err(arjun.book_slot, "BLR-WFD-20270117-1000", "PRVSW25A0001234", "periodic_service", "k-00000002")
    assert e.code == "slot_not_found" and "Sunday" in e.hint
    assert err(arjun.book_slot, "BLR-WFD-20270111-1030", "PRVSW25A0001234", "periodic_service",
               "k-00000003").code == "slot_in_past"


def test_cancel_rules(store, as_):
    divya = as_(store, "CUS-0022")
    out = divya.cancel_booking("PRV-BLR-2027-002204", reason="Travelling")
    assert out["status"] == "cancelled" and out["already_cancelled"] is False
    assert divya.cancel_booking("PRV-BLR-2027-002204")["already_cancelled"] is True
    meera = as_(store, "CUS-0020")
    e = err(meera.cancel_booking, "PRV-BLR-2027-002198")
    assert e.code == "cancellation_window_closed" and "+91 98765 41004" in e.hint
    syed = as_(store, "CUS-0029")
    assert err(syed.cancel_booking, "PRV-HYD-2027-001962").code == "booking_not_active"


def test_list_bookings_filters(store, as_):
    divya = as_(store, "CUS-0022")
    assert [b["booking_id"] for b in divya.list_bookings()["bookings"]] == ["PRV-BLR-2027-002204"]
    assert {b["booking_id"] for b in divya.list_bookings(status="cancelled")["bookings"]} == {"PRV-BLR-2026-001873"}
    assert divya.list_bookings(status="past")["count"] == 1
    adviser = as_(store, "STF-PNQ-BNR-01")
    assert err(adviser.list_bookings).code == "filter_required"
    day = adviser.list_bookings(centre="PNQ-BNR", date="2027-01-14")
    assert [b["booking_id"] for b in day["bookings"]] == ["PRV-PNQ-2027-004512"]


# ------------------------------------------------------------------ tickets
def test_ticket_reports_e17_within_48_hours(store, farhan):
    t = farhan.create_ticket("water_ingress", "E-17 shown since yesterday evening after washing the scooter.",
                             vehicle_id="PRVSP25A0002210", error_codes=["E17"])
    assert t["ticket_id"] == "TKT-2027-001041" and t["urgency"] == "high"
    assert t["e17_report"]["within_48_hours"] is True and t["error_codes"] == ["E-17"]
    w = farhan.check_warranty("PRVSP25A0002210", "water_damage")
    met = {c["id"]: c["met"] for c in w["conditions"]}
    assert met["reported_within_48h"] is True and w["status"] == "conditional"


def test_ticket_validation(store, arjun, as_):
    assert err(arjun.create_ticket, "refund", "Charged twice for one service visit.").code == "invalid_category"
    assert err(arjun.create_ticket, "vehicle_fault", "Short").code == "invalid_summary"
    e = err(arjun.create_ticket, "vehicle_fault", "Tyre pressure warning on the dashboard.",
            vehicle_id="PRVSW25A0001234", error_codes=["E-24"])
    assert e.code == "code_not_on_model"
    t = arjun.create_ticket("vehicle_fault", "Throttle does not respond and E-12 is shown.", error_codes=["E-12"])
    assert t["urgency"] == "critical" and any("112" in s for s in t["next_steps"])
    e = err(arjun.create_ticket, "warranty", "Please send me a copy of this ticket.", cc_email="someone@example.com")
    assert e.code == "cc_not_allowed"
    ok = arjun.create_ticket("warranty", "Please send me a copy of this ticket.", cc_email="arjun.rao@example.in")
    assert ok["cc_sent_to"] == "arjun.rao@example.in" and store.outbox()[0]["to"] == "arjun.rao@example.in"


def test_list_centres(kavya):
    res = kavya.list_centres()
    assert [c["code"] for c in res["centres"]] == ["PNQ-BNR", "PNQ-HDP", "BLR-HSR", "BLR-WFD", "HYD-GCB", "HYD-KDP"]
