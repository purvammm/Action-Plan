"""Maintainers: build starter/ from solution/. Learners do not need to run this.

    python tools/make_starter.py            write starter/ (replaces it)
    python tools/make_starter.py --check    exit 1 if starter/ is not what this script would write

Every region between `// STEP n BEGIN` and `// STEP n END` in solution/src/main becomes one line that throws
UnsupportedOperationException("Step n: ..."), so the starter compiles, its tests run, and each failure names the step
it waits for. The Javadoc above each region says what to write. Everything else, tests included, is copied unchanged.
"""
from __future__ import annotations

import argparse
import re
import shutil
import sys
import tempfile
from pathlib import Path

LAB = Path(__file__).resolve().parents[1]
SOLUTION = LAB / "solution"
STARTER = LAB / "starter"
SKIP = {"target", ".idea", ".vscode"}
REGION = re.compile(r"^(?P<indent>[ \t]*)// STEP (?P<n>\d) BEGIN\n.*?^[ \t]*// STEP (?P=n) END\n", re.M | re.S)
HINTS = {
    "1": "normalise the model's triage into the desk's record (TriageNormaliser.normalise)",
    "2": "send the contract's JSON Schema from LangChain4j (LangChain4jTriager.contractFormat)",
    "3": "keep the idempotency key out of the model's hands (DeskMcpTools.withoutKey and withKey)",
    "4": "turn the adviser's decision into Spring AI ToolCallDecisions (SpringAiBookingDesk.decisions)",
    "5": "turn the adviser's decision into a LangChain4j ToolApprovalResponse (LangChain4jBookingDesk.respond)",
}


def strip(text: str) -> str:
    return REGION.sub(lambda m: f'{m["indent"]}throw new UnsupportedOperationException("Step {m["n"]}: '
                                f'{HINTS[m["n"]]}");\n', text)


def build(target: Path) -> None:
    if target.exists():
        shutil.rmtree(target)
    for src in SOLUTION.rglob("*"):
        rel = src.relative_to(SOLUTION)
        if src.is_dir() or SKIP.intersection(rel.parts):
            continue
        dst = target / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        if src.suffix == ".java" and rel.parts[:2] == ("src", "main"):
            dst.write_text(strip(src.read_text(encoding="utf-8")), encoding="utf-8")
        elif src.name == "pom.xml":
            dst.write_text(src.read_text(encoding="utf-8").replace(
                "<name>Pravah service desk</name>", "<name>Pravah service desk (starter)</name>"), encoding="utf-8")
        else:
            shutil.copy2(src, dst)


def same(a: Path, b: Path) -> bool:
    files = lambda root: sorted(p.relative_to(root) for p in root.rglob("*")
                                if p.is_file() and not SKIP.intersection(p.relative_to(root).parts))
    return files(a) == files(b) and all((a / f).read_bytes() == (b / f).read_bytes() for f in files(a))


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    if a.check:
        with tempfile.TemporaryDirectory() as tmp:
            build(Path(tmp) / "starter")
            ok = same(Path(tmp) / "starter", STARTER)
        print("starter/ is up to date" if ok else "starter/ differs from solution/: run python tools/make_starter.py")
        return 0 if ok else 1
    build(STARTER)
    steps = sorted({m["n"] for p in (STARTER / "src/main").rglob("*.java")
                    for m in re.finditer(r'"Step (?P<n>\d): ', p.read_text(encoding="utf-8"))})
    print(f"wrote {STARTER.relative_to(LAB)}/ with steps {', '.join(steps)} left for the learner")
    return 0


if __name__ == "__main__":
    sys.exit(main())
