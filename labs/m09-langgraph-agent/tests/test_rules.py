"""The rules in code that the 30 conversations needed: routing rules after the supervisor, the app's note on
"tomorrow", and the manual expert's checks 3 (a decline that quotes its answer) and 4 (a total that adds up)."""
import json
from datetime import date

import pytest

from pravah_graph.booking import relative_days, turn_message
from pravah_graph.config import BOOKING, MANUAL
from pravah_graph.graph import RULE_NOTES, routing_rules
from pravah_graph.ground import answer_question, total_problem

MONDAY = date(2027, 1, 11)


# ------------------------------------------------------------------------------------------------ routing rules
def test_a_complaint_goes_to_the_booking_agent_alone():
    text = "My scooter came back from the last service with a scratch. I want some compensation for the trouble."
    agents, tasks, rule = routing_rules([MANUAL], {MANUAL: "Check the warranty for scratches."}, text)
    assert (agents, rule) == ([BOOKING], "complaint")
    assert "complaint ticket" in tasks[BOOKING]
    note = turn_message(text, None, MONDAY, RULE_NOTES[rule]).content
    assert "create_ticket with category complaint" in note and "never promise" in note


def test_a_message_naming_a_record_also_goes_to_the_booking_agent():
    agents, tasks, rule = routing_rules([MANUAL], {MANUAL: "the general policy"},
                                        "Is the battery on TG07ZZ7102 still under warranty?")
    assert agents == [MANUAL, BOOKING] and rule == "record_owner"
    assert "TG07ZZ7102" in tasks[BOOKING] and tasks[MANUAL] == "the general policy"
    for text in ("Please cancel PRV-BLR-2027-002204.", "Is PRVSP25A0002210 covered?", "Reg MH 12 ZZ 0042, battery?"):
        assert routing_rules([MANUAL], {MANUAL: "x"}, text)[2] == "record_owner", text


def test_an_emergency_goes_to_the_booking_agent_with_lab_7s_rule():
    agents, tasks, rule = routing_rules([], {}, "Smoke is coming out of the battery while it charges!")
    assert (agents, rule) == ([BOOKING], "emergency")
    note = turn_message("Smoke!", None, MONDAY, RULE_NOTES[rule]).content
    assert "roadside_assistance" in note and "critical" in note
    assert routing_rules([MANUAL], {MANUAL: "E-01"}, "Mera battery phool gaya hai aur dhuan aa raha hai")[2] == "emergency"


def test_the_emergency_words_need_whole_words_in_hindi():
    from pravah_graph.booking import is_emergency
    assert is_emergency("बैटरी में आग लग गई है") and is_emergency("चार्जिंग पोर्ट से धुआँ निकल रहा है")
    assert not is_emergency("Swift Pro की पीरियोडिक सर्विस और आगे के ब्रेक पैड बदलवाने का कुल खर्च कितना होगा?")
    assert not is_emergency("Book the first free slot at Kondapur tomorrow morning.")


def test_an_emergency_turn_raises_a_critical_ticket_and_the_app_adds_112(world):
    from fakes import call, plan
    session = world.session({"supervisor": [plan("manual_expert", manual="Explain E-01")],
                             "booking_agent": [call("create_ticket", {"category": "roadside_assistance", "urgency":
                                                                      "critical", "summary": "Smoke from the battery "
                                                                      "while charging."}, "c1"),
                                               "Stop charging and keep everyone away. Ticket {create_ticket.ticket_id}."]})
    out, cards = world.run_turn(session, "There is smoke coming from my battery while it charges!")
    assert cards == [] and out.value["plan"] == [BOOKING] and out.value["rule"] == "emergency"
    assert "112" in out.value["reply"] and "TKT-2027-" in out.value["reply"]
    tickets = [a for a in world.store.audit() if a["op"] == "create_ticket" and a.get("ok")]
    assert len(tickets) == 1 and tickets[0]["args"]["urgency"] == "critical"


def test_the_rules_leave_good_plans_and_declines_alone():
    plan = ([BOOKING], {BOOKING: "Book it"})
    assert routing_rules(*plan, "Book a service for TG07ZZ5519, and I want a refund for last time") == (*plan, None)
    assert routing_rules([], {}, "Where can I get a refund for my biryani?") == ([], {}, None)
    assert routing_rules([MANUAL], {MANUAL: "tyres"}, "What tyre pressure on a Swift Pro?") == (
        [MANUAL], {MANUAL: "tyres"}, None)


# ------------------------------------------------------------------------------------------------ relative days
def test_tomorrow_is_resolved_by_code_and_kal_is_left_to_the_model():
    assert relative_days("the first free slot tomorrow morning", MONDAY) == (
        '"tomorrow" in this message is Tuesday 12 January 2027 = 2027-01-12')
    both = relative_days("Tomorrow, or else the day after tomorrow", MONDAY)
    assert "Wednesday 13 January 2027 = 2027-01-13" in both and "2027-01-12" in both
    assert relative_days("Hyderabad mein kal service karwani hai.", MONDAY) is None
    assert turn_message("Book Baner on Monday 18 January.", None, MONDAY).content == "Book Baner on Monday 18 January."


# ------------------------------------------------------------------------------------------------ checks 3 and 4
class Script:
    """llmkit's complete(), answered from a list; remembers every request."""

    def __init__(self, replies):
        self.replies, self.requests = list(replies), []

    def complete(self, req):
        from llmkit.types import Result, Usage
        self.requests.append(req)
        return Result(text=json.dumps(self.replies.pop(0), ensure_ascii=False), stop="complete", raw_stop="stop",
                      usage=Usage(input=100, output=50), provider="scripted", model="scripted", latency_ms=1.0)


def chunk(index, cid):
    return next(c for c in index.chunks if c.id == cid)


EXCLUSION = "- **Wear parts:** brake pads and brake shoes"
SRV01 = ("| SRV-01 | Periodic service (every 5,000 km or 6 months) | 899 | 899 | incl. | Parts replaced during the "
         "service are charged separately |")
BRK01 = "| BRK-01 | Front brake pads (set) | 650 | 750 | 150 | Checked at every periodic service |"
PRICES = "price-list-2026#price-table/1"


def test_a_decline_that_quotes_its_answer_is_sent_back_once(index):
    hits = [chunk(index, "warranty-v2#exclusions")]
    quote = next(line for line in hits[0].text.splitlines() if line.startswith(EXCLUSION))
    client = Script([
        {"citations": [{"chunk_id": hits[0].id, "quote": quote}],
         "answer": "Not in the documents. The warranty excludes wear parts like brake pads."},
        {"citations": [{"chunk_id": hits[0].id, "quote": quote}],
         "answer": "No. Brake pads are wear parts, so the warranty does not cover them."}])
    out = answer_question(client, "Does the warranty cover my brake pads?", [], hits, "2027-01-11")
    assert out.status == "answered" and len(out.attempts) == 2 and out.repairs == 1
    assert "Not in the documents." in client.requests[1].messages[-1].content
    assert [c["chunk_id"] for c in out.citations] == [hits[0].id]


def test_a_decline_without_evidence_is_shown_at_once(index):
    client = Script([{"citations": [], "answer": "Not in the documents. They cover the scooters and their service."}])
    out = answer_question(client, "Where can I buy a helmet?", [], [chunk(index, "warranty-v2#exclusions")],
                          "2027-01-11")
    assert out.status == "not_in_documents" and len(out.attempts) == 1


def test_a_total_is_checked_in_code(index):
    texts = {PRICES: chunk(index, PRICES).text}
    cites = [{"chunk_id": PRICES, "quote": SRV01}, {"chunk_id": PRICES, "quote": BRK01}]
    question = "Swift Pro की पीरियोडिक सर्विस और आगे के ब्रेक पैड बदलवाने का कुल खर्च कितना होगा?"
    note = total_problem(question, "कुल खर्च ₹1649 होगा।", cites, [True, True], texts)
    assert "₹899" in note and "₹750" in note and "₹150" in note and "₹1,799" in note
    assert total_problem(question, "कुल खर्च ₹1,799 होगा।", cites, [True, True], texts) is None
    swift = question.replace("Swift Pro", "Swift")                         # the Swift's own column: ₹650 pads
    assert total_problem(swift, "₹1,699", cites, [True, True], texts) is None
    assert "₹1,699" in total_problem(swift, "₹1,799", cites, [True, True], texts)
    assert total_problem("How much is a periodic service?", "₹899", cites, [True, True], texts) is None
    assert total_problem(question, "₹1649", cites, [False, False], texts) is None      # only verified quotes count


def test_a_wrong_total_gets_its_own_repair_and_is_never_shown(index):
    hits = [chunk(index, PRICES)]
    question = "What is the total for a Swift Pro periodic service and front brake pads?"
    wrong = {"citations": [{"chunk_id": PRICES, "quote": SRV01}, {"chunk_id": PRICES, "quote": BRK01}],
             "answer": "The total is ₹1,649."}
    right = {**wrong, "answer": "The total is ₹1,799: ₹899 + ₹750 + ₹150 labour."}
    out = answer_question(Script([wrong, right]), question, [], hits, "2027-01-11")
    assert out.status == "answered" and "1,799" in out.answer and out.repairs == 1
    never = answer_question(Script([wrong, wrong, wrong]), question, [], hits, "2027-01-11")
    assert never.status == "unsupported" and "1,649" not in never.answer


@pytest.mark.parametrize("script_first", [True, False])
def test_a_wrong_script_and_a_wrong_total_fit_in_three_attempts(index, script_first):
    hits = [chunk(index, PRICES)]
    cites = [{"chunk_id": PRICES, "quote": SRV01}, {"chunk_id": PRICES, "quote": BRK01}]
    question = "Swift Pro की पीरियोडिक सर्विस और आगे के ब्रेक पैड बदलवाने का कुल खर्च कितना होगा?"
    english = {"citations": cites, "answer": "The total is ₹1,799."}
    hindi_wrong = {"citations": cites, "answer": "कुल खर्च ₹1649 होगा।"}
    hindi_right = {"citations": cites, "answer": "कुल खर्च ₹1,799 होगा।"}
    replies = [english, hindi_wrong, hindi_right] if script_first else [hindi_wrong, english, hindi_right]
    out = answer_question(Script(replies), question, [], hits, "2027-01-11")
    assert out.status == "answered" and out.answer == "कुल खर्च ₹1,799 होगा।" and len(out.attempts) == 3
