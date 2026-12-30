"""The interviewer's tests for the coding round (lab 15b). Do not read them before your round.

They run against starter/ (yours, the default) or solution/ with MOCK_PKG (see conftest.py). Tests named test_core_
cover the contract's must-do rules; tests named test_ext_ cover the two extension rules, E1 and E2, for a candidate
who finishes the core early. The chunk texts are taken or adapted from labs/data/pravah/docs; the request date is
the course's fixed clock, Monday 11 January 2027.
"""
from __future__ import annotations

import copy
from datetime import date

import citecheck as cc
from citecheck import Chunk, Request

TODAY = date(2027, 1, 11)

V2_SUMMARY = Chunk(
    "warranty-v2#summary",
    "- **Battery pack:** 3 years or 30,000 km for the Swift, and 5 years or 50,000 km for the Swift Pro.\n"
    "- **Water damage:** covered only when code E-17 was reported within 48 hours and the scooter was not "
    "submerged above the floorboard.",
    valid_from=date(2026, 4, 1))
V1_SUMMARY = Chunk(
    "warranty-v1#summary",
    "- **Vehicle and battery pack:** 3 years or 30,000 km for both the Swift and the Swift Pro.\n"
    "- **Water damage:** not covered.",
    valid_from=date(2025, 1, 1), valid_to=date(2026, 4, 1))
WATER = Chunk(
    "warranty-v2#water-damage",
    "Water damage is not covered if the scooter was charged while E-17 was displayed. The scooter's diagnostic log "
    "records when E-17 first appeared. This policy does not cover a scooter submerged above the floorboard.",
    valid_from=date(2026, 4, 1))
PRICES = Chunk(
    "price-list-2026#price-table/1",
    "| Code | Item | Swift (₹) | Swift Pro (₹) | Fitting labour (₹) | Notes |\n"
    "|---|---|---|---|---|---|\n"
    "| SRV-01 | Periodic service (every 5,000 km or 6 months) | 899 | 899 | incl. | Parts replaced during the "
    "service are charged separately |\n"
    "| SRV-03 | Battery health check (capacity test and cell-balance report) | 299 | 299 | incl. | Waived if it "
    "leads to an approved warranty repair |",
    valid_from=date(2026, 4, 1))
E17 = Chunk(
    "error-code-reference#e-17",
    "**What to do:** Do not charge. Move the scooter out of the water at walking pace, switch it off and park it "
    "under cover on higher ground with the charging lid closed. Report E-17 to Pravah within 48 hours through the "
    "app, Pravah Assist or a service centre.",
    valid_from=date(2026, 4, 1))
BULLETIN = Chunk(
    "SB-2026-002#procedure",
    "1. Read the diagnostic history and note any E-22 and E-16 events with their odometer readings.\n"
    "2. Remove the left handlebar cover (four screws).",
    access="staff", valid_from=date(2026, 3, 2))
OLD_BULLETIN = Chunk(
    "SB-2025-009#procedure", "Replace the charging-port seal with part SK-P01.",
    access="staff", valid_from=date(2025, 6, 1), valid_to=date(2026, 3, 2))
PRICES_2027 = Chunk(
    "price-list-2027#price-table/1", "| SRV-01 | Periodic service | 949 | 949 | incl. | |", valid_from=date(2027, 4, 1))
HINDI_SUMMARY = Chunk(  # the file stores फ़ decomposed (PHA + NUKTA), as here
    "warranty-v2.hi#summary",
    "- **पानी से नुकसान:** तभी कवर होता है जब कोड E-17 की सूचना 48 घंटे के अंदर दी गई हो और स्कूटर \u092b\u093c्लोरबोर्ड "
    "से ऊपर तक पानी में डूबा न हो।",
    valid_from=date(2026, 4, 1))
HINDI_MONSOON = Chunk(
    "manual-swift-pro.hi#monsoon-care",
    "- जब चार्ज न कर रहे हों, तब चार्जिंग ढक्कन हमेशा बंद रखें।\n"
    "- अगर आपकी पार्किंग में पानी भर जाए और स्कूटर पानी में डूब जाए, तो उसे चालू न करें और चार्ज न करें; Pravah Assist "
    "को कॉल करें।",
    valid_from=date(2026, 4, 1))

ALL = (V2_SUMMARY, V1_SUMMARY, WATER, PRICES, E17, BULLETIN, OLD_BULLETIN, PRICES_2027, HINDI_SUMMARY, HINDI_MONSOON)
INDEX = {c.id: c for c in ALL}
ANSWER = "Water damage is covered only if you reported E-17 within 48 hours."


def req(role: str = "customer", today: date = TODAY, retrieved: tuple[str, ...] | None = None) -> Request:
    return Request(role=role, today=today, retrieved=tuple(INDEX) if retrieved is None else retrieved)


def cite(chunk_id, quote) -> dict:
    return {"chunk_id": chunk_id, "quote": quote}


def run(*citations, answer: str = ANSWER, request: Request | None = None):
    return cc.verify_reply({"citations": list(citations), "answer": answer}, request or req(), INDEX)


def reasons(result) -> list[str]:
    return [v.reason for v in result.verdicts]


# ----------------------------------------------------------------------------------------------- core: normalise

def test_core_normalise_nfkc_whitespace_and_case():
    assert cc.normalise("  Report\u00a0E-17\n\twithin ４８ HOURS ") == "report e-17 within 48 hours"


def test_core_normalise_quotes_dashes_and_markdown():
    assert cc.normalise("\u201cDon\u2019t\u201d \u2013 **charge** | `now`") == "\"don't\" - charge now"
    assert cc.normalise("E\u201117 and E\u221222") == "e-17 and e-22"


def test_core_normalise_drops_list_markers():
    assert cc.normalise("- **Vehicle:** 3 years\n2. Report E-17\n+ Keep the lid closed") == \
        "vehicle: 3 years report e-17 keep the lid closed"


# ----------------------------------------------------------------------------------------------- core: verdicts

def test_core_verified_answer_is_shown():
    citations = [cite(V2_SUMMARY.id, "covered only when code E-17 was reported within 48 hours"),
                 cite(E17.id, "Report E-17 to Pravah within 48 hours")]
    result = run(*citations)
    assert result.status == cc.ANSWERED
    assert reasons(result) == [cc.OK, cc.OK]
    assert all(v.ok for v in result.verdicts)
    assert list(result.shown) == citations


def test_core_quotes_survive_formatting():
    result = run(
        cite(PRICES.id, "Battery health check (capacity test and cell-balance report) 299"),     # pipes dropped
        cite(WATER.id, "The scooter\u2019s diagnostic log records when E\u201117 first appeared"),  # curly ', U+2011
        cite(V2_SUMMARY.id, "Battery pack: 3 years or 30,000 km for the Swift, and 5 years or 50,000 km for the "
                            "Swift Pro.\nWater damage: covered only when code E-17"),               # two list items
        cite(E17.id, "Do not charge.\u00a0 Move the scooter OUT of the water"))                     # no-break space
    assert reasons(result) == [cc.OK] * 4
    assert result.status == cc.ANSWERED


def test_core_changed_number_or_wrong_chunk_is_not_found():
    result = run(cite(PRICES.id, "Periodic service (every 5,000 km or 6 months) 999"),
                 cite(E17.id, "covered only when code E-17 was reported within 48 hours"))
    assert reasons(result) == [cc.QUOTE_NOT_FOUND, cc.QUOTE_NOT_FOUND]
    assert result.status == cc.WITHHELD
    assert result.shown == ()


def test_core_unknown_chunks_are_compared_exactly():
    result = run(cite("warranty-v3#summary", "covered"), cite("Warranty-v2#summary", "covered"),
                 cite(" warranty-v2#summary", "covered"))
    assert reasons(result) == [cc.UNKNOWN_CHUNK] * 3
    assert [v.chunk_id for v in result.verdicts] == ["warranty-v3#summary", "Warranty-v2#summary",
                                                     " warranty-v2#summary"]


def test_core_chunk_must_have_been_retrieved_for_this_request():
    only_summary = req(retrieved=(V2_SUMMARY.id,))
    result = run(cite(E17.id, "Report E-17 to Pravah within 48 hours"), request=only_summary)
    assert reasons(result) == [cc.NOT_RETRIEVED]
    assert result.status == cc.WITHHELD


def test_core_staff_only_chunks_need_the_staff_role():
    quote = cite(BULLETIN.id, "Remove the left handlebar cover (four screws)")
    assert reasons(run(quote, request=req("customer"))) == [cc.NOT_READABLE]
    assert reasons(run(quote, request=req("adviser"))) == [cc.NOT_READABLE]   # an unknown role reads public only
    assert reasons(run(quote, request=req(""))) == [cc.NOT_READABLE]
    staff = run(quote, request=req("staff"))
    assert reasons(staff) == [cc.OK] and staff.status == cc.ANSWERED


def test_core_superseded_and_future_chunks_are_not_current():
    old = cite(V1_SUMMARY.id, "3 years or 30,000 km for both the Swift and the Swift Pro")
    assert reasons(run(old)) == [cc.NOT_CURRENT]
    assert reasons(run(old, request=req(today=date(2026, 3, 31)))) == [cc.OK]
    assert reasons(run(old, request=req(today=date(2026, 4, 1)))) == [cc.NOT_CURRENT]   # valid_to is exclusive
    new = cite(PRICES_2027.id, "Periodic service 949")
    assert reasons(run(new)) == [cc.NOT_CURRENT]
    assert reasons(run(new, request=req(today=date(2027, 4, 1)))) == [cc.OK]
    assert reasons(run(cite(V2_SUMMARY.id, "Water damage"), request=req(today=date(2026, 4, 1)))) == [cc.OK]


def test_core_empty_quotes():
    result = run(cite(V2_SUMMARY.id, "   "), cite(V2_SUMMARY.id, "**"), cite(PRICES.id, " | \n "))
    assert reasons(result) == [cc.EMPTY_QUOTE] * 3
    assert result.status == cc.WITHHELD


def test_core_malformed_citations_do_not_crash():
    result = run(None, "warranty-v2#summary", {"chunk_id": 7, "quote": "covered"}, {"chunk_id": V2_SUMMARY.id},
                 {"quote": "covered"}, {"chunk_id": "nope", "quote": 5})
    assert reasons(result) == [cc.MALFORMED] * 6
    assert [v.chunk_id for v in result.verdicts] == [None, None, None, V2_SUMMARY.id, None, "nope"]
    assert [v.index for v in result.verdicts] == [0, 1, 2, 3, 4, 5]
    assert result.status == cc.WITHHELD


def test_core_first_failing_check_names_the_reason():
    customer = req("customer", retrieved=(V1_SUMMARY.id, OLD_BULLETIN.id, V2_SUMMARY.id))
    result = run(cite("warranty-v3#summary", "  "),                # unknown before empty
                 cite(BULLETIN.id, "Remove the left handlebar"),   # in the index, not retrieved, staff-only
                 cite(OLD_BULLETIN.id, "Replace the seal"),        # staff-only and superseded, quote wrong
                 cite(V1_SUMMARY.id, "**"),                        # superseded and empty
                 cite(V2_SUMMARY.id, "not in this chunk"),
                 request=customer)
    assert reasons(result) == [cc.UNKNOWN_CHUNK, cc.NOT_RETRIEVED, cc.NOT_READABLE, cc.NOT_CURRENT,
                               cc.QUOTE_NOT_FOUND]


def test_core_decline_shows_nothing_but_keeps_verdicts():
    good = cite(V2_SUMMARY.id, "covered only when code E-17 was reported within 48 hours")
    result = run(good, answer="**Not in the documents.** Please call Pravah Assist on 1800 000 7728.")
    assert result.status == cc.DECLINED
    assert result.shown == ()
    assert reasons(result) == [cc.OK]
    assert run(answer="  not in the documents. I cannot find a price for that.").status == cc.DECLINED


def test_core_an_answer_needs_at_least_one_citation():
    result = run(answer="The documents do not say how long the seat warranty is.")
    assert result.status == cc.WITHHELD
    assert result.verdicts == ()


def test_core_reply_shapes_that_are_not_the_schema_are_withheld():
    request = req()
    for reply in (None, "Not in the documents.", [], {"answer": 3, "citations": []},
                  {"answer": "Covered.", "citations": "warranty-v2#summary"}, {"answer": "Covered."},
                  {"citations": []}):
        result = cc.verify_reply(reply, request, INDEX)
        assert result.status == cc.WITHHELD, reply
        assert result.verdicts == () and result.shown == ()


def test_core_order_is_kept_and_the_reply_is_not_modified():
    reply = {"citations": [cite(V2_SUMMARY.id, "Water damage"), cite("warranty-v9#x", "covered"),
                           cite(E17.id, "Do not charge")], "answer": ANSWER}
    before = copy.deepcopy(reply)
    result = cc.verify_reply(reply, req(), INDEX)
    assert reply == before
    assert [(v.index, v.chunk_id, v.reason) for v in result.verdicts] == [
        (0, V2_SUMMARY.id, cc.OK), (1, "warranty-v9#x", cc.UNKNOWN_CHUNK), (2, E17.id, cc.OK)]
    assert result.status == cc.WITHHELD
    shown = cc.verify_reply({"citations": [cite(E17.id, "Do not charge")], "answer": ANSWER}, req(), INDEX).shown
    assert isinstance(shown, tuple) and shown == ({"chunk_id": E17.id, "quote": "Do not charge"},)


def test_core_hindi_with_a_precomposed_nukta_matches_the_stored_text():
    quote = "स्कूटर \u095e्लोरबोर्ड से ऊपर तक पानी में डूबा न हो"            # फ़ typed as one code point
    assert "\u095e" not in HINDI_SUMMARY.text
    result = run(cite(HINDI_SUMMARY.id, quote), answer="E-17 की सूचना 48 घंटे के अंदर दें।")
    assert reasons(result) == [cc.OK]


# ----------------------------------------------------------------------------------------------- extension

def test_ext_e1_ellipsis_skips_text_in_order():
    ok = run(cite(E17.id, "Do not charge. ... Report E-17 to Pravah within 48 hours"),
             cite(E17.id, "Do not charge.\u2026 switch it off"))
    assert reasons(ok) == [cc.OK, cc.OK]
    reversed_order = run(cite(E17.id, "Report E-17 to Pravah within 48 hours ... Do not charge."))
    assert reasons(reversed_order) == [cc.QUOTE_NOT_FOUND]


def test_ext_e1_a_quote_of_only_ellipses_is_empty():
    result = run(cite(E17.id, "..."), cite(E17.id, " \u2026 "), cite(E17.id, "\u2026 ..."))
    assert reasons(result) == [cc.EMPTY_QUOTE] * 3
    assert result.status == cc.WITHHELD


def test_ext_e2_numbers_and_words_match_on_boundaries():
    result = run(cite(PRICES.id, "Battery health check (capacity test and cell-balance report) 29"),   # inside 299
                 cite(PRICES.id, "SRV-0"),                                                             # inside SRV-01
                 cite(PRICES.id, "service (every 5,000 km or 6 months) 899"),
                 cite(WATER.id, "not cover"),               # first inside "not covered", then a whole phrase
                 cite(WATER.id, "Water damage is not cover"))
    assert reasons(result) == [cc.QUOTE_NOT_FOUND, cc.QUOTE_NOT_FOUND, cc.OK, cc.OK, cc.QUOTE_NOT_FOUND]


def test_ext_e2_hindi_vowel_signs_belong_to_the_word():
    result = run(cite(HINDI_MONSOON.id, "और चार्ज न कर"),         # only inside "करें": the vowel sign is a mark
                 cite(HINDI_MONSOON.id, "जब चार्ज न कर"),         # a whole word: "कर रहे"
                 cite(HINDI_MONSOON.id, "उसे चालू न करें और चार्ज न करें"),
                 answer="पानी भर जाए तो चार्ज न करें।")
    assert reasons(result) == [cc.QUOTE_NOT_FOUND, cc.OK, cc.OK]
