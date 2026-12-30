#!/usr/bin/env python3
"""Content validator. Fails (exit 1) on any error; prints warnings.

Usage:
  python tools/validate.py                 # everything (course-level counts as warnings)
  python tools/validate.py --module m04    # one module
  python tools/validate.py --strict        # also: outputs recorded, facts resolved, full counts
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from content_lib import (CHANGED_IDS, CHECKPOINT_MODULES, KNOWN_MODEL_KEYS, ROOT, SYLLABUS, TOKEN_KINDS,  # noqa: E402
                         TOKEN_RE, WIDGET_IDS, example_output_path, iter_strings, load_content,
                         matrix_models)

LABELS = {"Core", "High priority", "Good to know"}
QUIZ_TYPES = {"single", "multi", "order", "match", "short"}
QUICK_TYPES = {"single", "multi", "short"}
TRY_TYPES = {"predict", "choose", "fill", "fixbug", "order", "command", "numeric", "selfcheck", "python"}
RUN_KINDS = {"python", "shell", "sql", "java", "none"}
SERVICES = {"ollama", "pg", "qdrant"}
DIAGRAM_TYPES = {"flow", "sequence", "stack", "bars", "grid", "timeline", "svg"}
ICONS = {"doc", "db", "sql", "tool", "guard", "agent", "model", "user", "api", "cache", "queue", "code",
         "chart", "lock", "gpu", "browser", "mail", "check", "none"}
EDGE_STYLES = {"solid", "dashed", "dotted"}
IQ_CATEGORIES = {
    "fundamentals": 24, "apis-prompting": 18, "embeddings": 14, "rag": 28, "agents": 24, "evals": 14,
    "safety": 16, "finetuning": 12, "serving": 14, "observability": 10, "java": 6, "system-design": 10,
    "behavioural": 10,
}
IQ_TYPES = {"concept", "debugging", "design", "coding", "behavioural"}
IQ_FREQ = {"very common", "common", "sometimes", "rare"}

PLACEHOLDER_RE = re.compile(r"\b(TODO|TBD|FIXME|XXX)\b|lorem ipsum|coming soon|\[insert|placeholder text",
                            re.IGNORECASE)
# Shut-down models and retired services (A13). Words are joined by \s+ so a name that wraps onto the next line of a
# YAML block ("GitHub" at the end of one line, "Models" at the start of the next) is still found.
RETIRED_RE = re.compile(
    r"gpt-4o(-mini)?\b|gpt-4\.1\b|\bAssistants\s+API\b|\bGitHub\s+Models\b|\bAgent\s+Builder\b|"
    r"\bOpenAI\s+Evals\b|\bEvals\s+API\b|\bprompt\s+objects\b|self-serve\s+fine-tuning", re.IGNORECASE)
# Strings that look like a concrete model ID. An Ollama tag starts with a letter or digit, so a placeholder such as
# "qwen3.5:..." in an error message is not an ID.
MODEL_ID_RE = re.compile(
    r"\b(gpt-\d[\w.\-]*|o[1-9](?:-mini|-pro)?\b|claude-(?:opus|sonnet|haiku)[\w.\-]*|claude-\d[\w.\-]*|"
    r"gemini-\d[\w.\-]*|gemini-(?:helium|carbon|argon|flash|pro|embedding)[\w.\-]*|text-embedding-[\w.\-]+|"
    r"(?:qwen|gemma|llama|mistral|ministral|granite|phi|deepseek|gpt-oss|smollm|embeddinggemma|"
    r"nomic-embed-text|qwen3-embedding|mxbai-embed-large|all-minilm)[\w.\-]*:\w[\w.\-]*|"
    r"(?:Qwen|google|meta-llama|mistralai|microsoft|BAAI|intfloat|sentence-transformers|cross-encoder|"
    r"HuggingFaceTB|openai|deepseek-ai|ibm-granite|nomic-ai|jinaai|Alibaba-NLP|unsloth|meta|protectai|"
    r"mixedbread-ai|Snowflake|nvidia|ProsusAI|lakera|deepset)/(?!v\d+\b)[\w.\-]+)")
RATE_RE = re.compile(r"\b\d[\d,.]*\s*(RPM|RPD|TPM|requests per (minute|day))\b", re.IGNORECASE)
TOKEN_PRICE_RE = re.compile(r"(USD|\$|US\$)\s?\d[\d.,]*\s*(per|/)\s*(1M|1 ?million|million|1K|thousand)\s+"
                            r"(input |output |cached )?tokens", re.IGNORECASE)
US_SPELLINGS = {
    r"\boptimiz(e|es|ed|ing|ation|ations)\b": "optimis-", r"\bbehavior(s|al)?\b": "behaviour",
    r"\bcolor(s|ed)?\b": "colour", r"\banalyz(e|es|ed|ing)\b": "analys-", r"\bcenter(s|ed)?\b": "centre",
    r"\btokeniz(e|es|ed|er|ers|ing|ation)\b": "tokenis-", r"\bnormaliz(e|es|ed|ing|ation)\b": "normalis-",
    r"\bsummariz(e|es|ed|ing|ation)\b": "summaris-", r"\bprioritiz(e|es|ed|ing)\b": "prioritis-",
    r"\bcategoriz(e|es|ed|ing)\b": "categoris-", r"\bserializ(e|es|ed|ing|ation)\b": "serialis-",
    r"\bquantiz(e|es|ed|ing|ation)\b": "quantis-", r"\bvisualiz(e|es|ed|ing|ation)\b": "visualis-",
    r"\bmodeling\b": "modelling", r"\blabeled\b": "labelled", r"\blabeling\b": "labelling",
    r"\bcanceled\b": "cancelled", r"\bcanceling\b": "cancelling", r"\bfavor(s|ed|ite)?\b": "favour",
    r"\bcatalog\b": "catalogue",
}
PROSE_SKIP_KEYS = {"code", "starter", "solution", "tests", "content", "url", "svg", "accept", "blanks",
                   "file", "files", "lang", "id", "dir", "lab_dir", "params", "model", "services"}


class Report:
    def __init__(self):
        self.errors: list[str] = []
        self.warnings: list[str] = []

    def err(self, where, msg):
        self.errors.append(f"ERROR {where}: {msg}")

    def warn(self, where, msg):
        self.warnings.append(f"warn  {where}: {msg}")


def nonempty(v):
    return isinstance(v, str) and v.strip() != ""


def strip_code(md: str) -> str:
    """Remove fenced code and inline code so prose checks ignore code."""
    md = re.sub(r"```.*?```", " ", md, flags=re.S)
    md = re.sub(r"`[^`\n]*`", " ", md)
    md = TOKEN_RE.sub(" ", md)
    md = re.sub(r"\]\([^)]*\)", "]", md)  # link targets
    return md


def code_parts(md: str) -> list[str]:
    """The fenced blocks and inline code spans of a Markdown field: what strip_code removes."""
    fenced = re.findall(r"```.*?```", md, flags=re.S)
    return fenced + re.findall(r"`[^`\n]*`", re.sub(r"```.*?```", " ", md, flags=re.S))


# Matches of MODEL_ID_RE that are not model IDs: llama.cpp's Prometheus metrics (llamacpp:prompt_tokens_total) and
# file names under a provider folder (fixtures/openai/stream-cut.sse).
NOT_AN_ID_RE = re.compile(r"^llamacpp:|\.(json|jsonl|sse|md|py|txt|ya?ml|toml|csv|npz|log)$", re.IGNORECASE)


def unlisted_model_ids(text: str, models) -> list[str]:
    """Model IDs in code that are not in the dated matrix (tokens are resolved first, so they never count). A match
    followed by "*" is a glob pattern over model IDs (gpt-6*astra*), not an ID."""
    known = {str(m.get("id")) for m in models.values()}
    clean = TOKEN_RE.sub(" ", text)
    out = []
    for m in MODEL_ID_RE.finditer(clean):
        mid = m.group(0).rstrip(".")
        if clean[m.end():m.end() + 1] == "*" or NOT_AN_ID_RE.search(mid):
            continue
        if mid not in known:
            out.append(mid)
    return out


# A13 outside src/content: the files a learner reads or runs in the labs, the widgets' recordings and the recorded
# example outputs the lessons show. Vendored environments, caches, run outputs and recorded model replies (fixtures)
# are not authored text, so they are skipped; a fixture's model is checked where the lab names it.
LAB_SKIP_DIRS = {".venv", ".venvs", "venv", "node_modules", "target", "out", ".cache", "__pycache__", ".pytest_cache",
                 "fixtures", "dist", "build"}
LAB_TEXT_EXT = {".py", ".md", ".yaml", ".yml", ".toml", ".java", ".properties", ".sh", ".ps1", ".ipynb", ".txt",
                ".json", ".st", ".http", ".example"}


def authored_files():
    labs = ROOT / "labs"
    for p in sorted(labs.rglob("*")) if labs.exists() else []:
        rel = p.relative_to(ROOT)
        if p.is_file() and not any(part in LAB_SKIP_DIRS for part in rel.parts) and p.name != "uv.lock" \
                and p.suffix.lower() in LAB_TEXT_EXT:
            yield rel, p
    for sub in ("research/recordings", "research/example-outputs"):
        d = ROOT / sub
        for p in sorted(d.glob("*.json")) if d.exists() else []:
            yield p.relative_to(ROOT), p


def check_outside_content(rep, models):
    """Shut-down models, retired services and model IDs that are not in the matrix, in labs, recordings and outputs."""
    n = 0
    for rel, p in authored_files():
        n += 1
        text = p.read_text(encoding="utf-8", errors="replace")
        for m in RETIRED_RE.finditer(text):
            rep.err(str(rel), f"retired name {' '.join(m.group(0).split())!r} (A13: only \"What changed in 2026\" "
                              f"may name it)")
        for mid in sorted(set(unlisted_model_ids(text, models))):
            rep.err(str(rel), f"model ID {mid!r} is not in the model matrix (add it to src/content/matrix*.yaml or "
                              f"read it from there)")
    return n


def check_fences(rep, where, text):
    if text.count("```") % 2:
        rep.err(where, "unbalanced ``` code fence")


def check_question(rep, where, q, allowed_types, ids):
    if not isinstance(q, dict):
        rep.err(where, "question must be a mapping")
        return
    qid = q.get("id")
    if not nonempty(qid):
        rep.err(where, "question missing id")
    elif qid in ids:
        rep.err(where, f"duplicate id {qid}")
    else:
        ids.add(qid)
    where = f"{where} {qid}"
    t = q.get("type")
    if t not in allowed_types:
        rep.err(where, f"type {t!r} not in {sorted(allowed_types)}")
        return
    if not nonempty(q.get("q")):
        rep.err(where, "missing q")
    if t in ("single", "multi"):
        opts = q.get("options")
        if not isinstance(opts, list) or len(opts) < 3:
            rep.err(where, "needs at least 3 options")
            return
        for i, o in enumerate(opts):
            if not isinstance(o, dict) or not nonempty(o.get("text")) or not nonempty(o.get("why")):
                rep.err(where, f"option {i} needs text and why")
        a = q.get("answer")
        if t == "single":
            if not isinstance(a, int) or not 0 <= a < len(opts):
                rep.err(where, "answer must be a valid option index")
        else:
            if not isinstance(a, list) or len(a) < 2 or any(not isinstance(x, int) or not 0 <= x < len(opts) for x in a):
                rep.err(where, "multi answer must list at least 2 valid indexes")
    elif t == "order":
        items = q.get("items")
        if not isinstance(items, list) or len(items) < 3 or not all(nonempty(str(x)) for x in items):
            rep.err(where, "order needs at least 3 items")
        if not nonempty(q.get("why")):
            rep.err(where, "order needs why")
    elif t == "match":
        pairs = q.get("pairs")
        if not isinstance(pairs, list) or len(pairs) < 3 or any(
                not isinstance(p, dict) or not nonempty(str(p.get("left", ""))) or not nonempty(str(p.get("right", "")))
                for p in pairs):
            rep.err(where, "match needs at least 3 pairs with left/right")
        if not nonempty(q.get("why")):
            rep.err(where, "match needs why")
    elif t == "short":
        acc = q.get("accept")
        if not isinstance(acc, list) or not acc or not all(nonempty(str(x)) for x in acc):
            rep.err(where, "short needs accept list")
        if not nonempty(q.get("why")):
            rep.err(where, "short needs why")


def check_tryit(rep, where, t, ids):
    if not isinstance(t, dict):
        rep.err(where, "try-it item must be a mapping")
        return
    tid = t.get("id")
    if not nonempty(tid):
        rep.err(where, "try-it missing id")
    elif tid in ids:
        rep.err(where, f"duplicate try-it id {tid}")
    else:
        ids.add(tid)
    where = f"{where} {tid}"
    ty = t.get("type")
    if ty not in TRY_TYPES:
        rep.err(where, f"type {ty!r} not in {sorted(TRY_TYPES)}")
        return
    if not nonempty(t.get("prompt")):
        rep.err(where, "missing prompt")
    if ty != "python" and not nonempty(t.get("reveal")):
        rep.err(where, "missing reveal")

    def opts_ok():
        opts = t.get("options")
        if not isinstance(opts, list) or len(opts) < 2:
            rep.err(where, "needs options")
            return False
        for i, o in enumerate(opts):
            if not isinstance(o, dict) or not nonempty(o.get("text")) or not nonempty(o.get("why")):
                rep.err(where, f"option {i} needs text and why")
        a = t.get("answer")
        if not isinstance(a, int) or not 0 <= a < len(opts):
            rep.err(where, "answer must be a valid option index")
        return True

    if ty == "choose":
        opts_ok()
    elif ty in ("predict", "fixbug"):
        if "options" in t:
            opts_ok()
        elif not (isinstance(t.get("accept"), list) and t["accept"]):
            rep.err(where, "needs options+answer or accept")
        if ty == "fixbug" and not nonempty(t.get("code")):
            rep.err(where, "fixbug needs code")
    elif ty == "fill":
        code = t.get("code", "")
        blanks = t.get("blanks")
        n = code.count("____") if isinstance(code, str) else 0
        if n == 0:
            rep.err(where, "fill needs ____ blanks in code")
        if not isinstance(blanks, list) or len(blanks) != n or not all(isinstance(b, list) and b for b in blanks):
            rep.err(where, f"fill needs {n} blanks lists")
    elif ty == "order":
        if not isinstance(t.get("items"), list) or len(t["items"]) < 3:
            rep.err(where, "order needs at least 3 items")
    elif ty == "command":
        if not isinstance(t.get("accept"), list) or not t["accept"]:
            rep.err(where, "command needs accept")
        for a in t.get("accept") or []:
            if isinstance(a, str) and a.startswith("re:"):
                try:
                    re.compile(a[3:])
                except re.error as e:
                    rep.err(where, f"bad regex {a!r}: {e}")
    elif ty == "numeric":
        if not isinstance(t.get("answer"), (int, float)):
            rep.err(where, "numeric needs a number answer")
        if "tolerance" not in t and "abs_tol" not in t:
            rep.err(where, "numeric needs tolerance or abs_tol")
    elif ty == "selfcheck":
        cl = t.get("checklist")
        if not isinstance(cl, list) or not 3 <= len(cl) <= 8:
            rep.err(where, "selfcheck needs 3-8 checklist items")
        if not nonempty(t.get("model_answer")):
            rep.err(where, "selfcheck needs model_answer")
    elif ty == "python":
        for k in ("starter", "tests", "solution"):
            if not nonempty(t.get(k)):
                rep.err(where, f"python task needs {k}")


def check_diagram(rep, where, d):
    if not isinstance(d, dict):
        rep.err(where, "diagram must be a mapping")
        return None
    did = d.get("id")
    where = f"{where} diagram {did}"
    for k in ("id", "title", "alt", "type"):
        if not nonempty(d.get(k)):
            rep.err(where, f"missing {k}")
    t = d.get("type")
    if t not in DIAGRAM_TYPES:
        rep.err(where, f"type {t!r} not in {sorted(DIAGRAM_TYPES)}")
        return did
    if t == "flow":
        nodes = d.get("nodes") or []
        ids = set()
        for n in nodes:
            if not isinstance(n, dict) or not nonempty(n.get("id")) or not nonempty(str(n.get("label", ""))):
                rep.err(where, f"bad node {n!r}")
                continue
            ids.add(n["id"])
            if n.get("icon", "none") not in ICONS:
                rep.err(where, f"unknown icon {n.get('icon')!r}")
        if len(nodes) < 2:
            rep.err(where, "flow needs at least 2 nodes")
        for e in d.get("edges") or []:
            if not isinstance(e, dict) or e.get("from") not in ids or e.get("to") not in ids:
                rep.err(where, f"edge refers to unknown node: {e!r}")
            elif e.get("style", "solid") not in EDGE_STYLES:
                rep.err(where, f"bad edge style {e.get('style')!r}")
        for g in d.get("groups") or []:
            if not isinstance(g, dict) or any(x not in ids for x in g.get("nodes", [])):
                rep.err(where, f"group refers to unknown node: {g!r}")
    elif t == "sequence":
        actors = {a.get("id") for a in d.get("actors") or [] if isinstance(a, dict)}
        if len(actors) < 2:
            rep.err(where, "sequence needs at least 2 actors")
        for s in d.get("steps") or []:
            if not isinstance(s, dict) or s.get("from") not in actors or s.get("to") not in actors:
                rep.err(where, f"step refers to unknown actor: {s!r}")
        if not d.get("steps"):
            rep.err(where, "sequence needs steps")
    elif t == "stack":
        if not d.get("layers"):
            rep.err(where, "stack needs layers")
    elif t == "bars":
        bars = d.get("bars") or []
        if len(bars) < 2 or any(not isinstance(b, dict) or not isinstance(b.get("value"), (int, float)) for b in bars):
            rep.err(where, "bars need at least 2 bars with numeric value")
    elif t == "grid":
        rows, cols, vals = d.get("rows") or [], d.get("cols") or [], d.get("values") or []
        if len(vals) != len(rows) or any(len(r) != len(cols) for r in vals):
            rep.err(where, "grid values must be rows x cols")
    elif t == "timeline":
        if not d.get("lanes"):
            rep.err(where, "timeline needs lanes")
    elif t == "svg":
        s = d.get("svg", "")
        if "<svg" not in s or "<title" not in s:
            rep.err(where, "svg needs <svg> and <title>")
        if re.search(r"(fill|stroke)=\"#(?!fff\b|000\b)[0-9a-fA-F]{3,6}\"", s):
            rep.warn(where, "svg uses hard-coded colours; use CSS variables")
    return did


def check_tokens(rep, where, text, data, models, allow_retired=False):
    for m in TOKEN_RE.finditer(text):
        kind, arg = m.group(1), m.group(2).strip()
        if kind not in TOKEN_KINDS:
            rep.err(where, f"unknown token kind {kind!r}")
            continue
        if kind in ("model", "modelname", "ctx"):
            if arg not in KNOWN_MODEL_KEYS and arg not in models:
                rep.err(where, f"unknown model key {arg!r}")
        elif kind == "price":
            parts = arg.split(":")
            if len(parts) != 2 or parts[1] not in ("input", "cached_input", "output"):
                rep.err(where, f"price token must be key:input|cached_input|output, got {arg!r}")
            elif parts[0] not in KNOWN_MODEL_KEYS and parts[0] not in models:
                rep.err(where, f"unknown model key in price {parts[0]!r}")
        elif kind == "fact":
            if data["facts"] and arg not in data["facts"]:
                rep.warn(where, f"fact {arg!r} not defined (yet)")
        elif kind == "changed":
            ids = {c.get("id") for c in (data["changed"] or {}).get("entries", [])} if data["changed"] else CHANGED_IDS
            if arg not in ids and arg not in CHANGED_IDS:
                rep.err(where, f"unknown changed id {arg!r}")
        elif kind == "widget":
            if arg not in WIDGET_IDS:
                rep.err(where, f"unknown widget {arg!r}")
        elif kind == "usd":
            try:
                float(arg)
            except ValueError:
                rep.err(where, f"usd token needs a number, got {arg!r}")
    if not allow_retired:
        clean = TOKEN_RE.sub(" ", text)
        for m in RETIRED_RE.finditer(clean):
            name = " ".join(m.group(0).split())
            rep.err(where, f"retired name {name!r} outside changed.yaml (use {{{{changed:<id>}}}})")


def check_prose(rep, where, text, models, is_code=False, spelling=True, allow_retired=False):
    """Model IDs, rate limits, token prices and US spellings in prose.

    Code fields, and the code spans and fenced blocks inside prose, may name only model IDs that are in the matrix;
    prose outside code must use tokens. With allow_retired (changed.yaml, "What changed in 2026"), prose may name the
    shut-down models themselves (gpt-4o) and code spans may name any past model ID."""
    if is_code:
        for mid in unlisted_model_ids(text, models):
            rep.err(where, f"model ID {mid!r} in code is not in the model matrix (use {{{{model:<key>}}}})")
        return
    if not allow_retired:
        for part in code_parts(text):
            for mid in unlisted_model_ids(part, models):
                rep.err(where, f"model ID {mid!r} in a code span or block is not in the model matrix "
                               f"(use {{{{model:<key>}}}})")
    prose = strip_code(text)
    for m in MODEL_ID_RE.finditer(prose):
        mid = m.group(0).rstrip(".")                    # a full stop after the ID ends the sentence
        if allow_retired and RETIRED_RE.match(mid):
            continue
        rep.err(where, f"hard-coded model ID {mid!r} in prose (use {{{{model:<key>}}}})")
    for m in RATE_RE.finditer(prose):
        rep.err(where, f"hard-coded rate limit {m.group(0)!r} (use a {{{{fact:...}}}} token)")
    for m in TOKEN_PRICE_RE.finditer(prose):
        rep.err(where, f"hard-coded token price {m.group(0)!r} (use {{{{price:...}}}})")
    if PLACEHOLDER_RE.search(text):
        rep.err(where, f"placeholder text: {PLACEHOLDER_RE.search(text).group(0)!r}")
    for rx, uk in (US_SPELLINGS.items() if spelling else ()):
        m = re.search(rx, prose, flags=re.IGNORECASE)
        if m:
            rep.warn(where, f"US spelling {m.group(0)!r} (use {uk})")


def walk_text(rep, where, obj, data, models, allow_retired=False):
    """Run token/prose checks on every string, separating code fields from prose."""
    for path, s in iter_strings(obj):
        last = re.sub(r"\[\d+\]", "", path.split(".")[-1]) if path else ""
        parts = {re.sub(r"\[\d+\]", "", p) for p in path.split(".")}
        is_code = last in ("code", "starter", "solution", "tests", "content", "svg", "cmd") or "files" in parts
        if last in ("url", "id", "lang", "dir", "lab_dir", "file", "name", "icon", "style", "tone", "type",
                    "run") or "accept" in parts or "blanks" in parts or "params" in parts:
            continue
        loc = f"{where}:{path}"
        check_tokens(rep, loc, s, data, models, allow_retired=allow_retired)
        if PLACEHOLDER_RE.search(s) and not is_code:
            pass  # reported by check_prose
        if not is_code:
            check_fences(rep, loc, s)
        # Titles of external references are proper names (e.g. "Direct Preference Optimization"):
        # keep the model-ID/price/placeholder checks but skip the British-spelling advice.
        is_ref_title = last == "title" and ("refs" in parts or "references" in parts)
        # Glossary aliases carry US spellings on purpose (they make search find "tokenizer").
        check_prose(rep, loc, s, models, is_code=is_code, spelling=not is_ref_title and last != "aliases",
                    allow_retired=allow_retired)


def check_lesson(rep, path, L, mid, all_lessons, data, models, strict, qids):
    where = str(path.relative_to(ROOT))
    if not isinstance(L, dict):
        rep.err(where, "lesson must be a mapping")
        return 0
    exp_id = f"{mid}-{path.stem}"
    if L.get("id") != exp_id:
        rep.err(where, f"id must be {exp_id!r}")
    if not re.fullmatch(r"\d{1,2}\.\d{1,2}", str(L.get("num", ""))):
        rep.err(where, "num must look like '4.3'")
    for k in ("title", "summary", "simple", "how", "production", "deeper"):
        if not nonempty(L.get(k)):
            rep.err(where, f"missing part {k}")
    mins = L.get("minutes")
    if not isinstance(mins, int) or not 45 <= mins <= 60:
        rep.err(where, "minutes must be 45-60")
    if L.get("label") not in LABELS:
        rep.err(where, f"label must be one of {sorted(LABELS)}")
    for p in L.get("prereqs") or []:
        if p not in all_lessons:
            rep.err(where, f"prereq {p!r} does not exist")
    an = L.get("analogy") or {}
    if not nonempty(an.get("text")) or not nonempty(an.get("limit")):
        rep.err(where, "analogy needs text and limit")
    simple = L.get("simple") or ""
    n_sent = len(re.findall(r"[.!?](\s|$)", simple.strip()))
    if simple and not 2 <= n_sent <= 5:
        rep.warn(where, f"'In simple words' should be 2-4 sentences (found about {n_sent})")
    how_words = len(strip_code(L.get("how") or "").split())
    if how_words < 500:
        rep.warn(where, f"'How it works' is short ({how_words} words; aim for 700-1,500)")
    # diagrams
    defined = set()
    for d in L.get("diagrams") or []:
        did = check_diagram(rep, where, d)
        if did:
            if did in defined:
                rep.err(where, f"duplicate diagram id {did}")
            defined.add(did)
    used = set(re.findall(r"\{\{\s*diagram\s*:\s*([\w\-]+)\s*\}\}", L.get("how") or ""))
    for d in used - defined:
        rep.err(where, f"{{{{diagram:{d}}}}} used but not defined")
    for d in defined - used:
        rep.err(where, f"diagram {d} defined but not embedded in how")
    # example
    ex = L.get("example") or {}
    if not nonempty(ex.get("intro")) or not nonempty(ex.get("after")):
        rep.err(where, "example needs intro and after")
    tabs = ex.get("tabs") or []
    if not tabs:
        rep.err(where, "example needs at least one tab")
    tab_ids = set()
    for t in tabs:
        tw = f"{where} example tab {t.get('id') if isinstance(t, dict) else t}"
        if not isinstance(t, dict):
            rep.err(tw, "tab must be a mapping")
            continue
        for k in ("id", "label", "lang", "code"):
            if not nonempty(t.get(k)):
                rep.err(tw, f"missing {k}")
        if t.get("id") in tab_ids:
            rep.err(tw, "duplicate tab id")
        tab_ids.add(t.get("id"))
        run = t.get("run")
        if run not in RUN_KINDS:
            rep.err(tw, f"run must be one of {sorted(RUN_KINDS)}")
        if run == "none" and not nonempty(t.get("reason")):
            rep.err(tw, "run: none needs a reason")
        for s in t.get("services") or []:
            if s not in SERVICES:
                rep.err(tw, f"unknown service {s!r}")
        if "ollama" in (t.get("services") or []):
            if t.get("deterministic") is not False:
                rep.err(tw, "model-calling examples must set deterministic: false")
            if t.get("model") not in KNOWN_MODEL_KEYS and t.get("model") not in models:
                rep.err(tw, "model-calling examples must set model: <matrix key>")
        if strict and run in ("python", "shell", "sql", "java"):
            if not example_output_path(L.get("id", ""), t.get("id", "")).exists():
                rep.err(tw, "no recorded output (run tools/run_examples.py --update)")
    # try it
    tids = set()
    tryit = L.get("tryit") or []
    if not 1 <= len(tryit) <= 4:
        rep.err(where, "tryit needs 1-4 tasks")
    for t in tryit:
        check_tryit(rep, where, t, tids)
    # mistakes
    ms = L.get("mistakes") or []
    if not 3 <= len(ms) <= 7:
        rep.err(where, "mistakes needs 3-7 items")
    for m in ms:
        if not isinstance(m, dict) or not nonempty(m.get("mistake")) or not nonempty(m.get("fix")):
            rep.err(where, f"mistake needs mistake and fix: {m!r}")
    # interview
    iv = L.get("interview") or {}
    if not nonempty(iv.get("answer")):
        rep.err(where, "interview.answer missing")
    else:
        w = len(iv["answer"].split())
        if not 70 <= w <= 160:
            rep.warn(where, f"interview answer is {w} words (aim for 80-130, 30-45 s spoken)")
    fu = iv.get("followups") or []
    if len(fu) != 2 or any(not isinstance(f, dict) or not nonempty(f.get("q")) or not nonempty(f.get("a")) for f in fu):
        rep.err(where, "interview.followups needs exactly 2 {q, a}")
    # recall
    rc = L.get("recall") or {}
    if not nonempty(rc.get("line")):
        rep.err(where, "recall.line missing")
    cards = rc.get("cards") or []
    if not 2 <= len(cards) <= 4:
        rep.err(where, "recall.cards needs 2-4 cards")
    for c in cards:
        if not isinstance(c, dict) or not nonempty(c.get("front")) or not nonempty(c.get("back")):
            rep.err(where, f"flashcard needs front and back: {c!r}")
    # quick questions
    qk = L.get("quick") or []
    if len(qk) != 3:
        rep.err(where, "quick needs exactly 3 questions")
    for i, q in enumerate(qk):
        check_question(rep, f"{where} quick[{i}]", q, QUICK_TYPES, qids)
        if isinstance(q, dict) and q.get("id") and not str(q["id"]).startswith(f"{L.get('id')}-k"):
            rep.err(where, f"quick id {q.get('id')} must start with {L.get('id')}-k")
    # refs
    refs = L.get("refs") or []
    if not 1 <= len(refs) <= 3:
        rep.err(where, "refs needs 1-3 references")
    for r in refs:
        if not isinstance(r, dict) or not nonempty(r.get("title")) or not str(r.get("url", "")).startswith("https://"):
            rep.err(where, f"ref needs title and https url: {r!r}")
    walk_text(rep, where, L, data, models)
    return mins if isinstance(mins, int) else 0


def check_module(rep, mid, mod, data, models, strict, qids, all_lessons):
    M = mod["module"]
    mdir = f"src/content/{mid}"
    minutes = 0
    sessions = 0
    if M is None:
        rep.err(mdir, "module.yaml missing")
        return 0, 0
    if M.get("id") != mid:
        rep.err(mdir, f"module id must be {mid}")
    for k in ("title", "tagline", "intro", "summary", "story"):
        if not nonempty(M.get(k)):
            rep.err(mdir, f"module.{k} missing")
    if not isinstance(M.get("num"), int) or not isinstance(M.get("phase"), int):
        rep.err(mdir, "module num and phase must be integers")
    obj = M.get("objectives") or []
    if not 4 <= len(obj) <= 8:
        rep.err(mdir, "objectives needs 4-8 items")
    cs = M.get("cheatsheets") or []
    if not cs:
        rep.err(mdir, "needs at least one cheat sheet")
    for c in cs:
        if not isinstance(c, dict) or not nonempty(c.get("id")) or not nonempty(c.get("title")) or not nonempty(c.get("body")):
            rep.err(mdir, f"cheat sheet needs id, title, body: {str(c)[:60]}")
    refs = M.get("refs") or []
    if not 2 <= len(refs) <= 5:
        rep.err(mdir, "module refs needs 2-5 references")
    quiz = M.get("quiz") or []
    if not 10 <= len(quiz) <= 15:
        rep.err(mdir, f"module quiz needs 10-15 questions (has {len(quiz)})")
    types = [q.get("type") for q in quiz if isinstance(q, dict)]
    for t, n in (("multi", 2), ("order", 1), ("match", 1), ("short", 2)):
        if types.count(t) < n:
            rep.err(mdir, f"module quiz needs at least {n} {t} question(s)")
    for i, q in enumerate(quiz):
        check_question(rep, f"{mdir} quiz[{i}]", q, QUIZ_TYPES, qids)
    if mid in CHECKPOINT_MODULES:
        cp = M.get("checkpoint")
        if not isinstance(cp, dict):
            rep.err(mdir, "this module closes with a checkpoint (module.checkpoint)")
        else:
            for k in ("id", "title"):
                if not nonempty(cp.get(k)):
                    rep.err(mdir, f"checkpoint.{k} missing")
            pr = cp.get("practical") or {}
            for k in ("title", "brief", "model_answer"):
                if not nonempty(pr.get(k)):
                    rep.err(mdir, f"checkpoint.practical.{k} missing")
            if not pr.get("tasks") or not pr.get("success"):
                rep.err(mdir, "checkpoint.practical needs tasks and success")
            minutes += int(cp.get("minutes", 60))
            sessions += 1
        if "review" in M:
            rep.err(mdir, "checkpoint modules must not also have a review")
    else:
        rv = M.get("review")
        if not isinstance(rv, dict):
            rep.err(mdir, "this module closes with a review (module.review)")
        else:
            sp = rv.get("spoken") or {}
            if not nonempty(sp.get("prompt")) or not nonempty(sp.get("model_answer")) or not sp.get("points"):
                rep.err(mdir, "review.spoken needs prompt, points, model_answer")
            if not nonempty(rv.get("focus")):
                rep.err(mdir, "review.focus missing")
            minutes += int(rv.get("minutes", 60))
            sessions += 1
    walk_text(rep, mdir + "/module.yaml", M, data, models)
    n_less, n_labs = SYLLABUS.get(mid, (0, 0))
    if len(mod["lessons"]) != n_less:
        rep.err(mdir, f"expected {n_less} lessons, found {len(mod['lessons'])}")
    for p, L in mod["lessons"]:
        minutes += check_lesson(rep, p, L, mid, all_lessons, data, models, strict, qids)
        sessions += 1
    if len(mod["labs"]) != n_labs:
        (rep.err if strict else rep.warn)(mdir, f"expected {n_labs} lab page(s), found {len(mod['labs'])}")
    for p, lab in mod["labs"]:
        minutes += check_lab(rep, p, lab, mid, data, models, strict)
        sessions += 1
    for f in mod["facts"] or []:
        if not isinstance(f, dict) or not str(f.get("key", "")).startswith(mid + "."):
            rep.err(mdir + "/facts.yaml", f"fact key must start with {mid}.: {f!r}")
        else:
            check_fact(rep, mdir + "/facts.yaml", f)
    return minutes, sessions


def check_fact(rep, where, f):
    for k in ("key", "source", "checked", "status"):
        if not nonempty(str(f.get(k, ""))):
            rep.err(where, f"fact {f.get('key')} missing {k}")
    if "value" not in f:
        rep.err(where, f"fact {f.get('key')} missing value")
    if f.get("status") not in ("verified", "secondary", "sandbox", "unverified", "changed"):
        rep.err(where, f"fact {f.get('key')} has bad status {f.get('status')!r}")
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(f.get("checked", ""))):
        rep.err(where, f"fact {f.get('key')} checked must be YYYY-MM-DD")


def check_lab(rep, path, lab, mid, data, models, strict):
    where = str(path.relative_to(ROOT))
    if not isinstance(lab, dict):
        rep.err(where, "lab must be a mapping")
        return 0
    if lab.get("id") != f"{mid}-{path.stem}":
        rep.err(where, f"id must be {mid}-{path.stem}")
    for k in ("num", "title", "goal", "done_when", "cost", "setup", "expected_output", "verify", "cleanup",
              "reflection", "dir"):
        if not nonempty(str(lab.get(k, ""))):
            rep.err(where, f"lab.{k} missing")
    steps = lab.get("steps") or []
    if len(steps) < 3:
        rep.err(where, "lab needs at least 3 steps")
    for s in steps:
        if not isinstance(s, dict) or not nonempty(s.get("title")) or not nonempty(s.get("body")):
            rep.err(where, f"step needs title and body: {str(s)[:60]}")
    tr = lab.get("troubleshooting") or []
    if len(tr) < 3:
        rep.err(where, "lab needs the three most likely failures")
    if not lab.get("checklist"):
        rep.err(where, "lab needs a checklist")
    d = ROOT / str(lab.get("dir", "-"))
    if not d.is_dir():
        (rep.err if strict else rep.warn)(where, f"lab dir {lab.get('dir')} does not exist")
    else:
        for f in ("README.md", "verify.sh", "verify.ps1", "expected-output.txt"):
            if not (d / f).exists():
                (rep.err if strict else rep.warn)(where, f"{lab.get('dir')}/{f} missing")
    mins = lab.get("minutes", 60)
    if not isinstance(mins, int) or not 45 <= mins <= 60:
        rep.err(where, "lab minutes must be 45-60")
    walk_text(rep, where, lab, data, models)
    return mins if isinstance(mins, int) else 0


def check_interview(rep, data, models, strict, qids):
    iv = data["interview"]
    qs = []
    for name, doc in iv.items():
        if isinstance(doc, dict) and isinstance(doc.get("questions"), list):
            for q in doc["questions"]:
                qs.append((name, q))
    if not qs:
        (rep.err if strict else rep.warn)("interview", "no question bank yet")
        return
    counts = {c: 0 for c in IQ_CATEGORIES}
    musts = set()
    seen = set()
    for name, q in qs:
        where = f"interview/{name}.yaml {q.get('id') if isinstance(q, dict) else q}"
        if not isinstance(q, dict):
            rep.err(where, "question must be a mapping")
            continue
        if q.get("id") in seen:
            rep.err(where, "duplicate id")
        seen.add(q.get("id"))
        if q.get("category") not in IQ_CATEGORIES:
            rep.err(where, f"bad category {q.get('category')!r}")
        else:
            counts[q["category"]] += 1
        if q.get("type") not in IQ_TYPES:
            rep.err(where, f"bad type {q.get('type')!r}")
        if q.get("difficulty") not in (1, 2, 3):
            rep.err(where, "difficulty must be 1, 2 or 3")
        if q.get("frequency") not in IQ_FREQ:
            rep.err(where, f"frequency must be one of {sorted(IQ_FREQ)}")
        for k in ("q", "answer", "why"):
            if not nonempty(q.get(k)):
                rep.err(where, f"missing {k}")
        fu = q.get("followups") or []
        if len(fu) != 2 or any(not isinstance(f, dict) or not nonempty(f.get("q")) or not nonempty(f.get("a")) for f in fu):
            rep.err(where, "needs exactly 2 followups {q, a}")
        if q.get("must") is not None:
            if not isinstance(q["must"], int) or not 1 <= q["must"] <= 36 or q["must"] in musts:
                rep.err(where, f"bad or duplicate must number {q.get('must')!r}")
            musts.add(q.get("must"))
        walk_text(rep, where, q, data, models)
    total = sum(counts.values())
    lvl = rep.err if strict else rep.warn
    if total < 200:
        lvl("interview", f"bank has {total} questions; needs at least 200")
    for c, n in IQ_CATEGORIES.items():
        if counts[c] < n:
            lvl("interview", f"category {c} has {counts[c]}; needs {n}")
    missing = set(range(1, 37)) - musts
    if missing:
        lvl("interview", f"must-include questions missing: {sorted(missing)}")
    # mock-interview pools draw from the bank, the design exercises and the coding tasks (36-interview.js poolItem)
    tasks = {x.get("id") for doc in iv.values() if isinstance(doc, dict)
             for x in (doc.get("designs") or []) + (doc.get("coding") or []) if isinstance(x, dict)}
    for name, doc in iv.items():
        for f in (doc.get("formats") or []) if isinstance(doc, dict) else []:
            for pid in (f.get("pool") or []) if isinstance(f, dict) else []:
                if pid not in seen and pid not in tasks:
                    rep.err(f"interview/{name}.yaml {f.get('id')}", f"pool id {pid!r} is not a question, design or coding task")


def run(modules=None, strict=False, data=None):
    """Validate content; returns (Report, total_sessions, total_minutes). Used by build.py too."""
    rep = Report()
    errs: list[str] = []
    if data is None:
        data = load_content(errors=errs)
    for e in errs:
        rep.errors.append("ERROR " + e)
    models = matrix_models(data["matrix"])
    all_lessons = {L.get("id") for m in data["modules"].values() for _, L in m["lessons"] if isinstance(L, dict)}
    qids: set = set()
    total_min = 0
    total_sessions = 0
    mods = modules or sorted(SYLLABUS)
    for mid in mods:
        mod = data["modules"].get(mid)
        if not mod:
            (rep.err if (strict or modules) else rep.warn)(f"src/content/{mid}", "module not written yet")
            continue
        mins, ses = check_module(rep, mid, mod, data, models, strict, qids, all_lessons)
        total_min += mins
        total_sessions += ses
    if not modules:
        _course_checks(rep, data, models, strict, qids, total_sessions, total_min)
    return rep, total_sessions, total_min


def _course_checks(rep, data, models, strict, qids, total_sessions, total_min):
    if True:
        # allowed: retired names inside changed.yaml only
        if data["changed"]:
            walk_text(rep, "src/content/changed.yaml", data["changed"], data, models, allow_retired=True)
        for f, doc in data["fact_files"].items():
            for fct in doc or []:
                if isinstance(fct, dict):
                    check_fact(rep, f"src/content/facts/{f}", fct)
        for group in ("reference", "projects", "prompts"):
            for name, doc in data[group].items():
                walk_text(rep, f"src/content/{group}/{name}.yaml", doc, data, models)
        for name, doc in data["interview"].items():
            if not (isinstance(doc, dict) and "questions" in doc):
                walk_text(rep, f"src/content/interview/{name}.yaml", doc, data, models)
        check_interview(rep, data, models, strict, qids)
        lvl = rep.err if strict else rep.warn
        if total_sessions != 110:
            lvl("course", f"{total_sessions} sessions; the course needs 110")
        if not 0.9 * 6600 <= total_min <= 1.1 * 6600:
            lvl("course", f"total {total_min} minutes; expected about 6,600 (110 hours) within 10%")
        gl = data["reference"].get("glossary")
        n_terms = len(gl.get("terms", [])) if isinstance(gl, dict) else 0
        if n_terms < 120:
            lvl("reference/glossary", f"{n_terms} terms; needs at least 120")
        # every embedded widget must have an implementation
        used = set()
        for _, s in iter_strings({k: v for k, v in data["files"].items()}):
            used.update(re.findall(r"\{\{\s*widget\s*:\s*([\w\-]+)\s*\}\}", s))
        for w in sorted(used):
            if not (ROOT / "src" / "widgets" / f"{w}.js").exists():
                lvl("widgets", f"widget {w!r} is embedded but src/widgets/{w}.js does not exist")
        # A13 outside src/content: labs, widget recordings and recorded example outputs
        check_outside_content(rep, models)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--module", action="append", help="validate only these module ids (repeatable)")
    ap.add_argument("--strict", action="store_true")
    ap.add_argument("--quiet", action="store_true", help="hide warnings")
    args = ap.parse_args()
    rep, total_sessions, total_min = run(args.module, args.strict)
    if not args.quiet:
        for w in rep.warnings:
            print(w)
    for e in rep.errors:
        print(e)
    print(f"\n{len(rep.errors)} error(s), {len(rep.warnings)} warning(s); "
          f"{total_sessions} session(s), {total_min} minute(s) checked")
    sys.exit(1 if rep.errors else 0)


if __name__ == "__main__":
    main()
