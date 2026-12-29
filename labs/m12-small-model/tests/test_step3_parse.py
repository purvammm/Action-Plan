"""Step 3: reading a model's reply (evaluate.parse_output). The same parser serves both systems."""
from pravah_router import evaluate as E

GOOD = '{"centre":"unknown","error_codes":["E-06"],"issue_category":"charging_problem","urgency":"normal","human_reason":"none"}'


def test_compact_json():
    fields, ok = E.parse_output(GOOD)
    assert ok and fields["issue_category"] == "charging_problem" and fields["error_codes"] == ["E-06"]


def test_text_around_json_and_pretty_printing():
    fields, ok = E.parse_output('Here is the JSON:\n{\n  "centre": "BLR-HSR",\n  "error_codes": [],\n'
                                '  "issue_category": "book_service"\n}\nDone.')
    assert ok and fields == {"centre": "BLR-HSR", "error_codes": [], "issue_category": "book_service"}


def test_cut_off_reply_is_salvaged_but_not_valid():
    fields, ok = E.parse_output('{"centre":"unknown","error_codes":[],"issue_category":"warranty","urgency":"no')
    assert not ok
    assert fields == {"centre": "unknown", "error_codes": [], "issue_category": "warranty"}


def test_no_json_at_all():
    assert E.parse_output("I think this is a warranty question.") == ({}, False)
    assert E.parse_output("[1, 2, 3]") == ({}, False)


def test_never_raises_and_first_value_wins():
    fields, ok = E.parse_output('{"issue_category": "complaint", "issue_category": broken')
    assert not ok and fields == {"issue_category": "complaint"}
