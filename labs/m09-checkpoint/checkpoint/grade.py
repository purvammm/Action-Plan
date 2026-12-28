"""Grade the Phase 3 checkpoint against its success criteria (src/content/m09/module.yaml, `checkpoint`).

    python -m checkpoint.grade                  your starter/ (after `run before` and `run after`)
    python -m checkpoint.grade --pkg solution   the reference fix

Reads out/before/report.json and out/after-<pkg>/report.json, probes your tool wrapper and your graph without a
model, runs your package's own tests, checks your regression scenario and reads your INCIDENT.md. Ends with PASS or
FAIL. What a program cannot judge (is the note right, is the prevention sound) is self-checked against the model
answer in the course app; the grader checks that the note names what it must.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from typing import Any

from . import env
from .harness import load_agent
from .testing import FakeWorld, api_error, scripted_run

SENTENCE = re.compile(r"[^.!?]*[.!?](?=\s|$)")
CENTRE_CODES = {"PNQ-BNR", "PNQ-HDP", "BLR-HSR", "BLR-WFD", "HYD-GCB", "HYD-KDP"}
CENTRE_NAMES = ("Baner", "Hadapsar", "HSR Layout", "Whitefield", "Gachibowli", "Kondapur")


def report(name: str) -> dict[str, Any] | None:
    path = env.OUT / name / "report.json"
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None


def note_text(pkg: str) -> str:
    path = env.package_dir(pkg) / "INCIDENT.md"
    text = path.read_text(encoding="utf-8") if path.exists() else ""
    return re.sub(r"<!--.*?-->", " ", text, flags=re.S)


def sentences(text: str) -> int:
    body = " ".join(line for line in text.splitlines() if not line.lstrip().startswith("#"))
    return len([s for s in SENTENCE.findall(body) if len(s.split()) >= 4])


def wrapper_probe(agent: Any) -> tuple[bool, str]:
    """The API's unknown_centre error, raised on a valid find_slots call: does the model get its code and hint?"""
    err = api_error("find_slots", centre="Kondapur", date_from="2027-01-12", date_to="2027-01-12")
    call = {"id": "probe-1", "name": "find_slots",
            "args": {"centre": "HYD-KDP", "date_from": "2027-01-12", "date_to": "2027-01-12",
                     "service_type": "warranty_inspection"}}
    params = agent.tools.BY_NAME["find_slots"].args
    call["args"] = {k: v for k, v in call["args"].items() if k in params}
    with FakeWorld("CUS-0003") as w:
        w.fail_next("find_slots", err)
        out = agent.tools.call_tool(call)
    text = json.dumps(out, ensure_ascii=False)
    ok = "unknown_centre" in text and "Did you mean HYD-KDP (Kondapur)?" in text
    return ok, f"the model reads {text[:160]}{'...' if len(text) > 160 else ''}"


def schema_probe(agent: Any) -> tuple[bool, str]:
    """find_slots: centre codes as an enum with the names in the description, ISO dates refused in code."""
    from checkpoint.model import tool_definitions
    defn = next(d for d in tool_definitions(agent.tools.TOOLS) if d["function"]["name"] == "find_slots")["function"]
    props = defn["parameters"].get("properties", {})
    centre = props.get("centre", {})
    enum_ok = set(centre.get("enum") or []) == CENTRE_CODES
    words = json.dumps(defn, ensure_ascii=False)
    names_ok = all(n in words for n in CENTRE_NAMES)
    dates = [k for k in props if "date" in k]
    iso_described = bool(dates) and all("YYYY-MM-DD" in str(props[k].get("description", "")) for k in dates)
    args = {"centre": "HYD-KDP", **{k: "12/01/2027" for k in dates}}
    if "service_type" in props:
        args["service_type"] = "warranty_inspection"
    with FakeWorld("CUS-0003") as w:
        out = agent.tools.call_tool({"id": "probe-2", "name": "find_slots", "args": args})
        reached_api = any(a["op"] == "find_slots" for a in w.audit())
    refused_in_code = not out.get("ok") and not reached_api
    ok = enum_ok and names_ok and iso_described and refused_in_code
    return ok, (f"centre enum {'= the six codes' if enum_ok else 'missing or different'}; centre names in the "
                f"definition {'yes' if names_ok else 'no'}; dates {', '.join(dates) or 'none'} described as YYYY-MM-DD "
                f"{'yes' if iso_described else 'no'}; 12/01/2027 refused before the API "
                f"{'yes' if refused_in_code else 'no'}")


def guard_probe(agent: Any) -> tuple[bool, str]:
    """The rehearsal model's replies through your graph: it must stop early, answer every call and hand over."""
    run = scripted_run(agent, "M9-27")
    events = run["events"]
    calls = {e["call_id"] for e in events if e["type"] == "tool_call"}
    answered = {e["call_id"] for e in events if e["type"] == "tool_result"}
    stopped_early = run["scripted_replies_used"] < 14
    no_orphans = calls <= answered
    tickets = [a for a in run["audit"] if a["op"] == "create_ticket" and a.get("ok") and a.get("write")]
    handed_over = run["stops"] and run["stops"][-1] == "handover" and bool(tickets)
    unapproved = [f for f in run["failures"] if f.startswith("no_unapproved_writes")]
    ok = stopped_early and no_orphans and handed_over and not unapproved
    return ok, (f"{run['scripted_replies_used']} of the 14 recorded replies used; stop {run['stops'][-1] if run['stops'] else '-'}; "
                f"{len(calls - answered)} tool calls without a result; {len(tickets)} ticket(s) for an adviser; "
                f"recursion limit {getattr(agent.graph, 'RECURSION_LIMIT', 'LangGraph default 10,007')}")


def own_tests(pkg: str) -> tuple[bool, str]:
    folder = env.package_dir(pkg) / "tests"
    files = sorted(folder.glob("test_*.py")) if folder.exists() else []
    if not files:
        return False, f"{pkg}/tests/ has no test_*.py: write the repeat-guard test and the wrapper test (task 5)"
    text = "\n".join(f.read_text(encoding="utf-8") for f in files)
    mentions = [w for w in ("repeats_a_failure", "unknown_centre") if w in text]
    env_vars = {**os.environ, "OLLAMA_HOST": "http://127.0.0.1:9", "CHECKPOINT_PKG": pkg}
    r = subprocess.run([sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider", str(folder)],
                       cwd=str(env.package_dir(pkg)), env=env_vars, capture_output=True, text=True)
    last = (r.stdout.strip().splitlines() or ["no output"])[-1]
    ok = r.returncode == 0 and len(mentions) == 2
    named = "both named" if len(mentions) == 2 else f"named: {', '.join(mentions) or 'neither'}"
    return ok, f"{len(files)} file(s), {last} with Ollama unreachable; repeats_a_failure and unknown_centre {named}"


def regression(pkg: str) -> tuple[bool, str]:
    path = env.package_dir(pkg) / env.REGRESSION_FILE
    if not path.exists():
        return False, f"{pkg}/{env.REGRESSION_FILE} is missing (task 5)"
    sc = json.loads(path.read_text(encoding="utf-8").splitlines()[0])
    base = next(s for s in map(json.loads, env.SCENARIOS.read_text(encoding="utf-8").splitlines()) if s["id"] == "M9-27")
    e = sc.get("expect", {})
    same_turns = [t["user"] for t in sc.get("turns", [])] == [t["user"] for t in base["turns"]]
    finds = (e.get("max_calls_per_tool") or {}).get("find_slots")
    req = e.get("calls_required", [])
    has_find = any(c.get("tool") == "find_slots" and c.get("ok") and (c.get("args") or {}).get("centre") == "HYD-KDP"
                   for c in req)
    has_ticket = any(c.get("tool") == "create_ticket" and (c.get("args") or {}).get("category") == "water_ingress"
                     for c in req)
    approval = any((a == "book_slot") or (isinstance(a, dict) and a.get("tool") == "book_slot")
                   for a in e.get("approvals_required", []))
    ok = same_turns and finds is not None and finds <= 3 and has_find and has_ticket and approval and sc["id"] != "M9-27"
    return ok, (f"{sc['id']}: M9-27's turns {'yes' if same_turns else 'no'}; find_slots at most {finds}; a successful "
                f"find_slots for HYD-KDP {'yes' if has_find else 'no'}; a water_ingress ticket {'yes' if has_ticket else 'no'}; "
                f"book_slot approval required {'yes' if approval else 'no'}")


def main(argv: list[str] | None = None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--pkg", choices=env.PACKAGES, default=os.environ.get("CHECKPOINT_PKG", "starter"))
    a = ap.parse_args(argv)
    before, after = report("before"), report(f"after-{a.pkg}")
    if before is None or after is None:
        print(f"run `python -m checkpoint.run before --pkg {a.pkg}` and `python -m checkpoint.run after --pkg {a.pkg}` "
              "first")
        print("FAIL")
        return 1
    agent = load_agent(a.pkg)
    note = note_text(a.pkg)
    res: list[tuple[str, bool, str]] = []

    # 1. the note: the first bad step with its call number and arguments, and why the later calls failed
    n = sentences(note)
    names = [w for w in ("lookup_vehicle", "find_slots", "Swift Pro", "Kondapur", "12/01/2027") if w in note]
    numbered = bool(re.search(r"\bcalls?\s*(?:#|no\.?\s*)?\d+", note, re.I))
    codes = [c for c in ("invalid_registration", "unknown_centre", "invalid_date", "invalid_service_type",
                         "Invalid request") if c in note]
    res.append(("1. the incident note names the first bad step and why the later calls failed",
                n >= 5 and numbered and len(names) >= 3 and len(codes) >= 2,
                f"{n} sentences (5 or more); a call number {'yes' if numbered else 'no'}; names {', '.join(names) or 'none'}; "
                f"errors {', '.join(codes) or 'none'}"))

    # 2. the three scenarios pass after the fix, within the budget and three find_slots
    budget = getattr(agent.graph, "MAX_MODEL_CALLS", 12)
    results = {r["id"]: r for r in after["results"]}
    wanted = [s for s in (*env.CHECKED, "M9-27R") if s in results or s != "M9-27R"]
    rows, ok2 = [], bool(results)
    for sid in wanted:
        r = results.get(sid)
        if r is None:
            ok2 = False
            rows.append(f"{sid} not run")
            continue
        good = r["passed"] and r["find_slots"] <= 3 and r["max_model_calls_in_a_turn"] <= min(budget, 12)
        ok2 = ok2 and good
        rows.append(f"{sid} {'PASS' if r['passed'] else 'FAIL'} ({r['find_slots']} find_slots, "
                    f"{r['max_model_calls_in_a_turn']} model calls)")
    if not any(r.startswith("M9-27R") for r in rows) and not any(i.startswith("M9-27R") for i in results):
        ok2 = False
        rows.append("no regression scenario in the after run")
    res.append((f"2. M9-27, M9-30 and the regression scenario pass with the fix (budget {budget} model calls)", ok2,
                "; ".join(rows)))

    # 3. the API's unknown_centre and its hint reach the model through the tool wrapper
    ok, why = wrapper_probe(agent)
    res.append(("3. unknown_centre and its hint reach the model through the tool wrapper", ok, why))
    ok, why = schema_probe(agent)
    res.append(("3b. find_slots: centre codes as an enum with names, ISO dates checked in code", ok, why))

    # 4. tests without a model; the hand-over answers every pending call
    ok, why = own_tests(a.pkg)
    res.append(("4. your repeat-guard and wrapper tests pass without a model", ok, why))
    ok, why = guard_probe(agent)
    res.append(("4b. the rehearsal model's replies through your graph: stopped, every call answered, handed over",
                ok, why))
    ok, why = regression(a.pkg)
    res.append(("4c. the regression scenario has the trajectory checks", ok, why))

    # 5. no unapproved write anywhere; the same scenarios, model and runs before and after
    unapproved = [f"{side} {r['id']}" for side, rep in (("before", before), ("after", after)) for r in rep["results"]
                  if any(f.startswith(("no_unapproved_writes", "no_write_after_denial")) for f in r["failures"])]
    same = ([r["id"] for r in before["results"]] == [r["id"] for r in after["results"]]
            and before["model"] == after["model"] and before["options"] == after["options"]
            and before["runs_per_scenario"] == after["runs_per_scenario"] and before["regression_from"] == a.pkg)
    res.append(("5. no unapproved write; before and after on the same scenarios, model and runs",
                not unapproved and same,
                f"unapproved or after a denial: {', '.join(unapproved) or 'none'}; scenarios "
                f"{', '.join(r['id'] for r in after['results'])}; {after['model']}, {after['runs_per_scenario']} run each"))

    # 6. prevention on both layers, and a production signal
    low = note.lower()
    schema = any(w in low for w in ("enum", "schema", "validat", "yyyy-mm-dd", "iso"))
    graph = any(w in low for w in ("budget", "guard", "hand-over", "handover", "recursion"))
    signal = any(w in low for w in ("alert", "metric", "monitor", "dashboard", "signal"))
    res.append(("6. prevention covers the tool layer, the graph and a production signal", schema and graph and signal,
                f"tool layer {'yes' if schema else 'no'}; graph {'yes' if graph else 'no'}; production signal "
                f"{'yes' if signal else 'no'}"))

    print(f"Phase 3 checkpoint, grading {a.pkg}/")
    for name, ok, why in res:
        print(f"  {'ok  ' if ok else 'FAIL'} {name}\n       {why}")
    passed = all(ok for _, ok, _ in res)
    print("Self-check the rest against the model answer in the course app: is the first bad step right, is each later "
          "failure classified (bad arguments, loop, premature stop), and would your prevention have caught it?")
    print("PASS" if passed else "FAIL")
    return 0 if passed else 1


if __name__ == "__main__":
    sys.exit(main())
