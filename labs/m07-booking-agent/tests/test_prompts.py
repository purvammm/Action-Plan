"""The prompt files load, match the fake API, and are the ones the course's prompt library shows."""
from __future__ import annotations

import pytest
from conftest import LAB

from pravah_api import tool_schemas


def test_prompt_files_load_under_their_ids():
    from booking_agent import config
    from booking_agent.tools import load_prompt
    for name, version in ((config.SYSTEM_PROMPT, 1), (config.REPAIR_PROMPT, 1), (config.TOOLS_PROMPT, 1)):
        meta, text = load_prompt(name)
        assert (meta["id"], meta["version"], meta["model_key"]) == (name, version, "local.small")
        assert text.strip()
    system = load_prompt(config.SYSTEM_PROMPT)[1]
    assert system.count("{today}") == 1 and system.count("{calendar}") == 1 and system.count("{") == 2
    assert "approval card" in system, "the prompt says that consent happens in the app, not in the chat"
    assert load_prompt(config.REPAIR_PROMPT)[1].count("{problem}") == 1


def test_tool_definitions_match_the_api():
    from booking_agent.tools import tool_definitions
    api = {t["name"]: t["parameters"]["properties"] for t in tool_schemas()}
    for d in tool_definitions():
        for arg, spec in d["parameters"]["properties"].items():
            assert arg in api[d["name"]], f"{d['name']}.{arg} is not an argument of the API"
            if "enum" in spec:
                assert set(spec["enum"]) == set(api[d["name"]][arg]["enum"]), f"{d['name']}.{arg}: enum differs"


def test_prompt_library_matches_the_files():
    """src/content/prompts/m07.yaml (the course's prompt library) shows these templates character for character."""
    yaml = pytest.importorskip("yaml")
    library = LAB.parents[1] / "src" / "content" / "prompts" / "m07.yaml"
    if not library.exists():
        pytest.skip("the course repository's src/content is not next to labs/ (a downloaded lab)")
    from booking_agent import config
    from booking_agent.tools import load_prompt
    entries = {p["id"]: p for p in yaml.safe_load(library.read_text(encoding="utf-8"))["prompts"]}
    for name in (config.SYSTEM_PROMPT, config.TOOLS_PROMPT, config.REPAIR_PROMPT):
        meta, text = load_prompt(name)
        entry = entries[name]
        assert entry["version"] == meta["version"] and entry["lab"] == "m07-lab1"
        assert entry["template"].strip() == text.strip(), f"{name} differs from prompts/{name}"
