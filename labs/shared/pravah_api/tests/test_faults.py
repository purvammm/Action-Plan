import threading

import pytest

from pravah_api import ApiError, ApiTimeout
from pravah_api.errors import UNHELPFUL_MESSAGE

SLOT = "BLR-WFD-20270118-1030"


def test_per_call_faults(arjun):
    with pytest.raises(ApiError) as e:
        arjun.find_slots("BLR-WFD", fault="rate_limit")
    assert (e.value.status, e.value.retry_after_s, e.value.retryable) == (429, 2, True)
    with pytest.raises(ApiError) as e:
        arjun.find_slots("BLR-WFD", fault="server_error")
    assert e.value.status == 500 and e.value.hint
    with pytest.raises(ApiError) as e:
        arjun.find_slots("BLR-WFD", fault="unhelpful")
    assert e.value.to_dict() == {"error": {"status": 400, "code": "bad_request", "message": UNHELPFUL_MESSAGE}}
    with pytest.raises(ApiError):
        arjun.find_slots("BLR-WFD", fault="no_such_fault")


def test_timeout_before_write_books_nothing(store, arjun):
    with pytest.raises(ApiTimeout):
        arjun.book_slot(SLOT, "PRVSW25A0001234", "periodic_service", "arjun-timeout-1", fault="timeout")
    assert not [b for b in store.bookings(customer_id="CUS-0002") if b["slot_id"] == SLOT]


def test_timeout_after_write_and_a_retry_with_the_same_key(store, arjun):
    with pytest.raises(ApiTimeout):
        arjun.book_slot(SLOT, "PRVSW25A0001234", "periodic_service", "arjun-retry-1", fault="timeout_after_write")
    retry = arjun.book_slot(SLOT, "PRVSW25A0001234", "periodic_service", "arjun-retry-1")
    assert retry["idempotent_replay"] is True
    assert len([b for b in store.bookings(customer_id="CUS-0002") if b["slot_id"] == SLOT]) == 1
    naive = arjun.book_slot(SLOT, "PRVSW25A0001234", "periodic_service", "arjun-retry-2")   # a new key books again
    assert naive["warnings"] and len([b for b in store.bookings(customer_id="CUS-0002") if b["slot_id"] == SLOT]) == 2


def test_fault_rules_times_skip_and_match(store, arjun):
    store.set_faults([{"op": "find_slots", "fault": "rate_limit", "times": 2, "skip": 1, "match": {"centre": "BLR-WFD"}}])
    assert arjun.find_slots("BLR-WFD")["centre"] == "BLR-WFD"               # skipped
    for _ in range(2):
        with pytest.raises(ApiError):
            arjun.find_slots("BLR-WFD")
    assert arjun.find_slots("BLR-WFD")                                        # rule used up
    assert arjun.find_slots("BLR-HSR")                                        # never matched
    assert [(r["seen"], r["fired"]) for r in store.faults()] == [(4, 2)]


def test_unhelpful_rule_without_limit_makes_every_call_fail(store, arjun):
    store.set_faults([{"op": "find_slots", "fault": "unhelpful", "times": None}])
    for _ in range(5):
        with pytest.raises(ApiError) as e:
            arjun.find_slots("BLR-WFD", "2027-01-18", "2027-01-18")
        assert e.value.message == UNHELPFUL_MESSAGE
    assert sum(1 for a in store.audit() if a["fault"] == "unhelpful") == 5


def test_error_style_unhelpful_hides_real_causes(store, arjun):
    store.set_settings(error_style="unhelpful")
    with pytest.raises(ApiError) as e:
        arjun.find_slots("Whitefield")
    assert e.value.unhelpful and e.value.hint is None and "Whitefield" not in e.value.message
    with pytest.raises(ApiError) as e:
        arjun.get_booking("PRV-PNQ-2027-004512")
    assert e.value.status == 403                                              # authorisation errors stay clear
    assert store.audit()[0]["error_code"] == "bad_request"


def test_slot_taken_simulates_losing_a_race(store, arjun):
    store.set_faults([{"op": "book_slot", "fault": "slot_taken"}])
    with pytest.raises(ApiError) as e:
        arjun.book_slot(SLOT, "PRVSW25A0001234", "periodic_service", "arjun-race-1")
    assert e.value.code == "slot_full" and e.value.details["alternatives"]
    assert not any(s["slot_id"] == SLOT for s in arjun.find_slots("BLR-WFD", "2027-01-18", "2027-01-18")["slots"])


def test_two_concurrent_bookings_for_the_last_place(store, as_):
    slot = "PNQ-BNR-20270112-1630"                                            # one place left in the rush
    clients = [as_(store, "CUS-0005"), as_(store, "CUS-0013")]
    vehicles = ["PRVSP25A0000519", "PRVSW25A0004386"]
    results: list = []

    def go(i):
        try:
            results.append(clients[i].book_slot(slot, vehicles[i], "periodic_service", f"race-key-{i:04d}")["booking_id"])
        except ApiError as exc:
            results.append(exc.code)

    threads = [threading.Thread(target=go, args=(i,)) for i in range(2)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert sorted(r.startswith("PRV-") for r in results) == [False, True]
    assert "slot_full" in results


def test_audit_log_records_every_call(store, arjun):
    arjun.find_slots("BLR-WFD", "2027-01-18", "2027-01-18")
    with pytest.raises(ApiError):
        arjun.get_booking("PRV-PNQ-2027-004512")
    a = store.audit()
    assert [(x["op"], x["ok"], x["status"]) for x in a] == [("find_slots", True, 200), ("get_booking", False, 403)]
    assert a[0]["principal"] == {"kind": "customer", "id": "CUS-0002"} and a[0]["at"] == "2027-01-11T10:00:00+05:30"
