"""Start, check and stop llama.cpp's llama-server for this lab (the laptop path).

    uv run python -m pravah_serve.server --slots 4          # serve the tuned GGUF until Ctrl+C
    uv run python -m pravah_serve.server --print            # print the command only

The command the lab runs (lesson 12.5's flags, and why):

- `-m <GGUF> --alias pravah-router`: lab 12a's tuned model, Q8_0; clients put the alias in `model`.
- `-np N -c N*1024`: N slots, each with 1,024 tokens of context. llama-server splits `-c` across the slots, and a
  routing request needs about 100 prompt tokens plus at most 96 output tokens. Continuous batching is on by default:
  a finished request frees its slot at the next step, and new requests join running ones.
- `-t 4`: one thread per physical core (4 cores, 8 logical CPUs in the build sandbox). On a shared or busy machine,
  as many threads as logical CPUs made llama.cpp stall (see the README).
- `--host 127.0.0.1` and `--api-key`: never expose a model server without authentication (lesson 11.6); the key
  comes from LLAMA_API_KEY, generated per run when unset.
- `--metrics`: a Prometheus endpoint with token counters, checked against the client's numbers.
- `--slot-save-path`: lets a long recording run save a slot's KV cache, with its context checkpoints, and restore it
  in the next session, so a 4,800-token few-shot prefix is processed once instead of once per session.

Thinking is switched off per request (`chat_template_kwargs: {"enable_thinking": false}`), which renders the prompt
the adapter was trained on.
"""
from __future__ import annotations

import argparse
import json
import os
import secrets
import shutil
import subprocess
import sys
import time
from pathlib import Path

import httpx

from . import config as C


def ollama_gguf(tag: str) -> Path:
    """The GGUF file Ollama serves for `tag` (its model layer in the local store), so llama-server can run the very
    same weights. Ollama keeps models under OLLAMA_MODELS (default ~/.ollama/models)."""
    root = Path(os.environ.get("OLLAMA_MODELS", Path.home() / ".ollama" / "models")).expanduser()
    name, _, version = tag.partition(":")
    manifest = root / "manifests" / "registry.ollama.ai" / "library" / name / (version or "latest")
    layers = json.loads(manifest.read_text(encoding="utf-8"))["layers"]
    digest = next(x["digest"] for x in layers if x["mediaType"].endswith(".model"))
    return root / "blobs" / digest.replace(":", "-")


def binary() -> str:
    exe = shutil.which(C.LLAMA_SERVER) or (C.LLAMA_SERVER if Path(C.LLAMA_SERVER).exists() else None)
    if exe is None:
        raise SystemExit(f"{C.LLAMA_SERVER} not found: install llama.cpp's release (README, Set up) or set LLAMA_SERVER")
    return exe


def version(exe: str | None = None) -> str:
    out = subprocess.run([exe or binary(), "--version"], capture_output=True, text=True, timeout=60)
    text = (out.stdout + out.stderr).strip().splitlines()
    return next((line for line in text if "version" in line), text[0] if text else "unknown")


def command(model: Path, slots: int, threads: int = C.THREADS, port: int = C.LLAMA_PORT, alias: str = C.SERVED_NAME,
            ctx_per_slot: int = C.CTX_PER_SLOT, api_key: str | None = None, slot_dir: Path | None = None) -> list[str]:
    cmd = [binary(), "-m", str(model), "--alias", alias, "-np", str(slots), "-c", str(slots * ctx_per_slot),
           "-t", str(threads), "--host", C.LLAMA_HOST, "--port", str(port), "--metrics", "--no-webui"]
    if api_key:
        cmd += ["--api-key", api_key]
    if slot_dir:
        cmd += ["--slot-save-path", str(slot_dir)]
    return cmd


class Server:
    """llama-server as a context manager: started, waited for, and stopped (its log goes to M12B_WORK/logs)."""

    def __init__(self, model: Path, slots: int, threads: int = C.THREADS, port: int = C.LLAMA_PORT,
                 alias: str = C.SERVED_NAME, ctx_per_slot: int = C.CTX_PER_SLOT, slot_dir: Path | None = None,
                 log_name: str = "llama-server"):
        if not Path(model).exists():
            raise SystemExit(f"{model} not found: lab 12a's export writes it (README, step 1), or set M12B_GGUF")
        self.model, self.slots, self.threads, self.port, self.alias = Path(model), slots, threads, port, alias
        self.key = os.environ.get("LLAMA_API_KEY") or secrets.token_hex(16)
        self.slot_dir = slot_dir
        if slot_dir:
            Path(slot_dir).mkdir(parents=True, exist_ok=True)
        self.cmd = command(self.model, slots, threads, port, alias, ctx_per_slot, self.key, slot_dir)
        self.base = f"http://{C.LLAMA_HOST}:{port}"
        (C.WORK / "logs").mkdir(parents=True, exist_ok=True)
        self.log_path = C.WORK / "logs" / f"{log_name}-{time.strftime('%Y%m%d-%H%M%S')}.log"
        self.proc: subprocess.Popen | None = None
        self.load_seconds = None

    @property
    def headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {self.key}"}

    def __enter__(self) -> "Server":
        t0 = time.time()
        self.log = open(self.log_path, "w", encoding="utf-8")
        self.proc = subprocess.Popen(self.cmd, stdout=self.log, stderr=subprocess.STDOUT)
        deadline = time.time() + 600
        while time.time() < deadline:
            if self.proc.poll() is not None:
                raise SystemExit(f"llama-server exited with {self.proc.returncode}; see {self.log_path}")
            try:
                if httpx.get(self.base + "/health", timeout=3).json().get("status") == "ok":
                    self.load_seconds = round(time.time() - t0, 1)
                    return self
            except (httpx.HTTPError, ValueError):
                pass
            time.sleep(1)
        raise SystemExit(f"llama-server did not become ready in 10 minutes; see {self.log_path}")

    def __exit__(self, *exc) -> None:
        if self.proc and self.proc.poll() is None:
            self.proc.terminate()
            try:
                self.proc.wait(timeout=30)
            except subprocess.TimeoutExpired:
                self.proc.kill()
        self.log.close()

    def props(self) -> dict:
        return httpx.get(self.base + "/props", headers=self.headers, timeout=30).json()

    def metrics(self) -> dict[str, float]:
        """The Prometheus counters, as {name: value}."""
        text = httpx.get(self.base + "/metrics", headers=self.headers, timeout=30).text
        out = {}
        for line in text.splitlines():
            if line and not line.startswith("#"):
                name, _, value = line.rpartition(" ")
                try:
                    out[name] = float(value)
                except ValueError:
                    pass
        return out

    def slot(self, action: str, filename: str, slot_id: int = 0) -> dict:
        r = httpx.post(f"{self.base}/slots/{slot_id}?action={action}", json={"filename": filename},
                       headers=self.headers, timeout=1800)
        return r.json() if r.status_code == 200 else {"error": r.text, "status": r.status_code}


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Serve the tuned router with llama-server.")
    ap.add_argument("--slots", type=int, default=4)
    ap.add_argument("--threads", type=int, default=C.THREADS)
    ap.add_argument("--port", type=int, default=C.LLAMA_PORT)
    ap.add_argument("--model", type=Path, default=C.GGUF)
    ap.add_argument("--print", action="store_true", help="print the command and exit")
    args = ap.parse_args(argv)
    if args.print:
        print(" ".join(command(args.model, args.slots, args.threads, args.port, api_key="$LLAMA_API_KEY")))
        return 0
    with Server(args.model, args.slots, args.threads, args.port) as s:
        print(f"serving {args.model.name} as {s.alias} at {s.base}/v1 with {args.slots} slots and {args.threads} "
              f"threads (ready in {s.load_seconds} s); API key in LLAMA_API_KEY or: {s.key}\nCtrl+C stops it.")
        try:
            s.proc.wait()
        except KeyboardInterrupt:
            pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
