#!/usr/bin/env bash
# Runs docs/DEMO.md's steps in the terminal for the five-minute screen recording (capstone_release.demo).
# Usage: ./demo.sh [--list] [--auto] [STEP]
#   --list   the steps, their timings and commands; checks that the script fits five minutes and marks a failure
#   --auto   wait out each step's time instead of waiting for Enter
#   STEP     one step only, for a retake
set -u
here="$(cd "$(dirname "$0")" && pwd)"
lab="${RELEASE_LAB:-$(cd "$here/.." && pwd)}"
cd "$lab" || exit 1
exec uv run --quiet python -m capstone_release.demo --pkg "$here" "$@"
