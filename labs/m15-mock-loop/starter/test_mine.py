"""Your own tests for the coding round. They are part of your answer: leave them in when you hand in.

Start from the two examples you agreed with the interviewer in the first three minutes (below), then add one test
per edge case before you write the code for it. Run them from the lab folder:

    MOCK_PKG=starter uv run pytest -q starter/test_mine.py          (PowerShell: $env:MOCK_PKG = "starter" first)

`./verify.sh --round` runs these and the interviewer's tests together and counts both.
"""
from datetime import date

from citecheck import ANSWERED, QUOTE_NOT_FOUND, WITHHELD, Chunk, Request, verify_reply

TODAY = date(2027, 1, 11)
SUMMARY = Chunk(
    "warranty-v2#summary",
    "- **Water damage:** covered only when code E-17 was reported within 48 hours and the scooter was not "
    "submerged above the floorboard.",
    valid_from=date(2026, 4, 1))
INDEX = {SUMMARY.id: SUMMARY}
CUSTOMER = Request(role="customer", today=TODAY, retrieved=(SUMMARY.id,))


def test_example_1_a_copied_quote_is_shown():
    reply = {"citations": [{"chunk_id": SUMMARY.id, "quote": "covered only when code E-17 was reported within 48 hours"}],
             "answer": "Water damage is covered only if you reported E-17 within 48 hours."}
    result = verify_reply(reply, CUSTOMER, INDEX)
    assert result.status == ANSWERED
    assert [v.reason for v in result.verdicts] == ["ok"]


def test_example_2_a_changed_number_is_withheld():
    reply = {"citations": [{"chunk_id": SUMMARY.id, "quote": "reported within 72 hours"}],
             "answer": "Report E-17 within 72 hours."}
    result = verify_reply(reply, CUSTOMER, INDEX)
    assert result.status == WITHHELD
    assert result.verdicts[0].reason == QUOTE_NOT_FOUND
