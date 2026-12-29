"""LoRA on a CPU, in resumable chunks: the CPU path of lab 12a.

    uv run python -m pravah_router.train --max-minutes 25     # run again until it prints "training complete"
    uv run python -m pravah_router.train --recipe guide       # the second recipe (label guide as system prompt)

What it does, and why each choice:

- Loads the base model in 16-bit (BF16 where the CPU has fast BF16, else FP32) and wraps every linear layer with a
  LoRA adapter (r=16, alpha 32, dropout 0.05), as lesson 12.3's QLoRA recipe does on a T4, without the 4-bit step.
- Trains on prompt-completion pairs: the one-paragraph instruction (router.v1) and the ticket as context, the
  compact routing JSON plus `<|im_end|>` as the only tokens with loss.
- Computes logits only where there is loss. Qwen3.5's vocabulary has 248,320 tokens, so the output layer over every
  prompt position is most of the memory and a large share of the time; projecting the ~30 target positions alone
  gives the same loss and gradients.
- Effective batch 16 (4 tickets x 4 accumulation steps), AdamW at 2e-4 with 5% warm-up and cosine decay, 3 epochs
  planned.
- Every 24 optimiser steps it measures the validation loss on the 150 validation tickets and saves the adapter, so
  the best checkpoint can be chosen on validation (lesson 12.3) and the test split is touched once. When the
  validation loss has not improved for --patience checks in a row (default 2), training stops early: more epochs
  on a narrow set only memorise it.
- Saves a full checkpoint (adapter, optimiser, schedule, data position, random state) every few minutes and when
  --max-minutes is reached, so a stopped run resumes where it stopped. The minutes are logged per session.

The guide recipe puts the whole label guide (router-guide.v1, about 1,700 tokens) in the system prompt. To keep that
affordable on a CPU, each optimiser step runs the guide through the model once, without gradient, and every
micro-batch continues from a copy of its cache (keys and values of the attention layers, recurrent and convolution
states of the gated-DeltaNet layers). The forward pass equals the full sequence's (a check at start-up compares
the two losses); the gradient leaves out the path through the guide's own activations. On a GPU, TRL trains on the
full sequence instead.
"""
from __future__ import annotations

import argparse
import copy
import json
import math
import os
import platform
import random
import resource
import shutil
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from . import config as C
from . import data as D
from . import prompts as P


USER_MARK = "<|im_start|>user\n"


def prefix_ids(tok, kind: str, prompt: str) -> list[int]:
    """Token ids of the part of every chat that does not depend on the ticket: the system turn and the start of the
    user turn."""
    sample = P.render(tok, P.messages(kind, prompt, D.load_split("train")[0]))
    return tok(sample[: sample.index(USER_MARK) + len(USER_MARK)], add_special_tokens=False)["input_ids"]


def encode(tok, kind: str, prompt: str, row: dict[str, Any], skip: list[int] | None = None) -> tuple[list[int], list[int]]:
    """Token ids and labels for one training example: -100 (no loss) on the prompt, the target's ids after it.
    The prompt is tokenised exactly as inference tokenises it, so training and inference see the same ids. With
    `skip` (the shared prefix), only the part after it is returned."""
    # Step 2: tokenise P.render(tok, P.messages(kind, prompt, row)) and D.target(row, kind) + '<|im_end|>'
    # separately (add_special_tokens=False); drop the shared prefix from the prompt ids when `skip` is given
    # (ValueError if they do not start with it); return prompt + target ids, and -100 for each prompt id
    # followed by the target ids.
    raise NotImplementedError("Step 2: write encode() (see the comment above and README, step 2)")


def _no_inplace(cache):
    """transformers updates the gated-DeltaNet states of a cache in place (`copy_`), which autograd rejects when
    the old state is needed for the backward pass. For training, replace the two update methods of each linear-
    attention layer of this cache copy with versions that assign new tensors instead."""
    for layer in cache.layers:
        if not hasattr(layer, "conv_states"):
            continue

        def update_conv_state(conv_states, state_idx=0, conv_kernel_size=None, _l=layer, **_):
            import torch

            full = torch.cat([_l.conv_states[state_idx], conv_states], dim=-1)
            _l.conv_states[state_idx] = full[..., -_l.conv_kernel_size[state_idx]:]
            return full

        def update_recurrent_state(recurrent_states, state_idx=0, _l=layer, **_):
            last = recurrent_states if not isinstance(recurrent_states, (list, tuple)) else recurrent_states[-1]
            _l.recurrent_states[state_idx] = last
            return last

        layer.update_conv_state = update_conv_state
        layer.update_recurrent_state = update_recurrent_state
    return cache


def _release(cache) -> None:
    """Drop the patched methods again. They refer to their layer, and a layer that refers to itself is a reference
    cycle that only Python's cycle collector frees: without this, every micro-batch's cache copy (and the tensors
    it holds) would stay in memory until a collection happened to run."""
    for layer in cache.layers:
        layer.__dict__.pop("update_conv_state", None)
        layer.__dict__.pop("update_recurrent_state", None)


def prefix_cache(model, ids: list[int], bf16: bool):
    """Run the shared prefix through the current weights once, without gradient."""
    import torch

    with torch.no_grad(), torch.autocast("cpu", dtype=torch.bfloat16, enabled=bf16):
        return model.get_base_model().model(input_ids=torch.tensor([ids]), use_cache=True).past_key_values


def expand(cache, batch: int):
    """A private copy of the prefix cache for a micro-batch of `batch` tickets."""
    import torch

    c = copy.deepcopy(cache)
    c.reorder_cache(torch.zeros(batch, dtype=torch.long))
    return _no_inplace(c)


def collate(batch: list[tuple[list[int], list[int]]], pad_id: int):
    """Right-pad a micro-batch. Padded positions get attention mask 0 and label -100."""
    import torch

    n = max(len(x) for x, _ in batch)
    ids = torch.full((len(batch), n), pad_id, dtype=torch.long)
    labels = torch.full((len(batch), n), -100, dtype=torch.long)
    mask = torch.zeros((len(batch), n), dtype=torch.long)
    for i, (x, y) in enumerate(batch):
        ids[i, :len(x)] = torch.tensor(x)
        labels[i, :len(y)] = torch.tensor(y)
        mask[i, :len(x)] = 1
    return ids, labels, mask


def target_loss_sum(model, ids, labels, mask, cache=None, n_prefix: int = 0):
    """Sum of the cross-entropy over target tokens, computing the output layer only at those positions. With a
    prefix cache, `ids` continue the shared prefix of length `n_prefix`."""
    import torch
    import torch.nn.functional as F

    inner = model.get_base_model()                       # Qwen3_5ForCausalLM with LoRA layers inside
    if cache is None:
        hidden = inner.model(input_ids=ids, attention_mask=mask, use_cache=False).last_hidden_state
    else:
        full_mask = torch.cat([torch.ones((ids.shape[0], n_prefix), dtype=mask.dtype), mask], dim=1)
        private = expand(cache, ids.shape[0])
        try:
            hidden = inner.model(input_ids=ids, attention_mask=full_mask, past_key_values=private,
                                 use_cache=True).last_hidden_state
        finally:
            _release(private)
        del private
    tgt = labels[:, 1:]
    keep = tgt != -100
    logits = inner.lm_head(hidden[:, :-1][keep]).float()
    return F.cross_entropy(logits, tgt[keep], reduction="sum"), int(keep.sum())


def lr_factor(step: int, total: int, warmup: int) -> float:
    if step < warmup:
        return (step + 1) / warmup
    progress = (step - warmup) / max(1, total - warmup)
    return 0.5 * (1 + math.cos(math.pi * min(1.0, progress)))


def _atomic_save(obj: Any, path: Path) -> None:
    import torch

    tmp = path.with_suffix(".tmp")
    torch.save(obj, tmp)
    os.replace(tmp, path)


def _versions() -> dict[str, str]:
    import peft
    import torch
    import transformers

    return {"python": platform.python_version(), "torch": torch.__version__,
            "transformers": transformers.__version__, "peft": peft.__version__}


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--max-minutes", type=float, default=25.0, help="stop and checkpoint after this many minutes")
    ap.add_argument("--recipe", choices=tuple(C.RECIPES), default="short",
                    help="short (default): the one-paragraph instruction; guide: the whole label guide as system prompt")
    ap.add_argument("--epochs", type=int, default=None, help="override the number of epochs (default 3)")
    ap.add_argument("--limit", type=int, default=0, help="train on the first N tickets only (a smoke test)")
    ap.add_argument("--fresh", action="store_true", help="delete the checkpoint and start again")
    ap.add_argument("--patience", type=int, default=2, help="stop after this many validation checks without improvement")
    ap.add_argument("--work", type=Path, default=C.WORK / "train", help="checkpoint folder (large files)")
    args = ap.parse_args(argv)

    import torch
    from peft import LoraConfig, get_peft_model, get_peft_model_state_dict, set_peft_model_state_dict
    from transformers import AutoModelForCausalLM, AutoTokenizer

    cfg = C.TrainConfig(**C.RECIPES[args.recipe], **({"epochs": args.epochs} if args.epochs else {}))
    work: Path = args.work
    if args.fresh and work.exists():
        shutil.rmtree(work)
    work.mkdir(parents=True, exist_ok=True)
    state_path = work / "checkpoint.pt"
    if (work / "summary.json").exists() and not state_path.exists():
        print(f"training complete already ({work / 'summary.json'}); use --fresh to train again")
        return 0

    t_session = time.time()
    cpu0 = resource.getrusage(resource.RUSAGE_SELF)
    torch.set_num_threads(C.THREADS)
    torch.manual_seed(cfg.seed)
    dtype_name = ("bf16" if C.fast_bf16() else "fp32") if cfg.dtype == "auto" else cfg.dtype
    dtype = torch.bfloat16 if dtype_name == "bf16" else torch.float32

    tok = AutoTokenizer.from_pretrained(C.BASE_MODEL, revision=C.BASE_REVISION)
    train_rows = D.load_split("train")
    if args.limit:
        train_rows = train_rows[:args.limit]
    val_rows = D.load_split("validation")
    shared = prefix_ids(tok, cfg.target, cfg.prompt) if cfg.shared_prefix else []
    train = [encode(tok, cfg.target, cfg.prompt, r, shared) for r in train_rows]
    val = [encode(tok, cfg.target, cfg.prompt, r, shared) for r in val_rows]
    longest = len(shared) + max(len(x) for x, _ in train + val)
    if longest > cfg.max_length:
        raise SystemExit(f"an example has {longest} tokens, above max_length {cfg.max_length}: raise it, never cut a"
                         " JSON target (lesson 12.3)")

    model = AutoModelForCausalLM.from_pretrained(C.BASE_MODEL, revision=C.BASE_REVISION, dtype=dtype)
    model.config.use_cache = False
    lora = LoraConfig(r=cfg.r, lora_alpha=cfg.lora_alpha, lora_dropout=cfg.lora_dropout,
                      target_modules=cfg.target_modules, task_type="CAUSAL_LM")
    model = get_peft_model(model, lora)
    params = [p for p in model.parameters() if p.requires_grad]
    n_trainable = sum(p.numel() for p in params)
    opt = torch.optim.AdamW(params, lr=cfg.learning_rate, weight_decay=0.0)

    steps_per_epoch = math.ceil(len(train) / (cfg.micro_batch * cfg.accumulation))
    total_steps = steps_per_epoch * cfg.epochs
    warmup = max(1, round(cfg.warmup_ratio * total_steps))
    sched = torch.optim.lr_scheduler.LambdaLR(opt, lambda s: lr_factor(s, total_steps, warmup))

    state: dict[str, Any] = {"global_step": 0, "history": [], "evals": [], "sessions": []}
    if state_path.exists():
        saved = torch.load(state_path, weights_only=False)
        if saved["config"] != cfg.as_dict() or saved["n_train"] != len(train):
            raise SystemExit("the checkpoint was made with other settings or data; use --fresh")
        set_peft_model_state_dict(model, saved["adapter"])
        opt.load_state_dict(saved["optimizer"])
        sched.load_state_dict(saved["scheduler"])
        torch.set_rng_state(saved["torch_rng"])
        state = saved["state"]
        print(f"resumed at step {state['global_step']} of {total_steps} "
              f"({sum(s['minutes'] for s in state['sessions']):.1f} minutes in earlier sessions)")
    else:
        print(f"training {n_trainable:,} LoRA parameters on {len(train)} tickets: {cfg.epochs} epochs x "
              f"{steps_per_epoch} steps of {cfg.micro_batch * cfg.accumulation}, {dtype_name}, {C.THREADS} threads")

    def checkpoint(reason: str) -> None:
        state["sessions"].append(session_record(reason))
        _atomic_save({"config": cfg.as_dict(), "n_train": len(train),
                      "adapter": get_peft_model_state_dict(model, save_embedding_layers=False),
                      "optimizer": opt.state_dict(), "scheduler": sched.state_dict(),
                      "torch_rng": torch.get_rng_state(), "state": state}, state_path)
        state["sessions"].pop()           # re-added by the next checkpoint of this session

    bf16 = dtype_name == "bf16"

    def shared_cache():
        return prefix_cache(model, shared, bf16) if shared else None

    @torch.no_grad()
    def validation_loss() -> float:
        model.eval()
        cache = shared_cache()
        total, n = 0.0, 0
        for i in range(0, len(val), 4):
            ids, labels, mask = collate(val[i:i + 4], tok.pad_token_id)
            with torch.autocast("cpu", dtype=torch.bfloat16, enabled=bf16):
                s, k = target_loss_sum(model, ids, labels, mask, cache, len(shared))
            total, n = total + s.item(), n + k
        model.train()
        return total / n

    if shared and state["global_step"] == 0:
        # The shared prefix must not change the forward pass: compare with the full sequences on 4 tickets.
        model.eval()
        with torch.no_grad(), torch.autocast("cpu", dtype=torch.bfloat16, enabled=bf16):
            full = [encode(tok, cfg.target, cfg.prompt, r) for r in train_rows[:4]]
            a = sum(target_loss_sum(model, *collate([x], tok.pad_token_id))[0].item() for x in full)
            b = target_loss_sum(model, *collate(train[:4], tok.pad_token_id), shared_cache(), len(shared))[0].item()
        model.train()
        if abs(a - b) > 0.02 * abs(a):
            raise SystemExit(f"shared-prefix loss {b:.4f} differs from the full-sequence loss {a:.4f}")
        print(f"check: loss over 4 tickets {a:.4f} on full sequences, {b:.4f} with the shared {len(shared)}-token prefix")

    def session_record(reason: str) -> dict[str, Any]:
        return {"started": datetime.fromtimestamp(t_session, timezone.utc).isoformat(timespec="seconds"),
                "minutes": round((time.time() - t_session) / 60, 2),
                "cpu_core_minutes": round(_cpu_seconds(cpu0) / 60, 2), "steps_to": state["global_step"],
                "reason": reason, "load_average": round(os.getloadavg()[0], 1), "threads": C.THREADS,
                "peak_rss_gb": round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1e6, 1)}

    def finish(reason: str) -> int:
        """Write summary.json from the evaluations so far and drop the bulky resumable state."""
        state["sessions"].append(session_record(reason))
        best = min(state["evals"], key=lambda e: e["val_loss"])
        summary = {
            "base_model": C.BASE_MODEL, "base_revision": C.BASE_REVISION, "target": cfg.target,
            "prompt": cfg.prompt, "prompt_sha256_16": P.sha(P.system_text(cfg.prompt)),
            "shared_prefix_tokens": len(shared), "config": cfg.as_dict(), "patience": args.patience,
            "dtype": dtype_name, "trainable_parameters": n_trainable, "train_tickets": len(train),
            "validation_tickets": len(val), "train_fingerprint": D.fingerprint(train_rows),
            "planned_steps": total_steps, "steps_run": state["global_step"], "steps_per_epoch": steps_per_epoch,
            "stopped": reason, "best_by_validation_loss": best, "evals": state["evals"],
            "history": state["history"], "sessions": state["sessions"],
            "wall_minutes": round(sum(s["minutes"] for s in state["sessions"]), 1),
            "cpu_core_minutes": round(sum(s["cpu_core_minutes"] for s in state["sessions"]), 1),
            "peak_rss_gb": max(s.get("peak_rss_gb", 0) for s in state["sessions"]),
            "cpu": platform.processor() or platform.machine(), "logical_cpus": os.cpu_count(),
            "versions": _versions(), "finished": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        }
        (work / "summary.json").write_text(json.dumps(summary, indent=1), encoding="utf-8")
        state_path.unlink(missing_ok=True)
        print(f"training complete ({reason}): {state['global_step']} of {total_steps} steps in "
              f"{summary['wall_minutes']} minutes over {len(state['sessions'])} session(s); best validation loss "
              f"{best['val_loss']} at step {best['step']} ({best['adapter']})")
        return 0

    def stalled() -> str | None:
        evals = state["evals"]
        if not evals:
            return None
        best_i = min(range(len(evals)), key=lambda i: evals[i]["val_loss"])
        if len(evals) - 1 - best_i >= args.patience:
            return (f"early stop: validation loss has not improved for {len(evals) - 1 - best_i} checks "
                    f"since step {evals[best_i]['step']}")
        return None

    if (why := stalled()) is not None:
        return finish(why)
    model.train()
    last_ckpt = time.time()
    step_seconds = 30.0
    while state["global_step"] < total_steps:
        g = state["global_step"]
        if time.time() - t_session + step_seconds * 1.5 > args.max_minutes * 60:
            checkpoint("time limit")
            print(f"paused at step {g} of {total_steps} after {(time.time() - t_session) / 60:.1f} minutes; "
                  "run the same command again to resume")
            return 0
        epoch, b = divmod(g, steps_per_epoch)
        order = random.Random(cfg.seed + epoch).sample(range(len(train)), len(train))
        chunk = [train[j] for j in order[b * cfg.micro_batch * cfg.accumulation:(b + 1) * cfg.micro_batch * cfg.accumulation]]
        n_target = sum(sum(1 for t in y if t != -100) for _, y in chunk)   # labels include <|im_end|>
        t0 = time.time()
        loss_total = 0.0
        cache = shared_cache()                  # the guide through this step's weights, once
        for i in range(0, len(chunk), cfg.micro_batch):
            ids, labels, mask = collate(chunk[i:i + cfg.micro_batch], tok.pad_token_id)
            with torch.autocast("cpu", dtype=torch.bfloat16, enabled=bf16):
                s, _ = target_loss_sum(model, ids, labels, mask, cache, len(shared))
            (s / n_target).backward()
            loss_total += s.item()
        grad_norm = torch.nn.utils.clip_grad_norm_(params, 1.0).item()
        opt.step()
        sched.step()
        opt.zero_grad(set_to_none=True)
        step_seconds = 0.7 * step_seconds + 0.3 * (time.time() - t0) if g else time.time() - t0
        state["global_step"] = g + 1
        row = {"step": g + 1, "epoch": round((g + 1) / steps_per_epoch, 3), "loss": round(loss_total / n_target, 4),
               "lr": round(sched.get_last_lr()[0], 8), "grad_norm": round(grad_norm, 3),
               "seconds": round(time.time() - t0, 2), "rss_gb": round(rss_gb(), 1)}
        state["history"].append(row)
        if (g + 1) % 5 == 0 or g == 0:
            print(f"step {g + 1:>3}/{total_steps}  epoch {row['epoch']:.2f}  loss {row['loss']:.4f}  "
                  f"lr {row['lr']:.2e}  {row['seconds']:.1f} s/step  {row['rss_gb']:.1f} GB", flush=True)
        if (g + 1) % cfg.eval_every == 0 or g + 1 == total_steps:
            vl = validation_loss()
            name = f"step-{g + 1:03d}"
            model.save_pretrained(work / "adapters" / name, save_embedding_layers=False)
            state["evals"].append({"step": g + 1, "epoch": row["epoch"], "val_loss": round(vl, 4), "adapter": name})
            print(f"  validation loss {vl:.4f} at step {g + 1}; adapter saved as {name}", flush=True)
            if (why := stalled()) is not None:
                return finish(why)
        if time.time() - last_ckpt > cfg.checkpoint_minutes * 60:
            checkpoint("periodic")
            last_ckpt = time.time()

    return finish("complete")


def rss_gb() -> float:
    """Resident memory of this process now, in GB (Linux and WSL; elsewhere the peak so far)."""
    try:
        with open("/proc/self/statm") as f:
            return int(f.read().split()[1]) * os.sysconf("SC_PAGE_SIZE") / 1e9
    except OSError:
        return resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1e6


def _cpu_seconds(start) -> float:
    now = resource.getrusage(resource.RUSAGE_SELF)
    return (now.ru_utime - start.ru_utime) + (now.ru_stime - start.ru_stime)


if __name__ == "__main__":
    sys.exit(main())
