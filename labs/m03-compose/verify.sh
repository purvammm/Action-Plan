#!/usr/bin/env bash
# lab03 verify: SeatSaathi on one host with Docker Compose.
#
#   ./verify.sh            checks ./work (created by ./break.sh)
#   ./verify.sh solution   checks the reference solution (this is what CI runs)
#   ./verify.sh DIR        checks any folder that contains a compose.yaml
#
# The script starts the stack from scratch, so it first removes this project's
# containers and volumes (docker compose down --volumes). It prints one PASS or
# FAIL line per check, ends with PASS or FAIL, and exits non-zero on failure.
#
# Optional: SS_BOOKING_JSON overrides the request body for POST /api/bookings.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=../infra/lib.sh
source "$here/../infra/lib.sh"

need docker jq curl

# pass/fail wrappers that never trip `set -e`, whatever lib.sh returns.
ok()  { pass "$*" || true; }
bad() { fail "$*" || true; }

target="${1:-work}"
case "$target" in
  /*) dir="$target" ;;
  *)  dir="$here/$target" ;;
esac
if [ ! -f "$dir/compose.yaml" ]; then
  echo "FAIL: no compose.yaml in $dir"
  echo "      Run ./break.sh first, or name a folder: ./verify.sh solution"
  exit 1
fi
cd "$dir"

# Use this folder's .env, not settings exported in the caller's shell.
unset COMPOSE_PROFILES COMPOSE_FILE COMPOSE_PROJECT_NAME COMPOSE_ENV_FILES

if ! docker compose version >/dev/null 2>&1; then
  echo "FAIL: the Docker Compose plugin is missing (docker compose version failed)"
  exit 1
fi

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

# Milliseconds since the epoch, on bash 5 (EPOCHREALTIME), GNU date, python3 or perl.
now_ms() {
  if [ -n "${EPOCHREALTIME:-}" ]; then
    local us="${EPOCHREALTIME/[.,]/}"
    echo $(( 10#$us / 1000 ))
  elif date +%s%N 2>/dev/null | grep -Eq '^[0-9]+$'; then
    echo $(( $(date +%s%N) / 1000000 ))
  elif command -v python3 >/dev/null 2>&1; then
    python3 -c 'import time; print(int(time.time() * 1000))'
  else
    perl -MTime::HiRes=time -e 'printf "%d\n", time * 1000'
  fi
}

# ------------------------------------------------------------------ the file
if ! docker compose config --format json >"$tmp/config.json" 2>"$tmp/config.err"; then
  bad "docker compose config failed: $(head -n 3 "$tmp/config.err" | tr '\n' ' ')"
  summary
fi
project="$(jq -r '.name' "$tmp/config.json" || true)"
echo "Checking lab03 in $dir (project $project)"
echo "This recreates the stack: the project's containers and volumes are removed first."

if grep -Eq '^version:' compose.yaml; then
  bad "remove the obsolete top-level version from compose.yaml"
else
  ok "compose.yaml has no obsolete top-level version"
fi

profiles=" $(docker compose config --profiles 2>/dev/null | tr '\n' ' ' || true) "
if [[ "$profiles" == *" core "* && "$profiles" == *" obs "* ]]; then
  ok "profiles core and obs are defined"
else
  bad "profiles core and obs must both be defined (found:${profiles})"
fi

expected="postgres valkey seat-search booking-api ticket-pdf-worker web"
missing_svc=""
for s in $expected; do
  jq -e --arg s "$s" '.services[$s]' "$tmp/config.json" >/dev/null || missing_svc="$missing_svc $s"
done
if [ -z "$missing_svc" ]; then
  ok "the core profile runs all six SeatSaathi services"
else
  bad "services missing from the core profile:$missing_svc"
fi

no_hc="$(jq -r '.services | to_entries[]
  | select(((.value.healthcheck.test // []) | length) == 0 or (.value.healthcheck.disable // false))
  | .key' "$tmp/config.json" | tr '\n' ' ' || true)"
if [ -z "$no_hc" ]; then
  ok "every core service has a healthcheck"
else
  bad "services without a healthcheck: $no_hc"
fi

local_keys="$(jq -r '(.services["booking-api"].environment // {}) | to_entries[]
  | select((.value // "") | tostring | test("localhost|127\\.0\\.0\\.1")) | .key' "$tmp/config.json" | tr '\n' ' ' || true)"
if [ -z "$local_keys" ]; then
  ok "no booking-api setting points at localhost"
else
  bad "booking-api still points at localhost in: $local_keys(inside a container, localhost is the container itself)"
fi

wrapper="$(jq -r '.services["ticket-pdf-worker"] | ((.entrypoint // []) + (.command // [])) | .[0:2] | join(" ")' "$tmp/config.json" || true)"
ignore="$(jq -r '.services["ticket-pdf-worker"].environment.SS_IGNORE_SIGTERM // "" | tostring | ascii_downcase' "$tmp/config.json" || true)"
if [[ "$wrapper" =~ (^|/)(ba)?sh\ -c ]]; then
  bad "ticket-pdf-worker runs through a shell wrapper ($wrapper ...), so PID 1 never passes SIGTERM on"
elif [ "$ignore" = "true" ]; then
  bad "ticket-pdf-worker still sets SS_IGNORE_SIGTERM=true"
else
  ok "ticket-pdf-worker runs without a shell wrapper and does not ignore SIGTERM"
fi

mount_type="$(jq -r '(.services["ticket-pdf-worker"].volumes // []) | map(select(.target == "/data/tickets")) | .[0].type // "none"' "$tmp/config.json" || true)"
if [ "$mount_type" = "volume" ]; then
  ok "ticket-pdf-worker keeps its tickets on a named volume"
else
  bad "ticket-pdf-worker mounts /data/tickets as '$mount_type'; a fresh clone needs a named volume (a bind mount keeps the host folder's owner)"
fi

# ------------------------------------------------------------------ images
missing_img=""
while read -r img; do
  case "$img" in
    localhost:5001/seatsaathi/*) docker image inspect "$img" >/dev/null 2>&1 || missing_img="$missing_img $img" ;;
  esac
done < <(docker compose config --images 2>/dev/null)
if [ -n "$missing_img" ]; then
  bad "images not built:$missing_img (run ../apps/build-images.sh --no-push from labs/m03-compose)"
  summary
fi
# Pull the public images first, so the timing below measures the stack, not the network.
docker compose pull --quiet postgres valkey >/dev/null 2>&1 || true
ok "SeatSaathi images are present locally"

# ------------------------------------------------------------------ start
docker compose --profile '*' down --volumes --remove-orphans >/dev/null 2>&1 || true
t0="$(now_ms)"
if docker compose up --detach --wait --wait-timeout 90 >"$tmp/up.log" 2>&1; then
  secs=$(( ($(now_ms) - t0 + 500) / 1000 ))
  if [ "$secs" -le 90 ]; then
    ok "docker compose up --wait: all services healthy in ${secs} s (limit 90 s)"
  else
    bad "docker compose up --wait took ${secs} s (limit 90 s)"
  fi
else
  bad "docker compose up --wait did not get every service healthy within 90 s. Last lines:"
  tail -n 15 "$tmp/up.log" | sed 's/^/      /'
  docker compose ps -a --format 'table {{.Service}}\t{{.Status}}' 2>/dev/null | sed 's/^/      /' || true
  summary
fi

# ------------------------------------------------------------------ exposure
docker compose ps --format json >"$tmp/ps.json" 2>/dev/null || true
published="$(jq -rs 'flatten | map(select(any(.Publishers[]?; (.PublishedPort // 0) > 0)) | .Service) | unique | join(" ")' "$tmp/ps.json" 2>/dev/null || true)"
web_binds="$(jq -rs 'flatten | map(select(.Service == "web")) | (.[0].Publishers // []) | map(select((.PublishedPort // 0) > 0) | "\(.URL):\(.PublishedPort)") | unique | join(", ")' "$tmp/ps.json" 2>/dev/null || true)"
if [ "$published" = "web" ]; then
  ok "only web publishes a port ($web_binds)"
else
  bad "services with published ports: '${published:-none}' (expected only web)"
fi
non_loopback="$(jq -rs 'flatten | map(select(.Service == "web")) | (.[0].Publishers // []) | map(select((.PublishedPort // 0) > 0 and .URL != "127.0.0.1" and .URL != "::1")) | length' "$tmp/ps.json" 2>/dev/null || true)"
if [ "$non_loopback" = "0" ]; then
  ok "web is published on the loopback address only"
else
  bad "web is published on a non-loopback address ($web_binds); bind it to 127.0.0.1"
fi

pg_id="$(docker compose ps -q postgres 2>/dev/null || true)"
pg_nets="$(docker inspect "$pg_id" --format '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}' 2>/dev/null || true)"
not_internal=""
for n in $pg_nets; do
  [ "$(docker network inspect "$n" --format '{{.Internal}}')" = "true" ] || not_internal="$not_internal $n"
done
if [ -z "$pg_nets" ]; then
  bad "the postgres container is not running, so its networks cannot be checked"
elif [ -z "$not_internal" ]; then
  ok "postgres is attached only to internal networks (${pg_nets% })"
else
  bad "postgres is attached to networks that are not internal:$not_internal"
fi

# ------------------------------------------------------------------ a booking, end to end
port="$(docker compose port web 8080 2>/dev/null | awk -F: 'NR == 1 {print $NF}' || true)"
base="http://127.0.0.1:${port:-8080}"

seats_code="$(curl -sS -m 20 -o "$tmp/seats.json" -w '%{http_code}' "$base/api/seats?route=BLR-PNQ&date=2027-03-14" 2>/dev/null || true)"
if [ "$seats_code" = "200" ]; then
  ok "GET /api/seats through web returns 200 (seat-search)"
else
  bad "GET /api/seats through web returned HTTP ${seats_code:-no response}"
fi

default_body='{"route":"BLR-PNQ","date":"2027-03-14","seat":"L12","customer":"Kavya"}'
body="${SS_BOOKING_JSON:-$default_body}"
post_code=""
for attempt in 1 2 3; do
  post_code="$(curl -sS -m 20 -o "$tmp/post.json" -D "$tmp/post.headers" -w '%{http_code}' \
    -X POST "$base/api/bookings" -H 'Content-Type: application/json' -d "$body" 2>/dev/null || true)"
  case "$post_code" in 2??) break ;; esac
  sleep 2
done
id="$(jq -r '[.id, .bookingId, .booking_id, .bookingReference, .booking.id] | map(select(. != null)) | .[0] // empty | tostring' "$tmp/post.json" 2>/dev/null || true)"
if [ -z "$id" ] && [ -f "$tmp/post.headers" ]; then
  id="$(tr -d '\r' <"$tmp/post.headers" | sed -n 's#^[Ll]ocation: .*/api/bookings/\([^/?[:space:]]*\).*#\1#p' | head -n 1 || true)"
fi
case "$post_code" in
  2??)
    if [ -n "$id" ]; then
      ok "POST /api/bookings through web created $id"
    else
      bad "POST /api/bookings returned $post_code but no booking ID in the body or Location header"
    fi ;;
  *)
    bad "POST /api/bookings through web returned HTTP ${post_code:-no response}: $(head -c 200 "$tmp/post.json" 2>/dev/null || true)" ;;
esac
if [ -n "$id" ]; then
  get_code="$(curl -sS -m 20 -o "$tmp/get.json" -w '%{http_code}' "$base/api/bookings/$id" 2>/dev/null || true)"
  if [ "$get_code" = "200" ] && grep -q "$id" "$tmp/get.json"; then
    ok "GET /api/bookings/$id returns the booking"
  else
    bad "GET /api/bookings/$id returned HTTP ${get_code:-no response}"
  fi
fi

# ------------------------------------------------------------------ the worker
if docker compose exec -T ticket-pdf-worker python3 -c "import os, sys; sys.exit(0 if os.access('/data/tickets', os.W_OK) else 1)" >/dev/null 2>&1; then
  ok "ticket-pdf-worker can write to /data/tickets"
else
  bad "ticket-pdf-worker cannot write to /data/tickets (compare its UID with the folder's owner)"
fi

t0="$(now_ms)"
docker compose stop ticket-pdf-worker >/dev/null 2>&1 || true
ms=$(( $(now_ms) - t0 ))
worker_id="$(docker compose ps -a -q ticket-pdf-worker 2>/dev/null || true)"
code="$(docker inspect -f '{{.State.ExitCode}}' "$worker_id" 2>/dev/null || echo unknown)"
if [ "$ms" -lt 5000 ] && [ "$code" != "137" ]; then
  ok "docker compose stop ticket-pdf-worker took ${ms} ms (limit 5000 ms), exit code $code"
else
  bad "docker compose stop ticket-pdf-worker took ${ms} ms, exit code $code (137 means it was killed after ignoring SIGTERM)"
fi
docker compose start ticket-pdf-worker >/dev/null 2>&1 || true

summary
