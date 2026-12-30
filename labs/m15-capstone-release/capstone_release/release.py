"""The release, in one command: refuse changed inputs, run every suite against the frozen ones, write the reports,
the README and the checklist.

    uv run python -m capstone_release.release                         # solution/: all suites, a 30-minute soak test
    uv run python -m capstone_release.release --pkg starter           # yours
    uv run python -m capstone_release.release --minutes 1 --replay-speed 20   # what verify.sh runs (about 2 minutes)
    uv run python -m capstone_release.release --only soak --minutes 25 --stop-after 27
    uv run python -m capstone_release.release --skip soak             # every suite but the soak test
    uv run python -m capstone_release.release --with-java             # also lab 14 (Ollama and PostgreSQL running)

`make release` runs the first line. Each suite's report lands in release/reports/ stamped with the manifest's digest,
so a release can run in parts (for example the soak test on its own) and the checklist still accepts only reports
made against the current freeze. Exit codes: 0 when every suite that ran met the bars that decide it, 1 when one
did not, 3 when the inputs changed since the freeze (nothing is run).
"""
from __future__ import annotations

import argparse
import json
import platform
import sys
import time
from pathlib import Path
from typing import Any

from . import freeze, suites as S
from .paths import Capstone, capstone, rel

ORDER = ["gate", "security", "cost", "service", "deploy", "routing", "soak", "java"]


def machine() -> str:
    try:
        cpu = next(line.split(":", 1)[1].strip() for line in Path("/proc/cpuinfo").read_text().splitlines()
                   if line.startswith("model name"))
    except (OSError, StopIteration):
        cpu = platform.processor() or platform.machine()
    import os
    return f"{platform.system()}, {cpu}, {os.cpu_count()} logical CPUs"


def iso(t: float) -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(t))


def markdown(rep: dict[str, Any], m: dict[str, Any]) -> str:
    g = m["git"]
    head = [f"# {rep['title']} ({rep['lab']}): {rep['status'].upper()}", "",
            f"Release {m['release']['name']} {m['release']['version']}, manifest `{m['digest'][:12]}` (frozen "
            f"{m['frozen_at']}"
            + (f", commit `{g['commit'][:12]}`{', tree dirty' if g.get('dirty') else ''}" if g.get("commit") else "")
            + f"); ran {rep['started']} for {rep['seconds']:.0f} s on {rep['machine']}, Python {rep['python']}.",
            "", f"Environment: {rep['environment']}.", "", rep["summary"] + ".", ""]
    if rep.get("bars"):
        head += ["| Bar | Measured | Required | Met | Decides the release |", "|---|---|---|---|---|"]
        for b in rep["bars"]:
            met = "yes" if b["met"] else ("reported" if b["met"] is None else "**no**")
            head.append(f"| {b['name']} | {b['measured']} | {b['bar']} | {met} | {'yes' if b['decides'] else 'no'} |")
        head.append("")
    body = rep.get("markdown") or ""
    if rep.get("error"):
        body += f"\n\n```text\n{rep['error']}\n```"
    cmds = ["", "## Commands", "", "```console", *(f"$ {c}" for c in rep.get("commands", [])), "```", "",
            f"The full output is in `{rep['suite']}.log` next to this file."]
    return "\n".join(head) + "\n" + body.strip() + "\n" + "\n".join(cmds) + "\n"


def write(cap: Capstone, rep: dict[str, Any], m: dict[str, Any]) -> None:
    """The report as JSON and Markdown, with paths inside the repository shown relative to it."""
    cap.reports.mkdir(parents=True, exist_ok=True)
    text = S.local(json.dumps(rep, indent=1, ensure_ascii=False, default=str))
    (cap.reports / f"{rep['suite']}.json").write_text(text + "\n", encoding="utf-8")
    (cap.reports / f"{rep['suite']}.md").write_text(S.local(markdown(rep, m)), encoding="utf-8")


def run_suite(name: str, cap: Capstone, m: dict[str, Any], opts: S.Options, i: int, n: int) -> dict[str, Any]:
    title, lab, fn = S.SUITES[name]
    ctx = S.Ctx(cap, m, opts, name)
    ctx.log.parent.mkdir(parents=True, exist_ok=True)
    ctx.log.write_text(f"{title} ({lab}) for manifest {m['digest'][:12]}, started {iso(time.time())}\n",
                       encoding="utf-8")
    print(f"[{i}/{n}] {name} ({lab}) ...", flush=True)
    start = time.time()
    try:
        res = fn(ctx)
    except Exception as e:                           # a suite that crashes is a failed suite, not a crashed release
        res = {"status": "error", "summary": f"the suite crashed: {type(e).__name__}: {e}", "error": repr(e)}
    end = time.time()
    rep = {"suite": name, "title": title, "lab": lab, "status": res.get("status", "error"),
           "summary": res.get("summary", ""), "manifest_digest": m["digest"],
           "release": f"{m['release']['name']} {m['release']['version']}", "commit": m["git"].get("commit"),
           "started": iso(start), "finished": iso(end), "finished_epoch": round(end, 3), "seconds": round(end - start, 1),
           "environment": S.environment_note(name), "python": S.python_version(), "machine": machine(),
           "commands": ctx.commands, "bars": res.get("bars", []), "fields": res.get("fields", {}),
           "markdown": res.get("markdown", ""), "error": res.get("error"), "details": res.get("details", {})}
    write(cap, rep, m)
    print(f"      {rep['status'].upper()} in {rep['seconds']:.0f} s: {rep['summary']}", flush=True)
    for b in rep["bars"]:
        if not b["decides"] and b["met"] is False:
            print(f"      reported, not met: {b['name']}: {b['measured']} (bar {b['bar']})", flush=True)
        if b["decides"] and not b["met"]:
            print(f"      FAILED: {b['name']}: {b['measured']} (bar {b['bar']})", flush=True)
    if rep.get("error"):
        print("      " + str(rep["error"]).replace("\n", "\n      ")[:2000], flush=True)
    return rep


def summary(cap: Capstone, m: dict[str, Any]) -> dict[str, Any]:
    reps = {}
    for p in sorted(cap.reports.glob("*.json")):
        if p.stem in S.SUITES:
            r = json.loads(p.read_text(encoding="utf-8"))
            reps[p.stem] = {k: r.get(k) for k in ("status", "summary", "manifest_digest", "finished", "seconds")}
    doc = {"manifest_digest": m["digest"], "written": iso(time.time()), "suites": reps}
    (cap.reports / "summary.json").write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    return doc


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--pkg", default=None, help="solution (default), starter, or the path of a capstone folder")
    ap.add_argument("--only", default="", help="comma-separated suites: " + ", ".join(ORDER))
    ap.add_argument("--skip", default="", help="comma-separated suites to leave out")
    ap.add_argument("--minutes", type=float, default=None, help="soak minutes (default: release.toml, 30)")
    ap.add_argument("--stop-after", type=float, default=0.0,
                    help="soak: stop waiting for requests in flight this many minutes after the first arrival")
    ap.add_argument("--replay-speed", type=float, default=1.0, help="soak: 1 is the recorded timing")
    ap.add_argument("--phoenix", default=None, help="soak: also send the spans to this Phoenix")
    ap.add_argument("--with-java", action="store_true", help="also run lab 14's tests (Ollama and PostgreSQL)")
    ap.add_argument("--verbose", action="store_true", help="print every suite's own output")
    ap.add_argument("--no-readme", action="store_true", help="do not regenerate README.md afterwards")
    ap.add_argument("--no-check", action="store_true", help="do not run the checklist afterwards")
    a = ap.parse_args(argv)
    cap = capstone(a.pkg)
    m = freeze.load(cap)
    print(f"Release {m['release']['name']} {m['release']['version']} ({cap.name}): manifest {m['digest'][:12]}, "
          f"frozen {m['frozen_at']}; routing policy {m['routing_policy']['version']} ({m['routing_policy']['source']})")
    diff = freeze.changes(m, cap)
    if diff:
        print(f"REFUSED: {len(diff)} inputs changed since the freeze, so this would not be the release that was frozen:")
        print("\n".join(f"  {d}" for d in diff[:15]) + (f"\n  ... and {len(diff) - 15} more" if len(diff) > 15 else ""))
        print("Undo the changes, or freeze again (make freeze) and run every suite again.")
        return freeze.EXIT_CHANGED
    n_in = freeze.inputs_count(m)
    print(f"inputs: {n_in} of {n_in} unchanged since the freeze")
    if a.with_java and not m.get("with_java"):
        print("REFUSED: --with-java needs a freeze that includes lab 14 (make freeze WITH_JAVA=1)")
        return freeze.EXIT_CHANGED
    only = [s for s in a.only.split(",") if s]
    skip = {s for s in a.skip.split(",") if s}
    unknown = [s for s in [*only, *skip] if s not in S.SUITES]
    if unknown:
        raise SystemExit(f"unknown suite(s) {', '.join(unknown)}: use {', '.join(ORDER)}")
    # java always gets a report: "not run" unless --with-java, so the README can say so instead of guessing.
    chosen = [s for s in (only or ORDER) if s not in skip]
    opts = S.Options(minutes=a.minutes, stop_after=a.stop_after, replay_speed=a.replay_speed, phoenix=a.phoenix,
                     with_java=a.with_java or "java" in only, verbose=a.verbose)
    reps = [run_suite(s, cap, m, opts, i, len(chosen)) for i, s in enumerate(chosen, 1)]
    after = freeze.changes(m, cap)
    if after:
        print(f"inputs changed DURING the release ({len(after)}): these reports do not describe the frozen release")
        print("\n".join(f"  {d}" for d in after[:10]))
        return freeze.EXIT_CHANGED
    print(f"inputs: still unchanged after the suites; reports in {rel(cap.reports)}/")
    summary(cap, m)
    failed = [r["suite"] for r in reps if r["status"] in ("fail", "error")]
    if not a.no_readme:
        from . import readme
        readme.main(["--pkg", str(cap.root)])
    if not a.no_check:
        from . import checklist
        checklist.main(["--pkg", str(cap.root)])
    if failed:
        print(f"release: {', '.join(failed)} did not meet the bars that decide the release")
        return 1
    ran = [r["suite"] for r in reps if r["status"] not in ("not run", "not present")]
    print(f"release: every suite that ran met the bars that decide it ({', '.join(ran)})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
