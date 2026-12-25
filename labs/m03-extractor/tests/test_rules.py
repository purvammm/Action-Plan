"""Policy rules in code (step 5) and the language detector: deterministic code around a non-deterministic core."""
from __future__ import annotations

from extractor.data import split
from extractor.rules import apply_rules, detect_language, own_text


def draft(L, **changes):
    """A model draft based on Arjun's periodic-service email (EM-027), with some fields changed."""
    return dict(L["EM-027"]["label"], **changes)


def test_step5_a_vehicle_id_decides_the_model(E, L):
    assert apply_rules(draft(L, scooter_model="swift_pro"), E["EM-027"])["scooter_model"] == "swift"
    assert apply_rules(draft(L, vehicle_id="prvsp25a0000871", scooter_model="unknown"), E["EM-027"])["scooter_model"] == "swift_pro"
    assert apply_rules(draft(L, vehicle_id="PRV123", scooter_model="unknown"), E["EM-027"])["scooter_model"] == "unknown"


def test_step5_e17_means_water_ingress_high_urgency_and_the_water_intent(E, L):
    d = apply_rules(draft(L, error_codes=["E-17"], water_ingress=False, urgency="normal", issue_category="warranty"),
                    E["EM-027"])
    assert (d["water_ingress"], d["urgency"], d["issue_category"]) == (True, "high", "water_ingress")
    roadside = apply_rules(draft(L, water_ingress=True, urgency="low", issue_category="roadside_assistance",
                                 human_reason="none"), E["EM-027"])
    assert roadside["issue_category"] == "roadside_assistance" and roadside["human_reason"] == "roadside_help"


def test_step5_needs_human_follows_human_reason(E, L):
    assert apply_rules(draft(L, human_reason="warranty_decision", needs_human=False), E["EM-027"])["needs_human"] is True
    assert apply_rules(draft(L, human_reason="none", needs_human=True), E["EM-027"])["needs_human"] is False


def test_critical_codes_make_a_safety_risk(E, L):
    d = apply_rules(draft(L, error_codes=["E-33"], urgency="normal"), E["EM-027"])
    assert (d["urgency"], d["human_reason"], d["needs_human"]) == ("critical", "safety_risk", True)


def test_a_complaint_gets_the_complaint_reason_unless_a_higher_one_applies(E, L):
    assert apply_rules(draft(L, issue_category="complaint", human_reason="none"), E["EM-027"])["human_reason"] == "complaint"
    two = apply_rules(draft(L, issue_category="complaint", human_reason="multiple_vehicles"), E["EM-027"])
    assert two["human_reason"] == "multiple_vehicles"


def test_rules_never_invent_a_value(E, L):
    empty = draft(L, customer_name=None, phone=None, email=None, vehicle_id=None, registration=None,
                  scooter_model="unknown", centre="unknown", error_codes=[], preferred_date=None)
    d = apply_rules(empty, E["EM-027"])
    assert all(d[k] == empty[k] for k in empty if k not in ("language", "needs_human"))


def test_rules_leave_every_dev_label_unchanged(E, L):
    """The gold labels follow the contract, so correct rules must not change any of them."""
    changed = [i for i in split("dev") if apply_rules(L[i]["label"], E[i]) != L[i]["label"]]
    assert not changed, f"rules changed the gold label of {changed}"


def test_language_detector_on_dev_emails(E, L):
    wrong = [(i, detect_language(E[i]["body"]), L[i]["label"]["language"]) for i in split("dev")
             if detect_language(E[i]["body"]) != L[i]["label"]["language"]]
    assert not wrong, f"detected, expected: {wrong}"


def test_forwarded_text_is_not_the_senders_language(E):
    assert "Rohan beta" not in own_text(E["EM-007"]["body"]) and detect_language(E["EM-007"]["body"]) == "en"
    reply = "Haan ji, kal subah aa jaunga, slot theek hai.\n\nOn Tue, 7 Jul 2026, Pravah wrote:\n> Your visit is booked."
    assert own_text(reply).strip() == "Haan ji, kal subah aa jaunga, slot theek hai." and detect_language(reply) == "hinglish"
