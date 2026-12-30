"""The upload kit for the GPU path: what gpu/pravah_vllm_t4.ipynb needs besides the model, in one small zip.

    uv run python -m pravah_serve.kit        # writes out/pravah-m12b-kit.zip (about 35 KB)

Contents:

- requests.jsonl: the 482 routing requests of the CPU load test in the same order (the first 480 tickets of test,
  validation and train, then the two warm-up tickets): id, split and the two chat messages (router.v1 as the system
  message, the ticket as the user message). The notebook renders them with the model's own chat template, so vLLM
  sees exactly the prompt the adapter was trained on.
- recorded.json: the CPU load test's numbers at 1, 4 and 16 users (fixtures/results.json) and the recorded
  llama-server replies to the first 40 test tickets, so the notebook can print the T4 next to the laptop path and
  check that the GPU gives the same routing.
- MANIFEST.json: the prompt's SHA-256, the GGUF the CPU numbers came from, the date.

Only synthetic Pravah tickets go into the kit.
"""
from __future__ import annotations

import io
import json
import sys
import zipfile
from typing import Any

from . import config as C
from . import prompts as PR
from .bench import tickets
from .common import read_jsonl, today

N_LEVELS = {u: C.REQUESTS[u] for u in C.LEVELS}


def build() -> dict[str, Any]:
    _, D, _, _ = C.router()
    rows = tickets(max(N_LEVELS.values()) + 2)
    split_of = {r["id"]: s for s in ("test", "validation", "train") for r in D.load_split(s)}
    requests = [{"id": r["id"], "split": split_of[r["id"]], "messages": PR.messages(PR.TUNED, r["text"])} for r in rows]
    results = json.loads((C.FIXTURES / "results.json").read_text(encoding="utf-8"))
    cpu = {k: {"users": b["users"], "summary": b["summary"], "cpu": b["cpu"], "threads": b["threads"],
               "load_average": b["load_average"], "server_version": b["server_version"]}
           for k, b in results["bench"].items()}
    recorded = {r["id"]: r["output"] for r in read_jsonl(C.FIXTURES / "triage" / "test-tuned.jsonl")}
    sample = [{"id": r["id"], "intent": r["intent"], "recorded": recorded[r["id"]]} for r in D.load_split("test")[:40]]
    manifest = {"what": "lab 12b's kit for the vLLM notebook (gpu/pravah_vllm_t4.ipynb)", "prompt": PR.TUNED,
                "prompt_sha256_16": PR.sha16(PR.system_text(PR.TUNED)), "levels": N_LEVELS,
                "max_tokens": C.MAX_NEW_TOKENS, "gguf_sha256": next(iter(results["bench"].values()))["gguf_sha256"],
                "built": today()}
    return {"requests": requests, "recorded": {"cpu_bench": cpu, "sample": sample}, "manifest": manifest}


def write(kit: dict[str, Any]) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("requests.jsonl", "".join(json.dumps(r, ensure_ascii=False) + "\n" for r in kit["requests"]))
        z.writestr("recorded.json", json.dumps(kit["recorded"], ensure_ascii=False, indent=1))
        z.writestr("MANIFEST.json", json.dumps(kit["manifest"], indent=1))
    return buf.getvalue()


def main(argv: list[str] | None = None) -> int:
    kit = build()
    C.OUT.mkdir(parents=True, exist_ok=True)
    path = C.OUT / "pravah-m12b-kit.zip"
    path.write_bytes(write(kit))
    print(f"wrote {path} ({path.stat().st_size / 1024:.0f} KB): {len(kit['requests'])} requests, the CPU numbers at "
          f"{', '.join(str(u) for u in N_LEVELS)} users and 40 recorded replies. Upload it to Kaggle as a private "
          "dataset (gpu/README.md).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
