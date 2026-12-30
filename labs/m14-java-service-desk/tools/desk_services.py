"""The Python services the Java desk talks to: lab 8's MCP server over Streamable HTTP and the fake Pravah API.

    uv run python tools/desk_services.py run -- mvn -q verify -Pnative     start both, run the command, stop both
    uv run python tools/desk_services.py start                             start both in the background (prints env)
    uv run python tools/desk_services.py stop                              stop what `start` started

What it sets up, in out/services/ (all local, nothing leaves 127.0.0.1):

- an RSA key pair standing in for Pravah's authorisation server (lab 8's DemoAuthorisationServer), so this lab never
  writes into lab 8's folder; the MCP server gets only the public key;
- one SQLite store for the fake API (labs/shared/pravah_api, seeded world, clock 2027-01-11 10:00 IST), opened by both
  processes: the MCP server books in it, and the tests read its audit log through the API's admin routes;
- an access token for the desk's service account STF-JAVA-01 with the scopes pravah.read and pravah.book, issued for
  this MCP server (its audience), valid for two hours.

The Java side reads DESK_MCP_URL, DESK_MCP_TOKEN, PRAVAH_API_URL and PRAVAH_ADMIN_TOKEN from the environment.
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import signal
import subprocess
import sys
import time
from pathlib import Path

import httpx

LAB = Path(__file__).resolve().parents[1]                     # labs/m14-java-service-desk
LABS = LAB.parent
OUT = LAB / "out" / "services"
M08 = LABS / "m08-mcp-server"
API_SRC = LABS / "shared" / "pravah_api" / "src"
DESK_ACCOUNT = "STF-JAVA-01"                                  # the M14 service-desk integration in the seed data
SCOPES = "pravah.read pravah.book"                            # no pravah.ticket: the desk does not raise tickets here


def lab8_package() -> Path:
    """Lab 8's reference package, or the learner's own when the download has no solution/ (as lab 8 does for lab 7)."""
    for name in (os.environ.get("MCP_PKG"), "solution", "starter"):
        if name and (M08 / name / "pravah_mcp" / "serve_http.py").exists():
            return M08 / name
    raise SystemExit(f"lab 8's server is missing: keep this lab next to {M08} (labs/m08-mcp-server), as in the repository")


def child_env() -> dict[str, str]:
    env = dict(os.environ)
    env["PYTHONPATH"] = os.pathsep.join([str(lab8_package()), str(API_SRC), env.get("PYTHONPATH", "")]).rstrip(os.pathsep)
    env.setdefault("PYTHONUNBUFFERED", "1")
    return env


def mint_token(mcp_port: int) -> str:
    sys.path[:0] = [str(lab8_package()), str(API_SRC)]
    from pravah_mcp import config                              # noqa: E402  (lab 8, on the path just above)
    from pravah_mcp.auth import DemoAuthorisationServer        # noqa: E402
    issuer = DemoAuthorisationServer(OUT / "keys")             # creates out/services/keys/{private,public}.pem once
    return issuer.mint(DESK_ACCOUNT, SCOPES, config.resource_url("127.0.0.1", mcp_port), client_id="pravah-desk-java",
                       lifetime_s=7200)


def admin_token() -> str:
    sys.path[:0] = [str(API_SRC)]
    from pravah_api import demo_token                          # noqa: E402
    return demo_token("ADMIN")


def wait_until(check, what: str, seconds: float, procs: list[subprocess.Popen]) -> None:
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        for p in procs:
            if p.poll() is not None:
                raise SystemExit(f"{what}: a service exited early with code {p.returncode}; see {OUT}/*.log")
        try:
            if check():
                return
        except httpx.HTTPError:
            pass
        time.sleep(0.3)
    raise SystemExit(f"{what} did not start within {seconds:.0f} s; see {OUT}/*.log")


def start(api_port: int, mcp_port: int) -> tuple[list[subprocess.Popen], dict[str, str]]:
    OUT.mkdir(parents=True, exist_ok=True)
    db = OUT / "pravah.db"
    for stale in (db, db.with_suffix(".db-wal"), db.with_suffix(".db-shm")):
        stale.unlink(missing_ok=True)                          # a fresh seeded world for every run
    token = mint_token(mcp_port)
    env = child_env()
    py = sys.executable
    api_log = open(OUT / "pravah-api.log", "w", encoding="utf-8")
    mcp_log = open(OUT / "mcp-server.log", "w", encoding="utf-8")
    api = subprocess.Popen([py, "-m", "pravah_api.cli", "serve", "--db", str(db), "--port", str(api_port),
                            "--log-level", "warning"], env=env, stdout=api_log, stderr=subprocess.STDOUT)
    procs = [api]
    wait_until(lambda: httpx.get(f"http://127.0.0.1:{api_port}/health", timeout=2).status_code == 200,
               "the fake Pravah API", 60, procs)
    mcp = subprocess.Popen([py, "-m", "pravah_mcp.serve_http", "--port", str(mcp_port), "--db", str(db),
                            "--public-key", str(OUT / "keys" / "public.pem")], env=env, stdout=mcp_log,
                           stderr=subprocess.STDOUT)
    procs.append(mcp)
    # An unauthenticated POST must be refused with 401: that is also the check that the server is up.
    wait_until(lambda: httpx.post(f"http://127.0.0.1:{mcp_port}/mcp", timeout=2).status_code == 401,
               "lab 8's MCP server", 90, procs)
    exported = {"DESK_MCP_URL": f"http://127.0.0.1:{mcp_port}", "DESK_MCP_TOKEN": token,
                "PRAVAH_API_URL": f"http://127.0.0.1:{api_port}", "PRAVAH_ADMIN_TOKEN": admin_token()}
    return procs, exported


def stop(procs: list[subprocess.Popen]) -> None:
    for p in reversed(procs):
        if p.poll() is None:
            p.terminate()
    for p in procs:
        try:
            p.wait(timeout=10)
        except subprocess.TimeoutExpired:
            p.kill()


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("action", choices=["run", "start", "stop"])
    ap.add_argument("--api-port", type=int, default=int(os.environ.get("PRAVAH_API_PORT", "8088")))
    ap.add_argument("--mcp-port", type=int, default=int(os.environ.get("PRAVAH_MCP_PORT", "8765")))
    ap.add_argument("command", nargs=argparse.REMAINDER, help="for run: the command after --")
    a = ap.parse_args()
    if a.action == "stop":
        pids = OUT / "pids.json"
        for pid in json.loads(pids.read_text()) if pids.exists() else []:
            try:
                os.kill(pid, signal.SIGTERM)
            except ProcessLookupError:
                pass
        pids.unlink(missing_ok=True)
        print("stopped")
        return 0
    procs, exported = start(a.api_port, a.mcp_port)
    print(f"services: fake Pravah API {exported['PRAVAH_API_URL']}, lab 8's MCP server {exported['DESK_MCP_URL']}/mcp"
          f" (token for {DESK_ACCOUNT}, scopes {SCOPES})", flush=True)
    if a.action == "start":
        (OUT / "pids.json").write_text(json.dumps([p.pid for p in procs]))
        (OUT / "services.env").write_text("".join(f"export {k}={v}\n" for k, v in exported.items()))
        print(f"source {OUT / 'services.env'}   # then run the desk; `stop` ends the services")
        return 0
    command = a.command[1:] if a.command[:1] == ["--"] else a.command
    if not command:
        stop(procs)
        raise SystemExit("run needs a command after --")
    command[0] = shutil.which(command[0]) or command[0]       # mvn is mvn.cmd on Windows
    try:
        return subprocess.call(command, env={**os.environ, **exported})
    finally:
        stop(procs)


if __name__ == "__main__":
    sys.exit(main())
