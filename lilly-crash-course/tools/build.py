"""Build the single-file course: Lilly-Interview-Crash-Course.html

1. Evaluate content/*.js with Node to get the COURSE object.
2. Generate data by REALLY executing code:
   - Python execution traces (sys.settrace) for every lesson example marked trace
   - expected SQL result sets for every SQL problem (SQLite)
   - mini-project files (read from disk)
3. Inline CSS, sql.js, the WebAssembly binary (base64), content and app into one HTML file.

Usage:  python3 tools/build.py
"""
import base64
import io
import json
import re
import sqlite3
import subprocess
import sys
import types
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent          # lilly-crash-course/
SRC = ROOT / "src"
OUT = ROOT.parent / "Lilly-Interview-Crash-Course.html"  # repo root
BUILD = ROOT / "build"


def load_course():
    raw = subprocess.check_output(["node", str(ROOT / "tools" / "extract.js")])
    BUILD.mkdir(exist_ok=True)
    (BUILD / "content.json").write_bytes(raw)
    return json.loads(raw)


# ---------------------------------------------------------------- tracing
class TraceLimit(Exception):
    pass


SKIP_TYPES = (types.FunctionType, types.BuiltinFunctionType, types.ModuleType, type, types.MethodType)
SCALARS = (int, float, complex, str, bool, type(None), bytes, range, frozenset)


def trace_code(src, max_steps=500):
    steps, labels, keep = [], {}, []
    buf = io.StringIO()

    def is_obj(v):
        if isinstance(v, (list, dict, set)):
            return True
        if isinstance(v, SCALARS) or isinstance(v, tuple) or isinstance(v, SKIP_TYPES) or isinstance(v, types.GeneratorType):
            return False
        return hasattr(v, "__dict__")

    def lab(o):
        i = id(o)
        if i not in labels:
            labels[i] = len(labels) + 1
            keep.append(o)          # keep alive so ids are never reused
        return labels[i]

    def fmt(v, d=0):
        if d > 5:
            return "…"
        if is_obj(v):
            return "⟨obj%d⟩" % lab(v)
        if isinstance(v, tuple):
            inner = ", ".join(fmt(x, d + 1) for x in v)
            return "(" + inner + ("," if len(v) == 1 else "") + ")"
        if isinstance(v, types.GeneratorType):
            return "<generator " + v.__name__ + ">"
        r = re.sub(r" at 0x[0-9a-fA-F]+", "", repr(v))
        return r if len(r) <= 140 else r[:137] + "..."

    def body(v):
        if isinstance(v, list):
            b = "[" + ", ".join(fmt(x) for x in v) + "]"
        elif isinstance(v, set):
            b = ("{" + ", ".join(fmt(x) for x in sorted(v, key=repr)) + "}") if v else "set()"
        elif isinstance(v, dict):
            b = "{" + ", ".join(fmt(k) + ": " + fmt(x) for k, x in v.items()) + "}"
        else:
            return type(v).__name__ + "(" + ", ".join(k + "=" + fmt(x) for k, x in vars(v).items()) + ")"
        if type(v) not in (list, dict, set):
            b = type(v).__name__ + "(" + b + ")"
        return b

    def snapshot(frames):
        reach = {}

        def visit(v, d=0):
            if d > 5:
                return
            if isinstance(v, tuple):
                for c in v:
                    visit(c, d + 1)
                return
            if not is_obj(v):
                return
            l = lab(v)
            if l in reach:
                return
            reach[l] = ""
            if isinstance(v, (list, set)):
                kids = list(v)
            elif isinstance(v, dict):
                kids = list(v.keys()) + list(v.values())
            else:
                kids = list(vars(v).values())
            for c in kids:
                visit(c, d + 1)
            reach[l] = body(v)

        stack = []
        for name, items in frames:
            vs = []
            for k, v in items:
                if k.startswith("__") or isinstance(v, SKIP_TYPES):
                    continue
                if is_obj(v):
                    vs.append([k, "o", str(lab(v))])
                else:
                    vs.append([k, "v", fmt(v)])
                visit(v)
            stack.append({"fn": name, "v": vs})
        return stack, {str(k): reach[k] for k in sorted(reach)}

    def frames_of(frame):
        fs = []
        f = frame
        while f is not None and f.f_code.co_filename == "<trace>":
            fs.append(f)
            f = f.f_back
        fs.reverse()
        return [(f.f_code.co_name, list((f.f_globals if f.f_code.co_name == "<module>" else f.f_locals).items())) for f in fs]

    def tracer(frame, event, arg):
        if frame.f_code.co_filename != "<trace>":
            return None
        if len(steps) >= max_steps:
            raise TraceLimit()
        if event == "line":
            st, ob = snapshot(frames_of(frame))
            steps.append({"ev": "line", "l": frame.f_lineno, "st": st, "ob": ob, "out": buf.getvalue()})
        elif event == "return" and frame.f_code.co_name != "<module>":
            st, ob = snapshot(frames_of(frame))
            steps.append({"ev": "return", "l": frame.f_lineno, "fn": frame.f_code.co_name, "rv": fmt(arg), "st": st, "ob": ob, "out": buf.getvalue()})
        return tracer

    g = {"__name__": "__main__"}
    code = compile(src, "<trace>", "exec")
    err = None
    old = sys.stdout
    try:
        sys.stdout = buf
        sys.settrace(tracer)
        exec(code, g)
    except TraceLimit:
        err = "Trace stopped after %d steps" % max_steps
    except Exception as e:  # traced examples may demonstrate errors on purpose
        err = "%s: %s" % (type(e).__name__, e)
    finally:
        sys.settrace(None)
        sys.stdout = old
    st, ob = snapshot([("<module>", list(g.items()))])
    if err:
        steps.append({"ev": "exc", "l": 0, "err": err, "st": st, "ob": ob, "out": buf.getvalue()})
    steps.append({"ev": "end", "l": 0, "st": st, "ob": ob, "out": buf.getvalue()})
    return {"code": src, "steps": steps}


# ---------------------------------------------------------------- SQL
def run_sql(setup, query, verify=None):
    con = sqlite3.connect(":memory:", isolation_level=None)  # raw SQLite semantics, same as sql.js
    try:
        if setup:
            con.executescript(setup)
        cur = None
        # run statements one by one so the LAST result set is kept (matches sql.js behaviour)
        for stmt in split_sql(query):
            cur = con.execute(stmt)
        if verify:
            cur = con.execute(verify)
        cols = [d[0] for d in cur.description] if cur is not None and cur.description else []
        rows = [list(r) for r in cur.fetchall()] if cols else []
        return {"columns": cols, "values": rows}
    finally:
        con.close()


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


def project_db_dump():
    """Run the real mini-project twice and return helix.db as SQL, for the live report queries."""
    import shutil
    import tempfile
    tmp = Path(tempfile.mkdtemp(prefix="helix-"))
    for f in ["shipments.csv", "pipeline.py"]:
        shutil.copy(ROOT / "mini-project" / f, tmp / f)
    for _ in range(2):
        subprocess.run([sys.executable, "pipeline.py", "shipments.csv", "--db", "helix.db"], cwd=tmp, check=True, capture_output=True)
    con = sqlite3.connect(tmp / "helix.db")
    try:
        return "\n".join(con.iterdump())
    finally:
        con.close()


def generate(course):
    gen = {"traces": {}, "sqlExpected": {}, "files": {}, "dbs": {"helix": project_db_dump()},
           "built": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")}
    for l in course["lessons"]:
        ex = l.get("ex") or {}
        if ex.get("trace"):
            t = trace_code(ex["code"])
            t["notes"] = ex.get("notes") or {}
            if ex.get("endNote"):
                t["endNote"] = ex["endNote"]
            gen["traces"][l["id"]] = t
    for tid, spec in course["traceSpecs"].items():
        t = trace_code(spec["code"])
        t["notes"] = spec.get("notes") or {}
        if spec.get("endNote"):
            t["endNote"] = spec["endNote"]
        gen["traces"][tid] = t
    for p in course["sqlProblems"]:
        setup = p.get("setup") or course["dbs"].get(p["db"]) or gen["dbs"][p["db"]]
        gen["sqlExpected"][p["id"]] = run_sql(setup, p["solution"], p.get("verify"))
    mp = ROOT / "mini-project"
    for name in ["shipments.csv", "starter.py", "pipeline.py", "reports.sql", "reports.py", "expected_output.txt"]:
        gen["files"][name] = (mp / name).read_text(encoding="utf-8")
    return gen


def main():
    course = load_course()
    gen = generate(course)
    (BUILD / "generated.json").write_text(json.dumps(gen), encoding="utf-8")
    content_dir = SRC / "content"
    content = "\n;\n".join(p.read_text(encoding="utf-8") for p in sorted(content_dir.glob("*.js")))
    app = ("(function () {\n'use strict';\n" + content + "\n;\nCOURSE.gen = " + json.dumps(gen, ensure_ascii=False) + ";\n" +
           (SRC / "app.js").read_text(encoding="utf-8") + "\n})();")
    css = (SRC / "styles.css").read_text(encoding="utf-8")
    sqljs = (SRC / "vendor" / "sql-wasm.js").read_text(encoding="utf-8")
    lic = (SRC / "vendor" / "SQLJS-LICENSE.txt").read_text(encoding="utf-8").replace("--", "- -")
    wasm = base64.b64encode((SRC / "vendor" / "sql-wasm.wasm").read_bytes()).decode("ascii")
    for name, chunk in [("app", app), ("sqljs", sqljs), ("css", css)]:
        if re.search(r"</script", chunk, re.I):
            sys.exit("ERROR: '</script' found inside " + name + "; escape it as <\\/script")
    html = (SRC / "template.html").read_text(encoding="utf-8")
    html = (html.replace("/*__CSS__*/", css).replace("__SQLJS_LICENSE__", lic)
                .replace("/*__SQLJS__*/", sqljs).replace("/*__WASM__*/", wasm).replace("/*__APP__*/", app))
    OUT.write_text(html, encoding="utf-8")
    print("Built %s (%.0f KB): %d lessons, %d Python problems, %d SQL problems, %d AWS scenarios, %d traces"
          % (OUT.name, OUT.stat().st_size / 1024, len(course["lessons"]), len(course["pyProblems"]),
             len(course["sqlProblems"]), len(course["awsScenarios"]), len(gen["traces"])))


if __name__ == "__main__":
    main()
