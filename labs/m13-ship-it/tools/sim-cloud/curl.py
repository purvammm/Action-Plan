"""Simulated `curl` for the cloud test: the Budget API calls of deploy.sh (create a spend-cap budget) and the smoke
test against the deployed URL (answers like /healthz). Any other URL is refused, so nothing leaves the machine."""
import json
import os
import re
import sys
from pathlib import Path

STATE = Path(os.environ.get("SIM_CLOUD_STATE", "sim-cloud-state.json"))
s = json.loads(STATE.read_text())
args = sys.argv[1:]
s["log"].append("curl " + " ".join(re.sub(r"Bearer \S+", "Bearer <token>", a) for a in args))
method = args[args.index("-X") + 1] if "-X" in args else "GET"
url = next(a for a in args if a.startswith("https://"))
if url.startswith("https://billingbudgets.googleapis.com/v1/billingAccounts/") and method == "POST":
    path = args[args.index("-d") + 1].lstrip("@")
    body = json.loads(Path(path).read_text())
    account = url.split("/billingAccounts/")[1].split("/")[0]
    bid = f"billingAccounts/{account}/budgets/sim{s['next_id']:04d}"
    s["next_id"] += 1
    s["budgets"][bid] = {"name": bid, "displayName": body["displayName"],
                         "amount": body["amount"]["specifiedAmount"]["units"] + "USD",
                         "thresholds": [r["thresholdPercent"] for r in body["thresholdRules"]],
                         "spendCap": body.get("spendCap", {}).get("inputState") == "CONFIGURED",
                         "services": body["budgetFilter"].get("services", [])}
    print(json.dumps({"name": bid}))
elif any(url.startswith(svc["url"]) for svc in s["run_services"].values() if svc.get("url")) and url.endswith("/healthz"):
    print(json.dumps({"status": "ok"}), end="")
else:
    print(f"ERROR: (simulated curl) refused {method} {url}", file=sys.stderr)
    STATE.write_text(json.dumps(s, indent=2))
    sys.exit(7)
STATE.write_text(json.dumps(s, indent=2))
