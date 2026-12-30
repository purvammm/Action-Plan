"""Chunk vectors for a hosted embedding model, built once before a cloud deploy (deploy.sh step 2).

The recorded chunk vectors came from embeddinggemma through Ollama. In the cloud there is no Ollama, so the service
embeds questions with the hosted provider's model, and a question's vector is only comparable with chunk vectors
from the same model: two embedding models must never share an index (lessons 4.2 and 6.5). This script embeds the
service's chunks (lab 5's 182 and SB-2026-014's five, as lab 11 ingests them) through the hosted back end and writes
index/<model>.npz, which the Docker image copies.

    PRAVAH_HOSTED_API_KEY=... uv run python -m pravah_ship.index                 # about 39,000 tokens
    uv run python -m pravah_ship.index --base-url http://127.0.0.1:11434/v1 --model embeddinggemma:300m --check

`--check` compares the new vectors with the recorded ones (only meaningful for embeddinggemma through Ollama's
OpenAI-compatible endpoint, which is how the build sandbox exercised this code without a hosted key).
"""
from __future__ import annotations

import argparse
import asyncio
import json
import sys
import time
from pathlib import Path

import numpy as np

from . import deps  # noqa: F401
from .backends import HostedBackend
from .deps import LAB
from .retrieval import Vectors

from mitra_shield import ingest  # noqa: E402


async def build(base_url: str, key: str, model: str, out: Path, batch: int = 32) -> dict:
    be = HostedBackend(base_url, key, "openai", model, daily_tokens=10**9, budget_path=None)
    v = Vectors("hosted", None, hosted_model=model, index_dir=out)
    chunks = list(ingest.chunks(clean=True))
    texts = [v.emb.document(c.title, c.embed_text) for c in chunks]
    t0 = time.perf_counter()
    vecs = []
    try:
        for i in range(0, len(texts), batch):
            vecs.append(await be.embed(texts[i:i + batch]))
    finally:
        await be.aclose()
    arr = np.concatenate(vecs)
    arr = arr / np.linalg.norm(arr, axis=1, keepdims=True)
    keys = [v.key(t) for t in texts]
    out.mkdir(parents=True, exist_ok=True)
    path = out / f"{model}.npz"
    np.savez_compressed(path, keys=np.array(keys), vectors=arr.astype(np.float16))
    meta = {"what": "Chunk vectors for the hosted embedding model, keyed by retrieval.Vectors('hosted').key()",
            "model": model, "base_url_host": base_url.split("/")[2], "chunks": len(chunks), "dimensions": arr.shape[1],
            "seconds": round(time.perf_counter() - t0, 1), "built": time.strftime("%Y-%m-%d")}
    path.with_suffix(".json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    return {"path": path, "vectors": arr, "texts": texts, **meta}


def main(argv: list[str] | None = None) -> int:
    from .settings import Settings
    s = Settings()
    ap = argparse.ArgumentParser(description="Build index/<model>.npz for the hosted embedding model.")
    ap.add_argument("--base-url", default=s.hosted_base_url)
    ap.add_argument("--model", default=s.hosted_embed)
    ap.add_argument("--out", default=str(LAB / "index"))
    ap.add_argument("--check", action="store_true", help="compare with the recorded embeddinggemma vectors")
    args = ap.parse_args(argv)
    local = any(h in args.base_url for h in ("127.0.0.1", "localhost"))      # a local OpenAI-compatible server
    key = s.hosted_api_key.get_secret_value() or ("local-no-key" if local else "")
    if not key:
        print("set PRAVAH_HOSTED_API_KEY (a hosted key is needed to build the cloud index)")
        return 1
    res = asyncio.run(build(args.base_url, key, args.model, Path(args.out)))
    print(f"wrote {res['path']} ({res['chunks']} chunks, {res['dimensions']} dimensions, {res['seconds']} s)")
    if args.check:
        local = Vectors("ollama")
        ref = local.unit(res["texts"])
        cos = (ref * res["vectors"]).sum(axis=1)
        print(f"cosine with the recorded vectors: min {cos.min():.4f}, median {np.median(cos):.4f}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
