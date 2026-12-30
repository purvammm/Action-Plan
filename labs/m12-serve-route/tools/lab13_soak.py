"""Run lab 13's soak test with the recommended routing policy and two measured variants, and record what each cost.

    python tools/lab13_soak.py                    # lab 13's own environment (uv run in ../m13-ship-it)
    python tools/lab13_soak.py --python PATH      # another interpreter that can import lab 13's package

For each variant this writes the policy file to out/lab13/<name>.yaml, runs lab 13's 60-second soak against its
replay back end (recorded answers at 20 times their recorded speed, the check lab 13's verify.sh runs, so no model is
called), and keeps the numbers that decide the policy: errors, cost per 1,000 conversations at the hosted prices,
and the alerts that fired. The summary goes to fixtures/lab13/soak.json, which the report shows.

- recommended: routing/router-policy.yaml as it is;
- answer-large: the same with answers always on the large tier (`tiers: {answer: large, agent: small}`);
- all-large: every turn on the large tier (`policy: single`, `single_tier: large`).

Nothing is written into lab 13's folder: the soak's output goes to out/lab13/ here.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import platform
import subprocess
import sys
import time
from pathlib import Path

import yaml

LAB = Path(__file__).resolve().parents[1]
M13 = LAB.parent / "m13-ship-it"
POLICY = LAB / "routing" / "router-policy.yaml"
SOAK = ["--minutes", "1", "--replay-speed", "20", "--deadline", "600", "--max-streams", "600"]


def variants(doc: dict) -> dict[str, dict]:
    answer_large = {**doc, "version": doc["version"] + "-answer-large", "tiers": {**doc["tiers"], "answer": "large"}}
    all_large = {**doc, "version": doc["version"] + "-all-large", "policy": "single", "single_tier": "large"}
    return {"recommended": doc, "answer-large": answer_large, "all-large": all_large}


def policy_sha16(policy: dict) -> str:
    """A fingerprint of the policy's content (comments and layout do not count): the report checks it against the
    policy file, so a changed policy needs a new soak."""
    return hashlib.sha256(json.dumps(policy, sort_keys=True).encode("utf-8")).hexdigest()[:16]


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description="Lab 13's replay soak with lab 12b's policy and two variants.")
    ap.add_argument("--python", default=None, help="an interpreter that imports pravah_ship (default: uv run)")
    ap.add_argument("--out", type=Path, default=LAB / "out" / "lab13")
    ap.add_argument("--record", type=Path, default=LAB / "fixtures" / "lab13" / "soak.json")
    args = ap.parse_args(argv)
    if not (M13 / "solution" / "pravah_ship" / "soak.py").exists():
        raise SystemExit(f"lab 13 is missing at {M13}: keep labs/m13-ship-it next to this lab")
    doc = yaml.safe_load(POLICY.read_text(encoding="utf-8"))
    args.out.mkdir(parents=True, exist_ok=True)
    runner = [args.python] if args.python else ["uv", "run", "--quiet", "python"]
    results, machine = {}, None
    for name, policy in variants(doc).items():
        path = POLICY if name == "recommended" else args.out / f"{name}.yaml"
        if name != "recommended":
            path.write_text("# a variant of routing/router-policy.yaml, written by tools/lab13_soak.py\n"
                            + yaml.safe_dump(policy, sort_keys=False, allow_unicode=True), encoding="utf-8")
        out = args.out / f"{name}-soak"
        env = {**os.environ, "PRAVAH_ROUTER_POLICY": str(path)}
        print(f"{name}: lab 13's soak with {path.relative_to(LAB)}", flush=True)
        t0 = time.time()
        done = subprocess.run([*runner, "-m", "pravah_ship.soak", *SOAK, "--out", str(out)], cwd=M13 / "solution",
                              env=env, capture_output=True, text=True)
        tail = (done.stdout + done.stderr).strip().splitlines()[-6:]
        print("\n".join("  " + line for line in tail), flush=True)
        if done.returncode != 0 or not (out / "report.json").exists():
            raise SystemExit(f"{name}: lab 13's soak failed (exit {done.returncode})")
        r = json.loads((out / "report.json").read_text(encoding="utf-8"))
        machine = r.get("machine")
        results[name] = {"policy_file": str(path.relative_to(LAB)), "policy_sha256_16": policy_sha16(policy),
                         "version": policy["version"], "policy": policy["policy"], "tiers": policy["tiers"],
                         "single_tier": policy.get("single_tier"), "classifier": policy["classifier"]["kind"],
                         "requests": r["requests"], "conversations": r["conversations"], "errors": r["requests"] - r["succeeded"],
                         "error_rate": r["error_rate"],
                         "cost_per_1000_conversations_usd": r["cost_per_1000_conversations_usd"],
                         "alerts_fired": [a["rule"] for a in r["alerts"] if a.get("fired")],
                         "latency_s": r["latency_s"], "minutes": round((time.time() - t0) / 60, 2)}
    rec = {"what": "lab 13's 60-second soak against its replay back end (2 requests per second, recorded answers at 20 "
                   "times speed), once per policy variant", "command": "python -m pravah_ship.soak " + " ".join(SOAK),
           "lab13_alerts": str((M13 / "alerts.yaml").relative_to(LAB.parent)), "recorded": time.strftime("%Y-%m-%d"),
           "machine": machine, "python": platform.python_version(), "variants": results}
    args.record.parent.mkdir(parents=True, exist_ok=True)
    args.record.write_text(json.dumps(rec, indent=1) + "\n", encoding="utf-8")
    for name, r in results.items():
        print(f"{name:<13} errors {r['errors']}/{r['requests']}  USD {r['cost_per_1000_conversations_usd']:.2f} per 1,000 "
              f"conversations  alerts fired: {', '.join(r['alerts_fired']) or 'none'}")
    print(f"wrote {args.record.relative_to(LAB)}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
