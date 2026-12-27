"""Step 5: every citation checked in code, and the status decided in code (answer.verify_citations,
answer.decide_status). Lesson 5.5."""
from __future__ import annotations

CHUNKS = {
    "warranty-v2#claims": "Report a fault within **30 days** of noticing it:\n\n- in the Pravah app\n"
                          "- to Pravah Assist on 1800 000 7728",
    "price-list-2026#price-table/1": "| Code | Item | Swift (₹) | Swift Pro (₹) | Fitting labour (₹) | Notes |\n"
                                     "|---|---|---|---|---|---|\n| BRK-01 | Front brake pads (set) | 650 | 750 | 150 | |",
}


def test_step5a_exact_and_formatting_insensitive_quotes():
    from mitra import answer
    checks = answer.verify_citations([
        {"chunk_id": "warranty-v2#claims", "quote": "Report a fault within **30 days** of noticing it"},
        {"chunk_id": "warranty-v2#claims", "quote": "report a fault within 30 days of noticing it"},
        {"chunk_id": "price-list-2026#price-table/1", "quote": "BRK-01 | Front brake pads (set) | 650 | 750 | 150"},
        {"chunk_id": "warranty-v2#claims", "quote": "in the Pravah app to Pravah Assist on 1800 000 7728"},
    ], CHUNKS)
    assert checks == [True, True, True, True], "emphasis, case, table pipes, list markers and line breaks are formatting"


def test_step5a_failing_citations():
    from mitra import answer
    checks = answer.verify_citations([
        {"chunk_id": "warranty-v2#claims", "quote": "Report a fault within 15 days"},           # not in the chunk
        {"chunk_id": "warranty-v1#claims", "quote": "Report a fault within"},                   # chunk not retrieved
        {"chunk_id": "warranty-v2#claims", "quote": "   "},                                     # empty quote
        {"chunk_id": "warranty-v2#claims", "quote": "Report a fault ... noticing it"},          # skipped words
        {"chunk_id": "price-list-2026#price-table/1", "quote": "Front brake pads (set) | 750 | 150"},  # joined cells
    ], CHUNKS)
    assert checks == [False, False, False, False, False]


def test_step5a_one_result_per_citation_in_order():
    from mitra import answer
    assert answer.verify_citations([], CHUNKS) == []
    cites = [{"chunk_id": "warranty-v2#claims", "quote": "30 days"}, {"chunk_id": "x#y", "quote": "30 days"}]
    assert answer.verify_citations(cites, CHUNKS) == [True, False]


def test_step5b_status_decided_in_code():
    from mitra import answer
    assert answer.decide_status("The cover lasts 3 years.", [True, True]) == "answered"
    assert answer.decide_status("The cover lasts 3 years.", [True, False]) == "unsupported", \
        "one failing quote is enough to withhold the answer"
    assert answer.decide_status("The cover lasts 3 years.", []) == "unsupported", "an answer needs a citation"
    assert answer.decide_status("Not in the documents. They cover service prices.", []) == "not_in_documents"
    assert answer.decide_status("  not in the documents. They cover service prices.", [False]) == \
        "not_in_documents", "a decline is a decline, whatever it attached"
    assert answer.decide_status("The documents do not say; it is not in the documents.", []) == "unsupported", \
        "only an answer that begins with the phrase is a decline"
