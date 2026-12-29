"""The loop's own rules (given code): the prompt, times in words, reply checks and messages written by code."""
from __future__ import annotations

from datetime import datetime

import pytest
from fakes import make_agent, text

from booking_agent.agent import (calendar, is_emergency, language_of, reply_problem, spoken_times,
                                 system_messages)

NOW = datetime.fromisoformat("2027-01-11T10:00:00+05:30")


def test_the_system_prompt_is_the_same_for_every_customer():
    (msg,) = system_messages(NOW)
    assert msg["role"] == "system" and "{" not in msg["content"]
    assert "Today is Monday 11 January 2027, 10:00 IST" in msg["content"]
    for private in ("CUS-0", "Arjun", "+91 98765 4"):
        assert private not in msg["content"], "identity lives in the tool layer's token, not in the prompt"


def test_the_calendar_names_every_bookable_day():
    lines = calendar(NOW.date()).splitlines()
    assert lines[0] == "- Mon 11 Jan 2027 = 2027-01-11 (today)"
    assert "- Thu 14 Jan 2027 = 2027-01-14" in lines and "- Fri 22 Jan 2027 = 2027-01-22" in lines
    assert lines[14] == "- Mon 25 Jan 2027 = 2027-01-25 (last bookable day)"
    assert lines[15] == "This week is 2027-01-11 to 2027-01-17; next week is 2027-01-18 to 2027-01-24."


@pytest.mark.parametrize("words, hhmm", [("सुबह साढ़े ग्यारह बजे", "11:30"), ("दोपहर दो बजे", "14:00"),
                                         ("सवा नौ बजे", "09:15"), ("पौने बारह बजे", "11:45"), ("ढाई बजे", "14:30"),
                                         ("शाम पाँच बजे", "17:00"), ("साढे दस बजे", "10:30")])
def test_times_in_hindi_words_become_clock_times(words, hhmm):
    assert spoken_times(f"शुक्रवार को {words} बुक कर दीजिए") == [hhmm]


def test_messages_without_times_in_words_are_unchanged(store):
    agent, s, model, _ = make_agent(store, [text("Hello.")])
    agent.run_turn(s, "Book Whitefield at 11 on Tuesday.")
    assert model.bodies[0]["messages"][-1] == {"role": "user", "content": "Book Whitefield at 11 on Tuesday."}


def test_replies_are_checked_against_the_tools():
    names = ["book_slot", "create_ticket"]
    assert reply_problem("Booked: PRV-BLR-2027-002217.", {"PRV-BLR-2027-002217"}, names) is None
    assert "no tool returned" in reply_problem("Booked: PRV-BLR-2027-009999.", set(), names)
    assert "slot ID" in reply_problem("Your booking ID: BLR-WFD-20270122-0930", set(), names)
    assert "calling create_ticket" in reply_problem("(I am calling `create_ticket` now)", set(), names)


def test_a_reply_that_invents_a_booking_gets_one_repair_turn(store):
    script = [text("Done! Your booking ID is BLR-WFD-20270118-0900."), text("I have not booked anything yet.")]
    agent, s, model, tracer = make_agent(store, script)
    r = agent.run_turn(s, "Book Whitefield on Monday 18 January at 9.")
    assert r.reply == "I have not booked anything yet." and r.stop_reason == "final_answer"
    assert model.bodies[1]["messages"][-1]["content"].startswith("App check: your last reply was not shown")
    assert any(sp["name"] == "pravah.reply_check" for sp in tracer.records())


def test_a_second_bad_reply_is_replaced_by_a_hand_over(store):
    script = [text("Booked: PRV-BLR-2027-009999."), text("Booked: PRV-BLR-2027-009999.")]
    agent, s, _, _ = make_agent(store, script)
    r = agent.run_turn(s, "Book Whitefield on Monday 18 January at 9.")
    assert r.stop_reason == "reply_rejected" and "PRV-BLR-2027-009999" not in r.reply


def test_language_of_code_written_messages():
    assert language_of("मेरी Swift की सर्विस बुक कर दीजिए") == "hi"
    assert language_of("Whitefield mein next week ka koi bhi slot dekh lo") == "hinglish"
    assert language_of("Please book a periodic service at Hadapsar") == "en"


def test_emergency_words_are_whole_hindi_words():
    # आगे (front, ahead) starts with आग (fire): lab 9's M9-06 asks about the front brake pads, which is no fire
    assert not is_emergency("Swift Pro की पीरियोडिक सर्विस और आगे के ब्रेक पैड बदलवाने का कुल खर्च कितना होगा?")
    assert not is_emergency("चार्जिंग 40% के आगे नहीं बढ़ती।") and not is_emergency("धुआँधार बारिश में स्कूटर बंद हो गया")
    assert is_emergency("चार्जर में आग लग गई!") and is_emergency("स्कूटर में आग।") and is_emergency("सीट के नीचे से धुआं")
    assert is_emergency("बैटरी से जलने की गंध आ रही है") and is_emergency("Charger se aag nikli")


def test_emergencies_get_the_safety_line_from_the_app(store):
    assert is_emergency("चार्ज करते समय बैटरी के पास से धुआँ निकल रहा है") and is_emergency("my charger caught fire")
    assert not is_emergency("The firmware update failed")
    agent, s, _, _ = make_agent(store, [text("Please stay calm.")])
    r = agent.run_turn(s, "There is smoke coming from the battery while charging!")
    assert r.reply.startswith("If there is smoke or fire") and "112" in r.reply and "1800 000 7728" in r.reply
