#!/usr/bin/env python3
"""Lab 15b scorer: the two mock rounds' rubric scores in, a scorecard out.

It reads a score file (TOML: 1 to 4 and a one-line evidence note per dimension, for the deep dive and for the
coding round), applies the course's pass rule to each round, picks the three weakest dimensions with a stated
tie-break, links each to the lessons, labs and question-bank ids that fix it (rubric.toml), and writes a Markdown
scorecard and the same content as JSON. Standard library only.

Usage, from the lab folder:
  uv run python score.py scores/mine.toml                       yours: out/scorecard.md and out/scorecard.json
  uv run python score.py scores/sample.toml --out out/sample    the illustrative example
  uv run python score.py --map                                  the fix map as a Markdown table (the lab page's)
Exit code 0 when the file was scored (pass or not), 2 when it has problems (all of them are listed).
"""
from __future__ import annotations

import argparse
import json
import sys
import tomllib
from dataclasses import dataclass
from datetime import date, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent
RUBRIC_FILE = ROOT / "rubric.toml"
LAB_ID = "m15-lab2"

# (key in the score file, title, the app's mock format id, the app's format title)
ROUNDS = (("deep_dive", "Deep dive on the capstone", "project-deep-dive", "Project deep-dive"),
          ("coding", "Coding round: citation verifier", "coding", "Practical coding"))
KINDS = {"self-checked": "Self-checked", "illustrative": "Illustrative (not a real interview)"}
NOTES = {
    "self-checked": "You, or the person who interviewed you, scored these rounds against the rubric's anchors. No "
                    "program can grade a spoken answer, so the scores are a judgement; the coding round's test "
                    "counts are the only measured part.",
    "illustrative": "A worked example written for the course: no interview took place and no person was scored. "
                    "Your own scorecard is labelled \"Self-checked\".",
}
TIE_BREAK = (
    "the lowest total across both rounds",
    "then the lower single score, because a 1 in either round blocks a pass",
    "then the lower deep-dive score, because the deep dive reads every dimension in full while the coding round "
    "reads several narrowly",
    "then the rubric's order, which is the order of an answer: a gap early costs every later section",
)
RULE_NAMES = ("total", "lowest single score", "deep-dive score", "rubric's order")
MAX_EVIDENCE = 200
MONTHS = ("January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
          "November", "December")
TOP_KEYS = {"candidate", "date", "kind"} | {r[0] for r in ROUNDS}
ROUND_KEYS = {"scored_by", "minutes", "note", "tests"}


@dataclass(frozen=True)
class Dimension:
    id: str
    label: str
    anchors: dict[str, str]
    lessons: tuple[str, ...]
    labs: tuple[str, ...]
    questions: tuple[str, ...]
    practise: str
    position: int                                   # 1-based, the rubric's order


@dataclass(frozen=True)
class Rubric:
    pass_rule: str
    dimensions: tuple[Dimension, ...]
    titles: dict[str, str]


def load_rubric(path: Path = RUBRIC_FILE) -> Rubric:
    with open(path, "rb") as f:
        data = tomllib.load(f)
    dims = tuple(Dimension(d["id"], d["label"], {str(k): v for k, v in d["anchors"].items()}, tuple(d["lessons"]),
                           tuple(d["labs"]), tuple(d["questions"]), d["practise"], i)
                 for i, d in enumerate(data["dimension"], start=1))
    return Rubric(data["pass_rule"], dims, dict(data["titles"]))


# ----------------------------------------------------------------------------------------------- links

def route(ref: str) -> str:
    """The app's route for a lesson, lab, checkpoint or question id."""
    if ref.startswith("iq-"):
        return f"#/interview/q/{ref}"
    module, _, rest = ref.partition("-")
    if rest.startswith("lab"):
        return f"#/practice/lab/{ref}"
    if rest == "checkpoint":
        return f"#/session/{ref}"
    return f"#/learn/{module}/{rest}"


def short(ref: str, titles: dict[str, str]) -> str:
    """15.1 for a lesson, Lab 15a for a lab, Phase 4 checkpoint for a checkpoint, the id for a question."""
    title = titles.get(ref, ref)
    if ref.startswith("iq-"):
        return ref
    if ref.endswith("-checkpoint"):
        return title.split(" - ")[0]
    if "-lab" in ref:
        return " ".join(title.split()[:2])
    return title.split()[0]


def link(ref: str, titles: dict[str, str], full: bool = True) -> str:
    text = titles.get(ref, ref) if full and not ref.startswith("iq-") else short(ref, titles)
    out = f"[{text}]({route(ref)})"
    if full and ref.startswith("iq-") and ref in titles:
        out += f" {titles[ref]}"
    return out


def map_table(rubric: Rubric) -> str:
    """The fix map as a Markdown table: what the lab page shows."""
    rows = ["| Dimension | Lessons | Labs | Question bank |", "|---|---|---|---|"]
    for d in rubric.dimensions:
        cells = [", ".join(link(r, rubric.titles, full=False) for r in refs) for refs in (d.lessons, d.labs, d.questions)]
        rows.append(f"| {d.label} | {' | '.join(cells)} |")
    return "\n".join(rows) + "\n"


# ----------------------------------------------------------------------------------------------- reading a score file

def _one_line(value: object, where: str, problems: list[str], limit: int = MAX_EVIDENCE) -> str | None:
    if not isinstance(value, str) or not value.strip():
        problems.append(f"{where} is empty: write one line you could show someone")
        return None
    if "\n" in value.strip() or "\r" in value:
        problems.append(f"{where} must be one line")
        return None
    if len(value.strip()) > limit:
        problems.append(f"{where} has {len(value.strip())} characters; keep it to {limit}")
        return None
    return value.strip()


def parse_scores(data: dict, rubric: Rubric) -> tuple[dict | None, list[str]]:
    """Check a loaded score file and return (record, problems). The record is None when there are problems."""
    problems: list[str] = []
    for key in sorted(set(data) - TOP_KEYS):
        problems.append(f"unknown entry {key!r} (expected candidate, date, kind, deep_dive and coding)")
    candidate = _one_line(data.get("candidate"), "candidate", problems, limit=60)
    when = data.get("date")
    if isinstance(when, str):
        try:
            when = date.fromisoformat(when)
        except ValueError:
            pass
    if isinstance(when, datetime):
        when = when.date()
    if not isinstance(when, date):
        problems.append("date must be the day of the mock, for example date = 2027-02-15")
        when = None
    kind = data.get("kind", "self-checked")
    if kind not in KINDS:
        problems.append(f"kind must be one of {', '.join(KINDS)}, not {kind!r}")
    dim_ids = [d.id for d in rubric.dimensions]
    rounds = {}
    for key, title, _, _ in ROUNDS:
        table = data.get(key)
        if not isinstance(table, dict):
            problems.append(f"[{key}] is missing: score both rounds")
            continue
        for extra in sorted(set(table) - ROUND_KEYS - set(dim_ids)):
            problems.append(f"[{key}] has an unknown entry {extra!r} (the dimensions are {', '.join(dim_ids)})")
        meta = {"scored_by": _one_line(table.get("scored_by"), f"{key}.scored_by", problems, limit=60)}
        minutes = table.get("minutes", 25)
        if not isinstance(minutes, int) or isinstance(minutes, bool) or not 1 <= minutes <= 60:
            problems.append(f"{key}.minutes must be a whole number of minutes, not {minutes!r}")
        meta["minutes"] = minutes
        for opt in ("note", "tests"):
            if opt in table:
                meta[opt] = _one_line(table[opt], f"{key}.{opt}", problems)
        scores, evidence = {}, {}
        for dim in dim_ids:
            entry = table.get(dim)
            where = f"{key}.{dim}"
            if not isinstance(entry, dict):
                problems.append(f"[{where}] is missing: give it a score and an evidence line")
                continue
            for extra in sorted(set(entry) - {"score", "evidence"}):
                problems.append(f"[{where}] has an unknown entry {extra!r} (only score and evidence)")
            score = entry.get("score")
            if not isinstance(score, int) or isinstance(score, bool) or not 1 <= score <= 4:
                problems.append(f"{where}.score must be a whole number from 1 to 4, not {score!r}")
            else:
                scores[dim] = score
            note = _one_line(entry.get("evidence"), f"{where}.evidence", problems)
            if note is not None:
                evidence[dim] = note
        rounds[key] = {"title": title, **meta, "scores": scores, "evidence": evidence}
    if problems:
        return None, problems
    return {"candidate": candidate, "date": when, "kind": kind, "rounds": rounds}, []


def load_scores(path: Path, rubric: Rubric) -> tuple[dict | None, list[str]]:
    try:
        with open(path, "rb") as f:
            data = tomllib.load(f)
    except FileNotFoundError:
        return None, [f"{path} does not exist (copy scores/TEMPLATE.toml to start one)"]
    except tomllib.TOMLDecodeError as err:
        return None, [f"{path} is not valid TOML: {err}"]
    return parse_scores(data, rubric)


# ----------------------------------------------------------------------------------------------- scoring

def round_result(scores: dict[str, int], n_dims: int) -> dict:
    total = sum(scores.values())
    ones = sum(1 for v in scores.values() if v == 1)
    return {"total": total, "out_of": 4 * n_dims, "average": total / n_dims, "ones": ones,
            "pass": total >= 3 * n_dims and ones == 0}          # integers: no rounding at the boundary


def rank_key(d: Dimension, deep: dict[str, int], code: dict[str, int]) -> tuple[int, int, int, int]:
    """The tie-break, as a sort key: total, then the lowest single score, then the deep-dive score, then position."""
    return (deep[d.id] + code[d.id], min(deep[d.id], code[d.id]), deep[d.id], d.position)


def rank(rubric: Rubric, deep: dict[str, int], code: dict[str, int]) -> list[Dimension]:
    return sorted(rubric.dimensions, key=lambda d: rank_key(d, deep, code))


def deciding_rule(a: tuple, b: tuple) -> int:
    return next(i for i, (x, y) in enumerate(zip(a, b, strict=True)) if x != y)


def score(record: dict, rubric: Rubric) -> dict:
    """Everything the scorecard shows, as plain data (the JSON file)."""
    n = len(rubric.dimensions)
    rounds = {}
    for key, _, fmt, fmt_title in ROUNDS:
        r = record["rounds"][key]
        rounds[key] = {**r, "app_format": fmt, "app_format_title": fmt_title, **round_result(r["scores"], n)}
    deep, code = rounds["deep_dive"]["scores"], rounds["coding"]["scores"]
    ranked = rank(rubric, deep, code)
    keys = [rank_key(d, deep, code) for d in ranked]
    weakest = []
    for i, d in enumerate(ranked[:3]):
        low = min(deep[d.id], code[d.id])
        weakest.append({
            "rank": i + 1, "dimension": d.id, "label": d.label, "deep_dive": deep[d.id], "coding": code[d.id],
            "total": deep[d.id] + code[d.id],
            "evidence": {"deep_dive": rounds["deep_dive"]["evidence"][d.id],
                         "coding": rounds["coding"]["evidence"][d.id]},
            "next_anchors": {str(k): d.anchors[str(k)] for k in range(low + 1, 5)},
            "lessons": [{"id": r, "title": rubric.titles.get(r, r), "route": route(r)} for r in d.lessons],
            "labs": [{"id": r, "title": rubric.titles.get(r, r), "route": route(r)} for r in d.labs],
            "questions": [{"id": r, "title": rubric.titles.get(r, r), "route": route(r)} for r in d.questions],
            "practise": d.practise,
        })
    ties = []                                   # neighbours in the top four that tied on the total
    for i in range(min(3, len(ranked) - 1)):
        rule = deciding_rule(keys[i], keys[i + 1])
        if rule > 0:
            ties.append({"above": ranked[i].id, "below": ranked[i + 1].id, "tied_on": list(RULE_NAMES[:rule]),
                         "decided_by": RULE_NAMES[rule]})
    low_deep = sum(1 for v in deep.values() if v <= 2)
    low_code = sum(1 for v in code.values() if v <= 2)
    order = ["coding", "deep_dive"] if low_code <= low_deep else ["deep_dive", "coding"]
    return {
        "lab": LAB_ID, "kind": record["kind"], "label": KINDS[record["kind"]], "candidate": record["candidate"],
        "date": record["date"].isoformat(), "pass_rule": rubric.pass_rule, "rounds": rounds,
        "loop_pass": all(r["pass"] for r in rounds.values()), "tie_break": list(TIE_BREAK),
        "ranking": [{"dimension": d.id, "total": k[0], "lowest": k[1], "deep_dive": k[2], "position": k[3]}
                    for d, k in zip(ranked, keys, strict=True)],
        "ties": ties, "weakest": weakest,
        "app_entry": [{"order": i + 1, "round": key, "format": rounds[key]["app_format"],
                       "format_title": rounds[key]["app_format_title"], "scores": rounds[key]["scores"],
                       "at_or_below_2": [d for d, v in rounds[key]["scores"].items() if v <= 2]}
                      for i, key in enumerate(order)],
    }


# ----------------------------------------------------------------------------------------------- writing

def long_date(d: date) -> str:
    return f"{d.day} {MONTHS[d.month - 1]} {d.year}"


def and_list(items: list[str]) -> str:
    return items[0] if len(items) == 1 else ", ".join(items[:-1]) + " and " + items[-1]


def scorecard_md(card: dict, rubric: Rubric) -> str:
    by_id = {d.id: d for d in rubric.dimensions}
    rounds = card["rounds"]
    deep, code = rounds["deep_dive"], rounds["coding"]
    out = ["# Lab 15b scorecard: mock interview loop", "",
           f"> **{card['label']}.** {NOTES[card['kind']]}", "",
           "| | |", "|---|---|",
           f"| Candidate | {card['candidate']} |",
           f"| Date | {long_date(date.fromisoformat(card['date']))} |",
           f"| Label | {card['label']} |",
           f"| Rubric | the course's eight dimensions, scored 1 to 4 with written anchors; {card['pass_rule'][0].lower()}"
           f"{card['pass_rule'][1:]} |", "",
           "## Result", "",
           "| Round | Scored by | Minutes | Total | Average | 1s | Result |", "|---|---|---|---|---|---|---|"]
    for r in (deep, code):
        out.append(f"| {r['title']} | {r['scored_by']} | {r['minutes']} | {r['total']} of {r['out_of']} | "
                   f"{r['average']:.2f} | {r['ones']} | {'Pass' if r['pass'] else 'Not yet'} |")
    out += ["", "The loop passes when both rounds pass: " + ("**passed**." if card["loop_pass"] else "**not yet**.")]
    extras = [f"- {r['title'].split(':')[0]}, {name}: {r[opt]}" for r in (deep, code)
              for opt, name in (("note", "note"), ("tests", "tests")) if r.get(opt)]
    if extras:
        out += [""] + extras
    out += ["", "## Scores", "", "| Dimension | Deep dive | Coding | Total |", "|---|---|---|---|"]
    for d in rubric.dimensions:
        out.append(f"| {d.label} | {deep['scores'][d.id]} | {code['scores'][d.id]} | "
                   f"{deep['scores'][d.id] + code['scores'][d.id]} |")
    out += ["", "## Evidence", ""]
    for d in rubric.dimensions:
        out += [f"**{d.label}**", "",
                f"- Deep dive ({deep['scores'][d.id]}): {deep['evidence'][d.id]}",
                f"- Coding ({code['scores'][d.id]}): {code['evidence'][d.id]}", ""]
    out += ["## The three weakest areas", "",
            "Ranked by " + "; ".join(TIE_BREAK) + ".", ""]
    for t in card["ties"]:
        out.append(f"- {by_id[t['above']].label} ranks above {by_id[t['below']].label}: the same "
                   f"{and_list(t['tied_on'])}, so the {t['decided_by']} decides.")
    if card["ties"]:
        out.append("")
    for w in card["weakest"]:
        d = by_id[w["dimension"]]
        out += [f"### {w['rank']}. {w['label']}: {w['deep_dive']} in the deep dive, {w['coding']} in the coding round",
                "",
                f"- Deep dive: {w['evidence']['deep_dive']}",
                f"- Coding: {w['evidence']['coding']}"]
        if w["next_anchors"]:
            out.append("- What the next levels look like: " +
                       "; ".join(f"**{k}** {v}" for k, v in w["next_anchors"].items()) + ".")
        else:
            out.append("- Both rounds scored 4: keep this dimension warm rather than fixing it.")
        out += ["- Lessons: " + ", ".join(link(r, rubric.titles) for r in d.lessons),
                "- Labs: " + ", ".join(link(r, rubric.titles) for r in d.labs),
                "- Question bank: " + "; ".join(link(r, rubric.titles) for r in d.questions),
                f"- This week: {d.practise}", ""]
    out += ["## Enter the same scores in the app", "",
            "The Progress screen's weakest areas read your most recent mock and list the dimensions you scored 2 or "
            "lower, with links to fix them. Enter the round with fewer of those first, so the other one is the most "
            "recent:", ""]
    for e in card["app_entry"]:
        scores = ", ".join(f"{by_id[k].label} {v}" for k, v in e["scores"].items())
        out.append(f"{e['order']}. Interview → Mock interviews → **{e['format_title']}**: press **Next section** until "
                   f"**Finish and score**, then choose {scores}, and press **Save score**.")
    out.append("")
    return "\n".join(out)


def write_outputs(card: dict, rubric: Rubric, out_dir: Path) -> tuple[Path, Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    md, js = out_dir / "scorecard.md", out_dir / "scorecard.json"
    md.write_text(scorecard_md(card, rubric), encoding="utf-8", newline="\n")
    js.write_text(json.dumps(card, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    return md, js


def summary(card: dict, rubric: Rubric) -> str:
    labels = {d.id: d.label for d in rubric.dimensions}
    parts = [f"{r['title'].split(':')[0].lower()} {r['average']:.2f} ({'pass' if r['pass'] else 'not yet'})"
             for r in card["rounds"].values()]
    weak = and_list([labels[w["dimension"]].lower() for w in card["weakest"]])
    return f"{card['label']}: {'; '.join(parts)}; weakest: {weak}"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Score lab 15b's two mock rounds and write the scorecard.")
    ap.add_argument("scores", nargs="?", type=Path, help="the score file (TOML), for example scores/mine.toml")
    ap.add_argument("--out", type=Path, default=ROOT / "out", help="folder for scorecard.md and scorecard.json")
    ap.add_argument("--map", action="store_true", help="print the fix map as a Markdown table and stop")
    args = ap.parse_args(argv)
    rubric = load_rubric()
    if args.map:
        sys.stdout.write(map_table(rubric))
        return 0
    if args.scores is None:
        ap.error("give a score file, for example scores/mine.toml (or --map)")
    record, problems = load_scores(args.scores, rubric)
    if problems:
        print(f"{args.scores}: {len(problems)} problem{'s' * (len(problems) > 1)} to fix before it can be scored")
        for p in problems:
            print(f"  - {p}")
        return 2
    card = score(record, rubric)
    md, js = write_outputs(card, rubric, args.out)
    print(summary(card, rubric))
    for path in (md, js):
        try:
            print(f"  wrote {path.relative_to(ROOT).as_posix()}")
        except ValueError:
            print(f"  wrote {path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
