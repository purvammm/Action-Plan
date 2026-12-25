#!/usr/bin/env bash
# Creates the rasoi-rush realm with the admin REST API (sandbox admin: admin/admin).
# The import keeps Keycloak's built-in client scopes (basic, profile, roles, ...);
# the two API scopes are added afterwards and attached to the clients that ask for them.
set -uo pipefail
KC="${RR_KEYCLOAK_URL:-http://localhost:8180}"
ADMIN=$(curl -s -d grant_type=password -d client_id=admin-cli -d username=admin -d password=admin \
  "$KC/realms/master/protocol/openid-connect/token" | jq -r .access_token)
api() { curl -s -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' "$@"; }
api -o /dev/null -w 'POST /admin/realms (realm.json): %{http_code}\n' -d @realm.json "$KC/admin/realms"
R="$KC/admin/realms/rasoi-rush"
add_scope() {   # add_scope <scope name> <client id>
  api -o /dev/null -d "{\"name\":\"$1\",\"protocol\":\"openid-connect\",\"attributes\":{\"include.in.token.scope\":\"true\"}}" "$R/client-scopes"
  local sid cid
  sid=$(api "$R/client-scopes" | jq -r --arg n "$1" '.[] | select(.name == $n) | .id')
  cid=$(api "$R/clients?clientId=$2" | jq -r '.[0].id')
  api -o /dev/null -w "default scope $1 for $2: %{http_code}\n" -X PUT "$R/clients/$cid/default-client-scopes/$sid"
}
add_scope orders:read rasoi-web
add_scope inventory:reserve order-service
