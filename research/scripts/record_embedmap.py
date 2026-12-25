#!/usr/bin/env python3
"""Record the data behind the embedding-space map (widget `embedmap`, lesson 4.1).

  /root/.cache/tools/bin/with-ollama /root/.cache/venvs/course/bin/python research/scripts/record_embedmap.py

Embeds the 400 Pravah FAQ entries (documents) and 60 of the labelled RAG questions (queries) with the local
embedding model through Ollama, using the model card's retrieval prompts, then:
- computes the true top-5 FAQ entries for every query by cosine similarity in the full 768 dimensions;
- fits two 2D projections of documents and queries together: PCA (exact, linear) and UMAP (cosine metric,
  fixed seed);
- measures how far each picture can be trusted: for every query, how many of its five nearest points in 2D
  are among the true top five.
Writes research/recordings/embedmap.json (rounded coordinates, short texts).
"""
from __future__ import annotations

import datetime as dt
import json
import os
import urllib.request
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "labs" / "data" / "pravah"
OUT = ROOT / "research" / "recordings" / "embedmap.json"
OLLAMA = os.environ.get("OLLAMA_HOST", "http://127.0.0.1:11434").rstrip("/")
MODEL = "embeddinggemma:300m"          # matrix key local.embed
QUERY, DOC = "task: search result | query: ", "title: none | text: "
N_QUERIES = 60


def embed(texts: list[str]) -> np.ndarray:
    out = []
    for i in range(0, len(texts), 32):
        body = json.dumps({"model": MODEL, "input": texts[i:i + 32]}).encode()
        req = urllib.request.Request(f"{OLLAMA}/api/embed", data=body, headers={"Content-Type": "application/json"})
        out.extend(json.loads(urllib.request.urlopen(req, timeout=600).read())["embeddings"])
    v = np.asarray(out, dtype=np.float32)
    return v / np.linalg.norm(v, axis=1, keepdims=True)


def pick_queries(rows: list[dict]) -> list[dict]:
    """60 of the 80 questions, keeping every language and question type represented (deterministic)."""
    by_key: dict[tuple, list] = {}
    for r in rows:
        by_key.setdefault((r.get("language"), r.get("type")), []).append(r)
    picked, i = [], 0
    while len(picked) < N_QUERIES:
        for key in sorted(by_key, key=str):
            if i < len(by_key[key]) and len(picked) < N_QUERIES:
                picked.append(by_key[key][i])
        i += 1
    return sorted(picked, key=lambda r: r["id"])


def overlap_at5(xy_docs: np.ndarray, xy_q: np.ndarray, true_top: list[list[int]]) -> list[int]:
    res = []
    for qi, q in enumerate(xy_q):
        d = np.linalg.norm(xy_docs - q, axis=1)
        near = set(np.argsort(d)[:5].tolist())
        res.append(len(near & set(true_top[qi])))
    return res


def main():
    faq = [json.loads(line) for line in open(DATA / "faq.jsonl", encoding="utf-8")]
    rq = pick_queries([json.loads(line) for line in open(DATA / "rag-questions.jsonl", encoding="utf-8")])
    docs = embed([DOC + f"{f['question']} {f['answer']}" for f in faq])
    qs = embed([QUERY + r["question"] for r in rq])
    sims = qs @ docs.T
    top = [np.argsort(-row)[:5].tolist() for row in sims]

    both = np.vstack([docs, qs])
    centred = both - both.mean(axis=0)
    _, svals, vt = np.linalg.svd(centred, full_matrices=False)
    pca = centred @ vt[:2].T
    explained = float((svals[:2] ** 2).sum() / (svals ** 2).sum())
    import umap  # umap-learn

    um = umap.UMAP(n_neighbors=15, min_dist=0.1, metric="cosine", random_state=42).fit_transform(both)

    def norm(xy):
        lo, hi = xy.min(axis=0), xy.max(axis=0)
        return np.round((xy - lo) / (hi - lo), 4)

    proj = {"pca": norm(pca), "umap": norm(um)}
    nd = len(faq)
    agree = {k: overlap_at5(v[:nd], v[nd:], top) for k, v in proj.items()}
    rec = {
        "recorded": dt.date.today().isoformat(), "model": MODEL, "model_key": "local.embed", "dims": int(docs.shape[1]),
        "prompts": {"query": QUERY, "document": DOC}, "source": "research/scripts/record_embedmap.py",
        "projections": {
            "umap": {"label": "UMAP", "params": "n_neighbors=15, min_dist=0.1, metric=cosine, random_state=42",
                     "mean_overlap5": round(float(np.mean(agree["umap"])), 2)},
            "pca": {"label": "PCA", "params": f"first two principal components ({explained:.1%} of the variance)",
                    "mean_overlap5": round(float(np.mean(agree["pca"])), 2)},
        },
        "docs": [{"id": f["id"], "t": f["question"][:110], "lang": f["language"], "topic": f["topic"],
                  "umap": proj["umap"][i].tolist(), "pca": proj["pca"][i].tolist()} for i, f in enumerate(faq)],
        "queries": [{"id": r["id"], "t": r["question"][:160], "lang": r.get("language"), "type": r.get("type"),
                     "umap": proj["umap"][nd + i].tolist(), "pca": proj["pca"][nd + i].tolist(),
                     "top": [[faq[j]["id"], round(float(sims[i, j]), 3)] for j in top[i]],
                     "overlap5": {"umap": agree["umap"][i], "pca": agree["pca"][i]}} for i, r in enumerate(rq)],
    }
    OUT.write_text(json.dumps(rec, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"docs {len(faq)}, queries {len(rq)}, dims {docs.shape[1]}")
    print("mean overlap@5 between 2D neighbours and true top-5:", {k: v["mean_overlap5"] for k, v in rec["projections"].items()})
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
