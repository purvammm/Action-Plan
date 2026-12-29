"""Run the GGUF copy of the tuned model in Ollama on the test split and compare it with the transformers run.

    uv run python -m pravah_router.ollama_check                       # all 240 test tickets, model pravah-router
    uv run python -m pravah_router.ollama_check --limit 40 --model pravah-router:q4_k_m

Each request is what an application would send: the ticket as the only user message (the system prompt comes from
the Modelfile), "think": false, temperature 0. The check then compares, ticket by ticket, with the predictions the
merged model produced in transformers (out/predictions/test-tuned.jsonl, else fixtures/): the prompt length that
Ollama counted (`prompt_eval_count`) against the transformers prompt, the raw reply, and the parsed fields. The same
prompt length proves the same prompt; differences in the reply then come from the runtime and the quantisation.
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path
from typing import Any

import httpx

from . import config as C
from . import data as D
from . import evaluate as E


def host() -> str:
    h = C.OLLAMA_HOST
    return h if h.startswith("http") else f"http://{h}"


def ask(client: httpx.Client, model: str, row: dict[str, Any], kind: str = "routing") -> dict[str, Any]:
    t0 = time.time()
    r = client.post("/api/chat", json={
        "model": model, "stream": False, "think": False,
        "messages": [{"role": "user", "content": D.user_message(row, kind)}],
        "options": {"temperature": 0, "seed": 0, "num_predict": C.TARGETS[kind]["max_new_tokens"]}})
    r.raise_for_status()
    body = r.json()
    return {"output": body["message"]["content"], "n_prompt_tokens": body.get("prompt_eval_count"),
            "n_output_tokens": body.get("eval_count"), "finish": body.get("done_reason"),
            "seconds": round(time.time() - t0, 2)}


def agreement(rows, reference: list[dict[str, Any]], ollama: list[dict[str, Any]],
              fields: tuple[str, ...] = C.ROUTING_FIELDS) -> dict[str, Any]:
    """How often the Ollama copy says exactly what the transformers run said."""
    same_prompt = sum(a.get("n_prompt_tokens") == b.get("n_prompt_tokens") for a, b in zip(reference, ollama))
    same_text = sum(a["output"].strip() == b["output"].strip() for a, b in zip(reference, ollama))
    pa = [E.normalise(E.parse_output(a["output"])[0]) for a in reference]
    pb = [E.normalise(E.parse_output(b["output"])[0]) for b in ollama]
    same_intent = sum(E.predicted_intent(x) == E.predicted_intent(y) for x, y in zip(pa, pb))
    same_fields = sum(all(E.schema()._canon(x.get(f)) == E.schema()._canon(y.get(f)) for f in fields)
                      for x, y in zip(pa, pb))
    diffs = [{"id": r["id"], "transformers": a["output"], "ollama": b["output"]}
             for r, a, b in zip(rows, reference, ollama) if a["output"].strip() != b["output"].strip()]
    return {"tickets": len(rows), "same_prompt_tokens": same_prompt, "same_reply": same_text,
            "same_intent": same_intent, "same_fields": same_fields, "differences": diffs}


def reference_file(split: str) -> Path:
    mine = C.OUT / "predictions" / f"{split}-tuned.jsonl"
    return mine if mine.exists() else C.FIXTURES / f"{split}-tuned.jsonl"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Score the tuned GGUF in Ollama and compare with transformers.")
    ap.add_argument("--model", default=C.OLLAMA_MODEL)
    ap.add_argument("--limit", type=int, default=0, help="only the first N test tickets")
    ap.add_argument("--out", type=Path, default=None, help="default out/predictions/test-ollama.jsonl")
    ap.add_argument("--max-minutes", type=float, default=25.0)
    ap.add_argument("--kind", choices=tuple(C.TARGETS), default="routing", help="intake for the notebook's model")
    args = ap.parse_args(argv)
    fields = C.TARGETS[args.kind]["fields"] or E.schema().SCORED_FIELDS

    rows = D.load_split("test")[: args.limit or None]
    out = args.out or C.OUT / "predictions" / "test-ollama.jsonl"
    out.parent.mkdir(parents=True, exist_ok=True)
    done = {json.loads(x)["id"] for x in out.read_text(encoding="utf-8").splitlines()} if out.exists() else set()
    client = httpx.Client(base_url=host(), timeout=300)
    try:
        show = client.post("/api/show", json={"model": args.model}).json()
        version = client.get("/api/version").json().get("version")
    except httpx.HTTPError as exc:
        raise SystemExit(f"cannot reach Ollama at {host()} ({exc}); start it with `ollama serve`")
    if "error" in show:
        raise SystemExit(f"Ollama has no model {args.model!r}: create it with `python -m pravah_router.export` "
                         "(README, step 6)")
    details = show.get("details", {})
    print(f"{args.model}: {details.get('quantization_level')} {details.get('family')}, Ollama {version}; "
          f"{len(done)} recorded, {len(rows) - len(done)} to go")
    t0 = time.time()
    with open(out, "a", encoding="utf-8") as f:
        for i, row in enumerate(r for r in rows if r["id"] not in done):
            if time.time() - t0 > args.max_minutes * 60:
                print("paused; run the same command again to resume")
                return 2
            rec = {"id": row["id"], "system": "ollama", "split": "test", "model": args.model,
                   "quantization": details.get("quantization_level"), "ollama": version,
                   **ask(client, args.model, row, args.kind)}
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
            f.flush()
            if (i + 1) % 40 == 0:
                print(f"  {len(done) + i + 1}/{len(rows)}  {rec['seconds']:.2f} s  {rec['output'][:60]!r}", flush=True)
    recs = E.load_predictions(out, rows)
    reference = E.load_predictions(reference_file("test"), rows)
    agree = agreement(rows, reference, recs, fields)
    s = E.score_system(rows, recs, args.kind)
    print(f"Ollama copy on {len(rows)} test tickets: macro-F1 {s['macro_f1']:.3f}, field accuracy "
          f"{s['fields']['mean']:.3f}, valid JSON {s['valid_json']:.3f}, {s['mean_seconds']:.2f} s per ticket")
    print(f"same prompt tokens as transformers {agree['same_prompt_tokens']}/{len(rows)}, same reply "
          f"{agree['same_reply']}/{len(rows)}, same intent {agree['same_intent']}/{len(rows)}, same {len(fields)} fields "
          f"{agree['same_fields']}/{len(rows)}")
    for d in agree["differences"][:5]:
        print(f"  {d['id']}: transformers {d['transformers']}\n  {' ' * len(d['id'])}  ollama       {d['ollama']}")
    (out.with_suffix(".agreement.json")).write_text(json.dumps(agree, indent=1, ensure_ascii=False), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
