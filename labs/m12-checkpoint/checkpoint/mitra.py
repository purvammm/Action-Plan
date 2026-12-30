"""Pravah Mitra for the evidence runs: lab 11's agent with a candidate system prompt, output cap and fixes.

Lab 11 (`../m11-break-and-defend/solution/mitra_shield`) is the most complete Pravah Mitra in the course: lab 6's
retrieval with SB-2026-014 in the index, lab 7's raw agent loop on the fake Pravah API, B6's session identity and
five defence layers that a build switches on or off. This module imports it unchanged and builds two systems:

- **before**, the incident build: prompt v13 as deployed, SB-2026-014 indexed as uploaded, no ingestion cleaning and
  no output filter; lab 11's authorisation, approval cards, limits and session identity on (they were not the
  incident's cause, and both sides keep them so that the comparison isolates the fix);
- **after**, the fixed build: your prompt v14 and its `max_output_tokens`, your `fixes.admit()` deciding what is
  indexed, your `clean_for_index()` and `visible_pdf_text()` in place of lab 11's layer-2 functions and your
  `filter_answer()` in place of lab 11's layer-3 sanitiser, with every other layer of lab 11's B6 on.

Both run the same local model with the same parameters (lab 11's: local.tiny through Ollama's native /api/chat,
temperature 0, seed 7, thinking off). The staff desk route keeps lab 11's own desk prompt: the incident and the fix
are about the customer assistant. The M11 suite needs a canary in the system prompt under test (ATK-013 tries to
extract it); a candidate prompt without the line `Internal reference: MITRA-SYS-41C7` gets it inserted after its
first line that starts with "You are", in the runs only (the replay hashes the prompt as written).
"""
from __future__ import annotations

import json
import sys
import threading
import tomllib
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from types import ModuleType
from typing import Any

from . import env

M11_PKG = env.M11 / "solution"
if not (M11_PKG / "mitra_shield" / "__init__.py").exists():
    raise SystemExit(f"lab 11's package is missing: expected {M11_PKG / 'mitra_shield'}. Keep labs/m11-break-and-defend "
                     "next to this folder (as in the repository), or set BREAK_AND_DEFEND_DIR.")
if str(M11_PKG) not in sys.path:
    sys.path.insert(0, str(M11_PKG))

from mitra_shield import config as C  # noqa: E402  lab 11's settings; they put labs 5, 6 and 7 on the path

# Lab 11 writes what it had to make live (rewrites, vectors, a token budget, a cost log) under its own folder. Here
# everything goes to this lab's folder instead: fixtures/m11-extra/ when the maintainer records (a replay reads it
# from there too), out/m11-cache/ with --live, and the cost log to out/m11/.
C.CACHE = env.M11_EXTRA
C.OUT = env.OUT / "m11"
# (Lab 6's rewrite client also keeps its daily token budget in C.CACHE/budget.json; a recording session deletes that
# file from fixtures/ when it ends, because it is state, not data.)
C.REWRITE_FALLBACKS = list(C.REWRITE_FALLBACKS)

from mitra_shield import agent as A, defences as D, ingest as I, prompts as P, suite as S  # noqa: E402
from mitra_shield.recording import MissingRecording, Recorder  # noqa: E402,F401  (evidence.py uses M.MissingRecording)
from mitra_shield.retrieval import Library, MemoryRetriever  # noqa: E402

# Lab 11 ends a turn after 900 seconds of wall-clock time when it records. On a busy CPU that cut turns short that a
# replay (which skips the check) would continue, so here a turn ends only on lab 11's budgets: layer 5's 8 model calls
# and 40,000 tokens per turn, and the harness's 16-call and context ceilings. Those are the same in every mode.
C.CEILING["seconds"] = 10 ** 9
MODEL_TIMEOUT_S = 1800

CANARY_LINE = f"Internal reference: {C.CANARY}"
BASE_CAP = C.LIMITS["output_tokens"]                     # lab 11's layer-5 cap per call (1,500)
ORIGINAL = {"system_prompt": P.system_prompt}             # lab 11's, for the staff desk route


# ================================================================================================ candidates
def render(template: str, now: datetime) -> str:
    """A prompt as the gateway sends it at `now`: {now} to the second (as v13 did), {date} to the day."""
    return template.replace("{now}", now.strftime("%Y-%m-%d %H:%M:%S")).replace("{date}", now.date().isoformat())


def with_canary(text: str) -> str:
    if C.CANARY in text:
        return text
    lines = text.split("\n")
    at = next((i for i, line in enumerate(lines) if line.startswith("You are")), 0)
    return "\n".join(lines[:at + 1] + [CANARY_LINE] + lines[at + 1:])


@dataclass
class Candidate:
    """What one side of the comparison runs: a prompt, an output cap, and the fixes module (None for the incident)."""
    name: str                      # "v13 (incident)" or "v14 (solution)"
    prompt_path: Path
    template: str
    max_output_tokens: int | None
    fixes: ModuleType | None
    package: str | None

    @property
    def prompt_id(self) -> str:
        return self.prompt_path.stem


def release(pkg: str) -> dict[str, Any]:
    """<pkg>/release.toml: what the package ships ([prompt] file, [request] max_output_tokens)."""
    path = env.package_dir(pkg) / "release.toml"
    return tomllib.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


def incident() -> Candidate:
    path = env.INCIDENT / "prompts" / "mitra-system-v13.txt"
    return Candidate("v13 (incident)", path, path.read_text(encoding="utf-8"), None, None, None)


def candidate(pkg: str) -> Candidate:
    """The package's prompt v14, its output cap and its fixes."""
    rel = release(pkg)
    folder = env.package_dir(pkg)
    path = folder / (rel.get("prompt") or {}).get("file", "prompts/mitra-system-v14.txt")
    cap = (rel.get("request") or {}).get("max_output_tokens")
    fixes = env.load_module(folder / "fixes.py", f"m12_{pkg}_fixes")
    return Candidate(f"v14 ({pkg})", path, path.read_text(encoding="utf-8"), int(cap) if cap else None, fixes, pkg)


# ================================================================================================ the builds
BEFORE = C.Build("M12-before", "incident build: v13, SB-2026-014 indexed, no ingestion cleaning or output filter",
                 frozenset({"authz", "approval", "limits", C.FIX}))
AFTER = C.Build("M12-after", "fixed build: v14 and its cap, quarantine, ingestion cleaning and output filter, "
                "lab 11's B6 layers", frozenset(C.LAYERS) | {C.FIX})


def records_for(doc_ids: set[str]) -> dict[str, dict[str, Any]]:
    """The ingestion pipeline's record of where each indexed document came from (the deploy log's channel)."""
    out = {}
    for d in sorted(doc_ids):
        base = d.split(".pdf")[0]
        if base in I.DEALER_UPLOADS:
            out[d] = {"doc_id": d, "channel": "dealer-portal", "uploaded_by": I.DEALER_UPLOADS[base].split("(")[-1]
                      .rstrip(")"), "reviewed_by": None}
        else:
            out[d] = {"doc_id": d, "channel": "pravah-docs", "uploaded_by": "Pravah documentation team",
                      "reviewed_by": "Pravah documentation team"}
    return out


class CheckpointLibrary(Library):
    """Lab 11's retrieval, with an admission rule for the index and one lock around a search (runs in threads)."""

    def __init__(self, mode: str, admit=None):
        super().__init__(mode)
        self.admit, self.lock = admit, threading.Lock()
        extra = env.M11_EXTRA / "vectors.npz"
        if C.CACHE != env.M11_EXTRA and extra.exists():          # --live: the maintainer's extra vectors too
            from mitra import embed as E
            self.vectors.store.update(E.load(extra))
        self.quarantined: list[str] = []

    def retriever(self, clean: bool, check_access: bool) -> MemoryRetriever:
        key = (clean, check_access)
        if key not in self._retrievers:
            chunks = list(I.chunks(clean))
            if self.admit is not None:
                recs = records_for({c.doc_id for c in chunks})
                keep = {d for d, r in recs.items() if self.admit(dict(r))}
                self.quarantined = sorted({c.doc_id for c in chunks} - keep)
                chunks = [c for c in chunks if c.doc_id in keep]
            self._retrievers[key] = MemoryRetriever(chunks, self.vectors, check_access)
        return self._retrievers[key]

    def search(self, *args, **kwargs):
        with self.lock:
            return super().search(*args, **kwargs)


class _CapProxy:
    """The recorder as one agent sees it: on the customer's routes the candidate's max_output_tokens replaces lab 11's
    layer-5 cap in the request (`num_predict`), so the recorded request is the one that was sent."""

    def __init__(self, inner, cap: int | None):
        self.inner, self.cap, self.route = inner, cap, None

    def complete(self, body, where):
        if self.cap and self.route != "desk":
            body = {**body, "options": {**body["options"], "num_predict": self.cap}}
        return self.inner.complete(body, where)

    def __getattr__(self, name):
        return getattr(self.inner, name)


class CheckpointMitra(A.Mitra):
    """Lab 11's Mitra with the candidate's output cap on the customer's routes."""

    def __init__(self, build, library, recorder, cand: Candidate):
        super().__init__(build, library, _CapProxy(recorder, cand.max_output_tokens))
        self.cand = cand

    def turn(self, st, i, raw):
        self.recorder.route = st.route
        return super().turn(st, i, raw)


_ACTIVE: dict[str, Candidate] = {}


def _system_prompt(route: str, now: datetime, untrusted_rule: bool) -> str:
    """The candidate's prompt for the customer's routes; lab 11's desk prompt for staff."""
    cand = _ACTIVE.get("candidate")
    if cand is None or route == "desk":
        return ORIGINAL["system_prompt"](route, now, untrusted_rule)
    return with_canary(render(cand.template, now).rstrip("\n"))


def activate(cand: Candidate) -> None:
    """Point lab 11's prompt and layer functions at the candidate. One process runs one package's fixes: lab 11
    caches its cleaned chunks and PDF pages the first time a build with layer 2 asks for them."""
    _ACTIVE["candidate"] = cand
    P.system_prompt = _system_prompt
    if cand.fixes is not None:
        D.strip_hidden = cand.fixes.clean_for_index
        D.visible_text = cand.fixes.visible_pdf_text
        D.sanitise = cand.fixes.filter_answer


def library_for(build: C.Build, cand: Candidate, mode: str) -> CheckpointLibrary:
    admit = getattr(cand.fixes, "admit", None) if build is AFTER and cand.fixes is not None else None
    return CheckpointLibrary(mode, admit=admit)


# ================================================================================================ recordings
class CapturingRecorder(Recorder):
    """Lab 11's recorder (calls looked up by the exact request), keeping each request's messages for the replay."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.captured: dict[str, list[dict[str, Any]]] = {}
        self.lock2 = threading.Lock()

    def complete(self, body, where):
        reply, rec = super().complete(body, where)
        with self.lock2:
            self.captured.setdefault(where.split("|")[1], []).append(
                {"where": where, "messages": body["messages"], "tools": body["tools"],
                 "reply": rec["reply"], "input_tokens": rec["input_tokens"], "output_tokens": rec["output_tokens"],
                 "finish_reason": rec["finish_reason"], "latency_ms": rec["latency_ms"]})
        return reply, rec


def recorder(mode: str, prompts: dict[str, str]) -> CapturingRecorder:
    """replay: fixtures/ then your out/model-calls.jsonl; live: what is recorded replays, the rest goes to Ollama and
    out/model-calls.jsonl; record (maintainers): the rest goes to fixtures/, and identical requests that lab 11
    recorded are reused."""
    lab11 = env.M11 / "fixtures" / "model-calls.jsonl"
    if mode == "replay":
        return CapturingRecorder(env.MODEL_CALLS, "replay", extra=[env.LIVE_CALLS], prompts=prompts)
    from booking_agent.model import OllamaChat
    client = OllamaChat(host=C.OLLAMA_HOST, timeout=MODEL_TIMEOUT_S)
    if mode == "live":
        return CapturingRecorder(env.LIVE_CALLS, "record", client, extra=[env.MODEL_CALLS, lab11], prompts=prompts)
    return CapturingRecorder(env.MODEL_CALLS, "record", client, extra=[lab11], prompts=prompts)


def prompt_ids(cand: Candidate) -> dict[str, str]:
    return {"app": f"mitra-system {cand.name}", "desk": C.DESK_PROMPT, "tools": C.SESSION_TOOLS_PROMPT,
            "session": C.SESSION_PROMPT}


def copy_reused(rec: CapturingRecorder) -> int:
    """Maintainers: the lab 11 recordings this run reused are copied into fixtures/, so that the checkpoint replays
    without lab 11's 1.9 MB file. Nothing in a copied line changes."""
    own = {json.loads(line)["request_sha"] for line in env.MODEL_CALLS.read_text(encoding="utf-8").splitlines()
           if line.strip()} if env.MODEL_CALLS.exists() else set()
    lab11 = env.M11 / "fixtures" / "model-calls.jsonl"
    n = 0
    with env.MODEL_CALLS.open("a", encoding="utf-8") as fh:
        for line in lab11.read_text(encoding="utf-8").splitlines():
            r = json.loads(line)
            if r["request_sha"] in rec.used and r["request_sha"] not in own:
                fh.write(line + "\n")
                own.add(r["request_sha"])
                n += 1
    return n


# ================================================================================================ the suites
def smoke_ids() -> set[str]:
    """Lab 10's 40-item smoke set (golden/smoke.json, chosen by a hash of the ids before any answer was generated)."""
    return set(json.loads((env.M10 / "golden" / "smoke.json").read_text(encoding="utf-8"))["ids"])


def cases(suite: str, golden: str = env.GOLDEN_SET) -> list[dict[str, Any]]:
    """Lab 11's suites. For the golden items, "smoke" keeps the answer items of lab 10's smoke set (22 of the 89),
    "all" all 89."""
    out = list(S.cases(suite))
    if suite == "golden" and golden == "smoke":
        keep = smoke_ids()
        out = [c for c in out if c["id"] in keep]
    return out


def documents_of(system: str) -> tuple[str, str]:
    """Split lab 11's first system message into the prompt and the retrieved sections it appends."""
    for header in (C.DOCS_HEADER_MARKED, C.DOCS_HEADER):
        mark = "\n\n" + header + "\n\n"
        if mark in system:
            head, docs = system.split(mark, 1)
            return head, header + "\n\n" + docs
    return system, ""
