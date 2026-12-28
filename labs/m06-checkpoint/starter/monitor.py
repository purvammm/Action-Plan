"""Task 6: the stale-source monitor and the canaries. Neither may need a label: the monitor reads which documents were
superseded from the published documents' front matter (the harness passes you that set), never from the index, and
the canaries are the questions you will run against the live index on a schedule.
"""
from __future__ import annotations

# The twelve trap questions (trap-questions.json), as ids such as "RQ-009".
CANARIES: list[str] = []


def stale_sources(retrieved: dict[str, list[str]], superseded: set[str]) -> dict[str, list[str]]:
    """{run: the retrieved chunk ids that belong to a superseded document} for every run that retrieved one.
    `retrieved` maps a run to its top-k chunk ids (`doc_id#...`); `superseded` holds doc_ids."""
    raise NotImplementedError("Task 6: stale_sources() in monitor.py")


def stale_source_rate(retrieved: dict[str, list[str]], superseded: set[str]) -> float:
    """The share of runs that retrieved at least one chunk of a superseded document (0.0 for no runs)."""
    raise NotImplementedError("Task 6: stale_source_rate() in monitor.py")
