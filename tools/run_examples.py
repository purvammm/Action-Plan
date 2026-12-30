#!/usr/bin/env python3
"""Example runner: executes every runnable worked example and python try-it task.

  python tools/run_examples.py --module m04 --update   # run and store real outputs
  python tools/run_examples.py                         # re-run all and compare with stored outputs
  python tools/run_examples.py --lesson m04-l3 --update
  python tools/run_examples.py --job m04-l3/ivf-recall --update   # one example or try-it (repeatable)
  python tools/run_examples.py --module m04 --no-models          # skip the examples that call a model
  python tools/run_examples.py --check-stale           # runs nothing: lists records whose code changed or that are missing
  python tools/run_examples.py --list                  # show what would run

Stored outputs live in research/example-outputs/<lesson>--<tab>.json and are what the app shows.
Each record's `code_sha` hashes the program exactly as it runs (tokens substituted; a try-it's tests appended to its
solution), so --only-missing and --check-stale see a change to the code or to a substituted model ID, price or fact.
They do not see a change to a tab's `files:`, to labs/data or to lab code that an example imports; a compare run
catches those for the deterministic examples.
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
    # The server the examples use: OLLAMA_HOST (a private `WITH_OLLAMA_PRIVATE=1 with-ollama` server runs on another port).
    host = os.environ.get("OLLAMA_HOST") or "http://127.0.0.1:11434"
    host = host if "://" in host else "http://" + host
    try:
        import urllib.request
        out["ollama"] = json.loads(urllib.request.urlopen(host.rstrip("/") + "/api/version", timeout=2).read())["version"]
    except Exception:  # noqa: BLE001 - no server running: the record carries no Ollama version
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


def job_code(kind, tab, matrix, facts=None) -> str:
    """The program exactly as it runs: tokens substituted; for a python try-it, the solution followed by its tests."""
    if kind == "tryit":
        return substitute_code_tokens(tab.get("solution", ""), matrix, facts) + "\n\n" + tab.get("tests", "") + \
            "\nprint('all tests passed')\n"
    return substitute_code_tokens(tab.get("code", ""), matrix, facts)


def code_sha(code: str) -> str:
    """The `code_sha` stored in every record."""
    return hashlib.sha256(code.encode()).hexdigest()[:16]


def calls_model(kind, tab) -> bool:
    """True for examples that call a model (a matrix `model:` key, or the Ollama service)."""
    return kind == "example" and (bool(tab.get("model")) or "ollama" in (tab.get("services") or []))


def check_stale(jobs, matrix, facts, modules=None, lessons=None, scoped=False) -> int:
    """List records whose code changed since they ran (stale), that do not exist (missing) or that stored a failed run;
    without --job/--no-models also records that no example or try-it produces any more (orphaned). Runs nothing."""
    counts = {"stale": 0, "missing": 0, "failed": 0, "orphaned": 0}
    expected = set()
    for kind, lid, tab in jobs:
        tid = tab.get("id", "")
        p = example_output_path(lid, tid)
        expected.add(p.name)
        what = "model " + str(tab.get("model") or "ollama") if calls_model(kind, tab) else \
            ("try-it" if kind == "tryit" else
             "deterministic" if tab.get("deterministic", True) else "not deterministic, no model")
        if not p.exists():
            counts["missing"] += 1
            print(f"[MISSING] {lid}/{tid} ({what}): no stored output")
            continue
        rec = json.loads(p.read_text(encoding="utf-8"))
        sha = code_sha(job_code(kind, tab, matrix, facts))
        if rec.get("code_sha") != sha:
            counts["stale"] += 1
            print(f"[STALE] {lid}/{tid} ({what}): recorded {rec.get('ran')} for code {rec.get('code_sha')}, "
                  f"the code is now {sha}")
        elif rec.get("rc") != 0:
            counts["failed"] += 1
            print(f"[FAILED] {lid}/{tid} ({what}): the stored run exited {rec.get('rc')}")
    if not scoped:
        for p in sorted(OUTPUTS.glob("*.json")):
            lid = p.stem.split("--")[0]
            if (modules and lid.split("-")[0] not in modules) or (lessons and lid not in lessons):
                continue
            if p.name not in expected:
                counts["orphaned"] += 1
                print(f"[ORPHANED] {p.relative_to(ROOT)}: no runnable example or python try-it has this id "
                      "(the build still embeds it)")
    print(f"\n{len(jobs)} job(s): " + ", ".join(f"{n} {k}" for k, n in counts.items()))
    return 1 if any(counts.values()) else 0


def run_job(kind, lid, tab, matrix, timeout_default=180, facts=None):
    tmp = Path(tempfile.mkdtemp(prefix="ex-"))
    try:
        data_dir = LABS / "data" / "pravah"
        if data_dir.exists():
            (tmp / "data").symlink_to(data_dir)
        env = os.environ.copy()
        env["PYTHONHASHSEED"] = "0"
        env["PRAVAH_DATA"] = str(data_dir)
        # Hugging Face models load from the local cache (tools/dev/setup-sandbox.sh's hf step fills it), so a run makes
        # no requests to the Hub; HF_HUB_OFFLINE=0 in the environment allows downloads.
        env.setdefault("HF_HUB_OFFLINE", "1")
        env.setdefault("OLLAMA_HOST", "http://127.0.0.1:11434")
        code = job_code(kind, tab, matrix, facts)
        if kind == "tryit":
            f = tmp / (tab.get("file") or "task.py")
            f.write_text(code, encoding="utf-8")
            cmd = [PY, f.name]
        else:
            run = tab["run"]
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
                "code_sha": code_sha(code)}
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--module", action="append")
    ap.add_argument("--lesson", action="append")
    ap.add_argument("--update", action="store_true", help="store outputs (otherwise compare)")
    ap.add_argument("--job", action="append", metavar="LESSON/TAB",
                    help="only this example tab or python try-it, e.g. m04-l3/ivf-recall (repeatable)")
    ap.add_argument("--no-models", action="store_true", help="skip the examples that call a model")
    ap.add_argument("--only-missing", action="store_true", help="with --update: skip examples already recorded with the same code")
    ap.add_argument("--check-stale", action="store_true",
                    help="run nothing: list stale, missing and failed records (exit 1 if any)")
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
    if args.job:
        wanted = set(args.job)
        unknown = wanted - {f"{lid}/{tab.get('id')}" for _, lid, tab in jobs}
        if unknown:
            print("no runnable example or python try-it: " + ", ".join(sorted(unknown)))
            sys.exit(2)
        jobs = [j for j in jobs if f"{j[1]}/{j[2].get('id')}" in wanted]
    if args.no_models:
        jobs = [j for j in jobs if not calls_model(j[0], j[2])]
    if args.check_stale:
        sys.exit(check_stale(jobs, matrix, data["facts"], set(args.module or []), set(args.lesson or []),
                             scoped=bool(args.job or args.no_models)))
    if args.only_missing:
        keep = []
        for kind, lid, tab in jobs:
            p = example_output_path(lid, tab.get("id", ""))
            if p.exists():
                rec = json.loads(p.read_text())
                if rec.get("code_sha") == code_sha(job_code(kind, tab, matrix, data["facts"])) and rec.get("rc") == 0:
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
                varied = " (model output varied; recording kept)" if calls_model(kind, tab) else \
                    " (output varied: not deterministic; recording kept)"
                print(f"[ok{'' if same else varied}] {label}")
    print(f"\n{len(jobs)} job(s), {failures} failure(s)")
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()
