"""The recorded run in fixtures/: complete, on today's tickets and prompts, and the Ollama copy read the same prompt."""
import json

import pytest

from conftest import FIXTURES, load
from pravah_router import data as D
from pravah_router import prompts as P

FILES = {"test": ["test-fewshot", "test-tuned", "test-ollama", "test-ollama-q4_k_m"],
         "validation": ["validation-fewshot", "validation-tuned", "validation-tuned-step-096", "validation-guide",
                        "validation-guide-fewshot-prompt"]}


@pytest.mark.parametrize("split,name", [(s, n) for s, names in FILES.items() for n in names])
def test_every_ticket_once(split, name):
    ids = [r["id"] for r in load(FIXTURES / f"{name}.jsonl")]
    assert sorted(ids) == sorted(r["id"] for r in D.load_split(split))


@pytest.mark.parametrize("split,name", [(s, n) for s, names in FILES.items() for n in names if "ollama" not in n])
def test_recorded_with_todays_prompt_and_data(split, name):
    meta = json.loads((FIXTURES / f"{name}.meta.json").read_text(encoding="utf-8"))
    assert meta["complete"] and meta["split"] == split and meta["kind"] == "routing"
    assert meta["data_fingerprint"] == D.fingerprint(D.load_split(split))
    assert meta["prompt_sha256_16"] == P.sha(P.system_text(meta["prompt"])), f"prompts/{meta['prompt']}.md changed"
    assert meta["decoding"]["strategy"].startswith("greedy")


def test_both_systems_decoded_the_same_way():
    base = json.loads((FIXTURES / "test-fewshot.meta.json").read_text(encoding="utf-8"))
    tuned = json.loads((FIXTURES / "test-tuned.meta.json").read_text(encoding="utf-8"))
    assert base["decoding"] == tuned["decoding"] and base["dtype"] == tuned["dtype"]
    assert base["base_revision"] == tuned["base_revision"] and base["runtime"] == tuned["runtime"]
    assert (base["prompt"], tuned["prompt"]) == ("router-fewshot.v1", "router.v1")


def test_ollama_copy_read_the_same_prompt():
    tuned = {r["id"]: r for r in load(FIXTURES / "test-tuned.jsonl")}
    for name in ("test-ollama", "test-ollama-q4_k_m"):
        for r in load(FIXTURES / f"{name}.jsonl"):
            assert r["n_prompt_tokens"] == tuned[r["id"]]["n_prompt_tokens"], f"{name} {r['id']}"
