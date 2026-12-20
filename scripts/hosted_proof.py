"""End-to-end proof run on one machine: real processes, real time, real browser, fictional data.

  python scripts/hosted_proof.py OUT_DIR [--browser chromium] [--interval-minutes 1]

What it does (and what it does not prove):
  * Creates a fixture data volume (`reachdesk cloud init --fixture`): fictional .example companies, no network.
  * Starts the services as separate OS processes under a small supervisor that restarts any that exit (the job
    systemd does on the VM): gunicorn web, discovery worker, sender (simulation), and the schedule timer
    (`cloud tick --loop`, standing in for the one-minute systemd timer).
  * Browser A (Chromium with a virtual passkey) enrolls the owner through the real UI, saves "India + Remote from
    India" with "Run now and repeat" every minute, then closes. No browser is open after that.
  * The outside world changes between runs (a sixth person joins the fixture team page).
  * Mid-run, the discovery worker is killed (SIGKILL) while it is fetching a slow page; the supervisor restarts
    it, the lease expires and the run completes.
  * Browser B (a clean profile; the passkey is copied over as iCloud Keychain would) signs in and reads the same
    results. The web access log proves no request reached the server while no browser was open.
  It does not prove systemd units, Let's Encrypt, DNS or Oracle Cloud: scripts/gateway_check.py covers the Caddy and
  gunicorn configuration locally, and `sudo reachdesk-admin smoke` checks the rest on the VM.
"""
from __future__ import annotations

import argparse
import json
import os
import signal
import socket
import sqlite3
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PY = sys.executable


def free_port() -> int:
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    return port


def group_pss_kb(pgid: int) -> int:
    """Proportional set size of every process in a process group (shared pages counted once overall)."""
    total = 0
    for d in Path("/proc").iterdir():
        if not d.name.isdigit():
            continue
        try:
            stat = (d / "stat").read_text()
            if int(stat[stat.rindex(")") + 2:].split()[2]) != pgid:
                continue
            for line in (d / "smaps_rollup").read_text().splitlines():
                if line.startswith("Pss:"):
                    total += int(line.split()[1])
                    break
        except (OSError, ValueError, IndexError):
            continue
    return total


class Supervisor:
    """Restart-on-exit for each service, with a short backoff. Logs restarts with timestamps. Also records each
    service's peak memory (PSS), the number behind the VM sizing in docs/CLOUD.md."""

    def __init__(self, env: dict, logdir: Path):
        self.env, self.logdir = env, logdir
        self.procs: dict[str, tuple[list, subprocess.Popen]] = {}
        self.events: list[dict] = []
        self.peak_pss_kb: dict[str, int] = {}
        self._sampled = 0.0

    def sample(self) -> None:
        if time.time() - self._sampled < 2:
            return
        self._sampled = time.time()
        for name, (_argv, p) in self.procs.items():
            if p.poll() is None:
                self.peak_pss_kb[name] = max(self.peak_pss_kb.get(name, 0), group_pss_kb(p.pid))

    def start(self, name: str, argv: list[str]) -> None:
        log = open(self.logdir / f"{name}.log", "ab")
        p = subprocess.Popen(argv, cwd=str(ROOT), env=self.env, stdout=log, stderr=subprocess.STDOUT,
                             start_new_session=True)
        self.procs[name] = (argv, p)
        self.events.append({"at": utc(), "event": "start", "service": name, "pid": p.pid})

    def check(self) -> None:
        self.sample()
        for name, (argv, p) in list(self.procs.items()):
            if p.poll() is not None:
                self.events.append({"at": utc(), "event": "exited", "service": name, "code": p.returncode})
                time.sleep(1.0)
                self.start(name, argv)

    def kill(self, name: str, sig=signal.SIGKILL) -> int:
        _argv, p = self.procs[name]
        os.killpg(p.pid, sig)
        self.events.append({"at": utc(), "event": "killed", "service": name, "pid": p.pid, "signal": int(sig)})
        return p.pid

    def stop_all(self) -> None:
        for name, (_a, p) in self.procs.items():
            if p.poll() is None:
                os.killpg(p.pid, signal.SIGTERM)
        deadline = time.time() + 20
        for name, (_a, p) in self.procs.items():
            try:
                p.wait(timeout=max(0.1, deadline - time.time()))
            except subprocess.TimeoutExpired:
                os.killpg(p.pid, signal.SIGKILL)


def utc() -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())


def q(db: Path, sql: str, args=()):
    con = sqlite3.connect(f"file:{db}?mode=ro", uri=True, timeout=10)
    con.row_factory = sqlite3.Row
    try:
        return [dict(r) for r in con.execute(sql, args).fetchall()]
    finally:
        con.close()


def wait_for(pred, timeout: float, sup: Supervisor, what: str, step: float = 1.0):
    end = time.time() + timeout
    while time.time() < end:
        sup.check()
        v = pred()
        if v:
            return v
        time.sleep(step)
    raise SystemExit(f"timed out waiting for: {what}")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("out")
    ap.add_argument("--interval-minutes", type=int, default=1)
    ap.add_argument("--screens", action="store_true", help="also save phone-width screenshots")
    a = ap.parse_args()
    out = Path(a.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    vol, logs = out / "vol", out / "logs"
    logs.mkdir(exist_ok=True)
    port = free_port()
    origin = f"http://localhost:{port}"
    env = {**os.environ, "REACHDESK_MODE": "cloud", "REACHDESK_HOME": str(vol / "home"), "REACHDESK_DATA_MOUNT": str(vol),
           "REACHDESK_ALLOW_UNMOUNTED": "1", "REACHDESK_PUBLIC_ORIGIN": origin, "REACHDESK_KEYS_PUBLIC": str(vol / "keys" / "public"),
           "REACHDESK_GMAIL_ENABLED": "0", "REACHDESK_SENDER_SECRETS": str(out / "etc-sender"),
           "REACHDESK_SENDER_STATE": str(vol / "sender"), "REACHDESK_BACKUP_DIR": str(vol / "backups-dr"),
           "REACHDESK_BACKUP_RECIPIENT": str(vol / "keys" / "backup" / "recipient.pub"),
           "REACHDESK_WEB_BIND": f"127.0.0.1:{port}", "REACHDESK_OAUTH_BIND": f"127.0.0.1:{free_port()}",
           "REACHDESK_FIXTURE_WEB": "1", "REACHDESK_FAST_SCHEDULES": "1", "REACHDESK_TEST_MODE": "1",
           "REACHDESK_RUN_LEASE_SECONDS": "15", "PYTHONUNBUFFERED": "1",
           "REACHDESK_FIXTURE_SLOW": "https://lotusledger.example/careers=10"}
    r = subprocess.run([PY, "-m", "reachdesk", "cloud", "init", "--fixture"], cwd=str(ROOT), env=env, capture_output=True,
                       text=True)
    if r.returncode != 0:
        print(r.stdout, r.stderr)
        return 1
    db = vol / "home" / "db" / "reachdesk.sqlite3"
    sup = Supervisor(env, logs)
    gunicorn = str(Path(PY).with_name("gunicorn"))
    # The VM's gunicorn settings (two workers; the bind address comes from REACHDESK_WEB_BIND), plus a file log.
    sup.start("web", [gunicorn, "--config", str(ROOT / "deploy" / "gunicorn.conf.py"),
                      "--access-logfile", str(logs / "access.log"), "--access-logformat", '%(t)s "%(m)s %(U)s" %(s)s',
                      "reachdesk.cloud.web:create_app()"])
    sup.start("discovery", [PY, "-m", "reachdesk", "cloud", "discovery", "--idle", "1"])
    sup.start("sender", [PY, "-m", "reachdesk", "cloud", "sender", "--interval", "5"])
    sup.start("tick", [PY, "-m", "reachdesk", "cloud", "tick", "--loop", "5"])
    evidence: dict = {"origin": origin, "interval_minutes": a.interval_minutes}
    try:
        wait_for(lambda: _http_ok(port), 30, sup, "web service up")
        code = subprocess.run([PY, "-m", "reachdesk", "cloud", "enroll-code"], cwd=str(ROOT), env=env, capture_output=True,
                              text=True).stdout.split("\n")
        enroll = next(x.strip() for x in code if x.strip().count("-") == 3)
        from playwright.sync_api import sync_playwright

        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            # ----------------------------------------------------------------- browser A: enroll, save, close
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=3, is_mobile=True,
                                      has_touch=True, user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) "
                                      "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1")
            page = ctx.new_page()
            errors: list[str] = []
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            cdp = ctx.new_cdp_session(page)
            cdp.send("WebAuthn.enable")
            auth = cdp.send("WebAuthn.addVirtualAuthenticator", {"options": {
                "protocol": "ctap2", "transport": "internal", "hasResidentKey": True, "hasUserVerification": True,
                "isUserVerified": True, "automaticPresenceSimulation": True}})["authenticatorId"]
            page.goto(origin + "/")
            page.get_by_placeholder("One-time enrollment code").fill(enroll)
            page.get_by_text("This is my own phone").click()
            page.get_by_role("button", name="Create passkey").click()
            page.get_by_role("button", name="I saved them").click()
            page.wait_for_selector("text=Since you started", timeout=15000)
            if a.screens:
                page.screenshot(path=str(out / "phone-01-home-empty.png"), full_page=True)
            page.get_by_role("button", name="Find people").first.click()
            page.wait_for_selector("text=Run now and repeat")
            page.locator("fieldset", has_text="Views").get_by_label("Remote from India").check()
            page.locator("fieldset", has_text="Views").get_by_label("India", exact=True).check()
            page.locator("fieldset", has_text="Countries").get_by_label("India", exact=True).check()
            page.locator("select").filter(has_text="every 6 hours").select_option(str(a.interval_minutes)
                                                                                   if a.interval_minutes != 1 else "60")
            page.get_by_placeholder("Name (optional)").fill("India + Remote from India")
            # The UI offers 1-hour steps; the proof uses a 1-minute interval set through the same API afterwards.
            page.get_by_role("button", name="Run now and repeat").click()
            page.wait_for_selector("h1:has-text('Saved searches')", timeout=15000)
            creds = cdp.send("WebAuthn.getCredentials", {"authenticatorId": auth})["credentials"]
            sched = q(db, "SELECT id FROM search_schedules")[0]["id"]
            # Test-only tuning through the same API: a one-minute interval and re-checking companies on every run
            # (production defaults: every 6 hours, re-check after 14 days).
            status = page.evaluate("""async (sid) => { const s = await (await fetch('/api/session')).json();
                const cur = (await (await fetch('/api/schedules')).json()).rows.find(x => x.id === sid);
                const params = {...cur.params, limits: {...cur.params.limits, recheck_hours: 0.01}};
                for (const k of ['search_version', 'include_jobs']) delete params[k];
                const r = await fetch('/api/schedules/' + sid, {method: 'POST', headers: {'Content-Type': 'application/json',
                'X-ReachDesk-CSRF': s.csrf}, body: JSON.stringify({interval_minutes: %d, params})}); return r.status; }""" % a.interval_minutes,
                                   sched)
            evidence["schedule_tuned_status"] = status
            if a.screens:
                page.screenshot(path=str(out / "phone-02-saved-search.png"), full_page=True)
            ctx.close()
            closed_at = utc()
            evidence["browser_closed_at"] = closed_at
            evidence["console_errors_browser_a"] = errors
            # ----------------------------------------------------------------- nobody is looking now
            run1 = wait_for(lambda: q(db, "SELECT * FROM runs WHERE schedule_id=? AND status='finished' ORDER BY queued_at LIMIT 1",
                                      (sched,)), 240, sup, "run 1 finished")[0]
            lotus = lambda: q(db, "SELECT COUNT(*) AS n FROM contacts c JOIN employers e ON e.id=c.employer_id WHERE "
                                  "e.name='Lotus Ledger' AND c.kind='person'")[0]["n"]
            evidence["after_run_1"] = {"lotus_people": lotus()}
            (vol / "home" / "fixture").mkdir(parents=True, exist_ok=True)
            (vol / "home" / "fixture" / "stage").write_text("2")            # a new person joins the team page
            evidence["fixture_stage_2_at"] = utc()
            run2 = wait_for(lambda: q(db, "SELECT r.*, o.kind AS occ_kind FROM runs r JOIN schedule_occurrences o ON o.run_id=r.id "
                                          "WHERE r.schedule_id=? AND r.id<>? ORDER BY r.queued_at LIMIT 1", (sched, run1["id"])),
                            200, sup, "run 2 started")[0]
            # Kill the discovery worker while it fetches the slow page of run 2 (or as soon as run 2 is running).
            wait_for(lambda: q(db, "SELECT 1 FROM runs WHERE id=? AND status='running'", (run2["id"],)), 120, sup, "run 2 running", 0.3)
            time.sleep(3)
            evidence["killed_worker_pid"] = sup.kill("discovery")
            evidence["killed_at"] = utc()
            run2 = wait_for(lambda: q(db, "SELECT * FROM runs WHERE id=? AND status='finished'", (run2["id"],)), 300, sup,
                            "run 2 finished after the worker was killed")[0]
            evidence["after_run_2"] = {"lotus_people": lotus()}
            run3 = wait_for(lambda: q(db, "SELECT * FROM runs WHERE schedule_id=? AND status='finished' AND id NOT IN (?,?) "
                                          "ORDER BY queued_at LIMIT 1", (sched, run1["id"], run2["id"])), 240, sup,
                            "run 3 finished (unchanged web)")[0]
            evidence["after_run_3"] = {"lotus_people": lotus()}
            reopened_at = utc()
            evidence["browser_reopened_at"] = reopened_at
            # ----------------------------------------------------------------- browser B: clean profile, same passkey
            ctx2 = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=3, is_mobile=True, has_touch=True)
            page2 = ctx2.new_page()
            errors2: list[str] = []
            page2.on("console", lambda m: errors2.append(m.text) if m.type == "error" else None)
            cdp2 = ctx2.new_cdp_session(page2)
            cdp2.send("WebAuthn.enable")
            auth2 = cdp2.send("WebAuthn.addVirtualAuthenticator", {"options": {
                "protocol": "ctap2", "transport": "internal", "hasResidentKey": True, "hasUserVerification": True,
                "isUserVerified": True, "automaticPresenceSimulation": True}})["authenticatorId"]
            for c in creds:
                cdp2.send("WebAuthn.addCredential", {"authenticatorId": auth2, "credential": c})
            page2.goto(origin + "/")
            page2.get_by_role("button", name="Sign in with passkey").click()
            page2.wait_for_selector("text=Since you started", timeout=15000)
            page2.get_by_role("button", name="All time").click()
            page2.wait_for_selector("h1:has-text('All time')")
            home_text = page2.inner_text("main")
            if a.screens:
                page2.screenshot(path=str(out / "phone-03-home-after.png"), full_page=True)
            api = page2.evaluate("""async () => ({ act: await (await fetch('/api/activity?window=all')).json(),
                sch: await (await fetch('/api/schedules')).json() })""")
            if a.screens:
                page2.goto(origin + "/#searches")
                page2.wait_for_selector("h1:has-text('Saved searches')")
                page2.screenshot(path=str(out / "phone-04-searches.png"), full_page=True)
                page2.goto(origin + "/#history")
                page2.wait_for_selector("h1:has-text('Sent history')")
                page2.screenshot(path=str(out / "phone-05-history.png"), full_page=True)
            evidence["console_errors_browser_b"] = errors2
            browser.close()
        # ----------------------------------------------------------------- evidence from the server's own records
        runs = q(db, "SELECT r.id, r.status, r.outcome, r.queued_at, r.finished_at, r.scheduled_for_utc, r.attempts, r.fetch_bytes, "
                     "r.fetch_requests, r.busy_seconds, o.kind AS occurrence FROM runs r JOIN schedule_occurrences o ON o.run_id=r.id "
                     "WHERE r.schedule_id=? ORDER BY r.queued_at", (sched,))
        for rr in runs:
            rr["new_people"] = q(db, "SELECT COUNT(*) AS n FROM run_people rp JOIN contacts c ON c.id=rp.contact_id WHERE "
                                     "rp.run_id=? AND rp.relation='new' AND c.kind='person'", (rr["id"],))[0]["n"]
        evidence["runs"] = runs
        evidence["no_requests_while_closed"] = _no_requests_between(logs / "access.log", closed_at, reopened_at)
        evidence["drafts_approvals_sends"] = {t: q(db, f"SELECT COUNT(*) AS n FROM {t}")[0]["n"]
                                              for t in ("drafts", "approvals", "send_attempts", "jobs")}
        evidence["browser_b_sees"] = {"new_people_all_time": api["act"]["discovery"]["new_people"],
                                      "schedule_last_outcome": api["sch"]["rows"][0]["last_result"].get("outcome"),
                                      "home_lists_runs_of_the_saved_search": "India + Remote from India" in home_text}
        evidence["supervisor_events"] = sup.events
        evidence["peak_memory_mb_pss"] = {k: round(v / 1024, 1) for k, v in sup.peak_pss_kb.items()}
        evidence["heartbeats"] = q(db, "SELECT service, heartbeat_at FROM service_heartbeats")
    finally:
        sup.stop_all()
    (out / "evidence.json").write_text(json.dumps(evidence, indent=1), encoding="utf-8")
    print(json.dumps(evidence, indent=1))
    return 0


def _http_ok(port: int) -> bool:
    import http.client

    try:
        c = http.client.HTTPConnection("127.0.0.1", port, timeout=2)
        c.request("GET", "/healthz", headers={"Host": f"localhost:{port}"})
        return c.getresponse().status == 200
    except OSError:
        return False


def _no_requests_between(access_log: Path, start: str, end: str) -> dict:
    import datetime as dt

    s = dt.datetime.strptime(start, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc)
    e = dt.datetime.strptime(end, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc)
    inside = []
    for line in access_log.read_text(encoding="utf-8", errors="replace").splitlines():
        if not line.startswith("["):
            continue
        stamp = line[1:line.index("]")]
        t = dt.datetime.strptime(stamp, "%d/%b/%Y:%H:%M:%S %z")
        if s < t < e:
            inside.append(line)
    return {"window": [start, end], "requests_in_window": len(inside), "examples": inside[:5]}


if __name__ == "__main__":
    raise SystemExit(main())
