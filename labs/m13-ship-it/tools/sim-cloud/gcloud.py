"""Simulated cloud CLI: a stand-in for `gcloud` that keeps a fake project's resources in a JSON state file.

It understands exactly the commands deploy.sh and teardown.sh use, refuses anything else (so a script that grows a
new command fails the test until the stand-in learns it), and writes every command line to the state's log with
secret values left out (`secrets create` reads the value from stdin and keeps only its length). It never talks to
the network. State file: $SIM_CLOUD_STATE (default ./sim-cloud-state.json). pravah_ship.cloudsim runs it through a
wrapper named gcloud that it puts first on PATH.
"""
import json
import os
import re
import sys
from pathlib import Path

STATE = Path(os.environ.get("SIM_CLOUD_STATE", "sim-cloud-state.json"))
BILLING = "billingAccounts/0X0X0X-S1MU1A-7ED000"


def load():
    if STATE.exists():
        return json.loads(STATE.read_text())
    return {"project": None, "services_enabled": [], "budgets": {}, "repositories": {}, "secrets": {},
            "service_accounts": [], "run_services": {}, "images_built": [], "log": [], "next_id": 1}


def save(s):
    STATE.write_text(json.dumps(s, indent=2))


def flags(args):
    out, pos = {}, []
    for a in args:
        if a.startswith("--"):
            k, eq, v = a[2:].partition("=")
            out.setdefault(k, []).append(v if eq else True)
        else:
            pos.append(a)
    return out, pos


def one(f, k, default=None):
    v = f.get(k)
    return v[-1] if v else default


def fail(s, msg):
    save(s)
    print(f"ERROR: (simulated gcloud) {msg}", file=sys.stderr)
    sys.exit(1)


def value_format(f, rows, field):
    fmt = one(f, "format", "")
    m = re.match(r"value\(([\w.]+)\)", str(fmt))
    for r in rows:
        print(r.get(m.group(1) if m else field, ""))


def match_filter(f, name):
    flt = one(f, "filter", "")
    if not flt:
        return True
    m = re.match(r"displayName~\^?(.+)", flt)
    if m:
        return name.startswith(m.group(1)) if flt.split("~", 1)[1].startswith("^") else m.group(1) in name
    m = re.match(r"email:(.+)", flt)
    return m.group(1) in name if m else True


def main(argv):
    s = load()
    safe = [a if not a.startswith("--data-file") else a for a in argv]
    s["log"].append("gcloud " + " ".join(safe))
    f, pos = flags(argv)
    cmd = " ".join(pos[:3])
    if pos[:2] == ["config", "set"]:
        s["project"] = pos[3]
    elif pos[:2] == ["services", "enable"]:
        s["services_enabled"] = sorted(set(s["services_enabled"]) | set(pos[2:]))
    elif pos[:3] == ["billing", "projects", "describe"]:
        value_format(f, [{"billingAccountName": BILLING}], "billingAccountName")
    elif pos[:3] == ["billing", "budgets", "create"]:
        bid = f"{BILLING}/budgets/sim{s['next_id']:04d}"
        s["next_id"] += 1
        s["budgets"][bid] = {"name": bid, "displayName": one(f, "display-name"), "amount": one(f, "budget-amount"),
                             "thresholds": f.get("threshold-rule", []), "spendCap": False}
    elif pos[:3] == ["billing", "budgets", "list"]:
        value_format(f, [b for b in s["budgets"].values() if match_filter(f, b["displayName"])], "name")
    elif pos[:3] == ["billing", "budgets", "delete"]:
        if pos[3] not in s["budgets"]:
            fail(s, f"budget {pos[3]} not found")
        del s["budgets"][pos[3]]
    elif pos[:3] == ["artifacts", "repositories", "create"]:
        if pos[3] in s["repositories"]:
            fail(s, f"repository {pos[3]} already exists")
        s["repositories"][pos[3]] = {"name": pos[3], "location": one(f, "location"), "images": []}
    elif pos[:3] == ["artifacts", "repositories", "delete"]:
        if s["repositories"].pop(pos[3], None) is None:
            fail(s, f"repository {pos[3]} not found")
    elif pos[:3] == ["artifacts", "repositories", "list"]:
        value_format(f, list(s["repositories"].values()), "name")
    elif pos[:2] == ["auth", "configure-docker"]:
        pass
    elif pos[:2] == ["auth", "print-access-token"] or pos[:2] == ["auth", "print-identity-token"]:
        print("sim-token-not-a-secret")
    elif pos[:2] == ["secrets", "create"]:
        data = sys.stdin.read() if one(f, "data-file") == "-" else ""
        if pos[2] in s["secrets"]:
            fail(s, f"secret {pos[2]} already exists")
        s["secrets"][pos[2]] = {"name": pos[2], "versions": 1, "bytes": len(data), "accessors": []}
    elif pos[:2] == ["secrets", "add-iam-policy-binding"]:
        if pos[2] not in s["secrets"]:
            fail(s, f"secret {pos[2]} not found")
        s["secrets"][pos[2]]["accessors"].append(one(f, "member"))
    elif pos[:2] == ["secrets", "delete"]:
        if s["secrets"].pop(pos[2], None) is None:
            fail(s, f"secret {pos[2]} not found")
    elif pos[:2] == ["secrets", "list"]:
        value_format(f, list(s["secrets"].values()), "name")
    elif pos[:3] == ["iam", "service-accounts", "create"]:
        email = f"{pos[3]}@{s['project']}.iam.gserviceaccount.com"
        if email in s["service_accounts"]:
            fail(s, f"service account {email} already exists")
        s["service_accounts"].append(email)
    elif pos[:3] == ["iam", "service-accounts", "delete"]:
        if pos[3] not in s["service_accounts"]:
            fail(s, f"service account {pos[3]} not found")
        s["service_accounts"].remove(pos[3])
    elif pos[:3] == ["iam", "service-accounts", "list"]:
        value_format(f, [{"email": e} for e in s["service_accounts"] if match_filter(f, e)], "email")
    elif pos[:2] == ["run", "deploy"]:
        image = one(f, "image", "")
        repo = image.split("/")[2] if image.count("/") >= 3 else ""
        if repo not in s["repositories"] or image not in s["repositories"][repo]["images"]:
            fail(s, f"image {image} is not in Artifact Registry (push it first)")
        if one(f, "service-account") not in s["service_accounts"]:
            fail(s, "the service account does not exist")
        svc = s["run_services"].setdefault(pos[2], {"name": pos[2], "revisions": [], "url": ""})
        svc["revisions"].append(f"{pos[2]}-{len(svc['revisions']) + 1:05d}")
        svc["url"] = f"https://{pos[2]}-sim.a.run.app"
        svc["flags"] = {k: (v[-1] if len(v) == 1 else v) for k, v in f.items()}
    elif pos[:3] == ["run", "services", "describe"]:
        if pos[3] not in s["run_services"]:
            fail(s, f"service {pos[3]} not found")
        value_format(f, [{"status.url": s["run_services"][pos[3]]["url"]}], "status.url")
    elif pos[:3] == ["run", "services", "delete"]:
        if s["run_services"].pop(pos[3], None) is None:
            fail(s, f"service {pos[3]} not found")
    elif pos[:3] == ["run", "services", "list"]:
        value_format(f, [{"metadata.name": n} for n in s["run_services"]], "metadata.name")
    elif pos[:3] == ["run", "services", "update-traffic"]:
        if pos[3] not in s["run_services"]:
            fail(s, f"service {pos[3]} not found")
        s["run_services"][pos[3]]["traffic"] = one(f, "to-revisions")
    else:
        fail(s, f"the simulated cloud CLI does not know `gcloud {cmd}`")
    save(s)


if __name__ == "__main__":
    main(sys.argv[1:])
