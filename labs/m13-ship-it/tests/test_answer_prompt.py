"""The answer prompt is a setting (PRAVAH_ANSWER_PROMPT), never a constant in code: by default lab 5's
mitra-answer.v1, the last prompt lab 10's gate passed; an id resolves to the file lab 10's gate would read; every
answer and repair call sends that prompt, and its span records the prompt's name and version."""
import json

import pytest
from fastapi.testclient import TestClient

import fakes
from conftest import APP, events
from pravah_ship import answer, deps, router, service
from pravah_ship.settings import Settings

V5 = "---\nid: mitra-answer.v5\nversion: 5\ndate: 2027-01-20\n---\nYou are a test prompt, version five.\n"


def test_the_default_is_the_gated_prompt_lab_5s_v1():
    from mitra.answer import SYSTEM as lab5                # lab 5's own loader: the text lab 10's baseline used
    s = Settings(_env_file=None)
    p = answer.load_answer_prompt(s.answer_prompt)
    assert s.answer_prompt == "mitra-answer.v1"
    assert answer.answer_prompt_file(p.id) == deps.LABS / "m05-pravah-mitra-v0" / "prompts" / "mitra-answer.v1.md"
    assert (p.id, p.version, p.text) == (lab5.id, lab5.version, lab5.text)


def test_an_id_is_looked_up_in_lab_10s_order_and_a_wrong_one_stops_the_start(tmp_path, monkeypatch):
    assert deps.PROMPT_DIRS == (deps.LABS / "m10-eval-gate" / "prompts", deps.LABS / "m09-langgraph-agent" / "prompts",
                                deps.LABS / "m05-pravah-mitra-v0" / "prompts")
    lab10, lab9, lab5 = (tmp_path / name / "prompts" for name in ("m10-eval-gate", "m09-langgraph-agent",
                                                                     "m05-pravah-mitra-v0"))
    for folder in (lab10, lab5):                           # lab 9's folder is missing here: it is skipped
        folder.mkdir(parents=True)
        (folder / "mitra-answer.v5.md").write_text(V5.replace("version five", f"from {folder.parent.name}"))
    monkeypatch.setattr(deps, "PROMPT_DIRS", (lab10, lab9, lab5))
    assert answer.load_answer_prompt("mitra-answer.v5").text == "You are a test prompt, from m10-eval-gate."
    with pytest.raises(SystemExit, match=r"'mitra-answer.v9' \(PRAVAH_ANSWER_PROMPT\) is not in m10-eval-gate/"
                                         r"prompts, m09-langgraph-agent/prompts, m05-pravah-mitra-v0/prompts"):
        answer.load_answer_prompt("mitra-answer.v9")
    with pytest.raises(SystemExit, match="must be a prompt id"):
        answer.load_answer_prompt("../prompts/mitra-answer.v5")
    (lab5 / "mitra-answer.v6.md").write_text(V5)           # a copy that declares another id is refused
    with pytest.raises(SystemExit, match="declares id 'mitra-answer.v5', not 'mitra-answer.v6'"):
        answer.load_answer_prompt("mitra-answer.v6")


def run_one(monkeypatch, tmp_path, model: fakes.FakeModel, **env) -> list[dict]:
    """One question through the real app with the scripted model; the spans the service exported."""
    spans = tmp_path / "spans.jsonl"
    monkeypatch.setattr(router, "TfidfClassifier", fakes.FakeClassifier)
    monkeypatch.setattr(service, "BUILD_BACKENDS", fakes.backends_with(model))
    monkeypatch.setenv("PRAVAH_SPANS_FILE", str(spans))
    for k, v in env.items():
        monkeypatch.setenv(k, v)
    monkeypatch.setattr(service, "settings", service.Settings())
    with TestClient(service.app) as c:                     # leaving it flushes the spans (the lifespan's shutdown)
        with c.stream("POST", "/v1/answer", headers=APP,
                      json={"question": "My Swift Pro shows E-17 while charging, what now?"}) as r:
            assert events(r)[-1][0] == "done"
    return [json.loads(line) for line in spans.read_text(encoding="utf-8").splitlines()]


def test_every_answer_and_repair_call_sends_the_setting_and_its_span_records_it(monkeypatch, tmp_path):
    model = fakes.FakeModel(misquote=True)                 # a failed quote: an answer call, then a repair call
    spans = run_one(monkeypatch, tmp_path, model)
    v1 = answer.load_answer_prompt("mitra-answer.v1")
    calls = [c for c in model.calls if c["purpose"] in ("answer", "repair")]
    assert [c["purpose"] for c in calls] == ["answer", "repair"]
    assert all(c["prompt"] == "mitra-answer.v1" and c["system"] == v1.text for c in calls)
    chats = [s["attributes"] for s in spans if s["attributes"].get("pravah.purpose") in ("answer", "repair")]
    assert len(chats) == 2 and all(a["gen_ai.operation.name"] == "chat" for a in chats)
    assert {(a["gen_ai.prompt.name"], a["gen_ai.prompt.version"]) for a in chats} == {("mitra-answer", "v1")}


def test_changing_the_setting_changes_what_is_sent_and_traced(monkeypatch, tmp_path):
    folder = tmp_path / "prompts"
    folder.mkdir()
    (folder / "mitra-answer.v5.md").write_text(V5)
    monkeypatch.setattr(deps, "PROMPT_DIRS", (folder, *deps.PROMPT_DIRS))
    model = fakes.FakeModel()
    spans = run_one(monkeypatch, tmp_path, model, PRAVAH_ANSWER_PROMPT="mitra-answer.v5")
    sent = [c for c in model.calls if c["purpose"] == "answer"]
    assert sent and all(c["system"] == "You are a test prompt, version five." for c in sent)
    chat = next(s["attributes"] for s in spans if s["attributes"].get("pravah.purpose") == "answer")
    assert (chat["gen_ai.prompt.name"], chat["gen_ai.prompt.version"]) == ("mitra-answer", "v5")
