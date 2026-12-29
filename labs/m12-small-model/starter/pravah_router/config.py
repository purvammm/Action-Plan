"""Settings for lab 12a: paths, the base model, the two targets, the LoRA recipe and the decoding.

Two paths share this package:

- the CPU path (runs on a laptop): LoRA on a 16-bit copy of the base model, trained on the compact *routing*
  target (intent plus the four fields a router needs), in resumable chunks;
- the GPU path (notebook/pravah_qlora_t4.ipynb on a Kaggle or Colab T4): QLoRA on the full *intake* target, the
  ServiceRequest JSON. The notebook imports the same data, prompt and evaluation code.

Everything can be overridden in `.env` (copy `.env.example`) or the environment. Large files (checkpoints, the
merged model, GGUF files) go to M12_WORK, outside the repository; small outputs (predictions, reports) go to out/.
"""
from __future__ import annotations

import os
from dataclasses import asdict, dataclass
from pathlib import Path

LAB = Path(__file__).resolve().parents[2]            # labs/m12-small-model
PACKAGE_DIR = Path(__file__).resolve().parent.parent.name   # "solution" or "starter"


def load_dotenv(path: Path) -> None:
    """Read KEY=VALUE lines from .env without overriding variables that are already set."""
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            key, sep, value = line.strip().partition("=")
            if sep and key and not key.startswith("#"):
                os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


load_dotenv(LAB / ".env")


def _path(name: str, default: Path) -> Path:
    return Path(os.environ.get(name, str(default))).expanduser()


DATA = _path("PRAVAH_DATA", LAB.parent / "data" / "pravah")          # labs/data/pravah
PROMPTS = _path("M12_PROMPTS", LAB / "prompts")
FIXTURES = LAB / "fixtures"
OUT = _path("M12_OUT", LAB / "out")
WORK = _path("M12_WORK", Path.home() / ".cache" / "pravah-m12a")     # checkpoints, merged model, GGUF

BASE_MODEL = os.environ.get("M12_BASE_MODEL", "Qwen/Qwen3.5-0.8B")    # the course's hf.small
BASE_REVISION = os.environ.get("M12_BASE_REVISION", "2fc06364715b967f1860aea9cf38778875588b17")
OLLAMA_HOST = os.environ.get("OLLAMA_HOST", "http://127.0.0.1:11434")
OLLAMA_MODEL = os.environ.get("M12_OLLAMA_MODEL", "pravah-router")
THREADS = int(os.environ.get("M12_THREADS", "0")) or (os.cpu_count() or 4)

# ---------------------------------------------------------------------------------------------------- targets
INTENT = "issue_category"
#: The compact routing target, in the order the model writes it: the evidence (centre, codes) before the decision
#: (intent), then what follows from both (urgency, why a person must look).
ROUTING_FIELDS: tuple[str, ...] = ("centre", "error_codes", "issue_category", "urgency", "human_reason")
TARGETS = {
    # tuned: the one-paragraph instruction the adapter is trained and run with; fewshot: the label guide (field
    # rules, the precedence rule, the 12 intent definitions with "not this" notes) plus 36 worked examples; guide:
    # the label guide alone, the second recipe the lab measured on validation.
    "routing": {"tuned": "router.v1", "fewshot": "router-fewshot.v1", "guide": "router-guide.v1",
                "fields": ROUTING_FIELDS, "received": False, "max_new_tokens": 96},
    # The intake target is the whole ServiceRequest (all 18 fields, the schema's order); scored on SCORED_FIELDS.
    "intake": {"tuned": "intake.v1", "fewshot": "intake-fewshot.v1", "guide": "intake-guide.v1",
               "fields": None, "received": True, "max_new_tokens": 320},
}
SYSTEMS = ("fewshot", "tuned")        # the two systems compared on the same tickets


@dataclass(frozen=True)
class TrainConfig:
    """The CPU recipe. Same LoRA settings as the notebook's QLoRA run (lesson 12.3), on a 16-bit base."""

    target: str = "routing"
    prompt: str = "router.v1"            # the system prompt the adapter is trained (and later run) with
    shared_prefix: bool = False           # compute the system prompt once per step without gradient (guide recipe)
    r: int = 16
    lora_alpha: int = 32
    lora_dropout: float = 0.05
    target_modules: str = "all-linear"
    learning_rate: float = 2e-4
    warmup_ratio: float = 0.05            # share of all optimiser steps
    epochs: int = 3
    micro_batch: int = 4                  # tickets per forward pass (peak memory about 11 GB)
    accumulation: int = 4                 # micro-batches per optimiser step: effective batch 16
    eval_every: int = 24                  # optimiser steps between validation-loss checks (a third of an epoch)
    checkpoint_minutes: float = 3.0       # resumable checkpoint at least this often
    max_length: int = 2048                # the guide, the longest ticket and its target fit; checked, never cut
    seed: int = 0
    dtype: str = "auto"                   # bf16 where the CPU has fast BF16 (AVX512-BF16 or AMX), else fp32

    def as_dict(self) -> dict:
        return asdict(self)


#: The two recipes the lab measured. "short" (the default) trains with the one-paragraph instruction, the design a
#: tuned model is for: a prompt 50 times shorter than the few-shot one. "guide" trains with the whole label guide in
#: the system prompt, computed once per step (python -m pravah_router.train --recipe guide); it did not do better on
#: validation (README, "What else was tried").
RECIPES = {
    "short": {},
    "guide": {"prompt": "router-guide.v1", "shared_prefix": True, "micro_batch": 2, "accumulation": 8},
}


def fast_bf16() -> bool:
    """True when this CPU multiplies BF16 matrices natively (Intel AMX or AVX512-BF16, Apple M-series via MPS
    is not used here). Without it BF16 is emulated and slower than FP32."""
    import torch

    cpu = getattr(torch, "cpu", None)
    for probe in ("_is_amx_tile_supported", "_is_avx512_bf16_supported"):
        fn = getattr(cpu, probe, None)
        try:
            if fn is not None and fn():
                return True
        except Exception:  # pragma: no cover - probes differ between torch builds
            pass
    return False
