"""Step 1: idempotency keys rebuilt from durable state (guards.idempotency_key)."""
import re

from pravah_graph.guards import idempotency_key

CALL = {"id": "call_7", "name": "book_slot",
        "args": {"slot_id": "BLR-WFD-20270119-1300", "vehicle_id": "PRVSW25A0001234", "service_type": "periodic_service"}}


def test_the_same_approved_call_always_gives_the_same_key():
    assert idempotency_key("conv-M9-12-CUS-0006", CALL) == idempotency_key("conv-M9-12-CUS-0006", dict(CALL))


def test_the_key_has_the_apis_format_and_no_secret():
    key = idempotency_key("conv-M9-12-CUS-0006", CALL)
    assert re.fullmatch(r"apv-[0-9a-f]{24}", key)
    assert "CUS" not in key and "PRV" not in key


def test_argument_order_does_not_matter():
    shuffled = {**CALL, "args": dict(reversed(list(CALL["args"].items())))}
    assert idempotency_key("t", shuffled) == idempotency_key("t", CALL)


def test_another_slot_call_or_thread_gives_another_key():
    base = idempotency_key("t", CALL)
    assert idempotency_key("t", {**CALL, "args": {**CALL["args"], "slot_id": "BLR-WFD-20270119-1500"}}) != base
    assert idempotency_key("t", {**CALL, "id": "call_8"}) != base
    assert idempotency_key("t2", CALL) != base
    assert idempotency_key("t", {**CALL, "name": "cancel_booking"}) != base


def test_the_key_is_known_values():
    # A regression pin: the recorded runs' book_slot keys depend on exactly this construction.
    assert idempotency_key("t", CALL) == "apv-" + __import__("hashlib").sha256(
        __import__("json").dumps(["t", "call_7", "book_slot", CALL["args"]], sort_keys=True,
                                 ensure_ascii=False).encode()).hexdigest()[:24]
