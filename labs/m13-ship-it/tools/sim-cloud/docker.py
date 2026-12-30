"""Simulated `docker` for the cloud test: `build` records the image tag, `push` puts it into the simulated Artifact
Registry repository (which must exist). Nothing is built or sent anywhere."""
import json
import os
import sys
from pathlib import Path

STATE = Path(os.environ.get("SIM_CLOUD_STATE", "sim-cloud-state.json"))
s = json.loads(STATE.read_text())
args = sys.argv[1:]
s["log"].append("docker " + " ".join(args))
if args[:1] == ["build"]:
    tag = args[args.index("-t") + 1]
    if "--platform" not in args or args[args.index("--platform") + 1] != "linux/amd64":
        print("ERROR: (simulated docker) build for --platform linux/amd64, Cloud Run's platform", file=sys.stderr)
        sys.exit(1)
    s["images_built"].append(tag)
elif args[:1] == ["push"]:
    tag = args[1]
    repo = tag.split("/")[2]
    if tag not in s["images_built"]:
        print(f"ERROR: (simulated docker) {tag} was not built", file=sys.stderr)
        sys.exit(1)
    if repo not in s["repositories"]:
        print(f"ERROR: (simulated docker) repository {repo} does not exist", file=sys.stderr)
        sys.exit(1)
    s["repositories"][repo]["images"].append(tag)
else:
    print(f"ERROR: (simulated docker) unknown command {' '.join(args)}", file=sys.stderr)
    sys.exit(1)
STATE.write_text(json.dumps(s, indent=2))
