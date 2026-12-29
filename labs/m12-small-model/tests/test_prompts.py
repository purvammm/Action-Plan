"""The versioned prompts in prompts/: they load, the few-shot prompt is the label guide plus the 36 examples, and the
course's prompt library (src/content/prompts/m12.yaml, in a clone of the repository) shows the same text."""
import collections
from pathlib import Path

import pytest
import yaml

from conftest import LAB
from pravah_router import config as C
from pravah_router import data as D
from pravah_router import prompts as P

IDS = ["router.v1", "router-guide.v1", "router-fewshot.v1", "intake.v1", "intake-guide.v1", "intake-fewshot.v1"]


@pytest.mark.parametrize("name", IDS)
def test_loads_with_its_id(name):
    meta, text = P.load(name)
    assert meta["id"] == name and meta["version"] == 1 and meta["model_key"] == "hf.small" and text


@pytest.mark.parametrize("kind", ["routing", "intake"])
def test_fewshot_is_guide_plus_examples(kind):
    t = C.TARGETS[kind]
    fewshot, guide = P.system_text(t["fewshot"]), P.system_text(t["guide"])
    assert fewshot == guide + "\n\nExamples:\n" + P.examples_block(kind)
    assert guide.startswith(P.system_text(t["tuned"])), "all three start with the tuned model's instruction"
    assert "{" + "rule}" not in fewshot and "{" + "intents}" not in fewshot and "{" + "examples}" not in fewshot


def test_the_36_examples():
    ex = D.fewshot_examples()
    assert len(ex) == 36 and not {r["id"] for r in ex} & D.flipped_ids()
    assert all(r["split"] == "train" for r in ex)
    per_intent = collections.defaultdict(list)
    for r in ex:
        per_intent[r["intent"]].append(r)
    for intent, rows in per_intent.items():
        assert sorted(r["language"] for r in rows) == ["en", "hi", "hinglish"], intent
        assert len({r["family"] for r in rows}) == 3, f"{intent}: three different families"


def test_prompt_library_matches():
    library = LAB.parents[1] / "src" / "content" / "prompts" / "m12.yaml"
    if not library.exists():
        pytest.skip("src/content/prompts/m12.yaml is not part of the lab download")
    entries = {p["id"]: p for p in yaml.safe_load(library.read_text(encoding="utf-8"))["prompts"]}
    for name in IDS:
        assert name in entries, f"{name} missing from the prompt library"
        assert entries[name]["template"].strip() == P.load(name)[1], f"{name}: library text differs from prompts/"
        assert entries[name]["version"] == P.load(name)[0]["version"]
