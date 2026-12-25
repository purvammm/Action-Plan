import pytest


def w(store, as_, cid, vid, component):
    return as_(store, cid).check_warranty(vid, component)


@pytest.mark.parametrize("cid,vid,component,status,needle", [
    ("CUS-0001", "PRVSP25A0000871", "battery", "covered", "17 March 2030"),     # Swift Pro: 5 years or 50,000 km
    ("CUS-0001", "PRVSP25A0000871", "vehicle", "covered", "17 March 2028"),
    ("CUS-0002", "PRVSW25A0001234", "battery", "covered", "19 December 2028"),  # Swift: 3 years or 30,000 km
    ("CUS-0002", "PRVSW25A0001234", "charger", "expired", "19 December 2026"),
    ("CUS-0015", "PRVSW25A0001377", "charger", "covered", "27 June 2027"),
    ("CUS-0013", "PRVSW25A0004386", "accessories", "covered", "30 January 2027"),
    ("CUS-0023", "PRVSW25A0001861", "battery", "expired", "31,420 km"),         # ended by distance
    ("CUS-0002", "PRVSW25A0001234", "brake_pads", "not_covered", "wear parts"),
    ("CUS-0034", "PRVSW25A0004501", "battery", "not_covered", "fleet policy"),
    ("CUS-0026", "PRVSW25A0002055", "battery", "needs_review", "₹599"),         # late transfer
    ("CUS-0025", "PRVSP25A0001520", "battery", "covered", "28 August 2030"),    # transfer registered in time
    ("CUS-0033", "PRVSP25A0003012", "battery", "needs_review", "3.3.0"),        # Required update missing
    ("CUS-0016", "PRVSW25A0002618", "vehicle", "needs_review", "overdue"),
    ("CUS-0002", "PRVSW25A0001234", "roadside_assistance", "covered", "₹499"),
])
def test_cover_rules(store, as_, cid, vid, component, status, needle):
    res = w(store, as_, cid, vid, component)
    assert res["status"] == status, res
    assert needle in str(res), res
    assert res["policy"]["doc_id"] == "warranty-v2"


def test_e17_unreported_within_window_is_conditional_with_a_deadline(store, as_):
    res = w(store, as_, "CUS-0003", "PRVSP25A0002210", "water_damage")
    assert res["status"] == "conditional" and res["covered"] is None
    assert res["e17"]["report_deadline"] == "2027-01-12T19:40:00+05:30"
    assert res["e17"]["hours_left_to_report"] == 33.7
    assert "Report E-17 now" in res["next_steps"][0]


def test_e17_late_report_is_not_covered(store, as_):
    res = w(store, as_, "CUS-0024", "PRVSW25A0000412", "water_damage")
    assert res["status"] == "not_covered" and res["covered"] is False
    assert any(c["id"] == "reported_within_48h" and c["met"] is False for c in res["conditions"])


def test_e17_reported_in_time_waits_for_the_inspection(store, as_):
    res = w(store, as_, "CUS-0007", "PRVSP25A0001978", "water_damage")
    met = {c["id"]: c["met"] for c in res["conditions"]}
    assert res["status"] == "conditional" and met == {"reported_within_48h": True, "not_submerged": None,
                                                      "not_charged_with_e17": True}


def test_closed_claims_appear_as_history(store, as_):
    for cid, vid, word in (("CUS-0017", "PRVSW25A0000736", "charging"), ("CUS-0028", "PRVSW25A0001745", "submerged"),
                           ("CUS-0030", "PRVSW25A0002291", "48-hour")):
        res = w(store, as_, cid, vid, "water_damage")
        assert res["status"] == "conditional"
        assert res["history"][0]["status"] == "rejected" and word in res["history"][0]["outcome"]


def test_clock_moves_change_the_answer(store, as_):
    store.set_clock("2027-01-13T09:00:00+05:30")    # Farhan's 48 hours have passed without a report
    res = w(store, as_, "CUS-0003", "PRVSP25A0002210", "water_damage")
    assert res["status"] == "not_covered"
