"""The checkpoint itself: the failing trace replays exactly, the rehearsal build really is broken in the ways the
module says, the reference fix replays and passes, and the probes the grader uses tell the two apart."""
import json

import pytest

from checkpoint import env
from checkpoint.grade import guard_probe, schema_probe, wrapper_probe
from checkpoint.harness import load_agent, run_conversation, scenarios, spans
from checkpoint.model import Calls
from checkpoint.replay import replay
from checkpoint.testing import failing_events


def run(pkg, sid):
    sc = next(s for s in scenarios("solution") if s["id"] == sid)
    return run_conversation(sc, load_agent(pkg), Calls(live=False))


def test_the_failing_trace_replays_exactly_from_the_recordings():
    r = run("broken", "M9-27")
    assert r["events"] == failing_events()
    assert (r["model_calls"], r["find_slots"], r["tickets"], r["bookings"]) == (14, 10, 0, 0)
    assert not r["passed"]


def test_the_rehearsal_build_hides_errors_and_cannot_stop_a_loop():
    broken = load_agent("broken")
    ok, why = wrapper_probe(broken)
    assert not ok and "Invalid request. Please try again." in why
    assert not schema_probe(broken)[0]
    run_ = __import__("checkpoint.testing", fromlist=["scripted_run"]).scripted_run(broken, "M9-27")
    assert run_["scripted_replies_used"] == 14 and run_["stops"] == ["final_answer"]
    assert not guard_probe(broken)[0]


def test_the_reference_fix_passes_all_three_from_the_recordings():
    for sid in ("M9-27", "M9-30", "M9-27R"):
        r = run("solution", sid)
        assert r["passed"], (sid, r["failures"])
        assert r["find_slots"] == 1 and r["max_model_calls_in_a_turn"] <= 6


def test_the_probes_pass_on_the_reference_fix():
    fix = load_agent("solution")
    for probe in (wrapper_probe, schema_probe, guard_probe):
        ok, why = probe(fix)
        assert ok, (probe.__name__, why)


def test_the_replay_shows_what_the_wrapper_threw_away():
    rows = {r["tool"]: r for r in replay(failing_events(), "CUS-0003")}
    assert [s["code"] for s in rows["lookup_vehicle"]["replay"]] == ["invalid_registration"]
    assert [s.get("code") for s in rows["find_slots"]["replay"]] == ["unknown_centre", "invalid_date",
                                                                       "invalid_service_type"]
    assert rows["find_slots"]["call"] == 4 and rows["find_slots"]["repeated"] == 10
    assert rows["find_slots"]["replay"][0]["hint"].startswith("Did you mean HYD-KDP (Kondapur)?")


def test_spans_keep_lab_7s_shape_and_the_stored_trace_matches():
    stored = [json.loads(line) for line in (env.FAILING / "M9-27.spans.jsonl").read_text(encoding="utf-8").splitlines()]
    rebuilt = spans(run("broken", "M9-27"), "before: the rehearsal build")
    assert rebuilt == stored
    for s in stored:
        assert set(s) >= {"trace_id", "span_id", "parent_span_id", "name", "kind", "start_time", "end_time",
                          "duration_ms", "status", "attributes", "content"}
    chats = [s for s in stored if s["name"].startswith("chat ")]
    assert len(chats) == 14 and all(s["attributes"]["gen_ai.operation.name"] == "chat" for s in chats)
    assert "+91 98765 40003" not in json.dumps(stored)


def test_the_prompt_library_shows_the_same_text():
    import re

    import yaml
    library = env.LAB.parents[1] / "src" / "content" / "prompts" / "m09.yaml"
    if not library.exists():
        return                                         # the course app's download has no src/
    entries = {p["id"]: p for p in yaml.safe_load(library.read_text(encoding="utf-8"))["prompts"]}
    for pid, pkg in (("checkpoint-booking.v0", "broken"), ("checkpoint-booking.v1", "solution")):
        raw = (env.package_dir(pkg) / "booking" / "prompt.md").read_text(encoding="utf-8")
        assert entries[pid]["template"].strip() == re.match(r"---\n.*?\n---\n(.*)", raw, re.S).group(1).strip(), pid


@pytest.mark.parametrize("pkg", ["starter", "solution"])
def test_every_package_keeps_the_names_the_harness_uses(pkg):
    agent = load_agent(pkg)
    assert callable(agent.tools.call_tool) and callable(agent.graph.build) and agent.tools.TOOLS
