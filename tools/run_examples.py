#!/usr/bin/env python3
"""Example runner: executes every runnable worked example and python try-it task.

  python tools/run_examples.py --module m04 --update   # run and store real outputs
  python tools/run_examples.py                         # re-run all and compare with stored outputs
  python tools/run_examples.py --lesson m04-l3 --update
  python tools/run_examples.py --list                  # show what would run

Stored outputs live in research/example-outputs/<lesson>--<tab>.json and are what the app shows.
Deterministic examples must reproduce exactly; model-calling examples must run without error
(their text may vary, so the stored recording is what the page shows, labelled with model and date).

Services: examples that declare `services: [ollama|pg|qdrant]` need those servers. If they are not
reachable, the runner re-executes itself under the sandbox wrappers in /root/.cache/tools/bin
(with-ollama, with-pg, with-qdrant), or you can start them yourself (learner machines).
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
import platform
import re
import shutil
import socket
import subprocess
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from content_lib import LABS, OUTPUTS, ROOT, example_output_path, load_content, matrix_models, substitute_code_tokens  # noqa: E402

WRAPPERS = Path("/root/.cache/tools/bin")
PY = os.environ.get("COURSE_PYTHON", sys.executable)
DEFAULT_FILES = {"python": "example.py", "bash": "example.sh", "shell": "example.sh", "sql": "example.sql",
                 "java": "Example.java", "console": "example.sh"}


def port_open(port: int) -> bool:
    with socket.socket() as s:
        s.settimeout(0.3)
        return s.connect_ex(("127.0.0.1", port)) == 0


SERVICE_PORTS = {"ollama": 11434, "pg": 5432, "qdrant": 6333}
SERVICE_WRAPPER = {"ollama": "with-ollama", "pg": "with-pg", "qdrant": "with-qdrant"}


def versions():
    out = {"python": platform.python_version(), "os": f"{platform.system()} {platform.machine()}"}
    try:
        import importlib.metadata as md
        for pkg in ("numpy", "pydantic", "tiktoken", "transformers", "openai", "anthropic", "httpx", "mcp",
                    "langgraph", "sentence-transformers", "rank-bm25", "qdrant-client", "psycopg", "fastapi"):
            try:
                out[pkg] = md.version(pkg)
            except md.PackageNotFoundError:
                pass
    except Exception:  # noqa: BLE001
        pass
    if port_open(11434):
        try:
            import urllib.request
            out["ollama"] = json.loads(urllib.request.urlopen("http://127.0.0.1:11434/api/version", timeout=2).read())["version"]
        except Exception:  # noqa: BLE001
            pass
    return out


def normalise(s: str) -> str:
    s = s.replace("\r\n", "\n")
    s = "\n".join(line.rstrip() for line in s.split("\n"))
    return s.strip("\n")


def collect(data, modules=None, lessons=None):
    jobs = []
    for mid, mod in sorted(data["modules"].items()):
        if modules and mid not in modules:
            continue
        for path, L in mod["lessons"]:
            if not isinstance(L, dict):
                continue
            lid = L.get("id")
            if lessons and lid not in lessons:
                continue
            for t in (L.get("example") or {}).get("tabs") or []:
                if isinstance(t, dict) and t.get("run") in ("python", "shell", "sql", "java"):
                    jobs.append(("example", lid, t))
            for t in L.get("tryit") or []:
                if isinstance(t, dict) and t.get("type") == "python":
                    jobs.append(("tryit", lid, t))
    return jobs


def run_job(kind, lid, tab, matrix, timeout_default=180, facts=None):
    tmp = Path(tempfile.mkdtemp(prefix="ex-"))
    try:
        data_dir = LABS / "data" / "pravah"
        if data_dir.exists():
            (tmp / "data").symlink_to(data_dir)
        env = os.environ.copy()
        env["PYTHONHASHSEED"] = "0"
        env["PRAVAH_DATA"] = str(data_dir)
        env.setdefault("OLLAMA_HOST", "http://127.0.0.1:11434")
        if kind == "tryit":
            code = substitute_code_tokens(tab.get("solution", ""), matrix, facts) + "\n\n" + tab.get("tests", "") + \
                "\nprint('all tests passed')\n"
            f = tmp / (tab.get("file") or "task.py")
            f.write_text(code, encoding="utf-8")
            cmd = [PY, f.name]
        else:
            run = tab["run"]
            code = substitute_code_tokens(tab.get("code", ""), matrix, facts)
            fname = tab.get("file") or DEFAULT_FILES.get(run if run != "shell" else "shell", "example.txt")
            for extra in tab.get("files") or []:
                p = tmp / extra["name"]
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_text(substitute_code_tokens(extra.get("content", ""), matrix, facts), encoding="utf-8")
            f = tmp / fname
            f.write_text(code, encoding="utf-8")
            if run == "python":
                cmd = [PY, fname]
                env["PATH"] = str(Path(PY).parent) + os.pathsep + env.get("PATH", "")
            elif run == "shell":
                cmd = ["bash", "-e", fname]
                env["PATH"] = str(Path(PY).parent) + os.pathsep + str(WRAPPERS) + os.pathsep + env.get("PATH", "")
            elif run == "sql":
                dbname = "ex_" + hashlib.sha1(f"{lid}{tab.get('id')}".encode()).hexdigest()[:10]
                subprocess.run(["psql", "-q", "-X", "-d", "postgres", "-c", f"DROP DATABASE IF EXISTS {dbname}",
                                "-c", f"CREATE DATABASE {dbname}"], check=True, capture_output=True, env=env)
                cmd = ["psql", "-X", "-v", "ON_ERROR_STOP=1", "-d", dbname, "-f", fname]
            elif run == "java":
                cmd = ["java", fname]
            else:
                raise ValueError(run)
        timeout = int(tab.get("timeout", timeout_default))
        started = dt.datetime.now(dt.timezone.utc)
        try:
            p = subprocess.run(cmd, cwd=tmp, env=env, capture_output=True, text=True, timeout=timeout)
            rc, out, err = p.returncode, p.stdout, p.stderr
        except subprocess.TimeoutExpired as e:
            rc, out, err = 124, (e.stdout or b"").decode() if isinstance(e.stdout, bytes) else (e.stdout or ""), f"TIMEOUT after {timeout}s"
        secs = (dt.datetime.now(dt.timezone.utc) - started).total_seconds()
        out = out.replace(str(tmp), ".")
        err = err.replace(str(tmp), ".")
        return {"rc": rc, "stdout": out, "stderr": err[-4000:], "seconds": round(secs, 2),
                "code_sha": hashlib.sha256(code.encode()).hexdigest()[:16]}
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--module", action="append")
    ap.add_argument("--lesson", action="append")
    ap.add_argument("--update", action="store_true", help="store outputs (otherwise compare)")
    ap.add_argument("--only-missing", action="store_true", help="with --update: skip examples already recorded with the same code")
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--no-wrap", action="store_true", help=argparse.SUPPRESS)
    args = ap.parse_args()

    errs: list[str] = []
    data = load_content(errors=errs)
    if errs:
        print("\n".join(errs))
        sys.exit(1)
    matrix = data["matrix"] or {"models": []}
    jobs = collect(data, set(args.module or []), set(args.lesson or []))
    if args.only_missing:
        keep = []
        for kind, lid, tab in jobs:
            p = example_output_path(lid, tab.get("id", ""))
            if p.exists():
                rec = json.loads(p.read_text())
                code = tab.get("code", "") if kind == "example" else tab.get("solution", "")
                src = substitute_code_tokens(code, matrix, data["facts"])
                if kind == "tryit":
                    src = src + "\n\n" + tab.get("tests", "") + "\nprint('all tests passed')\n"
                if rec.get("code_sha") == hashlib.sha256(src.encode()).hexdigest()[:16] and rec.get("rc") == 0:
                    continue
            keep.append((kind, lid, tab))
        jobs = keep
    if args.list:
        for kind, lid, tab in jobs:
            print(kind, lid, tab.get("id"), tab.get("run", "python"), tab.get("services") or [])
        return

    needed = sorted({s for _, _, t in jobs for s in (t.get("services") or [])})
    if needed and not args.no_wrap:
        wrap = [str(WRAPPERS / SERVICE_WRAPPER[s]) for s in needed if not port_open(SERVICE_PORTS[s])]
        wrap = [w for w in wrap if Path(w).exists()]
        if wrap:
            os.execv(wrap[0], wrap + [sys.executable, *sys.argv, "--no-wrap"])
    if any(t.get("run") == "sql" for _, _, t in jobs) and not port_open(5432):
        w = WRAPPERS / "with-pg"
        if w.exists() and not args.no_wrap:
            os.execv(str(w), [str(w), sys.executable, *sys.argv, "--no-wrap"])

    env_info = versions()
    today = dt.date.today().isoformat()
    OUTPUTS.mkdir(parents=True, exist_ok=True)
    failures = 0
    for kind, lid, tab in jobs:
        tid = tab.get("id")
        res = run_job(kind, lid, tab, matrix, facts=data["facts"])
        path = example_output_path(lid, tid)
        label = f"{lid}/{tid}"
        ok_run = res["rc"] == 0
        status = "ok" if ok_run else f"FAILED rc={res['rc']}"
        if args.update:
            if ok_run:
                rec = {"lesson": lid, "tab": tid, "kind": kind, "ran": today, "env": env_info,
                       "deterministic": tab.get("deterministic", True) if kind == "example" else True,
                       "model": tab.get("model"), "params": tab.get("params"), **res}
                if tab.get("model"):
                    mm = matrix_models(matrix).get(tab["model"])
                    rec["model_id"] = mm.get("id") if mm else tab["model"]
                path.write_text(json.dumps(rec, ensure_ascii=False, indent=1), encoding="utf-8")
            else:
                failures += 1
            print(f"[{status}] {label} ({res['seconds']}s)")
            if not ok_run:
                print("   stderr:", res["stderr"][-1500:])
                print("   stdout:", res["stdout"][-800:])
        else:
            if not path.exists():
                print(f"[MISSING] {label}: no stored output")
                failures += 1
                continue
            rec = json.loads(path.read_text())
            same = normalise(rec.get("stdout", "")) == normalise(res["stdout"])
            if not ok_run:
                failures += 1
                print(f"[{status}] {label}\n   {res['stderr'][-800:]}")
            elif rec.get("deterministic", True) and not same:
                failures += 1
                print(f"[MISMATCH] {label}: output differs from what the page shows")
            else:
                print(f"[ok{'' if same else ' (model output varied; recording kept)'}] {label}")
    print(f"\n{len(jobs)} job(s), {failures} failure(s)")
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()
