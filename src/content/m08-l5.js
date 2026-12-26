/* Lesson 8.5 (30 minutes): app sign-in with Amazon Cognito user pools: app clients, managed login, feature plans,
   ID, access and refresh tokens, verifying a JWT step by step, JWT authorizers with audiences and scopes,
   machine-to-machine clients, and identity pools at awareness level. Task m08b. */
COURSE.addLessons('m08', [{
  id: 'm08-l5',
  num: '8.5',
  title: 'App sign-in with Cognito and JWTs',
  minutes: 30,
  label: 'Core',
  prereqs: ['m08-l4', 'm02-l4'],
  exam: ['1.1', '1.2'],
  simple: `An Amazon Cognito user pool is KiranaLoop's directory of store owners: it keeps their usernames and passwords, shows them a sign-in page and, after a successful sign-in, gives the app three tokens. The ID token says who the user is, the access token says what the app may do on their behalf, and the refresh token gets fresh tokens later without asking for the password again. An API trusts a request only after it has checked the token's signature, issuer, audience and expiry, which API Gateway's JWT authorizer can do for you.`,
  analogy: {
    text: `A user pool works like the traders' association at a wholesale market. It checks a trader's documents once, then issues an ID card with a photo (the ID token), a day pass listing the halls the trader may enter (the access token) and a renewal slip kept at home for tomorrow's pass (the refresh token). The guards at each hall do not phone the association: they check the hologram and the date on the card themselves.`,
    limit: `A guard can take a card away on the spot, but a signed token stays valid until its expiry time unless the API also asks Cognito whether it was revoked, which is why access tokens are kept short-lived.`
  },
  how: [
    `### User pools, app clients and sign-in
A {{term:user pool}} is a user directory plus an OpenID Connect (OIDC) and OAuth 2.0 authorisation server in one Region: here \`kl-store-users\` in ap-south-1. It holds users, their attributes (KiranaLoop adds an immutable \`custom:storeId\`), groups, the password policy and MFA, and it can federate sign-in with Google, Apple, SAML or OIDC providers while still issuing its own tokens ({{lesson:m02-l4}}).

An **app client** is the pool's settings for one application: allowed sign-in flows, token lifetimes, scopes and callback URLs. Apps on phones and in browsers are **public clients** with no secret, because anything shipped to a device can be read; servers are **confidential clients** with a secret and may use the **client credentials** grant to get access tokens for themselves.

Users sign in through **managed login**, Cognito's hosted and brandable sign-up, sign-in, MFA and password-reset pages, with the OAuth 2.0 **authorisation code grant and PKCE**, the recommended flow for apps; or through your own screens calling \`InitiateAuth\` with SRP (the password never leaves the device), one-time codes or passkeys. \`USER_PASSWORD_AUTH\` sends the password itself and suits tests, which is why the example uses it from a terminal.

Each pool has a **feature plan**: **Essentials**, the default, adds managed login's branding editor, passkeys, email MFA and refresh token rotation to **Lite**'s basics; **Plus** adds threat protection such as blocking leaked passwords. Prices are per monthly active user (In production, below).`,
    { type: 'table', caption: 'The three user pool tokens', head: ['Token', 'What it proves', 'Claims you check', 'Lifetime', 'Send it to'], rows: [
      ['ID token (JWT)', 'Who the user is', '`iss`, `aud` (the app client ID), `token_use` = `id`, `exp`; plus `sub`, `email`, `custom:storeId`', '1 hour by default; 5 minutes to 1 day', 'Your own app and APIs that need profile claims'],
      ['Access token (JWT)', 'What this client may do for the user (or for itself)', '`iss`, `client_id`, `token_use` = `access`, `exp`, `scope`; plus `sub`, `cognito:groups`', '1 hour by default; 5 minutes to 1 day', 'APIs, which should require scopes'],
      ['Refresh token', 'That the user signed in earlier', 'None: it is encrypted and only Cognito can read it', '30 days by default; 60 minutes to 10 years', 'Cognito only, to get new ID and access tokens']
    ] },
    `### Verifying a JWT
A {{term:JWT}} (JSON Web Token) is three base64url parts, \`header.payload.signature\`. Anyone can decode the first two, and anyone can change them, so an API checks in this order:

1. **Header.** Accept only \`alg\` \`RS256\`; reject \`none\` and HMAC algorithms such as \`HS256\`.
2. **Key.** Find the public key whose \`kid\` matches, in the pool's key set at \`https://cognito-idp.ap-south-1.amazonaws.com/<pool-id>/.well-known/jwks.json\` ({{term:JWKS}}, JSON Web Key Set). Cache the keys and fetch again only for an unknown \`kid\`, which is what a key rotation looks like.
3. **Signature** over \`header.payload\` with that key. Only after this succeeds are the claims trustworthy.
4. **Claims.** \`iss\` is your pool's URL; \`token_use\` is the type you expect; \`aud\` (ID token) or \`client_id\` (access token) is your app client; \`exp\` is in the future, allowing a minute of clock skew; and the \`scope\` includes what the operation needs.
5. **Revocation.** A signed token stays valid until \`exp\`. If a sign-out must take effect at once, keep access tokens short or ask Cognito.

API Gateway's JWT authorizer does steps 1 to 4 on every request and passes the claims to the function; code that verifies tokens itself should use a maintained library (\`aws-jwt-verify\` in Node.js, a JOSE library such as Nimbus JOSE + JWT in Java). And **authorise from the token, never from the request body**: \`kl-place-order\` takes the store from the verified \`custom:storeId\` claim, so nobody can order for another store by editing JSON.`,
    { type: 'diagram', kind: 'sequence', id: 'm08-l5-d1', title: 'Sign-in, then an API call with a JWT', desc: 'Four actors: the store app, the user pool kl-store-users, the HTTP API kl-orders-api with its JWT authorizer, and the function kl-place-order. The store app sends the owner to managed login (authorisation code grant with PKCE) and receives an ID token, an access token and a refresh token. It calls POST /orders with a bearer token. The first time, kl-orders-api fetches the pool\'s public keys from the JWKS URL and caches them for up to two hours; then the JWT authorizer checks the signature, issuer, audience or client ID, expiry and the route\'s scopes, answering 401 for a bad token or 403 for a missing scope without running the function. A valid token lets API Gateway invoke kl-place-order with the claims, including custom:storeId, in the event, and the 201 goes back to the app. Before the tokens expire the app trades the refresh token for new ones.',
      actors: ['Store app', 'kl-store-users', 'kl-orders-api', 'kl-place-order'],
      steps: [
        { from: 0, to: 1, label: 'sign in (code grant + PKCE)' },
        { from: 1, to: 0, label: 'ID, access, refresh tokens', style: 'dashed' },
        { from: 0, to: 2, label: 'POST /orders, bearer token' },
        { from: 2, to: 1, label: 'JWKS (first time, cached)', style: 'dotted' },
        { note: 'JWT authorizer: signature, iss, aud or client_id, exp, scopes (else 401 or 403)', at: 2 },
        { from: 2, to: 3, label: 'event with claims' },
        { from: 3, to: 2, label: '201', style: 'dashed' },
        { from: 2, to: 0, label: '201', style: 'dashed' },
        { from: 0, to: 1, label: 'refresh token, new tokens' }
      ] },
    `### Identity pools, for awareness
User pools authenticate people to **your** APIs. An {{term:identity pool}} exchanges a token (from a user pool, Google or SAML, or none for guests) for **temporary AWS credentials** through STS, with an IAM role per group, so an app can call AWS services such as S3 directly. KiranaLoop uploads invoices with presigned URLs ({{lesson:m06-l5}}), so it needs no identity pool.`
  ],
  examples: [
    {
      title: 'Sign in a store owner, verify the tokens yourself, then let API Gateway do it',
      intro: `All three tabs run in one AWS Emulator, which issues real RS256-signed tokens and serves the pool's key set. The first tab creates \`kl-store-users\` and signs in the owner of ST-PUN-0042. The second verifies the tokens with nothing but the Python standard library, so you can see every check. The third puts a JWT authorizer on \`kl-orders-api\` (a hidden setup step recreated the API and the stand-in function from lesson 8.4). The password is demo data: never type a real one on a command line, where the shell history keeps it.`,
      tabs: [
        { label: 'Sign in (AWS CLI)', lang: 'bash', code: `# 1. The user pool: admins create users (no self sign-up), with an immutable custom attribute for the store
POOL_ID=$(aws cognito-idp create-user-pool --pool-name kl-store-users --admin-create-user-config AllowAdminCreateUserOnly=true --schema Name=storeId,AttributeDataType=String,Mutable=false --user-pool-tags project=kiranaloop,lab=m08,owner=purvam,expires=2027-01-31 --query UserPool.Id --output text)
aws cognito-idp describe-user-pool --user-pool-id "$POOL_ID" --query 'UserPool.{plan:UserPoolTier,passwordMinLength:Policies.PasswordPolicy.MinimumLength,customAttribute:SchemaAttributes[?Name==\`custom:storeId\`].Name | [0]}' --output json
aws cognito-idp create-resource-server --user-pool-id "$POOL_ID" --identifier kl-orders --name 'KiranaLoop orders API' --scopes ScopeName=read,ScopeDescription='Read orders' ScopeName=write,ScopeDescription='Place orders' --query 'ResourceServer.Scopes[].ScopeName' --output text

# 2. A public app client for the store app: no secret, 60-minute tokens, 30-day refresh tokens
CLIENT_ID=$(aws cognito-idp create-user-pool-client --user-pool-id "$POOL_ID" --client-name kl-store-app --explicit-auth-flows ALLOW_USER_SRP_AUTH ALLOW_USER_PASSWORD_AUTH ALLOW_REFRESH_TOKEN_AUTH --access-token-validity 60 --id-token-validity 60 --refresh-token-validity 30 --token-validity-units AccessToken=minutes,IdToken=minutes,RefreshToken=days --prevent-user-existence-errors ENABLED --query UserPoolClient.ClientId --output text)
printf '{"poolId":"%s","clientId":"%s"}\\n' "$POOL_ID" "$CLIENT_ID" > pool.json

# 3. The store owner, created by KiranaLoop's onboarding team
aws cognito-idp admin-create-user --user-pool-id "$POOL_ID" --username owner-st-pun-0042 --user-attributes Name=email,Value=owner.st-pun-0042@example.com Name=email_verified,Value=true Name=custom:storeId,Value=ST-PUN-0042 --message-action SUPPRESS --query User.UserStatus --output text
aws cognito-idp admin-set-user-password --user-pool-id "$POOL_ID" --username owner-st-pun-0042 --password 'Kirana#Loop2026' --permanent

# 4. Sign in (a terminal test; apps use managed login or SRP) and look inside the ID token
aws cognito-idp initiate-auth --client-id "$CLIENT_ID" --auth-flow USER_PASSWORD_AUTH --auth-parameters 'USERNAME=owner-st-pun-0042,PASSWORD=Kirana#Loop2026' > tokens.json
jq '.AuthenticationResult | {TokenType, ExpiresIn, idToken: (.IdToken | length), accessToken: (.AccessToken | length), refreshToken: (.RefreshToken | length)}' tokens.json
jq -r .AuthenticationResult.IdToken tokens.json | cut -d. -f1,2 | tr . '\\n' | python3 -c "import sys, base64, json; [print(json.dumps(json.loads(base64.urlsafe_b64decode(p + '=' * (-len(p) % 4))))) for p in sys.stdin.read().split()]"

# 5. Refresh without the password, and a wrong password
aws cognito-idp initiate-auth --client-id "$CLIENT_ID" --auth-flow REFRESH_TOKEN_AUTH --auth-parameters "REFRESH_TOKEN=$(jq -r .AuthenticationResult.RefreshToken tokens.json)" --query 'AuthenticationResult.{expiresIn:ExpiresIn,newIdToken:(IdToken != null),newRefreshToken:(RefreshToken != null)}' --output json
aws cognito-idp initiate-auth --client-id "$CLIENT_ID" --auth-flow USER_PASSWORD_AUTH --auth-parameters 'USERNAME=owner-st-pun-0042,PASSWORD=not-my-password'`, run: { id: 'm08-l5-sign-in', env: 'emulator', transcript: true, expectExit: 'nonzero' } },
        { label: 'verify_jwt.py', lang: 'python', code: `"""Verify Cognito tokens the way an API must: signature first, then claims. Standard library only, so every
step is visible; a real service uses a maintained library (aws-jwt-verify, Nimbus JOSE + JWT) for the same checks."""
import base64, hashlib, hmac, json, os, ssl, time, urllib.request

POOL = json.load(open("pool.json"))            # written by the sign-in step: pool and app client IDs
REGION, POOL_ID, CLIENT_ID = "ap-south-1", POOL["poolId"], POOL["clientId"]
ISSUER = f"https://cognito-idp.{REGION}.amazonaws.com/{POOL_ID}"
JWKS_URL = f"{ISSUER}/.well-known/jwks.json"
if os.environ.get("AWS_ENDPOINT_URL"):         # AWS Emulator serves the key set on its own endpoint
    JWKS_URL = f"{os.environ['AWS_ENDPOINT_URL']}/{POOL_ID}/.well-known/jwks.json"
TLS = ssl.create_default_context(cafile=os.environ.get("AWS_CA_BUNDLE"))
SHA256_DIGEST_INFO = bytes.fromhex("3031300d060960864801650304020105000420")  # RFC 8017, section 9.2
_keys = {}                                     # cache: kid -> (n, e); refresh only on an unknown kid


def b64url(part):
    return base64.urlsafe_b64decode(part + "=" * (-len(part) % 4))


def public_key(kid):
    if kid not in _keys:
        with urllib.request.urlopen(JWKS_URL, context=TLS, timeout=2) as resp:
            for k in json.load(resp)["keys"]:
                _keys[k["kid"]] = (int.from_bytes(b64url(k["n"]), "big"), int.from_bytes(b64url(k["e"]), "big"))
    if kid not in _keys:
        raise ValueError("unknown kid: not signed by this user pool")
    return _keys[kid]


def rs256_ok(signed, signature, n, e):
    """RSASSA-PKCS1-v1_5 with SHA-256: undo the signature with the public key, compare with the expected block."""
    size = (n.bit_length() + 7) // 8
    if len(signature) != size:
        return False
    block = pow(int.from_bytes(signature, "big"), e, n).to_bytes(size, "big")
    t = SHA256_DIGEST_INFO + hashlib.sha256(signed).digest()
    return hmac.compare_digest(block, b"\\x00\\x01" + b"\\xff" * (size - len(t) - 3) + b"\\x00" + t)


def verify(token, token_use, now=None, leeway=60):
    head_b64, body_b64, sig_b64 = token.split(".")
    header = json.loads(b64url(head_b64))
    if header.get("alg") != "RS256":                                  # 1. never trust alg "none" or HS256
        raise ValueError(f"alg {header.get('alg')} not allowed")
    n, e = public_key(header["kid"])                                   # 2. the user pool's key for this kid
    if not rs256_ok(f"{head_b64}.{body_b64}".encode(), b64url(sig_b64), n, e):
        raise ValueError("bad signature: token was changed or not issued by this pool")
    claims = json.loads(b64url(body_b64))                              # 3. only now read the claims
    now = time.time() if now is None else now
    if claims.get("iss") != ISSUER:
        raise ValueError("wrong issuer")
    if claims.get("token_use") != token_use:
        raise ValueError(f"token_use is {claims.get('token_use')}, expected {token_use}")
    audience = claims.get("aud") if token_use == "id" else claims.get("client_id")
    if audience != CLIENT_ID:
        raise ValueError("issued to another app client")
    if claims["exp"] <= now - leeway:
        raise ValueError("expired")
    return claims


tokens = json.load(open("tokens.json"))["AuthenticationResult"]
id_token, access_token = tokens["IdToken"], tokens["AccessToken"]
claims = verify(id_token, "id")
print("ID token accepted:", {k: claims[k] for k in ("cognito:username", "custom:storeId", "token_use")},
      f"valid for {claims['exp'] - claims['iat']} s")
claims = verify(access_token, "access")
print("Access token accepted: client_id matches, scope =", claims["scope"])

h, b, s = id_token.split(".")
forged = json.loads(b64url(b)); forged["custom:storeId"] = "ST-HYD-0001"
tests = {
    "payload edited (storeId changed)": (h + "." + base64.urlsafe_b64encode(json.dumps(forged).encode()).decode().rstrip("=") + "." + s, "id", None),
    "access token where an ID token is required": (access_token, "id", None),
    "the same ID token two hours later": (id_token, "id", claims["iat"] + 7200),
    "alg changed to none": (base64.urlsafe_b64encode(b'{"alg":"none"}').decode().rstrip("=") + "." + b + ".", "id", None),
}
for name, (tok, use, at) in tests.items():
    try:
        verify(tok, use, now=at)
        print(f"{name}: ACCEPTED (bug!)")
    except ValueError as err:
        print(f"{name}: rejected, {err}")
print("public keys fetched once and cached:", len(_keys))`, run: { id: 'm08-l5-verify', env: 'python', emulator: true, filename: 'verify_jwt.py' } },
        { label: 'JWT authorizer (AWS CLI)', lang: 'bash', code: `# The API and function from lesson 8.4, and the pool and app client from the first tab
API_ID=$(aws apigatewayv2 get-apis --query "Items[?Name=='kl-orders-api'].ApiId | [0]" --output text)
POOL_ID=$(aws cognito-idp list-user-pools --max-results 20 --query "UserPools[?Name=='kl-store-users'].Id | [0]" --output text)
STORE_APP=$(aws cognito-idp list-user-pool-clients --user-pool-id "$POOL_ID" --query "UserPoolClients[?ClientName=='kl-store-app'].ClientId | [0]" --output text)

# A JWT authorizer that trusts tokens from kl-store-users issued to the store app
AUTH_ID=$(aws apigatewayv2 create-authorizer --api-id "$API_ID" --name kl-store-app --authorizer-type JWT --identity-source '$request.header.Authorization' --jwt-configuration "Audience=$STORE_APP,Issuer=https://cognito-idp.ap-south-1.amazonaws.com/$POOL_ID" --query AuthorizerId --output text)
POST_ID=$(aws apigatewayv2 get-routes --api-id "$API_ID" --query "Items[?RouteKey=='POST /orders'].RouteId | [0]" --output text)
GET_ID=$(aws apigatewayv2 get-routes --api-id "$API_ID" --query "Items[?RouteKey=='GET /orders/{id}'].RouteId | [0]" --output text)
aws apigatewayv2 update-route --api-id "$API_ID" --route-id "$POST_ID" --authorization-type JWT --authorizer-id "$AUTH_ID" --query '[RouteKey,AuthorizationType]' --output text
aws apigatewayv2 update-route --api-id "$API_ID" --route-id "$GET_ID" --authorization-type JWT --authorizer-id "$AUTH_ID" --authorization-scopes kl-orders/read --query '[RouteKey,AuthorizationScopes[0]]' --output text

# The owner's tokens from the sign-in step, and a copy of the ID token with the store ID edited
ID_TOKEN=$(jq -r .AuthenticationResult.IdToken tokens.json)
ACCESS_TOKEN=$(jq -r .AuthenticationResult.AccessToken tokens.json)
FORGED=$(echo "$ID_TOKEN" | python3 -c "import sys, base64, json; h, p, s = sys.stdin.read().strip().split('.'); c = json.loads(base64.urlsafe_b64decode(p + '=' * (-len(p) % 4))); c['custom:storeId'] = 'ST-HYD-0001'; print(h + '.' + base64.urlsafe_b64encode(json.dumps(c).encode()).decode().rstrip('=') + '.' + s)")
EP=$(aws apigatewayv2 get-api --api-id "$API_ID" --query ApiEndpoint --output text)
kcurl() { curl -sS --cacert "$AWS_CA_BUNDLE" -w '  HTTP %{http_code}\\n' "$@"; }
kcurl -X POST "$EP/orders" -H 'Idempotency-Key: 3c6e0b8a-0187-4f61-a2d5-1b9d2e7c4f10' -d '{"items":[{"productId":"PR-ATTA-5KG","qty":4}]}'
kcurl -X POST "$EP/orders" -H "Authorization: Bearer $ID_TOKEN" -H 'Idempotency-Key: 3c6e0b8a-0187-4f61-a2d5-1b9d2e7c4f10' -d '{"items":[{"productId":"PR-ATTA-5KG","qty":4}]}'
kcurl -X POST "$EP/orders" -H "Authorization: Bearer $FORGED" -d '{}'
kcurl "$EP/orders/ORD-2026-000187" -H "Authorization: Bearer $ACCESS_TOKEN"
kcurl "$EP/orders/ORD-2026-000187" -H "Authorization: Bearer $ID_TOKEN"`, run: { id: 'm08-l5-jwt-authorizer', env: 'emulator', transcript: true, setup: `cat > place_order.py <<'PY'
import json


def handler(event, context):
    jwt = (event["requestContext"].get("authorizer") or {}).get("jwt", {})
    claims = {k: v for k, v in jwt.get("claims", {}).items() if k in ("token_use", "custom:storeId", "scope")}
    status = 201 if event["requestContext"]["http"]["method"] == "POST" else 200
    return {"statusCode": status, "body": json.dumps({"route": event["routeKey"], "claims": claims})}
PY
python3 -m zipfile -c place_order.zip place_order.py
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
ROLE_ARN=$(aws iam create-role --role-name kl-place-order-role --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}' --query Role.Arn --output text)
FN_ARN=$(aws lambda create-function --function-name kl-place-order --runtime python3.15 --handler place_order.handler --role "$ROLE_ARN" --zip-file fileb://place_order.zip --timeout 10 --query FunctionArn --output text)
aws lambda wait function-active-v2 --function-name kl-place-order
API_ID=$(aws apigatewayv2 create-api --name kl-orders-api --protocol-type HTTP --query ApiId --output text)
INT_ID=$(aws apigatewayv2 create-integration --api-id "$API_ID" --integration-type AWS_PROXY --integration-uri "$FN_ARN" --payload-format-version 2.0 --timeout-in-millis 29000 --query IntegrationId --output text)
aws apigatewayv2 create-route --api-id "$API_ID" --route-key 'POST /orders' --target "integrations/$INT_ID" > /dev/null
aws apigatewayv2 create-route --api-id "$API_ID" --route-key 'GET /orders/{id}' --target "integrations/$INT_ID" > /dev/null
aws apigatewayv2 create-stage --api-id "$API_ID" --stage-name '$default' --auto-deploy > /dev/null
aws lambda add-permission --function-name kl-place-order --statement-id kl-orders-api --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn "arn:aws:execute-api:ap-south-1:$ACCOUNT:$API_ID/*" > /dev/null` } }
      ],
      after: `What to notice:

- **The pool** got the Essentials plan by default; the app client has no secret (a public client); the user stayed \`FORCE_CHANGE_PASSWORD\` until an administrator set a permanent password.
- **Inside the ID token**: \`iss\` is the pool's AWS issuer URL, \`aud\` the app client, \`token_use\` \`id\`, \`exp\` = \`iat\` + 3,600, and \`custom:storeId\`; the header names the signing key (\`kid\`). Anyone holding a token can read all this, so claims must never contain secrets. The refresh returned new tokens but no new refresh token, because rotation is off for this client.
- **The verifier** accepted both real tokens and rejected the edited payload (the signature no longer matched), an access token offered as an ID token, the token two hours later, and \`alg: none\`. It fetched the pool's two keys once (one signs ID tokens, the other access tokens).
- **API Gateway** decided the same way without code: no token 401; the owner's ID token 201, with \`custom:storeId\` in the claims the function received; the edited token 401.
- **Scopes**: \`GET /orders/{id}\` requires \`kl-orders/read\`. The access token from this terminal sign-in carries only \`aws.cognito.signin.user.admin\`, and the ID token has no scopes at all, so both got 403: valid token, not allowed. An app that signs in through managed login asks for \`kl-orders/read\` and receives it in the access token; a partner's server gets it through the client credentials grant.`
    }
  ],
  tryIt: [
    { type: 'fill', prompt: `An API receives an access token from the store app. After verifying the signature it must check that \`iss\` is the user pool URL, that \`token_use\` is ___, that the ___ claim equals the store app's client ID, and that ___ is in the future.`, answers: [['access'], ['client_id', 'client id', 'clientid'], ['exp', 'the exp claim', 'expiry', 'exp claim']], explain: `Access tokens carry \`client_id\` and, normally, no \`aud\`; ID tokens carry \`aud\`. That is why API Gateway's JWT authorizer checks \`client_id\` when \`aud\` is absent. \`exp\` is a Unix time; allow about a minute of clock skew.` },
    { type: 'predict', prompt: `\`GET /distributor/orders\` on an HTTP API has a JWT authorizer whose audience is the distributor client, and the route requires the scope \`kl-orders/read\`. DS-HYD-0007's server sends a valid, unexpired access token from that client whose \`scope\` claim is \`kl-orders/write\`. What does it get?`, options: [
      { text: '403 Forbidden: the token is valid but lacks the required scope', correct: true, why: 'Signature, issuer, audience and expiry pass, so this is not a 401; the route requires at least one of its scopes, and kl-orders/write is not kl-orders/read.' },
      { text: '401 Unauthorized, because the scope is wrong', correct: false, why: '401 means the token itself failed: missing, malformed, expired, untrusted or for another audience.' },
      { text: '200 OK, because write implies read', correct: false, why: 'Scopes are plain strings to API Gateway; there is no hierarchy between them.' },
      { text: 'The function runs and must check the scope itself', correct: false, why: 'API Gateway checks route scopes before invoking the integration.' }
    ] },
    { type: 'open', prompt: `A teammate proposes this design for the store app: "After sign-in, the app sends the ID token to \`POST /orders\` and the body includes \`storeId\`, which \`kl-place-order\` uses to write the order. Tokens last one day so that owners rarely sign in again." List the problems and what you would change, in four to six sentences.`, checklist: [
      'The store ID must come from the verified token (custom:storeId), not from the body, or an owner can order for another store',
      'APIs should receive access tokens and require scopes on routes; ID tokens are for the app and carry no scopes',
      'A one-day access or ID token cannot be withdrawn quickly; keep them short (5 to 60 minutes) and use the refresh token for long sessions',
      'Turn on refresh token rotation, and store tokens securely on the device',
      'Mentions managed login with the code grant and PKCE, or SRP, rather than sending passwords'
    ], model: `Three problems. First, \`storeId\` in the body is attacker-controlled: any signed-in owner could order for ST-HYD-0001, so \`kl-place-order\` must take the store from the verified \`custom:storeId\` claim (or reject a body that disagrees with it). Second, the API should receive the **access token**, with the route requiring a scope such as \`kl-orders/write\` that the app obtains through managed login (authorisation code grant with PKCE); ID tokens describe the user to the app and carry no scopes. Third, a one-day token cannot be withdrawn, so a stolen phone keeps working all day: keep access and ID tokens at 15 to 60 minutes, let a 30-day refresh token carry the session, turn on refresh token rotation, and revoke the refresh token when the owner signs out or reports the phone lost.` }
  ],
  mistakes: [
    { mistake: `Decoding the JWT payload and trusting its claims without checking the signature ("it is base64, the user cannot change it").`, fix: `Anyone can edit and re-encode a payload. Verify the signature against the pool's JWKS first, then \`iss\`, \`token_use\`, \`aud\` or \`client_id\`, and \`exp\`, or let API Gateway's JWT authorizer do it.` },
    { mistake: `Accepting ID tokens on every route because "they are JWTs too", with no scopes configured.`, fix: `AWS recommends requiring scopes on API routes unless you need ID tokens: there is no standard way to tell an access token from an ID token by the signature alone. Use access tokens with resource-server scopes, and separate authorizers or audiences per client.` },
    { mistake: `Giving the store app a client secret, or using one app client for the app, the web shop and partners.`, fix: `A secret in a mobile app or a browser is public. Use public clients without secrets for apps, a confidential client per server-side caller, and one client per application so that lifetimes, scopes and revocation can differ.` }
  ],
  production: `**Cost.** KiranaLoop's 20,000 store owners are monthly active users. On Essentials the first 10,000 are free each month and the rest cost {{cost:cognito.essentials.mau * 10000}} a month; on Lite they would cost {{cost:cognito.lite.mau * 10000}}, and on Plus, which has no free users, all 20,000 cost {{cost:cognito.plus.mau * 20000}}. SMS for MFA and verification is billed separately through Amazon SNS (prefer passkeys or authenticator apps), and partners' client-credentials token requests are billed too: cache each token until shortly before it expires.

**Security.** Protect account recovery (verified email or phone) as carefully as the password, turn on \`PreventUserExistenceErrors\` so sign-in errors do not reveal which usernames exist, keep tokens out of logs and URLs, and keep access tokens short. Consider Plus when stolen passwords are a real risk for a large user base.

**Operations.** A user pool lives in one Region; plan ap-south-2 in Module 13 (multi-Region replication is a paid add-on). User pool API operations have per-category request-rate quotas, so onboard 20,000 store owners with an import job, not a loop of \`admin-create-user\` calls.`,
  deeper: `### Why RS256 and the JWKS matter
Cognito signs with RSA private keys that never leave the service and publishes the public halves, so any API can verify a token offline, without a secret and without calling Cognito; that is why API Gateway's check adds almost no latency. An HMAC-signed token (HS256) would need the same secret on every verifier, and a verifier that believes the header's \`alg\` can be tricked into accepting \`none\`, the attack the example tested.

### Custom claims, groups and sessions
\`custom:storeId\` appears only in the ID token. To put tenant data or extra scopes into access tokens, use a pre token generation Lambda trigger (Essentials and Plus; access-token customisation has its own charge), or put users in groups, which appear as \`cognito:groups\` in both tokens. Essentials and Plus also add session management (list and revoke a user's sessions), step-up authentication and token exchange for calls between your own services.`,
  interview: {
    answer: `I use a Cognito user pool as the identity provider: store owners sign in through managed login with the authorisation code grant and PKCE, and the app receives ID, access and refresh tokens. The app sends the access token to the API, where a JWT authorizer checks the signature against the pool's published keys, the issuer, the app client, the expiry and the route's scopes before any code runs. The function then authorises from claims, for example taking the store ID from the token rather than the request body. Tokens stay short-lived, around an hour, and the refresh token, with rotation on, keeps the session going. Partners use separate confidential clients with the client credentials grant.`,
    followups: [
      { q: 'What is the difference between a user pool and an identity pool?', a: 'A user pool authenticates users and issues JWTs for your own applications and APIs. An identity pool exchanges a token from a user pool or another provider (or none, for guests) for temporary AWS credentials through STS, so an app can call AWS services such as S3 directly with an IAM role.' },
      { q: 'A user signs out. Can their access token still be used?', a: 'Yes, until it expires, if APIs only verify it offline. Revoking the refresh token stops new tokens; for immediate effect keep access tokens short (for example 15 minutes) or have sensitive operations check with Cognito.' }
    ]
  },
  recall: {
    line: 'User pool = directory + OIDC issuer; app client per app (public, no secret, or confidential with client credentials). ID token: who (aud). Access token: what (client_id, scope). Refresh token: new tokens, 30 days default. Verify: alg RS256, kid in JWKS, signature, then iss, token_use, aud/client_id, exp, scope. Identity pool: tokens to AWS credentials.',
    cards: [
      { front: 'ID token versus access token in Cognito: which claims identify the app client, and which token should an API require?', back: 'The ID token has aud = app client ID; the access token has client_id (and scope). APIs should require access tokens with scopes; ID tokens describe the user to the app.' },
      { front: 'Default lifetimes of Cognito tokens?', back: 'ID and access tokens 1 hour (5 minutes to 1 day); refresh token 30 days (60 minutes to 10 years).' },
      { front: 'In what order do you verify a JWT?', back: 'Algorithm (RS256 only), find the key by kid in the JWKS, verify the signature, then the claims: iss, token_use, aud or client_id, exp (with a little leeway), scope.' }
    ]
  },
  quick: [
    { id: 'm08-l5-q1', type: 'single', stem: 'A mobile app must let users upload photos straight into an S3 bucket with their own AWS credentials scoped by an IAM role, without a backend in between. Which Cognito feature provides those credentials?', options: [
      { text: 'An identity pool, which exchanges the user pool token for temporary AWS credentials', correct: true, why: 'Identity pools call STS for the app and return short-lived credentials for an IAM role chosen by group or rule.' },
      { text: 'The user pool access token, sent to S3 as a bearer token', correct: false, why: 'S3 does not accept Cognito JWTs; it needs SigV4-signed requests with AWS credentials (or a presigned URL).' },
      { text: 'A user pool app client secret', correct: false, why: 'A client secret authenticates the app client to Cognito; it is not an AWS credential, and it must never be shipped in a mobile app.' },
      { text: 'Managed login with a custom domain', correct: false, why: 'Managed login signs the user in and returns user pool tokens, not AWS credentials.' }
    ] },
    { id: 'm08-l5-q2', type: 'multi', stem: 'Which checks must an API make on a Cognito ID token before trusting its claims? (Choose three.)', options: [
      { text: 'The signature is valid for the public key with the token\'s kid from the pool\'s JWKS', correct: true, why: 'Without the signature check every other claim could be forged.' },
      { text: 'The aud claim equals the app client ID', correct: true, why: 'A valid token issued to another app client must not be accepted.' },
      { text: 'The exp claim is in the future (allowing a little clock skew)', correct: true, why: 'Expired tokens must be rejected.' },
      { text: 'The token is the same length as the last one received', correct: false, why: 'Token sizes change with claims and features; length says nothing about validity.' },
      { text: 'Cognito confirms the user exists, through AdminGetUser, on every request', correct: false, why: 'Tokens are designed to be verified offline; a call per request adds latency and hits Cognito\'s rate quotas.' }
    ] },
    { id: 'm08-l5-q3', type: 'short', stem: 'By default, how long is a Cognito user pool refresh token valid, in days?', accept: ['30', '30 days', 're:^30\\s*(d|days?)?$'], explain: 'Refresh tokens default to 30 days and can be set from 60 minutes to 10 years per app client. ID and access tokens default to 1 hour.' }
  ],
  refs: [
    { title: 'Verifying JSON web tokens (Amazon Cognito Developer Guide)', url: 'https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-tokens-verifying-a-jwt.html' },
    { title: 'User pool feature plans (Amazon Cognito Developer Guide)', url: 'https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-sign-in-feature-plans.html' },
    { title: 'Control access to HTTP APIs with JWT authorizers (API Gateway Developer Guide)', url: 'https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html' }
  ]
}]);
