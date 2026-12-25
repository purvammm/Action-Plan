#!/usr/bin/env python3
"""Record the data behind the GPU memory and KV-cache calculator (widget `gpucalc`, lessons 12.3 and 12.5).

  /root/.cache/tools/bin/with-ollama /root/.cache/venvs/course/bin/python research/scripts/record_gpucalc.py

1. Architecture presets: reads each model's config.json from Hugging Face (public files, no token) and keeps
   what the memory formulas need: parameter count (from the safetensors index or the model card's metadata),
   layers, attention layers that keep a KV cache, KV heads and head size.
2. Cross-checks measured in this sandbox:
   - the exact bytes of the bf16 weights of hf.small loaded with transformers on CPU;
   - Ollama's own memory report (/api/ps) for local.small and local.tiny at two context lengths, whose
     difference is the KV cache (plus the context-sized compute buffer) that the formula predicts.
Writes research/recordings/gpucalc.json.
"""
from __future__ import annotations

import datetime as dt
import json
import os
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "research" / "recordings" / "gpucalc.json"
OLLAMA = os.environ.get("OLLAMA_HOST", "http://127.0.0.1:11434").rstrip("/")

# (preset id, label, Hugging Face repo, matrix key or None, note)
PRESETS = [
    ("qwen35-08b", "Qwen3.5 0.8B", "Qwen/Qwen3.5-0.8B", "hf.small", "Hybrid: only every fourth layer keeps a KV cache"),
    ("qwen35-4b", "Qwen3.5 4B", "Qwen/Qwen3.5-4B", "local.small", "Hybrid: only every fourth layer keeps a KV cache"),
    ("qwen25-7b", "Qwen2.5 7B Instruct", "Qwen/Qwen2.5-7B-Instruct", None, "Classic dense transformer: every layer keeps a KV cache"),
    ("gpt-oss-20b", "gpt-oss 20B", "openai/gpt-oss-20b", "local.oss", "Mixture of experts: all experts sit in memory; half the layers use a 128-token sliding window"),
]


def fetch_json(url: str):
    req = urllib.request.Request(url, headers={"User-Agent": "course-recorder/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())


def param_count(repo: str) -> int | None:
    """Total parameters from the Hub's safetensors metadata (counts every tensor in the checkpoint)."""
    try:
        info = fetch_json(f"https://huggingface.co/api/models/{repo}")
        st = info.get("safetensors") or {}
        if st.get("total"):
            return int(st["total"])
    except Exception as exc:  # noqa: BLE001
        print(f"  {repo}: no safetensors metadata ({exc})")
    return None


def arch(repo: str) -> dict:
    cfg = fetch_json(f"https://huggingface.co/{repo}/resolve/main/config.json")
    tc = cfg.get("text_config") or cfg
    layers = int(tc["num_hidden_layers"])
    heads = int(tc["num_attention_heads"])
    kv_heads = int(tc.get("num_key_value_heads") or heads)
    head_dim = int(tc.get("head_dim") or tc["hidden_size"] // heads)
    types = tc.get("layer_types") or []
    full = sum(1 for t in types if t in ("full_attention", "attention")) if types else layers
    sliding = sum(1 for t in types if t == "sliding_attention")
    window = tc.get("sliding_window") if sliding else None
    if types and full == 0 and sliding == 0:
        full = layers
    return {"layers": layers, "kv_layers": full, "sliding_layers": sliding, "sliding_window": window,
            "kv_heads": kv_heads, "head_dim": head_dim, "max_context": tc.get("max_position_embeddings"),
            "experts": tc.get("num_local_experts") or tc.get("num_experts"),
            "experts_per_token": tc.get("num_experts_per_tok") or tc.get("experts_per_token")}


def measure_hf_small() -> dict:
    import torch
    from transformers import AutoModelForCausalLM

    model = AutoModelForCausalLM.from_pretrained("Qwen/Qwen3.5-0.8B", dtype=torch.bfloat16)
    nbytes = sum(p.numel() * p.element_size() for p in model.parameters())
    nparams = sum(p.numel() for p in model.parameters())
    return {"what": "bf16 weights of Qwen/Qwen3.5-0.8B loaded with transformers on CPU (sum of tensor bytes)",
            "params": nparams, "bytes": nbytes, "gb": round(nbytes / 1e9, 3)}


def ollama_size(model: str, num_ctx: int) -> dict:
    body = json.dumps({"model": model, "prompt": "Hi", "stream": False, "keep_alive": "30s",
                       "options": {"num_ctx": num_ctx, "num_predict": 1, "temperature": 0, "seed": 1},
                       "think": False}).encode()
    urllib.request.urlopen(urllib.request.Request(f"{OLLAMA}/api/generate", data=body,
                                                  headers={"Content-Type": "application/json"}), timeout=600).read()
    ps = fetch_json(f"{OLLAMA}/api/ps")
    m = next(x for x in ps.get("models", []) if x.get("name", "").startswith(model) or x.get("model") == model)
    # unload so the next context size starts clean
    urllib.request.urlopen(urllib.request.Request(f"{OLLAMA}/api/generate", data=json.dumps(
        {"model": model, "keep_alive": 0}).encode(), headers={"Content-Type": "application/json"}), timeout=60).read()
    return {"num_ctx": num_ctx, "size_bytes": m.get("size"), "details": m.get("details", {})}


def main():
    today = dt.date.today().isoformat()
    rec = {"recorded": today, "source": "research/scripts/record_gpucalc.py", "presets": [], "measured": {}}
    for pid, label, repo, key, note in PRESETS:
        try:
            a = arch(repo)
        except Exception as exc:  # noqa: BLE001
            print(f"skip {repo}: {exc}")
            continue
        n = param_count(repo)
        rec["presets"].append({"id": pid, "label": label, "repo": repo, "key": key, "params": n, "note": note, **a,
                               "source": f"https://huggingface.co/{repo}/blob/main/config.json", "checked": today})
        print(f"{label}: {n} params, {a}")
    rec["measured"]["hf_small_bf16"] = measure_hf_small()
    print("hf.small:", rec["measured"]["hf_small_bf16"])
    try:
        fetch_json(f"{OLLAMA}/api/version")
        ver = fetch_json(f"{OLLAMA}/api/version").get("version")
        for tag in ("qwen3.5:0.8b", "qwen3.5:4b"):
            rows = [ollama_size(tag, c) for c in (4096, 32768)]
            rec["measured"][tag] = {"ollama": ver, "runs": rows,
                                    "what": "Ollama /api/ps memory report after loading the model on CPU at two context lengths"}
            print(tag, [(r["num_ctx"], r["size_bytes"]) for r in rows])
    except Exception as exc:  # noqa: BLE001
        print(f"Ollama measurements skipped: {exc}", file=sys.stderr)
    OUT.write_text(json.dumps(rec, indent=1), encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
