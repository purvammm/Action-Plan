#!/usr/bin/env bash
# Two OAuth flows against a real Keycloak: client credentials (service to service)
# and authorisation code with PKCE (a browser app), driven with curl.
set -uo pipefail
KC="${RR_KEYCLOAK_URL:=http://localhost:8180}"   # the sandbox sets it; Compose publishes 8180
export RR_KEYCLOAK_URL
REALM="$KC/realms/rasoi-rush/protocol/openid-connect"
for _ in $(seq 1 120); do curl -sf "$KC/realms/master" > /dev/null && break; sleep 1; done

b64url() { local s="${1//-/+}"; s="${s//_//}"; while (( ${#s} % 4 )); do s="$s="; done; printf '%s' "$s" | base64 -d; }
claims() { b64url "$(cut -d. -f2 <<< "$1")" | jq -c 'if .scope then .scope |= (split(" ") | sort | join(" ")) else . end'; }   # payload, scopes sorted
lifetime() { claims "$1" | jq '.exp - .iat'; }

bash setup-realm.sh

echo
echo '# 1. Client credentials: order-service calls inventory-service as itself'
RESP=$(curl -s -u order-service:order-service-demo-secret -d grant_type=client_credentials "$REALM/token")
jq -c '{token_type, expires_in, scope: (.scope | split(" ") | sort | join(" ")), has_refresh_token: has("refresh_token")}' <<< "$RESP"
AT=$(jq -r .access_token <<< "$RESP")
claims "$AT" | jq -c '{iss, sub, aud, azp, scope, client_id}'
echo "access token lifetime: $(lifetime "$AT") s"
echo 'a public client cannot use this grant:'
curl -s -d grant_type=client_credentials -d client_id=rasoi-web "$REALM/token" | jq -c .

echo
echo '# 2. Authorisation code with PKCE: the rasoi-web app signs Ananya in'
VERIFIER=$(head -c 48 /dev/urandom | base64 | tr '+/' '-_' | tr -d '=\n')   # 64 characters
# code_challenge = BASE64URL(SHA-256(code_verifier)); with openssl: openssl dgst -sha256 -binary | base64 | tr '+/' '-_' | tr -d '='
CHALLENGE=$(printf "$(printf '%s' "$VERIFIER" | sha256sum | cut -c1-64 | sed 's/../\\x&/g')" | base64 | tr '+/' '-_' | tr -d '=\n')
echo "code_verifier: ${#VERIFIER} characters, code_challenge: ${#CHALLENGE} characters (S256)"
JAR=$(mktemp)
AUTHZ="$REALM/auth?client_id=rasoi-web&response_type=code&scope=openid%20orders:read"
AUTHZ="$AUTHZ&redirect_uri=http://localhost:5173/callback&state=st-81f2&nonce=nc-30a9"
AUTHZ="$AUTHZ&code_challenge=$CHALLENGE&code_challenge_method=S256"
authorize() { curl -s -c "$JAR" -b "$JAR" -o /dev/null -w '%{redirect_url}' "$AUTHZ"; }   # prints the redirect
PAGE=$(curl -s -c "$JAR" -b "$JAR" "$AUTHZ")
ACTION=$(grep -o 'id="kc-form-login"[^>]*action="[^"]*"' <<< "$PAGE" | sed 's/.*action="//; s/"$//; s/&amp;/\&/g')
echo "login page served by Keycloak: form posts to .../login-actions/authenticate"
CALLBACK=$(curl -s -c "$JAR" -b "$JAR" -o /dev/null -w '%{redirect_url}' \
  --data-urlencode username=ananya --data-urlencode password=ananya-demo-only "$ACTION")
echo "redirect: ${CALLBACK%%\?*}?$(sed 's/.*?//' <<< "$CALLBACK" | tr '&' '\n' | cut -d= -f1 | paste -sd'&' -)"
CODE=$(sed 's/.*[?&]code=\([^&]*\).*/\1/' <<< "$CALLBACK")
echo 'exchange the code WITHOUT the verifier:'
curl -s -d grant_type=authorization_code -d client_id=rasoi-web -d "code=$CODE" \
  -d redirect_uri=http://localhost:5173/callback "$REALM/token" | jq -c .
echo 'authorise again (the SSO session cookie skips the login form) and send the verifier:'
CALLBACK=$(authorize)
CODE=$(sed 's/.*[?&]code=\([^&]*\).*/\1/' <<< "$CALLBACK")
TOKENS=$(curl -s -d grant_type=authorization_code -d client_id=rasoi-web -d "code=$CODE" \
  -d redirect_uri=http://localhost:5173/callback -d "code_verifier=$VERIFIER" "$REALM/token")
jq -c '{token_type, expires_in, refresh_expires_in, scope: (.scope | split(" ") | sort | join(" ")), tokens: (keys | map(select(endswith("_token"))))}' <<< "$TOKENS"
ID=$(jq -r .id_token <<< "$TOKENS"); AT=$(jq -r .access_token <<< "$TOKENS"); RT=$(jq -r .refresh_token <<< "$TOKENS")
echo 'ID token (for the app: who signed in):'
claims "$ID" | jq -c '{typ, sub, aud, azp, nonce, preferred_username, name}'
echo 'access token (for order-service: what the app may do):'
claims "$AT" | jq -c '{typ, sub, aud, azp, scope, preferred_username, realm_roles: .realm_access.roles}'
echo 'refresh token (for Keycloak only):'
claims "$RT" | jq -c '{typ, aud, azp}'
echo "lifetimes: access $(lifetime "$AT") s, id $(lifetime "$ID") s, refresh $(lifetime "$RT") s"

echo
echo '# 3. Refresh: a new access token without asking Ananya again'
NEW=$(curl -s -d grant_type=refresh_token -d client_id=rasoi-web -d "refresh_token=$RT" "$REALM/token")
jq -c '{token_type, expires_in, new_refresh_token: (.refresh_token != null)}' <<< "$NEW"
claims "$(jq -r .access_token <<< "$NEW")" | jq -c '{aud, scope, preferred_username}'
rm -f "$JAR"
