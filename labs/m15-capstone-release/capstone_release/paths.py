"""Where everything is: this lab, the labs the release runs, and the capstone folder being released.

The capstone folder is the repository you would publish: `solution/` is the reference release, `starter/` is yours,
and verify.sh works on a copy under out/ so that it never touches either. Inside it:

    release.toml          what the release is (name, version, model keys, soak settings, the exchange rate)
    README.template.md    your words, with {{ fields }} that `make readme` fills from the reports
    README.md             generated: never edit it by hand
    docs/                 architecture.svg, decisions/, RUNBOOK.md, DEMO.md
    demo.sh               runs DEMO.md's commands in the terminal, for the screen recording
    self-check.toml       what a person confirms (the demo video's link, the real cloud's teardown)
    release/manifest.json the freeze
    release/reports/      one report per suite (.json, .md, .log), stamped with the manifest's digest
    release/work/         the suites' raw outputs (not committed)
"""
from __future__ import annotations

import os
import tomllib
from dataclasses import dataclass
from pathlib import Path

LAB = Path(__file__).resolve().parents[1]            # labs/m15-capstone-release
LABS = LAB.parent                                    # labs/
REPO = LABS.parent                                   # the course repository (git commands run here)
VENVS = Path(os.environ.get("RELEASE_VENVS") or LAB / ".venvs")   # one locked environment per lab, kept here

DATA = LABS / "data" / "pravah"
SHARED = LABS / "shared" / "pravah_api"
M02 = LABS / "m02-llmkit"
M05 = LABS / "m05-pravah-mitra-v0"
M06 = LABS / "m06-pravah-mitra-v1"
M07 = LABS / "m07-booking-agent"
M08 = LABS / "m08-mcp-server"
M09 = LABS / "m09-langgraph-agent"
M10 = LABS / "m10-eval-gate"
M11 = LABS / "m11-break-and-defend"
CKPT = LABS / "m12-checkpoint"
M12A = LABS / "m12-small-model"
M12B = LABS / "m12-serve-route"
M13 = LABS / "m13-ship-it"
M14 = LABS / "m14-java-service-desk"

PRICES = M02 / "prices.json"                          # lab 2's dated price table, made from the course matrix
M13_POLICY = M13 / "router-policy.yaml"               # lab 13's default routing policy
M12B_POLICY = M12B / "routing" / "router-policy.yaml"  # lab 12b's chosen policy, in lab 13's schema
SHIMS = LAB / "capstone_release" / "shims"


def rel(path: Path) -> str:
    """A path as the manifest and the reports write it: relative to the repository, with forward slashes."""
    p = Path(path).resolve()
    try:
        return p.relative_to(REPO).as_posix()
    except ValueError:
        return p.as_posix()


def m12b_present() -> bool:
    """Lab 12b counts as present when it can run: its project, lock file and report module exist."""
    return all((M12B / f).exists() for f in ("pyproject.toml", "uv.lock", "solution/pravah_serve/report.py"))


@dataclass(frozen=True)
class Capstone:
    root: Path

    @property
    def name(self) -> str:
        try:
            return self.root.relative_to(LAB).as_posix() + "/"
        except ValueError:
            return str(self.root) + "/"

    @property
    def settings_file(self) -> Path:
        return self.root / "release.toml"

    @property
    def release(self) -> Path:
        return self.root / "release"

    @property
    def manifest(self) -> Path:
        return self.release / "manifest.json"

    @property
    def reports(self) -> Path:
        return self.release / "reports"

    @property
    def work(self) -> Path:
        return self.release / "work"

    @property
    def self_check(self) -> Path:
        return self.root / "self-check.toml"

    def settings(self) -> dict:
        if not self.settings_file.exists():
            raise SystemExit(f"{self.settings_file} is missing: every capstone folder has a release.toml")
        return tomllib.loads(self.settings_file.read_text(encoding="utf-8"))


def capstone(pkg: str | None = None) -> Capstone:
    """solution (the default), starter, or a path to a copy of either."""
    pkg = pkg or os.environ.get("PKG") or "solution"
    p = Path(pkg).expanduser()
    root = p if (p.is_absolute() or len(p.parts) > 1) else LAB / pkg
    if not root.is_dir():
        raise SystemExit(f"{root} is not a folder: use solution, starter or the path of a capstone folder")
    return Capstone(root.resolve())
