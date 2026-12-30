"""MCP Inspector's CLI against the real servers: one request per run, as a CI smoke test would make them.

    python -m pravah_mcp.inspect_run            the stdio server, then the HTTP server; ends with a check line
    python -m pravah_mcp.inspect_run --show     also print each command and Inspector's raw JSON

It runs `npx -y @modelcontextprotocol/inspector@2.21.0 --cli` (Node.js 22.23.4+, 24.22.1+ or 26.12.1+). The
first run installs the pinned version and its dependencies, 121 MB in the npm cache of the build sandbox; later
runs work offline. Over stdio Inspector starts `python -m pravah_mcp` itself for every request, with Kavya Joshi's
API token and one shared store file, so the second booking with the same idempotency key reaches a new server
process and still books nothing new. Over HTTP it first calls without a token, which must fail with exit code 3,
then with Kavya's bearer token.

Exit codes from Inspector (its CLI documentation): 0 ok, 3 authentication, 4 unreachable, 5 the server said no
(including a tool result with isError: true), 6 a --strict schema-portability error.
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any

from pravah_api import Store, demo_token

from . import config
from .auth import DemoAuthorisationServer
from .client import HttpServer

INSPECTOR = "@modelcontextprotocol/inspector@2.21.0"
QUESTION = ("I reported E-17 to Pravah Assist within an hour of riding through a flooded street. The water never "
            "reached the floorboard and I have not charged the scooter since. Will the warranty cover water damage?")
EXPECTED_TOOLS = ["lookup_vehicle", "check_warranty", "find_slots", "book_slot", "create_ticket", "search_manual"]


def npx() -> str | None:
    return shutil.which("npx") or shutil.which("npx.cmd")


class Inspector:
    def __init__(self, show: bool) -> None:
        self.show, self.failures = show, []
        self.base = [npx(), "--prefer-offline", "-y", INSPECTOR, "--cli", "--format", "json", "--quiet"]

    def run(self, label: str, args: list[str], want_exit: int = 0) -> dict[str, Any]:
        p = subprocess.run(self.base + args, capture_output=True, text=True, timeout=300, encoding="utf-8")
        if self.show:
            print(f"    $ npx -y {INSPECTOR} --cli {' '.join(args)}\n    {p.stdout.strip()[:400]}\n    {p.stderr.strip()[:300]}")
        try:
            out = json.loads(p.stdout) if p.stdout.strip() else {}
        except ValueError:
            out = {}
        try:
            err = json.loads(p.stderr.strip().splitlines()[-1]) if p.stderr.strip() else {}
        except (ValueError, IndexError):
            err = {}
        if p.returncode != want_exit:
            self.failures.append(f"{label}: exit {p.returncode}, expected {want_exit}: {p.stderr.strip()[-300:]}")
        return {"exit": p.returncode, "result": out.get("result") or {}, "error": (err.get("error") or {})}

    def line(self, label: str, r: dict[str, Any], summary: str) -> None:
        print(f"  {label:<52} exit {r['exit']}  {summary}")


def structured(r: dict[str, Any]) -> dict[str, Any]:
    return r["result"].get("structuredContent") or {}


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--show", action="store_true", help="print each command and the raw JSON")
    a = ap.parse_args(argv)
    if npx() is None:
        print("MCP Inspector: skipped, npx was not found (install Node.js 22.23.4+, 24.22.1+ or 26.12.1+)")
        return 2
    ins = Inspector(a.show)
    with tempfile.TemporaryDirectory() as tmp:
        db = Path(tmp) / "pravah.db"
        Store(db, reset=True).close()                       # one seeded world for every Inspector request below
        env = {"PRAVAH_TOKEN": demo_token("CUS-0001"), "PRAVAH_API_DB": str(db), "PYTHONPATH": str(config.PKG_DIR)}
        env.update({k: os.environ[k] for k in ("PRAVAH_DATA", "MITRA_V0_DIR", "OLLAMA_HOST") if k in os.environ})
        stdio = [x for k, v in env.items() for x in ("-e", f"{k}={v}")] + [
            "--cwd", str(config.PKG_DIR), sys.executable, "-m", "pravah_mcp"]
        print(f"MCP Inspector {INSPECTOR.rsplit('@', 1)[1]} (CLI), one request per run")
        print("over stdio: Inspector starts python -m pravah_mcp for each request, as Kavya Joshi (CUS-0001)")
        r = ins.run("initialize", stdio + ["--method", "initialize"])
        legacy = r["result"].get("protocolVersion")
        r2 = ins.run("initialize modern", stdio + ["--protocol-era", "modern", "--method", "initialize"])
        ins.line("initialize (default era, then modern)", r2, f"{legacy}, then {r2['result'].get('protocolVersion')}")
        if (legacy, r2["result"].get("protocolVersion")) != ("2025-11-25", "2026-07-28"):
            ins.failures.append(f"initialize: protocol versions {legacy}, {r2['result'].get('protocolVersion')}")
        r = ins.run("tools/list --strict", stdio + ["--method", "tools/list", "--strict"])
        names = [t["name"] for t in r["result"].get("tools", [])]
        ins.line("tools/list --strict", r, f"{len(names)} tools, no portability errors: {', '.join(names)}")
        if names != EXPECTED_TOOLS:
            ins.failures.append(f"tools/list: {names}")
        r = ins.run("find_slots", stdio + ["--method", "tools/call", "--tool-name", "find_slots",
                                           "--tool-arg", "centre=PNQ-HDP", "--tool-arg", "date_from=2027-01-18",
                                           "--tool-arg", "date_to=2027-01-18", "--tool-arg", "service_type=periodic_service",
                                           "--tool-arg", "time_window=afternoon"])
        s = structured(r)
        ins.line("tools/call find_slots (Hadapsar, 18 January)", r,
                 f"{s.get('total_free_slots')} free in the afternoon, first {', '.join(x['time'] for x in s.get('free_slots', [])[:3])}")
        book = ["--method", "tools/call", "--tool-name", "book_slot", "--tool-arg", "slot_id=PNQ-HDP-20270118-1200",
                "--tool-arg", "vehicle_id=PRVSP25A0000871", "--tool-arg", "service_type=periodic_service",
                "--tool-arg", "idempotency_key=inspector-demo-0001"]
        first = ins.run("book_slot", stdio + book)
        again = ins.run("book_slot again", stdio + book)
        b1, b2 = structured(first), structured(again)
        ins.line("tools/call book_slot, key inspector-demo-0001", first,
                 f"{b1.get('booking_id')}, idempotent_replay {str(b1.get('idempotent_replay')).lower()}")
        ins.line("  the same call again (a new server process)", again,
                 f"{b2.get('booking_id')}, idempotent_replay {str(b2.get('idempotent_replay')).lower()}")
        if not (b1.get("booking_id") and b1.get("booking_id") == b2.get("booking_id") and b2.get("idempotent_replay")):
            ins.failures.append("book_slot: the retry with the same key was not an idempotent replay")
        r = ins.run("lookup_vehicle", stdio + ["--method", "tools/call", "--tool-name", "lookup_vehicle",
                                               "--tool-arg", "registration=KA03ZZ0917"], want_exit=5)
        text = " ".join(c.get("text", "") for c in r["result"].get("content", []))
        err = json.loads(text.partition(": ")[2] or "{}") if "{" in text else {}
        ins.line("tools/call lookup_vehicle KA03ZZ0917 (Arjun's)", r,
                 f"{r['error'].get('code')}: {err.get('status')} {err.get('code')}, \"{err.get('message')}\"")
        r = ins.run("search_manual", stdio + ["--method", "tools/call", "--tool-name", "search_manual",
                                              "--tool-arg", f"query={QUESTION}"])
        hits = structured(r).get("passages", [])
        ins.line("tools/call search_manual (RQ-010, E-17 cover)", r,
                 ", ".join(f"{p['id']} {p['score']:.2f}" for p in hits))
        if [p["id"] for p in hits[:2]] != ["warranty-v2#water-damage", "roadside-assistance#flooded-scooter"]:
            ins.failures.append(f"search_manual: {[p['id'] for p in hits]}")
        r = ins.run("resources/read centres", stdio + ["--method", "resources/read", "--uri", "pravah://centres"])
        centres = json.loads(r["result"].get("contents", [{}])[0].get("text", "[]"))
        ins.line("resources/read pravah://centres", r, f"{len(centres)} centres: {', '.join(c['code'] for c in centres)}")
        r = ins.run("resources/read booking", stdio + ["--method", "resources/read",
                                                       "--uri", "pravah://bookings/PRV-PNQ-2027-004512"])
        bk = json.loads(r["result"].get("contents", [{}])[0].get("text", "{}"))
        ins.line("resources/read pravah://bookings/PRV-PNQ-2027-004512", r,
                 f"{bk.get('status')}, {bk.get('weekday')} {bk.get('date')} {bk.get('time')} at {bk.get('centre_name')}")
        r = ins.run("prompts/get", stdio + ["--method", "prompts/get", "--prompt-name", "book_service",
                                            "--prompt-args", "vehicle_id=PRVSP25A0000871", "centre=PNQ-BNR"])
        msg = (r["result"].get("messages") or [{}])[0]
        ins.line("prompts/get book_service", r, f"{msg.get('role')}: \"{(msg.get('content') or {}).get('text', '')[:58]}...\"")

        print("over Streamable HTTP: python -m pravah_mcp.serve_http, an OAuth resource server")
        auth = DemoAuthorisationServer(Path(tmp) / "as")
        with HttpServer(Path(tmp) / "as" / "public.pem") as server:
            http = ["--transport", "http", "--server-url", server.url, "--stored-auth-only"]
            r = ins.run("http no token", http + ["--method", "tools/list"], want_exit=3)
            ins.line("tools/list without a token", r, f"{r['error'].get('code')}: the server requires a bearer token")
            token = auth.mint("CUS-0001", f"{config.SCOPE_READ} {config.SCOPE_BOOK} {config.SCOPE_TICKET}", server.url)
            r = ins.run("http token", http + ["--header", f"Authorization: Bearer {token}", "--method", "tools/list"])
            ins.line("tools/list with Kavya's bearer token", r, f"{len(r['result'].get('tools', []))} tools")
    for f in ins.failures:
        print(f"  - {f}")
    ok = not ins.failures
    print(f"check: every Inspector request gave the expected exit code and result{'' if ok else ' - NO'}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
