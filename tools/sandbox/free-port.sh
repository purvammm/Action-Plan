#!/usr/bin/env bash
# Prints free TCP ports on 127.0.0.1, one per line (default: one port).
#
#   tools/sandbox/free-port.sh        -> 41873
#   tools/sandbox/free-port.sh 3      -> three different ports
#
# The kernel picks each port (bind to port 0), and all sockets stay open until
# every port is chosen, so one call never returns the same port twice. Several
# developers share this network namespace: never hard-code ports in tests.
set -euo pipefail
count="${1:-1}"
case "$count" in ''|*[!0-9]*) echo "usage: free-port.sh [count]" >&2; exit 2 ;; esac
exec python3 - "$count" <<'PY'
import socket, sys
n = int(sys.argv[1])
socks, ports = [], []
try:
    while len(ports) < n:
        s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        s.bind(("127.0.0.1", 0))
        socks.append(s)
        ports.append(s.getsockname()[1])
finally:
    for s in socks:
        s.close()
print("\n".join(str(p) for p in ports))
PY
