"""The checkpoint's own guard rails: the material loads, lab 2's formula reproduces every recorded cost, the replay
reproduces the gateway's logged prefix hash, and the grader tells the reference from the starter. No model calls."""
from __future__ import annotations

import json
import subprocess
import sys
from datetime import datetime

from checkpoint import cost, data, env, grade, replay


def test_the_material_loads():
    assert len(data.hours()) == 96 and len(data.traces()) == 170
    assert {t["sampling"] for t in data.traces()} == {"1-in-60", "tail: output link", "feedback"}
    assert any("mitra-system v12 -> v13" in d["change"] for d in data.deploys())
    assert "{now}" in data.prompt(13) and "{now}" not in data.prompt(12)


def test_lab_2s_formula_reproduces_every_recorded_cost():
    spans = [s["attributes"] for t in data.traces() for s in data.chat_spans(t)]
    assert spans and all(abs(cost.span_cost(a) - a["pravah.cost.usd"]) < 1.5e-6 for a in spans)
    route = cost.route_of(spans[0])
    for h in data.hours():
        usd = cost.call_cost(route, h["input_tokens"], h["cache_read_input_tokens"], h["output_tokens"])
        assert abs(usd - h["cost_usd"]) < 1e-4, h["hour"]


def test_the_replay_reproduces_the_gateways_prefix_hash():
    inputs = replay.load_inputs()
    v12 = replay.replay(data.prompt(12), inputs)
    v13 = replay.replay(data.prompt(13), inputs)
    logged = {s["attributes"]["pravah.prompt.prefix_sha256"] for t in data.traces() if data.version(t) == 12
              for s in data.chat_spans(t)}
    assert v12["prefix_hashes"] == 1 and {v12["first_prefix_sha256"]} == logged
    assert v13["prefix_hashes"] == v13["calls"] and v13["cached_share"] == 0
    assert v12["calls_with_cache_reads"] == v12["calls"] - 1 and v12["cached_share"] > 0.5


def test_render_rounds_the_date_and_keeps_the_second():
    now = datetime.fromisoformat("2027-01-09T20:00:31+05:30")
    assert replay.render("Current date: {date}", now) == "Current date: 2027-01-09"
    assert replay.render("Current date and time: {now}", now) == "Current date and time: 2027-01-09 20:00:31"
    assert replay.length_limit(data.prompt(12)) == 120 and replay.length_limit(data.prompt(13)) is None


def test_the_reference_analysis_is_current():
    r = subprocess.run([sys.executable, str(env.LAB / "solution" / "analyse.py"), "--check"], capture_output=True,
                       text=True, cwd=env.LAB)
    assert r.returncode == 0, r.stdout[-400:]


def test_the_grader_passes_the_reference_answers_and_fails_the_template():
    k = grade.key()
    ref = json.loads((env.LAB / "solution" / "answers.json").read_text(encoding="utf-8"))
    template = json.loads((env.LAB / "starter" / "answers.json").read_text(encoding="utf-8"))
    assert all(ok for _, ok, _ in grade.check_answers(ref, k))
    assert not any(ok for _, ok, _ in grade.check_answers(template, k))


def test_the_grader_passes_the_reference_fixes_prompt_and_gate_and_fails_the_starters():
    for check in (grade.check_prompt, grade.check_fixes, grade.check_gate):
        assert all(ok for _, ok, _ in check("solution")), check.__name__
        assert not any(ok for _, ok, _ in check("starter")), check.__name__


def test_the_prompt_library_entry_matches_the_file_when_there_is_one():
    """The course's prompt library must show v14 exactly as solution/ ships it (MODULE-CHANGES.md, section 3)."""
    import pytest
    import yaml
    library = env.LAB.parents[1] / "src" / "content" / "prompts" / "m12.yaml"
    entry = None
    if library.exists():
        entry = next((p for p in yaml.safe_load(library.read_text(encoding="utf-8")).get("prompts", [])
                      if p.get("id") == "mitra-system.v14"), None)
    if entry is None:
        pytest.skip("no mitra-system.v14 entry in src/content/prompts/m12.yaml (a lab download has no src/)")
    text = (env.LAB / "solution" / "prompts" / "mitra-system-v14.txt").read_text(encoding="utf-8")
    assert entry["template"].rstrip("\n") == text.rstrip("\n")
