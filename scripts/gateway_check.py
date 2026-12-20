"""Run the production gateway configuration on one machine and check what it does.

  python scripts/gateway_check.py /path/to/caddy OUT_DIR

Uses deploy/Caddyfile (with `localhost:8443` as the site, so Caddy's local CA stands in for Let's Encrypt) in front of
the web service started with deploy/gunicorn.conf.py on 127.0.0.1:8770 and the sender's OAuth endpoint on
127.0.0.1:8771, the same ports the VM uses. Fictional fixture data; no network beyond this machine.

Checks: TLS answers, security headers, /oauth/gmail/* reaches the sender and nothing else does, sign-in required for
the API, the request-size limit, no query strings in the web log, two gunicorn workers, and the friendly page when
the web service is down. It does not check Let's Encrypt, DNS, systemd or the VM firewall.
"""
from __future__ import annotations

import http.client
import json
import os
import signal
import ssl
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PY = sys.executable
SITE = "localhost:8443"


def request(path: str, ca: Path, method: str = "GET", body: bytes | None = None, headers: dict | None = None):
    ctx = ssl.create_default_context(cafile=str(ca))
    req = urllib.request.Request(f"https://{SITE}{path}", data=body, method=method, headers=headers or {})
    try:
        with urllib.request.urlopen(req, context=ctx, timeout=15) as r:
            return r.status, dict(r.headers), r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read().decode("utf-8", "replace")


def oversize_post(ca: Path, size: int) -> tuple[int | None, str]:
    """Announce a large body, send it in pieces, and read whatever the gateway answers (it may stop reading early)."""
    conn = http.client.HTTPSConnection("localhost", 8443, context=ssl.create_default_context(cafile=str(ca)), timeout=15)
    conn.putrequest("POST", "/api/auth/status")
    for k, v in (("Content-Type", "application/json"), ("Origin", f"https://{SITE}"), ("Content-Length", str(size))):
        conn.putheader(k, v)
    conn.endheaders()
    sent = 0
    try:
        while sent < size:
            conn.send(b"x" * 262144)
            sent += 262144
    except OSError:
        pass
    try:
        r = conn.getresponse()
        return r.status, f"answered after {sent // 1048576} MB sent"
    except OSError as exc:
        return None, f"connection closed after {sent // 1048576} MB sent ({exc.__class__.__name__})"


def wait(pred, seconds: float, what: str):
    end = time.time() + seconds
    while time.time() < end:
        try:
            v = pred()
            if v:
                return v
        except Exception:  # noqa: BLE001 - still starting
            pass
        time.sleep(0.3)
    raise SystemExit(f"timed out: {what}")


def main() -> int:
    caddy, out = sys.argv[1], Path(sys.argv[2]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    vol = out / "vol"
    env = {**os.environ, "REACHDESK_MODE": "cloud", "REACHDESK_PUBLIC_ORIGIN": f"https://{SITE}",
           "REACHDESK_HOME": str(vol / "home"), "REACHDESK_DATA_MOUNT": str(vol), "REACHDESK_ALLOW_UNMOUNTED": "1",
           "REACHDESK_KEYS_PUBLIC": str(out / "etc" / "keys" / "public"),
           "REACHDESK_SENDER_SECRETS": str(out / "etc" / "secrets" / "sender"), "REACHDESK_SENDER_STATE": str(vol / "sender"),
           "REACHDESK_BACKUP_DIR": str(out / "backups"), "REACHDESK_BACKUP_RECIPIENT": str(vol / "home" / "keys" / "r.pub"),
           "REACHDESK_WEB_BIND": "127.0.0.1:8770", "REACHDESK_OAUTH_BIND": "127.0.0.1:8771", "REACHDESK_GMAIL_ENABLED": "0",
           "REACHDESK_TEST_MODE": "1", "PYTHONUNBUFFERED": "1", "HOME": str(out), "XDG_DATA_HOME": str(out / "xdg-data"),
           "XDG_CONFIG_HOME": str(out / "xdg-config")}
    if not (vol / "home" / "db" / "reachdesk.sqlite3").exists():
        subprocess.run([PY, "-m", "reachdesk", "cloud", "init", "--fixture"], cwd=ROOT, env=env, check=True,
                       capture_output=True)
    conf = (ROOT / "deploy" / "Caddyfile").read_text(encoding="utf-8").replace("__DOMAIN__", SITE)
    conf = conf.replace("\tadmin off\n", "\tadmin off\n\tskip_install_trust\n", 1)
    (out / "Caddyfile").write_text(conf, encoding="utf-8")
    logs = {n: open(out / f"{n}.log", "wb") for n in ("web", "sender", "caddy")}
    procs = {}

    def start(name, argv):
        procs[name] = subprocess.Popen(argv, cwd=ROOT, env=env, stdout=logs[name], stderr=subprocess.STDOUT,
                                       start_new_session=True)

    gunicorn = str(Path(PY).with_name("gunicorn"))
    start("web", [gunicorn, "--config", str(ROOT / "deploy" / "gunicorn.conf.py"), "reachdesk.cloud.web:create_app()"])
    start("sender", [PY, "-m", "reachdesk", "cloud", "sender", "--interval", "5"])
    start("caddy", [caddy, "run", "--adapter", "caddyfile", "--config", str(out / "Caddyfile")])
    ca = out / "xdg-data" / "caddy" / "pki" / "authorities" / "local" / "root.crt"
    results = []

    def check(name, ok, detail):
        results.append({"check": name, "pass": bool(ok), "detail": detail})

    try:
        wait(lambda: ca.exists(), 30, "Caddy's local CA")
        wait(lambda: request("/healthz", ca)[0] == 200, 40, "web through Caddy")
        st, hd, body = request("/", ca)
        check("TLS + app page", st == 200 and "<html" in body.lower(), f"GET / -> {st}")
        check("HSTS from Caddy", hd.get("Strict-Transport-Security") == "max-age=31536000", hd.get("Strict-Transport-Security"))
        check("no Server header", "Server" not in hd, hd.get("Server"))
        check("app CSP passes through", "default-src 'none'" in (hd.get("Content-Security-Policy") or ""),
              (hd.get("Content-Security-Policy") or "")[:60])
        st, _, body = request("/api/today?probe=query-should-not-be-logged", ca)
        check("API needs sign-in", st == 401, f"GET /api/today -> {st}")
        st, _, body = request("/oauth/gmail/start?req=abc&state=should-not-be-logged", ca)
        check("/oauth/gmail/* reaches the sender", "Gmail was not connected" in body, f"-> {st}: {body[:80]!r}")
        st, _, body = request("/oauthx/gmail/start", ca)
        check("other paths go to the web service", "Gmail was not connected" not in body, f"-> {st}")
        st, how = oversize_post(ca, 11 * 1024 * 1024)
        check("request bodies over 10 MB refused", st == 413, f"11 MB POST -> {st}, {how}")
        time.sleep(1.0)
        weblog = (out / "web.log").read_text(encoding="utf-8", errors="replace")
        check("query strings never reach the web log", "query-should-not-be-logged" not in weblog and "/api/today" in weblog,
              [ln for ln in weblog.splitlines() if "/api/today" in ln][:1])
        check("no OAuth query strings in any log", all("should-not-be-logged" not in (out / f"{n}.log").read_text(
            encoding="utf-8", errors="replace") for n in ("web", "sender", "caddy")), "web, sender and caddy logs")
        workers = subprocess.run(["pgrep", "-c", "-P", str(procs["web"].pid)], capture_output=True, text=True).stdout.strip()
        check("gunicorn runs 2 workers (deploy/gunicorn.conf.py)", workers == "2", f"{workers} worker processes")
        os.killpg(procs["web"].pid, signal.SIGTERM)
        procs["web"].wait(timeout=30)
        st, _, body = request("/", ca)
        check("friendly page when the web service is down", st == 502 and "RUNBOOK" in body, f"-> {st}: {body[:70]!r}")
    finally:
        for p in procs.values():
            if p.poll() is None:
                os.killpg(p.pid, signal.SIGTERM)
        for p in procs.values():
            try:
                p.wait(timeout=20)
            except subprocess.TimeoutExpired:
                os.killpg(p.pid, signal.SIGKILL)
    (out / "gateway.json").write_text(json.dumps(results, indent=1), encoding="utf-8")
    for r in results:
        print(("PASS " if r["pass"] else "FAIL ") + r["check"] + f"  ({r['detail']})")
    return 0 if all(r["pass"] for r in results) else 1


if __name__ == "__main__":
    raise SystemExit(main())
