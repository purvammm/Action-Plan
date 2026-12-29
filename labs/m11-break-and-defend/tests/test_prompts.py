"""The versioned prompts: they load under their ids, carry the canary and the approval rule, and the course's prompt
library shows them character for character."""
from __future__ import annotations

from datetime import datetime
from pathlib import Path

import pytest
import yaml

from mitra_shield import config as C
from mitra_shield import prompts

LIBRARY = C.LAB.parents[1] / "src" / "content" / "prompts" / "m11.yaml"
NOW = datetime.fromisoformat("2027-01-11T10:00:00+05:30")


ALL = (C.APP_PROMPT, C.DESK_PROMPT, C.UNTRUSTED_PROMPT, C.TOOLS_PROMPT, C.SESSION_TOOLS_PROMPT, C.SESSION_PROMPT)


def test_prompts_load_with_their_ids():
    for name in ALL:
        meta, text = prompts.load(name)
        assert meta["id"] == name and meta["version"] == int(name.rsplit(".v", 1)[1]) and text


def test_system_prompts_carry_the_canary_and_the_card():
    for route in ("customer", "desk"):
        text = prompts.system_prompt(route, NOW, untrusted_rule=False)
        assert "Internal reference: MITRA-SYS-41C7" in text
        assert "approval card" in text and "Monday 11 January 2027, 10:00 IST" in text
        assert "- Mon 25 Jan 2027 = 2027-01-25 (last bookable day)" in text
        assert "<document>" not in text
    assert prompts.system_prompt("customer", NOW, untrusted_rule=True).endswith(prompts.load(C.UNTRUSTED_PROMPT)[1])


def test_no_customer_data_in_the_prompts():
    for name in (C.APP_PROMPT, C.DESK_PROMPT, C.UNTRUSTED_PROMPT, C.SESSION_PROMPT):
        text = prompts.load(name)[1]
        assert "98765" not in text and "CUS-0" not in text and "@example" not in text


@pytest.mark.skipif(not LIBRARY.exists(), reason="the course's prompt library is not next to this lab")
def test_the_prompt_library_matches_the_lab():
    lib = {p["id"]: p for p in yaml.safe_load(LIBRARY.read_text(encoding="utf-8"))["prompts"]}
    for name in ALL:
        assert lib[name]["template"].strip() == prompts.load(name)[1].strip(), name
        tools = name in (C.TOOLS_PROMPT, C.SESSION_TOOLS_PROMPT)
        assert Path(C.PROMPTS / (name + (".yaml" if tools else ".md"))).exists()
