#!/usr/bin/env bash
# connect.sh: prints "--host H --port P" for one of the lab's databases, ready for kl-data.sh:
#   ./kl-data.sh rds-count $(./connect.sh kl-reporting)
#   ./connect.sh --close            ends every tunnel this script opened
# On AWS Emulator the databases listen on 127.0.0.1, so it prints the endpoint as it is.
# In your account the databases sit in isolated subnets with no route from your laptop. connect.sh then opens a
# Session Manager port-forwarding session (AWS-StartPortForwardingSessionToRemoteHost) through the instance
# kl-db-tunnel in the background: localhost:15432 leads to kl-reporting and localhost:15433 to
# kl-reporting-restored, port 5432. It waits until the local port answers and reuses a tunnel that is still open.
# It needs the Session Manager plugin for the AWS CLI (Module 3). A session ends after 20 idle minutes; run it again.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"

open_port() { (exec 3<> "/dev/tcp/127.0.0.1/$1") 2> /dev/null; }

if [ "${1:-}" = "--close" ]; then
  for f in "$WORK"/tunnel-*.pid; do
    [ -e "$f" ] || continue
    pid=$(cat "$f")
    if kill "$pid" 2> /dev/null; then echo "closed the tunnel $(basename "$f" .pid | sed 's/^tunnel-//') (process $pid)"; fi
    rm -f "$f"
  done
  exit 0
fi
NAME="${1:?usage: ./connect.sh kl-reporting | kl-reporting-restored | --close}"
case "$NAME" in
  "$DB") LOCAL=15432 ;;
  "$RESTORED") LOCAL=15433 ;;
  *) echo "connect.sh: unknown database $NAME (use $DB or $RESTORED)" >&2; exit 2 ;;
esac
read -r ADDR PORT STATUS < <(aws rds describe-db-instances --db-instance-identifier "$NAME" \
  --query 'DBInstances[0].[Endpoint.Address, Endpoint.Port, DBInstanceStatus]' --output text 2> /dev/null || echo "None None missing")
if [ "$STATUS" != "available" ] || [ "$ADDR" = "None" ]; then
  echo "connect.sh: $NAME is $STATUS, not available yet (aws rds wait db-instance-available --db-instance-identifier $NAME)" >&2
  exit 1
fi
if [ "$ON_EMULATOR" = "1" ]; then
  echo "--host $ADDR --port $PORT --name $NAME"
  exit 0
fi

if [ "$TUNNEL_ID" = "None" ]; then
  echo "connect.sh: no running instance named kl-db-tunnel; deploy base-cdk first" >&2
  exit 1
fi
if ! command -v session-manager-plugin > /dev/null; then
  echo "connect.sh: the Session Manager plugin for the AWS CLI is not installed (see the Module 3 lab setup)" >&2
  exit 1
fi
PIDFILE="$WORK/tunnel-$NAME.pid"
if open_port "$LOCAL" && [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE")" 2> /dev/null; then
  echo "--host localhost --port $LOCAL --name $NAME"
  exit 0
fi
setsid aws ssm start-session --target "$TUNNEL_ID" --document-name AWS-StartPortForwardingSessionToRemoteHost \
  --parameters "host=$ADDR,portNumber=$PORT,localPortNumber=$LOCAL" > "$WORK/tunnel-$NAME.log" 2>&1 < /dev/null &
echo $! > "$PIDFILE"
for _ in $(seq 1 30); do
  if open_port "$LOCAL"; then
    echo "connect.sh: tunnel open, localhost:$LOCAL -> $NAME:$PORT through $TUNNEL_ID" >&2
    echo "--host localhost --port $LOCAL --name $NAME"
    exit 0
  fi
  sleep 1
done
echo "connect.sh: the tunnel did not open within 30 seconds; read $WORK/tunnel-$NAME.log" >&2
exit 1
