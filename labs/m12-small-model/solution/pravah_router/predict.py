"""Greedy decoding of a split with transformers, for either system, recorded as JSONL (resumable).

    uv run python -m pravah_router.predict --system fewshot --split test
    uv run python -m pravah_router.predict --system tuned --split test            # the selected adapter, merged
    uv run python -m pravah_router.predict --system tuned --split validation --adapter step-144

Both systems run through the same function: the system prompt (the part of the chat that is the same for every
ticket) is computed once and its cache is copied for each ticket, then `generate` decodes greedily until
`<|im_end|>` or the token cap. One ticket at a time, so batch padding cannot change an answer. The only difference
between the systems is the system prompt and, for the tuned one, the merged adapter.

Each output line: {id, system, split, output, n_prompt_tokens, n_output_tokens, finish, seconds}. A sidecar
`<file>.meta.json` names the model, revision, adapter, prompt and its SHA-256, decoding, data and timing.
"""
from __future__ import annotations

import argparse
import copy
import hashlib
import json
import os
import platform
import resource
import sys
import time
import warnings
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from . import config as C
from . import data as D
from . import prompts as P

USER_MARK = "<|im_start|>user\n"
# transformers 5.2x renames generate(past_key_values=...) to cache=...; the old name works in every pinned version.
warnings.filterwarnings("ignore", message=".*past_key_values.*is deprecated.*")


def trained_prompt(work: Path, kind: str) -> str:
    """The system prompt the adapter in `work` was trained with (summary.json), else the configured one."""
    summary = work / "train" / "summary.json"
    if summary.exists():
        return json.loads(summary.read_text(encoding="utf-8")).get("prompt", C.TARGETS[kind]["tuned"])
    return C.TARGETS[kind]["tuned"]


def selected_adapter(work: Path) -> str:
    """The adapter `select.json` names (written by pravah_router.select), else the best by validation loss."""
    sel = work / "train" / "select.json"
    if sel.exists():
        return json.loads(sel.read_text(encoding="utf-8"))["adapter"]
    summary = json.loads((work / "train" / "summary.json").read_text(encoding="utf-8"))
    return summary["best_by_validation_loss"]["adapter"]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def load_model(system: str, adapter: Path | None, dtype_name: str):
    """The base model in 16-bit (or FP32), with the adapter merged in for the tuned system."""
    import torch
    from transformers import AutoModelForCausalLM

    dtype = torch.bfloat16 if dtype_name == "bf16" else torch.float32
    model = AutoModelForCausalLM.from_pretrained(C.BASE_MODEL, revision=C.BASE_REVISION, dtype=dtype)
    if system == "tuned":
        from peft import PeftModel

        model = PeftModel.from_pretrained(model, str(adapter)).merge_and_unload()   # W <- W + (alpha/r) B A
    return model.eval()


class Decoder:
    """Greedy decoding with the shared system prefix computed once."""

    def __init__(self, model, tok, kind: str, prompt: str, device: str = "cpu"):
        import torch

        self.model, self.tok, self.kind, self.prompt, self.device = model, tok, kind, prompt, device
        self.eos = tok.convert_tokens_to_ids("<|im_end|>")
        self.max_new = C.TARGETS[kind]["max_new_tokens"]
        sample = P.render(tok, P.messages(kind, prompt, D.load_split("test")[0]))
        self.prefix_text = sample[: sample.index(USER_MARK) + len(USER_MARK)]
        self.prefix_ids = tok(self.prefix_text, add_special_tokens=False, return_tensors="pt")["input_ids"].to(device)
        with torch.no_grad():
            self.prefix_cache = model(input_ids=self.prefix_ids, use_cache=True).past_key_values

    def __call__(self, row: dict[str, Any]) -> dict[str, Any]:
        import torch

        text = P.render(self.tok, P.messages(self.kind, self.prompt, row))
        ids = self.tok(text, add_special_tokens=False, return_tensors="pt")["input_ids"].to(self.device)
        n = self.prefix_ids.shape[1]
        cached = text.startswith(self.prefix_text) and torch.equal(ids[0, :n], self.prefix_ids[0])
        t0 = time.time()
        with torch.no_grad():
            out = self.model.generate(
                ids, attention_mask=torch.ones_like(ids),
                past_key_values=copy.deepcopy(self.prefix_cache) if cached else None,
                max_new_tokens=self.max_new, do_sample=False, temperature=None, top_p=None, top_k=None,
                eos_token_id=self.eos, pad_token_id=self.tok.pad_token_id)
        new = out[0, ids.shape[1]:].tolist()
        finish = "stop" if new and new[-1] == self.eos else "length"
        return {"output": self.tok.decode(new, skip_special_tokens=True), "n_prompt_tokens": ids.shape[1],
                "n_output_tokens": len(new), "finish": finish, "prefix_cached": cached,
                "seconds": round(time.time() - t0, 2)}


def record_split(decode: Decoder, split: str, out: Path, meta: dict[str, Any], limit: int = 0,
                 max_minutes: float = 1e9, system: str = "tuned") -> dict[str, Any]:
    """Decode every ticket of `split` not yet in `out` (JSONL, appended, so a stopped run resumes) and write the
    sidecar `<out>.meta.json`: `meta` plus the data fingerprint, the prompt's SHA-256 and the session's minutes.
    The notebook calls this too, with a GPU Decoder."""
    t_start = time.time()
    out.parent.mkdir(parents=True, exist_ok=True)
    rows = D.load_split(split)[: limit or None]
    done = {json.loads(line)["id"] for line in out.read_text(encoding="utf-8").splitlines()} if out.exists() else set()
    todo = [r for r in rows if r["id"] not in done]
    print(f"{system} on {split}: {len(done)} recorded, {len(todo)} to go")
    meta_path = out.with_suffix(".meta.json")
    full = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {"sessions": []}
    system_text = P.system_text(decode.prompt)
    full.update(meta)
    full.update({"system": system, "split": split, "kind": decode.kind, "prompt": decode.prompt,
                 "prompt_sha256_16": P.sha(system_text),
                 "system_prompt_tokens": len(decode.tok(system_text, add_special_tokens=False)["input_ids"]),
                 "decoding": {"strategy": "greedy (do_sample=False)", "max_new_tokens": decode.max_new,
                              "stop": "<|im_end|>", "thinking": "off (empty think block)", "batch": 1,
                              "prefix": "system prompt computed once, cache copied per ticket"},
                 "data_fingerprint": D.fingerprint(rows), "tickets": len(rows)})
    cpu0 = resource.getrusage(resource.RUSAGE_SELF)
    n_new = 0
    with open(out, "a", encoding="utf-8") as f:
        for r in todo:
            if time.time() - t_start > max_minutes * 60:
                print(f"paused after {n_new} tickets; run the same command again to resume")
                break
            rec = {"id": r["id"], "system": system, "split": split, **decode(r)}
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
            f.flush()
            n_new += 1
            if n_new % 20 == 0:
                print(f"  {len(done) + n_new}/{len(rows)}  last {rec['seconds']:.1f} s  {rec['output'][:70]!r}", flush=True)
    now = resource.getrusage(resource.RUSAGE_SELF)
    full["sessions"].append({
        "started": datetime.fromtimestamp(t_start, timezone.utc).isoformat(timespec="seconds"),
        "minutes": round((time.time() - t_start) / 60, 2), "tickets": n_new,
        "cpu_core_minutes": round(((now.ru_utime - cpu0.ru_utime) + (now.ru_stime - cpu0.ru_stime)) / 60, 2),
        "load_average": round(os.getloadavg()[0], 1), "threads": C.THREADS, "host": platform.machine(),
        "device": decode.device})
    full["complete"] = len(done) + n_new >= len(rows)
    meta_path.write_text(json.dumps(full, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"recorded {n_new} tickets to {out} ({'complete' if full['complete'] else 'partial'})")
    return full


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Record greedy predictions for one system on one split.")
    ap.add_argument("--system", choices=C.SYSTEMS, required=True)
    ap.add_argument("--split", choices=("validation", "test"), default="test")
    ap.add_argument("--kind", choices=tuple(C.TARGETS), default="routing")
    ap.add_argument("--adapter", default=None, help="adapter folder or name under M12_WORK/train/adapters")
    ap.add_argument("--prompt", default=None, help="prompt id (default: the trained one, or the few-shot prompt)")
    ap.add_argument("--out", type=Path, default=None, help="default out/predictions/<split>-<system>.jsonl")
    ap.add_argument("--limit", type=int, default=0, help="only the first N tickets")
    ap.add_argument("--max-minutes", type=float, default=25.0, help="stop (resumable) after this many minutes")
    ap.add_argument("--dtype", choices=("auto", "bf16", "fp32"), default="auto")
    args = ap.parse_args(argv)

    import torch
    import transformers
    from transformers import AutoTokenizer

    t_start = time.time()
    torch.set_num_threads(C.THREADS)
    dtype_name = ("bf16" if C.fast_bf16() else "fp32") if args.dtype == "auto" else args.dtype
    adapter = None
    if args.system == "tuned":
        name = args.adapter or selected_adapter(C.WORK)
        adapter = Path(name) if Path(name).is_dir() else C.WORK / "train" / "adapters" / name
    out = args.out or C.OUT / "predictions" / f"{args.split}-{args.system}.jsonl"
    prompt = args.prompt or (trained_prompt(C.WORK, args.kind) if args.system == "tuned"
                             else C.TARGETS[args.kind]["fewshot"])
    tok = AutoTokenizer.from_pretrained(C.BASE_MODEL, revision=C.BASE_REVISION)
    model = load_model(args.system, adapter, dtype_name)
    decode = Decoder(model, tok, args.kind, prompt)
    meta = {"base_model": C.BASE_MODEL, "base_revision": C.BASE_REVISION,
            "runtime": f"transformers {transformers.__version__}, torch {torch.__version__}", "dtype": dtype_name}
    if adapter is not None:
        meta["adapter"] = adapter.name
        meta["adapter_sha256"] = sha256_file(adapter / "adapter_model.safetensors")
    remaining = args.max_minutes - (time.time() - t_start) / 60
    record_split(decode, args.split, out, meta, args.limit, remaining, args.system)
    return 0


if __name__ == "__main__":
    sys.exit(main())
