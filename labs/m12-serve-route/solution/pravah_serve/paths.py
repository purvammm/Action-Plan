"""Lab 13's routing decision measured with this lab's recordings, and the policy file this lab recommends for it.

Lab 13's service (labs/m13-ship-it) routes a customer turn in code first (an emergency to a hand-over, a booking or
vehicle ID to the agent), then by a classifier's intent and probability: at or above `path_threshold` the intent's
path (`answer` or `agent`), below it `open_path`. So what a triage system must get right there is the path, a
coarser target than the intent: a `warranty` ticket read as `charging_problem` still reaches the documents.

This module scores every triage system of this lab on that decision, on the 150 validation and 240 test tickets:

- the tuned router (llama-server recordings), with the path threshold applied to its intent probability;
- the hosted tiers' stand-ins and the cascade, as recorded;
- lab 13's default classifier, char 2-5 gram TF-IDF with logistic regression fitted on lab 12a's 1,164 clean training
  tickets, rebuilt here with lab 13's exact settings (it fits in about 2 seconds, so it is recomputed, not recorded).

`check_policy` applies lab 13's start-up checks (`Policy.check` in labs/m13-ship-it/solution/pravah_ship/router.py)
to routing/router-policy.yaml, so a policy that lab 13 would refuse fails here first.
"""
from __future__ import annotations

import inspect
import warnings
from functools import lru_cache
from pathlib import Path
from typing import Any

import numpy as np
import yaml

from . import config as C

POLICY_FILE = C.LAB / "routing" / "router-policy.yaml"
PATHS = ("answer", "agent", "handover")
GRID = (0.0, 0.2, 0.35, 0.5, 0.6, 0.7, 0.78, 0.8, 0.9, 0.95)


def load_policy(path: Path = POLICY_FILE) -> dict[str, Any]:
    return yaml.safe_load(path.read_text(encoding="utf-8"))


def check_policy(doc: dict[str, Any]) -> list[str]:
    """Lab 13's checks (router.py, Policy.check), plus the keys its loader reads without a default."""
    _, D, _, _ = C.router()
    intents = set(D.intent_ids())
    problems = [f"missing key {k!r}" for k in ("version", "policy", "paths", "classifier") if k not in doc]
    if problems:
        return problems
    paths, rules = dict(doc["paths"]), dict(doc.get("rules") or {})
    if doc["policy"] not in ("cascade", "single"):
        problems.append(f"policy must be cascade or single, not {doc['policy']!r}")
    if set(paths) != intents:
        problems.append(f"paths must name the 12 intents (unknown {sorted(set(paths) - intents)}, "
                        f"missing {sorted(intents - set(paths))})")
    for where, path in [*paths.items(), *rules.items(), ("open_path", doc.get("open_path", "answer"))]:
        if path not in PATHS:
            problems.append(f"{where}: path {path!r} is not one of {PATHS}")
    tiers = [*(doc.get("tiers") or {}).values(), doc.get("open_tier", "large"), doc.get("single_tier", "large")]
    problems += [f"tier {t!r} is not small or large" for t in tiers if t not in ("small", "large")]
    if (doc["classifier"] or {}).get("kind") not in ("tfidf", "model"):
        problems.append("classifier.kind must be tfidf or model")
    th, pth = float(doc.get("threshold", 0.5)), float(doc.get("path_threshold", 0.0))
    if not 0 <= pth <= th <= 1:
        problems.append("thresholds must satisfy 0 <= path_threshold <= threshold <= 1")
    for tier, route in (doc.get("price_as") or {}).items():
        from .cost import price_table
        if route not in price_table()["prices"]:
            problems.append(f"price_as.{tier}: {route} is not in the dated price table")
    return problems


@lru_cache(maxsize=None)
def tfidf_classifier():
    """Lab 13's TfidfClassifier, the same pipeline and settings (its `alpha` or `C` switch included)."""
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.linear_model import LogisticRegression
    from sklearn.pipeline import make_pipeline

    _, D, _, _ = C.router()
    rows = D.load_split("train")
    strength = {"alpha": 0.1} if "alpha" in inspect.signature(LogisticRegression).parameters else {"C": 10}
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        return make_pipeline(
            TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), sublinear_tf=True, min_df=2),
            LogisticRegression(max_iter=300, solver="saga", random_state=0, **strength)).fit(
                [r["text"] for r in rows], [r["intent"] for r in rows])


def tfidf_predictions(rows: list[dict[str, Any]]) -> tuple[list[str], list[float]]:
    model = tfidf_classifier()
    p = model.predict_proba([r["text"] for r in rows])
    return [str(x) for x in model.classes_[p.argmax(1)]], [float(x) for x in p.max(1)]


def path_accuracy(gold: list[str], pred: list[str], conf: list[float] | None, paths: dict[str, str],
                  threshold: float = 0.0, open_path: str = "answer") -> float:
    """Share of tickets sent to their gold intent's path; below `threshold` a ticket goes to `open_path`. An intent
    the policy does not name (an unreadable reply) counts as `open_path`, as lab 13's router treats it."""
    conf = conf if conf is not None else [1.0] * len(pred)
    chosen = [paths.get(p, open_path) if c >= threshold else open_path for p, c in zip(pred, conf)]
    return sum(c == paths[g] for c, g in zip(chosen, gold)) / len(gold)


def best_threshold(gold, pred, conf, paths, open_path="answer", grid=GRID) -> dict[str, float]:
    """The path threshold with the highest path accuracy on these tickets (the lowest one on a tie)."""
    scores = [(path_accuracy(gold, pred, conf, paths, t, open_path), -t) for t in grid]
    acc, neg_t = max(scores)
    return {"threshold": -neg_t, "path_accuracy": acc}


def analyse(systems: dict[str, dict[str, list[str]]], confidences: dict[str, dict[str, list[float]]],
            gold: dict[str, list[str]], doc: dict[str, Any]) -> dict[str, Any]:
    """Path accuracy of every system on every split it was recorded on. `systems[name][split]` is the list of
    predicted intents; `confidences[name][split]` the probabilities for the systems that have one (the tuned
    router and TF-IDF), whose path threshold is chosen on validation and applied to test once."""
    paths, open_path = doc["paths"], doc.get("open_path", "answer")
    out: dict[str, Any] = {"open_path": open_path, "lab13_path_threshold": 0.35, "systems": {}}
    for name, by_split in systems.items():
        row: dict[str, Any] = {}
        for split, pred in by_split.items():
            row[split] = {"all": path_accuracy(gold[split], pred, None, paths, 0.0, open_path)}
        if name in confidences:
            cv, ct = confidences[name]["validation"], confidences[name]["test"]
            pick = best_threshold(gold["validation"], by_split["validation"], cv, paths, open_path)
            row["chosen"] = pick | {"test": path_accuracy(gold["test"], by_split["test"], ct, paths,
                                                          pick["threshold"], open_path)}
            row["at_lab13"] = {s: path_accuracy(gold[s], by_split[s], confidences[name][s], paths, 0.35, open_path)
                               for s in ("validation", "test")}
            row["curve_validation"] = [{"threshold": t, "path_accuracy": path_accuracy(
                gold["validation"], by_split["validation"], cv, paths, t, open_path)} for t in GRID]
        out["systems"][name] = row
    return out
