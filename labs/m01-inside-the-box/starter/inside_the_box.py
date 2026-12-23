# %% [markdown]
# # Inside the box (Lab 1, starter)
#
# Complete the three exercises marked `raise NotImplementedError`, then run the whole notebook.
#
# Look inside a small open model on CPU: tokens, next-token probabilities and how sampling
# settings reshape them. Everything here runs offline after the first download of the model
# (about 1.6 GB) and the tiktoken encoding files.
#
# Outputs (written to `out/`):
# - `token_counts.csv` — tokens for one Pravah FAQ in English, Hindi and Hinglish, two tokenisers
# - `top10.csv` — top-10 next-token probabilities for a Pravah prompt
# - `sweep.csv` — candidates kept and top-token probability across temperature and top-p
# - `token_counts.png`, `sweep.png` — the two plots

# %%
from __future__ import annotations

import argparse
import csv
import os
from pathlib import Path

import matplotlib

matplotlib.use("Agg")  # no display needed
import matplotlib.pyplot as plt  # noqa: E402
import tiktoken  # noqa: E402
import torch  # noqa: E402
from transformers import AutoModelForCausalLM, AutoTokenizer  # noqa: E402

MODEL = os.environ.get("LAB_MODEL", "Qwen/Qwen3.5-0.8B")  # the course's hf.small model
FAQ = {
    "English": "My Swift Pro shows error E-17 after riding through rain. Is it safe to charge?",
    "Hindi": "बारिश में चलाने के बाद मेरे स्विफ्ट प्रो पर E-17 एरर दिख रहा है। क्या चार्ज करना सुरक्षित है?",
    "Hinglish": "Baarish mein chalane ke baad mere Swift Pro pe E-17 error aa raha hai. Kya charge karna safe hai?",
}
PROMPT = "To stop water entering the charging port during the monsoon, always"


# %% [markdown]
# ## 1. Count tokens in three languages with two tokenisers

# %%
def token_counts(qwen_tok) -> list[dict]:
    """Exercise 1: for each form in FAQ, count words, o200k_base tokens (tiktoken) and Qwen3.5 tokens
    (qwen_tok(text)['input_ids']); add ratio_vs_english_o200k rounded to 2 decimals. Return a list of dicts
    with keys form, words, o200k_base, qwen3.5, ratio_vs_english_o200k."""
    raise NotImplementedError("token_counts")


# %% [markdown]
# ## 2. Top-10 next-token probabilities

# %%
def next_token_logits(model, tok, prompt: str) -> torch.Tensor:
    ids = tok(prompt, return_tensors="pt")["input_ids"]
    with torch.no_grad():
        return model(ids).logits[0, -1]


def top10(logits: torch.Tensor, tok) -> list[dict]:
    """Exercise 2: softmax the logits, take the 10 most probable tokens and return dicts with rank (1-10),
    token (decoded text) and probability rounded to 4 decimals."""
    raise NotImplementedError("top10")


# %% [markdown]
# ## 3. Temperature and top-p sweep

# %%
def kept_by_top_p(probs: torch.Tensor, p: float) -> torch.Tensor:
    """Exercise 3: return a boolean mask of the smallest set of most-probable tokens whose cumulative
    probability reaches p (keep a token if the probability mass before it is below p)."""
    raise NotImplementedError("kept_by_top_p")


def sweep(logits: torch.Tensor) -> list[dict]:
    rows = []
    for t in (0.3, 0.7, 1.0, 1.5):
        probs = torch.softmax(logits / t, -1)
        for p in (0.5, 0.9, 0.95):
            keep = kept_by_top_p(probs, p)
            renorm = torch.where(keep, probs, torch.zeros_like(probs))
            renorm = renorm / renorm.sum()
            rows.append({"temperature": t, "top_p": p, "kept": int(keep.sum()),
                         "top_token_probability": round(float(renorm.max()), 3)})
    return rows


# %% [markdown]
# ## 4. Save tables and plots

# %%
def write_csv(path: Path, rows: list[dict]) -> None:
    with path.open("w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)


def plots(out: Path, counts: list[dict], sw: list[dict]) -> None:
    fig, ax = plt.subplots(figsize=(6, 3.2))
    x = range(len(counts))
    ax.bar([i - 0.2 for i in x], [r["o200k_base"] for r in counts], width=0.4, label="o200k_base")
    ax.bar([i + 0.2 for i in x], [r["qwen3.5"] for r in counts], width=0.4, label="Qwen3.5")
    ax.set_xticks(list(x), [r["form"] for r in counts])
    ax.set_ylabel("tokens")
    ax.set_title("One Pravah FAQ, three forms")
    ax.legend()
    fig.tight_layout()
    fig.savefig(out / "token_counts.png", dpi=120)
    plt.close(fig)
    fig, ax = plt.subplots(figsize=(6, 3.2))
    for p in (0.5, 0.9, 0.95):
        pts = [r for r in sw if r["top_p"] == p]
        ax.plot([r["temperature"] for r in pts], [r["kept"] for r in pts], marker="o", label=f"top-p {p}")
    ax.set_yscale("log")
    ax.set_xlabel("temperature")
    ax.set_ylabel("candidate tokens kept (log)")
    ax.legend()
    fig.tight_layout()
    fig.savefig(out / "sweep.png", dpi=120)
    plt.close(fig)


# %%
def main(argv: list[str] | None = None) -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="out")
    args = ap.parse_args(argv)
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    torch.manual_seed(0)
    tok = AutoTokenizer.from_pretrained(MODEL)
    model = AutoModelForCausalLM.from_pretrained(MODEL, dtype=torch.float32).eval()
    counts = token_counts(tok)
    logits = next_token_logits(model, tok, PROMPT)
    t10 = top10(logits, tok)
    sw = sweep(logits)
    write_csv(out / "token_counts.csv", counts)
    write_csv(out / "top10.csv", t10)
    write_csv(out / "sweep.csv", sw)
    plots(out, counts, sw)
    print("token counts:")
    for r in counts:
        print(f"  {r['form']:9} o200k_base={r['o200k_base']:3} qwen3.5={r['qwen3.5']:3} ratio={r['ratio_vs_english_o200k']}")
    print("top-3 next tokens:", ", ".join(f"{r['token']!r} {r['probability']}" for r in t10[:3]))
    print("sweep rows:", len(sw), "| plots:", ", ".join(sorted(p.name for p in out.glob("*.png"))))


if __name__ == "__main__":
    main()
