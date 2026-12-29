"""Merge the selected adapter into the 16-bit base, convert it to GGUF with llama.cpp, quantise it, write the
Modelfile and import it into Ollama.

    uv run python -m pravah_router.export --llama-cpp ~/llama.cpp            # Q8_0 by default
    uv run python -m pravah_router.export --llama-cpp ~/llama.cpp --quant Q4_K_M --name pravah-router:q4_k_m

Steps (lesson 12.4's merge path):

1. `merge_and_unload()` folds (alpha / r) * B A into each wrapped weight of the BF16 base: the same merged weights
   that pravah_router.predict scored. Saved as Safetensors with the tokeniser and chat template.
2. llama.cpp's `convert_hf_to_gguf.py --outtype bf16 --no-mtp` writes a 16-bit GGUF. `--no-mtp` because the merged
   checkpoint has no multi-token-prediction head (transformers does not load it), while its config still declares
   one.
3. `llama-quantize` (from a llama.cpp release) writes Q8_0 or Q4_K_M. Ollama does not quantise a GGUF on import, so
   the file you import is the file that runs. Without the binary, Q8_0 can come from the converter itself.
4. A Modelfile with the tuned system prompt and greedy settings. No TEMPLATE: Ollama 0.40 renders the chat template
   stored in the GGUF, and a request with "think": false gets exactly the prompt the model was trained on.
5. `ollama create <name> -f Modelfile`.

Everything large goes to M12_WORK; `export.json` records sizes, SHA-256 digests, versions and minutes.
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

from . import config as C
from . import prompts as P
from .predict import selected_adapter, sha256_file, trained_prompt

LICENCE = ("Apache License 2.0, inherited from the base model (see its LICENSE). Fine-tuned on synthetic course "
           "data (Pravah, CC BY 4.0) for lab 12a of GenAI Engineering; not for production use.")


def modelfile(gguf_name: str, system: str) -> str:
    return (f"FROM ./{gguf_name}\n"
            f'SYSTEM """{system}"""\n'
            "PARAMETER temperature 0\n"
            f"PARAMETER num_predict {C.TARGETS['routing']['max_new_tokens']}\n"
            "PARAMETER num_ctx 1024\n"
            f'LICENSE """{LICENCE}"""\n')


def merge(adapter: Path, out: Path) -> None:
    import torch
    from peft import PeftModel
    from transformers import AutoModelForCausalLM, AutoTokenizer

    base = AutoModelForCausalLM.from_pretrained(C.BASE_MODEL, revision=C.BASE_REVISION, dtype=torch.bfloat16)
    merged = PeftModel.from_pretrained(base, str(adapter)).merge_and_unload()
    tmp = out.with_name(out.name + ".tmp")
    shutil.rmtree(tmp, ignore_errors=True)
    merged.save_pretrained(tmp, safe_serialization=True)
    AutoTokenizer.from_pretrained(C.BASE_MODEL, revision=C.BASE_REVISION).save_pretrained(tmp)
    shutil.rmtree(out, ignore_errors=True)
    os.replace(tmp, out)


def run(cmd: list[str], **kw) -> subprocess.CompletedProcess:
    print("$ " + " ".join(str(c) for c in cmd), flush=True)
    return subprocess.run([str(c) for c in cmd], check=True, **kw)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Merge, convert to GGUF, quantise and import into Ollama.")
    ap.add_argument("--adapter", default=None, help="adapter folder or name (default: the selected checkpoint)")
    ap.add_argument("--llama-cpp", type=Path, default=Path(os.environ.get("LLAMA_CPP_DIR", "~/llama.cpp")).expanduser(),
                    help="llama.cpp source folder with convert_hf_to_gguf.py (the tag you tested, e.g. b13368)")
    ap.add_argument("--quantize-bin", default=os.environ.get("LLAMA_QUANTIZE", "llama-quantize"),
                    help="llama-quantize from a llama.cpp release (on PATH, or a path)")
    ap.add_argument("--quant", default="Q8_0", choices=("Q8_0", "Q4_K_M", "BF16"))
    ap.add_argument("--name", default=C.OLLAMA_MODEL, help="Ollama model name")
    ap.add_argument("--no-ollama", action="store_true", help="stop after writing the GGUF and the Modelfile")
    args = ap.parse_args(argv)

    t0 = time.time()
    name = args.adapter or selected_adapter(C.WORK)
    adapter = Path(name) if Path(name).is_dir() else C.WORK / "train" / "adapters" / name
    merged = C.WORK / "merged"
    gguf_dir = C.WORK / "gguf"
    gguf_dir.mkdir(parents=True, exist_ok=True)
    adapter_sha = sha256_file(adapter / "adapter_model.safetensors")
    source = merged / "source.json"
    if not (source.exists() and json.loads(source.read_text())["adapter_sha256"] == adapter_sha):
        print(f"merging {adapter.name} into the BF16 base -> {merged}")
        merge(adapter, merged)
        source.write_text(json.dumps({"adapter": adapter.name, "adapter_sha256": adapter_sha}), encoding="utf-8")
    t_merge = time.time()

    converter = args.llama_cpp / "convert_hf_to_gguf.py"
    if not converter.exists():
        raise SystemExit(f"{converter} not found: download llama.cpp's source at the tag you use (README, step 6) "
                         "and pass --llama-cpp")
    bf16 = gguf_dir / "pravah-router-bf16.gguf"
    run([sys.executable, converter, merged, "--outtype", "bf16", "--no-mtp", "--outfile", bf16],
        stdout=subprocess.DEVNULL)
    t_convert = time.time()
    target = bf16
    how = "llama-quantize"
    if args.quant != "BF16":
        target = gguf_dir / f"pravah-router-{args.quant}.gguf"
        qbin = os.path.expanduser(args.quantize_bin)
        quantize = shutil.which(qbin) or (qbin if Path(qbin).exists() else None)
        if quantize:
            run([quantize, bf16, target, args.quant, str(C.THREADS)], stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL)
        elif args.quant == "Q8_0":
            how = "convert_hf_to_gguf.py --outtype q8_0"
            run([sys.executable, converter, merged, "--outtype", "q8_0", "--no-mtp", "--outfile", target],
                stdout=subprocess.DEVNULL)
        else:
            raise SystemExit(f"{args.quantize_bin} not found: Q4_K_M needs llama-quantize from a llama.cpp release")
    t_quant = time.time()

    prompt = trained_prompt(C.WORK, "routing")
    system = P.system_text(prompt)
    (gguf_dir / "Modelfile").write_text(modelfile(target.name, system), encoding="utf-8")
    created = None
    if not args.no_ollama:
        ollama = shutil.which("ollama")
        if ollama is None:
            print("ollama is not on PATH: import later with  cd", gguf_dir, "&& ollama create", args.name, "-f Modelfile")
        else:
            run([ollama, "create", args.name, "-f", "Modelfile"], cwd=gguf_dir, stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL)
            created = args.name
    record = {
        "adapter": adapter.name, "adapter_sha256": adapter_sha, "merged": str(merged), "prompt": prompt,
        "prompt_sha256_16": P.sha(system),
        "gguf_bf16": {"file": bf16.name, "bytes": bf16.stat().st_size},
        "gguf": {"file": target.name, "quant": args.quant, "bytes": target.stat().st_size,
                 "sha256": sha256_file(target), "how": how},
        "llama_cpp": args.llama_cpp.name, "ollama_model": created, "modelfile": (gguf_dir / "Modelfile").read_text(),
        "minutes": {"merge": round((t_merge - t0) / 60, 2), "convert": round((t_convert - t_merge) / 60, 2),
                    "quantise": round((t_quant - t_convert) / 60, 2)},
        "finished": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }
    (gguf_dir / f"export-{args.quant}.json").write_text(json.dumps(record, indent=1), encoding="utf-8")
    print(f"{target.name}: {target.stat().st_size / 1e6:.0f} MB ({args.quant}, {how}); 16-bit GGUF "
          f"{bf16.stat().st_size / 1e6:.0f} MB; Ollama model {created or '(not created)'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
