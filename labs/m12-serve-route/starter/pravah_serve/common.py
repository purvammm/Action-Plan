"""Small helpers shared by the recorders: JSONL files that resume, the machine record, and a load-average sampler.

Every recording in fixtures/ names the machine it ran on, because the build sandbox's 8 logical CPUs are shared with
other jobs: the CPU model, the thread setting and the load average before, during and after the run travel with the
numbers, so nobody compares a busy machine's latency with an idle one's without knowing.
"""
from __future__ import annotations

import hashlib
import json
import os
import platform
import threading
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable


def read_jsonl(path: Path) -> list[dict[str, Any]]:
    if not path.exists():
        return []
    with open(path, encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


def done_ids(path: Path, key: str = "id") -> set[str]:
    return {r[key] for r in read_jsonl(path)}


def append(f, rec: dict[str, Any]) -> None:
    f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    f.flush()


def write_json(path: Path, obj: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    os.replace(tmp, path)


def sha16(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def today() -> str:
    return time.strftime("%Y-%m-%d")


def cpu_model() -> str:
    try:
        for line in Path("/proc/cpuinfo").read_text().splitlines():
            if line.startswith("model name"):
                return line.split(":", 1)[1].strip()
    except OSError:
        pass
    return platform.processor() or platform.machine()


def physical_cores() -> int | None:
    """Distinct (physical id, core id) pairs in /proc/cpuinfo; None where that file does not exist (macOS)."""
    try:
        pairs, phys = set(), "0"
        for line in Path("/proc/cpuinfo").read_text().splitlines():
            if line.startswith("physical id"):
                phys = line.split(":", 1)[1].strip()
            elif line.startswith("core id"):
                pairs.add((phys, line.split(":", 1)[1].strip()))
        return len(pairs) or None
    except OSError:
        return None


def load1() -> float:
    try:
        return round(os.getloadavg()[0], 2)
    except OSError:        # Windows without WSL has no load average
        return float("nan")


def machine(threads: int | None = None) -> dict[str, Any]:
    return {"cpu": cpu_model(), "logical_cpus": os.cpu_count(), "physical_cores": physical_cores(),
            "threads": threads, "os": platform.platform(terse=True), "python": platform.python_version(),
            "load_average_1min": load1()}


class LoadSampler:
    """Samples the 1-minute load average every `every` seconds in a background thread while a run is going."""

    def __init__(self, every: float = 5.0):
        self.every, self.samples, self._stop = every, [], threading.Event()
        self._thread = threading.Thread(target=self._run, daemon=True)

    def _run(self) -> None:
        while not self._stop.is_set():
            self.samples.append(load1())
            self._stop.wait(self.every)

    def __enter__(self) -> "LoadSampler":
        self._thread.start()
        return self

    def __exit__(self, *exc) -> None:
        self._stop.set()
        self._thread.join(timeout=2)
        self.samples.append(load1())

    def summary(self) -> dict[str, float]:
        s = [x for x in self.samples if x == x]
        if not s:
            return {"start": float("nan"), "mean": float("nan"), "max": float("nan"), "end": float("nan")}
        return {"start": s[0], "mean": round(sum(s) / len(s), 2), "max": max(s), "end": s[-1]}


def chunks(items: Iterable[Any], n: int) -> list[list[Any]]:
    items = list(items)
    return [items[i:i + n] for i in range(0, len(items), n)]
