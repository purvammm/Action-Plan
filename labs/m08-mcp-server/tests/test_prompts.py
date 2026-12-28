"""The server's prompt template and tool definitions are the versions the course's prompt library shows."""
from __future__ import annotations

import pytest
from conftest import LAB

from pravah_mcp import config


def test_the_prompt_file_loads_under_its_id():
    import yaml
    raw = (config.PROMPTS / f"{config.BOOK_PROMPT}.md").read_text(encoding="utf-8")
    meta = yaml.safe_load(raw.split("---\n", 2)[1])
    assert (meta["id"], meta["version"], meta["model_key"]) == ("book-service.v1", 1, "local.small")
    from pravah_mcp.server import load_prompt
    text = load_prompt(config.BOOK_PROMPT)
    assert text.count("{vehicle_id}") == 1 and text.count("{centre}") == 1 and text.count("{") == 2
    assert "Do not book anything yet." in text, "the template starts a conversation; it books nothing"


def tool_prompt_text() -> str:
    """The model-facing part of every pinned definition, as the prompt library shows it."""
    import yaml
    from pravah_mcp.pins import read_lock
    tools = [{"name": n, "title": e["definition"]["title"], "description": e["definition"]["description"],
              "inputSchema": e["definition"]["inputSchema"]} for n, e in read_lock()["tools"].items()]
    return yaml.safe_dump({"tools": tools}, sort_keys=False, allow_unicode=True, width=100)


def test_prompt_library_matches_the_files():
    """src/content/prompts/m08.yaml shows the template and the tool definitions character for character."""
    yaml = pytest.importorskip("yaml")
    library = LAB.parents[1] / "src" / "content" / "prompts" / "m08.yaml"
    if not library.exists():
        pytest.skip("the course repository's src/content is not next to labs/ (a downloaded lab)")
    from pravah_mcp.server import load_prompt
    entries = {p["id"]: p for p in yaml.safe_load(library.read_text(encoding="utf-8"))["prompts"]}
    assert entries["book-service.v1"]["template"].strip() == load_prompt(config.BOOK_PROMPT)
    assert entries["pravah-mcp-tools.v1"]["template"].strip() == tool_prompt_text().strip()
    assert {e["lab"] for e in entries.values()} == {"m08-lab1"}
