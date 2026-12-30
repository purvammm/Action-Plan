"""Deploy and tear down against the simulated cloud CLI, and prove that teardown.sh removes everything deploy.sh
creates. Simulated: tools/sim-cloud/ holds stand-ins for gcloud, docker and curl that keep a fake project's
resources in a JSON state file and refuse any command they do not know. Nothing reaches Google Cloud.

    uv run python -m pravah_ship.cloudsim

The stand-ins are Python files (gcloud.py, docker.py, curl.py); this script puts three wrappers named gcloud, docker
and curl into out/sim-cloud/bin and that folder first on PATH, for the two scripts only.

What it checks: deploy.sh runs to the end against the stand-ins; afterwards the project holds the USD 1 budget
alert, the USD 1 spend cap on Cloud Run, the image repository with the pushed image, three secrets readable by the
service's own account, that account, and the Cloud Run service with --min=0 --max=1 and the invoker check on; no
secret value ever appears on a command line; teardown.sh runs to the end, says "nothing left", and every resource
list in the state is empty again.
"""
from __future__ import annotations

import json
import os
import secrets
import subprocess
import sys
from pathlib import Path

from .deps import LAB

SIM = LAB / "tools" / "sim-cloud"
KINDS = ("budgets", "repositories", "secrets", "service_accounts", "run_services")


def inventory(state: dict) -> dict[str, list[str]]:
    out = {k: sorted(state[k]) for k in KINDS}
    out["images"] = sorted(i for r in state["repositories"].values() for i in r["images"])
    return out


def run(script: str, env: dict) -> subprocess.CompletedProcess:
    return subprocess.run(["bash", str(LAB / script)], cwd=LAB, env=env, capture_output=True, text=True, timeout=300)


def main(argv: list[str] | None = None) -> int:
    out = LAB / "out" / "sim-cloud"
    out.mkdir(parents=True, exist_ok=True)
    state_file = out / "state.json"
    state_file.unlink(missing_ok=True)
    keys = {"PRAVAH_API_KEYS": "pravah-app:" + secrets.token_urlsafe(18),
            "PRAVAH_HOSTED_API_KEY": "sk-sim-" + secrets.token_urlsafe(18),
            "PRAVAH_CUSTOMER_REF_KEY": secrets.token_urlsafe(18)}
    bin_dir = out / "bin"
    bin_dir.mkdir(exist_ok=True)
    for tool in ("gcloud", "docker", "curl"):
        wrapper = bin_dir / tool
        wrapper.write_text(f'#!/bin/sh\nexec "{sys.executable}" "{SIM / (tool + ".py")}" "$@"\n')
        wrapper.chmod(0o755)
    env = {**os.environ, **keys, "PATH": f"{bin_dir}{os.pathsep}{os.environ['PATH']}", "SIM_CLOUD_STATE": str(state_file),
           "SKIP_INDEX": "1", "PROJECT": "pravah-mitra-lab13"}
    print("simulated cloud CLI (tools/sim-cloud): nothing here reaches Google Cloud")
    dep = run("deploy.sh", env)
    (out / "deploy.log").write_text(dep.stdout + dep.stderr)
    state = json.loads(state_file.read_text()) if state_file.exists() else {k: {} for k in KINDS}
    after_deploy = inventory(state) if state_file.exists() else {}
    svc = (state.get("run_services") or {}).get("pravah-mitra-api", {})
    flags = svc.get("flags", {})
    budgets = list((state.get("budgets") or {}).values())
    log = "\n".join(state.get("log", []))
    results = [
        ("deploy.sh ran to the end", dep.returncode == 0 and "deployed " in dep.stdout),
        ("a USD 1 budget alert at 50%, 90% and 100%", any(b["amount"] == "1USD" and not b["spendCap"]
                                                          and len(b["thresholds"]) == 3 for b in budgets)),
        ("a USD 1 spend cap on Cloud Run", any(b["spendCap"] and b["amount"] == "1USD"
                                               and "services/152E-C115-5142" in b.get("services", []) for b in budgets)),
        ("the image pushed to Artifact Registry", len(after_deploy.get("images", [])) == 1),
        ("three secrets, readable by the service's own account only", len(state.get("secrets", {})) == 3 and all(
            s["accessors"] == ["serviceAccount:pravah-mitra-run@pravah-mitra-lab13.iam.gserviceaccount.com"]
            for s in state["secrets"].values())),
        ("Cloud Run: --min=0, --max=1, invoker check on, Mumbai", flags.get("min") == "0" and flags.get("max") == "1"
         and flags.get("no-allow-unauthenticated") is True and flags.get("region") == "asia-south1"),
        ("no secret value on any command line", not any(v.split(":", 1)[-1] in log for v in keys.values())),
    ]
    td = run("teardown.sh", env)
    (out / "teardown.log").write_text(td.stdout + td.stderr)
    state = json.loads(state_file.read_text())
    after_teardown = inventory(state)
    results += [("teardown.sh ran to the end and found nothing left", td.returncode == 0 and "nothing left" in td.stdout),
                ("everything deploy.sh created is gone", all(not v for v in after_teardown.values()))]
    print(f"{'resource':<18}{'after deploy.sh':>16}{'after teardown.sh':>19}")
    for k in (*KINDS, "images"):
        print(f"{k:<18}{len(after_deploy.get(k, [])):>16}{len(after_teardown.get(k, [])):>19}")
    for name, ok in results:
        print(f"{'PASS' if ok else 'FAIL'}  {name}")
    print(f"commands run: {len(state.get('log', []))} (out/sim-cloud/state.json has the log)")
    if dep.returncode != 0:
        print("deploy.sh stopped:", (dep.stderr.strip().splitlines() or ["?"])[-1])
    return 0 if all(ok for _, ok in results) else 1


if __name__ == "__main__":
    sys.exit(main())
