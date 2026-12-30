"""QA part 2: check the PDFs that print.mjs saved (text extraction with PyMuPDF), and render page previews.

    /root/.cache/venvs/course/bin/python research/qa/print_check.py /root/.cache/qa2/print [--theme light]

For each PDF: pages; navigation text that must not print; for the lesson, collapsed parts that must print (Go deeper,
interview follow-ups) and whether code lines run past the right margin; for the cheat sheets and the plan, which
headings start a new page. Writes check-<theme>.json and PNG previews (60 dpi) next to the PDFs.
"""
from __future__ import annotations

import json
import re
import sys
import zlib
import base64
from html import unescape
from pathlib import Path

import pymupdf

out = Path(sys.argv[1] if len(sys.argv) > 1 else "/root/.cache/qa2/print")
theme = sys.argv[sys.argv.index("--theme") + 1] if "--theme" in sys.argv else "light"
summary = json.loads((out / f"summary-{theme}.json").read_text())


def app_data(path: Path) -> dict:
    html = path.read_text(encoding="utf-8")
    m = re.search(r'id="ga-data" data-enc="([^"]*)">([\s\S]*?)</script>', html)
    raw = m.group(2).strip()
    return json.loads(zlib.decompress(base64.b64decode(raw), 16 + zlib.MAX_WBITS)) if m.group(1) == "gzip+base64" else json.loads(raw)


def plain(html: str) -> str:
    return re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", " ", html or ""))).strip()


def norm(s: str) -> str:
    return re.sub(r"\s+", " ", s.replace("\u00ad", "")).strip().lower()


app = Path(sys.argv[sys.argv.index("--app") + 1]) if "--app" in sys.argv else Path("/root/.cache/preview/qa2.html")
D = app_data(app)
lesson = next(L for m in D["modules"] for L in m["lessons"] if L["id"] == summary["lesson"])
NAV = ["Skip to content", "Open the course menu", "Java integration: Spring AI and LangChain4j", "Capstone and interview readiness",
       "Course navigation", "Retry wrong answers"]
report = {"theme": theme, "files": {}}
for job in summary["jobs"]:
    pdf = pymupdf.open(job["file"])
    pages = [p.get_text() for p in pdf]
    text = norm(" ".join(pages))
    r = {"pages": len(pages), "nav_printed": [s for s in NAV if norm(s) in text]}
    # page width in points and the right edge of the text on each page: anything past the right margin is clipped
    widest = 0.0
    for p in pdf:
        for b in p.get_text("dict")["blocks"]:
            for line in b.get("lines", []):
                for span in line["spans"]:
                    if span["text"].strip():
                        widest = max(widest, span["bbox"][2])
    r["page_width_pt"] = round(pdf[0].rect.width, 1)
    r["rightmost_text_pt"] = round(widest, 1)
    r["text_past_right_margin"] = widest > pdf[0].rect.width - 12 * 72 / 25.4 + 1
    tops = []
    for i, p in enumerate(pdf):
        first = next((ln.strip() for ln in p.get_text().splitlines() if ln.strip()), "")
        tops.append(first[:70])
    r["first_line_of_each_page"] = tops
    if job["name"] == "lesson":
        deeper = plain(lesson.get("deeper_html", ""))[:80]
        follow = [plain(f.get("a_html", ""))[:60] for f in (lesson.get("interview") or {}).get("followups", [])]
        r["go_deeper_printed"] = bool(deeper) and norm(deeper[:60]) in text
        r["followups_printed"] = [norm(f[:40]) in text for f in follow]
        refs = [ref.get("url") for ref in lesson.get("references", []) if ref.get("url")]
        r["reference_urls_printed"] = [u for u in refs if norm(u)[:40] in text.replace(" ", "")] if refs else []
        # the longest code line of the worked example: does its end reach the PDF?
        code_lines = []
        for tab in (lesson.get("example") or {}).get("tabs", []) if isinstance(lesson.get("example"), dict) else []:
            code_lines += (tab.get("code") or "").splitlines()
        if not code_lines:
            code_lines = re.findall(r"<pre><code[^>]*>([\s\S]*?)</code></pre>", lesson.get("how_html", ""))
            code_lines = [ln for blk in code_lines for ln in unescape(blk).splitlines()]
        longest = max(code_lines, key=len) if code_lines else ""
        r["longest_code_line"] = {"chars": len(longest), "end_printed": bool(longest) and norm(longest[-25:]) in text}
    if job["name"] in ("cheatsheets-all",):
        sheets = [c["title"] for m in D["modules"] for c in m.get("cheatsheets", [])]
        r["sheets"] = len(sheets)
        r["sheets_starting_a_page"] = sum(1 for t in sheets if any(norm(t)[:30] in norm(" ".join(p.get_text().splitlines()[:4])) for p in pdf))
    if job["name"].startswith("plan"):
        mods = [f"M{m['num']} · {m['title']}" for m in D["modules"]]
        r["modules_named"] = sum(1 for t in mods if norm(t) in text)
        r["modules_starting_a_page"] = sum(1 for t in mods if any(norm(t) in norm(" ".join(p.get_text().splitlines()[:6])) for p in pdf))
        r["sessions_listed"] = len(re.findall(r"\b\d{1,3}\. ", " ".join(pages)))
    if job["name"] == "sources":
        r["rows_expected"] = len(D.get("sources", []))
        r["dates_printed"] = len(re.findall(r"\b2026-\d\d-\d\d\b", " ".join(pages)))
    for i in range(min(len(pdf), 3 if job["name"] != "plan-modules" else 4)):
        pdf[i].get_pixmap(dpi=60).save(out / f"{job['name']}-{theme}-p{i + 1}.png")
    report["files"][job["name"]] = r
    print(f"{job['name']}: {json.dumps(r, ensure_ascii=False)[:900]}")
(out / f"check-{theme}.json").write_text(json.dumps(report, indent=1, ensure_ascii=False))
