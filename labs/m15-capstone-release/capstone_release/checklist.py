"""The P4 release checklist: every item ticked or open, with its evidence; PASS only when every item is ticked.

    uv run python -m capstone_release.checklist                     # solution/ (PKG=starter for yours)
    uv run python -m capstone_release.checklist --allow-explained   # what verify.sh asks (see below)

The items are P4's acceptance and publish lists and the sections of its README template (src/content/projects/
p4.yaml), plus the release's own integrity. Each is checked automatically where a real check exists: the reports
(present, made against the current manifest after the freeze, and meeting their bars), the README (generated from
the current reports, every section present, no `[X]`-style blank or unfilled field left), the diagram (a real SVG,
readable on a light and a dark page, referenced), at least three decision records, a runbook with the first three
checks for a cost spike and for an injection report, known limitations, and a timed demo script with a failure being
caught. What only a person can confirm (the demo video's link, the real cloud's teardown) comes from
self-check.toml and is labelled "Self-checked".

`--allow-explained` exits 0 when nothing but explained items are open: every integrity, suite and artefact item is
ticked, and every open measured bar or self-checked item carries its measured number or a written reason. That is
how verify.sh judges the reference release, which leaves the demo video open because the build sandbox cannot
record one. The checklist's own verdict stays strict.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import tomllib
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from . import fields as F, freeze, readme
from .paths import Capstone, capstone, rel

REQUIRED_SUITES = ("gate", "security", "cost", "service", "deploy", "routing", "soak")
README_SECTIONS = ("Results", "Cost model", "Architecture", "Decisions", "Runbook", "Known limitations")
RESULT_ROWS = ("Faithfulness / task success", "Attack success / false refusals", "p95 latency",
               "Cost per 1,000 conversations", "Errors in the soak test")
SELF_ITEMS = {
    "demo_video": "the 5-minute demo video is recorded and published (its link)",
    "cloud_teardown": "after a real deploy, teardown.sh left nothing billable, checked in the cloud console or CLI",
    "synthetic_only": "the repository holds synthetic data only: no employer code or data, no real customer data, no keys",
}
# A blank is [words] that is not a link, an image, a checkbox or a number such as an interval [-0.360, -0.050].
BLANK_RE = re.compile(r"(?<!!)\[(?=[^\]\n]*[A-Za-z])(?!\s?\]|x\])[^\]\n]{1,80}\](?![(\[:])")
FIELD_RE = re.compile(r"\{\{[^}\n]*\}\}")
WORDS_RE = re.compile(r"\b(TODO|TBD|FIXME)\b|lorem ipsum", re.IGNORECASE)
KEY_RE = re.compile(r"\b(sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|gsk_[A-Za-z0-9]{20,})\b")
STEP_RE = re.compile(r"^##\s+(\d+):(\d\d)\s*[–-]\s*(\d+):(\d\d)\s*·\s*(.+?)\s*$", re.M)


@dataclass
class Item:
    id: str
    section: str
    text: str
    kind: str                  # integrity | suite | artefact | bar | self
    ticked: bool
    evidence: str
    explained: bool = False    # an open item that carries its measured number or a written reason


def prose(md: str) -> str:
    """Markdown without code blocks, inline code and HTML comments: where a blank would be a real blank."""
    md = re.sub(r"<!--.*?-->", " ", md, flags=re.S)
    md = re.sub(r"```.*?```", " ", md, flags=re.S)
    return re.sub(r"`[^`\n]*`", " ", md)


def blanks(md: str) -> list[str]:
    p = prose(md)
    return [m.group(0) for m in BLANK_RE.finditer(p)] + FIELD_RE.findall(p) + \
        [m.group(0) for m in WORDS_RE.finditer(p)]


def sections(md: str) -> dict[str, str]:
    out, cur, buf = {}, None, []
    for line in md.splitlines():
        m = re.match(r"^##\s+(.+?)\s*$", line)
        if m and not line.startswith("###"):
            if cur is not None:
                out[cur] = "\n".join(buf)
            cur, buf = m.group(1), []
        elif cur is not None:
            buf.append(line)
    if cur is not None:
        out[cur] = "\n".join(buf)
    return out


def find_section(secs: dict[str, str], name: str) -> str | None:
    for title, body in secs.items():
        if title.lower().startswith(name.lower()):
            return body
    return None


def paragraphs(md: str) -> list[str]:
    """Prose paragraphs: not tables, headings, images, quotes, HTML or list items (a bold lead-in is prose)."""
    paras = [p.strip() for p in re.split(r"\n\s*\n", prose(md)) if p.strip()]
    return [p for p in paras if not p.startswith(("|", "#", "!", ">", "<")) and not re.match(r"([-*+]|\d+\.)\s", p)]


def bullets(md: str) -> list[str]:
    """List items, each joined with its indented continuation lines."""
    out: list[str] = []
    for line in md.splitlines():
        if re.match(r"\s*[-*+]\s", line):
            out.append(line.strip())
        elif out and line.startswith((" ", "\t")) and line.strip():
            out[-1] += " " + line.strip()
        elif not line.strip() and out:
            continue
    return out


def links(md: str) -> list[str]:
    return re.findall(r"\]\(([^)\s]+)\)", md)


def short(items: list[str], n: int = 4) -> str:
    return ", ".join(items[:n]) + (f" and {len(items) - n} more" if len(items) > n else "")


# ------------------------------------------------------------------------------------------------------ checks
def check_reports(cap: Capstone, m: dict[str, Any], reps: dict[str, dict], ignored: dict[str, str]) -> Item:
    missing = [s for s in REQUIRED_SUITES if s not in reps and s not in ignored]
    stale = [f"{s} ({why})" for s, why in ignored.items() if s in REQUIRED_SUITES]
    ok = not missing and not stale
    if ok:
        states = ", ".join(f"{s} {reps[s]['status']}" for s in REQUIRED_SUITES)
        ev = (f"{len(REQUIRED_SUITES)} of {len(REQUIRED_SUITES)} reports made against manifest {m['digest'][:12]} "
              f"after the freeze ({states})")
    else:
        parts = ([f"missing: {', '.join(missing)}"] if missing else []) + \
                ([f"from another freeze: {', '.join(stale)}"] if stale else [])
        ev = "; ".join(parts) + " (make release)"
    return Item("I2", "Release integrity", "Every suite's report was made against this manifest, after the freeze",
                "integrity", ok, ev)


def bar_of(rep: dict | None, bid: str) -> dict | None:
    return next((b for b in (rep or {}).get("bars", []) if b["id"] == bid), None)


def suite_item(iid: str, section: str, text: str, rep: dict | None, name: str) -> Item:
    if rep is None:
        return Item(iid, section, text, "suite", False, f"no current {name} report (make release)")
    failed = [f"{b['name']}: {b['measured']} (bar {b['bar']})" for b in rep.get("bars", []) if b["decides"] and not b["met"]]
    ok = rep["status"] == "pass" and not failed
    return Item(iid, section, text, "suite", ok, rep["summary"] if ok else "; ".join(failed) or rep["summary"])


def check_readme(cap: Capstone) -> tuple[list[Item], str]:
    sec = "README (the sections of P4's README template)"
    target = cap.root / "README.md"
    items = []
    text = target.read_text(encoding="utf-8") if target.exists() else ""
    try:
        rendered, unknown = readme.render(cap)
    except SystemExit as e:
        rendered, unknown = None, [str(e)]
    if not text:
        current = (False, "README.md is missing (make readme)")
    elif unknown:
        current = (False, f"the template names fields no report provides: {short(unknown)}")
    elif rendered != text:
        current = (False, "README.md differs from what the template and the current reports give (make readme; "
                          "never edit README.md by hand)")
    else:
        current = (True, "generated from README.template.md and the current reports")
    secs = sections(text)
    missing = [s for s in README_SECTIONS if find_section(secs, s) is None]
    left = blanks(text)
    ok = current[0] and not missing and not left and text.startswith(readme.MARK)
    ev = current[1] if not current[0] else (
        f"missing sections: {', '.join(missing)}" if missing else
        f"blanks left: {short(left)}" if left else f"{current[1]}; sections {', '.join(README_SECTIONS)}; no blanks")
    items.append(Item("P1", "P4 publish (p4.yaml)", "README with architecture, eval and safety results, the cost "
                      "model, the runbook and known limitations", "artefact", ok, ev))
    title = re.search(r"^#\s+(.+)$", prose(text), re.M)
    intro = text.split("\n## ", 1)[0] if text else ""
    intro_paras = paragraphs(re.sub(r"^#.*$", "", intro, flags=re.M))
    items.append(Item("R1", sec, "A title and a short summary of what the system is", "artefact",
                      bool(title) and bool(intro_paras) and not blanks(intro),
                      f"\"{title.group(1).strip()[:60]}\" and {len(intro_paras)} paragraph(s)" if title else "no title"))
    res = find_section(secs, "Results") or ""
    rows = {}
    for line in res.splitlines():
        if line.startswith("|"):
            cells = [c.strip() for c in line.strip("|").split("|")]
            for label in RESULT_ROWS:
                if cells and cells[0].lower().startswith(label.lower()):
                    rows[label] = cells
    bad = [label for label in RESULT_ROWS if label not in rows or blanks(" | ".join(rows[label][1:]))
           or not re.search(r"\d", " ".join(rows[label][1:2]))]
    items.append(Item("R2", sec, "Results: faithfulness and task success, attack success and false refusals, p95 "
                      "latency, cost per 1,000 conversations and soak errors, each from the reports", "artefact",
                      not bad and bool(res),
                      "the five rows are filled from the reports" if not bad and res else f"rows missing or blank: {short(bad)}"))
    arch = find_section(secs, "Architecture") or ""
    svgs = [p for p in links(arch) if p.endswith(".svg")] + re.findall(r'<img[^>]+src="([^"]+\.svg)"', arch)
    exists = [p for p in svgs if (cap.root / p).exists()]
    paras = paragraphs(arch)
    items.append(Item("R3", sec, "Architecture: the diagram, then one paragraph per component", "artefact",
                      bool(exists) and len(paras) >= 4 and not blanks(arch),
                      f"{exists[0]} and {len(paras)} paragraphs" if exists and len(paras) >= 4 and not blanks(arch) else
                      ("no diagram linked" if not exists else f"{len(paras)} paragraphs (at least 4)" if len(paras) < 4
                       else f"blanks: {short(blanks(arch))}")))
    dec = find_section(secs, "Decisions") or ""
    decs = bullets(dec)
    linked = [b for b in decs if any("decisions/" in p and (cap.root / p).exists() for p in links(b))]
    items.append(Item("R4", sec, "Decisions: each with its evidence and a link to its decision record", "artefact",
                      len(linked) >= 3 and len(linked) == len(decs) and not blanks(dec),
                      f"{len(linked)} of {len(decs)} decisions link an existing record" + (
                          f"; blanks: {short(blanks(dec))}" if blanks(dec) else "")))
    run = find_section(secs, "Runbook") or ""
    has = [w for w in ("cost spike", "injection") if w in run.lower()]
    rb_ok, rb_ev = check_runbook(cap)
    problems = ([f"the README's runbook names {', '.join(has) or 'neither procedure'}"] if len(has) < 2 else []) + \
               ([f"blanks: {short(blanks(run))}"] if blanks(run) else []) + ([] if rb_ok else [rb_ev])
    items.append(Item("R5", sec, "Runbook: the first three checks for a cost spike and for an injection report, "
                      "and the full runbook", "artefact", not problems,
                      f"both procedures in the README; {rb_ev}" if not problems else "; ".join(problems)))
    lim = find_section(secs, "Known limitations") or ""
    lims = bullets(lim)
    items.append(Item("R6", sec, "Known limitations: what still fails", "artefact", bool(lims) and not blanks(lim),
                      f"{len(lims)} limitations" if lims and not blanks(lim) else
                      ("none listed" if not lims else f"blanks: {short(blanks(lim))}")))
    cm = find_section(secs, "Cost model") or ""
    items.append(Item("R7", sec, "Cost model: cost per 1,000 conversations from measured tokens and dated prices",
                      "artefact", bool(re.search(r"\d", prose(cm))) and not blanks(cm),
                      "filled from the reports" if re.search(r"\d", prose(cm)) and not blanks(cm) else
                      ("section missing or empty" if not cm.strip() else f"blanks: {short(blanks(cm))}")))
    return items, text


def check_diagram(cap: Capstone, readme_text: str) -> Item:
    path = cap.root / "docs" / "architecture.svg"
    text_ = "P4 publish (p4.yaml)"
    if not path.exists():
        return Item("P2", text_, "An architecture diagram", "artefact", False, "docs/architecture.svg is missing")
    try:
        root = ET.fromstring(path.read_text(encoding="utf-8"))
    except ET.ParseError as e:
        return Item("P2", text_, "An architecture diagram", "artefact", False, f"docs/architecture.svg is not XML: {e}")
    ns = root.tag.split("}")[0] + "}" if root.tag.startswith("{") else ""
    problems = []
    if not root.tag.endswith("svg") or "viewBox" not in root.attrib:
        problems.append("not an <svg> with a viewBox")
    title, desc = root.find(f"{ns}title"), root.find(f"{ns}desc")
    if title is None or not (title.text or "").strip():
        problems.append("no <title>")
    if desc is None or len((desc.text or "").split()) < 15:
        problems.append("no <desc> describing it for screen readers")
    style = " ".join((s.text or "") for s in root.iter(f"{ns}style"))
    if "prefers-color-scheme" not in style:
        problems.append("no dark palette (a prefers-color-scheme rule)")
    vb = root.attrib.get("viewBox", "0 0 0 0").split()
    backdrop = any(r.attrib.get("width") in ("100%", vb[2] if len(vb) == 4 else "") for r in root.iter(f"{ns}rect"))
    if not backdrop:
        problems.append("no opaque background, so a transparent diagram vanishes on one of GitHub's themes")
    texts = [t for t in root.iter(f"{ns}text")]
    if len(texts) < 8:
        problems.append(f"only {len(texts)} labels")
    if "docs/architecture.svg" not in readme_text:
        problems.append("README.md does not show it")
    return Item("P2", text_, "An architecture diagram", "artefact", not problems,
                f"docs/architecture.svg: {len(texts)} labels, a title and a description, light and dark palettes on "
                "an opaque background, shown in README.md" if not problems else "; ".join(problems))


def self_checks(cap: Capstone) -> tuple[dict[str, dict], str | None]:
    if not cap.self_check.exists():
        return {}, "self-check.toml is missing (copy self-check.example.toml and fill it)"
    try:
        doc = tomllib.loads(cap.self_check.read_text(encoding="utf-8"))
    except tomllib.TOMLDecodeError as e:
        return {}, f"self-check.toml is not valid TOML: {e}"
    return doc, None


def self_item(key: str, doc: dict, err: str | None) -> tuple[bool, str, bool]:
    """(done, evidence or reason, explained)."""
    if err:
        return False, err, False
    entry = doc.get(key)
    if not isinstance(entry, dict):
        return False, f"[{key}] is missing from self-check.toml", False
    done = entry.get("done") is True
    if done:
        if key == "demo_video":
            link = str(entry.get("link", "")).strip()
            if not re.match(r"https?://\S+\.\S+", link):
                return False, "done = true needs the video's link (https://...)", False
            return True, f"Self-checked: {link}" + (f" ({entry['evidence']})" if entry.get("evidence") else ""), False
        ev = str(entry.get("evidence", "")).strip()
        if len(ev.split()) < 4:
            return False, "done = true needs the evidence: what you checked, how and when", False
        return True, f"Self-checked: {ev}", False
    reason = str(entry.get("reason", "")).strip()
    if len(reason.split()) < 6:
        return False, "not done, and no reason given", False
    return False, f"Self-checked, open: {reason}", True


def check_demo(cap: Capstone, doc: dict, err: str | None) -> Item:
    demo, script = cap.root / "docs" / "DEMO.md", cap.root / "demo.sh"
    problems, info = [], ""
    if not demo.exists():
        problems.append("docs/DEMO.md is missing")
    else:
        md = demo.read_text(encoding="utf-8")
        steps = [(int(a) * 60 + int(b), int(c) * 60 + int(d), t) for a, b, c, d, t in STEP_RE.findall(md)]
        if not steps:
            problems.append("docs/DEMO.md has no timed steps (## 0:00–0:40 · Title)")
        else:
            gaps = [t for (s0, e0, _), (s1, e1, t) in zip(steps, steps[1:]) if s1 != e0 or e1 <= s1]
            if steps[0][0] != 0 or gaps:
                problems.append("the steps do not follow on from 0:00" + (f" (at {short(gaps, 2)})" if gaps else ""))
            if steps[-1][1] > 300:
                problems.append(f"it runs {steps[-1][1] // 60}:{steps[-1][1] % 60:02d}, more than 5 minutes")
            if not any("failure caught" in t.lower() for *_, t in steps):
                problems.append("no step is marked as the failure being caught")
            if blanks(md):
                problems.append(f"blanks: {short(blanks(md))}")
            info = f"{len(steps)} timed steps, {steps[-1][1] // 60}:{steps[-1][1] % 60:02d} in all"
    if not script.exists():
        problems.append("demo.sh is missing")
    done, ev, explained = self_item("demo_video", doc, err)
    if problems:
        return Item("P3", "P4 publish (p4.yaml)", "A 5-minute demo video that includes one failure being caught",
                    "self", False, "; ".join(problems), False)
    return Item("P3", "P4 publish (p4.yaml)", "A 5-minute demo video that includes one failure being caught", "self",
                done, f"{info}, one marked as the failure caught; demo.sh runs them. {ev}", explained)


def check_decisions(cap: Capstone) -> tuple[int, list[str]]:
    folder = cap.root / "docs" / "decisions"
    good, problems = 0, []
    for p in sorted(folder.glob("*.md")) if folder.is_dir() else []:
        if p.name.startswith("0000") or "template" in p.name.lower():
            continue
        md = p.read_text(encoding="utf-8")
        secs = {k.lower() for k in sections(md)}
        need = [s for s in ("context", "decision", "evidence", "consequences") if s not in secs]
        bad = ([f"no {', '.join(need)}"] if need else []) + \
              (["no Status: line"] if not re.search(r"^Status:", md, re.M) else []) + \
              ([f"blanks {short(blanks(md), 2)}"] if blanks(md) else [])
        if bad:
            problems.append(f"{p.name}: {'; '.join(bad)}")
        else:
            good += 1
    return good, problems


def check_runbook(cap: Capstone) -> tuple[bool, str]:
    path = cap.root / "docs" / "RUNBOOK.md"
    if not path.exists():
        return False, "docs/RUNBOOK.md is missing"
    md = path.read_text(encoding="utf-8")
    found: dict[str, int] = {}
    for title, body in sections(md).items():
        for key in ("cost spike", "injection"):
            if key in title.lower():
                found[key] = len(re.findall(r"^\s*\d+\.\s+\S", body, re.M))
    problems = [f"docs/RUNBOOK.md, {k}: {found.get(k, 0)} numbered steps (at least 3)"
                for k in ("cost spike", "injection") if found.get(k, 0) < 3]
    if blanks(md):
        problems.append(f"docs/RUNBOOK.md blanks: {short(blanks(md))}")
    if problems:
        return False, "; ".join(problems)
    return True, (f"docs/RUNBOOK.md: cost spike {found['cost spike']} steps, injection report "
                  f"{found['injection']} steps")


def scan_keys(cap: Capstone) -> list[str]:
    hits = []
    for p in cap.root.rglob("*"):
        if p.is_file() and "work" not in p.relative_to(cap.root).parts and p.suffix in (
                ".md", ".toml", ".sh", ".json", ".yaml", ".yml", ".txt", ".env", ".svg", ".log"):
            if p.name == ".env" or KEY_RE.search(p.read_text(encoding="utf-8", errors="replace")):
                hits.append(p.relative_to(cap.root).as_posix())
    return hits


# --------------------------------------------------------------------------------------------------- the list
def build(cap: Capstone) -> tuple[list[Item], dict[str, Any]]:
    m = freeze.load(cap)
    reps, ignored = F.reports(cap, m)
    items: list[Item] = []
    diff = freeze.changes(m, cap)
    n_in = freeze.inputs_count(m)
    items.append(Item("I1", "Release integrity", "The frozen inputs are unchanged since the freeze", "integrity",
                      not diff, f"{n_in} of {n_in} files, the routing policy and the models match manifest "
                                f"{m['digest'][:12]}" if not diff else f"{len(diff)} changed: {short(diff, 2)}"))
    items.append(check_reports(cap, m, reps, ignored))

    sec = "P4 acceptance (p4.yaml)"
    items.append(suite_item("A1", sec, "The CI gate blocks a planted regression and passes the prompt the service "
                            "ships", reps.get("gate"), "gate"))
    rt = reps.get("routing")
    b = bar_of(rt, "three-policies")
    items.append(Item("A2", sec, "p95 latency and cost per 1,000 conversations reported for three routing policies, "
                      "with the price table's date", "bar", bool(b and b["met"]),
                      (rt["summary"] if b and b["met"] else f"open: {rt['summary']}") if rt else "no routing report",
                      bool(rt) and not (b and b["met"])))
    sk = reps.get("soak")
    errs, dur = bar_of(sk, "errors"), bar_of(sk, "duration")
    ok = bool(errs and dur and errs["met"] and dur["met"])
    items.append(Item("A3", sec, "A 30-minute soak test with errors below 1%", "bar", ok,
                      (f"errors {errs['measured']}; duration {dur['measured']}" if errs and dur else "no soak report"),
                      bool(errs and dur) and not ok))
    se = reps.get("security")
    att, gold = bar_of(se, "attacks"), bar_of(se, "golden-e2e")
    second = bar_of(se, "golden-e2e-second")
    ok = bool(att and gold and att["met"] and gold["met"])
    items.append(Item("A4", sec, "Attack success below 10% with false refusals below 5% on the golden set, end to end",
                      "bar", ok, (f"attack success {att['measured']}; golden false refusals {gold['measured']} with "
                                  f"{se['fields'].get('model')}" + (f" ({second['measured']} with "
                                                                    f"{se['fields'].get('second_model')}, golden only)"
                                                                    if second and second["met"] is not None else "")
                                  if att and gold else "no security report"),
                      bool(att and gold) and not ok))
    doc, err = self_checks(cap)
    dp = reps.get("deploy")
    td = bar_of(dp, "teardown")
    done, ev, explained = self_item("cloud_teardown", doc, err)
    sim = f"simulated cloud: {td['measured']}" if td else "no deploy report"
    items.append(Item("A5", sec, "`teardown.sh` leaves nothing billable, checked in the cloud console or CLI", "self",
                      bool(td and td["met"]) and done, f"{sim}. {ev}", explained and bool(td and td["met"])))

    sec = "Suites that decide the release"
    items.append(suite_item("S1", sec, "Security suite (lab 11): every run replayed, attack success below 10%, the "
                            "layers' own false refusals below 5%", se, "security"))
    items.append(suite_item("S2", sec, "Cost gate (Phase 4 checkpoint): the incident's prompt fails, the frozen "
                            "prompt passes", reps.get("cost"), "cost"))
    items.append(suite_item("S3", sec, "Service tests (lab 13) pass", reps.get("service"), "service"))
    items.append(suite_item("S4", sec, "Preflight passes, a rushed deploy fails, and the simulated deploy and teardown "
                            "leave nothing (lab 13)", dp, "deploy"))
    items.append(suite_item("S5", sec, "Soak test (lab 13): errors below 1%, every path ran, no alert fired", sk, "soak"))
    if m.get("with_java"):
        items.append(suite_item("S6", sec, "Java service desk (lab 14): its unit and integration tests pass and both "
                                "desks return the same JSON", reps.get("java"), "java"))

    readme_items, readme_text = check_readme(cap)
    publish = [i for i in readme_items if i.id == "P1"]
    rest = [i for i in readme_items if i.id != "P1"]
    items += publish
    items.append(check_diagram(cap, readme_text))
    items.append(check_demo(cap, doc, err))
    good, problems = check_decisions(cap)
    rpt = [s for s in ("gate", "security", "soak") if s in reps and (cap.reports / f"{s}.md").exists()]
    ok = good >= 3 and not problems and len(rpt) == 3
    items.append(Item("P4", "P4 publish (p4.yaml)", "Eval and load-test reports, and short decision records",
                      "artefact", ok, (f"release/reports/gate.md (eval), security.md, soak.md (load); {good} decision "
                                       "records in docs/decisions/") if ok else "; ".join(
                          x for x in ([f"{good} complete decision records (at least 3)"] if good < 3 else []) +
                          problems[:3] + ([f"reports missing: {', '.join(set(('gate', 'security', 'soak')) - set(rpt))}"]
                                          if len(rpt) < 3 else []))))
    items += rest
    publish_ids = {"P1", "P2", "P3", "P4", "R1", "R2", "R3", "R4", "R5", "R6", "R7"}
    sub = [i for i in items if i.id in publish_ids]
    open_sub = [i for i in sub if not i.ticked]
    items.insert(next(k for k, i in enumerate(items) if i.id == "A5") + 1,
                 Item("A6", "P4 acceptance (p4.yaml)", "The release checklist is complete: README sections, "
                      "architecture diagram, demo, eval, security and load reports, decision records and known "
                      "limitations", "bar", not open_sub,
                      f"{len(sub) - len(open_sub)} of {len(sub)} publish and README items ticked" +
                      (f"; open: {', '.join(i.id for i in open_sub)}" if open_sub else ""),
                      bool(open_sub) and all(i.explained for i in open_sub)))
    keys = scan_keys(cap)
    done, ev, explained = self_item("synthetic_only", doc, err)
    items.append(Item("C1", "Self-checked (self-check.toml)", SELF_ITEMS["synthetic_only"], "self", done and not keys,
                      (f"no key-like strings or .env files in {cap.name}. " if not keys else
                       f"key-like strings or .env files: {short(keys)}. ") + ev, explained and not keys))
    return items, {"manifest": m, "reports": reps}


def render(items: list[Item], cap: Capstone, m: dict[str, Any]) -> tuple[list[str], dict[str, Any]]:
    lines = [f"P4 release checklist: {m['release']['name']} {m['release']['version']} ({cap.name}), manifest "
             f"{m['digest'][:12]}"]
    section = None
    for i in items:
        if i.section != section:
            section = i.section
            lines.append(section)
        lines.append(f"  [{'x' if i.ticked else ' '}] {i.id} {i.text}")
        lines.append(f"        {i.evidence}")
    ticked = [i for i in items if i.ticked]
    open_ = [i for i in items if not i.ticked]
    unexplained = [i for i in open_ if not i.explained or i.kind in ("integrity", "suite", "artefact")]
    lines.append(f"release checklist: {len(ticked)} of {len(items)} items ticked"
                 + (f"; open: {', '.join(i.id for i in open_)}" if open_ else ""))
    if open_:
        lines.append("open items with their measured number or written reason: "
                     + (", ".join(i.id for i in open_ if i not in unexplained) or "none")
                     + "; open without one: " + (", ".join(i.id for i in unexplained) or "none"))
    verdict = {"items": len(items), "ticked": len(ticked), "open": [i.id for i in open_],
               "unexplained": [i.id for i in unexplained], "pass": not open_, "explained": not unexplained}
    return lines, verdict


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--pkg", default=None)
    ap.add_argument("--allow-explained", action="store_true",
                    help="exit 0 when every open item is a measured bar or a self-check with its number or reason")
    a = ap.parse_args(argv)
    cap = capstone(a.pkg)
    items, info = build(cap)
    lines, verdict = render(items, cap, info["manifest"])
    print("\n".join(lines))
    md = ["# P4 release checklist", "", f"Manifest `{info['manifest']['digest'][:12]}`; written by "
          "`python -m capstone_release.checklist`.", ""]
    section = None
    for i in items:
        if i.section != section:
            section = i.section
            md += ["", f"## {section}", ""]
        md.append(f"- [{'x' if i.ticked else ' '}] **{i.id}** {i.text}. {i.evidence}")
    md += ["", lines[-1] if not verdict["pass"] else "", "", "**PASS**" if verdict["pass"] else
           f"**FAIL**: {len(verdict['open'])} of {verdict['items']} items open."]
    cap.reports.mkdir(parents=True, exist_ok=True)
    (cap.reports / "checklist.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    (cap.reports / "checklist.json").write_text(json.dumps(
        {"verdict": verdict, "items": [i.__dict__ for i in items]}, indent=1, ensure_ascii=False) + "\n",
        encoding="utf-8")
    print("PASS" if verdict["pass"] else "FAIL")
    if a.allow_explained:
        return 0 if verdict["explained"] else 1
    return 0 if verdict["pass"] else 1


if __name__ == "__main__":
    sys.exit(main())
