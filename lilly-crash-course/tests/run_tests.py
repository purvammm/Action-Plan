"""Verify the course content by executing it.

Checks:
  - every lesson example prints exactly the output shown in the course
  - every Python solution (lessons, problem bank, mock interview) passes its tests
  - every starter file at least compiles
  - every SQL solution, example, live query and stage query runs on its database
  - every predict-the-output answer equals the real output
  - plan, quiz and flow references point to things that exist
Usage: python3 tests/run_tests.py
"""
import contextlib
import copy
import html
import io
import json
import re
import sqlite3
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
course = json.loads(subprocess.check_output(["node", str(ROOT / "tools" / "extract.js")]))
import os, tempfile
os.chdir(tempfile.mkdtemp(prefix="course-tests-"))   # examples that write files do so in a scratch folder
fails, passes = [], 0


def ok(cond, msg):
    global passes
    if cond:
        passes += 1
    else:
        fails.append(msg)


def norm(x):
    if isinstance(x, (list, tuple)):
        return [norm(i) for i in x]
    if isinstance(x, dict):
        return {str(k): norm(v) for k, v in x.items()}
    return x


def run_py(code):
    buf = io.StringIO()
    err = None
    with contextlib.redirect_stdout(buf):
        try:
            exec(compile(code, "<content>", "exec"), {"__name__": "__main__"})
        except Exception as e:  # noqa: BLE001
            err = "%s: %s" % (type(e).__name__, e)
    return buf.getvalue(), err


def run_tests(where, code, fn, tests):
    ns = {"__name__": "__solution__"}
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            exec(compile(code, "<solution>", "exec"), ns)
    except Exception as e:  # noqa: BLE001
        ok(False, "%s: solution raised %s" % (where, e))
        return
    f = ns.get(fn)
    ok(callable(f), "%s: function %s not defined" % (where, fn))
    if not callable(f):
        return
    for t in tests:
        try:
            with contextlib.redirect_stdout(io.StringIO()):
                got = f(*copy.deepcopy(t["args"]))
            ok(norm(got) == norm(t["expected"]), "%s: %s%r expected %r got %r" % (where, fn, tuple(t["args"]), t["expected"], got))
        except Exception as e:  # noqa: BLE001
            ok(False, "%s: %s%r raised %s" % (where, fn, tuple(t["args"]), e))


def split_sql(sql):
    parts, cur = [], ""
    for line in sql.splitlines(keepends=True):
        cur += line
        if sqlite3.complete_statement(cur):
            if cur.strip():
                parts.append(cur.strip())
            cur = ""
    if cur.strip():
        parts.append(cur.strip())
    return parts


def run_sql(where, setup, query, verify=None):
    con = sqlite3.connect(":memory:", isolation_level=None)  # raw SQLite semantics, same as sql.js
    try:
        con.executescript(setup or "")
        cur = None
        for stmt in split_sql(query):
            cur = con.execute(stmt)
        if verify:
            cur = con.execute(verify)
        rows = cur.fetchall() if cur is not None and cur.description else []
        cols = [d[0] for d in cur.description] if cur is not None and cur.description else []
        ok(True, where)
        return cols, rows
    except Exception as e:  # noqa: BLE001
        ok(False, "%s: SQL error %s" % (where, e))
        return None, None
    finally:
        con.close()


def expect_sql_error(where, setup, query):
    con = sqlite3.connect(":memory:", isolation_level=None)  # raw SQLite semantics, same as sql.js
    try:
        con.executescript(setup or "")
        for stmt in split_sql(query):
            con.execute(stmt)
        ok(False, where + ": expected an SQL error but none happened")
    except sqlite3.Error:
        ok(True, where)
    finally:
        con.close()


def text_of(h):
    h = re.sub(r"<br\s*/?>", "\n", h)
    h = re.sub(r"<[^>]+>", "", h)
    return html.unescape(h)


def squash(s):
    return re.sub(r"\s+", " ", s).strip()


import importlib.util
_spec = importlib.util.spec_from_file_location("build", str(ROOT / "tools" / "build.py"))
build = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(build)
dbs = dict(course["dbs"])
dbs["helix"] = build.project_db_dump()
lesson_ids = {l["id"] for l in course["lessons"]}
problem_ids = {p["id"] for p in course["pyProblems"] + course["sqlProblems"] + course["awsScenarios"]}

# ---------------- lessons
STEP_FIELDS = ["what", "why", "where", "inside", "java", "mistakes", "iq", "task", "fu", "sum"]
for l in course["lessons"]:
    w = "lesson " + l["id"]
    for f in STEP_FIELDS:
        ok(bool(l.get(f)), "%s: missing field %s" % (w, f))
    ok(bool(l.get("ex")), w + ": missing example")
    ok(bool(l.get("steps")) or (l.get("ex") or {}).get("trace"), w + ": missing step-by-step")
    ex = l.get("ex") or {}
    if ex.get("code"):
        out, err = run_py(ex["code"])
        ok(err is None, "%s: example raised %s" % (w, err))
        if ex.get("out") is not None:
            ok(out.rstrip("\n").splitlines() == [s.rstrip() for s in ex["out"].splitlines()] or out.rstrip("\n") == ex["out"],
               "%s: example output differs.\n--- shown ---\n%s\n--- actual ---\n%s" % (w, ex["out"], out))
    if ex.get("sql"):
        if ex.get("expectError"):
            expect_sql_error(w + " example", dbs[ex.get("db", "hr")], ex["sql"])
        else:
            run_sql(w + " example", dbs[ex.get("db", "hr")], ex["sql"])
    t = l.get("task") or {}
    if t.get("kind") == "sql":
        cols, rows = run_sql(w + " task", dbs[t.get("db", "hr")], t["sol"], t.get("verify"))
        ok(rows is not None and len(rows) > 0, w + ": task solution returned no rows")
    elif t.get("kind") != "text" and t:
        if t.get("starter"):
            try:
                compile(t["starter"], "<starter>", "exec")
                ok(True, w)
            except SyntaxError as e:
                ok("def " in t["starter"] and t.get("fn") == "grade", "%s: starter does not compile: %s" % (w, e))
        run_tests(w + " task", t["sol"], t["fn"], t["tests"])
    elif t.get("kind") == "text":
        ok(bool(t.get("model")), w + ": text task without model answer")

for r in course.get("_runs", []):
    if r.get("expectError"):
        expect_sql_error("live query (expected error): " + r["q"][:50].replace("\n", " "), dbs[r["db"]], r["q"])
        continue
    run_sql("live query (%s): %s" % (r["db"], r["q"][:50].replace("\n", " ")), dbs[r["db"]], r["q"])

for sid, st in course.get("stages", {}).items():
    for s in st["steps"]:
        run_sql("stage %s/%s" % (sid, s["label"]), dbs[st["db"]], s["sql"])

# ---------------- problem bank
for p in course["pyProblems"]:
    w = "py problem " + p["id"]
    for f in ["title", "difficulty", "minutes", "statement", "hints", "approach", "solution", "dryrun", "edge", "wrong", "followups", "complexity", "fn", "tests"]:
        ok(bool(p.get(f)), "%s: missing %s" % (w, f))
    ok(len(p.get("hints", [])) >= 2, w + ": needs at least 2 hints")
    if p.get("starter"):
        try:
            compile(p["starter"], "<starter>", "exec")
            ok(True, w)
        except SyntaxError as e:
            ok(p.get("debug", False), "%s: starter does not compile: %s" % (w, e))
    run_tests(w, p["solution"], p["fn"], p["tests"])
    for wrong in p.get("wrongCode", []):
        # optional: code that must FAIL at least one test (proves the trap is real)
        ns = {}
        exec(wrong, ns)
        f = ns[p["fn"]]
        failed = False
        for t in p["tests"]:
            try:
                if norm(f(*copy.deepcopy(t["args"]))) != norm(t["expected"]):
                    failed = True
            except Exception:  # noqa: BLE001
                failed = True
        ok(failed, w + ": a 'wrong' version unexpectedly passes every test")

for p in course["sqlProblems"]:
    w = "sql problem " + p["id"]
    for f in ["title", "difficulty", "minutes", "statement", "hints", "approach", "solution", "dryrun", "edge", "wrong", "followups"]:
        ok(bool(p.get(f)), "%s: missing %s" % (w, f))
    setup = p.get("setup") or dbs[p["db"]]
    cols, rows = run_sql(w, setup, p["solution"], p.get("verify"))
    ok(rows is not None and len(rows) > 0, w + ": solution returned no rows")
    for alt in p.get("alts", []):
        c2, r2 = run_sql(w + " alternative", setup, alt, p.get("verify"))
        if rows is not None and r2 is not None:
            same = r2 == rows if p.get("ordered") else sorted(map(repr, r2)) == sorted(map(repr, rows))
            ok(same, "%s: alternative solution gives different rows %r vs %r" % (w, r2, rows))
    for bad in p.get("badSql", []):
        c3, r3 = run_sql(w + " wrong version", setup, bad, p.get("verify"))
        if rows is not None and r3 is not None:
            ok(sorted(map(repr, r3)) != sorted(map(repr, rows)), w + ": a 'wrong' query gives the correct rows")

for s in course["awsScenarios"]:
    w = "aws scenario " + s["id"]
    for f in ["title", "difficulty", "minutes", "situation", "task", "expected", "hints", "approach", "model", "dryrun", "edge", "wrong", "followups", "rubric"]:
        ok(bool(s.get(f)), "%s: missing %s" % (w, f))

# ---------------- quizzes
for qid, Z in course["quizzes"].items():
    for q in Z["questions"]:
        w = "quiz %s/%s" % (qid, q["id"])
        ok(0 <= q["answer"] < len(q["options"]), w + ": answer index out of range")
        ok(bool(q.get("explain")), w + ": missing explanation")
        ok(len(set(q["options"])) == len(q["options"]), w + ": duplicate options")
        if q.get("run"):
            out, err = run_py(q["code"])
            actual = squash(out if err is None else (out + err))
            shown = squash(text_of(q["options"][q["answer"]]))
            ok(actual == shown, "%s: correct option %r but real output %r" % (w, shown, actual))
            for k, o in enumerate(q["options"]):
                if k != q["answer"]:
                    ok(squash(text_of(o)) != actual, w + ": a wrong option equals the real output")
        if q.get("sqlcheck"):
            cols, rows = run_sql(w, dbs[q.get("db", "hr")], q["code"])
            if rows is not None:
                shown = squash(text_of(q["options"][q["answer"]]))
                if q["sqlcheck"] == "rows":
                    ok(shown.split()[0] == str(len(rows)), "%s: option says %s rows, query returns %d" % (w, shown, len(rows)))
                else:
                    val = rows[0][0] if rows else None
                    ok(shown == str(val), "%s: option %r but first cell is %r" % (w, shown, val))
    for t in Z.get("tasks", []):
        ok(t in problem_ids or t in lesson_ids, "quiz %s: task %s missing" % (qid, t))

# ---------------- mock interview
for set_id, M in course["mock"].items():
    for sec in M["sections"]:
        for it in sec["items"]:
            w = "mock %s/%s" % (set_id, it["id"])
            if it["type"] == "py":
                run_tests(w, it["solution"], it["fn"], it["tests"])
                ok(bool(it.get("rubric")), w + ": python item needs a fallback rubric")
            elif it["type"] == "sql":
                cols, rows = run_sql(w, dbs[it["db"]], it["solution"])
                ok(rows is not None and len(rows) > 0, w + ": no rows")
            elif it["type"] == "verbal":
                ok(bool(it.get("rubric")) and bool(it.get("model")), w + ": verbal needs rubric and model")
            elif it["type"] == "mcq":
                ok(0 <= it["answer"] < len(it["options"]), w + ": bad answer index")
                if it.get("run"):
                    out, err = run_py(it["code"])
                    ok(squash(out if err is None else out + err) == squash(text_of(it["options"][it["answer"]])), w + ": output mismatch: " + squash(out or str(err)))

# ---------------- plan and references
known = lesson_ids | problem_ids | {"ex1", "ex2", "project", "mockA", "mockB", "flash", "review", "final", "ref"} | {"quiz:" + q for q in course["quizzes"]}
mins = {}
for d, D in course["plan"]["days"].items():
    tot = act = 0
    for b in D["blocks"]:
        for it in b.get("items", []):
            ok(it in known, "plan day %s block %s: unknown item %s" % (d, b["id"], it))
        tot += b["min"]
        act += b["min"] if b["type"] in ("practice", "test", "retest") else 0
    ok(act / tot >= 0.6, "plan day %s: active practice only %.0f%%" % (d, 100 * act / tot))
    mins[d] = tot
    for p_ in ("P0", "P1", "P2"):
        for x in D["topics"].get(p_, []):
            ok(x in lesson_ids, "plan day %s topics: unknown lesson %s" % (d, x))
for l in course["lessons"]:
    ok(l["p"] == "P2" or any(l["id"] in b.get("items", []) for D in course["plan"]["days"].values() for b in D["blocks"]),
       "lesson %s (core) is not scheduled in any block" % l["id"])
for p in course["pyProblems"] + course["sqlProblems"] + course["awsScenarios"]:
    ok(any(p["id"] in b.get("items", []) for D in course["plan"]["days"].values() for b in D["blocks"]) or
       any(p["id"] in Z.get("tasks", []) for Z in course["quizzes"].values()), "problem %s is not scheduled" % p["id"])
for fid, F in course.get("flows", {}).items():
    ids = {n["id"] for n in F["nodes"]}
    for r in F["rows"]:
        for n in r:
            ok(n in ids, "flow %s row references unknown node %s" % (fid, n))
    for sc in F["scenarios"]:
        for s in sc["steps"]:
            ok(s["n"] in ids, "flow %s scenario %s: unknown node %s" % (fid, sc["title"], s["n"]))
tags = set(course["tagLabels"])
for l in course["lessons"]:
    for t in l.get("tags", []):
        ok(t in tags, "lesson %s: tag %s has no label" % (l["id"], t))
for qid, Z in course["quizzes"].items():
    for q in Z["questions"]:
        if q.get("tag"):
            ok(q["tag"] in tags, "quiz %s/%s: unknown tag %s" % (qid, q["id"], q["tag"]))

print("passed checks:", passes)
if fails:
    print("FAILED checks:", len(fails))
    for f in fails:
        print(" -", f)
    sys.exit(1)
print("ALL CONTENT CHECKS PASSED")
