"""The router: which path answers a customer turn and which model tier runs it, by the policy in router-policy.yaml.

Order of decisions, all in code except the classifier:

1. **Rules.** Smoke, fire or sparks (lab 7's `is_emergency`) go to a hand-over with the emergency text, with no model
   call; a message that names a booking ID, vehicle ID or registration (lab 11's patterns) goes to the agent,
   because only the agent can read records.
2. **The classifier** gives one of lab 12a's 12 intents and a probability. `tfidf` is lesson 12.7's stand-in for the
   tuned model: char 2-5 gram TF-IDF and logistic regression fitted on lab 12a's clean training tickets at start-up.
   `model` asks lab 12a's tuned model through the back end with lab 12a's prompt and parser; its confidence is the
   probability of the intent's tokens (Ollama's logprobs), never a number the model writes about itself.
3. **The cascade.** The probability decides twice. Below `path_threshold` the intent is not trusted with the
   path, and the turn goes to `open_path` (the documents: read-only, the safe default); at or above it, the
   intent's path. Below `threshold` the turn runs on `open_tier` (an unclear turn is an open question for the
   larger model); at or above it, on the path's tier (small). `policy: single` puts every turn on one tier.

Lab 12b measures policies on the golden set; its choice replaces router-policy.yaml without a code change.
"""
from __future__ import annotations

import inspect
import math
import re
import time
import warnings
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import yaml

from . import deps  # noqa: F401
from .backends import ModelCall
from .turn import Models, Turn

from booking_agent.agent import is_emergency  # noqa: E402  (lab 7)
from mitra_shield.defences import IDENTIFIERS  # noqa: E402  (lab 11)
from pravah_router import data as R  # noqa: E402  (lab 12a)

RECORD_KINDS = ("booking_id", "vehicle_id", "registration")
PATHS = ("answer", "agent", "handover")


@dataclass
class Route:
    path: str
    tier: str
    intent: str | None = None
    confidence: float | None = None
    reason: str = ""


@dataclass
class Policy:
    version: str
    policy: str
    threshold: float
    path_threshold: float
    open_path: str
    paths: dict[str, str]
    tiers: dict[str, str]
    open_tier: str
    rules: dict[str, str]
    classifier: dict[str, Any]
    single_tier: str = "large"
    price_as: dict[str, str] = field(default_factory=dict)
    source: str = ""

    @classmethod
    def load(cls, path: Path) -> "Policy":
        doc = yaml.safe_load(path.read_text(encoding="utf-8"))
        p = cls(version=str(doc["version"]), policy=doc["policy"], threshold=float(doc.get("threshold", 0.5)),
                path_threshold=float(doc.get("path_threshold", 0.0)), open_path=doc.get("open_path", "answer"),
                paths=dict(doc["paths"]), tiers=dict(doc.get("tiers") or {}), open_tier=doc.get("open_tier", "large"),
                rules=dict(doc.get("rules") or {}), classifier=dict(doc["classifier"]),
                single_tier=doc.get("single_tier", "large"), price_as=dict(doc.get("price_as") or {}),
                source=str(doc.get("source", "")))
        p.check()
        return p

    def check(self) -> None:
        """Refuse a policy the service cannot run, at start-up rather than on a customer's turn."""
        problems = []
        if self.policy not in ("cascade", "single"):
            problems.append(f"policy must be cascade or single, not {self.policy!r}")
        unknown = set(self.paths) - set(R.intent_ids())
        missing = set(R.intent_ids()) - set(self.paths)
        if unknown or missing:
            problems.append(f"paths must name the 12 intents (unknown {sorted(unknown)}, missing {sorted(missing)})")
        for where, path in [*self.paths.items(), *self.rules.items(), ("open_path", self.open_path)]:
            if path not in PATHS:
                problems.append(f"{where}: path {path!r} is not one of {PATHS}")
        for tier in [*self.tiers.values(), self.open_tier, self.single_tier]:
            if tier not in ("small", "large"):
                problems.append(f"tier {tier!r} is not small or large")
        if self.classifier.get("kind") not in ("tfidf", "model"):
            problems.append("classifier.kind must be tfidf or model")
        if not 0 <= self.path_threshold <= self.threshold <= 1:
            problems.append("thresholds must satisfy 0 <= path_threshold <= threshold <= 1")
        if problems:
            raise SystemExit("router policy: " + "; ".join(problems))


class TfidfClassifier:
    """Lesson 12.7's stand-in for lab 12a's tuned model: an intent and a probability, from lab 12a's tickets."""

    def __init__(self):
        from sklearn.feature_extraction.text import TfidfVectorizer
        from sklearn.linear_model import LogisticRegression
        from sklearn.pipeline import make_pipeline

        rows = R.load_split("train")                 # the 36 flipped labels removed (lab 12a)
        strength = ({"alpha": 0.1} if "alpha" in inspect.signature(LogisticRegression).parameters else {"C": 10})
        t0 = time.perf_counter()
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            self.model = make_pipeline(
                TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), sublinear_tf=True, min_df=2),
                LogisticRegression(max_iter=300, solver="saga", random_state=0, **strength)).fit(
                    [r["text"] for r in rows], [r["intent"] for r in rows])
        self.fit_seconds, self.trained_on = time.perf_counter() - t0, len(rows)

    def classify(self, text: str) -> tuple[str, float]:
        p = self.model.predict_proba([text])[0]
        i = int(p.argmax())
        return str(self.model.classes_[i]), float(p[i])


def intent_probability(logprobs: list[dict[str, Any]], intent: str) -> float:
    """The probability of the intent's own tokens in the reply `{"...","issue_category":"<intent>",...}`."""
    text, spans = "", []
    for lp in logprobs:
        start = len(text)
        text += lp.get("token", "")
        spans.append((start, len(text), float(lp.get("logprob", -math.inf))))
    m = re.search(r'"issue_category"\s*:\s*"(' + re.escape(intent) + ')"', text)
    if not m:
        return 0.0
    a, b = m.span(1)
    return math.exp(sum(lp for s, e, lp in spans if s < b and e > a))


class Router:
    def __init__(self, policy: Policy, models_for_tier):
        self.policy, self.model_for = policy, models_for_tier
        self.tfidf = TfidfClassifier() if policy.classifier["kind"] == "tfidf" else None

    async def classify(self, turn: Turn, text: str) -> tuple[str, float]:
        if self.tfidf is not None:
            return self.tfidf.classify(text)
        from pravah_router import evaluate as E12, prompts as P12
        c = self.policy.classifier
        body = {"model": c["model"], "messages": P12.messages("routing", c.get("prompt", "router.v1"), {"text": text}),
                "think": False, "options": {"temperature": 0, "seed": 7, "num_predict": 96}, "logprobs": True}
        final = await Models(turn).complete(ModelCall(body, "small", "router", c.get("prompt", "router.v1")))
        fields, _ = E12.parse_output(final.content)
        intent = E12.predicted_intent(fields)
        if intent not in self.policy.paths:
            return "general_enquiry", 0.0
        return intent, intent_probability(final.logprobs or [], intent) if final.logprobs else 0.0

    async def decide(self, turn: Turn, text: str) -> Route:
        p = self.policy
        if "emergency" in p.rules and is_emergency(text):
            return Route(p.rules["emergency"], "small", reason="emergency")
        if "own_records" in p.rules and any(IDENTIFIERS[k].search(text.upper()) for k in RECORD_KINDS):
            return Route(p.rules["own_records"], self._tier(p.tiers.get(p.rules["own_records"], "small")),
                         reason="own_records")
        intent, confidence = await self.classify(turn, text)
        path = p.paths[intent] if confidence >= p.path_threshold else p.open_path
        if confidence >= p.threshold:
            return Route(path, self._tier(p.tiers.get(path, "small")), intent, round(confidence, 4), "confident")
        return Route(path, self._tier(p.open_tier), intent, round(confidence, 4), "open")

    def _tier(self, tier: str) -> str:
        return self.policy.single_tier if self.policy.policy == "single" else tier
