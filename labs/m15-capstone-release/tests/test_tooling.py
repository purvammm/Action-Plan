"""Offline tests of the release tooling: no suite runs here, no model and no service.

They check the parts a release depends on: what the freeze fingerprints, that a changed input refuses the release
before anything runs, that only reports of the current freeze feed the README, that the README's fields come from
reports (and fields in comments stay instructions), what counts as a blank, how self-checks are judged, and the
demo script and diagram checks on the reference files.
"""
from __future__ import annotations

import json
import shutil
import time
from pathlib import Path

import pytest

from capstone_release import checklist as K, demo, fields as F, freeze, inputs as I, readme, release
from capstone_release.paths import LAB, Capstone, rel

SOLUTION = LAB / "solution"


@pytest.fixture()
def cap(tmp_path: Path) -> Capstone:
    root = tmp_path / "capstone"
    root.mkdir()
    shutil.copy(SOLUTION / "release.toml", root / "release.toml")
    return Capstone(root)


@pytest.fixture()
def frozen(cap: Capstone) -> tuple[Capstone, dict]:
    m = freeze.build(cap, "lab13")
    cap.release.mkdir(parents=True)
    cap.manifest.write_text(json.dumps(m), encoding="utf-8")
    return cap, m


def report(cap: Capstone, m: dict, suite: str, fields: dict, digest: str | None = None, bars=None) -> None:
    cap.reports.mkdir(parents=True, exist_ok=True)
    (cap.reports / f"{suite}.json").write_text(json.dumps({
        "suite": suite, "title": suite, "lab": "lab", "status": "pass", "summary": f"{suite} ok",
        "manifest_digest": digest or m["digest"], "finished_epoch": time.time() + 1, "bars": bars or [],
        "fields": fields}), encoding="utf-8")


def test_files_under_skips_caches_environments_and_outputs(tmp_path: Path) -> None:
    for p in ("a.txt", "__pycache__/x.pyc", "out/y.json", ".venv/z", "sub/b.md", "sub/.cache/c", "d.pyc"):
        (tmp_path / p).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / p).write_text("x")
    assert [f.relative_to(tmp_path).as_posix() for f in I.files_under(tmp_path)] == ["a.txt", "sub/b.md"]


def test_the_freeze_covers_prompts_policy_prices_locks_and_fixtures(frozen) -> None:
    cap, m = frozen
    paths = {p for files in m["inputs"].values() for p in files}
    assert "labs/m05-pravah-mitra-v0/prompts/mitra-answer.v1.md" in m["inputs"]["prompts"]
    assert "labs/m10-eval-gate/uv.lock" in m["inputs"]["locks"]
    assert "labs/m11-break-and-defend/fixtures/model-calls.jsonl" in m["inputs"]["fixtures"]
    assert "labs/m02-llmkit/prices.json" in paths and m["prices"]["checked"]
    assert m["routing_policy"]["path"] == "labs/m13-ship-it/router-policy.yaml"
    assert {r["key"] for r in m["models"]["models"]} >= {"local.tiny", "local.small", "local.embed"}
    assert all(r["recorded_digests"] for r in m["models"]["models"])        # the fixtures name every model's build
    ids = {p["id"]: p for p in m["prompts"]}
    assert ids["mitra-answer.v1"]["version"] == 1 and len(ids["mitra-answer.v1"]["sha256"]) == 64
    assert ids["mitra-system-v14"]["version"] == 14
    assert freeze.changes(m, cap) == []


def test_a_changed_input_is_named(frozen) -> None:
    cap, m = frozen
    key = next(iter(m["inputs"]["prompts"]))
    m["inputs"]["prompts"][key] = "0" * 64
    gone = next(iter(m["inputs"]["fixtures"]))
    del m["inputs"]["fixtures"][gone]
    diff = freeze.changes(m, cap)
    assert any(key in d and "changed" in d for d in diff)
    assert any(gone in d and "was added" in d for d in diff)


def test_a_changed_setting_changes_the_input_set(frozen) -> None:
    cap, m = frozen
    cap.settings_file.write_text(cap.settings_file.read_text() + "\n# edited after the freeze\n")
    assert any(rel(cap.settings_file) in d for d in freeze.changes(m, cap))


def test_the_release_refuses_changed_inputs_before_running_anything(frozen, capsys) -> None:
    cap, m = frozen
    key = next(iter(m["inputs"]["locks"]))
    m["inputs"]["locks"][key] = "f" * 64
    cap.manifest.write_text(json.dumps(m), encoding="utf-8")
    assert release.main(["--pkg", str(cap.root), "--only", "service", "--no-readme", "--no-check"]) == 3
    assert "REFUSED" in capsys.readouterr().out
    assert not cap.reports.exists()


def test_only_reports_of_this_freeze_count(frozen) -> None:
    cap, m = frozen
    report(cap, m, "soak", {"p95": "1.0"})
    report(cap, m, "gate", {"kappa": "0.63"}, digest="0" * 64)
    good, ignored = F.reports(cap, m)
    assert set(good) == {"soak"} and "gate" in ignored


def test_the_readme_takes_numbers_from_reports_and_leaves_comments_alone(frozen) -> None:
    cap, m = frozen
    report(cap, m, "soak", {"p95": "422.3"})
    (cap.root / "README.template.md").write_text(
        "<!-- write {{ gate.kappa }} here -->\n# T\n\np95 {{ soak.p95 }} s, digest {{ release.digest }}\n")
    text, unknown = readme.render(cap)
    assert unknown == [] and "p95 422.3 s" in text and m["digest"][:12] in text
    assert "<!-- write {{ gate.kappa }} here -->" in text
    (cap.root / "README.template.md").write_text("# T\n\n{{ gate.kappa }} and {{ soak.p95 }}\n")
    assert readme.render(cap)[1] == ["gate.kappa"]


@pytest.mark.parametrize("text,n", [
    ("| [X] / [X] | [N]-item golden set |", 3),
    ("- Cost spike: [first three checks]", 1),
    ("[Diagram, then one paragraph per component]", 1),
    ("{{ soak.p95 }} s", 1),
    ("See [the report](release/reports/soak.md) and ![diagram](docs/architecture.svg).", 0),
    ("- [x] done\n- [ ] open", 0),
    ("`[X]` in code and <!-- [X] in a comment -->", 0),
    ("```text\n[X]\n```", 0),
    ("TODO: write this", 1),
])
def test_blanks(text: str, n: int) -> None:
    assert len(K.blanks(text)) == n


def test_self_checks_need_evidence_or_a_reason() -> None:
    assert K.self_item("demo_video", {}, "self-check.toml is missing")[::2] == (False, False)
    assert K.self_item("demo_video", {"demo_video": {"done": True, "link": ""}}, None)[0] is False
    assert K.self_item("demo_video", {"demo_video": {"done": True, "link": "https://example.com/v"}}, None)[0]
    assert K.self_item("cloud_teardown", {"cloud_teardown": {"done": True, "evidence": "ok"}}, None)[0] is False
    done, _, explained = K.self_item("cloud_teardown", {"cloud_teardown": {"done": False, "reason": "later"}}, None)
    assert not done and not explained
    done, ev, explained = K.self_item("cloud_teardown", {"cloud_teardown": {
        "done": False, "reason": "there is no cloud account in the build sandbox"}}, None)
    assert not done and explained and ev.startswith("Self-checked, open")


def test_the_reference_demo_fits_five_minutes_and_shows_a_failure_caught() -> None:
    steps = demo.parse((SOLUTION / "docs" / "DEMO.md").read_text(encoding="utf-8"))
    assert steps[0].start == 0 and steps[-1].end <= 300
    assert all(a.end == b.start for a, b in zip(steps, steps[1:]))
    assert sum("failure caught" in s.title.lower() for s in steps) == 1
    assert any("hotfix" in c for s in steps for c in s.commands)


def test_a_demo_with_a_gap_or_no_failure_is_open(cap: Capstone) -> None:
    (cap.root / "docs").mkdir()
    (cap.root / "demo.sh").write_text("#!/bin/sh\n")
    (cap.root / "docs" / "DEMO.md").write_text("## 0:00–1:00 · One\n\n## 2:00–3:00 · Two\n")
    item = K.check_demo(cap, {}, None)
    assert not item.ticked and "follow on" in item.evidence and "failure" in item.evidence


def test_the_reference_diagram_passes_and_a_bare_one_does_not(cap: Capstone) -> None:
    (cap.root / "docs").mkdir()
    shutil.copy(SOLUTION / "docs" / "architecture.svg", cap.root / "docs" / "architecture.svg")
    assert K.check_diagram(cap, "![a](docs/architecture.svg)").ticked
    assert not K.check_diagram(cap, "no image here").ticked
    (cap.root / "docs" / "architecture.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><title>t</title><text>a</text></svg>')
    item = K.check_diagram(cap, "![a](docs/architecture.svg)")
    assert not item.ticked and "dark palette" in item.evidence and "opaque background" in item.evidence


def test_the_reference_decision_records_and_runbook_are_complete() -> None:
    good, problems = K.check_decisions(Capstone(SOLUTION))
    assert good >= 3 and problems == []
    assert K.check_runbook(Capstone(SOLUTION))[0]
    ok, why = K.check_runbook(Capstone(LAB / "starter"))
    assert not ok and "blanks" in why
