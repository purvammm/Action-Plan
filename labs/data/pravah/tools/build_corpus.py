#!/usr/bin/env python3
"""Build the generated parts of the Pravah corpus, then check all the data.

Steps:
  1. docs/error-code-reference.md   generated from error-codes.jsonl
  2. docs/pdf/<doc_id>.pdf          PDFs of the owner's manuals, warranty documents,
                                    price list and service bulletins (English and Hindi)
  3. docs/pdf/manifest.json         pages, section start pages and SHA-256 hashes
  4. every check in tools/check_data.py (counts, ids, schemas, relevant sections)

The build is deterministic: the same sources, fonts and library versions
(fpdf2 2.9.0, uharfbuzz 0.57.0) give byte-identical files.

Usage:
    python tools/build_corpus.py            # regenerate and check
    python tools/build_corpus.py --check    # verify generated files are current; write nothing
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_data as cd  # noqa: E402

ROOT = cd.ROOT
DOCS = cd.DOCS
PDF_DIR = cd.PDF_DIR
FONTS = Path(__file__).resolve().parent / "fonts"
REFERENCE = DOCS / "error-code-reference.md"
PINNED_FPDF = "2.9.0"

MODEL_NAMES = {("swift", "swift-pro"): "Swift and Swift Pro", ("swift-pro",): "Swift Pro only",
               ("swift",): "Swift only"}
SEVERITY = {"critical": "Critical (red)", "warning": "Warning (amber)", "info": "Information"}
SAFE = {"yes": "Yes", "limited": "With care, as described below", "no": "No"}
SERVICE = {"no": "No", "if-persists": "If the code persists", "yes": "Yes, book a service",
           "urgent": "Urgent: call Pravah Assist"}
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September",
          "October", "November", "December"]


# ----------------------------------------------------------------------------- error code reference

def error_code_reference() -> str:
    rows = [json.loads(line) for line in (ROOT / "error-codes.jsonl").read_text(encoding="utf-8").splitlines()]
    out = [
        "---",
        "doc_id: error-code-reference",
        'title: "Dashboard error code reference, E-01 to E-40"',
        'version: "2026.1"',
        "effective_date: 2026-04-01",
        "supersedes: null",
        "superseded_by: null",
        "language: en",
        "models: [swift, swift-pro]",
        "access: public",
        "source_type: reference",
        "generated_from: error-codes.jsonl",
        "---",
        "",
        "# Dashboard error code reference, E-01 to E-40",
        "",
        "> Illustrative course document. Pravah Electric, its scooters, prices and policies are fictional.",
        "",
        "The Swift and the Swift Pro show dashboard error codes from E-01 to E-40. For each code, this "
        "reference lists the models it applies to, how urgent it is, whether you can keep riding, whether "
        "the scooter needs a service, what the code means and what to do.",
        "",
        "## How to read this reference {#how-to-read}",
        "",
        "- **Severity:** Critical codes show in red on the Swift Pro display and light the red warning lamp "
        "on the Swift: stop safely as soon as you can. Warning codes show in amber: continue with care and "
        "follow the advice. Information codes need no action beyond the advice given.",
        "- **Safe to ride:** Yes, With care (follow the limits described for that code) or No.",
        "- **Service needed:** No, If the code persists, Yes (book a service) or Urgent (call Pravah Assist).",
        "- **Pravah Assist** (breakdowns and roadside help, 24×7): 1800 000 7728, or **Help > Roadside** in "
        "the Pravah app.",
        "",
    ]
    for r in rows:
        out += [
            f"## {r['code']} {r['title']} {{#{r['code'].lower()}}}",
            "",
            f"- **Models:** {MODEL_NAMES[tuple(r['models'])]}",
            f"- **Severity:** {SEVERITY[r['severity']]}",
            f"- **Safe to ride:** {SAFE[r['safe_to_ride']]}",
            f"- **Service needed:** {SERVICE[r['service_needed']]}",
            "",
            f"**What it means:** {r['meaning']}",
            "",
            f"**What to do:** {r['rider_action']}",
            "",
        ]
    return "\n".join(out)


# ----------------------------------------------------------------------------- Markdown blocks

def parse_blocks(body: str) -> list[tuple]:
    """Parse the small Markdown subset used in docs/ into blocks."""
    blocks: list[tuple] = []
    lines = body.splitlines()
    i = 0
    while i < len(lines):
        line = lines[i]
        if not line.strip():
            i += 1
            continue
        m = re.match(r"^(#{1,3})\s+(.*?)(?:\s*\{#([^}]+)\})?\s*$", line)
        if m:
            blocks.append(("h", len(m.group(1)), m.group(2), m.group(3)))
            i += 1
            continue
        if line.startswith(">"):
            buf = []
            while i < len(lines) and lines[i].startswith(">"):
                buf.append(lines[i].lstrip(">").strip())
                i += 1
            blocks.append(("quote", " ".join(b for b in buf if b)))
            continue
        if line.startswith("|"):
            buf = []
            while i < len(lines) and lines[i].startswith("|"):
                buf.append([c.strip() for c in lines[i].strip().strip("|").split("|")])
                i += 1
            header, rows = buf[0], [r for r in buf[2:]]
            blocks.append(("table", header, rows))
            continue
        if re.match(r"^- ", line) or re.match(r"^\d+\. ", line):
            ordered = bool(re.match(r"^\d+\. ", line))
            items = []
            while i < len(lines) and (re.match(r"^- ", lines[i]) or re.match(r"^\d+\. ", lines[i])):
                items.append(re.sub(r"^(- |\d+\. )", "", lines[i]))
                i += 1
            blocks.append(("list", ordered, items))
            continue
        buf = []
        while i < len(lines) and lines[i].strip() and not re.match(r"^(#{1,3} |>|\||- |\d+\. )", lines[i]):
            buf.append(lines[i].strip())
            i += 1
        blocks.append(("p", " ".join(buf)))
    return blocks


def inline(text: str) -> str:
    """Markdown inline -> fpdf2 markdown (bold only)."""
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text).replace("`", "")
    for marker in ("__", "--", "~~"):
        if marker in text:
            raise ValueError(f"unsupported sequence {marker!r} in: {text[:60]}")
    return text


def long_date(d: dt.date) -> str:
    return f"{d.day} {MONTHS[d.month - 1]} {d.year}"


# ----------------------------------------------------------------------------- PDF rendering

def install_shaping_patch() -> bool:
    """Give every shaped glyph a text-layer mapping, so Devanagari extracts in logical order.

    fpdf2 2.9.0 maps the whole text of a multi-glyph cluster to its first glyph and leaves the
    other glyphs unmapped, so extractors print stray characters. This patch spreads the
    cluster's characters over its glyphs in visual order; a glyph left without a character
    (the two-glyph forms of the vowels ई and ऐ in Noto Sans Devanagari) maps to U+200B.
    """
    import fpdf
    from fpdf.fonts import TTFFont

    if fpdf.__version__ != PINNED_FPDF:
        print(f"WARNING: fpdf2 {fpdf.__version__} found, {PINNED_FPDF} expected; Hindi PDF text "
              f"layers may contain stray characters and bytes will differ.")
        return False

    def shape_text(self, text, font_size_pt, text_shaping_params):
        if len(text) == 0:
            return []
        infos, positions = self.perform_harfbuzz_shaping(text, font_size_pt, text_shaping_params)
        starts = sorted({int(gi.cluster) for gi in infos})
        bounds = starts + [len(text)]
        chars = {c: [ord(ch) for ch in text[c:bounds[k + 1]]] for k, c in enumerate(starts)}
        members: dict[int, list[int]] = {}
        for idx, gi in enumerate(infos):
            members.setdefault(int(gi.cluster), []).append(idx)
        mapping: dict[int, tuple] = {}
        for cluster, idxs in members.items():
            cs = chars.get(cluster, [])
            for k, idx in enumerate(idxs):
                part = cs[k:k + 1] if k < len(idxs) - 1 else cs[k:]
                mapping[idx] = tuple(part) if part else (0x200B,)
        result = []
        for seq, gi in enumerate(infos):
            name = self.ttfont.getGlyphName(gi.codepoint)
            width = round(self.scale * self.ttfont["hmtx"].metrics[name][0])
            glyph = self.subset.get_glyph(glyph=gi.codepoint, unicode=mapping[seq],
                                          glyph_name=name, glyph_width=width)
            if glyph is None:
                continue
            pos = positions[seq]
            result.append({
                "mapped_char": self.subset.pick_glyph(glyph),
                "x_advance": pos.x_advance, "y_advance": pos.y_advance,
                "x_offset": pos.x_offset, "y_offset": pos.y_offset,
                "force_positioning": (width != pos.x_advance or pos.x_offset != 0
                                      or pos.y_offset != 0 or pos.y_advance != 0),
            })
        return result

    TTFFont.shape_text = shape_text
    return True


def make_pdf_class():
    from fpdf import FPDF

    class CorpusPDF(FPDF):
        def __init__(self, meta: dict, total_pages: int | None):
            super().__init__(format="A4", unit="mm")
            self.meta = meta
            self.total_pages = total_pages
            self.set_margins(18, 16, 18)
            self.set_auto_page_break(True, margin=17)
            self.add_font("NotoSans", "", str(FONTS / "NotoSans-Regular.ttf"))
            self.add_font("NotoSans", "B", str(FONTS / "NotoSans-Bold.ttf"))
            if meta["language"] == "hi":
                self.add_font("NotoDeva", "", str(FONTS / "NotoSansDevanagari-Regular.ttf"))
                self.add_font("NotoDeva", "B", str(FONTS / "NotoSansDevanagari-Bold.ttf"))
                self.set_fallback_fonts(["NotoDeva"], exact_match=False)
                self.set_text_shaping(True)
            self.set_lang("hi-IN" if meta["language"] == "hi" else "en-IN")
            self.set_title(str(meta["title"]))
            self.set_author("Pravah Electric (fictional company, course material)")
            self.set_subject(f"{meta['doc_id']} version {meta['version']}")
            self.set_keywords(f"{meta['doc_id']} {meta['source_type']} illustrative")
            self.set_creator("labs/data/pravah/tools/build_corpus.py")
            eff = meta["effective_date"]
            self.set_creation_date(dt.datetime(eff.year, eff.month, eff.day, tzinfo=dt.timezone.utc))

        def header(self):
            self.set_font("NotoSans", size=7.5)
            self.set_text_color(115, 115, 115)
            self.set_y(8)
            self.cell(0, 4, "Pravah Electric", align="L")
            self.set_x(self.l_margin)
            self.cell(0, 4, f"{self.meta['doc_id']} · version {self.meta['version']}", align="R")
            self.set_text_color(0, 0, 0)
            self.set_y(self.t_margin)

        def footer(self):
            self.set_y(-12)
            self.set_font("NotoSans", size=7.5)
            self.set_text_color(115, 115, 115)
            self.cell(0, 4, "Illustrative course document: fictional company, products, prices and policies.",
                      align="L")
            self.set_x(self.l_margin)
            total = self.total_pages or 0
            self.cell(0, 4, f"Page {self.page_no()} of {total}", align="R")
            self.set_text_color(0, 0, 0)

    return CorpusPDF


def render_pdf(meta: dict, body: str, total_pages: int | None = None):
    """Render one document. Returns (pdf_bytes, pages, sections[{section_id, heading, page}])."""
    from fpdf.fonts import FontFace

    pdf = make_pdf_class()(meta, total_pages)
    pdf.add_page()
    sections: list[dict] = []
    body_size, lh = 10, 5.2

    def room(mm: float) -> None:
        if pdf.get_y() > pdf.h - pdf.b_margin - mm:
            pdf.add_page()

    for block in parse_blocks(body):
        kind = block[0]
        if kind == "h":
            _, level, text, sid = block
            text = inline(text)
            if level == 1:
                pdf.set_font("NotoSans", "B", 17)
                pdf.start_section(text, level=0)
                pdf.multi_cell(0, 8, text, new_x="LMARGIN", new_y="NEXT")
                pdf.set_font("NotoSans", size=8.5)
                pdf.set_text_color(90, 90, 90)
                models = ", ".join({"swift": "Swift", "swift-pro": "Swift Pro"}[m] for m in meta["models"])
                pdf.multi_cell(0, 4.5, f"Document {meta['doc_id']} · version {meta['version']} · effective "
                                       f"{long_date(meta['effective_date'])} · models: {models}",
                               new_x="LMARGIN", new_y="NEXT")
                pdf.set_text_color(0, 0, 0)
                pdf.ln(3)
            elif level == 2:
                room(28)
                pdf.ln(2.5)
                pdf.set_font("NotoSans", "B", 12.5)
                pdf.start_section(text, level=1)
                sections.append({"section_id": sid, "heading": text, "page": pdf.page_no()})
                pdf.multi_cell(0, 6.5, text, new_x="LMARGIN", new_y="NEXT")
                pdf.ln(1)
            else:
                room(20)
                pdf.ln(1)
                pdf.set_font("NotoSans", "B", 10.5)
                pdf.multi_cell(0, 5.5, text, new_x="LMARGIN", new_y="NEXT")
                pdf.ln(0.5)
        elif kind == "p":
            pdf.set_font("NotoSans", size=body_size)
            pdf.multi_cell(0, lh, inline(block[1]), markdown=True, new_x="LMARGIN", new_y="NEXT")
            pdf.ln(1.8)
        elif kind == "quote":
            pdf.set_font("NotoSans", size=8.5)
            pdf.set_fill_color(240, 240, 240)
            pdf.multi_cell(0, 4.6, inline(block[1]), markdown=True, fill=True, padding=2,
                           new_x="LMARGIN", new_y="NEXT")
            pdf.ln(2.5)
        elif kind == "list":
            _, ordered, items = block
            pdf.set_font("NotoSans", size=body_size)
            for n, item in enumerate(items, 1):
                room(10)
                pdf.set_x(pdf.l_margin + 2)
                pdf.cell(6, lh, f"{n}." if ordered else "•")
                pdf.multi_cell(pdf.epw - 8, lh, inline(item), markdown=True, new_x="LMARGIN", new_y="NEXT")
                pdf.ln(0.6)
            pdf.ln(1.4)
        elif kind == "table":
            _, header, rows = block
            ncols = len(header)
            size = 8 if ncols >= 5 else 9
            pdf.set_font("NotoSans", size=size)
            weights = []
            for c in range(ncols):
                cells = [r[c] if c < len(r) else "" for r in [header] + rows]
                longest = max(len(x) for x in cells)
                longest_word = max((len(w) for x in cells for w in x.split()), default=1)
                weights.append(max(min(max(longest, 6), 42), longest_word * 1.4 + 3))
            room(18)
            pdf.set_fill_color(255, 255, 255)
            with pdf.table(col_widths=tuple(weights), text_align="LEFT", markdown=True,
                           line_height=size * 0.5, padding=1.1, repeat_headings=1,
                           headings_style=FontFace(emphasis="BOLD", fill_color=(232, 232, 232))) as table:
                for r in [header] + rows:
                    row = table.row()
                    for c in range(ncols):
                        row.cell(inline(r[c]) if c < len(r) else "")
            pdf.ln(3)
    data = bytes(pdf.output())
    return data, pdf.page_no(), sections


def build_pdf(doc: dict) -> tuple[bytes, dict]:
    meta, body = doc["meta"], doc["body"]
    _, pages, _ = render_pdf(meta, body, None)          # first pass counts pages
    data, pages2, sections = render_pdf(meta, body, pages)
    if pages2 != pages:
        raise RuntimeError(f"{meta['doc_id']}: page count changed between passes")
    entry = {
        "doc_id": meta["doc_id"],
        "file": f"{meta['doc_id']}.pdf",
        "title": str(meta["title"]),
        "language": meta["language"],
        "pages": pages,
        "sha256": hashlib.sha256(data).hexdigest(),
        "source": str(doc["path"].relative_to(ROOT)),
        "source_sha256": hashlib.sha256(doc["path"].read_bytes()).hexdigest(),
        "sections": sections,
    }
    return data, entry


# ----------------------------------------------------------------------------- main

def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--check", action="store_true", help="verify generated files are current; write nothing")
    args = ap.parse_args()
    stale: list[str] = []

    reference = error_code_reference()
    current = REFERENCE.read_text(encoding="utf-8") if REFERENCE.exists() else None
    if current != reference:
        if args.check:
            stale.append(str(REFERENCE.relative_to(ROOT)))
        else:
            REFERENCE.write_text(reference, encoding="utf-8")
            print(f"wrote {REFERENCE.relative_to(ROOT)}")

    install_shaping_patch()
    rep = cd.Report()
    docs = cd.load_docs(rep)
    entries = []
    for doc_id in cd.PDF_DOCS:
        if doc_id not in docs:
            rep.error(f"cannot build PDF: {doc_id} has no Markdown source")
            continue
        data, entry = build_pdf(docs[doc_id])
        entries.append(entry)
        target = PDF_DIR / entry["file"]
        if target.exists() and target.read_bytes() == data:
            continue
        if args.check:
            stale.append(str(target.relative_to(ROOT)))
        else:
            PDF_DIR.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
            print(f"wrote {target.relative_to(ROOT)} ({entry['pages']} pages, {len(data) / 1024:.0f} KB)")
    manifest = json.dumps({"generator": "tools/build_corpus.py", "fonts": "Noto Sans, Noto Sans Devanagari (SIL OFL 1.1)",
                           "documents": entries}, ensure_ascii=False, indent=1) + "\n"
    mpath = PDF_DIR / "manifest.json"
    if not mpath.exists() or mpath.read_text(encoding="utf-8") != manifest:
        if args.check:
            stale.append(str(mpath.relative_to(ROOT)))
        else:
            mpath.write_text(manifest, encoding="utf-8")
            print(f"wrote {mpath.relative_to(ROOT)}")

    rep = cd.Report()
    cd.run_all(rep, pdfs=not args.check or not stale)
    for path in stale:
        rep.error(f"{path} is out of date: run tools/build_corpus.py")
    rep.print()
    return 1 if rep.errors else 0


if __name__ == "__main__":
    sys.exit(main())
