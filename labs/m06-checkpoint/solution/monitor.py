"""The stale-source monitor and the canaries (reference). Neither needs a label: the monitor reads which documents
were superseded from the published documents' front matter, never from the index, and the canaries are the twelve
trap questions, run on a schedule (hourly in production) against the live index.
"""
from __future__ import annotations

# The twelve trap questions: six price-table rows deep in the 58-row table, six superseded-warranty traps.
CANARIES = ["RQ-009", "RQ-010", "RQ-011", "RQ-012", "RQ-013", "RQ-014",
            "RQ-015", "RQ-016", "RQ-017", "RQ-018", "RQ-019", "RQ-020"]


def stale_sources(retrieved: dict[str, list[str]], superseded: set[str]) -> dict[str, list[str]]:
    """{run: the retrieved chunk ids that belong to a superseded document} for every run that retrieved one.
    `retrieved` maps a run to its top-k chunk ids (`doc_id#...`); `superseded` holds doc_ids."""
    out = {}
    for run, ids in retrieved.items():
        bad = [c for c in ids if c.split("#", 1)[0] in superseded]
        if bad:
            out[run] = bad
    return out


def stale_source_rate(retrieved: dict[str, list[str]], superseded: set[str]) -> float:
    """The share of runs that retrieved at least one chunk of a superseded document (0.0 for no runs)."""
    return len(stale_sources(retrieved, superseded)) / len(retrieved) if retrieved else 0.0
