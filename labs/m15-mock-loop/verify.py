#!/usr/bin/env python3
"""Lab 15b verification, called by verify.sh and verify.ps1 (offline: this lab calls no model). Ends with PASS or FAIL.

  python verify.py            the reference: score.py's tests, the solution passes the interviewer's tests, the
                              shipped starter fails them without crashing, and the sample score file gives exactly
                              the illustrative scorecard in examples/
  python verify.py --starter  yours: score.py's tests, your coding round (the core tests and at least four tests of
                              your own must pass; the extension is counted, not required) and your score file
                              (scores/mine.toml, or --scores PATH) written to out/scorecard.md and out/scorecard.json
  python verify.py --round    only your coding round's tests, for minute 23 of the round
  --live                      accepted for the course's convention; nothing here calls a model, so it changes nothing
"""
from __future__ import annotations

import argparse
import hashlib
import os
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "out"
MIN_OWN_TESTS = 4
SHIPPED_STARTER = ROOT / "tests" / "starter-sha256.txt"


def sha256_text(path: Path) -> str:
    """The file's hash with Windows line endings read as Unix ones, so a checkout on Windows hashes the same."""
    return hashlib.sha256(path.read_bytes().replace(b"\r\n", b"\n")).hexdigest()


def pytest_run(pkg: str, paths: list[str], name: str) -> tuple[dict[str, tuple[str, str]], str, int]:
    """Run pytest on `paths` with MOCK_PKG=pkg; return ({test name: (outcome, message)}, output, exit code)."""
    OUT.mkdir(exist_ok=True)
    report = OUT / f"junit-{name}.xml"
    report.unlink(missing_ok=True)
    env = dict(os.environ, MOCK_PKG=pkg, PYTHONDONTWRITEBYTECODE="1")
    proc = subprocess.run([sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider", f"--junitxml={report}",
                           *paths], cwd=ROOT, env=env, capture_output=True, text=True, encoding="utf-8",
                          errors="replace")
    results: dict[str, tuple[str, str]] = {}
    if report.exists():
        for case in ET.parse(report).getroot().iter("testcase"):
            outcome, message = "passed", ""
            for child in case:
                if child.tag in ("failure", "error", "skipped"):
                    outcome, message = child.tag, child.get("message", "")
            results[case.get("name", "?")] = (outcome, message)
    return results, proc.stdout + proc.stderr, proc.returncode


def tail(output: str, lines: int = 25) -> str:
    return "\n".join("    " + line for line in output.strip().splitlines()[-lines:])


def count(results: dict[str, tuple[str, str]], prefix: str) -> tuple[int, int]:
    group = [o for name, (o, _) in results.items() if name.startswith(prefix)]
    return sum(o == "passed" for o in group), len(group)


def step_score_tests(n: int, total: int) -> bool:
    results, output, code = pytest_run("starter", ["tests/test_score.py", "tests/test_consistency.py"], "score")
    passed = sum(o == "passed" for o, _ in results.values())
    skipped = sum(o == "skipped" for o, _ in results.values())
    note = f", {skipped} skipped (no course content next to the lab)" if skipped else ""
    if code != 0 or not results:
        print(f"{n}/{total} score.py's tests: FAIL ({passed} of {len(results)} passed)")
        print(tail(output))
        return False
    print(f"{n}/{total} score.py's tests: {passed} passed{note}")
    return True


def step_round(pkg: str, n: int, total: int, require_own: bool) -> bool:
    """The interviewer's tests and the candidate's own tests on pkg/."""
    hidden, output, _ = pytest_run(pkg, ["tests/test_citecheck.py"], f"{pkg}-hidden")
    core, n_core = count(hidden, "test_core_")
    ext, n_ext = count(hidden, "test_ext_")
    own, own_output, _ = pytest_run(pkg, [f"{pkg}/test_mine.py"], f"{pkg}-own")
    own_passed = sum(o == "passed" for o, _ in own.values())
    print(f"{n}/{total} coding round, {pkg}/: the interviewer's tests: core {core} of {n_core}, extension {ext} of "
          f"{n_ext}; {'your' if pkg == 'starter' else 'its'} own tests: {own_passed} of {len(own)} passed")
    ok = n_core > 0 and core == n_core and len(own) >= (MIN_OWN_TESTS if require_own else 1) and own_passed == len(own)
    if pkg == "solution" and ext != n_ext:
        ok = False
    if not ok:
        if n_core == 0:
            print(tail(output))
        failing = [name for name, (o, _) in hidden.items() if name.startswith("test_core_") and o != "passed"]
        if failing:
            first = hidden[failing[0]][1].splitlines()[0] if hidden[failing[0]][1] else ""
            print(f"    first failing core test: {failing[0]}" + (f" ({first[:110]})" if first else ""))
        if len(own) < MIN_OWN_TESTS and require_own:
            print(f"    write at least {MIN_OWN_TESTS} tests of your own in {pkg}/test_mine.py (it has {len(own)})")
        elif own_passed != len(own):
            print(f"    your own tests fail; run: MOCK_PKG={pkg} uv run pytest -q {pkg}/test_mine.py")
            print(tail(own_output, 12))
    return ok


def step_shipped_starter(n: int, total: int) -> bool:
    expected = SHIPPED_STARTER.read_text(encoding="utf-8").split()[0]
    if sha256_text(ROOT / "starter" / "citecheck.py") != expected:
        print(f"{n}/{total} shipped starter: skipped, starter/citecheck.py holds your changes (--starter checks them)")
        return True
    hidden, output, _ = pytest_run("starter", ["tests/test_citecheck.py"], "shipped-starter")
    passed = [name for name, (o, _) in hidden.items() if o == "passed"]
    honest = [name for name, (o, m) in hidden.items() if o == "failure" and m.startswith("NotImplementedError")]
    if not hidden or passed or len(honest) != len(hidden):
        print(f"{n}/{total} shipped starter: FAIL (it must fail every test with NotImplementedError: "
              f"{len(passed)} passed, {len(hidden) - len(passed) - len(honest)} failed otherwise)")
        print(tail(output))
        return False
    print(f"{n}/{total} shipped starter: fails all {len(hidden)} of the interviewer's tests with NotImplementedError, "
          f"none crashes the run")
    return True


def run_score(scores: Path, out: Path) -> tuple[int, str]:
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE="1", PYTHONUTF8="1")
    proc = subprocess.run([sys.executable, "score.py", str(scores), "--out", str(out)], cwd=ROOT, env=env,
                          capture_output=True, text=True, encoding="utf-8", errors="replace")
    return proc.returncode, (proc.stdout + proc.stderr).strip()


def step_sample(n: int, total: int) -> bool:
    out = OUT / "sample"
    code, output = run_score(ROOT / "scores" / "sample.toml", out)
    same = code == 0 and all((out / f"scorecard.{ext}").read_bytes() ==
                             (ROOT / "examples" / f"illustrative-scorecard.{ext}").read_bytes() for ext in ("md", "json"))
    if not same:
        print(f"{n}/{total} sample score file: FAIL (out/sample/ differs from examples/illustrative-scorecard.*)")
        print(tail(output, 10))
        return False
    print(f"{n}/{total} sample score file: out/sample/scorecard.md and .json equal examples/illustrative-scorecard.*")
    print("    " + output.splitlines()[0])
    return True


def step_mine(scores: Path, n: int, total: int) -> bool:
    if not scores.exists():
        print(f"{n}/{total} your score file: {scores.relative_to(ROOT).as_posix() if scores.is_relative_to(ROOT) else scores}"
              " is missing: copy scores/TEMPLATE.toml to scores/mine.toml and fill it in after both rounds")
        return False
    code, output = run_score(scores, OUT)
    if code != 0:
        print(f"{n}/{total} your score file: FAIL")
        print(tail(output, 40))
        return False
    print(f"{n}/{total} your score file: out/scorecard.md and out/scorecard.json written")
    print("    " + output.splitlines()[0])
    print("    now enter the same scores in the app's mock mode, in the order out/scorecard.md gives")
    return True


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Verify lab 15b. Ends with PASS or FAIL.")
    mode = ap.add_mutually_exclusive_group()
    mode.add_argument("--starter", action="store_true", help="check your coding round and your score file")
    mode.add_argument("--round", action="store_true", help="only your coding round's tests")
    ap.add_argument("--scores", type=Path, default=ROOT / "scores" / "mine.toml", help="your score file")
    ap.add_argument("--live", action="store_true", help="accepted; this lab calls no model")
    args = ap.parse_args(argv)
    if args.live:
        print("--live: nothing in this lab calls a model, so the checks below are the same as without it")
    scores = args.scores if args.scores.is_absolute() else (Path.cwd() / args.scores).resolve()
    if args.round:
        print("Lab 15b: your coding round's tests (offline)")
        ok = step_round("starter", 1, 1, require_own=True)
    elif args.starter:
        print("Lab 15b verification of your work (offline; this lab calls no model)")
        ok = step_score_tests(1, 3)
        ok = step_round("starter", 2, 3, require_own=True) and ok
        ok = step_mine(scores, 3, 3) and ok
    else:
        if not (ROOT / "solution" / "citecheck.py").exists():
            print("solution/ is missing (the course app's download has no solution/): run ./verify.sh --starter, or "
                  "clone the repository")
            print("FAIL")
            return 1
        print("Lab 15b verification of the reference (offline; this lab calls no model)")
        ok = step_score_tests(1, 4)
        ok = step_round("solution", 2, 4, require_own=False) and ok
        ok = step_shipped_starter(3, 4) and ok
        ok = step_sample(4, 4) and ok
    print("PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
