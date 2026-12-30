"""Pack lab 12a's tuned router into the layout vLLM serves, and check that nothing changed on the way (CPU).

    python tools/pack_for_vllm.py                       # writes ~/.cache/pravah-m12b/vllm-model
    python tools/pack_for_vllm.py --check 8             # and compares greedy replies on 8 test tickets

Why: lab 12a's export merges the adapter into a text-only checkpoint (`Qwen3_5ForCausalLM`). vLLM's list of
supported models names the published Qwen3.5 layout, `Qwen3_5ForConditionalGeneration` (text, image and video, with
LoRA support), not the text-only class. The tuned weights have the same 320 tensor names as the language model inside
that layout, so packing is a copy: the base checkpoint's files at the revision lab 12a trained on (config, tokenizer,
chat template, the vision encoder and the multi-token-prediction head, all untouched) with its 320 language-model
tensors replaced by the tuned ones. vLLM then serves the tuned router as the supported architecture; requests carry
text only.

`--check N` loads both checkpoints with transformers on the CPU and decodes the first N test tickets greedily with
the router.v1 prompt: the packed model must give the merged model's replies, token for token. A manifest with the
SHA-256 of every input goes next to the weights. Needs the CPU packages of lab 12a (`uv sync --extra train` there);
the build ran it with the course venv.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import sys
import time
from pathlib import Path

LAB = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(LAB / "solution"))

from pravah_serve import config as C  # noqa: E402

BASE = os.environ.get("M12_BASE_MODEL", "Qwen/Qwen3.5-0.8B")
REVISION = os.environ.get("M12_BASE_REVISION", "2fc06364715b967f1860aea9cf38778875588b17")
MERGED = C.M12A_WORK / "merged"
OUT = C.WORK / "vllm-model"


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def pack(out: Path) -> dict:
    from huggingface_hub import snapshot_download
    from safetensors import safe_open
    from safetensors.torch import save_file

    base = Path(snapshot_download(BASE, revision=REVISION))
    merged_file = MERGED / "model.safetensors"
    if not merged_file.exists():
        raise SystemExit(f"{merged_file} not found: run lab 12a's export first (README, step 6)")
    with safe_open(merged_file, "pt") as m:
        tuned = {k: m.get_tensor(k) for k in m.keys()}
    shards = sorted(base.glob("*.safetensors"))
    tensors, replaced = {}, 0
    for shard in shards:
        with safe_open(shard, "pt") as s:
            for k in s.keys():
                if k in tuned:
                    tensors[k] = tuned[k]
                    replaced += 1
                else:
                    tensors[k] = s.get_tensor(k)
    if replaced != len(tuned):
        raise SystemExit(f"only {replaced} of the {len(tuned)} tuned tensors have a place in {BASE}: not lab 12a's base?")
    out.mkdir(parents=True, exist_ok=True)
    for f in base.iterdir():
        if f.suffix != ".safetensors" and f.name != "model.safetensors.index.json" and f.is_file():
            shutil.copyfile(f, out / f.name)
    save_file(tensors, str(out / "model.safetensors"), metadata={"format": "pt"})
    manifest = {"what": "lab 12a's tuned router packed for vLLM (Qwen3_5ForConditionalGeneration)",
                "base": BASE, "revision": REVISION, "tensors": len(tensors), "replaced": replaced,
                "merged_sha256": sha256(merged_file),
                "merged_source": json.loads((MERGED / "source.json").read_text(encoding="utf-8"))
                if (MERGED / "source.json").exists() else None,
                "packed_sha256": sha256(out / "model.safetensors"), "bytes": (out / "model.safetensors").stat().st_size,
                "packed": time.strftime("%Y-%m-%d")}
    (out / "pravah-pack.json").write_text(json.dumps(manifest, indent=1) + "\n", encoding="utf-8")
    return manifest


def check(out: Path, n: int) -> dict:
    """Greedy replies of the merged (text-only) and packed (multimodal layout) checkpoints on n test tickets."""
    import torch
    from transformers import AutoModelForCausalLM, AutoModelForImageTextToText, AutoTokenizer

    from pravah_serve import prompts as PR

    _, D, _, _ = C.router()
    rows = D.load_split("test")[:n]
    tok = AutoTokenizer.from_pretrained(out)
    torch.manual_seed(0)
    replies = {}
    for name, loader, path in (("merged", AutoModelForCausalLM, MERGED), ("packed", AutoModelForImageTextToText, out)):
        model = loader.from_pretrained(path, dtype=torch.bfloat16).eval()
        got = []
        for r in rows:
            text = tok.apply_chat_template(PR.messages(PR.TUNED, r["text"]), tokenize=False,
                                           add_generation_prompt=True, enable_thinking=False)
            ids = tok(text, return_tensors="pt")
            with torch.no_grad():
                o = model.generate(**ids, max_new_tokens=C.MAX_NEW_TOKENS, do_sample=False)
            got.append(tok.decode(o[0, ids["input_ids"].shape[1]:], skip_special_tokens=True).strip())
        replies[name] = got
        del model
    same = sum(a == b for a, b in zip(replies["merged"], replies["packed"]))
    print(f"packed against merged: the same greedy reply on {same} of {len(rows)} test tickets")
    for r, a in list(zip(rows, replies["packed"]))[:3]:
        print(f"  {r['id']}: {a}")
    return {"tickets": len(rows), "same_reply": same, "replies": replies["packed"]}


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description="Pack the tuned router for vLLM and check it on the CPU.")
    ap.add_argument("--out", type=Path, default=OUT)
    ap.add_argument("--check", type=int, default=0, help="compare greedy replies on the first N test tickets")
    args = ap.parse_args(argv)
    m = pack(args.out)
    print(f"packed {m['replaced']} tuned tensors into {m['tensors']} ({m['bytes'] / 1e9:.2f} GB) at {args.out}")
    if args.check:
        c = check(args.out, args.check)
        m["check"] = {k: v for k, v in c.items() if k != "replies"}
        (args.out / "pravah-pack.json").write_text(json.dumps(m, indent=1) + "\n", encoding="utf-8")
        if c["same_reply"] != c["tickets"]:
            print("FAIL: the packed checkpoint does not reproduce the merged model")
            return 1
    print(f"upload {args.out} as a private Kaggle dataset (gpu/README.md)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
