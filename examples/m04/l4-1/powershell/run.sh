#!/usr/bin/env bash
# Starts order-service on a free port and runs requests.ps1 with PowerShell 7 against it.
set -uo pipefail
source ./lib.sh
"$MVNW" -q -ntp -o package -DskipTests || exit 1
start
printf '$ pwsh -File requests.ps1 -Base $BASE\n'
pwsh -NoProfile -File requests.ps1 -Base "$BASE"
stop
