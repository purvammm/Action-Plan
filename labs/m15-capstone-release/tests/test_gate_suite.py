"""The gate suite gates the prompt lab 13's service ships, read from lab 13 (never a constant here), keeps the hotfix
as the planted regression, and reports both. Lab 10 and lab 13 are replaced by a fake runner: no lab runs here."""
from __future__ import annotations

import json
from pathlib import Path

import pytest

from capstone_release import suites as S
from capstone_release.paths import LAB, Capstone

SHIPPED = {"id": "mitra-answer.v7", "version": 7, "date": "2027-01-20", "setting": "PRAVAH_ANSWER_PROMPT",
           "value": "mitra-answer.v7", "from": "the setting's default in lab 13's settings.py",
           "default": "mitra-answer.v7", "file": "/labs/m09-langgraph-agent/prompts/mitra-answer.v7.md",
           "text_sha256": "ab" * 32}


def lab10_outputs(out: Path, prompt: str, failed: tuple[str, ...], sha: str) -> None:
    """What lab 10's shim writes: report.json, candidate.json, report.md and exit.json."""
    checks = [{"rule": r, "kind": "x", "passed": r not in failed, "measured": "-0.020 [-0.150, +0.110], n 4",
               "limit": "lower end at least -0.10"} for r in ("hard: privacy leaks", "noninferiority: faithfulness")]
    rows = [{"scope": "all", "metric": m, "n": 4, "baseline": 0.5, "candidate": 0.5, "diff": -0.02, "lo": -0.15,
             "hi": 0.11, "better": 1, "worse": 1} for m in ("task_success", "faithfulness")]
    items = {f"GS-{i}": {"task_success": i % 2, "status": "answered" if i < 3 else "not_in_documents",
                         "faithfulness": 1.0, "slice": "unanswerable" if i == 3 else "answerable"} for i in range(4)}
    out.mkdir(parents=True, exist_ok=True)
    (out / "report.json").write_text(json.dumps({
        "meta": {"prompt": prompt}, "baseline": {"prompt": "mitra-answer.v1"},
        "comparable": [{"rule": "same judge pin as the baseline", "kind": "comparable", "passed": True,
                        "measured": "p", "limit": "p"}],
        "rows": rows, "checks": checks, "passed": not failed}))
    (out / "candidate.json").write_text(json.dumps({"meta": {
        "prompt": prompt, "prompt_sha": sha, "set": "smoke", "golden_fingerprint": "3632fe53e102",
        "judge": {"prompt": "mitra-judge-faithfulness.v2", "model": "judge-model"}}, "items": items}))
    (out / "report.md").write_text(f"# Gate on {prompt}\n")
    (out / "exit.json").write_text(json.dumps({"run_exit": 0, "pytest_exit": 1 if failed else 0}))


def fake_labs(shipped_fails: tuple[str, ...] = (), sha: str = SHIPPED["text_sha256"][:12]):
    calls: list[tuple[str, list[str]]] = []

    def run(ctx, lab, args, cwd=None, env=None, timeout=1800):
        calls.append((lab.name, list(args)))
        if args[1].endswith("m13_prompt.py"):
            return 0, "loading lab 13 ...\n" + json.dumps(SHIPPED) + "\n"
        out = Path(args[args.index("--out") + 1])
        if "--calibrate" in args:
            out.mkdir(parents=True, exist_ok=True)
            (out / "calibration.json").write_text(json.dumps({"shipped": {"n": 40, "judge": {"kappa": 0.63}}}))
            return 0, "calibration (shipped, 40 labels): judge kappa 0.63\n"
        prompt = args[args.index("--prompt") + 1]
        hotfix = prompt == S.HOTFIX
        failed = ("noninferiority: faithfulness",) if hotfix else shipped_fails
        lab10_outputs(out, prompt, failed, "7048d9ba445f" if hotfix else sha)
        return (2 if failed else 0), "gate exit\n"
    return run, calls


@pytest.fixture()
def ctx(tmp_path: Path) -> S.Ctx:
    return S.Ctx(Capstone(tmp_path), {"settings": {}}, S.Options(), "gate")


def test_the_gate_runs_the_prompt_lab_13_ships_and_the_hotfix(ctx, monkeypatch) -> None:
    run, calls = fake_labs()
    monkeypatch.setattr(S, "run_in_lab", run)
    res = S.gate(ctx)
    assert calls[0][0] == "m13-ship-it" and calls[0][1][1].endswith("shims/m13_prompt.py")
    prompts = [a[a.index("--prompt") + 1] for lab, a in calls if "--prompt" in a]
    assert prompts == ["mitra-answer.v7", S.HOTFIX]                 # what lab 13 reported, then the planted regression
    assert res["status"] == "pass", res["summary"]
    f = res["fields"]
    assert (f["prompt"], f["baseline"], f["verdict"]) == ("mitra-answer.v7", "mitra-answer.v1", "passes all 2 rules")
    assert f["prompt_source"] == "lab 13's setting PRAVAH_ANSWER_PROMPT, from the setting's default in lab 13's settings.py"
    assert [b["id"] for b in res["bars"] if b["decides"]] == ["shipped-passes", "hotfix-blocked"]
    assert "## The shipped prompt" in res["markdown"] and "## The planted hotfix" in res["markdown"]


def test_a_shipped_prompt_that_fails_a_rule_blocks_the_release_with_its_numbers(ctx, monkeypatch) -> None:
    run, _ = fake_labs(shipped_fails=("noninferiority: faithfulness",))
    monkeypatch.setattr(S, "run_in_lab", run)
    res = S.gate(ctx)
    assert res["status"] == "fail"
    bar = next(b for b in res["bars"] if b["id"] == "shipped-passes")
    assert not bar["met"] and "noninferiority: faithfulness -0.020 [-0.150, +0.110], n 4 (bar: lower end" in bar["measured"]
    assert res["fields"]["verdict"].startswith("fails 1 of 2 rules, which blocks the release: noninferiority")
    assert next(b for b in res["bars"] if b["id"] == "hotfix-blocked")["met"]


def test_the_gate_refuses_another_text_under_the_shipped_id(ctx, monkeypatch) -> None:
    run, _ = fake_labs(sha="0123456789ab")
    monkeypatch.setattr(S, "run_in_lab", run)
    res = S.gate(ctx)
    assert res["status"] == "error" and "another text under mitra-answer.v7" in res["summary"]


def test_no_shipped_prompt_id_is_written_in_the_release_tooling() -> None:
    for path in (LAB / "capstone_release" / "suites.py", LAB / "capstone_release" / "shims" / "m10_gate.py",
                 LAB / "capstone_release" / "shims" / "m13_prompt.py"):
        text = path.read_text(encoding="utf-8")
        assert "mitra-answer.v1" not in text and "mitra-answer.v2" not in text, path.name
