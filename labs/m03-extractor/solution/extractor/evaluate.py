"""Measure the extractor: field accuracy (overall, per field, per language, per split), schema violations, invalid
results, repairs, the unknown path, latency, tokens and cost per 1,000 emails.

  python -m extractor.evaluate --prompt v3 --split all                                   # live, local model (Ollama)
  python -m extractor.evaluate --prompt v3 --split all --replay fixtures/responses.jsonl  # offline replay
  python -m extractor.evaluate --prompt v2 --split dev --limit 10 --record fixtures/responses.jsonl  # live, saved
  python -m extractor.evaluate --model gemini:gemini-3.5-flash-lite --split test         # hosted, needs a key

Recorded answers are keyed by prompt id, model, email id and attempt, and carry a fingerprint of the exact request
(system, messages, schema, parameters). A replay refuses an answer whose request has changed since it was recorded,
and a --record run only calls the model for what is missing or stale, so an interrupted run resumes where it stopped.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import statistics
import sys
import time
from collections import defaultdict
from pathlib import Path

import httpx
import jsonschema
from llmkit import Client, LLMError, PriceTable, Result, Usage
from pydantic import ValidationError

from . import prompt as P
from .data import LAB, ServiceRequest, emails, labels, score_fields, split
from .extract import SCHEMA, extract_one

HOSTED_FOR_COMPARISON = ("gemini:gemini-3.5-flash-lite", "openai:gpt-6-luna")
PROVIDERS = ("openai", "anthropic", "gemini", "ollama")
PRICES = LAB.parent / "m02-llmkit" / "prices.json"
TARGET = 0.90                                     # the lab's bar: field accuracy over the 57 non-example emails


class MissingRecording(LookupError):
    """A replay needed an answer that was never recorded."""


class StaleRecording(LookupError):
    """A recorded answer belongs to a different request: the prompt, examples, schema or repair turn changed."""


def route_for(model: str) -> str:
    """'qwen3.5:4b' is a local Ollama tag; 'gemini:gemini-3.5-flash-lite' already names its provider."""
    return model if model.partition(":")[0] in PROVIDERS else f"ollama:{model}"


def fingerprint(req) -> str:
    """A short hash of everything the model sees and every generation parameter."""
    body = req.model_dump(mode="json", exclude={"feature", "tenant"})
    blob = json.dumps(body, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(blob.encode("utf-8")).hexdigest()[:16]


def runtime_of(route: str) -> str:
    provider = route.partition(":")[0]
    if provider != "ollama":
        return provider
    host = os.environ.get("OLLAMA_HOST") or "http://127.0.0.1:11434"
    host = host if "://" in host else "http://" + host
    try:
        return "ollama " + httpx.get(f"{host}/api/version", timeout=5).json()["version"]
    except (httpx.HTTPError, ValueError, KeyError):
        return "ollama"


class Recorded:
    """Wraps a live client (or none, for replay) and a JSONL file of answers keyed by prompt, model, email, attempt."""

    def __init__(self, path: Path | None, live: Client | None, model: str):
        self.path, self.live, self.model = path, live, model
        self.provider = route_for(model).partition(":")[0]
        self.runtime = runtime_of(route_for(model)) if live else ""
        self.store: dict[str, dict] = {}
        self.costs: list[float | None] = []                # USD per answer served in this run (None if unknown)
        if path and path.exists():
            for line in path.read_text(encoding="utf-8").splitlines():
                if line.strip():
                    rec = json.loads(line)
                    self.store[rec["key"]] = rec          # a later line for the same key wins (re-recorded)
        self.prompt_id, self.email_id, self.attempt = "", "", 0

    def begin(self, prompt_id: str, email_id: str) -> None:
        self.prompt_id, self.email_id, self.attempt = prompt_id, email_id, 0

    def complete(self, req) -> Result:
        self.attempt += 1
        key = f"{self.prompt_id}|{self.model}|{self.email_id}|{self.attempt}"
        sha = fingerprint(req)
        rec = self.store.get(key)
        if rec is not None and rec.get("request_sha", sha) != sha:
            if self.live is None:
                raise StaleRecording(f"{key} was recorded for a different request (prompt, examples, schema or repair "
                                     "turn changed since); re-record it with: make record")
            rec = None                                     # recording: the old answer is stale, ask again
        if rec is None:
            if self.live is None:
                raise MissingRecording(f"no recorded answer for {key}; record it with: make record")
            res = self.live.complete(req)
            rec = {"key": key, "text": res.text, "stop": res.stop, "input": res.usage.input, "output": res.usage.output,
                   "latency_ms": round(res.latency_ms, 1), "model": self.model,
                   "params": {k: v for k, v in req.model_dump().items()
                              if k in ("temperature", "seed", "max_output_tokens", "options")},
                   "recorded": time.strftime("%Y-%m-%d"), "request_sha": sha, "runtime": self.runtime}
            if self.provider != "ollama" and res.cost_usd is not None:
                rec["cost_usd"] = res.cost_usd
            self.store[key] = rec
            if self.path:
                with self.path.open("a", encoding="utf-8") as fh:
                    fh.write(json.dumps(rec, ensure_ascii=False) + "\n")
        self.costs.append(rec.get("cost_usd"))
        return Result(text=rec["text"], stop=rec["stop"], usage=Usage(input=rec["input"], output=rec["output"]),
                      provider=self.provider, model=self.model, latency_ms=rec["latency_ms"],
                      cost_usd=rec.get("cost_usd"))


def pct(xs: list[float], q: float) -> float:
    xs = sorted(xs)
    return xs[min(len(xs) - 1, max(0, round(q * (len(xs) - 1))))] if xs else 0.0


def eval_ids(prompt: P.Prompt, split_name: str, limit: int | None = None, only: list[str] | None = None) -> list[str]:
    """The emails to score: the split (or `only`) without the prompt's worked examples, which are never scored."""
    return [i for i in (only or split(split_name)) if i not in prompt.examples][:limit]


def run(prompt_version: str, split_name: str, model: str, replay: Path | None, record: Path | None,
        out_dir: Path | None, limit: int | None = None, quiet: bool = False, only: list[str] | None = None) -> dict:
    prompt = P.load(prompt_version.removeprefix("extractor."))
    E, L = emails(), labels()
    dev = set(split("dev"))
    pool = only or split(split_name)
    ids = eval_ids(prompt, split_name, limit, only)
    split_name = "ids" if only else split_name
    route = route_for(model)
    live = None if replay else Client(route, timeout=900, prices=PRICES)
    client = Recorded(replay or record, live, model)
    shape = jsonschema.Draft202012Validator(SCHEMA)
    per_field, per_lang, per_split = defaultdict(list), defaultdict(list), defaultdict(list)
    lat, rows, tin, tout = [], [], [], []
    answers = schema_violations = invalid_results = first_invalid = repaired = fallbacks = to_person = 0
    for n, eid in enumerate(ids, 1):
        client.begin(prompt.id, eid)
        ex = extract_one(client, prompt, E[eid], E, L)
        # Measured, not assumed: every raw answer against the JSON Schema, every final result against the validators.
        for text in ex.raw:
            answers += 1
            try:
                schema_violations += any(True for _ in shape.iter_errors(json.loads(text)))
            except ValueError:
                schema_violations += 1                     # not JSON at all (for example cut off)
        try:
            ServiceRequest.model_validate(ex.request.model_dump(), context={"received_at": E[eid]["received_at"]})
        except ValidationError:
            invalid_results += 1
        scores = score_fields(ex.request, L[eid]["label"], L[eid].get("also_accept"))
        for k, v in scores.items():
            per_field[k].append(v)
        per_lang[E[eid]["language"]].extend(scores.values())
        per_split["dev" if eid in dev else "test"].extend(scores.values())
        first_invalid += ex.attempts > 1 or ex.fallback
        repaired += ex.attempts > 1 and not ex.fallback
        fallbacks += ex.fallback
        to_person += ex.request.needs_human
        lat.append(ex.latency_ms)
        tin.append(ex.tokens_in)
        tout.append(ex.tokens_out)
        rows.append({"id": eid, "attempts": ex.attempts, "fallback": ex.fallback, "errors": ex.errors,
                     "wrong": [k for k, v in scores.items() if not v], "prediction": ex.request.model_dump()})
        if not quiet:
            print(f"[{n}/{len(ids)}] {eid} {E[eid]['language']:8} attempts {ex.attempts} "
                  f"accuracy {sum(scores.values()) / len(scores):.2f}{' (unknown path)' if ex.fallback else ''}", flush=True)
    allv = [v for vs in per_field.values() for v in vs]
    prices = PriceTable.load(PRICES)
    mean_in, mean_out = statistics.mean(tin), statistics.mean(tout)
    cost = {r: round(1000 * (mean_in * p["input"] + mean_out * p["output"]) / 1e6, 4)
            for r in HOSTED_FOR_COMPARISON if (p := prices.prices.get(r))}
    summary = {
        "prompt": prompt.id, "model": model, "split": split_name, "emails": len(ids),
        "source": f"replay of {replay.name}" if replay else "live",
        "excluded_examples": [e for e in prompt.examples if e in pool],
        "field_accuracy": round(sum(allv) / len(allv), 4),
        "per_field": {k: round(sum(v) / len(v), 3) for k, v in per_field.items()},
        "per_language": {k: round(sum(v) / len(v), 3) for k, v in per_lang.items()},
        "per_split": {k: round(sum(v) / len(v), 3) for k, v in sorted(per_split.items())},
        "answers": answers, "schema_violations": schema_violations, "invalid_results": invalid_results,
        "first_answer_invalid": first_invalid, "repaired": repaired, "unknown_path": fallbacks,
        "sent_to_person": round(to_person / len(ids), 3),
        "latency_ms": {"p50": round(pct(lat, 0.5)), "p95": round(pct(lat, 0.95))},
        "tokens_per_email": {"input": round(mean_in), "output": round(mean_out)},
        "usd_per_1000_emails_if_hosted": cost, "prices_checked": prices.checked,
        "usd_per_1000_emails_measured": (round(1000 * sum(client.costs) / len(ids), 4)
                                         if client.costs and None not in client.costs else None),
        "target": TARGET,
    }
    if out_dir:
        out_dir.mkdir(parents=True, exist_ok=True)
        stem = f"{prompt.id}-{split_name}-{model.replace(':', '_')}"
        (out_dir / f"{stem}.predictions.jsonl").write_text(
            "\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n", encoding="utf-8")
        (out_dir / f"{stem}.summary.json").write_text(json.dumps(summary, indent=1, ensure_ascii=False) + "\n",
                                                      encoding="utf-8")
    return summary


def report(s: dict) -> str:
    split_note = (" (" + ", ".join(f"{k} {v:.1%}" for k, v in s["per_split"].items()) + ")"
                  if len(s["per_split"]) > 1 else "")
    weakest = sorted(s["per_field"].items(), key=lambda kv: kv[1])[:4]
    lines = [
        f"{s['prompt']} on {s['split']} ({s['emails']} emails, {s['model']}, {s['source']}): "
        f"field accuracy {s['field_accuracy']:.1%}{split_note}",
        f"answers {s['answers']}: schema violations {s['schema_violations']} | invalid results passed on "
        f"{s['invalid_results']} | first answers invalid {s['first_answer_invalid']} | repaired {s['repaired']} | "
        f"unknown path {s['unknown_path']} | sent to a person {s['sent_to_person']:.0%}",
        "per language: " + ", ".join(f"{k} {v:.1%}" for k, v in s["per_language"].items()),
        "weakest fields: " + ", ".join(f"{k} {v:.0%}" for k, v in weakest),
        f"latency per email p50 {s['latency_ms']['p50'] / 1000:.1f} s, p95 {s['latency_ms']['p95'] / 1000:.1f} s; "
        f"tokens per email {s['tokens_per_email']['input']} in, {s['tokens_per_email']['output']} out",
        "USD per 1,000 emails at hosted list prices for the same tokens, no caching: "
        + ", ".join(f"{k} {v:.2f}" for k, v in s["usd_per_1000_emails_if_hosted"].items())
        + f" (prices checked {s['prices_checked']})",
    ]
    if s["usd_per_1000_emails_measured"] is not None:
        lines.append(f"USD per 1,000 emails measured on this run: {s['usd_per_1000_emails_measured']:.2f}")
    return "\n".join(lines)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--prompt", default="v3")
    ap.add_argument("--split", default="all", choices=["dev", "test", "all"])
    ap.add_argument("--model", default="qwen3.5:4b", help="an Ollama tag, or provider:model for a hosted route")
    ap.add_argument("--replay", type=Path, help="answer only from this JSONL of recorded answers (offline)")
    ap.add_argument("--record", type=Path, help="call the model for missing answers and append them to this JSONL")
    ap.add_argument("--limit", type=int, help="only the first N emails of the split")
    ap.add_argument("--ids", help="comma-separated email ids instead of a split, for example EM-001,EM-022")
    ap.add_argument("--out", type=Path, default=LAB / "out")
    ap.add_argument("--quiet", action="store_true", help="no line per email")
    ap.add_argument("--min-accuracy", type=float, help="exit 1 unless field accuracy reaches this and nothing invalid passes")
    a = ap.parse_args()
    try:
        s = run(a.prompt, a.split, a.model, a.replay, a.record, a.out, a.limit, a.quiet,
                a.ids.split(",") if a.ids else None)
    except LookupError as exc:
        print(f"FAIL: {exc}")
        sys.exit(2)
    except NotImplementedError as exc:
        print(f"FAIL: {exc} is not written yet")
        sys.exit(2)
    except LLMError as exc:                                  # no key, server down, budget: say so, no traceback
        print(f"FAIL: the model call failed: {exc}")
        sys.exit(2)
    if not a.quiet:
        print()
    print(report(s))
    if a.min_accuracy is not None:
        ok = s["field_accuracy"] >= a.min_accuracy and s["schema_violations"] == 0 and s["invalid_results"] == 0
        print(f"check {'passed' if ok else 'failed'}: field accuracy {s['field_accuracy']:.1%} against a bar of "
              f"{a.min_accuracy:.0%}, schema violations {s['schema_violations']}, invalid results {s['invalid_results']}")
        sys.exit(0 if ok else 1)

if __name__ == "__main__":
    main()
