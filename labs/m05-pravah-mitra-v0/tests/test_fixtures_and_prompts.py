"""The recorded fixtures carry their provenance, and the prompt files are the ones the course's prompt library shows."""
from __future__ import annotations

import json
import re
from collections import Counter

import pytest

from conftest import FIXTURES, LAB


def test_every_run_has_a_recorded_first_answer(recorded, questions):
    from mitra import config
    runs = {(q["id"], "staff" if "staff-only" in q["slices"] else "customer") for q in questions}
    runs |= {(q["id"], "customer") for q in questions if "staff-only" in q["slices"]}
    assert len(runs) == 81, "80 questions, and RQ-036 asked by an adviser and by a customer"
    firsts = {tuple(r["key"].split("|")[2:4]) for r in recorded if r["key"].endswith("|1")}
    assert runs <= firsts, f"runs without a recorded answer: {sorted(runs - firsts)[:5]}"
    keys = Counter(r["key"] for r in recorded)
    assert max(keys.values()) == 1, "one line per recorded call"
    assert {r["key"].split("|")[0] for r in recorded} == {config.ANSWER_PROMPT}


def test_recordings_carry_model_parameters_and_date(recorded):
    from mitra import answer, config
    for r in recorded:
        assert r["model"] == config.CHAT_MODEL and r["runtime"].startswith("ollama ")
        assert re.fullmatch(r"2026-12-\d\d", r["recorded"])
        p = r["params"]
        assert (p["temperature"], p["seed"], p["options"]) == (0.0, answer.GEN["seed"], answer.GEN["options"])
        assert p["max_output_tokens"] in (400, 800, 1600), "400, doubled after a cut-off answer"
        assert r["stop"] in ("complete", "truncated") and r["input"] > 0 and r["output"] > 0
        assert re.fullmatch(r"[0-9a-f]{16}", r["request_sha"])


def test_embedding_fixture_label():
    meta = json.loads((FIXTURES / "embeddings.json").read_text(encoding="utf-8"))
    assert meta["model"] == "embeddinggemma:300m" and meta["dimensions"] == 768 and meta["truncate"] is False
    assert len(meta["digest"]) == 64 and meta["vectors"] == 263


def test_prompt_files_load():
    from mitra import answer
    assert (answer.SYSTEM.id, answer.SYSTEM.version) == ("mitra-answer.v1", 1)
    assert (answer.REPAIR.id, answer.REPAIR.version) == ("mitra-repair.v1", 1)
    assert "{" not in answer.SYSTEM.text, "the system prompt has no variables"
    assert answer.REPAIR.text.count("{problem}") == 1
    assert '"Not in the documents."' in answer.SYSTEM.text and answer.DECLINE == "Not in the documents"


def test_prompt_library_matches_the_files():
    """src/content/prompts/m05.yaml (the course's prompt library) shows these templates character for character."""
    yaml = pytest.importorskip("yaml")
    library = LAB.parents[1] / "src" / "content" / "prompts" / "m05.yaml"
    if not library.exists():
        pytest.skip("the course repository's src/content is not next to labs/ (a downloaded lab)")
    from mitra import answer
    entries = {p["id"]: p for p in yaml.safe_load(library.read_text(encoding="utf-8"))["prompts"]}
    for prompt in (answer.SYSTEM, answer.REPAIR):
        entry = entries[prompt.id]
        assert entry["version"] == prompt.version and entry["lab"] == "m05-lab1"
        assert entry["template"].strip() == prompt.text, f"{prompt.id} differs from prompts/{prompt.id}.md"
