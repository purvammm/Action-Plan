#!/bin/sh
# Run by reachdesk-duckdns.service. The token arrives as a systemd credential and goes to curl on stdin, so it
# never appears in a command line, the environment or a log.
set -eu
token=$(cat "$CREDENTIALS_DIRECTORY/token")
reply=$(printf 'url = "https://www.duckdns.org/update?domains=%s&token=%s&ip="\n' "$DUCKDNS_DOMAIN" "$token" \
  | curl -fsS --max-time 30 --retry 2 -K -)
if [ "$reply" = "OK" ]; then
  echo "Duck DNS: $DUCKDNS_DOMAIN.duckdns.org points at this VM"
else
  echo "Duck DNS refused the update (reply: $reply). Check the token and the subdomain name." >&2
  exit 1
fi
