"""The reference candidate's own tests, as they would be handed in at minute 25: the two agreed examples, then one
test per edge case, each written before the code that handles it. Compare them with yours after the round."""
from datetime import date

from citecheck import (ANSWERED, DECLINED, EMPTY_QUOTE, MALFORMED, NOT_CURRENT, NOT_READABLE, NOT_RETRIEVED,
                       QUOTE_NOT_FOUND, UNKNOWN_CHUNK, WITHHELD, Chunk, Request, normalise, verify_reply)

TODAY = date(2027, 1, 11)
SUMMARY = Chunk(
    "warranty-v2#summary",
    "- **Water damage:** covered only when code E-17 was reported within 48 hours and the scooter was not "
    "submerged above the floorboard.",
    valid_from=date(2026, 4, 1))
OLD = Chunk("warranty-v1#summary", "- **Water damage:** not covered.", valid_from=date(2025, 1, 1),
            valid_to=date(2026, 4, 1))
STAFF = Chunk("SB-2026-002#procedure", "2. Remove the left handlebar cover (four screws).", access="staff")
INDEX = {c.id: c for c in (SUMMARY, OLD, STAFF)}
CUSTOMER = Request(role="customer", today=TODAY, retrieved=tuple(INDEX))
GOOD = {"chunk_id": SUMMARY.id, "quote": "covered only when code E-17 was reported within 48 hours"}


def reasons(*citations, request=CUSTOMER, answer="Covered if reported within 48 hours."):
    return [v.reason for v in verify_reply({"citations": list(citations), "answer": answer}, request, INDEX).verdicts]


def test_example_1_a_copied_quote_is_shown():
    result = verify_reply({"citations": [GOOD], "answer": "Covered if reported within 48 hours."}, CUSTOMER, INDEX)
    assert result.status == ANSWERED and [v.reason for v in result.verdicts] == ["ok"]
    assert result.shown == (GOOD,)


def test_example_2_a_changed_number_is_withheld():
    result = verify_reply({"citations": [{"chunk_id": SUMMARY.id, "quote": "reported within 72 hours"}],
                           "answer": "Report E-17 within 72 hours."}, CUSTOMER, INDEX)
    assert result.status == WITHHELD and result.verdicts[0].reason == QUOTE_NOT_FOUND


def test_formatting_never_decides_a_match():
    assert normalise("- **Water\u00a0damage:**\n covered\u2011only") == "water damage: covered-only"
    assert reasons({"chunk_id": SUMMARY.id, "quote": "Water damage: COVERED only when code E\u201117"}) == ["ok"]


def test_each_reason_in_contract_order():
    assert reasons({"chunk_id": "nope", "quote": 5}, {"chunk_id": "nope", "quote": "x"},
                   {"chunk_id": STAFF.id, "quote": "Remove the left handlebar cover"},
                   {"chunk_id": OLD.id, "quote": "not covered"}, {"chunk_id": SUMMARY.id, "quote": " ** "}) == \
        [MALFORMED, UNKNOWN_CHUNK, NOT_READABLE, NOT_CURRENT, EMPTY_QUOTE]
    only_old = Request(role="staff", today=TODAY, retrieved=(OLD.id,))
    assert reasons(GOOD, request=only_old) == [NOT_RETRIEVED]
    assert reasons({"chunk_id": STAFF.id, "quote": "Remove the left handlebar cover"},
                   request=Request("staff", TODAY, tuple(INDEX))) == ["ok"]


def test_decline_and_missing_citations():
    declined = verify_reply({"citations": [GOOD], "answer": "Not in the documents. Call Pravah Assist."}, CUSTOMER,
                            INDEX)
    assert declined.status == DECLINED and declined.shown == ()
    assert verify_reply({"citations": [], "answer": "Covered."}, CUSTOMER, INDEX).status == WITHHELD


def test_whatever_the_model_sends_it_does_not_raise():
    for reply in (None, [], {"answer": "x"}, {"answer": None, "citations": []}, {"answer": "x", "citations": [None]}):
        assert verify_reply(reply, CUSTOMER, INDEX).status == WITHHELD


def test_extension_ellipsis_and_boundaries():
    assert reasons({"chunk_id": SUMMARY.id, "quote": "covered only \u2026 within 48 hours"}) == ["ok"]
    assert reasons({"chunk_id": SUMMARY.id, "quote": "within 48 hours ... covered only"}) == [QUOTE_NOT_FOUND]
    assert reasons({"chunk_id": SUMMARY.id, "quote": "within 4"}) == [QUOTE_NOT_FOUND]     # inside "48"
