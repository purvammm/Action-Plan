"""The gate as tests (lesson 10.5): one test per rule of gate.toml, run by `make gate` after `python -m evalgate.run`.

It reads what the run wrote (out/candidate.json), the stored baseline and the rules, and fails with the measured
numbers in the message. pytest's exit code (1 when a rule fails) is what fails the CI job, and the JUnit XML report
(--junitxml=out/eval-report.xml) is the artefact the workflow keeps.
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import pytest

LAB = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LAB / os.environ.get("GATE_PKG", "solution")))
try:
    import llmkit  # noqa: F401
except ImportError:
    sys.path.insert(0, str(LAB.parent / "m02-llmkit" / "solution" / "src"))

from evalgate import config as C, gate as G  # noqa: E402


def load():
    cand_path = C.OUT / "candidate.json"
    if not cand_path.exists():
        pytest.exit("out/candidate.json is missing: run `python -m evalgate.run` first (make gate does)", returncode=3)
    rules = C.rules()
    candidate = json.loads(cand_path.read_text(encoding="utf-8"))
    baseline = json.loads((C.LAB / rules["baseline"]["file"]).read_text(encoding="utf-8"))
    return G.compare(baseline, candidate, rules), candidate


RESULT, CANDIDATE = load()
ALL = RESULT["comparable"] + RESULT["checks"]


def pytest_report_header(config):
    m = CANDIDATE["meta"]
    return f"eval gate: {m['prompt']} on the {m['set']} set ({len(m['ids'])} items), golden {m['golden_fingerprint']}"


@pytest.mark.parametrize("check", ALL, ids=[c["rule"] for c in ALL])
def test_rule(check):
    assert check["passed"], f"measured {check['measured']}; limit: {check['limit']}"
