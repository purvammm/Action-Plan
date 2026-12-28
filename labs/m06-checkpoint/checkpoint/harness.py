"""Build an index from an ingestion module and measure it with lab 6's shipped retrieval (v1: hybrid 0.8, condensed
follow-ups, Hindi and Hinglish translated for BM25), lab 5's grounded answers and lab 6's judge v2.

Every number comes with its N. Retrieval runs live for all 80 labelled questions (81 runs: RQ-036 is asked by an
adviser and by a customer). Answers and verdicts are needed only for the twelve trap questions, and they replay from
recordings: this checkpoint's fixtures for the planted index, then lab 6's and lab 5's for an index whose requests
are byte for byte the ones those labs recorded (the reference fix rebuilds lab 5's chunks exactly). A request that
no recording matches needs --live (the local model through Ollama) and is reported, never guessed.
"""
from __future__ import annotations

import collections
import datetime as dt
import importlib.util
import json
import re
import time
from pathlib import Path

import numpy as np

from . import env
from mitra_v1 import config as C, measure, pipeline, report as R6, stats  # noqa: E402
from mitra_v1 import evaluate as EV  # noqa: E402
from mitra_v1.recording import Store, live_client, route_for  # noqa: E402
from mitra import corpus, store  # noqa: E402
from mitra import answer as A  # noqa: E402
from mitra import evaluate as E5  # noqa: E402

HEADER = "| Code | Item | Swift (₹) | Swift Pro (₹) | Fitting labour (₹) | Notes |"
PRICE_ROW = re.compile(r"^\| [A-Z]{3}-\d{2} \|", re.M)
SLICES = ["price-table", "superseded-trap", "cross-lingual", "follow-up", "exact-code", "multi-hop", "unanswerable"]


# ----------------------------------------------------------------------------------------------- loading

def load_ingest(pkg: str):
    """The ingestion module: checkpoint.planted (the weekend job, frozen) or <pkg>/ingest.py (starter or solution)."""
    if pkg == "planted":
        from . import planted
        return planted
    path = env.LAB / pkg / "ingest.py"
    if not path.exists():
        raise SystemExit(f"{path.relative_to(env.LAB)} is missing")
    spec = importlib.util.spec_from_file_location(f"ingest_{pkg}", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def load_module(pkg: str, name: str):
    path = env.LAB / pkg / f"{name}.py"
    if not path.exists():
        return None
    spec = importlib.util.spec_from_file_location(f"{name}_{pkg}", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def traps() -> dict:
    return json.loads(env.TRAPS.read_text(encoding="utf-8"))


def trap_ids() -> dict[str, str]:
    t = traps()
    return {**{x["id"]: "price-table" for x in t["price-table"]}, **{x["id"]: "superseded-trap"
                                                                     for x in t["superseded-trap"]}}


def registry() -> dict[str, str]:
    """{superseded doc_id: its successor}, from the published documents in labs/data/pravah/docs read both ways
    (a document's own `superseded_by` and a newer document's `supersedes`). The stale-source monitor reads this,
    never the index, so a broken index cannot hide its own staleness."""
    docs = corpus.load_documents()
    out = {d.doc_id: d.superseded_by for d in docs if d.superseded_by}
    out.update({d.supersedes: d.doc_id for d in docs if d.supersedes})
    return out


class ChainStore:
    """Recordings from several files, searched in order; a recording counts only for a byte-identical request.
    New recordings go to the first file. Answers are always made from the chunks retrieved now (no replay with
    recorded chunks), so a different index can never borrow another index's answer."""

    def __init__(self, paths: list[Path], write: Path | None):
        self.stores = [Store(p) for p in paths]
        self.out = Store(write) if write else None
        self.reused: set[str] = set()

    def get(self, key: str, sha: str) -> dict | None:
        found = None
        for s in ([self.out] if self.out else []) + self.stores:
            rec = s.data.get(key)
            if rec is not None and rec["request_sha"] == sha:
                return rec
            found = found or rec
        return found

    def first_chunks(self, key: str) -> None:
        return None

    def append(self, rec: dict) -> None:
        if self.out is None:
            raise RuntimeError("no file to record into")
        self.out.append(rec)


# ----------------------------------------------------------------------------------------------- build

def build(pkg: str) -> dict:
    """Load, validate and chunk with the ingestion module. A validation error stops the build (nothing published)."""
    ingest = load_ingest(pkg)
    docs = ingest.load_documents()
    info = {"package": pkg, "chunker": getattr(ingest, "CHUNKER", "?"),
            "sources": [str(Path(p).resolve().relative_to(env.LAB.parent)) for p in getattr(ingest, "SOURCES", [])],
            "documents": len(docs)}
    try:
        ingest.validate(docs)
    except ValueError as e:
        info["refused"] = str(e)
        return {"info": info, "chunks": None}
    chunks = ingest.build_chunks(docs)
    info["chunks"] = len(chunks)
    return {"info": info, "chunks": chunks, "chunker": info["chunker"]}


# ----------------------------------------------------------------------------------------------- measure

def measure_index(built: dict, label: str, mode: str = "replay", reembed: bool = False, answers: bool = True,
                  deadline: float | None = None) -> dict:
    """Retrieval for every run, then answers and verdicts for the twelve trap runs. mode: replay | live | record."""
    chunks = built["chunks"]
    todo = E5.Todo()
    store.CHUNKER = built["chunker"]                          # what store.setup() writes into every row
    w = pipeline.build(todo, [C.V1_SETTINGS], reembed=reembed, chunks=chunks,
                       vector_fixtures=[env.FIXTURES / "embeddings.npz"], vector_cache=env.CACHE / "embeddings.npz",
                       rewrites=C.FIXTURES / "rewrites.jsonl")
    if mode == "record":
        record_embeddings(w.info["keys"][:len(chunks)], w.info)
    runs = E5.make_runs(w.questions)
    results, _ = EV.retrieve_all(w, runs, [C.V1_SETTINGS], None, todo)
    v1 = EV.as_runs(runs, results[C.V1_SETTINGS.name], w.by_id)
    out = {"index": label, "build": built["info"], "date": C.TODAY, "k": C.K, "retrieval": C.V1_SETTINGS.name,
           "embeddings": {k: v for k, v in w.info.items() if k != "keys"}, "index_info": w.index}

    # validity as stored: what the date filter sees for each warranty document
    rows = w.conn.execute(f"SELECT doc_id, version, valid_from, valid_to, count(*) FROM {C.TABLE} "
                          "WHERE doc_id LIKE 'warranty%' GROUP BY 1, 2, 3, 4 ORDER BY 1").fetchall()
    today = dt.date.fromisoformat(C.TODAY)
    out["validity"] = [{"doc_id": r[0], "version": r[1], "valid_from": str(r[2]),
                        "valid_to": None if r[3] is None else str(r[3]), "chunks": r[4],
                        "current": r[2] <= today and (r[3] is None or r[3] > today)} for r in rows]

    # retrieval: recall@5, MRR and nDCG at the section level, per run and per slice
    per = {}
    for r in v1:
        if r.expected == "answered":
            per[EV.key_of(r)] = measure.score(r.q, [w.by_id[i].section for i in
                                                    results[C.V1_SETTINGS.name][EV.key_of(r)].ids])
    out["per_run"] = per
    out["slices"] = slice_table(v1, per)

    # the stale-source monitor (labels not needed): a run is stale when a top-5 chunk comes from a superseded doc
    superseded = registry()
    stale = {EV.key_of(r): [c.id for c in r.hits if c.doc_id in superseded] for r in v1}
    stale = {k: v for k, v in stale.items() if v}
    tid = trap_ids()
    out["stale"] = {"superseded": sorted(superseded), "runs": stale, "n": len(v1), "rate": len(stale) / len(v1),
                    "trap_n": sum(r.id in tid for r in v1),
                    "trap_rate": sum(k.split("|")[0] in tid for k in stale) / max(1, sum(r.id in tid for r in v1))}

    # the price table: does every piece carry its header, and does each price question get its row with the header?
    pieces = [c for c in chunks if PRICE_ROW.search(c.text)]
    out["price_pieces"] = [{"id": c.id, "rows": len(PRICE_ROW.findall(c.text)), "header": HEADER in c.text}
                           for c in pieces]
    items = {x["id"]: x["item"] for x in traps()["price-table"]}
    rowcheck = {}
    for r in v1:
        if r.id in items:
            with_row = [c.id for c in r.hits if f"| {items[r.id]} |" in c.text]
            rowcheck[r.id] = {"item": items[r.id], "row_in": with_row,
                              "with_header": [c for c in with_row if HEADER in w.by_id[c].text]}
    out["price_rows"] = rowcheck

    # the twelve trap runs: retrieved ids, answers, verdicts
    trap_runs = [r for r in v1 if r.id in tid]
    if answers:
        out["traps"] = answer_and_judge(w, trap_runs, mode, deadline)
        out["trap_summary"] = trap_summary(out["traps"])
    out["retrieved"] = {EV.key_of(r): [c.id for c in r.hits] for r in v1}
    out["todo"] = dict(todo.items)
    return out


def record_embeddings(keys: list[str], info: dict) -> int:
    """Maintainers: write the chunk vectors that lab 5's fixture does not hold to fixtures/embeddings.npz."""
    import platform
    import time
    from mitra import embed as E
    lab5 = E.load(C.V0_FIXTURES / "embeddings.npz")
    have = {**E.load(env.CACHE / "embeddings.npz"), **E.load(env.FIXTURES / "embeddings.npz")}
    wanted = {k: have[k] for k in dict.fromkeys(keys) if k not in lab5}
    E.save(env.FIXTURES / "embeddings.npz", wanted)
    emb = E.Embedder()
    label = {"what": "Unit vectors for the planted index's fixed-size windows (the reference fix reuses lab 5's), "
                     "keyed by mitra.embed.key()", "backend": "ollama", "model": emb.model, "digest": info["digest"],
             "ollama": info["server"], "dimensions": emb.dims, "document_prompt": emb.doc_prompt, "truncate": False,
             "vectors": len(wanted), "recorded": time.strftime("%Y-%m-%d"),
             "machine": f"{E5.cpu_name()}, {platform.system()}",
             "stored_as": "float16; mitra.embed casts to float32 and re-normalises"}
    (env.FIXTURES / "embeddings.json").write_text(json.dumps(label, indent=2) + "\n", encoding="utf-8")
    return len(wanted)


def slice_table(runs, per) -> dict:
    groups: dict[str, list[str]] = collections.defaultdict(list)
    for r in runs:
        k = EV.key_of(r)
        if k not in per:
            continue
        groups["all"].append(k)
        groups[f"type {r.q['type']}"].append(k)
        groups[f"language {r.q['language']}"].append(k)
        for s in SLICES:
            if s in r.q["slices"]:
                groups[f"slice {s}"].append(k)
    return {g: {"n": len(ks), **{f: measure.mean([per[k] for k in ks], f) for f in measure.FIELDS}, "runs": ks}
            for g, ks in sorted(groups.items(), key=lambda kv: (kv[0] != "all", kv[0]))}


def answer_and_judge(w, trap_runs, mode: str, deadline: float | None = None) -> dict:
    live = live_client(C.LIVE_MODEL if mode == "live" else C.CHAT_MODEL) if mode in ("live", "record") else None
    judge_live = live_client(C.JUDGE_MODEL) if mode in ("live", "record") else None
    write = {"record": env.FIXTURES, "live": env.OUT}.get(mode)
    answers = ChainStore([env.FIXTURES / "answers.jsonl", C.FIXTURES / "answers.jsonl", C.V0_FIXTURES / "answers.jsonl"],
                         write / "answers.jsonl" if write else None)
    verdicts = ChainStore([env.FIXTURES / "judge.jsonl", C.FIXTURES / "judge.jsonl"],
                          write / "judge.jsonl" if write else None)
    model = C.LIVE_MODEL.removeprefix("ollama:") if mode == "live" else C.CHAT_MODEL
    ans = EV.Answerer(answers, live, model, A.SYSTEM.id, w.by_id, "trap")
    jud = EV.Judge(verdicts, judge_live, "trap", "v2")
    stopped = 0
    for i, r in enumerate(trap_runs, 1):
        if deadline and time.time() > deadline:
            stopped += 1
            continue
        ans(i, len(trap_runs), r)
        jud.faith(r)
        jud.correct(r)
    out = {}
    for r in trap_runs:
        k = EV.key_of(r)
        o, v = r.outcome, jud.out.get(k)
        cited = sorted({c["chunk_id"] for c in o.citations}) if o else []
        out[r.id] = {"run": k, "slice": trap_ids()[r.id], "retrieved": [c.id for c in r.hits],
                     "status": o.status if o else None, "answer": o.answer if o else None, "cited": cited,
                     "cites_superseded": [c for c in cited if c.split("#")[0] in registry()],
                     "faithfulness": v.faithfulness if v else None, "correctness": v.correctness if v else None,
                     "verdict": v.verdict if v else None, "reason": v.correct_reason if v else "",
                     "unsupported": [c["claim"] for c in (v.claims if v else []) if not c["supported"]]}
    citations = E5.audit_answers(w.conn, [r for r in trap_runs if r.outcome])
    out["_audit"] = {"shown": citations["shown"], "bad": citations["bad"],
                     "missing": ans.stats["missing"] + jud.info["missing"],
                     "stale": ans.stats["stale"] + jud.info["stale"], "failed": ans.stats["failed"],
                     "calls": ans.stats["calls"] + jud.info["calls"], "model": model, "route": route_for(model),
                     "stopped": stopped}
    return out


def trap_summary(t: dict) -> dict:
    out = {}
    for s in ("price-table", "superseded-trap", "both"):
        rows = [v for k, v in t.items() if not k.startswith("_") and (s == "both" or v["slice"] == s)]
        f = [v["faithfulness"] for v in rows if v["faithfulness"] is not None]
        c = [v["correctness"] for v in rows if v["correctness"] is not None]
        out[s] = {"n": len(rows), "faithfulness": float(np.mean(f)) if f else None, "faithfulness_n": len(f),
                  "correctness": float(np.mean(c)) if c else None, "correctness_n": len(c),
                  "shown": sum(v["status"] == "answered" for v in rows),
                  "cite_superseded": sum(bool(v["cites_superseded"]) for v in rows)}
    return out


# ----------------------------------------------------------------------------------------------- compare

def compare(before: dict, after: dict) -> dict:
    """Before against after on the same questions, k and models: recall@5 per slice with N, a paired bootstrap
    interval for the overall difference, the trap slices' answers, the stale-source rate and the price header."""
    keys = sorted(set(before["per_run"]) & set(after["per_run"]))
    b = stats.paired_bootstrap([before["per_run"][k]["recall"] for k in keys],
                               [after["per_run"][k]["recall"] for k in keys])
    rows = []
    for g in after["slices"]:
        ks = [k for k in after["slices"][g]["runs"] if k in before["per_run"]]
        if not ks:
            continue
        r0 = measure.mean([before["per_run"][k] for k in ks], "recall")
        r1 = measure.mean([after["per_run"][k] for k in ks], "recall")
        rows.append({"slice": g, "n": len(ks), "before": r0, "after": r1, "worse": r1 < r0 - 1e-9})
    return {"n": len(keys), "recall_overall": b, "slices": rows,
            "traps": {"before": before["trap_summary"], "after": after["trap_summary"]},
            "stale": {"before": before["stale"]["rate"], "after": after["stale"]["rate"],
                      "before_runs": len(before["stale"]["runs"]), "after_runs": len(after["stale"]["runs"]),
                      "n": after["stale"]["n"]}}


def fmt(x, nd=3) -> str:
    return R6.fmt(x, nd)
