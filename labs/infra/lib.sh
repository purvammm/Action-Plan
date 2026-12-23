# shellcheck shell=bash
# labs/infra/lib.sh: helpers shared by the lab scripts. Source it; do not run it:
#
#   here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
#   source "$here/../infra/lib.sh"
#
# Check helpers for verify.sh. Each prints one line and returns 0, so a script
# keeps going and behaves the same with or without `set -e`:
#   pass "msg"                 prints "PASS: msg"
#   fail "msg"                 prints "FAIL: msg" and records the failure
#   check "msg" cmd...         runs cmd with its output hidden: PASS if it exits 0,
#                              otherwise FAIL plus the last 3 lines it printed
#   wait_for "msg" secs cmd... re-runs cmd every 2 s: PASS as soon as it exits 0,
#                              FAIL if it still fails after secs seconds
#   summary                    prints PASS or FAIL as the last line, exits 0 or 1
# After check or wait_for, $SS_LAST is "pass" or "fail" if you need to branch.
#
# Other helpers:
#   need cmd...                exits 2 with an install hint if a command is missing
#   ns_exists NAME             succeeds if namespace NAME exists (current context)
#   kctx                       prints the current kubectl context
#
# Sourcing also loads versions.env, puts ~/.local/bin (where install-tools.sh
# installs) at the front of PATH, and exports KUBERC=off, so a learner's personal
# kuberc (for example `delete` asking for confirmation) cannot change what kubectl
# does inside a script. It never changes shell options: `set -e`, `-u` and
# `-o pipefail` stay the caller's choice. Works with bash 3.2 (macOS) and later.

SS_INFRA_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=versions.env
source "$SS_INFRA_DIR/versions.env"

export KUBERC=off

if [ -d "$HOME/.local/bin" ]; then
  case ":$PATH:" in
    *":$HOME/.local/bin:"*) ;;
    *) PATH="$HOME/.local/bin:$PATH"; export PATH ;;
  esac
fi

SS_FAILURES=${SS_FAILURES:-0}
SS_LAST=""

pass() {
  printf 'PASS: %s\n' "$*"
  SS_LAST=pass
  return 0
}

fail() {
  printf 'FAIL: %s\n' "$*"
  SS_FAILURES=$((SS_FAILURES + 1))
  SS_LAST=fail
  return 0
}

check() {
  local msg=$1 out
  shift
  if out=$("$@" 2>&1); then
    pass "$msg"
  else
    fail "$msg"
    if [ -n "$out" ]; then
      printf '%s\n' "$out" | tail -n 3 | sed 's/^/      /'
    fi
  fi
  return 0
}

wait_for() {
  local msg=$1 timeout=$2 start
  shift 2
  case $timeout in
    '' | *[!0-9]*)
      echo "wait_for: the timeout must be a whole number of seconds (got '$timeout')" >&2
      exit 2
      ;;
  esac
  start=$SECONDS
  while :; do
    if "$@" >/dev/null 2>&1; then
      pass "$msg"
      return 0
    fi
    if [ $((SECONDS - start)) -ge "$timeout" ]; then
      fail "$msg (still failing after ${timeout} s)"
      return 0
    fi
    sleep 2
  done
}

summary() {
  if [ "$SS_FAILURES" -eq 0 ]; then
    echo PASS
    exit 0
  fi
  echo FAIL
  exit 1
}

need() {
  local c missing=0
  for c in "$@"; do
    command -v "$c" >/dev/null 2>&1 && continue
    missing=1
    case $c in
      kubectl | kind | helm | kustomize | kubeconform | k6 | hey | trivy | syft | grype | cosign | hadolint)
        echo "Missing command: $c. Install the course's pinned, verified version with: $SS_INFRA_DIR/install-tools.sh $c" >&2 ;;
      docker)
        echo "Missing command: docker. Install Docker Engine (or Docker Desktop) as the course's set-up page shows, then open a new terminal." >&2 ;;
      jq | curl | git | python3 | openssl | tar | unzip)
        echo "Missing command: $c. Install it with your package manager (Ubuntu: sudo apt install $c; macOS: brew install $c)." >&2 ;;
      *)
        echo "Missing command: $c. Install it and make sure it is on PATH." >&2 ;;
    esac
  done
  if [ "$missing" -ne 0 ]; then
    exit 2
  fi
  return 0
}

ns_exists() {
  kubectl get namespace "$1" >/dev/null 2>&1
}

kctx() {
  kubectl config current-context
}
