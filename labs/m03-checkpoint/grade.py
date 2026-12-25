"""Grade roadside predictions against the dispatch team's expected records.

  python grade.py out/starter-dev.predictions.jsonl
  python grade.py out/starter-test.predictions.jsonl --split test      # once, at the end

Input: JSONL rows {"id": "RS-001", "prediction": {...} or null}, as written by `python -m roadside.evaluate`.
Labels: labs/data/pravah/emails/roadside-labels.jsonl. Every intake field except `location` is compared by exact
match after case and whitespace normalisation (lists in any order), and the email's `also_accept` values also count.
`location` is free text: it is right when it contains every one of the email's `location_keywords`. A prediction
that is null (sent to a person without a record) or that lacks a field scores zero on those fields.

For the test split the report names wrong fields but never prints the expected values.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PRAVAH = Path(os.environ.get("PRAVAH_DATA") or ROOT.parent / "data" / "pravah").resolve()


def _jsonl(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def labels() -> dict[str, dict]:
    return {r["id"]: r for r in _jsonl(PRAVAH / "emails" / "roadside-labels.jsonl")}


def split_ids(name: str) -> list[str]:
    s = json.loads((PRAVAH / "emails" / "splits.json").read_text(encoding="utf-8"))["roadside"]
    return s["dev"] + s["test"] if name == "all" else list(s[name])


def language_of(eid: str) -> str:
    return next(e["language"] for e in _jsonl(PRAVAH / "emails" / "roadside.jsonl") if e["id"] == eid)


def canon(value):
    if isinstance(value, str):
        return " ".join(unicodedata.normalize("NFC", value).casefold().split())
    if isinstance(value, list):
        return sorted(canon(v) for v in value)
    return value


def location_ok(predicted, keywords: list[str]) -> bool:
    text = canon(predicted) if isinstance(predicted, str) else ""
    return bool(text) and all(canon(k) in text for k in keywords)


def grade(rows: list[dict], split_name: str = "dev") -> dict:
    """Per-field accuracy over the split's emails; rows for other emails are ignored."""
    gold = labels()
    ids = split_ids(split_name)
    fields = list(gold[ids[0]]["label"])                     # the intake's field names, in its order
    by_id = {r["id"]: r.get("prediction") for r in rows}
    per_field, per_lang, wrong, contract = defaultdict(list), defaultdict(list), {}, {}
    for eid in ids:
        pred, g = by_id.get(eid), gold[eid]
        if isinstance(pred, dict):
            extra, absent = sorted(set(pred) - set(fields)), sorted(set(fields) - set(pred))
            if extra or absent:
                contract[eid] = {"extra": extra, "missing": absent}
        else:
            pred = {}
        marks = {}
        for f in fields:
            if f == "location":
                marks[f] = location_ok(pred.get(f), g["location_keywords"])
            else:
                accepted = [g["label"][f], *g.get("also_accept", {}).get(f, [])]
                marks[f] = f in pred and canon(pred[f]) in [canon(a) for a in accepted]
        for f, ok in marks.items():
            per_field[f].append(ok)
        per_lang[language_of(eid)].extend(marks.values())
        bad = [f for f, ok in marks.items() if not ok]
        if bad:
            wrong[eid] = {f: {"predicted": pred.get(f),
                              "expected": g["label"][f] if split_name == "dev" else None} for f in bad}
    allv = [v for vs in per_field.values() for v in vs]
    return {"split": split_name, "emails": len(ids), "graded": sum(1 for i in ids if isinstance(by_id.get(i), dict)),
            "missing_predictions": [i for i in ids if not isinstance(by_id.get(i), dict)],
            "field_accuracy": round(sum(allv) / len(allv), 4) if allv else 0.0,
            "per_field": {f: round(sum(v) / len(v), 3) for f, v in per_field.items()},
            "per_language": {k: round(sum(v) / len(v), 3) for k, v in sorted(per_lang.items())},
            "contract_problems": contract, "wrong": wrong}


def report(g: dict, show_values: bool = False) -> str:
    lines = [f"field accuracy on {g['split']}: {g['field_accuracy']:.1%} over {g['emails']} emails "
             f"({g['graded']} with a record; location graded by keywords)",
             "per field: " + ", ".join(f"{f} {v:.0%}" for f, v in g["per_field"].items()),
             "per language: " + ", ".join(f"{k} {v:.0%}" for k, v in g["per_language"].items())]
    if g["missing_predictions"]:
        lines.append("no record (sent to a person or missing): " + ", ".join(g["missing_predictions"]))
    for eid, c in g["contract_problems"].items():
        lines.append(f"{eid}: fields outside the intake {c['extra']}, missing {c['missing']}")
    for eid, fields in g["wrong"].items():
        if show_values:
            lines.append(f"{eid}: " + "; ".join(f"{f} {v['predicted']!r} (expected {v['expected']!r})"
                                                for f, v in fields.items()))
        else:
            lines.append(f"{eid}: wrong {', '.join(fields)}")
    return "\n".join(lines)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("predictions", type=Path)
    ap.add_argument("--split", default="dev", choices=["dev", "test", "all"])
    a = ap.parse_args()
    if not a.predictions.exists():
        sys.exit(f"{a.predictions} not found: run python -m roadside.evaluate --split {a.split} first")
    g = grade(_jsonl(a.predictions), a.split)
    print(report(g, show_values=a.split == "dev"))


if __name__ == "__main__":
    main()
