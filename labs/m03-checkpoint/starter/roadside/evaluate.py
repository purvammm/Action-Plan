"""Run the roadside extractor over a split and report the contract (schema violations, first answers rejected,
repairs, emails sent to a person) and, through grade.py, field accuracy.

  python -m roadside.evaluate --split dev                                        # live, local model (Ollama)
  python -m roadside.evaluate --split dev --record out/starter-answers.jsonl      # live, and keep the answers
  python -m roadside.evaluate --split dev --replay out/starter-answers.jsonl      # offline, your recorded answers

Run the test split once, at the end. Predictions go to out/<package>-<split>.predictions.jsonl.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import statistics
import sys
import time
from pathlib import Path

import jsonschema
from llmkit import Client, LLMError, Result, Usage

from . import prompt as P
from .data import PKG_DIR, ROOT, emails, split
from .extract import extract_one
from .schema import export_schema

sys.path.insert(0, str(ROOT))
import grade  # noqa: E402  (labs/m03-checkpoint/grade.py)

PROVIDERS = ("openai", "anthropic", "gemini", "ollama")


def route_for(model: str) -> str:
    """'qwen3.5:4b' is a local Ollama tag; 'gemini:gemini-3.5-flash-lite' already names its provider."""
    return model if model.partition(":")[0] in PROVIDERS else f"ollama:{model}"


class MissingRecording(LookupError):
    pass


class StaleRecording(LookupError):
    pass


def fingerprint(req) -> str:
    body = req.model_dump(mode="json", exclude={"feature", "tenant"})
    return hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
                          .encode("utf-8")).hexdigest()[:16]


class Recorded:
    """A live client, a replay from a JSONL file of answers, or both (record: call only for missing answers)."""

    def __init__(self, path: Path | None, live: Client | None, model: str):
        self.path, self.live, self.model, self.key, self.attempt = path, live, model, "", 0
        self.provider = route_for(model).partition(":")[0]
        self.store: dict[str, dict] = {}
        if path and path.exists():
            for line in path.read_text(encoding="utf-8").splitlines():
                if line.strip():
                    rec = json.loads(line)
                    self.store[rec["key"]] = rec           # a later line for the same key wins

    def begin(self, prompt_id: str, email_id: str) -> None:
        self.key, self.attempt = f"{prompt_id}|{self.model}|{email_id}", 0

    def complete(self, req) -> Result:
        self.attempt += 1
        key, sha = f"{self.key}|{self.attempt}", fingerprint(req)
        rec = self.store.get(key)
        if rec is not None and rec["request_sha"] != sha:
            if self.live is None:
                raise StaleRecording(f"{key} was recorded for a different request; record it again")
            rec = None
        if rec is None:
            if self.live is None:
                raise MissingRecording(f"no recorded answer for {key}")
            res = self.live.complete(req)
            rec = {"key": key, "text": res.text, "stop": res.stop, "input": res.usage.input, "output": res.usage.output,
                   "latency_ms": round(res.latency_ms, 1), "model": self.model,
                   "params": {k: v for k, v in req.model_dump().items()
                              if k in ("temperature", "seed", "max_output_tokens", "options")},
                   "recorded": time.strftime("%Y-%m-%d"), "request_sha": sha}
            self.store[key] = rec
            if self.path:
                self.path.parent.mkdir(parents=True, exist_ok=True)
                with self.path.open("a", encoding="utf-8") as fh:
                    fh.write(json.dumps(rec, ensure_ascii=False) + "\n")
        return Result(text=rec["text"], stop=rec["stop"], usage=Usage(input=rec["input"], output=rec["output"]),
                      provider=self.provider, model=self.model, latency_ms=rec["latency_ms"])


def run(split_name: str, model: str = "qwen3.5:4b", replay: Path | None = None, record: Path | None = None,
        out_dir: Path | None = None, version: str = "1.0.0", quiet: bool = False) -> dict:
    prompt = P.load("roadside", version)
    E = emails()
    client = Recorded(replay or record, None if replay else Client(route_for(model), timeout=900), model)
    shape = jsonschema.Draft202012Validator(export_schema())
    rows, lat, tin, tout = [], [], [], []
    answers = violations = first_invalid = repaired = emergency = failed = 0
    for n, eid in enumerate(split(split_name), 1):
        client.begin(prompt.id, eid)
        o = extract_one(client, prompt, E[eid])
        for text in o.raw:
            answers += 1
            try:
                violations += any(True for _ in shape.iter_errors(json.loads(text)))
            except ValueError:
                violations += 1
        first_invalid += o.attempts > 1 or o.record is None
        repaired += o.attempts > 1 and o.record is not None
        emergency += o.record is not None and o.record.priority == "emergency"
        failed += o.record is None
        lat.append(o.latency_ms)
        tin.append(o.tokens_in)
        tout.append(o.tokens_out)
        rows.append({"id": eid, "prediction": o.record.model_dump() if o.record else None, "to_person": o.to_person,
                     "reason": o.reason, "attempts": o.attempts, "errors": o.errors})
        if not quiet:
            print(f"[{n}] {eid} attempts {o.attempts}" + (f" -> person ({o.reason.split(':')[0]})" if o.to_person else ""),
                  flush=True)
    summary = {"prompt": prompt.id, "model": model, "split": split_name, "emails": len(rows),
               "source": f"replay of {replay.name}" if replay else "live", "answers": answers,
               "schema_violations": violations, "first_answer_invalid": first_invalid, "repaired": repaired,
               "to_person": {"emergency": emergency, "no_valid_record": failed},
               "latency_ms": {"p50": round(statistics.median(lat)), "max": round(max(lat))},
               "tokens_per_email": {"input": round(statistics.mean(tin)), "output": round(statistics.mean(tout))},
               "grade": grade.grade(rows, split_name)}
    if out_dir:
        out_dir.mkdir(parents=True, exist_ok=True)
        path = out_dir / f"{PKG_DIR.name}-{split_name}.predictions.jsonl"
        path.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8")
        summary["predictions"] = str(path)
    return summary


def report(s: dict) -> str:
    p = s["to_person"]
    head = [f"{s['prompt']} on {s['split']} ({s['emails']} emails, {s['model']}, {s['source']})",
            f"answers {s['answers']}: schema violations {s['schema_violations']} | first answers rejected "
            f"{s['first_answer_invalid']} | repaired {s['repaired']} | to a person: {p['emergency']} emergencies, "
            f"{p['no_valid_record']} without a valid record",
            f"latency per email p50 {s['latency_ms']['p50'] / 1000:.1f} s, max {s['latency_ms']['max'] / 1000:.1f} s; "
            f"tokens per email {s['tokens_per_email']['input']} in, {s['tokens_per_email']['output']} out"]
    return "\n".join(head) + "\n" + grade.report(s["grade"], show_values=s["split"] == "dev")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--split", default="dev", choices=["dev", "test", "all"])
    ap.add_argument("--model", default="qwen3.5:4b", help="an Ollama tag, or provider:model for a hosted route")
    ap.add_argument("--version", default="1.0.0", help="prompt version: prompts/roadside/<version>.yaml")
    ap.add_argument("--replay", type=Path)
    ap.add_argument("--record", type=Path)
    ap.add_argument("--out", type=Path, default=ROOT / "out")
    ap.add_argument("--quiet", action="store_true")
    ap.add_argument("--check", action="store_true", help="exit 1 on any schema violation")
    a = ap.parse_args()
    try:
        s = run(a.split, a.model, a.replay, a.record, a.out, a.version, a.quiet)
    except LookupError as exc:
        print(f"FAIL: {exc}")
        sys.exit(2)
    except (NotImplementedError, FileNotFoundError) as exc:
        print(f"FAIL: {exc}")
        sys.exit(2)
    except LLMError as exc:                                  # no key, server down, budget: say so, no traceback
        print(f"FAIL: the model call failed: {exc}")
        sys.exit(2)
    print(report(s))
    if a.check and s["schema_violations"]:
        print(f"check failed: {s['schema_violations']} answers broke the JSON Schema")
        sys.exit(1)


if __name__ == "__main__":
    main()
