"""Record data for the Module 1 widgets (run in the course venv; see research/recordings/README.md).

tokeniser: trains a byte-level BPE (8,000 merges) on the Pravah corpus (English, Hindi, Hinglish) and records
           token counts for sample sentences from two production tokenisers (tiktoken o200k_base, Qwen3.5).
sampling:  records real next-token logits from the hf.small model for five prompts: the top 200 logits plus a
           histogram of the remaining logits, so the widget can renormalise exactly enough at any temperature.

Usage: python research/scripts/record_m01_widgets.py [--merges 8000]
"""
from __future__ import annotations

import argparse
import collections
import datetime as dt
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "labs" / "data" / "pravah"
OUT = ROOT / "research" / "recordings"
HF_SMALL = "Qwen/Qwen3.5-0.8B"

SAMPLES = [
    ("en", "My Swift Pro shows error E-17 after riding through rain. Is it safe to charge?"),
    ("hi", "बारिश में चलाने के बाद मेरे स्विफ्ट प्रो पर E-17 एरर दिख रहा है। क्या चार्ज करना सुरक्षित है?"),
    ("hinglish", "Baarish mein chalane ke baad mere Swift Pro pe E-17 error aa raha hai. Kya charge karna safe hai?"),
    ("en", "Book a periodic service at the Baner centre next Tuesday morning."),
    ("hi", "मुझे अगले मंगलवार सुबह बानेर सेंटर में सर्विस बुक करनी है।"),
    ("hinglish", "Mujhe agle Tuesday subah Baner centre mein service book karni hai."),
]
PROMPTS = [
    "To stop water entering the charging port during the monsoon, always",
    "The dashboard shows error code E-",
    "Your periodic service at the Baner centre costs Rs",
    "Q: Is my battery covered by the warranty?\nA:",
    "मेरे स्कूटर की बैटरी",
]


def corpus_text() -> str:
    parts = []
    for p in sorted((DATA / "docs").rglob("*.md")):
        parts.append(re.sub(r"^---.*?---", "", p.read_text(encoding="utf-8"), flags=re.S))
    for line in (DATA / "faq.jsonl").read_text(encoding="utf-8").splitlines():
        if line.strip():
            r = json.loads(line)
            parts.append(r["question"] + "\n" + r["answer"])
    return "\n".join(parts)


def train_bpe(text: str, n_merges: int):
    """Byte-level BPE on words (pre-split on whitespace boundaries, keeping a leading space like GPT-style)."""
    words = collections.Counter(re.findall(r" ?[^\s]+|\s+", text))
    vocab = {tuple(bytes([b]) for b in w.encode("utf-8")): c for w, c in words.items()}
    merges = []
    for _ in range(n_merges):
        pairs = collections.Counter()
        for sym, c in vocab.items():
            for a, b in zip(sym, sym[1:]):
                pairs[(a, b)] += c
        if not pairs:
            break
        (a, b), _count = pairs.most_common(1)[0]
        merges.append((a, b))
        new = {}
        for sym, c in vocab.items():
            out, i = [], 0
            while i < len(sym):
                if i < len(sym) - 1 and sym[i] == a and sym[i + 1] == b:
                    out.append(a + b)
                    i += 2
                else:
                    out.append(sym[i])
                    i += 1
            new[tuple(out)] = new.get(tuple(out), 0) + c
        vocab = new
    return merges


def record_tokeniser(n_merges: int):
    import tiktoken
    from transformers import AutoTokenizer
    text = corpus_text()
    merges = train_bpe(text, n_merges)
    enc = tiktoken.get_encoding("o200k_base")
    qwen = AutoTokenizer.from_pretrained(HF_SMALL)
    samples = [{"lang": lang, "text": s, "o200k_base": len(enc.encode(s)), "qwen": len(qwen(s)["input_ids"])}
               for lang, s in SAMPLES]
    rec = {"recorded": dt.date.today().isoformat(), "merges": [[a.hex(), b.hex()] for a, b in merges],
           "trained_on": f"Pravah course corpus ({len(text):,} characters: manuals, policies, bulletins, FAQ)",
           "tokenisers": {"o200k_base": "tiktoken o200k_base (OpenAI)", "qwen": f"{HF_SMALL} tokenizer"},
           "samples": samples}
    (OUT / "tokeniser.json").write_text(json.dumps(rec, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"tokeniser: {len(merges)} merges, {len(samples)} samples")


def record_sampling():
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer
    tok = AutoTokenizer.from_pretrained(HF_SMALL)
    model = AutoModelForCausalLM.from_pretrained(HF_SMALL, dtype=torch.float32).eval()
    prompts = []
    for p in PROMPTS:
        ids = tok(p, return_tensors="pt")["input_ids"]
        with torch.no_grad():
            logits = model(ids).logits[0, -1].float()
        vals, idx = torch.sort(logits, descending=True)
        top = [{"t": tok.decode([int(i)]), "l": round(float(v), 3)} for v, i in zip(vals[:200], idx[:200])]
        rest = vals[200:]
        lo = float(rest.min())
        bins = collections.Counter((float(v) // 0.5) * 0.5 for v in rest.tolist())
        prompts.append({"prompt": p, "top": top, "tail": sorted([[k + 0.25, c] for k, c in bins.items()]),
                        "vocab": int(logits.shape[0]), "tail_min": round(lo, 2)})
    rec = {"recorded": dt.date.today().isoformat(), "model": HF_SMALL, "params": {"dtype": "float32", "device": "cpu"},
           "prompts": prompts}
    (OUT / "sampling.json").write_text(json.dumps(rec, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"sampling: {len(prompts)} prompts")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--merges", type=int, default=8000)
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    record_tokeniser(a.merges)
    record_sampling()
