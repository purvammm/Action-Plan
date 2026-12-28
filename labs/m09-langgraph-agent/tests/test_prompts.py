"""The versioned prompts: front matter, the variables the code fills in, and the course's prompt library."""
import re
from pathlib import Path

import yaml

from pravah_graph import config
from pravah_graph.session import load_prompt

LAB = Path(__file__).resolve().parents[1]
LIBRARY = LAB.parents[1] / "src" / "content" / "prompts" / "m09.yaml"
MINE = ("supervisor.v1", "booking-agent.v2", "mitra-answer.v2")


def front(name):
    raw = (LAB / "prompts" / f"{name}.md").read_text(encoding="utf-8")
    return yaml.safe_load(re.match(r"---\n(.*?)\n---\n", raw, re.S).group(1))


def test_each_prompt_declares_its_id_version_and_model():
    for name in MINE:
        meta = front(name)
        assert meta["id"] == name and meta["version"] == int(name.rsplit(".v", 1)[1])
        assert meta["model_key"] == "local.small"


def test_the_booking_prompt_has_its_variables_and_says_approval_happens_in_the_app():
    text = load_prompt(config.BOOKING_PROMPT)
    assert "{today}" in text and "{calendar}" in text
    assert "approval card" in text and 'never ask "shall I book it?" in chat' in text


def test_the_answer_prompt_is_lab_5s_plus_three_rules():
    lab5 = load_prompt("mitra-answer.v1", lab=config.M05)
    mine = load_prompt(config.ANSWER_PROMPT)
    assert lab5.splitlines()[:2] == mine.splitlines()[:2]
    assert "Quote a table row whole" in mine and "state the total" in mine and "Latin alphabet" in mine


def test_the_prompt_library_shows_the_same_text():
    if not LIBRARY.exists():
        return                                         # the course app's download has no src/
    entries = {p["id"]: p for p in yaml.safe_load(LIBRARY.read_text(encoding="utf-8"))["prompts"]}
    for name in MINE:
        assert entries[name]["template"].strip() == load_prompt(name), name
