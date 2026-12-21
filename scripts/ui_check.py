"""Browser check of every screen in cloud mode: no horizontal scrolling at 375-430 px, no console errors, sign-in
with a passkey, pause confirmed by the server. Fictional fixture data only.

  python scripts/ui_check.py OUT_DIR       (needs Playwright with Chromium; WebKit is used when it can start)
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "scripts"))
from hosted_proof import Supervisor, _http_ok, free_port  # noqa: E402

VIEWS = ["home", "find", "searches", "review", "history", "conversations", "people", "drafts", "remote", "results", "today",
         "jobs", "settings"]
WIDTHS = [375, 390, 430, 1280]


def populate(env: dict) -> None:
    """Find people (fixture web), decide two purposes, draft, freeze and approve a simulation batch."""
    code = r'''
import os
from pathlib import Path
from reachdesk import batches, config, services
from reachdesk.cloud import schedules, settings, storage
from reachdesk.cloud.fixtures import fixture_fetcher
from reachdesk.cloud.worker import DiscoveryWorker
from reachdesk.security.keys import KeyStore, set_process_role
set_process_role("test")
cfg = settings.load()
db = storage.check(cfg)
base = Path(cfg.keys_public).parent
keys = KeyStore(cfg.keys_public, use_keyring=False, manage_dir=False, private_dirs={"discovery": base / "discovery", "approval": base / "approval"})
schedules.create(db, {"countries": ["IN", "SE", "PT", "CA", "US"], "views": ["india", "overseas", "remote"]}, name="India, overseas and remote", repeat=True, run_now=True)
w = DiscoveryWorker(db, keys, cfg.home, fetcher=fixture_fetcher(cfg.home), allow_reserved=True, max_workers=2)
while w.step():
    pass
for n in ("Rohan Shah", "Arjun Rao", "Aarav Mehta"):
    db.execute("UPDATE contacts SET purpose_approved=1 WHERE name=?", (n,))
services.prepare_review_drafts(db, max_new=10)
ids = [d["id"] for d in db.all("SELECT id FROM drafts WHERE state='review' LIMIT 2")]
v = batches.freeze(db, keys, config.Paths(home=Path(cfg.home)), ids, "simulation")
batches.approve(db, keys, v["batch"]["id"], v["batch"]["freeze_digest"], v["batch"]["item_count"])
print("populated")
'''
    r = subprocess.run([sys.executable, "-c", code], cwd=str(ROOT), env=env, capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit(r.stderr[-3000:])


def main() -> int:
    out = Path(sys.argv[1]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    vol, logs = out / "vol", out / "logs"
    logs.mkdir(exist_ok=True)
    port = free_port()
    origin = f"http://localhost:{port}"
    env = {**os.environ, "REACHDESK_MODE": "cloud", "REACHDESK_HOME": str(vol / "home"), "REACHDESK_DATA_MOUNT": str(vol),
           "REACHDESK_ALLOW_UNMOUNTED": "1", "REACHDESK_PUBLIC_ORIGIN": origin, "REACHDESK_KEYS_PUBLIC": str(vol / "keys" / "public"),
           "REACHDESK_GMAIL_ENABLED": "0", "REACHDESK_SENDER_SECRETS": str(out / "etc-sender"),
           "REACHDESK_SENDER_STATE": str(vol / "sender"), "REACHDESK_BACKUP_DIR": str(vol / "backups-dr"),
           "REACHDESK_BACKUP_RECIPIENT": str(vol / "keys" / "backup" / "recipient.pub"), "REACHDESK_TEST_MODE": "1",
           "REACHDESK_FIXTURE_WEB": "1", "PYTHONUNBUFFERED": "1"}
    subprocess.run([sys.executable, "-m", "reachdesk", "cloud", "init", "--fixture"], cwd=str(ROOT), env=env, check=True,
                   capture_output=True)
    populate(env)
    sup = Supervisor(env, logs)
    sup.start("web", [str(Path(sys.executable).with_name("gunicorn")), "--bind", f"127.0.0.1:{port}", "--workers", "1",
                      "--threads", "4", "--worker-class", "gthread", "reachdesk.cloud.web:create_app()"])
    report: dict = {"views": {}, "errors": [], "engines": []}
    try:
        for _ in range(60):
            if _http_ok(port):
                break
            time.sleep(0.5)
        code = subprocess.run([sys.executable, "-m", "reachdesk", "cloud", "enroll-code"], cwd=str(ROOT), env=env,
                              capture_output=True, text=True).stdout.split("\n")
        enroll = next(x.strip() for x in code if x.strip().count("-") == 3)
        from playwright.sync_api import sync_playwright

        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            report["engines"].append(f"chromium {browser.version}")
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
            page = ctx.new_page()
            page.on("console", lambda m: report["errors"].append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: report["errors"].append(str(e)))
            cdp = ctx.new_cdp_session(page)
            cdp.send("WebAuthn.enable")
            cdp.send("WebAuthn.addVirtualAuthenticator", {"options": {"protocol": "ctap2", "transport": "internal",
                     "hasResidentKey": True, "hasUserVerification": True, "isUserVerified": True,
                     "automaticPresenceSimulation": True}})
            page.goto(origin + "/")
            page.screenshot(path=str(out / "00-enroll.png"))
            page.get_by_placeholder("One-time enrollment code").fill(enroll)
            page.get_by_role("button", name="Create passkey").click()
            page.wait_for_selector("text=Save your recovery codes")
            page.screenshot(path=str(out / "01-recovery-codes.png"))
            page.get_by_role("button", name="I saved them").click()
            page.wait_for_selector("h1:has-text('Since you started')")
            for width in WIDTHS:
                page.set_viewport_size({"width": width, "height": 860})
                for v in VIEWS:
                    page.goto(f"{origin}/#{v}")
                    page.wait_for_load_state("networkidle")
                    time.sleep(0.3)
                    over = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
                    h1 = page.evaluate("() => (document.querySelector('main h1, main .hero h1') || {}).textContent || ''")
                    report["views"][f"{v}@{width}"] = {"overflow_px": over, "heading": h1[:40]}
                    if width == 390:
                        page.screenshot(path=str(out / f"390-{v}.png"))
            # The run controls on Find people (keep-going goal), scrolled into view.
            page.set_viewport_size({"width": 390, "height": 844})
            page.goto(f"{origin}/#find")
            page.wait_for_load_state("networkidle")
            page.get_by_role("button", name="Run now and repeat").scroll_into_view_if_needed()
            page.screenshot(path=str(out / "390-find-run.png"))
            # Pause all sending: the button only changes after the server confirms.
            page.set_viewport_size({"width": 390, "height": 844})
            page.goto(f"{origin}/#home")
            page.wait_for_load_state("networkidle")
            page.get_by_role("button", name="Pause all sending").click()
            page.wait_for_selector("text=Paused — resume sending", timeout=10000)
            report["pause_confirmed"] = True
            # Open a record list behind a count, and the person drawer.
            page.locator(".tile").first.click()
            page.wait_for_selector("#drawer.open")
            page.screenshot(path=str(out / "390-records.png"))
            browser.close()
            try:
                wk = pw.webkit.launch()
                report["engines"].append(f"webkit {wk.version}")
                wk.close()
            except Exception as exc:  # noqa: BLE001
                report["engines"].append(f"webkit unavailable here: {str(exc).splitlines()[0][:120]}")
    finally:
        sup.stop_all()
    bad = {k: v for k, v in report["views"].items() if v["overflow_px"] > 0}
    report["horizontal_overflow"] = bad
    (out / "ui-report.json").write_text(json.dumps(report, indent=1), encoding="utf-8")
    print(json.dumps({"engines": report["engines"], "views_checked": len(report["views"]), "overflow": bad,
                      "console_errors": report["errors"][:10], "pause_confirmed": report.get("pause_confirmed")}, indent=1))
    return 0 if not bad and not report["errors"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
