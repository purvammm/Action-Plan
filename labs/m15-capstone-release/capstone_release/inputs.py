"""What a release freezes, and how each part is fingerprinted.

The suites replay recorded model calls through the earlier labs' code, so a release is defined by files: the prompts,
the routing policy, the price table, the fixtures, the lock files, the configuration the suites read, the synthetic
data and the labs' code. Each file gets its SHA-256. Models are the exception: what fingerprints a local model is
the digest Ollama reports for its tag, recorded both as installed now (when Ollama answers) and as found in the
fixtures that the replayed calls came from.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import subprocess
import urllib.request
from pathlib import Path
from typing import Any

import yaml

from .paths import (CKPT, DATA, LAB, M02, M05, M06, M07, M08, M09, M10, M11, M12A, M12B, M12B_POLICY, M13, M13_POLICY,
                    M14, PRICES, REPO, SHARED, Capstone, m12b_present, rel)

# This lab's own modules that decide how the suites run and what they report. The ones that only read reports
# afterwards (fields, readme, checklist, demo, status) are not inputs: changing them changes no measurement.
RUNTIME = [LAB / "capstone_release" / n for n in ("__init__.py", "paths.py", "inputs.py", "freeze.py", "suites.py",
                                                  "release.py", "shims")]

SKIP_DIRS = {"__pycache__", ".venv", ".venvs", "out", ".cache", "target", "node_modules", ".pytest_cache", "index",
             ".git", ".mypy_cache", ".ruff_cache"}
SKIP_SUFFIXES = {".pyc", ".pyo"}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for block in iter(lambda: fh.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def files_under(path: Path) -> list[Path]:
    """Every file of a folder (or the file itself), skipping caches, environments and outputs, in a stable order."""
    if path.is_file():
        return [path]
    if not path.is_dir():
        return []
    found = []
    for root, dirs, names in os.walk(path):
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS)
        for n in sorted(names):
            if Path(n).suffix not in SKIP_SUFFIXES:
                found.append(Path(root) / n)
    return found


def groups(cap: Capstone, with_java: bool = False) -> dict[str, list[Path]]:
    """The folders and files of each input group. Lab 12b's are included only when it is present."""
    b = m12b_present()
    prompts = [M05 / "prompts", M06 / "prompts", M07 / "prompts", M09 / "prompts", M10 / "prompts", M11 / "prompts",
               M12A / "prompts", CKPT / "solution" / "prompts", *([M12B / "prompts"] if b else []),
               *([M08 / "prompts", M14 / "prompts"] if with_java else [])]
    fixtures = [M05 / "fixtures", M06 / "fixtures", M10 / "fixtures", M11 / "fixtures", CKPT / "fixtures",
                M12A / "fixtures", M13 / "fixtures", *([M12B / "fixtures"] if b else [])]
    locks = [LAB / "uv.lock", M10 / "uv.lock", M11 / "uv.lock", CKPT / "uv.lock", M13 / "uv.lock",
             *([M12B / "uv.lock"] if b else []), *([M14 / "uv.lock", M14 / "solution" / "pom.xml"] if with_java else [])]
    config = [cap.settings_file, LAB / "pyproject.toml",
              M10 / "pyproject.toml", M10 / "release.toml", M10 / "gate.toml", M10 / "golden", M10 / "baseline",
              M10 / "labels" / "calibration.jsonl", M10 / "labels" / "mine.jsonl",
              PRICES, M02 / "pyproject.toml",
              M11 / "pyproject.toml", CKPT / "pyproject.toml", CKPT / "solution" / "release.toml",
              M13 / "pyproject.toml", M13 / "alerts.yaml", M13 / "soak-mix.yaml", M13 / "Dockerfile",
              M13 / "Dockerfile.dockerignore", M13 / "compose.yaml", M13 / "deploy.sh", M13 / "teardown.sh",
              M13 / "tools" / "sim-cloud", *([M12B / "pyproject.toml", M12B / "routing"] if b else [])]
    data = [DATA]
    code = [M02 / "solution", SHARED, M05 / "solution", M06 / "solution", M07 / "solution", M10 / "solution",
            M10 / "gate", M11 / "solution", CKPT / "checkpoint", CKPT / "solution", M12A / "solution", M13 / "solution",
            M13 / "tests", *RUNTIME, *([M12B / "solution"] if b else []),
            *([M08 / "solution", M14 / "solution" / "src", M14 / "tools"] if with_java else [])]
    return {"prompts": prompts, "fixtures": fixtures, "locks": locks, "config": config, "data": data, "code": code}


def inventory(cap: Capstone, with_java: bool = False) -> dict[str, dict[str, str]]:
    """{group: {repository-relative path: sha256}}; a file belongs to the first group that lists it."""
    seen: set[str] = set()
    out: dict[str, dict[str, str]] = {}
    for name, paths in groups(cap, with_java).items():
        files: dict[str, str] = {}
        for p in paths:
            for f in files_under(p):
                if f.name == "README.md" and name in ("fixtures", "code"):
                    continue                       # documentation of the recordings or the code, read by no suite
                key = rel(f)
                if key not in seen:
                    seen.add(key)
                    files[key] = sha256_file(f)
        out[name] = dict(sorted(files.items()))
    return out


def tree_digest(files: dict[str, str]) -> str:
    return hashlib.sha256("".join(f"{p}\0{h}\n" for p, h in sorted(files.items())).encode()).hexdigest()


# ------------------------------------------------------------------------------------------------------- prompts
VERSION_RE = re.compile(r"[.-]v(\d+)(?:\.schema)?$")
PROMPT_EXTENSIONS = (".md", ".txt", ".yaml", ".yml", ".st", ".json")
PROMPT_USERS = {
    "m05-pravah-mitra-v0": "gate, soak (lab 5's grounded-answer and repair prompts: the gate's baseline, and the answer "
                           "prompt lab 13's setting names by default)",
    "m06-pravah-mitra-v1": "gate (lab 6's rewrites and the pinned judge)",
    "m07-booking-agent": "security, soak (lab 7's agent pieces, through lab 11)",
    "m08-mcp-server": "java (lab 8's MCP server, which the desk books through)",
    "m09-langgraph-agent": "gate, soak (answer prompt ids are looked up here too; mitra-answer.v2, the open pull "
                           "request, is not run by any suite)",
    "m10-eval-gate": "gate (the planted hotfix)",
    "m11-break-and-defend": "security, soak (build B6's prompts and tools)",
    "m12-small-model": "soak (the router's intents and prompts)",
    "m12-checkpoint": "cost (prompt v14)",
    "m12-serve-route": "routing (lab 12b's hosted router prompt)",
    "m14-java-service-desk": "java (the service desk's prompts and schema)",
}


def prompts(inv: dict[str, dict[str, str]]) -> list[dict[str, Any]]:
    out = []
    for path, sha in inv["prompts"].items():
        p = Path(path)
        stem = next((p.name[: -len(e)] for e in PROMPT_EXTENSIONS if p.name.endswith(e)), p.name)
        m = VERSION_RE.search(stem)
        lab = next((part for part in p.parts if part in PROMPT_USERS), "")
        out.append({"id": stem, "version": int(m.group(1)) if m else None, "path": path, "sha256": sha,
                    "used_by": PROMPT_USERS.get(lab, "")})
    return out


# -------------------------------------------------------------------------------------------------- the policy
def routing_policy(mode: str = "auto") -> dict[str, Any]:
    """Which routing policy the release runs: lab 12b's chosen one when it exists (auto), else lab 13's default."""
    if mode not in ("auto", "lab12b", "lab13"):
        raise SystemExit(f"--policy must be auto, lab12b or lab13, not {mode!r}")
    if mode == "lab12b" and not M12B_POLICY.exists():
        raise SystemExit(f"--policy lab12b: {rel(M12B_POLICY)} does not exist")
    if mode != "lab13" and M12B_POLICY.exists():
        path, source = M12B_POLICY, "lab 12b"
        why = f"{rel(M12B_POLICY)} exists, so the release runs lab 12b's chosen policy"
    else:
        path, source = M13_POLICY, "lab 13"
        why = ("chosen with --policy lab13" if mode == "lab13" else
               f"{rel(M12B_POLICY)} is not present, so the release runs lab 13's default")
    try:
        doc = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
    except yaml.YAMLError as e:
        raise SystemExit(f"{rel(path)} is not valid YAML: {e}")
    missing = [k for k in ("version", "policy", "paths", "classifier") if k not in doc]
    if missing:
        raise SystemExit(f"{rel(path)} is not in lab 13's schema (missing {', '.join(missing)}): lab 13's router "
                         "could not load it")
    kind = (doc.get("classifier") or {}).get("kind")
    replay = kind == "tfidf"
    return {"source": source, "path": rel(path), "sha256": sha256_file(path), "version": str(doc["version"]),
            "policy": doc["policy"], "classifier": kind, "threshold": doc.get("threshold"),
            "price_as": doc.get("price_as") or {}, "why": why, "replayable": replay,
            "replay_note": ("lab 13's recordings were made with the TF-IDF classifier, so the replay back end can "
                            "serve this policy" if replay else
                            f"classifier.kind is {kind!r}: the tuned model's calls are not in lab 13's recordings, "
                            "so the replay soak cannot serve every turn (soak with --backend ollama instead)")}


# ------------------------------------------------------------------------------------------------------- prices
def price_table() -> dict[str, Any]:
    doc = json.loads(PRICES.read_text(encoding="utf-8"))
    return {"path": rel(PRICES), "sha256": sha256_file(PRICES), "checked": doc.get("checked"),
            "source": doc.get("source"), "rows": len(doc.get("prices") or {})}


# ------------------------------------------------------------------------------------------------------- models
def ollama_tags(timeout: float = 2.0) -> dict[str, str] | None:
    """{tag: digest} from a running Ollama (OLLAMA_HOST or 127.0.0.1:11434), or None when it does not answer."""
    host = os.environ.get("OLLAMA_HOST") or "http://127.0.0.1:11434"
    host = host if "://" in host else "http://" + host
    try:
        with urllib.request.urlopen(host.rstrip("/") + "/api/tags", timeout=timeout) as r:
            doc = json.load(r)
    except (OSError, ValueError):
        return None
    out = {}
    for m in doc.get("models", []):
        name, digest = m.get("name") or m.get("model"), m.get("digest")
        if name and digest:
            out[name] = digest
            if name.endswith(":latest"):
                out[name[:-7]] = digest
    return out


def recorded_digests(inv: dict[str, dict[str, str]]) -> dict[str, set[str]]:
    """{tag: digests} named next to a model in the fixtures (lab 10's models.json, the recorded calls' lines)."""
    found: dict[str, set[str]] = {}

    def visit(obj: Any) -> None:
        if isinstance(obj, dict):
            model, digest = obj.get("model"), obj.get("digest")
            if isinstance(model, str) and isinstance(digest, str) and re.fullmatch(r"[0-9a-f]{12,64}", digest):
                found.setdefault(model, set()).add(digest)
            models = obj.get("models")
            if isinstance(models, dict):                      # lab 10's fixtures/models.json
                for tag, v in models.items():
                    if isinstance(v, dict) and isinstance(v.get("digest"), str):
                        found.setdefault(tag, set()).add(v["digest"])
            for v in obj.values():
                if isinstance(v, (dict, list)):
                    visit(v)
        elif isinstance(obj, list):
            for v in obj:
                visit(v)

    for path in inv["fixtures"]:
        p = REPO / path
        if p.suffix not in (".json", ".jsonl") or p.stat().st_size > 8 << 20:
            continue
        text = p.read_text(encoding="utf-8", errors="replace")
        if '"digest"' not in text:
            continue
        lines = text.splitlines() if p.suffix == ".jsonl" else [text]
        for line in lines:
            if '"digest"' in line:
                try:
                    visit(json.loads(line))
                except ValueError:
                    pass
    return found


def models(settings: dict, inv: dict[str, dict[str, str]], policy: dict[str, Any]) -> dict[str, Any]:
    keys = dict(settings.get("models") or {})
    if policy.get("classifier") == "model":
        keys.setdefault("lab12a.router", "pravah-router")
    installed = ollama_tags()
    recorded = recorded_digests(inv)
    rows = []
    for key, tag in keys.items():
        rec = sorted(recorded.get(tag, set()))
        inst = installed.get(tag) if installed is not None else None
        if installed is None:
            state = "Ollama not reachable: the digests recorded with the fixtures stand for the model"
        elif inst is None:
            state = "not installed in Ollama (only needed for live runs)"
        elif not rec:
            state = "installed; the fixtures name no digest for this tag"
        elif any(inst.startswith(d) or d.startswith(inst) for d in rec):
            state = "installed build is the recorded one"
        else:
            state = "DIFFERENT build installed: live runs would not match the recordings"
        rows.append({"key": key, "tag": tag, "installed_digest": inst, "recorded_digests": rec, "state": state})
    return {"ollama": "reachable" if installed is not None else "not reachable", "models": rows}


# ---------------------------------------------------------------------------------------------------------- git
def git(*args: str) -> str | None:
    try:
        r = subprocess.run(["git", *args], cwd=REPO, capture_output=True, text=True, timeout=60)
    except (OSError, subprocess.SubprocessError):
        return None
    return r.stdout if r.returncode == 0 else None


def git_info(inputs: list[str]) -> dict[str, Any]:
    """The commit, the branch, whether the tree is dirty and which frozen inputs differ from the commit."""
    commit = (git("rev-parse", "HEAD") or "").strip() or None
    if commit is None:
        return {"commit": None, "note": "not a git checkout (a downloaded copy): only the file hashes identify it"}
    branch = (git("rev-parse", "--abbrev-ref", "HEAD") or "").strip()
    status = git("status", "--porcelain") or ""
    dirty = []
    for line in status.splitlines():
        path = line[3:].strip().strip('"')
        if " -> " in path:
            path = path.split(" -> ", 1)[1]
        dirty.append(path)
    hits = sorted(p for p in inputs if any(p == d or (d.endswith("/") and p.startswith(d)) for d in dirty))
    return {"commit": commit, "branch": branch, "dirty": bool(dirty), "dirty_paths": len(dirty),
            "dirty_inputs": hits}
