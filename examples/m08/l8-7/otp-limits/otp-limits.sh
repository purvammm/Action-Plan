#!/usr/bin/env bash
# Two limits around a one-time password (OTP) for Ananya's phone, kept in Valkey (Redis-compatible):
#   sends:   at most 3 codes per phone per 15 minutes (each SMS costs money and can be abused)
#   guesses: at most 5 wrong codes, then the phone is locked for 15 minutes
set -uo pipefail
v() { valkey-cli -p "${RR_REDIS_PORT:-6379}" "$@"; }
PHONE="+919822041045"

request_code() {
  v SET "otp:send:$PHONE" 0 EX 900 NX > /dev/null   # opens the 15-minute window once; later calls are no-ops
  local n; n=$(v INCR "otp:send:$PHONE")            # INCR keeps the key's TTL
  if [ "$n" -le 3 ]; then echo "request $n: code sent"
  else echo "request $n: refused (429), window resets in $(v TTL "otp:send:$PHONE") s"; fi
}

check_code() {   # check_code <code typed>
  if [ "$(v EXISTS "otp:lock:$PHONE")" = 1 ]; then
    echo "guess $1: refused, phone locked for $(v TTL "otp:lock:$PHONE") s"; return
  fi
  if [ "$1" = "$(v GET "otp:code:$PHONE")" ]; then
    v DEL "otp:code:$PHONE" "otp:fail:$PHONE" > /dev/null; echo "guess $1: correct, code deleted (one use)"; return
  fi
  local f; f=$(v INCR "otp:fail:$PHONE"); v EXPIRE "otp:fail:$PHONE" 900 NX > /dev/null
  if [ "$f" -ge 5 ]; then v SET "otp:lock:$PHONE" 1 EX 900 > /dev/null; echo "guess $1: wrong ($f of 5), phone locked"
  else echo "guess $1: wrong ($f of 5)"; fi
}

echo '# Sends: SET ... EX 900 NX, then INCR'
for _ in 1 2 3 4; do request_code; done
echo '# Guesses: the code is valid for 5 minutes and is stored, never logged'
v SET "otp:code:$PHONE" 481516 EX 300 > /dev/null
for guess in 111111 222222 333333 444444 555555 481516; do check_code "$guess"; done
echo '# What Valkey holds now'
for k in send fail lock code; do echo "otp:$k:$PHONE  type=$(v TYPE "otp:$k:$PHONE")  ttl=$(v TTL "otp:$k:$PHONE")"; done
