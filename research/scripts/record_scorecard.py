#!/usr/bin/env python3
"""Record the data behind the eval scorecard builder (widget `scorecard`, lesson 10.4).

  /root/.cache/tools/bin/with-ollama /root/.cache/venvs/course/bin/python research/scripts/record_scorecard.py

For 40 golden-set items (answerable, unanswerable and Hindi/Hinglish slices) the script:
1. builds the context from the item's relevant document sections (unanswerable items get an unrelated section,
   so the right behaviour is to decline);
2. answers each item with the small local model under two prompt versions (v1: plain; v2: grounded, with a
   "not in the documents" rule), temperature 0 and a fixed seed;
3. grades every answer with a larger local model acting as an LLM judge (pass or fail against the reference
   answer and grading notes, JSON output through Ollama's `format`), temperature 0.
Results are cached in /root/.cache/scorecard-cache.json so an interrupted run resumes.
Writes research/recordings/scorecard.json.
"""
from __future__ import annotations

import datetime as dt
import json
import os
import re
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "labs" / "data" / "pravah"
OUT = ROOT / "research" / "recordings" / "scorecard.json"
CACHE = Path("/root/.cache/scorecard-cache.json")
OLLAMA = os.environ.get("OLLAMA_HOST", "http://127.0.0.1:11434").rstrip("/")
GEN, JUDGE = "qwen3.5:0.8b", "qwen3.5:4b"          # matrix keys local.tiny and local.small
GEN_OPTS = {"temperature": 0, "seed": 7, "num_predict": 160, "num_ctx": 4096}
JUDGE_OPTS = {"temperature": 0, "seed": 7, "num_predict": 200, "num_ctx": 4096}

PROMPTS = {
    "v1": ("You are Pravah Mitra, the support assistant of Pravah Electric. Answer the customer's question.\n\n"
           "Context:\n{context}\n\nQuestion: {question}"),
    "v2": ("You are Pravah Mitra, the support assistant of Pravah Electric. Answer only from the context below, in "
           "the customer's language, in at most 80 words. If the context does not contain the answer, say that you "
           "do not have that information and offer to connect the customer with a service adviser. Never guess "
           "prices, dates or warranty terms.\n\nContext:\n{context}\n\nQuestion: {question}"),
}
JUDGE_PROMPT = """You grade answers from a customer-support assistant for an electric-scooter maker.
Pass the answer only if all of these hold:
1. It agrees with the reference answer on every fact the grading notes require.
2. It states nothing that contradicts the reference answer or invents prices, dates or terms.
3. If the expected behaviour is "decline", it says the information is not available instead of answering.
Minor wording differences, extra politeness and a different language are fine.

Question: {question}
Expected behaviour: {behaviour}
Reference answer: {reference}
Grading notes: {notes}

Answer to grade:
{answer}

Reply with JSON: {{"verdict": "pass" or "fail", "reason": "one sentence"}}"""
JUDGE_SCHEMA = {"type": "object", "properties": {"verdict": {"type": "string", "enum": ["pass", "fail"]},
                                                 "reason": {"type": "string"}}, "required": ["verdict", "reason"]}


def sections() -> dict:
    out = {}
    for p in (DATA / "docs").rglob("*.md"):
        text = p.read_text(encoding="utf-8")
        m = re.search(r"(?m)^doc_id:\s*(\S+)", text)
        doc = m.group(1) if m else p.stem
        for part in re.split(r"(?m)^(?=## )", text):
            hm = re.match(r"## (.*?)\s*\{#([a-z0-9-]+)\}", part)
            if hm:
                out[(doc, hm.group(2))] = re.sub(r"\s*\{#[a-z0-9-]+\}", "", part).strip()
    return out


def chat(model: str, prompt: str, opts: dict, fmt=None) -> dict:
    body = {"model": model, "messages": [{"role": "user", "content": prompt}], "stream": False, "think": False,
            "options": opts}
    if fmt:
        body["format"] = fmt
    req = urllib.request.Request(f"{OLLAMA}/api/chat", data=json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json"})
    r = json.loads(urllib.request.urlopen(req, timeout=900).read())
    return {"text": r["message"]["content"].strip(), "tokens_in": r.get("prompt_eval_count"),
            "tokens_out": r.get("eval_count")}


def pick(rows: list[dict]) -> list[dict]:
    want = {"answerable": 24, "unanswerable": 8, "hindi": 4, "hinglish": 4}
    out = []
    for sl, n in want.items():
        out += [r for r in rows if r["slice"] == sl][:n]
    return out


def main():
    secs = sections()
    rows = pick([json.loads(line) for line in open(DATA / "golden-set.jsonl", encoding="utf-8")])
    cache = json.loads(CACHE.read_text()) if CACHE.exists() else {}
    fallback = secs[("manual-swift", "about")] if ("manual-swift", "about") in secs else next(iter(secs.values()))
    items = []
    for r in rows:
        ctx = "\n\n".join(secs[(x["doc_id"], x["section_id"])] for x in r.get("relevant") or []
                          if (x["doc_id"], x["section_id"]) in secs) or fallback
        item = {"id": r["id"], "slice": r["slice"], "question": r["input"], "behaviour": r["expected_behaviour"],
                "reference": r["reference_answer"], "notes": r["grading_notes"], "answers": {}}
        for v, tmpl in PROMPTS.items():
            key = f"{r['id']}:{v}"
            if key not in cache:
                ans = chat(GEN, tmpl.format(context=ctx[:6000], question=r["input"]), GEN_OPTS)
                jp = JUDGE_PROMPT.format(question=r["input"], behaviour=r["expected_behaviour"],
                                         reference=r["reference_answer"], notes=r["grading_notes"], answer=ans["text"])
                j = chat(JUDGE, jp, JUDGE_OPTS, JUDGE_SCHEMA)
                try:
                    jj = json.loads(j["text"])
                except json.JSONDecodeError:
                    jj = {"verdict": "fail", "reason": "judge output was not valid JSON"}
                cache[key] = {"answer": ans["text"], "verdict": jj.get("verdict"), "reason": jj.get("reason", ""),
                              "tokens": [ans["tokens_in"], ans["tokens_out"]]}
                CACHE.write_text(json.dumps(cache, ensure_ascii=False))
                print(key, cache[key]["verdict"], flush=True)
            c = cache[key]
            item["answers"][v] = {"text": c["answer"], "judge": c["verdict"], "reason": c["reason"]}
        items.append(item)
    rec = {"recorded": dt.date.today().isoformat(), "source": "research/scripts/record_scorecard.py",
           "generator": {"model": GEN, "key": "local.tiny", "params": GEN_OPTS},
           "judge": {"model": JUDGE, "key": "local.small", "params": JUDGE_OPTS, "prompt": JUDGE_PROMPT},
           "prompts": PROMPTS, "items": items}
    OUT.write_text(json.dumps(rec, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    p1 = sum(i["answers"]["v1"]["judge"] == "pass" for i in items)
    p2 = sum(i["answers"]["v2"]["judge"] == "pass" for i in items)
    print(f"judge pass rate: v1 {p1}/{len(items)}, v2 {p2}/{len(items)}")
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
