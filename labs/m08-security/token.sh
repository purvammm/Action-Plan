#!/usr/bin/env bash
# token.sh: prints an access token from the lab's Keycloak (realm rasoi-rush), so you can call the
# services by hand. The tokens are local, live five minutes, and belong to throwaway users; still,
# never paste a token into a website or a chat, and never log one.
#
#   ./token.sh ananya              the rasoi-web app signs ananya in (authorisation code with PKCE)
#   ./token.sh rohan               the same for rohan (or meera)
#   ./token.sh catalogue-admin     the catalogue back office (client credentials)
#   ./token.sh --claims rohan      the token's payload (claims) instead of the token
#
# Keycloak: KEYCLOAK_URL, default http://localhost:8180. Needs curl, and openssl or sha256sum/shasum.
set -euo pipefail

claims=false
if [ "${1:-}" = "--claims" ]; then claims=true; shift; fi
who="${1:-}"
kc="${KEYCLOAK_URL:-http://localhost:8180}"
oidc="$kc/realms/rasoi-rush/protocol/openid-connect"
jar="$(mktemp "${TMPDIR:-/tmp}/token.XXXXXX")"
trap 'rm -f "$jar"' EXIT

json_field() { sed -n "s/.*\"$1\":\"\([^\"]*\)\".*/\1/p" | head -n 1; }
s256() { # BASE64URL(SHA-256(text)), the PKCE code challenge
  local hex
  if command -v openssl >/dev/null 2>&1; then
    printf '%s' "$1" | openssl dgst -sha256 -binary | openssl base64 -A | tr '+/' '-_' | tr -d '='
    return
  fi
  if command -v sha256sum >/dev/null 2>&1; then hex="$(printf '%s' "$1" | sha256sum | cut -c1-64)"
  else hex="$(printf '%s' "$1" | shasum -a 256 | cut -c1-64)"; fi
  # shellcheck disable=SC2059
  printf "$(printf '%s' "$hex" | sed 's/../\\x&/g')" | base64 | tr -d '\n=' | tr '+/' '-_'
}

case "$who" in
  ananya | rohan | meera)
    # 1. Like the web shop: a code verifier, its S256 challenge, and a redirect to Keycloak's login page.
    verifier="$(head -c 48 /dev/urandom | base64 | tr '+/' '-_' | tr -d '=\n')"
    authz="$oidc/auth?client_id=rasoi-web&response_type=code&scope=openid&redirect_uri=http://localhost:5173/callback"
    authz="$authz&state=token-sh&code_challenge=$(s256 "$verifier")&code_challenge_method=S256"
    action="$(curl -s -c "$jar" -b "$jar" "$authz" | tr -d '\n' |
      sed -n 's/.*id="kc-form-login"[^>]*action="\([^"]*\)".*/\1/p' | sed 's/&amp;/\&/g')"
    [ -n "$action" ] || { echo "no login page from $kc (is Keycloak up, with the rasoi-rush realm?)" >&2; exit 1; }
    # 2. Like the user: post the login form. Keycloak redirects to the app's callback with a code.
    callback="$(curl -s -c "$jar" -b "$jar" -o /dev/null -w '%{redirect_url}' \
      --data-urlencode "username=$who" --data-urlencode "password=$who-local-only" "$action")"
    code="$(printf '%s' "$callback" | sed -n 's/.*[?&]code=\([^&]*\).*/\1/p')"
    [ -n "$code" ] || { echo "login failed: $callback" >&2; exit 1; }
    # 3. Like the app: exchange the code, proving with the verifier that it started this flow.
    token="$(curl -s -d grant_type=authorization_code -d client_id=rasoi-web -d "code=$code" \
      -d redirect_uri=http://localhost:5173/callback -d "code_verifier=$verifier" "$oidc/token" | json_field access_token)"
    ;;
  catalogue-admin)
    token="$(curl -s -u catalogue-admin:catalogue-admin-local-only -d grant_type=client_credentials "$oidc/token" |
      json_field access_token)"
    ;;
  *)
    echo "usage: ./token.sh [--claims] ananya|rohan|meera|catalogue-admin" >&2
    exit 2
    ;;
esac
[ -n "$token" ] || { echo "no token from $oidc/token" >&2; exit 1; }

if [ "$claims" = "true" ]; then
  payload="$(printf '%s' "$token" | cut -d. -f2 | tr '_-' '/+')"
  while [ $(( ${#payload} % 4 )) -ne 0 ]; do payload="$payload="; done
  printf '%s' "$payload" | base64 -d
  echo
else
  echo "$token"
fi
