"""Launcher behaviour: the demo can be re-run safely, `open` explains when the app is not running, and the
starter report script works on people-first data."""
import os
import subprocess
import sys
from pathlib import Path

import pytest

from reachdesk.demo import run_demo
from reachdesk.util import clock

ROOT = Path(__file__).resolve().parents[1]


def test_demo_rerun_and_reset(tmp_path):
    home = tmp_path / "demo"
    try:
        first = run_demo(home)
        assert first["simulated_sends"] == first["batch"]["items"] >= 5
        assert first["jobs_in_database"] == 0                    # the demo is people-first: no vacancies at all
        again = run_demo(home)
        assert "already prepared" in again["note"]
        rebuilt = run_demo(home, reset=True)
        assert rebuilt["simulated_sends"] == first["simulated_sends"]
    finally:
        clock.set_clock(clock.SystemClock())


def test_demo_refuses_a_non_demo_folder(env):
    with pytest.raises(SystemExit):
        run_demo(env.paths.home)


def test_open_without_running_app(tmp_path):
    home = tmp_path / "home"
    out = subprocess.run([sys.executable, "-m", "reachdesk", "--home", str(home), "open"], cwd=ROOT,
                         capture_output=True, text=True, timeout=60)
    assert out.returncode == 1 and "Start ReachDesk first" in out.stdout
    (home / "run").mkdir(parents=True, exist_ok=True)
    (home / "run" / "login-url.txt").write_text("http://127.0.0.1:1/login?t=stale\n", encoding="utf-8")
    out = subprocess.run([sys.executable, "-m", "reachdesk", "--home", str(home), "open"], cwd=ROOT,
                         capture_output=True, text=True, timeout=60)
    assert out.returncode == 1 and "not running" in out.stdout


def test_windows_launcher_keeps_crlf_and_ascii():
    bat = (ROOT / "reachdesk.bat").read_bytes()
    assert bat.count(b"\n") == bat.count(b"\r\n") and b"\r\n" in bat
    assert all(b < 128 for b in bat) and not bat.startswith(b"\xef\xbb\xbf")
    ps1 = (ROOT / "install.ps1").read_bytes()
    assert all(b < 128 for b in ps1)          # Windows PowerShell 5.1 reads BOM-less files as ANSI


def test_starter_report_is_people_first(env, tmp_path):
    env.people_search()
    env.db.execute("UPDATE contacts SET purpose_approved=1 WHERE name='Rohan Shah'")
    out_dir = tmp_path / "report"
    res = subprocess.run([sys.executable, "scripts/starter_report.py", str(out_dir)], cwd=ROOT, capture_output=True,
                         text=True, timeout=180, env={**os.environ, "REACHDESK_HOME": str(env.paths.home)})
    assert res.returncode == 0, res.stderr[-2000:]
    text = (out_dir / "report.md").read_text(encoding="utf-8")
    assert "Worked example: source → person → enquiry → approval screen" in text and "No vacancy involved." in text
    assert "India explicitly supported" in text and "Job search is off. Vacancies stored: 0." in text
    assert (out_dir / "people.csv").read_text(encoding="utf-8").startswith("name,title,company,country")
    # The approval screen was only illustrated: its batch is cancelled and nothing was sent or approved.
    assert env.db.scalar("SELECT COUNT(*) FROM batches WHERE state<>'cancelled'") == 0
    assert env.db.scalar("SELECT COUNT(*) FROM approvals") == 0
    assert env.db.scalar("SELECT COUNT(*) FROM send_attempts") == 0
