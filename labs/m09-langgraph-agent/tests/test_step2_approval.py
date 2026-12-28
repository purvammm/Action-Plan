"""Step 2: the approval card (booking.approval), through the real team graph with a scripted model."""
from fakes import call, plan

SLOT = "BLR-WFD-20270118-1030"
BOOK = {"slot_id": SLOT, "vehicle_id": "PRVSW25A0001234", "service_type": "periodic_service"}
FIND = {"centre": "BLR-WFD", "date_from": "2027-01-18", "date_to": "2027-01-18", "service_type": "periodic_service"}


def script(final="Booked: {book_slot.booking_id}."):
    return {"supervisor": [plan("booking_agent", booking="Book Arjun's periodic service at Whitefield")],
            "booking_agent": [call("lookup_vehicle", {}, "c0"), call("find_slots", FIND, "c1"), call("book_slot", BOOK, "c2"),
                              final]}


def test_a_booking_pauses_for_the_card_and_books_once_after_approval(world):
    session = world.session(script())
    out, cards = world.run_turn(session, "Book my Swift's periodic service at Whitefield on 18 January at 10:30.",
                                decisions=["approve"])
    assert len(cards) == 1
    card = cards[0]
    assert card["tool"] == "book_slot" and card["call_id"] == "c2"
    assert card["args"] == BOOK                       # validated and normalised by code, not the model's prose
    assert "Whitefield" in card["title"] and "10:30" in card["title"]
    assert len(world.bookings()) == 1
    assert out.value["reply"].startswith("Booked: PRV-BLR-2027-")


def test_nothing_is_written_before_the_decision(world):
    session = world.session(script())
    from langchain_core.messages import HumanMessage
    from pravah_graph.app import graph_run
    root = world.tracer.start("invoke_agent Pravah Mitra", "INTERNAL", None, {"pravah.turn": 1})
    out = graph_run(world.app, {"messages": [HumanMessage("Book it")], "turn": 1}, session, "t-pause", root, "start")
    assert out.interrupts and out.interrupts[0].value["tool"] == "book_slot"
    assert world.bookings() == []
    snapshot = world.app.get_state({"configurable": {"thread_id": "t-pause"}})
    assert snapshot.next == ("booking_agent",)
    assert [i.value["call_id"] for i in snapshot.interrupts] == ["c2"]


def test_a_declined_card_books_nothing_answers_every_call_and_says_so(world):
    session = world.session(script(final="Theek hai, I have not booked it."))
    out, cards = world.run_turn(session, "Book my periodic service at Whitefield on 18 January at 10:30.",
                                decisions=["deny"])
    assert len(cards) == 1 and world.bookings() == []
    history = out.value["booking_messages"]
    answered = {m.tool_call_id for m in history if m.type == "tool"}
    asked = {c["id"] for m in history if m.type == "ai" for c in m.tool_calls}
    assert asked <= answered                           # the history stays valid for the provider
    assert out.value["reply"].startswith("Nothing has been booked.")
    denied = [e for e in world.events() if e["type"] == "approval"]
    assert denied == [] or all(e["decision"] in ("approve", "deny") for e in denied)


def test_a_card_answer_outside_the_schema_is_refused_and_the_thread_stays_paused(world):
    import pydantic
    import pytest
    from langchain_core.messages import HumanMessage
    from langgraph.types import Command
    from pravah_graph.app import graph_run
    session = world.session(script())
    root = world.tracer.start("invoke_agent Pravah Mitra", "INTERNAL", None, {"pravah.turn": 1})
    graph_run(world.app, {"messages": [HumanMessage("Book it")], "turn": 1}, session, "t-schema", root, "start")
    with pytest.raises(pydantic.ValidationError):
        graph_run(world.app, Command(resume={"decision": "yes please"}), session, "t-schema", root, "resume")
    assert world.app.get_state({"configurable": {"thread_id": "t-schema"}}).next == ("booking_agent",)
    assert world.bookings() == []


def test_invalid_arguments_get_no_card_and_reach_the_model_as_an_error(world):
    bad = {**BOOK, "service_type": "full_makeover"}
    session = world.session({"supervisor": [plan("booking_agent")],
                             "booking_agent": [call("book_slot", bad, "c1"), "I could not book that service."]})
    out, cards = world.run_turn(session, "Book a full makeover.", decisions=["approve"])
    assert cards == [] and world.bookings() == []
    tool = [m for m in out.value["booking_messages"] if m.type == "tool"][0]
    assert '"invalid_argument"' in tool.content and "service_type" in tool.content


def test_the_customers_token_never_reaches_the_checkpoints(world):
    from pravah_api import demo_token
    session = world.session(script())
    world.run_turn(session, "Book it.", decisions=["approve"])
    blob = repr(list(world.saver.storage.items())) + repr(world.saver.writes)
    assert demo_token(world.customer) not in blob
