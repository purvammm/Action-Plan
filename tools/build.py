#!/usr/bin/env python3
"""Build genai-llm-engineering-course.html (one self-contained, offline file) from src/.

  python tools/build.py            # validate (report only), build, print size
  python tools/build.py --strict   # fail on any validation error (release builds)

Steps: load YAML (tools/content_lib.py) -> validate (tools/validate.py) -> resolve tokens
-> render Markdown to HTML -> build plan, search index, sources -> attach example outputs,
widget recordings and lab files -> inline CSS + JSON data + JS into src/template.html.

Data shape embedded as <script type="application/json" id="ga-data"> (read into GA.data):
  build:      {date, commit, version}
  course:     course.yaml (+ phases), scenario_html
  matrix:     {checked, models: [{key, provider, name, id, tier, context, price{input,cached_input,output}, ...}]}
  facts:      {key: {value, value_html, source, checked, status, note, ref?, number?}}
  changed:    {intro_html, entries: [{id, date, provider, title, summary_html, replacement, source, checked, status}]}
  modules:    [{id, num, title, phase, tagline, story_html, intro_html, objectives[html], summary_html,
                cheatsheets[{id, title, body_html}], refs[{title, url}], quiz[Q], review?, checkpoint?,
                lessons[L], labs[Lab]}]
    L (lesson): {id, num, title, minutes, label, prereqs, summary, simple_html, analogy{text_html, limit_html},
                 how_html, toc[{id, text, level}], diagrams{id: spec}, example{intro_html, after_html,
                 tabs[{id, label, lang, file, run, reason?, model?, params?, services, code}]}, tryit[T],
                 mistakes[{mistake_html, fix_html}], production_html, deeper_html,
                 interview{answer_html, followups[{q_html, a_html}]}, recall{line_html, cards[{id, front_html, back_html}]},
                 quick[Q], refs[{title, url}], words}
    Q (question): {id, type, q_html, options[{text_html, why_html}], answer, items[html], pairs[{left_html,right_html}],
                   accept[str], why_html}
    T (try-it):  {id, type, prompt_html, reveal_html, code?, options?, answer?, accept?, blanks?, items?,
                  tolerance?, abs_tol?, unit?, checklist?, model_answer_html?, starter?, tests?, solution?, file?}
  plan:       [{id, n, kind: lesson|lab|review|checkpoint, ref, module, phase, title, minutes}]
  interview:  {questions[...], drills[...], designs[...], coding[...], formats[...], rubric{}, star[...], cert{}}
  reference:  {glossary[...], commands[...], checklists[...]}
  projects:   [...];  prompts: [...]
  outputs:    {"<lesson>--<tab>": {ran, env{}, stdout, stderr?, rc, seconds, deterministic, model_id?, params?, kind}}
  recordings: {<widget>: data | {<part>: data}}
  labfiles:   {<lab-id>: [{path, text} | {path, b64} | {path, lock: {head, blocks: [int]}}]}, plus "dataset": [...]
              A uv.lock is stored as its head plus indices into `lockblocks`: text = head + "\n".join(lockblocks[i]
              for i in blocks). src/app/01-labfiles.js rebuilds `text` on first read; the build asserts that every
              rebuilt file is byte-identical to the file in labs/ (pack_lockfiles).
  lockblocks: [str]  one shared, deduplicated list of uv.lock [[package]] blocks (they repeat across labs)
  labfiles_omitted: {<lab-id>: [{path, kb}]}  (too large for the download; in the repository)
  search:     [{k: kind, t: title, s: text, r: route}]
  sources:    [{group, title, url, checked, status, note}]
"""
from __future__ import annotations

import argparse
import base64
import datetime as dt
import html
import json
import os
import re
import subprocess
import urllib.parse
import sys
from pathlib import Path

import markdown

sys.path.insert(0, str(Path(__file__).resolve().parent))
import validate as V  # noqa: E402
from content_lib import (CONTENT, LABS, OUTPUTS, RECORDINGS, ROOT, TOKEN_RE, load_content,  # noqa: E402
                         matrix_models, substitute_code_tokens)

SRC = ROOT / "src"
OUT_NAME = "genai-llm-engineering-course.html"
TEXT_EXT = {".py", ".md", ".txt", ".toml", ".yaml", ".yml", ".json", ".jsonl", ".sh", ".ps1", ".sql", ".java",
            ".xml", ".properties", ".env", ".example", ".cfg", ".ini", ".csv", ".lock", ".dockerfile", ".gitignore",
            ".js", ".mjs", ".ts", ".html", ".css", ".ipynb", ".http", ".gradle", ".kts", ".dockerignore"}
TEXT_NAMES = {"Dockerfile", "Makefile", ".env.example", ".gitignore", "compose.yaml", "verify.sh", "verify.ps1",
              "mvnw", "README", ".dockerignore"}
SKIP_DIRS = {"solution", ".cache", ".venv", ".venvs", "venv", "__pycache__", "node_modules", "target", ".pytest_cache",
             ".ruff_cache", "build", "dist", ".mypy_cache", ".git", ".idea", "out"}
CALLOUTS = {"TIP": "Tip", "WATCH": "Watch out", "INTERVIEW": "Interview", "PROD": "In production", "NOTE": "Note",
            "SIMPLIFIED": "Simplified"}


# ----------------------------------------------------------------------------------------- tokens
class Ctx:
    def __init__(self, data):
        self.data = data
        self.models = matrix_models(data["matrix"])
        self.facts = data["facts"]
        self.changed = {c.get("id"): c for c in ((data["changed"] or {}).get("entries") or []) if isinstance(c, dict)}
        self.missing: set[str] = set()


def fmt_price(v):
    if v is None:
        return "n/a"
    v = float(v)
    if v == 0:
        return "free (local)"
    return f"USD {v:,.2f}" if v >= 0.1 else f"USD {v:,.3f}".rstrip("0")


def fmt_ctx(n):
    try:
        n = int(n)
    except (TypeError, ValueError):
        return str(n)
    if n >= 1_000_000:
        v = n / 1_048_576 if n % 1_048_576 == 0 else n / 1_000_000
        return f"{round(v, 1):g}M tokens"
    if n >= 1000:
        k = n // 1000 if n % 1000 == 0 else (n // 1024 if n % 1024 == 0 else round(n / 1000))
        return f"{k}K tokens"
    return f"{n} tokens"


def token_text(ctx: Ctx, kind: str, arg: str) -> str:
    """Plain-text value of a token (used in code, search and titles)."""
    if kind in ("model", "modelname", "ctx", "price"):
        key = arg.split(":")[0]
        m = ctx.models.get(key)
        if not m:
            ctx.missing.add(f"model:{key}")
            return key
        if kind == "model":
            return str(m.get("id"))
        if kind == "modelname":
            return str(m.get("name"))
        if kind == "ctx":
            return fmt_ctx(m.get("context"))
        field = arg.split(":")[1] if ":" in arg else "input"
        label = {"input": "input", "cached_input": "cached input", "output": "output"}.get(field, field)
        v = (m.get("price") or {}).get(field)
        p = fmt_price(v)
        return p if p.startswith("free") else f"{p} per 1M {label} tokens"
    if kind == "fact":
        f = ctx.facts.get(arg)
        if not f:
            ctx.missing.add(f"fact:{arg}")
            return arg
        return str(f.get("value"))
    if kind == "changed":
        c = ctx.changed.get(arg)
        if not c:
            ctx.missing.add(f"changed:{arg}")
            return arg
        return f"{c.get('title')} ({c.get('date')})"
    if kind == "owasp":
        key = owasp_key(arg)
        f = ctx.facts.get(key)
        if not f:
            ctx.missing.add(f"owasp:{arg}")
            return arg
        ref = f.get("ref") or arg
        return f"{ref} {f.get('value')}"
    if kind == "usd":
        return f"USD {arg}"
    return arg


def owasp_key(arg):
    a = arg.upper()
    if a.startswith("LLM"):
        return f"owasp.llm.{a}"
    if a.startswith("ASI"):
        return f"owasp.agentic.{a}"
    if a.startswith("MCP"):
        return f"owasp.mcp.{a}"
    return f"owasp.{arg}"


def token_html(ctx: Ctx, kind: str, arg: str) -> str:
    e = html.escape
    if kind in ("model", "modelname", "ctx", "price"):
        key = arg.split(":")[0]
        m = ctx.models.get(key)
        txt = token_text(ctx, kind, arg)
        if not m:
            return f'<span class="tok tok-missing">{e(txt)}</span>'
        tip = f"Model matrix · checked {m.get('checked', '')} · {m.get('status', '')}"
        inner = f"<code>{e(txt)}</code>" if kind == "model" else e(txt)
        return (f'<a class="tok tok-{kind}" href="#/reference/matrix?key={e(key)}" title="{e(tip)}">{inner}</a>')
    if kind == "fact":
        f = ctx.facts.get(arg)
        if not f:
            return f'<span class="tok tok-missing">{e(arg)}</span>'
        tip = f"Checked {f.get('checked', '')} · {f.get('status', '')}" + (" (secondary source)" if f.get("status") == "secondary" else "")
        return (f'<a class="tok tok-fact" href="#/settings/sources?fact={e(arg)}" title="{e(tip)}">'
                f'{inline_md(str(f.get("value")))}</a>')
    if kind == "changed":
        c = ctx.changed.get(arg)
        if not c:
            return f'<span class="tok tok-missing">{e(arg)}</span>'
        return (f'<a class="tok tok-changed" href="#/reference/changed?id={e(arg)}" '
                f'title="What changed in 2026 · checked {e(str(c.get("checked", "")))}">'
                f'{e(str(c.get("title")))} ({e(str(c.get("date")))})</a>')
    if kind == "owasp":
        f = ctx.facts.get(owasp_key(arg))
        if not f:
            return f'<span class="tok tok-missing">{e(arg)}</span>'
        return (f'<span class="tok tok-owasp" title="{e(str(f.get("note", "")))}">'
                f'<strong>{e(str(f.get("ref") or arg))}</strong> {e(str(f.get("value")))}</span>')
    if kind == "usd":
        return f'<span class="tok tok-usd">USD {e(arg)} <span class="tok-ill">(illustrative)</span></span>'
    return e(arg)


# ----------------------------------------------------------------------------------------- markdown
_md = markdown.Markdown(extensions=["tables", "fenced_code", "sane_lists"], output_format="html")
FENCE_RE = re.compile(r"(^|\n)(```|~~~)[^\n]*\n.*?\n\2[ \t]*(?=\n|$)", re.S)
INLINE_CODE_RE = re.compile(r"(`+)(.+?)\1", re.S)
BLOCK_TOKEN_RE = re.compile(r"^[ \t]*\{\{\s*(diagram|widget)\s*:\s*([\w\-]+)\s*\}\}[ \t]*$", re.M)


def slug(text, seen):
    s = re.sub(r"<[^>]+>", "", text)
    s = html.unescape(s).lower()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:60] or "section"
    base, i = s, 2
    while s in seen:
        s = f"{base}-{i}"
        i += 1
    seen.add(s)
    return s


LIST_START_RE = re.compile(r"^[ \t]*(?:[-*]|1[.)])[ \t]+\S")          # items that may interrupt a paragraph
LIST_ANY_RE = re.compile(r"^[ \t]*(?:[-*+]|\d{1,9}[.)])[ \t]+\S")     # any list item
QUOTE_RE = re.compile(r"^[ \t]{0,3}>[ \t]?")


def loosen_lists(text: str) -> str:
    """Let a list start right after a paragraph line, as CommonMark allows.

    Python-Markdown treats a list that follows a paragraph line without a blank line as part of the paragraph
    ("Steps:\\n- one\\n- two" became one paragraph). This inserts that blank line before a `-` or `*` item, or an
    ordered item numbered 1 (so a wrapped line that starts with "2026." stays prose), when the previous line is
    paragraph text. Lines inside a list (items, indented or lazy continuation lines), headings, tables and HTML are
    left alone; blockquotes (callouts) are handled the same way inside the quote. Fenced code never reaches this
    function (render_md passes only the text between fences)."""
    lines = text.split("\n")
    out: list[str] = []
    i = 0
    in_list = False
    after_blank = True
    while i < len(lines):
        line = lines[i]
        if QUOTE_RE.match(line):                       # a blockquote: loosen its content, keep the prefix
            j = i
            while j < len(lines) and QUOTE_RE.match(lines[j]):
                j += 1
            inner = loosen_lists("\n".join(QUOTE_RE.sub("", ln, count=1) for ln in lines[i:j]))
            out.extend(("> " + ln) if ln.strip() else ">" for ln in inner.split("\n"))
            i, in_list, after_blank = j, False, False
            continue
        if not line.strip():
            out.append(line)
            after_blank = True
            i += 1
            continue
        prev = out[-1] if out else ""
        if LIST_ANY_RE.match(line):
            if (not in_list and not after_blank and LIST_START_RE.match(line) and prev.strip()
                    and not prev.lstrip().startswith(("#", "|", "<", ">"))):
                out.append("")
            in_list = True
        elif in_list and after_blank and not line[:1].isspace():
            in_list = False                            # a new paragraph after the list
        out.append(line)
        after_blank = False
        i += 1
    return "\n".join(out)


def render_md(ctx: Ctx, text: str, *, scope: str = "", toc: list | None = None, seen: set | None = None,
              inline: bool = False) -> str:
    """Markdown -> HTML with tokens, callouts, embeds, table wrappers, safe external links."""
    if text is None:
        return ""
    text = str(text)
    placeholders: list[str] = []

    def ph(htmlfrag):
        placeholders.append(htmlfrag)
        return f"\ue000{len(placeholders) - 1}\ue001"

    # 1. block embeds
    def block(m):
        kind, ident = m.group(1), m.group(2)
        if kind == "diagram":
            return "\n" + ph(f'<div class="ga-diagram" data-diagram="{html.escape(scope)}/{html.escape(ident)}"></div>') + "\n"
        return "\n" + ph(f'<div class="ga-widget" data-widget="{html.escape(ident)}"></div>') + "\n"

    text = BLOCK_TOKEN_RE.sub(block, text)

    # 2. tokens inside fenced code and inline code -> plain text; elsewhere -> HTML placeholders
    def plain_tokens(s):
        return TOKEN_RE.sub(lambda m: token_text(ctx, m.group(1), m.group(2).strip()), s)

    out, pos = [], 0
    for m in FENCE_RE.finditer(text):
        out.append(("t", text[pos:m.start()]))
        out.append(("c", m.group(0)))
        pos = m.end()
    out.append(("t", text[pos:]))
    parts = []
    for kind, seg in out:
        if kind == "c":
            parts.append(plain_tokens(seg))
            continue
        seg = loosen_lists(seg)
        # inline code spans
        sub, p2 = [], 0
        for m in INLINE_CODE_RE.finditer(seg):
            sub.append(TOKEN_RE.sub(lambda t: ph(token_html(ctx, t.group(1), t.group(2).strip())), seg[p2:m.start()]))
            sub.append(m.group(1) + plain_tokens(m.group(2)) + m.group(1))
            p2 = m.end()
        sub.append(TOKEN_RE.sub(lambda t: ph(token_html(ctx, t.group(1), t.group(2).strip())), seg[p2:]))
        parts.append("".join(sub))
    text = "".join(parts)

    _md.reset()
    out_html = _md.convert(text)

    # 3. callouts: <blockquote><p>[!TIP] ...
    def callout(m):
        kind = m.group(1).upper()
        label = CALLOUTS.get(kind, kind.title())
        return (f'<div class="callout callout-{kind.lower()}" role="note"><p class="callout-title">{label}</p><p>')

    out_html = re.sub(r"<blockquote>\s*<p>\[!(\w+)\]\s*", callout, out_html)
    out_html = out_html.replace('</p><p></p>', '</p>')   # a callout marker on its own line before a list
    # close callouts: a blockquote opened as callout closes with </blockquote>; we converted the opener only,
    # so convert the matching closers by walking the string.
    out_html = _close_callouts(out_html)
    # 4. tables in scroll containers (the app makes a container a Tab stop only while it overflows), external links
    out_html = re.sub(r"<table>", '<div class="table-wrap"><table>', out_html)
    out_html = out_html.replace("</table>", "</table></div>")
    out_html = re.sub(r'<a href="(https?://[^"]+)"', r'<a href="\1" target="_blank" rel="noopener noreferrer"', out_html)
    # 5. headings with ids for "On this page"
    if seen is None:
        seen = set()

    def heading(m):
        level, inner = m.group(1), m.group(2)
        hid = slug(f"{scope.replace('/', '-')}-{inner}" if scope else inner, seen)
        if toc is not None:
            toc.append({"id": hid, "text": re.sub(r"<[^>]+>", "", inner), "level": int(level)})
        return f'<h{level} id="{hid}">{inner}</h{level}>'

    out_html = re.sub(r"<h([2-5])>(.*?)</h\1>", heading, out_html)
    # 6. placeholders (block ones may be wrapped in <p>)
    out_html = re.sub(r"<p>\s*(\ue000\d+\ue001)\s*</p>", r"\1", out_html)
    out_html = re.sub(r"\ue000(\d+)\ue001", lambda m: placeholders[int(m.group(1))], out_html)
    if inline:
        out_html = out_html.strip()
        if out_html.startswith("<p>") and out_html.endswith("</p>") and out_html.count("<p>") == 1:
            out_html = out_html[3:-4]
    return out_html


def _close_callouts(s: str) -> str:
    """Replace the </blockquote> that closes each converted callout with </div>."""
    out, i, stack = [], 0, []
    tag_re = re.compile(r'<div class="callout [^"]*" role="note">|<blockquote>|</blockquote>')
    for m in tag_re.finditer(s):
        out.append(s[i:m.start()])
        tok = m.group(0)
        if tok.startswith("<div"):
            stack.append("div")
            out.append(tok)
        elif tok == "<blockquote>":
            stack.append("bq")
            out.append(tok)
        else:
            kind = stack.pop() if stack else "bq"
            out.append("</div>" if kind == "div" else tok)
        i = m.end()
    out.append(s[i:])
    return "".join(out)


def inline_md(text) -> str:
    """Tiny inline renderer for values inside tokens (no token recursion)."""
    s = html.escape(str(text))
    s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
    s = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", s)
    return s


# ----------------------------------------------------------------------------------------- content transforms
def q_html(ctx, q):
    """Quiz / quick question -> render rich fields."""
    if not isinstance(q, dict):
        return q
    r = {k: v for k, v in q.items() if k not in ("q", "options", "items", "pairs", "why")}
    r["q_html"] = render_md(ctx, q.get("q", ""), inline=True)
    if "options" in q:
        r["options"] = [{"text_html": render_md(ctx, o.get("text", ""), inline=True),
                         "why_html": render_md(ctx, o.get("why", ""), inline=True)} for o in q.get("options") or []]
    if "items" in q:
        r["items"] = [render_md(ctx, str(x), inline=True) for x in q.get("items") or []]
    if "pairs" in q:
        r["pairs"] = [{"left_html": render_md(ctx, str(p.get("left", "")), inline=True),
                       "right_html": render_md(ctx, str(p.get("right", "")), inline=True)} for p in q.get("pairs") or []]
    if "why" in q:
        r["why_html"] = render_md(ctx, q.get("why", ""), inline=True)
    if "accept" in q:
        r["accept"] = [str(a) for a in q["accept"]]
    return r


def tryit_html(ctx, t, matrix):
    r = {}
    for k, v in t.items():
        if k in ("prompt", "reveal", "model_answer"):
            r[k + "_html"] = render_md(ctx, v)
        elif k == "options":
            r["options"] = [{"text_html": render_md(ctx, o.get("text", ""), inline=True),
                             "why_html": render_md(ctx, o.get("why", ""), inline=True)} for o in v or []]
        elif k in ("code", "starter", "solution", "tests"):
            r[k] = substitute_code_tokens(str(v), matrix, ctx.facts)
        elif k == "items":
            r["items"] = [render_md(ctx, str(x), inline=True) for x in v or []]
        elif k == "checklist":
            r["checklist"] = [render_md(ctx, str(x), inline=True) for x in v or []]
        elif k == "accept":
            r["accept"] = [str(a) for a in v]
        elif k == "blanks":
            r["blanks"] = [[str(a) for a in b] for b in v]
        else:
            r[k] = v
    return r


def lesson_out(ctx, mid, L, matrix):
    lid = L["id"]
    toc: list = []
    seen: set = set()
    scope = lid
    ex = L.get("example") or {}
    tabs = []
    for t in ex.get("tabs") or []:
        tt = {k: v for k, v in t.items() if k not in ("code", "files")}
        tt["code"] = substitute_code_tokens(str(t.get("code", "")), matrix, ctx.facts)
        if t.get("files"):
            tt["files"] = [{"name": f.get("name"), "content": substitute_code_tokens(str(f.get("content", "")), matrix, ctx.facts)}
                           for f in t["files"]]
        if t.get("reason"):
            tt["reason_html"] = render_md(ctx, t["reason"], inline=True)
        tabs.append(tt)
    how_html = render_md(ctx, L.get("how", ""), scope=scope, toc=toc, seen=seen)
    cards = []
    for i, c in enumerate((L.get("recall") or {}).get("cards") or []):
        cards.append({"id": f"{lid}-c{i + 1}", "front_html": render_md(ctx, c.get("front", ""), inline=True),
                      "back_html": render_md(ctx, c.get("back", ""), inline=True)})
    words = 0
    for _, s in V.iter_strings(L):
        words += len(s.split())
    return {
        "id": lid, "module": mid, "num": str(L.get("num")), "title": L.get("title"),
        "title_html": render_md(ctx, L.get("title", ""), inline=True),
        "minutes": L.get("minutes", 60), "label": L.get("label"), "prereqs": L.get("prereqs") or [],
        "summary": token_plain(ctx, L.get("summary", "")),
        "simple_html": render_md(ctx, L.get("simple", "")),
        "analogy": {"text_html": render_md(ctx, (L.get("analogy") or {}).get("text", "")),
                    "limit_html": render_md(ctx, (L.get("analogy") or {}).get("limit", ""))},
        "how_html": how_html, "toc": toc,
        "diagrams": {d.get("id"): d for d in L.get("diagrams") or [] if isinstance(d, dict)},
        "example": {"intro_html": render_md(ctx, ex.get("intro", "")), "after_html": render_md(ctx, ex.get("after", "")),
                    "tabs": tabs},
        "tryit": [tryit_html(ctx, t, matrix) for t in L.get("tryit") or []],
        "mistakes": [{"mistake_html": render_md(ctx, m.get("mistake", ""), inline=True),
                      "fix_html": render_md(ctx, m.get("fix", ""), inline=True)} for m in L.get("mistakes") or []],
        "production_html": render_md(ctx, L.get("production", ""), scope=scope + "-prod", seen=seen),
        "deeper_html": render_md(ctx, L.get("deeper", ""), scope=scope + "-deeper", seen=seen),
        "interview": {"answer_html": render_md(ctx, (L.get("interview") or {}).get("answer", "")),
                      "followups": [{"q_html": render_md(ctx, f.get("q", ""), inline=True),
                                     "a_html": render_md(ctx, f.get("a", ""), inline=True)}
                                    for f in (L.get("interview") or {}).get("followups") or []]},
        "recall": {"line_html": render_md(ctx, (L.get("recall") or {}).get("line", ""), inline=True), "cards": cards},
        "quick": [q_html(ctx, q) for q in L.get("quick") or []],
        "refs": L.get("refs") or [],
        "words": words,
    }


def token_plain(ctx, s):
    return TOKEN_RE.sub(lambda m: token_text(ctx, m.group(1), m.group(2).strip()), str(s or ""))


def plain_tree(ctx, obj):
    """Resolve tokens to plain text in every string of a nested structure, keeping its shape (diagram specs)."""
    if isinstance(obj, dict):
        return {k: plain_tree(ctx, v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [plain_tree(ctx, x) for x in obj]
    return token_plain(ctx, obj) if isinstance(obj, str) else obj


def lab_out(ctx, mid, lab, matrix):
    r = {"id": lab["id"], "module": mid}
    for k, v in lab.items():
        if k in ("id",):
            continue
        if k in ("goal", "done_when", "cost", "setup", "expected_output", "verify", "cleanup"):
            if k == "expected_output":
                r[k] = token_plain(ctx, str(v))   # real captured output; tokens stand in for model IDs
            else:
                r[k + "_html"] = render_md(ctx, v, scope=lab["id"] + "-" + k)
        elif k == "steps":
            r["steps"] = [{"title_html": render_md(ctx, s.get("title", ""), inline=True),
                           "body_html": render_md(ctx, s.get("body", ""), scope=f"{lab['id']}-s{i}")}
                          for i, s in enumerate(v or [])]
        elif k == "troubleshooting":
            r["troubleshooting"] = [{"problem_html": render_md(ctx, t.get("problem", ""), inline=True),
                                     "fix_html": render_md(ctx, t.get("fix", ""))} for t in v or []]
        elif k == "checklist":
            r["checklist"] = [render_md(ctx, str(x), inline=True) for x in v or []]
        elif k == "reflection":
            r["reflection_html"] = render_md(ctx, v, inline=True)
        elif k == "title":
            r["title"] = v
            r["title_html"] = render_md(ctx, v, inline=True)
        else:
            r[k] = v
    return r


def module_out(ctx, mid, mod, matrix):
    M = mod["module"] or {}
    out = {"id": mid, "num": M.get("num"), "title": M.get("title"), "phase": M.get("phase"),
           "tagline": token_plain(ctx, M.get("tagline", "")),
           "story_html": render_md(ctx, M.get("story", "")), "intro_html": render_md(ctx, M.get("intro", "")),
           "objectives": [render_md(ctx, o, inline=True) for o in M.get("objectives") or []],
           "summary_html": render_md(ctx, M.get("summary", ""), scope=mid + "-summary"),
           "cheatsheets": [{"id": c.get("id"), "title": c.get("title"), "module": mid,
                            "body_html": render_md(ctx, c.get("body", ""), scope=str(c.get("id")))}
                           for c in M.get("cheatsheets") or [] if isinstance(c, dict)],
           "refs": M.get("refs") or [],
           "quiz": [q_html(ctx, q) for q in M.get("quiz") or []],
           "lessons": [lesson_out(ctx, mid, L, matrix) for _, L in mod["lessons"] if isinstance(L, dict) and L.get("id")],
           "labs": [lab_out(ctx, mid, lab, matrix) for _, lab in mod["labs"] if isinstance(lab, dict) and lab.get("id")]}
    for key in ("review", "checkpoint"):
        v = M.get(key)
        if isinstance(v, dict):
            out[key] = rich_any(ctx, v, scope=f"{mid}-{key}")
    return out


RICH_KEYS = {"prompt", "model_answer", "focus", "brief", "answer", "why", "scenario", "evidence", "root_cause", "fix",
             "prevention", "estimates", "architecture", "deep_dive", "safety_cost_ops", "rubric_notes", "explain",
             "instructions", "overview", "booking", "def", "intro", "body", "problem", "readme_template", "summary",
             "purpose", "tests_md", "status_note", "story", "notes", "hints_md", "q", "a", "text", "theme", "what"}
PLAIN_KEYS = {"id", "type", "lang", "cmd", "url", "source", "checked", "status", "category", "frequency", "lab",
              "module", "modules", "lesson", "dir", "lab_dir", "version", "model_key", "file", "os", "difficulty",
              "must", "weight", "minutes", "test_minutes", "pass_rule", "aliases", "term", "title", "name", "label",
              "template", "starter", "solution", "tests", "code", "accept", "answer_idx", "project", "see",
              "aws_services", "lessons", "variables", "changelog", "pool", "diagram", "date", "provider",
              "replacement"}


def rich_any(ctx, obj, scope=""):
    """Generic transform for interview/reference/projects/review data: known prose keys -> *_html."""
    if isinstance(obj, list):
        return [rich_any(ctx, x, scope) for x in obj]
    if not isinstance(obj, dict):
        return obj
    out = {}
    for k, v in obj.items():
        if k in ("options",) and isinstance(v, list):
            out[k] = [{"text_html": render_md(ctx, o.get("text", ""), inline=True),
                       "why_html": render_md(ctx, o.get("why", ""), inline=True)} if isinstance(o, dict) else o
                      for o in v]
        elif k in ("practice", "quiz") and isinstance(v, list):
            out[k] = [q_html(ctx, q) for q in v]
        elif isinstance(v, str) and k in RICH_KEYS:
            out[k + "_html"] = render_md(ctx, v, inline=(k in ("q", "a", "text", "theme", "what")), scope=scope)
            if k in ("q", "term", "title", "readme_template"):
                out[k] = token_plain(ctx, v)
        elif isinstance(v, str) and k == "tests" and scope == "prompt":
            out["tests_html"] = render_md(ctx, v, scope=scope)     # prompt tests are prose, not code
        elif isinstance(v, str) and k in ("code", "starter", "solution", "tests", "template", "cmd"):
            out[k] = substitute_code_tokens(v, ctx.data["matrix"] or {"models": []}, ctx.facts)
        elif isinstance(v, str) and k not in PLAIN_KEYS:
            out[k + "_html"] = render_md(ctx, v, inline=len(v) < 200 and "\n" not in v.strip(), scope=scope)
        elif k in ("diagram", "diagrams") and isinstance(v, (dict, list)):
            out[k] = plain_tree(ctx, v)          # diagram specs go to GA.renderDiagram as they are (lessons do the same)
        elif isinstance(v, (dict, list)):
            if k in ("items", "points", "tasks", "success", "clarify", "features", "acceptance", "stretch",
                     "publish", "stack", "resume_bullets", "checklist", "hints", "objectives", "questions") and \
                    all(isinstance(x, str) for x in v):
                out[k] = [render_md(ctx, x, inline=True) for x in v]
            else:
                out[k] = rich_any(ctx, v, scope)
        else:
            out[k] = v
    return out


# ----------------------------------------------------------------------------------------- plan, search, sources
def build_plan(course, modules):
    plan, n = [], 0
    for m in modules:
        for L in m["lessons"]:
            n += 1
            plan.append({"id": L["id"], "n": n, "kind": "lesson", "ref": L["id"], "module": m["id"], "phase": m["phase"],
                         "title": L["title"], "minutes": L.get("minutes", 60)})
        for lab in m["labs"]:
            n += 1
            plan.append({"id": lab["id"], "n": n, "kind": "lab", "ref": lab["id"], "module": m["id"], "phase": m["phase"],
                         "title": lab.get("title"), "minutes": lab.get("minutes", 60)})
        for key in ("review", "checkpoint"):
            if m.get(key):
                n += 1
                v = m[key]
                plan.append({"id": v.get("id", f"{m['id']}-{key}"), "n": n, "kind": key, "ref": m["id"],
                             "module": m["id"], "phase": m["phase"], "title": v.get("title") or key.title(),
                             "minutes": v.get("minutes", 60)})
    return plan


def strip_tags(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()


def build_search(modules, interview, reference):
    idx = []
    for m in modules:
        idx.append({"k": "module", "t": f"M{m['num']} · {m['title']}", "s": m.get("tagline", ""), "r": f"#/learn/{m['id']}"})
        for L in m["lessons"]:
            heads = " · ".join(t["text"] for t in L.get("toc", []))
            idx.append({"k": "lesson", "t": f"{L['num']} {L['title']}",
                        "s": (L.get("summary", "") + " " + heads + " " + strip_tags(L.get("simple_html", "")))[:400],
                        "r": f"#/learn/{m['id']}/{L['id'].split('-')[1]}"})
            for t in L.get("toc", []):
                idx.append({"k": "section", "t": t["text"], "s": f"{L['num']} {L['title']}",
                            "r": f"#/learn/{m['id']}/{L['id'].split('-')[1]}?h={t['id']}"})
        for lab in m["labs"]:
            idx.append({"k": "lab", "t": f"{lab.get('num')} · {lab.get('title')}", "s": strip_tags(lab.get("goal_html", ""))[:200],
                        "r": f"#/practice/lab/{lab['id']}"})
        for c in m.get("cheatsheets", []):
            idx.append({"k": "cheatsheet", "t": c["title"], "s": f"Cheat sheet · M{m['num']}", "r": f"#/reference/cheatsheet/{c['id']}"})
    for q in interview.get("questions", []):
        idx.append({"k": "question", "t": strip_tags(q.get("q_html", q.get("q", "")))[:160], "s": q.get("category", ""),
                    "r": f"#/interview/q/{q.get('id')}"})
    for t in (reference.get("glossary") or []):
        idx.append({"k": "term", "t": t.get("term", ""), "s": " ".join(t.get("aliases") or []) + " " + strip_tags(t.get("def_html", ""))[:200],
                    "r": "#/reference/glossary?term=" + urllib.parse.quote(str(t.get("term", "")), safe="")})
    for g in reference.get("commands") or []:
        for it in g.get("items") or []:
            idx.append({"k": "command", "t": it.get("cmd", "")[:120], "s": strip_tags(it.get("what_html", ""))[:160],
                        "r": f"#/reference/commands?g={g.get('id', '')}"})
    return idx


MONTHS = {"Jan": 1, "Feb": 2, "Mar": 3, "Apr": 4, "May": 5, "Jun": 6, "Jul": 7, "Aug": 8, "Sep": 9, "Oct": 10,
          "Nov": 11, "Dec": 12}


def iso_dates(text):
    """Every date in a check note, as ISO strings: 2026-12-29, 29 Dec 2026, 25 and 27 December 2026."""
    out = set(re.findall(r"\b(\d{4}-\d{2}-\d{2})\b", text or ""))
    for m in re.finditer(r"\b(\d{1,2})((?:(?:, | and )\d{1,2})*) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* (\d{4})\b",
                         text or ""):
        for d in [m.group(1)] + re.findall(r"\d{1,2}", m.group(2) or ""):
            out.add(f"{m.group(4)}-{MONTHS[m.group(3)]:02d}-{int(d):02d}")
    return sorted(out)


def md_plain(md):
    s = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", md or "")
    return re.sub(r"\s+", " ", s.replace("**", "").replace("`", "")).strip()


def lab_readmes(modules):
    """(label, README path) for every lab and checkpoint folder, in course order."""
    out = []
    for m in modules:
        for lab in m["labs"]:
            if lab.get("dir"):
                out.append((str(lab.get("num") or lab["id"]), ROOT / str(lab["dir"]) / "README.md"))
        lab_dir = ((m.get("checkpoint") or {}).get("practical") or {}).get("lab_dir")
        if lab_dir:
            out.append((f"Phase {m['phase']} checkpoint", ROOT / lab_dir / "README.md"))
    return [(label, p) for label, p in out if p.is_file()]


def lab_fact_rows(readme, label):
    """The rows of a lab README's "Facts relied on" table for the Versions & sources page. The check date comes from
    the table's Checked column, else from its heading, else from the README's last commit."""
    text = readme.read_text(encoding="utf-8")
    head = re.search(r"^## Facts relied on[^\n]*\n", text, re.M)
    if not head:
        return []
    body = text[head.end():]
    nxt = re.search(r"^## ", body, re.M)
    lines = [ln for ln in (body[:nxt.start()] if nxt else body).splitlines() if ln.startswith("|")]
    cells = lambda ln: [c.strip() for c in re.split(r"(?<!\\)\|", ln.strip().strip("|"))]
    if len(lines) < 3:
        return []
    cols = [c.lower() for c in cells(lines[0])]
    col = lambda name: cols.index(name) if name in cols else None
    i_fact, i_src, i_chk, i_st = col("fact"), col("source"), col("checked"), col("status")
    if i_fact is None or i_src is None:
        return []
    fallback = iso_dates(head.group(0))
    if not fallback:
        try:
            fallback = [subprocess.check_output(["git", "-C", str(ROOT), "log", "-1", "--format=%ad", "--date=short", "--",
                                                 str(readme)], text=True).strip()]
        except Exception:  # noqa: BLE001
            fallback = []
    rows = []
    for ln in lines[2:]:
        c = cells(ln)
        if len(c) <= max(i for i in (i_fact, i_src, i_chk, i_st) if i is not None):
            continue
        src_cell = c[i_src]
        url = next(iter(re.findall(r"https?://[^\s|)>`\],]+", src_cell)), None)
        url = url.rstrip(".;:") if url else None
        chk_text = c[i_chk] if i_chk is not None else ""
        dates = iso_dates(chk_text) or fallback
        status_text = (c[i_st] if i_st is not None else chk_text).lower()
        status = next((w for w in ("verified", "secondary", "sandbox") if w in status_text), None) or \
            ("verified" if url else "sandbox")
        rest = md_plain(re.sub(r"https?://\S+", "", src_cell)).strip(" ,;")
        rows.append({"group": f"Lab facts · {label}", "title": md_plain(c[i_fact]), "value": rest, "url": url,
                     "checked": dates[-1] if dates else "", "status": status})
    return rows


def build_sources(data, modules):
    src = []
    for key, f in sorted(data["facts"].items()):
        src.append({"group": "Facts", "key": key, "title": key, "value": str(f.get("value")), "url": f.get("source"),
                    "checked": f.get("checked"), "status": f.get("status"), "note": f.get("note", "")})
    for m in matrix_models(data["matrix"]).values():
        src.append({"group": "Model matrix", "key": m.get("key"), "title": f"{m.get('name')} ({m.get('id')})",
                    "url": m.get("source"), "checked": m.get("checked"), "status": m.get("status")})
    for c in ((data["changed"] or {}).get("entries") or []):
        src.append({"group": "What changed in 2026", "key": c.get("id"), "title": c.get("title"), "url": c.get("source"),
                    "checked": c.get("checked"), "status": c.get("status")})
    for label, readme in lab_readmes(modules):
        src.extend(lab_fact_rows(readme, label))
    checked = (data["course"] or {}).get("facts_dated", "")
    seen = set()
    for m in modules:
        for r in m.get("refs", []):
            if r.get("url") not in seen:
                seen.add(r.get("url"))
                src.append({"group": f"References · M{m['num']}", "title": r.get("title"), "url": r.get("url"),
                            "checked": checked, "status": "reference"})
        for L in m["lessons"]:
            for r in L.get("refs", []):
                if r.get("url") not in seen:
                    seen.add(r.get("url"))
                    src.append({"group": f"References · M{m['num']}", "title": f"{r.get('title')} ({L['num']})",
                                "url": r.get("url"), "checked": checked, "status": "reference"})
    notes = ROOT / "research" / "notes"
    if notes.exists():
        for p in sorted(notes.glob("*.md")):
            text = p.read_text(encoding="utf-8", errors="replace")
            urls = []
            for u in re.findall(r"https?://[^\s)>\]`|]+", text):
                u = u.rstrip(".,;:")
                if u not in urls:
                    urls.append(u)
            for u in urls[:200]:
                if u not in seen:
                    seen.add(u)
                    src.append({"group": f"Research notes · {p.stem}", "title": u, "url": u, "checked": checked,
                                "status": "research"})
    return src


# ----------------------------------------------------------------------------------------- attachments
def load_outputs():
    out = {}
    if not OUTPUTS.exists():
        return out
    for p in sorted(OUTPUTS.glob("*.json")):
        try:
            r = json.loads(p.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            continue
        env = r.get("env") or {}
        keep_env = {k: env[k] for k in ("python", "os", "ollama") if k in env}
        rec = {"ran": r.get("ran"), "env": keep_env, "stdout": r.get("stdout", "")[:20000], "rc": r.get("rc"),
               "seconds": r.get("seconds"), "deterministic": r.get("deterministic", True), "kind": r.get("kind")}
        if r.get("rc"):
            rec["stderr"] = r.get("stderr", "")[-3000:]
        for k in ("model", "model_id", "params"):
            if r.get(k) is not None:
                rec[k] = r[k]
        out[p.stem] = rec
    return out


def load_recordings():
    rec: dict = {}
    if not RECORDINGS.exists():
        return rec
    for p in sorted(RECORDINGS.glob("*.json")):
        name = p.stem
        try:
            val = json.loads(p.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            print(f"warn: bad recording {p.name}: {e}")
            continue
        if "-" in name:
            w, part = name.split("-", 1)
            rec.setdefault(w, {})
            if isinstance(rec[w], dict):
                rec[w][part] = val
        else:
            if isinstance(val, dict) and isinstance(rec.get(name), dict):
                rec[name] = {**val, **rec[name]}
            else:
                rec[name] = val
    return rec


def is_text(p: Path):
    return p.suffix.lower() in TEXT_EXT or p.name in TEXT_NAMES


ESSENTIAL_NAMES = {"README.md", "pyproject.toml", "uv.lock", "verify.sh", "verify.ps1", ".env.example", "compose.yaml",
                   "Makefile", "expected-output.txt", "BRIEF.md", "pom.xml", "package.json", "package-lock.json"}


def _priority(rel_in_lab: Path) -> int:
    """Download order: top-level project files first, then code and tests, then fixtures and data."""
    parts = rel_in_lab.parts
    if len(parts) == 1:
        return 0 if parts[0] in ESSENTIAL_NAMES else 1
    if parts[0] in ("starter", "tests", "prompts", "tools", "checkpoint", "src", ".github"):
        return 1
    return 2


def collect_dir(d: Path, base: Path, max_file=200_000, max_total=800_000):
    """Text files of a lab for the in-app download, essentials first. Returns (files, total, omitted)."""
    cands = []
    for p in sorted(d.rglob("*")):
        if not p.is_file():
            continue
        rel = p.relative_to(base)
        if any(part in SKIP_DIRS for part in rel.parts):
            continue
        if not is_text(p):
            continue
        cands.append((_priority(p.relative_to(d)), str(rel), p))
    files, total, omitted = [], 0, []
    for _, rel, p in sorted(cands):
        size = p.stat().st_size
        limit = 400_000 if p.name.endswith(".lock") else max_file
        if size > limit or total + size > max_total:
            omitted.append({"path": rel.replace(os.sep, "/"), "kb": round(size / 1024)})
            continue
        try:
            text = p.read_bytes().decode("utf-8")      # the exact bytes: no newline translation
        except UnicodeDecodeError:
            continue
        files.append({"path": rel.replace(os.sep, "/"), "text": text, "_file": p})   # _file: dropped before output
        total += size
    files.sort(key=lambda f: f["path"])
    return files, total, omitted


LOCK_BLOCK_RE = re.compile(r"(?m)^(?=\[\[package\]\]$)")


def lock_text(lock: dict, blocks: list[str]) -> str:
    """The text of a packed uv.lock: the same rule as GA.lockfiles.rebuild in src/app/01-labfiles.js."""
    return lock["head"] + "\n".join(blocks[i] for i in lock["blocks"])


def pack_lockfiles(labfiles: dict) -> tuple[list[str], dict]:
    """Store every uv.lock as its head plus indices into one shared, deduplicated list of [[package]] blocks.

    uv writes one [[package]] table per locked package, separated by a blank line, and a package at the same version
    gives the same table in every lab, so the labs' lock files repeat most of their blocks (and gzip's 32 KB window
    cannot see repeats that far apart). A block is the text from one "[[package]]" line to the next, without the line
    break before the next one, so it reads the same whether or not it ends its file, and head + "\\n".join(blocks)
    rebuilds any input exactly. A lock file whose rebuilt text is not byte-identical to its file in labs/ stops the
    build. Returns (blocks, stats)."""
    blocks: list[str] = []
    index: dict[str, int] = {}
    stats = {"files": 0, "raw": 0, "refs": 0}
    for files in labfiles.values():
        for f in files:
            if not f["path"].endswith("uv.lock") or "text" not in f:
                continue
            parts = LOCK_BLOCK_RE.split(f["text"])
            if len(parts) < 2:
                continue
            body, ids = parts[1:], []
            for k, b in enumerate(body):
                if k < len(body) - 1:
                    b = b[:-1]                          # the "\n" that ends the line before the next [[package]]
                if b not in index:
                    index[b] = len(blocks)
                    blocks.append(b)
                ids.append(index[b])
            lock = {"head": parts[0], "blocks": ids}
            original = f["_file"].read_bytes() if f.get("_file") else f["text"].encode("utf-8")
            if lock_text(lock, blocks).encode("utf-8") != original:
                raise SystemExit(f"ERROR: {f['path']}: the uv.lock rebuilt from the shared blocks is not byte-identical "
                                 "to the file in labs/")
            del f["text"]
            f["lock"] = lock
            stats["files"] += 1
            stats["raw"] += len(original)
            stats["refs"] += len(ids)
    stats["blocks"] = len(blocks)
    stats["unique"] = sum(len(b.encode("utf-8")) for b in blocks)
    return blocks, stats


def load_labfiles(modules):
    out, total, omitted = {}, 0, {}
    for m in modules:
        for lab in m["labs"]:
            d = ROOT / str(lab.get("dir", ""))
            if lab.get("dir") and d.is_dir():
                files, size, om = collect_dir(d, d.parent)
                out[lab["id"]] = files
                if om:
                    omitted[lab["id"]] = om
                total += size
        cp = m.get("checkpoint") or {}
        lab_dir = ((cp.get("practical") or {}).get("lab_dir"))
        if lab_dir and (ROOT / lab_dir).is_dir():
            cid = cp.get("id", m["id"] + "-checkpoint")
            files, size, om = collect_dir(ROOT / lab_dir, (ROOT / lab_dir).parent)
            out[cid] = files
            if om:
                omitted[cid] = om
            total += size
    data_dir = LABS / "data" / "pravah"
    if data_dir.is_dir():
        files, size, om = collect_dir(data_dir, data_dir.parent, max_file=150_000, max_total=900_000)
        out["dataset"] = files
        total += size
    return out, total, omitted


def git_commit():
    try:
        return subprocess.check_output(["git", "-C", str(ROOT), "rev-parse", "--short", "HEAD"], text=True).strip()
    except Exception:  # noqa: BLE001
        return "unknown"


# ----------------------------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--strict", action="store_true", help="fail on validation errors")
    ap.add_argument("--out", default=str(ROOT / OUT_NAME))
    ap.add_argument("--quiet", action="store_true")
    args = ap.parse_args()

    errs: list[str] = []
    data = load_content(errors=errs)
    rep, sessions, minutes = V.run(None, args.strict, data=data)
    if not args.quiet:
        for w in rep.warnings[:15]:
            print(w)
        if len(rep.warnings) > 15:
            print(f"... {len(rep.warnings) - 15} more warning(s)")
        for e in rep.errors[:40]:
            print(e)
    print(f"validation: {len(rep.errors)} error(s), {len(rep.warnings)} warning(s); {sessions} sessions, {minutes} min")
    if args.strict and rep.errors:
        sys.exit(1)

    ctx = Ctx(data)
    matrix = data["matrix"] or {"models": []}
    modules = [module_out(ctx, mid, mod, matrix) for mid, mod in sorted(data["modules"].items())
               if mod.get("module")]
    course = dict(data["course"] or {})
    course["scenario_html"] = render_md(ctx, course.get("scenario", ""))
    course["budget_html"] = render_md(ctx, course.get("budget", ""))
    facts = {}
    for k, f in data["facts"].items():
        ff = {kk: vv for kk, vv in f.items() if not kk.startswith("_")}
        ff["value_html"] = inline_md(str(f.get("value")))
        facts[k] = ff
    changed = data["changed"] or {}
    changed_out = {"intro_html": render_md(ctx, changed.get("intro", "")),
                   "entries": [{**{k: v for k, v in c.items() if k != "summary"},
                                "summary_html": render_md(ctx, c.get("summary", ""))}
                               for c in changed.get("entries") or [] if isinstance(c, dict)]}

    iv = {"questions": [], "drills": [], "designs": [], "coding": [], "formats": [], "rubric": {}, "star": [], "cert": {}}
    for name, doc in sorted(data["interview"].items()):
        if not isinstance(doc, dict):
            continue
        if "questions" in doc:
            iv["questions"].extend(rich_any(ctx, doc["questions"], scope="iq"))
        for k_src, k_dst in (("drills", "drills"), ("designs", "designs"), ("coding", "coding"), ("formats", "formats"),
                             ("star", "star")):
            if k_src in doc:
                iv[k_dst].extend(rich_any(ctx, doc[k_src], scope=k_dst))
        if "rubric" in doc:
            iv["rubric"] = rich_any(ctx, doc["rubric"], scope="rubric")
        if "aipc01" in doc:
            iv["cert"] = rich_any(ctx, doc["aipc01"], scope="cert")
    ref = {"glossary": [], "commands": [], "checklists": []}
    for name, doc in data["reference"].items():
        if not isinstance(doc, dict):
            continue
        if "terms" in doc:
            ref["glossary"] = sorted(rich_any(ctx, doc["terms"], scope="gl"), key=lambda t: str(t.get("term", "")).lower())
        if "groups" in doc:
            ref["commands"] = rich_any(ctx, doc["groups"], scope="cmd")
        if "checklists" in doc:
            ref["checklists"] = rich_any(ctx, doc["checklists"], scope="cl")
    projects = [rich_any(ctx, doc, scope=f"proj-{name}") for name, doc in sorted(data["projects"].items())]
    prompts = []
    for name, doc in sorted(data["prompts"].items()):
        if isinstance(doc, dict):
            prompts.extend(rich_any(ctx, doc.get("prompts") or [], scope="prompt"))

    plan = build_plan(course, modules)
    labfiles, lab_bytes, labfiles_omitted = load_labfiles(modules)
    lockblocks, lock_stats = pack_lockfiles(labfiles)
    for files in labfiles.values():
        for f in files:
            f.pop("_file", None)
    payload = {
        "build": {"date": dt.date.today().isoformat(), "commit": git_commit(), "version": course.get("version", "1.0.0"),
                  "validation": {"errors": len(rep.errors), "warnings": len(rep.warnings)}},
        "course": course, "matrix": matrix, "facts": facts, "changed": changed_out, "modules": modules, "plan": plan,
        "interview": iv, "reference": ref, "projects": projects, "prompts": prompts,
        "outputs": load_outputs(), "recordings": load_recordings(), "labfiles": labfiles, "lockblocks": lockblocks,
        "labfiles_omitted": labfiles_omitted,
        "search": build_search(modules, iv, ref), "sources": build_sources(data, modules),
    }
    if ctx.missing:
        print(f"unresolved tokens ({len(ctx.missing)}): " + ", ".join(sorted(ctx.missing)[:30]))
        if args.strict:
            sys.exit(1)

    js = []
    for p in sorted((SRC / "app").glob("*.js")):
        js.append(f"/* ---- {p.name} ---- */\n" + p.read_text(encoding="utf-8"))
    wdir = SRC / "widgets"
    if wdir.exists():
        for p in sorted(wdir.glob("*.js")):
            js.append(f"/* ---- widgets/{p.name} ---- */\n" + p.read_text(encoding="utf-8"))
    css = []
    for p in [SRC / "styles.css", SRC / "styles-learn.css"] + (sorted(wdir.glob("*.css")) if wdir.exists() else []):
        if p.exists():
            css.append(f"/* ---- {p.relative_to(SRC)} ---- */\n" + p.read_text(encoding="utf-8"))
    template = (SRC / "template.html").read_text(encoding="utf-8")
    data_json = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    raw_bytes = data_json.encode("utf-8")
    # Compressed embedding (gzip, then base64): unpacked at start-up by DecompressionStream (template.html).
    # mtime=0 keeps the output byte-identical between builds of the same content.
    import gzip
    data_b64 = base64.b64encode(gzip.compress(raw_bytes, compresslevel=9, mtime=0)).decode("ascii")
    js_text = "\n".join(js).replace("</script", "<\\/script")
    out = (template.replace("/*__CSS__*/", "\n".join(css))
           .replace("__STORAGE_KEY__", str((data.get("course") or {}).get("storage_key", "genai-course:v1")))
           .replace("__DATA_ENC__", "gzip+base64")
           .replace("__DATA__", data_b64)
           .replace("/*__JS__*/", js_text))
    Path(args.out).write_text(out, encoding="utf-8")
    size = Path(args.out).stat().st_size
    parts = {"data": len(data_b64), "raw": len(raw_bytes), "js": len(js_text.encode()), "css": len("\n".join(css).encode())}
    print(f"wrote {Path(args.out).name}: {size / 1e6:.2f} MB (data {parts['data'] / 1e6:.2f} MB gzip+base64 of "
          f"{parts['raw'] / 1e6:.2f} MB JSON incl. lab files {lab_bytes / 1e6:.2f} MB; js {parts['js'] / 1e3:.0f} KB, "
          f"css {parts['css'] / 1e3:.0f} KB); {len(modules)} modules, {len(plan)} sessions")
    if lock_stats["files"] and not args.quiet:
        print(f"lock files: {lock_stats['files']} uv.lock ({lock_stats['raw'] / 1e6:.2f} MB) stored as {lock_stats['refs']} "
              f"references to {lock_stats['blocks']} shared [[package]] blocks ({lock_stats['unique'] / 1e6:.2f} MB); "
              "every rebuilt file is byte-identical")
    if size > 8_000_000:
        print("ERROR: file exceeds 8 MB")
        sys.exit(1)
    if size > 3_000_000:
        print("warning: file exceeds the 3 MB target")


if __name__ == "__main__":
    main()
