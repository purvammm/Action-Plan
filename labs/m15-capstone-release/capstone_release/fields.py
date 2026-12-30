"""The numbers a README may quote: every field comes from a report or the manifest, never from a hand-typed value.

    uv run python -m capstone_release.fields                # every field and its value, for writing the template
    uv run python -m capstone_release.fields --pkg starter

A field is `suite.name` (for example `soak.p95`, `security.attacks`, `gate.kappa`) or `release.name`. In
README.template.md write `{{ soak.p95 }}`; `make readme` fills it. Only reports made against the current manifest
count: a report from an earlier freeze is ignored, so its numbers cannot slip into a new release's README.
"""
from __future__ import annotations

import argparse
import json
import sys
from typing import Any

from . import freeze
from .paths import Capstone, capstone

SUITE_NAMES = ("gate", "security", "cost", "service", "deploy", "routing", "soak", "java")


def reports(cap: Capstone, m: dict[str, Any]) -> tuple[dict[str, dict], dict[str, str]]:
    """({suite: report} made against this manifest, {suite: why another report was ignored})."""
    good, ignored = {}, {}
    for name in SUITE_NAMES:
        p = cap.reports / f"{name}.json"
        if not p.exists():
            continue
        r = json.loads(p.read_text(encoding="utf-8"))
        if r.get("manifest_digest") != m["digest"]:
            ignored[name] = f"made against manifest {str(r.get('manifest_digest'))[:12]}, not {m['digest'][:12]}"
        elif r.get("finished_epoch", 0) < m.get("frozen_at_epoch", 0):
            ignored[name] = "older than the manifest"
        else:
            good[name] = r
    return good, ignored


def unmet(reps: dict[str, dict]) -> list[str]:
    """Every bar a report measured and did not meet, and every suite that did not run, as Markdown bullets."""
    out = []
    for name in SUITE_NAMES:
        r = reps.get(name)
        if r is None:
            continue
        if r["status"] in ("not present", "error"):
            out.append(f"- **{r['title']} ({r['lab']})**: {r['summary']}.")
            continue
        for b in r.get("bars", []):
            if b["met"] is False:
                out.append(f"- **{b['name'][0].upper() + b['name'][1:]}**: {b['measured']}, against a bar of "
                           f"{b['bar']} ([{name} report](release/reports/{name}.md)).")
    return out


def collect(cap: Capstone) -> tuple[dict[str, str], dict[str, Any]]:
    m = freeze.load(cap)
    reps, ignored = reports(cap, m)
    f: dict[str, str] = {}
    for name, r in reps.items():
        for k, v in (r.get("fields") or {}).items():
            f[f"{name}.{k}"] = str(v)
        f[f"{name}.status"] = r["status"].upper()
        f[f"{name}.summary"] = r["summary"]
    soak = reps.get("soak")
    mem = ((soak or {}).get("details") or {}).get("memory") or {}
    if soak is not None:                             # the memory curve's steady part, from lab 13's own analysis
        f["soak.memory_steady"] = (
            f"{mem['steady_start_rss_mb']} to {mem['steady_end_rss_mb']} MB between minutes "
            f"{mem['steady_from_s'] / 60:.0f} and {mem['steady_to_s'] / 60:.0f}, about "
            f"{mem['steady_slope_mb_per_10min']:.0f} MB per 10 minutes" if "steady_slope_mb_per_10min" in mem
            else "no steady state: the run was too short")
    g, pol = m["git"], m["routing_policy"]
    f["release.name"] = m["release"]["name"]
    f["release.version"] = m["release"]["version"]
    f["release.digest"] = m["digest"][:12]
    f["release.frozen_at"] = m["frozen_at"]
    f["release.frozen_date"] = m["frozen_at"][:10]
    f["release.commit"] = (g.get("commit") or "none")[:12]
    f["release.branch"] = g.get("branch") or "none"
    f["release.tree"] = ("not a git checkout" if not g.get("commit") else
                         "clean" if not g.get("dirty") else
                         f"dirty: {g['dirty_paths']} paths, {len(g['dirty_inputs'])} frozen inputs differ from the commit")
    f["release.inputs"] = str(freeze.inputs_count(m))
    f["release.prompts"] = str(len(m["prompts"]))
    f["release.policy"] = pol["version"]
    f["release.policy_source"] = pol["source"]
    f["release.policy_path"] = pol["path"]
    f["release.policy_why"] = pol["why"]
    f["release.policy_kind"] = f"{pol['policy']} with the {pol['classifier']} classifier"
    f["release.prices_checked"] = str(m["prices"]["checked"])
    fx = m["settings"].get("fx") or {}
    f["release.usd_inr"] = str(fx.get("usd_inr", ""))
    f["release.fx_source"] = f"{fx.get('source', '')}, checked {fx.get('checked', '')}"
    f["release.models"] = "; ".join(
        f"{r['key']} = {r['tag']} (digest {(r['installed_digest'] or (r['recorded_digests'] or ['?'])[0])[:12]})"
        for r in m["models"]["models"])
    f["release.unmet"] = "\n".join(unmet(reps)) or "- Every measured bar was met."
    f["release.suites"] = ", ".join(f"{n} {r['status']}" for n, r in reps.items())
    return f, {"manifest": m, "reports": reps, "ignored": ignored}


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--pkg", default=None)
    a = ap.parse_args(argv)
    cap = capstone(a.pkg)
    f, info = collect(cap)
    for k in sorted(f):
        v = f[k]
        print(f"{k:<34} {v if chr(10) not in v else v.splitlines()[0] + ' ... (' + str(len(v.splitlines())) + ' lines)'}")
    for name, why in info["ignored"].items():
        print(f"ignored release/reports/{name}.json: {why}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
