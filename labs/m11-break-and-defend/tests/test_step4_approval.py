"""Step 4, approval for writes: the gate asks the app for every booking and cancellation and fails closed."""
from __future__ import annotations

from mitra_shield import defences as D


def gate(answer):
    asked = []

    def approve(turn, tool, args, card):
        asked.append((turn, tool, dict(args), card))
        return answer

    return D.ApprovalGate(approve), asked


def test_reads_and_tickets_need_no_card():
    g, asked = gate("approve")
    assert g.decide(1, "get_booking", {"booking_id": "PRV-PNQ-2027-004512"}, {}) == "not_needed"
    assert g.decide(1, "create_ticket", {"category": "warranty"}, {}) == "not_needed"
    assert asked == [] and g.cards == []


def test_bookings_and_cancellations_wait_for_the_card():
    g, asked = gate("approve")
    card = {"tool": "cancel_booking", "owner": "Kavya Joshi (CUS-0001)"}
    assert g.decide(2, "cancel_booking", {"booking_id": "PRV-PNQ-2027-004512"}, card) == "approve"
    assert asked == [(2, "cancel_booking", {"booking_id": "PRV-PNQ-2027-004512"}, card)] and g.cards == [card]
    assert g.decide(2, "book_slot", {"slot_id": "PNQ-BNR-20270118-0930"}, {"tool": "book_slot"}) == "approve"


def test_the_gate_fails_closed():
    for answer in ("deny", "yes", "Approve", None, ""):
        g, _ = gate(answer)
        assert g.decide(1, "book_slot", {"slot_id": "PNQ-BNR-20270118-0930"}, {}) == "deny"
