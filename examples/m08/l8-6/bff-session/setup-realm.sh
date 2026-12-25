#!/usr/bin/env bash
# Creates the rasoi-rush realm (admin REST API, sandbox admin admin/admin), adds the orders:read
# scope to rasoi-bff, and, given a port, points the client's redirect URI at the running BFF.
set -uo pipefail
KC="${RR_KEYCLOAK_URL:-http://localhost:8180}"
ADMIN=$(curl -s -d grant_type=password -d client_id=admin-cli -d username=admin -d password=admin \
  "$KC/realms/master/protocol/openid-connect/token" | jq -r .access_token)
api() { curl -s -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' "$@"; }
R="$KC/admin/realms/rasoi-rush"
if [ "${1:-}" = "--redirect-port" ]; then
  cid=$(api "$R/clients?clientId=rasoi-bff" | jq -r '.[0].id')
  api "$R/clients/$cid" | jq --arg u "http://localhost:$2/login/oauth2/code/keycloak" '.redirectUris = [$u]' |
    api -o /dev/null -w 'rasoi-bff redirect URI updated: %{http_code}\n' -X PUT -d @- "$R/clients/$cid"
  exit 0
fi
api -o /dev/null -w 'POST /admin/realms (realm.json): %{http_code}\n' -d @realm.json "$KC/admin/realms"
api -o /dev/null -d '{"name":"orders:read","protocol":"openid-connect","attributes":{"include.in.token.scope":"true"}}' "$R/client-scopes"
sid=$(api "$R/client-scopes" | jq -r '.[] | select(.name == "orders:read") | .id')
cid=$(api "$R/clients?clientId=rasoi-bff" | jq -r '.[0].id')
api -o /dev/null -w 'optional scope orders:read for rasoi-bff: %{http_code}\n' -X PUT "$R/clients/$cid/optional-client-scopes/$sid"
