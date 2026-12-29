"""Score recorded predictions: macro-F1 per intent with a paired bootstrap interval, JSON field accuracy, valid
JSON, slices by language, and the lab's acceptance rule.

    uv run python -m pravah_router.evaluate                          # the recorded run in fixtures/
    uv run python -m pravah_router.evaluate --dir out/predictions    # your own run (same file names)

Both systems' outputs go through the same parser and the same scorer, on the same tickets:

- `parse_output` reads the first JSON object in the reply; if there is none it salvages `"key": value` pairs, so
  a reply that is almost JSON still gets credit for the fields it states (counted as invalid JSON all the same).
- The intent is the predicted `issue_category` if it is one of the 12 ids; anything else is a miss.
- `macro_f1` averages the 12 per-intent F1 scores, so every intent counts equally (lesson 12.4).
- `paired_bootstrap` resamples tickets with replacement and scores both systems on the same resample.
- `field_accuracy` uses `score_fields` from the shared ServiceRequest schema (exact match after normalisation).

The rule (lab 12a's "done when"): the tuned model's macro-F1 is at least 0.10 above the few-shot baseline's on the
same tickets. The report also says where the 95% interval sits, because "better" and "better by the promised
margin" are different claims.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from functools import lru_cache
from pathlib import Path
from typing import Any

import numpy as np

from . import config as C
from . import data as D

MARGIN = 0.10              # macro-F1 points the tuned model must gain over the few-shot baseline
BOOTSTRAP = 2000           # resamples
SEED = 0
INVALID = "(invalid)"      # the intent of a reply with no usable issue_category
RECORDED_FEWSHOT_0618 = 0.618   # DATASETS.md: few-shot local.tiny, intent ids only, all 240 test tickets


@lru_cache(maxsize=None)
def schema():
    """The shared ServiceRequest module (labs/data/pravah/schemas/service_request.py)."""
    if str(C.DATA) not in sys.path:
        sys.path.insert(0, str(C.DATA))
    from schemas import service_request

    return service_request


# ------------------------------------------------------------------------------------------------ parsing

_PAIR = re.compile(r'"(?P<key>[a-z_]+)"\s*:\s*(?P<value>"(?:[^"\\]|\\.)*"|\[[^\]]*\]|true|false|null|-?\d+)')


def parse_output(text: str) -> tuple[dict[str, Any], bool]:
    """(fields, valid_json). The first JSON object in the reply when there is one; otherwise every `"key": value`
    pair that can be read on its own. Never raises."""
    start = text.find("{")
    if start >= 0:
        try:
            obj, _ = json.JSONDecoder().raw_decode(text[start:])
            if isinstance(obj, dict):
                return obj, True
        except json.JSONDecodeError:
            pass
    salvaged: dict[str, Any] = {}
    for m in _PAIR.finditer(text):
        try:
            salvaged.setdefault(m.group("key"), json.loads(m.group("value")))
        except json.JSONDecodeError:
            continue
    return salvaged, False


def predicted_intent(fields: dict[str, Any]) -> str:
    value = fields.get(C.INTENT)
    return value if isinstance(value, str) and value in D.intent_ids() else INVALID


def normalise(fields: dict[str, Any]) -> dict[str, Any]:
    """Harmless formatting fixed before scoring, the same for both systems: error codes such as `E17` or `e-17`
    become `E-17`; a code list given as one string becomes a list. Wrong values stay wrong."""
    out = dict(fields)
    codes = out.get("error_codes")
    if isinstance(codes, str):
        codes = [c for c in re.split(r"[,\s]+", codes) if c]
    if isinstance(codes, list):
        fixed = []
        for c in codes:
            try:
                fixed.append(schema().normalise_error_code(str(c)))
            except ValueError:
                fixed.append(str(c))
        out["error_codes"] = fixed
    return out


# ------------------------------------------------------------------------------------------------ metrics

def per_intent_f1(gold: list[str], pred: list[str], labels: list[str]) -> dict[str, dict[str, float]]:
    """Precision, recall, F1 and support for each label. A prediction outside `labels` (an invalid reply) is a
    miss for the gold label and a false positive for nothing. F1 is 0 when precision and recall are both 0."""
    out = {}
    for lab in labels:
        tp = sum(1 for g, p in zip(gold, pred) if g == lab and p == lab)
        fp = sum(1 for g, p in zip(gold, pred) if g != lab and p == lab)
        fn = sum(1 for g, p in zip(gold, pred) if g == lab and p != lab)
        precision = tp / (tp + fp) if tp + fp else 0.0
        recall = tp / (tp + fn) if tp + fn else 0.0
        f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
        out[lab] = {"precision": precision, "recall": recall, "f1": f1, "support": tp + fn}
    return out


def macro_f1(gold: list[str], pred: list[str], labels: list[str]) -> float:
    """The unweighted mean of the per-label F1 scores."""
    scores = per_intent_f1(gold, pred, labels)
    return sum(s["f1"] for s in scores.values()) / len(labels)


def paired_bootstrap(gold: list[str], pred_a: list[str], pred_b: list[str], labels: list[str],
                     n: int = BOOTSTRAP, seed: int = SEED) -> np.ndarray:
    """Differences macro-F1(b) - macro-F1(a) over `n` resamples of the tickets, drawn with replacement; both
    systems are scored on the same resample, which cancels the noise of easy and hard tickets."""
    rng = np.random.default_rng(seed)
    g, a, b = np.array(gold), np.array(pred_a), np.array(pred_b)
    diffs = np.empty(n)
    for k in range(n):
        idx = rng.integers(0, len(g), len(g))
        gs = g[idx].tolist()
        diffs[k] = macro_f1(gs, b[idx].tolist(), labels) - macro_f1(gs, a[idx].tolist(), labels)
    return diffs


def field_accuracy(rows: list[dict[str, Any]], preds: list[dict[str, Any]], fields: tuple[str, ...]) -> dict[str, float]:
    """Share of tickets whose predicted value matches the gold label, per field, plus `mean` over the fields.
    Uses the shared schema's `score_fields` (case and whitespace folded, lists compared as sets)."""
    hits = {f: 0 for f in fields}
    for row, pred in zip(rows, preds):
        for f, ok in schema().score_fields(pred, row["label"], fields=fields).items():
            hits[f] += ok
    acc = {f: hits[f] / len(rows) for f in fields}
    acc["mean"] = sum(acc[f] for f in fields) / len(fields)
    return acc


# ------------------------------------------------------------------------------------------------ the report

def load_predictions(path: Path, rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Recorded replies in the order of `rows`; every ticket must be there exactly once."""
    recs = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.strip():
            r = json.loads(line)
            if r["id"] in recs:
                raise ValueError(f"{path.name}: {r['id']} appears twice")
            recs[r["id"]] = r
    missing = [r["id"] for r in rows if r["id"] not in recs]
    if missing:
        raise ValueError(f"{path.name}: {len(missing)} of {len(rows)} tickets missing (first {missing[0]}); "
                         "finish the run first (the predict command resumes)")
    return [recs[r["id"]] for r in rows]


def validated(row: dict[str, Any], fields: dict[str, Any]) -> dict[str, Any] | None:
    """For the intake target: the reply as a validated ServiceRequest (formats normalised, cross-field rules
    checked against the received time), or None when the schema rejects it."""
    try:
        return schema().ServiceRequest.model_validate(fields, context={"received_at": row["received_at"]}).model_dump()
    except Exception:  # pydantic.ValidationError, or a reply that is not an object of the right shape
        return None


def score_system(rows: list[dict[str, Any]], recs: list[dict[str, Any]], kind: str = "routing") -> dict[str, Any]:
    """Every number of the report for one system. For the intake target a reply the schema accepts is scored
    after validation (normalised formats); a rejected reply is scored as written and counted in schema_valid."""
    fields = C.TARGETS[kind]["fields"] or schema().SCORED_FIELDS
    parsed = [parse_output(r["output"]) for r in recs]
    preds = [normalise(p) for p, _ in parsed]
    schema_ok = None
    if kind == "intake":
        checked = [validated(row, p) for row, p in zip(rows, preds)]
        schema_ok = sum(c is not None for c in checked) / len(rows)
        preds = [c if c is not None else p for c, p in zip(checked, preds)]
    intents = [predicted_intent(p) for p in preds]
    gold = [r["intent"] for r in rows]
    labels = D.intent_ids()
    by_lang = {}
    for lang in ("en", "hi", "hinglish"):
        idx = [i for i, r in enumerate(rows) if r["language"] == lang]
        by_lang[lang] = macro_f1([gold[i] for i in idx], [intents[i] for i in idx], labels)
    return {
        "intents": intents,
        "macro_f1": macro_f1(gold, intents, labels),
        "accuracy": sum(g == p for g, p in zip(gold, intents)) / len(rows),
        "per_intent": per_intent_f1(gold, intents, labels),
        "by_language": by_lang,
        "fields": field_accuracy(rows, preds, fields),
        "valid_json": sum(ok for _, ok in parsed) / len(rows),
        "schema_valid": schema_ok,
        "invalid_intent": sum(p == INVALID for p in intents),
        "mean_output_tokens": float(np.mean([r.get("n_output_tokens") or 0 for r in recs])),
        "mean_prompt_tokens": float(np.mean([r.get("n_prompt_tokens") or 0 for r in recs])),
        "mean_seconds": float(np.mean([r.get("seconds") or 0 for r in recs])),
    }


def compare(rows: list[dict[str, Any]], base: dict[str, Any], tuned: dict[str, Any]) -> dict[str, Any]:
    """The tuned system against the few-shot baseline on the same tickets."""
    gold = [r["intent"] for r in rows]
    diffs = paired_bootstrap(gold, base["intents"], tuned["intents"], D.intent_ids())
    lo, hi = np.percentile(diffs, [2.5, 97.5])
    gain = tuned["macro_f1"] - base["macro_f1"]
    return {
        "gain": gain, "ci95": [float(lo), float(hi)], "share_ahead": float(np.mean(diffs > 0)),
        "only_tuned_right": sum(t == g != b for g, b, t in zip(gold, base["intents"], tuned["intents"])),
        "only_base_right": sum(b == g != t for g, b, t in zip(gold, base["intents"], tuned["intents"])),
        "passes": gain >= MARGIN - 1e-12,
    }


def run(files: dict[str, Path], split: str = "test", kind: str = "routing") -> dict[str, Any]:
    """Score each named prediction file on the split; the first name is the baseline every other is compared to."""
    rows = D.load_split(split)
    systems = {name: score_system(rows, load_predictions(path, rows), kind) for name, path in files.items()}
    base = next(iter(systems))
    comparisons = {name: compare(rows, systems[base], systems[name]) for name in systems if name != base}
    fields = C.TARGETS[kind]["fields"] or schema().SCORED_FIELDS
    return {"split": split, "kind": kind, "rows": rows, "fields": fields, "systems": systems,
            "comparisons": comparisons, "baseline": base}


def standard_files(folder: Path, split: str = "test") -> dict[str, Path]:
    """few-shot, tuned and (when present) the Ollama copy, as predict and ollama_check name them."""
    files = {"few-shot": folder / f"{split}-fewshot.jsonl", "tuned": folder / f"{split}-tuned.jsonl"}
    if (folder / f"{split}-ollama.jsonl").exists():
        files["Ollama Q8_0"] = folder / f"{split}-ollama.jsonl"
    return files


def _f(x: float | None) -> str:
    return "-" if x is None else f"{x:.3f}"


def report(result: dict[str, Any], per_intent: bool = True) -> str:
    systems, names, fields = result["systems"], list(result["systems"]), result["fields"]
    w = max(12, *(len(n) + 2 for n in names))
    head = lambda label: f"{label:<23}"                                         # noqa: E731
    row = lambda label, vals: head(label) + "".join(f"{v:>{w}}" for v in vals)  # noqa: E731
    lines = [f"{len(result['rows'])} {result['split']} tickets, the same for every system", row("", names),
             row("macro-F1, 12 intents", [_f(systems[n]["macro_f1"]) for n in names])]
    for lang in ("en", "hi", "hinglish"):
        lines.append(row(f"  {lang} tickets", [_f(systems[n]["by_language"][lang]) for n in names]))
    lines.append(row("field accuracy", [_f(systems[n]["fields"]["mean"]) for n in names]))
    for f in fields if len(fields) <= 6 else ():
        lines.append(row("  " + f, [_f(systems[n]["fields"][f]) for n in names]))
    lines.append(row("valid JSON", [_f(systems[n]["valid_json"]) for n in names]))
    if result["kind"] == "intake":
        lines.append(row("schema valid", [_f(systems[n]["schema_valid"]) for n in names]))
    lines.append(row("prompt tokens, mean", [f"{systems[n]['mean_prompt_tokens']:.0f}" for n in names]))
    if per_intent:
        lines.append(row("F1 per intent", ["" for _ in names]))
        for lab in D.intent_ids():
            lines.append(row("  " + lab, [_f(systems[n]["per_intent"][lab]["f1"]) for n in names]))
    for name, c in result["comparisons"].items():
        lines.append(f"{name} - {result['baseline']}: {c['gain']:+.3f} macro-F1, 95% paired bootstrap "
                     f"[{c['ci95'][0]:+.3f}, {c['ci95'][1]:+.3f}], ahead in {c['share_ahead']:.0%} of {BOOTSTRAP:,}; "
                     f"right only here {c['only_tuned_right']}, only few-shot {c['only_base_right']}")
    return "\n".join(line.rstrip() for line in lines)


def summary_json(result: dict[str, Any]) -> dict[str, Any]:
    """The numbers a recorded run must reproduce (fixtures/results.json)."""
    keep = ("macro_f1", "accuracy", "by_language", "fields", "valid_json", "schema_valid", "invalid_intent")
    return {"split": result["split"], "kind": result["kind"], "baseline": result["baseline"],
            "systems": {n: {k: s[k] for k in keep} | {"per_intent_f1": {i: v["f1"] for i, v in s["per_intent"].items()}}
                        for n, s in result["systems"].items()},
            "comparisons": result["comparisons"]}


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Score recorded predictions and apply the lab's rule.")
    ap.add_argument("--dir", type=Path, default=C.OUT / "predictions",
                    help="folder with <split>-fewshot.jsonl, <split>-tuned.jsonl and optionally <split>-ollama.jsonl")
    ap.add_argument("--split", default="test", choices=("validation", "test"))
    ap.add_argument("--kind", choices=tuple(C.TARGETS), default="routing")
    ap.add_argument("--json", type=Path, default=None, help="also write the numbers here")
    args = ap.parse_args(argv)
    result = run(standard_files(args.dir, args.split), args.split, args.kind)
    print(report(result))
    if args.json:
        args.json.parent.mkdir(parents=True, exist_ok=True)
        args.json.write_text(json.dumps(summary_json(result), indent=1), encoding="utf-8")
    c = result["comparisons"]["tuned"]
    print(f"rule: tuned at least {MARGIN:.2f} macro-F1 above few-shot on the same tickets: "
          f"{'met' if c['passes'] else 'not met'} ({c['gain']:+.3f})")
    return 0 if c["passes"] else 1


if __name__ == "__main__":
    sys.exit(main())
