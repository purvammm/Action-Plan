"""Freeze the release: write release/manifest.json with everything the suites will run against.

    uv run python -m capstone_release.freeze                    # solution/ (PKG=starter for yours)
    uv run python -m capstone_release.freeze --check            # compare the inputs with the manifest; exit 3 if changed
    uv run python -m capstone_release.freeze --show             # describe the manifest that is there
    uv run python -m capstone_release.freeze --policy lab13     # lab 13's default policy even when lab 12b's exists

The manifest records the git commit and whether the tree is dirty (and which frozen inputs differ from the commit),
the id, version and SHA-256 of every prompt, the routing policy and why it was chosen, the model keys with their
Ollama digests (installed now, and as recorded with the fixtures), the price table's date, the exchange rate, and the
SHA-256 of every fixture, lock file, configuration file, data file and code file the suites use. Its digest stamps
every report. `release` refuses to run when any input differs from the manifest, and the checklist refuses reports
made against another manifest.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
import time
from pathlib import Path
from typing import Any

from . import inputs as I
from .paths import Capstone, capstone, rel

EXIT_CHANGED = 3


def digest_of(m: dict[str, Any]) -> str:
    core = {"groups": {g: v["sha256"] for g, v in m["groups"].items()},
            "policy": [m["routing_policy"]["path"], m["routing_policy"]["sha256"]],
            "prices": m["prices"]["checked"],
            "models": [[r["key"], r["tag"], r["recorded_digests"]] for r in m["models"]["models"]],
            "settings": m["settings"], "with_java": m["with_java"]}
    return hashlib.sha256(json.dumps(core, sort_keys=True).encode()).hexdigest()


def build(cap: Capstone, policy_mode: str = "auto", with_java: bool = False) -> dict[str, Any]:
    settings = cap.settings()
    inv = I.inventory(cap, with_java)
    policy = I.routing_policy(policy_mode)
    all_inputs = [p for files in inv.values() for p in files]
    m: dict[str, Any] = {
        "release": {"name": settings["release"]["name"], "version": settings["release"]["version"],
                    "capstone": rel(cap.root)},
        "frozen_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "frozen_at_epoch": round(time.time(), 3),
        "policy_mode": policy_mode, "with_java": with_java,
        "git": I.git_info(all_inputs),
        "routing_policy": policy,
        "prompts": I.prompts(inv),
        "models": I.models(settings, inv, policy),
        "prices": I.price_table(),
        "settings": {"soak": settings.get("soak", {}), "fx": settings.get("fx", {}),
                     "models": settings.get("models", {})},
        "groups": {g: {"files": len(files), "sha256": I.tree_digest(files)} for g, files in inv.items()},
        "inputs": inv,
    }
    m["digest"] = digest_of(m)
    return m


def load(cap: Capstone) -> dict[str, Any]:
    if not cap.manifest.exists():
        raise SystemExit(f"{rel(cap.manifest)} is missing: freeze first (make freeze, or "
                         "uv run python -m capstone_release.freeze)")
    return json.loads(cap.manifest.read_text(encoding="utf-8"))


def changes(m: dict[str, Any], cap: Capstone) -> list[str]:
    """What differs between the frozen inputs and the files now: an empty list means unchanged."""
    out: list[str] = []
    inv = I.inventory(cap, m.get("with_java", False))
    for g in sorted(set(inv) | set(m["inputs"])):
        old, new = m["inputs"].get(g, {}), inv.get(g, {})
        for p in sorted(set(old) | set(new)):
            if p not in new:
                out.append(f"{g}: {p} was removed")
            elif p not in old:
                out.append(f"{g}: {p} was added")
            elif old[p] != new[p]:
                out.append(f"{g}: {p} changed (sha256 {old[p][:12]} -> {new[p][:12]})")
    try:
        pol = I.routing_policy(m.get("policy_mode", "auto"))
    except SystemExit as e:
        out.append(f"routing policy: {e}")
    else:
        if (pol["path"], pol["sha256"]) != (m["routing_policy"]["path"], m["routing_policy"]["sha256"]):
            out.append(f"routing policy: frozen {m['routing_policy']['path']} ({m['routing_policy']['sha256'][:12]}), "
                       f"now {pol['path']} ({pol['sha256'][:12]}): {pol['why']}")
    tags = I.ollama_tags()
    if tags is not None:
        for r in m["models"]["models"]:
            now = tags.get(r["tag"])
            if r["installed_digest"] and now and now != r["installed_digest"]:
                out.append(f"model {r['key']} ({r['tag']}): Ollama now serves {now[:12]}, frozen with "
                           f"{r['installed_digest'][:12]}")
    return out


def inputs_count(m: dict[str, Any]) -> int:
    return sum(len(v) for v in m["inputs"].values())


def describe(m: dict[str, Any], cap: Capstone) -> list[str]:
    g, pol, pr = m["git"], m["routing_policy"], m["prices"]
    lines = [f"Freeze: {m['release']['name']} {m['release']['version']} ({cap.name}), {m['frozen_at']}"]
    if g.get("commit"):
        dirty = (f"tree dirty ({g['dirty_paths']} paths); frozen inputs that differ from the commit: "
                 f"{len(g['dirty_inputs'])}" + (f" ({', '.join(g['dirty_inputs'][:3])}"
                                                f"{', ...' if len(g['dirty_inputs']) > 3 else ''})"
                                                if g["dirty_inputs"] else "")) if g["dirty"] else "tree clean"
        lines.append(f"git: commit {g['commit'][:12]} on {g['branch']}; {dirty}")
    else:
        lines.append(f"git: {g['note']}")
    lines.append(f"routing policy: {pol['source']}, {pol['path']} (version {pol['version']}, {pol['policy']}, "
                 f"{pol['classifier']} classifier, sha256 {pol['sha256'][:12]}): {pol['why']}")
    if not pol["replayable"]:
        lines.append(f"  warning: {pol['replay_note']}")
    ids = [p["id"] for p in m["prompts"]]
    lines.append(f"prompts: {len(ids)} files with their SHA-256 ({', '.join(ids[:4])}, ...)")
    for r in m["models"]["models"]:
        rec = ", ".join(d[:12] for d in r["recorded_digests"]) or "none"
        inst = r["installed_digest"][:12] if r["installed_digest"] else "-"
        lines.append(f"model {r['key']} = {r['tag']}: installed {inst}, recorded {rec} ({r['state']})")
    lines.append(f"price table: {pr['path']}, checked {pr['checked']} ({pr['rows']} rows)")
    fx = m["settings"].get("fx") or {}
    if fx:
        lines.append(f"exchange rate: {fx.get('usd_inr')} rupees per US dollar ({fx.get('source')})")
    counts = ", ".join(f"{k} {v['files']}" for k, v in m["groups"].items())
    lines.append(f"inputs: {inputs_count(m)} files ({counts}); manifest digest {m['digest'][:12]}")
    return lines


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--pkg", default=None, help="solution (default), starter, or the path of a capstone folder")
    ap.add_argument("--policy", default="auto", choices=("auto", "lab12b", "lab13"),
                    help="auto: lab 12b's router-policy.yaml when it exists, else lab 13's default")
    ap.add_argument("--with-java", action="store_true", help="also freeze lab 14's lock and code (for --with-java)")
    ap.add_argument("--check", action="store_true", help="compare the current inputs with the manifest")
    ap.add_argument("--show", action="store_true", help="describe the manifest that is there, without freezing")
    a = ap.parse_args(argv)
    cap = capstone(a.pkg)
    if a.show:
        print("\n".join(describe(load(cap), cap)))
        return 0
    if a.check:
        m = load(cap)
        diff = changes(m, cap)
        if diff:
            print(f"inputs changed since the freeze of {m['frozen_at']} (manifest {m['digest'][:12]}):")
            print("\n".join(f"  {d}" for d in diff[:20]) + (f"\n  ... and {len(diff) - 20} more" if len(diff) > 20 else ""))
            return EXIT_CHANGED
        print(f"inputs: {inputs_count(m)} of {inputs_count(m)} unchanged since the freeze of {m['frozen_at']} "
              f"(manifest {m['digest'][:12]})")
        return 0
    m = build(cap, a.policy, a.with_java)
    cap.release.mkdir(parents=True, exist_ok=True)
    cap.manifest.write_text(json.dumps(m, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print("\n".join(describe(m, cap)))
    print(f"wrote {rel(cap.manifest)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
