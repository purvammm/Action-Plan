"""The prompts, the routing schema, the recommended policy file and the recordings agree with each other (offline)."""
import json
from pathlib import Path

import pytest
import yaml

from pravah_serve import config as C
from pravah_serve import paths as PA
from pravah_serve import prompts as PR

LIBRARY = C.LAB.parents[1] / "src" / "content" / "prompts" / "m12b.yaml"


def test_hosted_prompt_loads_and_renders_lab_12a_examples():
    meta, template = PR.load(PR.HOSTED)
    assert meta["id"] == "router-hosted.v1" and meta["version"] == 1 and meta["schema"] == PR.SCHEMA_ID
    text = PR.system_text(PR.HOSTED)
    assert "{rule}" not in text and "{intents}" not in text and "{examples}" not in text
    assert text.startswith("Route this Pravah Electric support ticket.")


def test_schema_is_strict_and_uses_the_shared_enums():
    s = PR.routing_schema()
    assert s["additionalProperties"] is False and s["required"] == list(PR.ROUTING_FIELDS)
    _, D, _, _ = C.router()
    assert set(s["properties"]["issue_category"]["enum"]) == set(D.intent_ids())


def test_prompt_library_copy_is_identical():
    if not LIBRARY.exists():
        pytest.skip("the course's prompt library is not in this download")
    lib = {p["id"]: p for p in yaml.safe_load(LIBRARY.read_text(encoding="utf-8"))["prompts"]}
    assert lib[PR.HOSTED]["template"].strip() == PR.load(PR.HOSTED)[1].strip()
    assert lib[PR.HOSTED]["version"] == PR.load(PR.HOSTED)[0]["version"]


def test_recommended_policy_passes_lab_13s_checks():
    doc = PA.load_policy()
    assert PA.check_policy(doc) == []
    _, D, _, _ = C.router()
    assert sorted(doc["paths"]) == sorted(D.intent_ids())


def test_check_policy_refuses_what_lab_13_refuses():
    doc = PA.load_policy()
    bad = {**doc, "threshold": 0.2, "path_threshold": 0.5, "tiers": {"answer": "medium"},
           "paths": {k: v for k, v in doc["paths"].items() if k != "warranty"}}
    problems = " | ".join(PA.check_policy(bad))
    assert "thresholds" in problems and "medium" in problems and "warranty" in problems


def test_lab13_soak_ran_with_this_policy():
    import hashlib
    rec = json.loads((C.FIXTURES / "lab13" / "soak.json").read_text(encoding="utf-8"))
    now = hashlib.sha256(json.dumps(PA.load_policy(), sort_keys=True).encode("utf-8")).hexdigest()[:16]
    assert rec["variants"]["recommended"]["policy_sha256_16"] == now, "run tools/lab13_soak.py again"
    assert all(v["errors"] == 0 for v in rec["variants"].values())


def test_every_recording_matches_todays_prompts_and_model_file():
    from pravah_serve.replay import check_recordings
    assert check_recordings() == []
