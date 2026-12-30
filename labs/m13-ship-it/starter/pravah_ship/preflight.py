"""Pre-deploy guardrails as code (lesson 13.5), on this lab's Dockerfile, Dockerfile.dockerignore, compose.yaml,
deploy.sh and teardown.sh: run before every deploy, as a CI job would, so a rushed change fails here instead of on
the invoice. Then it proves the checks catch a rushed change, and, with --context, that the image's build context
is complete: it copies exactly the files Dockerfile.dockerignore lets in to a temporary folder and builds the
service's state from there (no Docker needed, so it runs in the build sandbox too).

    uv run python -m pravah_ship.preflight [--context]
"""
from __future__ import annotations

import argparse
import os
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import yaml

from .deps import LAB, LABS

SECRET_NAME = re.compile(r"(API_?KEYS?|SECRET|PASSWORD|(^|_)TOKEN|REF_KEY)$", re.I)


def run_deploy_flags(script: str) -> dict[str, str]:
    """The flags of the `gcloud run deploy` command, with backslash continuations joined."""
    joined = re.sub(r"\\\n\s*", " ", script)
    line = next(ln for ln in joined.splitlines() if ln.strip().startswith("gcloud run deploy"))
    flags = {}
    for word in shlex.split(line)[3:]:
        if word.startswith("--"):
            name, _, value = word[2:].partition("=")
            flags[name] = value
    return flags


def checks(docker: str, ignore: list[str], compose: dict, deploy: str, teardown: str):
    stages = re.findall(r"^FROM\s+(\S+)", docker, re.M)
    final = docker[docker.rfind("\nFROM "):]
    images = stages + re.findall(r"COPY --from=([^\s/]+[:@]\S+)", docker)
    flags = run_deploy_flags(deploy)
    services = compose["services"].values()
    ports = [p for s in services for p in s.get("ports", [])]
    env_values = [(k, str(v)) for s in services for k, v in (s.get("environment") or {}).items()]
    yield "image: multi-stage, runtime stage separate", len(stages) >= 2
    yield "image: every base image pinned to a version", all(":" in i and not i.endswith(":latest") for i in images)
    yield "image: runtime stage runs as a non-root user", bool(re.search(r"^USER\s+(?!root\b|0\b)\S+", final, re.M))
    yield "image: no secrets in ENV or ARG", not re.search(r"^(ENV|ARG)\s.*(KEY|SECRET|TOKEN|PASSWORD)\S*=", docker,
                                                           re.M | re.I)
    yield "image: dependencies from the lock file (uv sync --locked)", "uv sync --locked" in docker
    yield "image: the build context is an allow-list (first rule *)", bool(ignore) and ignore[0] == "*"
    yield "image: .env and .venv never enter the build context", {"**/.env", "**/.venv"} <= set(ignore)
    yield "compose: every published port on 127.0.0.1", all(str(p).startswith("127.0.0.1:") for p in ports)
    yield "compose: no credentials written inline", not any(SECRET_NAME.search(k) and not v.startswith("${")
                                                            for k, v in env_values)
    yield "compose: images pinned to a version", all(not str(s.get("image", "x:1")).endswith(":latest")
                                                     for s in services)
    yield "cloud: Mumbai (asia-south1)", "REGION=asia-south1" in deploy
    yield "cloud: scales to zero (--min=0)", flags.get("min") == "0"
    yield "cloud: at most one instance (--max=1)", flags.get("max") == "1"
    yield "cloud: no GPU", not any(k.startswith("gpu") for k in flags)
    yield "cloud: IAM invoker check on", "no-allow-unauthenticated" in flags and "allow-unauthenticated" not in flags
    plain = [pair.split("=", 1)[0] for pair in flags.get("set-env-vars", "").split(",") if pair]
    yield "cloud: keys come from Secret Manager", "set-secrets" in flags and not any(SECRET_NAME.search(n) for n in plain)
    yield "cloud: content capture off", "OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT=NO_CONTENT" in flags.get(
        "set-env-vars", "")
    yield "cloud: USD 1 budget alert created before the deploy", (
        deploy.find("--budget-amount=1USD") != -1 and deploy.find("--budget-amount") < deploy.find("gcloud run deploy"))
    yield "cloud: USD 1 spend cap on Cloud Run before the deploy", (
        '"spendCap": {"inputState": "CONFIGURED"}' in deploy and '"units": "1"' in deploy
        and deploy.find('"spendCap"') < deploy.find("gcloud run deploy"))
    yield "cloud: image built for linux/amd64", "--platform linux/amd64" in deploy
    yield "cloud: a rollback without a rebuild", "update-traffic" in deploy
    yield "teardown: removes the service, images, secrets, account and budgets", all(
        s in teardown for s in ("run services delete", "artifacts repositories delete", "secrets delete",
                                "service-accounts delete", "billing budgets delete"))


def read_files() -> tuple[str, list[str], dict, str, str]:
    docker = (LAB / "Dockerfile").read_text()
    ignore = [ln.strip() for ln in (LAB / "Dockerfile.dockerignore").read_text().splitlines()
              if ln.strip() and not ln.startswith("#")]
    compose = yaml.safe_load((LAB / "compose.yaml").read_text())
    return docker, ignore, compose, (LAB / "deploy.sh").read_text(), (LAB / "teardown.sh").read_text()


# ------------------------------------------------------------------------------------------------ the context
def _rx(pattern: str) -> re.Pattern:
    p = pattern.strip("/")
    out = ""
    i = 0
    while i < len(p):
        if p.startswith("**/", i):
            out, i = out + "(?:.*/)?", i + 3
        elif p.startswith("**", i):
            out, i = out + ".*", i + 2
        elif p[i] == "*":
            out, i = out + "[^/]*", i + 1
        elif p[i] == "?":
            out, i = out + "[^/]", i + 1
        else:
            out, i = out + re.escape(p[i]), i + 1
    return re.compile(out + "$")


def included(rel: str, rules: list[tuple[bool, re.Pattern]]) -> bool:
    """Docker's rule: the last pattern that matches the path or one of its parent folders decides."""
    parts = rel.split("/")
    prefixes = ["/".join(parts[:k]) for k in range(1, len(parts) + 1)]
    keep = True
    for negate, rx in rules:
        if any(rx.match(p) for p in prefixes):
            keep = negate
    return keep


def context_files(ignore: list[str]) -> list[Path]:
    rules = [(ln.startswith("!"), _rx(ln.lstrip("!"))) for ln in ignore]
    out = []
    for path in LABS.rglob("*"):
        if path.is_file() and included(path.relative_to(LABS).as_posix(), rules):
            out.append(path)
    return out


def context_check(ignore: list[str]) -> tuple[bool, str]:
    """Copy exactly the build context to a temporary folder and build the service's state from it."""
    files = context_files(ignore)
    size = sum(p.stat().st_size for p in files)
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp) / "labs"
        for p in files:
            dest = root / p.relative_to(LABS)
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(p, dest)
        code = ("import asyncio, pravah_ship.service as s; st = s.make_state(s.settings); "
                "print(len(st.library.chunks), 'chunks,', st.router.policy.version + ', answer prompt', st.prompt.id)")
        env = {k: v for k, v in os.environ.items() if not k.startswith(("PRAVAH_", "MITRA_", "PYTHONPATH"))}
        env.update({"PRAVAH_BACKEND": "ollama", "PYTHONDONTWRITEBYTECODE": "1"})
        r = subprocess.run([sys.executable, "-c", code], cwd=root / "m13-ship-it" / "solution", env=env,
                           capture_output=True, text=True, timeout=600)
        detail = (r.stdout.strip().splitlines() or [""])[-1] if r.returncode == 0 else \
            (r.stderr.strip().splitlines() or ["?"])[-1][:200]
        return r.returncode == 0, f"{len(files)} files, {size / 2**20:.1f} MB; {detail}"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Pre-deploy guardrail checks.")
    ap.add_argument("--context", action="store_true", help="also rebuild the build context and start from it")
    args = ap.parse_args(argv)
    docker, ignore, compose, deploy, teardown = read_files()
    results = list(checks(docker, ignore, compose, deploy, teardown))
    if args.context:
        ok, detail = context_check(ignore)
        results.append((f"image: the build context alone builds the service ({detail})", ok))
    for name, ok in results:
        print(f"{'PASS' if ok else 'FAIL'}  {name}")
    passed = sum(ok for _, ok in results)
    print(f"{passed} of {len(results)} checks pass")
    rushed = (deploy.replace("--max=1", "--max=10").replace("--no-allow-unauthenticated", "--allow-unauthenticated")
              .replace("--set-env-vars=", "--set-env-vars=PRAVAH_HOSTED_API_KEY=pasted-here,"))
    failed = [name for name, ok in checks(docker, ignore, compose, rushed, teardown) if not ok]
    print("a rushed deploy.sh (ten instances, public, a pasted key) fails:", "; ".join(failed))
    return 0 if passed == len(results) and len(failed) == 3 else 1


if __name__ == "__main__":
    sys.exit(main())
