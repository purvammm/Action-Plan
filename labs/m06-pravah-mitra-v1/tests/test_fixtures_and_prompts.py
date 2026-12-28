"""The recorded fixtures carry their provenance, the split and the labels are what the README says, and the prompt
files are the ones the course's prompt library shows."""
from __future__ import annotations

import json
import re
from collections import Counter

import pytest

from conftest import FIXTURES, LAB, jsonl


def test_split_is_fixed_and_covers_the_set(questions):
    s = json.loads((LAB / "split.json").read_text(encoding="utf-8"))
    dev, test = set(s["dev"]), set(s["test"])
    assert len(dev) == len(test) == 40 and not dev & test and dev | test == {q["id"] for q in questions}
    answerable = [q["id"] for q in questions if q["must_cite"]]
    assert [q for i, q in enumerate(answerable) if i % 2 == 0] == [q for q in answerable if q in dev], s["rule"]


def test_recordings_carry_model_parameters_and_date():
    from mitra_v1 import config, judge, rewrite
    for name, gen in (("answers.jsonl", None), ("judge.jsonl", judge.GEN), ("rewrites.jsonl", rewrite.GEN)):
        recs = jsonl(FIXTURES / name)
        assert recs, f"fixtures/{name} is empty"
        assert max(Counter(r["key"] for r in recs).values()) == 1, f"one line per call in {name}"
        for r in recs:
            assert r["model"] == config.CHAT_MODEL and r["runtime"].startswith("ollama ")
            assert re.fullmatch(r"2026-12-\d\d", r["recorded"]) and re.fullmatch(r"[0-9a-f]{16}", r["request_sha"])
            p = r["params"]
            assert p["temperature"] == 0 and p["seed"] == 7 and r["stop"] in ("complete", "truncated")
            if gen is not None:
                assert p["options"] == gen["options"]


def test_every_judge_recording_belongs_to_its_versioned_prompt():
    from mitra_v1 import prompts
    from mitra_v1.recording import read_any
    v2 = Counter(r["key"].split("|")[0] for r in jsonl(FIXTURES / "judge.jsonl"))
    assert set(v2) == set(prompts.JUDGE_PROMPTS["v2"]), "fixtures/judge.jsonl holds judge v2 only"
    assert v2["mitra-judge-faithfulness.v2"] >= 70 and v2["mitra-judge-correctness.v2"] >= 70
    archive = FIXTURES / "judge-v1.jsonl.gz"
    if archive.exists():                    # binary, so not in the course app's download
        v1 = Counter(k.split("|")[0] for k in read_any(archive))
        assert set(v1) == set(prompts.JUDGE_PROMPTS["v1"]) and sum(v1.values()) == 198


def test_reranker_recording():
    from mitra_v1 import rerank
    recs = jsonl(FIXTURES / "rerank.jsonl")
    assert len(recs) == 81, "the top 20 of every run under v1"
    for r in recs:
        assert (r["model"], r["dtype"], r["max_length"], r["device"]) == (rerank.MODEL, rerank.DTYPE, 512, "cpu")
        assert len(r["scores"]) == len(r["candidates"]) == 20 and set(r["seconds"]) == {"10", "20"}


def test_judge_labels():
    labels = jsonl(FIXTURES / "judge-labels.jsonl")
    assert len(labels) == 72 and len({x["item"] for x in labels}) == 72
    assert Counter(x["kind"] for x in labels) == {"run": 62, "perturbed": 10}
    by_q = {}
    for x in labels:
        assert x["judge_split"] in ("dev", "test") and x["correct"] in ("correct", "partial", "incorrect")
        assert by_q.setdefault(x["question"], x["judge_split"]) == x["judge_split"], "a question is on one side"
    assert Counter(by_q.values()) == {"dev": 18, "test": 18}


def test_prompt_files_load():
    from mitra_v1 import prompts
    for pid in prompts.ALL:
        p = prompts.load_prompt(pid)
        assert p.id == pid and p.version == int(pid.rsplit(".v", 1)[1]) and "{" not in p.text


def test_prompt_library_matches_the_files():
    """src/content/prompts/m06.yaml (the course's prompt library) shows these templates character for character."""
    yaml = pytest.importorskip("yaml")
    library = LAB.parents[1] / "src" / "content" / "prompts" / "m06.yaml"
    if not library.exists():
        pytest.skip("the course repository's src/content is not next to labs/ (a downloaded lab)")
    from mitra_v1 import prompts
    entries = {p["id"]: p for p in yaml.safe_load(library.read_text(encoding="utf-8"))["prompts"]}
    for pid in prompts.ALL:
        p = prompts.load_prompt(pid)
        entry = entries[pid]
        assert entry["version"] == p.version and entry["lab"] == "m06-lab1"
        assert entry["template"].strip() == p.text, f"{pid} differs from prompts/{pid}.md"
