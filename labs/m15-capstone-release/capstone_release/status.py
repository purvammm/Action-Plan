"""One line per suite: what the release's reports say, and whether they belong to the current freeze.

    uv run python -m capstone_release.status                # solution/ (PKG=starter for yours)
"""
from __future__ import annotations

import argparse
import sys

from . import fields as F, freeze
from .paths import capstone


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--pkg", default=None)
    a = ap.parse_args(argv)
    cap = capstone(a.pkg)
    m = freeze.load(cap)
    reps, ignored = F.reports(cap, m)
    print(f"{m['release']['name']} {m['release']['version']}: manifest {m['digest'][:12]}, frozen {m['frozen_at']}, "
          f"routing policy {m['routing_policy']['version']} ({m['routing_policy']['source']})")
    for name in F.SUITE_NAMES:
        if name in reps:
            r = reps[name]
            print(f"  {name:<9}{r['status'].upper():<12}{r['summary']}")
            for b in r.get("bars", []):
                if b["met"] is False:
                    print(f"  {'':<21}{'not met' if not b['decides'] else 'FAILED'}: {b['name']}: {b['measured']} "
                          f"(bar {b['bar']})")
        elif name in ignored:
            print(f"  {name:<9}{'STALE':<12}{ignored[name]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
