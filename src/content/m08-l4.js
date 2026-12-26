/* Lesson 8.4: API Gateway. HTTP APIs versus REST APIs (features and cost), stages and deployments,
   throttling at three levels and usage plans, IAM, JWT and Lambda authorizers, request validation, CORS,
   and Lambda function URLs. Task m08b. */
COURSE.addLessons('m08', [{
  id: 'm08-l4',
  num: '8.4',
  title: 'API Gateway',
  minutes: 60,
  label: 'Core',
  prereqs: ['m08-l1', 'm08-l3', 'm04-l5'],
  exam: ['2.1', '1.2', '1.1', '4.2'],
  simple: `Amazon API Gateway is a managed front door for your functions and services. It gives an API an HTTPS address, sends each request to the right code, checks who is calling, slows down clients that send too much and records what happened. HTTP APIs are the lean, cheaper kind; REST APIs cost more and add API keys with per-client quotas, request checking, caching and AWS WAF. A Lambda function URL is an even simpler door that leads to one function.`,
  analogy: {
    text: `Think of the reception desk at a wholesale market in Pune. The receptionist reads which counter you want and sends you there (routing), checks your trader's card (authorisation), lets only so many people through each minute (throttling) and writes every visit in a register (logs). The basic desk is the HTTP API. The full desk is the REST API: it also issues monthly passes with a visit limit for each trader (usage plans and API keys) and sends you back if your order form is incomplete (validation). A function URL is a side door straight into one shop, with only a lock on it.`,
    limit: `A receptionist can make a judgement call; API Gateway applies only the rules you configure, and its rate limits are targets applied on a best-effort basis, not exact counts.`
  },
  how: [
    `### What API Gateway does with one request
{{term:Amazon API Gateway}} is a managed, Regional service. A request to \`https://{api-id}.execute-api.ap-south-1.amazonaws.com\` (or to your own domain with an ACM certificate) passes these gates:

1. **Route.** An {{term:HTTP API}} route is a method and a path, such as \`POST /orders\` or \`GET /orders/{id}\`. The most specific route wins: an exact match, then a greedy path such as \`ANY /{proxy+}\`, then \`$default\`. No match returns 404 \`{"message":"Not Found"}\`. A {{term:REST API}} matches a tree of resources (\`/orders/{id}\`) and a method on each.
2. **Throttling.** Too many requests get 429 Too Many Requests.
3. **Authorisation.** No or bad credentials get 401; valid credentials without permission get 403.
4. **Validation** (REST APIs only). A malformed request gets 400.
5. **Integration.** API Gateway calls the backend and waits: at most 30 seconds for an HTTP API, 29 seconds by default for a REST API. No answer in time means 504.

A rejected request never reaches your function, so a flood of unauthorised calls costs no Lambda time. The exact order of gates 2 to 4 differs a little between the two API types; this list is a simplification.

An **integration** is what a route calls. The Lambda proxy integration passes the whole HTTP request to a function as one event: payload format 2.0 for HTTP APIs (header names in lower case), 1.0 for REST APIs. Other integrations are a public HTTP endpoint, a private ALB, NLB or Cloud Map service through a VPC link, or an AWS service action called directly, such as Step Functions \`StartExecution\` or SQS \`SendMessage\`, which saves a function that would only forward the request.`,
    { type: 'diagram', kind: 'sequence', id: 'm08-l4-d1', title: 'POST /orders through kl-orders-api', desc: 'Four actors from left to right: the store app, the HTTP API kl-orders-api, the Lambda function kl-place-order and the DynamoDB table kl-orders. The store app sends POST /orders with a bearer token and an Idempotency-Key header. Inside kl-orders-api three gates run before any code: the route must match (otherwise 404), the request must be within the throttling limits (otherwise 429) and the authorizer must accept the token (otherwise 401 for a bad or missing token, 403 for a valid token without permission). Only then does API Gateway invoke kl-place-order with a payload format 2.0 event, waiting at most 30 seconds. The function makes a conditional write to kl-orders and returns 201 with the order, which API Gateway passes back to the app; if the function takes longer than the integration timeout, the app gets 504 instead.',
      actors: ['Store app', 'kl-orders-api', 'kl-place-order', 'kl-orders'],
      steps: [
        { from: 0, to: 1, label: 'POST /orders, token, key' },
        { note: 'route (else 404), throttle (else 429), authorizer (else 401 or 403)', at: 1 },
        { from: 1, to: 2, label: 'event, payload 2.0' },
        { note: 'API Gateway waits at most 30 s', at: 1 },
        { from: 2, to: 3, label: 'conditional PutItem' },
        { from: 3, to: 2, label: 'ok', style: 'dashed' },
        { from: 2, to: 1, label: '201 + order', style: 'dashed' },
        { from: 1, to: 0, label: '201, or 504 at 30 s', style: 'dashed' }
      ] },
    `### HTTP API or REST API
Both are Regional, accept payloads up to 10 MB and integrate with Lambda, HTTP backends and AWS services. The rows below are where they differ (Mumbai prices for the first pricing tier).`,
    { type: 'table', caption: 'HTTP APIs and REST APIs compared', head: ['Feature', 'HTTP API', 'REST API'], rows: [
      ['Price per request', '{{price:apigw.http.million}}, metered in 512 KB chunks', '{{price:apigw.rest.million}}'],
      ['Endpoint types', 'Regional', 'Regional, edge-optimised (through CloudFront), private (interface VPC endpoint only)'],
      ['Authorisation', 'IAM, JWT authorizer, Lambda authorizer (simple yes or no, or an IAM policy)', 'IAM, Cognito user pool authorizer, JWT authorizer (since 17 November 2026), Lambda authorizer (TOKEN or REQUEST), resource policies'],
      ['API keys, usage plans, per-client throttling and quotas', 'No', 'Yes'],
      ['Request validation', 'No: validate in your code', 'JSON Schema models and required parameters, checked before the integration'],
      ['AWS WAF', 'Not supported: put CloudFront with a web ACL in front ({{lesson:m04-l5}})', 'Attach a Regional web ACL to the stage'],
      ['Caching', 'No', 'Per stage, billed per hour by cache size; TTL 300 s by default, up to 3,600 s'],
      ['Body transformation', 'Parameter mapping only', 'Mapping templates'],
      ['Integration timeout', '50 ms to 30 s; the maximum cannot be raised', '50 ms to 29 s; Regional and private APIs can request more, which may lower the account throttle quota'],
      ['Deployment', 'Automatic: the `$default` stage with auto-deploy', 'Explicit deployments to named stages, canary releases'],
      ['Also REST only', 'None', 'Response streaming, mock integrations, X-Ray tracing, execution logs, custom gateway responses']
    ] },
    `The decision rule: **start with an HTTP API**, at less than a third of the price, and choose a REST API only when you need something from its column: per-client keys and quotas, validation in the gateway, WAF on the API itself, caching, a private API or response streaming.

### Stages and deployments
A **stage** is a deployed version of the API with its own path, settings and variables. HTTP APIs usually have one stage, \`$default\`, with no path prefix (\`/orders\`) and auto-deploy, so every change goes live at once. A REST API never changes in place: \`create-deployment\` takes a snapshot and points a stage such as \`prod\` at it (\`/prod/orders\`), and a canary can send a percentage of traffic to a new deployment first. **Stage variables** pass per-stage values, such as the Lambda alias to call, to the integration.

### Throttling at three levels
API Gateway uses a token bucket: the **rate** is the steady number of requests a second, the **burst** is the size of the bucket that absorbs a short spike. The strictest applicable limit wins:

- **Account, per Region:** 10,000 requests a second with a burst of 5,000, shared by every HTTP, REST and WebSocket API in the account. Some Regions start lower, including Hyderabad (ap-south-2) at 2,500 and 1,250: plan the Module 13 recovery Region's quota before a drill. Raise it through {{term:Service Quotas}}.
- **Stage and route** (or method, for REST): your own limits, for example 50 a second on \`POST /orders\` so that one runaway client cannot take the whole account quota.
- **Per client** (REST only): a {{term:usage plan}} gives each API key a rate, a burst and a quota per day, week or month.

All three are targets applied on a best-effort basis, and AWS advises against relying on usage plans to control cost or block access: an API key identifies a client, it does not authenticate one. Clients retry 429s with backoff and jitter ({{lesson:m08-l3}}). Lambda's concurrency quota is a separate limit behind the API ({{lesson:m08-l1}}): 10,000 requests a second at 200 ms each need 2,000 concurrent executions, twice the default.

### Who may call: the authorizers
- **IAM** (\`AWS_IAM\`): the caller signs the request with {{term:SigV4}} and needs \`execute-api:Invoke\` on the route. Right for AWS workloads and staff tools, such as KiranaLoop's operations dashboard role.
- **JWT authorizer:** API Gateway itself checks a token from an OpenID Connect or OAuth 2.0 issuer, such as the Cognito user pool \`kl-store-users\`: the signature against the issuer's public keys (cached for up to two hours), the issuer, the audience (\`aud\`, or \`client_id\` when there is no \`aud\`), the expiry and the route's scopes. No code and no extra charge. Lesson 8.5 builds it.
- **Cognito user pool authorizer** (REST): accepts tokens from any app client of the listed user pools.
- **{{term:Lambda authorizer}}:** your function decides from headers, query strings or context: for credentials that are not JWTs, such as a distributor's older shared key, or rules that need a lookup. HTTP APIs accept a simple \`{"isAuthorized": true, "context": {…}}\`; REST APIs expect an IAM policy. Cache the decision with a TTL, or every request pays for a second invocation. A missing identity source gets 401 without the function running; a failing or malformed authorizer gives 500.
- REST APIs can also have a **resource policy** that allows only certain source IP ranges, VPC endpoints or accounts.

### Validation and CORS
In a REST API, a **request validator** with a JSON Schema **model** rejects a malformed body with 400 \`Invalid request body\`, and a missing required header or query string with 400 \`Missing required request parameters\`, before your function runs. With an HTTP API, validate in the function (Powertools for AWS Lambda has a validation utility, {{lesson:m08-l2}}).

Browsers stop JavaScript on \`https://shop.kiranaloop.example\` from reading another origin's responses unless that API allows it: {{term:CORS}} (cross-origin resource sharing). Before a \`POST\` with an \`Authorization\` header the browser sends a **preflight** \`OPTIONS\` request and checks the \`Access-Control-Allow-*\` headers. An HTTP API with a CORS configuration answers preflights itself (no route needed), adds the headers to every response and ignores CORS headers from the integration; a REST API needs an \`OPTIONS\` method and the headers in every response, errors included. \`curl\` ignores CORS, so it is not access control.

### Lambda function URLs
A {{term:function URL}} gives one function (or alias) its own HTTPS endpoint, \`https://<url-id>.lambda-url.ap-south-1.on.aws\`, at no charge beyond Lambda's, with a payload 2.0 event. Its auth type is \`AWS_IAM\` (SigV4-signed requests only) or \`NONE\` (public: your code authenticates, for example by checking a payment gateway's signature). Since October 2025 the resource policy must allow both \`lambda:InvokeFunctionUrl\` and \`lambda:InvokeFunction\` (with the \`lambda:InvokedViaFunctionUrl\` condition), or every call gets 403, even with \`NONE\`. Invoke mode \`BUFFERED\` returns up to 6 MB; \`RESPONSE_STREAM\` streams up to 200 MB from Node.js managed runtimes or a custom runtime. There is no custom domain or WAF (put CloudFront in front), no authorizer, no throttling beyond reserved concurrency and no private access. KiranaLoop uses one for the mock UPI gateway's payment callbacks; for whole web applications, Lambda Web Functions are the newer option ({{lesson:m08-l6}}).`,
    { type: 'diagram', id: 'm08-l4-d2', title: 'Three front doors into the KiranaLoop order platform', desc: 'Three callers on the left, each with its own entry point in ap-south-1. Store owners use the store app, which calls the HTTP API kl-orders-api with a Cognito token; that API applies a JWT authorizer, CORS for the web shop and route throttling, and invokes the Lambda function kl-place-order with payload format 2.0. Distributor systems such as DS-HYD-0007 call the REST API kl-partner-api with an x-api-key header; that API applies usage plans, request validation and AWS WAF, and invokes kl-partner-orders with payload format 1.0. The mock UPI gateway posts signed payment callbacks to the function URL of kl-upi-webhook, whose auth type is NONE, so the function checks the signature itself. All three functions read and write the DynamoDB table kl-orders.', w: 4, h: 3,
      groups: [ { label: 'ap-south-1 (Mumbai)', from: [1, 0], to: [3, 2], kind: 'region' } ],
      nodes: [
        { id: 'app', label: 'Store app', sub: 'kl-store-users token', icon: 'phone', at: [0, 0] },
        { id: 'dist', label: 'Distributor system', sub: 'DS-HYD-0007', icon: 'server', at: [0, 1] },
        { id: 'upi', label: 'Mock UPI gateway', sub: 'signed callbacks', icon: 'internet', at: [0, 2] },
        { id: 'http', label: 'HTTP API kl-orders-api', sub: 'JWT, CORS, route limits', icon: 'api', at: [1, 0], tone: 'accent' },
        { id: 'rest', label: 'REST API kl-partner-api', sub: 'usage plans, validation, WAF', icon: 'api', at: [1, 1] },
        { id: 'url', label: 'Function URL', sub: 'auth type NONE', icon: 'endpoint', at: [1, 2] },
        { id: 'place', label: 'kl-place-order', sub: 'Lambda', icon: 'function', at: [2, 0] },
        { id: 'partner', label: 'kl-partner-orders', sub: 'Lambda', icon: 'function', at: [2, 1] },
        { id: 'hook', label: 'kl-upi-webhook', sub: 'checks the signature', icon: 'function', at: [2, 2] },
        { id: 'table', label: 'kl-orders', sub: 'DynamoDB', icon: 'table', at: [3, 1] }
      ],
      edges: [
        { from: 'app', to: 'http', label: 'HTTPS' }, { from: 'dist', to: 'rest', label: 'x-api-key' }, { from: 'upi', to: 'url', label: 'POST' },
        { from: 'http', to: 'place', label: '2.0' }, { from: 'rest', to: 'partner', label: '1.0' }, { from: 'url', to: 'hook', label: '2.0' },
        { from: 'place', to: 'table' }, { from: 'partner', to: 'table' }, { from: 'hook', to: 'table' }
      ] }
  ],
  examples: [
    {
      title: 'kl-orders-api: routes, CORS, IAM and a Lambda authorizer',
      intro: `This builds the HTTP API in AWS Emulator with a Python stand-in for \`kl-place-order\` (the lab builds the Java 25 function) that echoes what API Gateway passed in. Four routes show four kinds of access: two open routes for now (lesson 8.5 adds the JWT authorizer), an IAM route for the operations dashboard and a Lambda authorizer for distributors that still send a shared key. Before you run it, predict the status code of each \`curl\` call.`,
      tabs: [
        { label: 'place_order.py', lang: 'python', file: 'place_order.py', code: `"""Stand-in for kl-place-order (the lab builds the Java 25 version). It echoes what API Gateway passed in."""
import json


def caller(authorizer):
    """What the authorizer proved: an IAM principal, a Lambda authorizer's context or JWT claims."""
    if not authorizer:
        return None
    if "iam" in authorizer:
        return {"iam": authorizer["iam"].get("userArn")}
    if "lambda" in authorizer:
        return {"lambda": authorizer["lambda"]}
    claims = authorizer.get("jwt", {}).get("claims", {})
    return {"jwt": {k: claims[k] for k in ("token_use", "custom:storeId", "scope") if k in claims}}


def handler(event, context):
    headers = {k.lower(): v for k, v in (event.get("headers") or {}).items()}
    if event.get("version") == "2.0":              # HTTP API or function URL: payload format 2.0
        method = event["requestContext"]["http"]["method"]
        route = event.get("routeKey")
        who = caller(event["requestContext"].get("authorizer"))
    else:                                          # REST API: payload format 1.0
        method = event["httpMethod"]
        route = f"{method} {event['resource']}"
        who = {"apiKey": "present"} if event["requestContext"]["identity"].get("apiKeyId") else None
    seen = {"route": route, "path": event.get("pathParameters"), "idempotencyKey": headers.get("idempotency-key"), "caller": who}
    return {"statusCode": 201 if method == "POST" else 200,
            "headers": {"Content-Type": "application/json"}, "body": json.dumps(seen)}` },
        { label: 'distributor_authz.py', lang: 'python', file: 'distributor_authz.py', code: `"""kl-distributor-authz: a Lambda authorizer (HTTP API, simple responses) for distributor systems that
still send a shared key, which a JWT authorizer cannot check."""
import hashlib
import hmac

# SHA-256 of each distributor's key, never the key itself. A real authorizer reads these from DynamoDB.
KEY_HASHES = {"DS-HYD-0007": "641b2006a41f43aaa2711e812adbbe87f232ddff30a8099f9b77cb93f3c1ea3d"}


def handler(event, context):
    headers = event.get("headers") or {}
    distributor = headers.get("x-distributor-id", "")
    presented = hashlib.sha256(headers.get("x-distributor-key", "").encode()).hexdigest()
    expected = KEY_HASHES.get(distributor)
    allowed = expected is not None and hmac.compare_digest(presented, expected)
    return {"isAuthorized": allowed, "context": {"distributorId": distributor if allowed else ""}}` },
        { label: 'AWS CLI', lang: 'bash', code: `ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
python3 -m zipfile -c place_order.zip place_order.py
python3 -m zipfile -c distributor_authz.zip distributor_authz.py
ROLE_ARN=$(aws iam create-role --role-name kl-place-order-role --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}' --query Role.Arn --output text)
aws iam attach-role-policy --role-name kl-place-order-role --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
FN_ARN=$(aws lambda create-function --function-name kl-place-order --runtime python3.15 --handler place_order.handler --role "$ROLE_ARN" --zip-file fileb://place_order.zip --timeout 10 --tags project=kiranaloop,lab=m08,owner=purvam,expires=2027-01-31 --query FunctionArn --output text)
AUTHZ_ARN=$(aws lambda create-function --function-name kl-distributor-authz --runtime python3.15 --handler distributor_authz.handler --role "$ROLE_ARN" --zip-file fileb://distributor_authz.zip --timeout 3 --tags project=kiranaloop,lab=m08,owner=purvam,expires=2027-01-31 --query FunctionArn --output text)
aws lambda wait function-active-v2 --function-name kl-place-order
aws lambda wait function-active-v2 --function-name kl-distributor-authz

# The API, with CORS for the web shop and one Lambda proxy integration (29 s, below the 30 s maximum)
API_ID=$(aws apigatewayv2 create-api --name kl-orders-api --protocol-type HTTP --cors-configuration 'AllowOrigins=https://shop.kiranaloop.example,AllowMethods=GET,POST,AllowHeaders=authorization,content-type,idempotency-key,MaxAge=600' --tags project=kiranaloop,lab=m08,owner=purvam,expires=2027-01-31 --query ApiId --output text)
INT_ID=$(aws apigatewayv2 create-integration --api-id "$API_ID" --integration-type AWS_PROXY --integration-uri "$FN_ARN" --payload-format-version 2.0 --timeout-in-millis 29000 --query IntegrationId --output text)
aws apigatewayv2 create-integration --api-id "$API_ID" --integration-type AWS_PROXY --integration-uri "$FN_ARN" --payload-format-version 2.0 --timeout-in-millis 40000 --query IntegrationId --output text
AUTHZ_ID=$(aws apigatewayv2 create-authorizer --api-id "$API_ID" --name kl-distributor-key --authorizer-type REQUEST --authorizer-uri "arn:aws:apigateway:ap-south-1:lambda:path/2015-03-31/functions/$AUTHZ_ARN/invocations" --identity-source '$request.header.x-distributor-id' '$request.header.x-distributor-key' --authorizer-payload-format-version 2.0 --enable-simple-responses --authorizer-result-ttl-in-seconds 300 --query AuthorizerId --output text)

# Four routes: two open for now, one for AWS principals, one behind the Lambda authorizer
for ROUTE in 'POST /orders' 'GET /orders/{id}'; do aws apigatewayv2 create-route --api-id "$API_ID" --route-key "$ROUTE" --target "integrations/$INT_ID" --query '[RouteKey,AuthorizationType]' --output text; done
aws apigatewayv2 create-route --api-id "$API_ID" --route-key 'GET /internal/orders' --target "integrations/$INT_ID" --authorization-type AWS_IAM --query '[RouteKey,AuthorizationType]' --output text
aws apigatewayv2 create-route --api-id "$API_ID" --route-key 'GET /distributor/orders' --target "integrations/$INT_ID" --authorization-type CUSTOM --authorizer-id "$AUTHZ_ID" --query '[RouteKey,AuthorizationType]' --output text

# One auto-deployed stage with default and per-route throttling targets
aws apigatewayv2 create-stage --api-id "$API_ID" --stage-name '$default' --auto-deploy --default-route-settings ThrottlingRateLimit=100,ThrottlingBurstLimit=200 --route-settings '{"POST /orders":{"ThrottlingRateLimit":50,"ThrottlingBurstLimit":100}}' --query '{stage:StageName,default:DefaultRouteSettings.ThrottlingRateLimit,postOrders:RouteSettings.*.ThrottlingRateLimit}' --output json

# API Gateway may invoke both functions, from this API only
aws lambda add-permission --function-name kl-place-order --statement-id kl-orders-api --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn "arn:aws:execute-api:ap-south-1:$ACCOUNT:$API_ID/*" > /dev/null
aws lambda add-permission --function-name kl-distributor-authz --statement-id kl-orders-api-authz --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn "arn:aws:execute-api:ap-south-1:$ACCOUNT:$API_ID/authorizers/$AUTHZ_ID" > /dev/null

# Requests. AWS Emulator signs its endpoints with its own CA; against AWS, drop --cacert.
EP=$(aws apigatewayv2 get-api --api-id "$API_ID" --query ApiEndpoint --output text)
kcurl() { curl -sS --cacert "$AWS_CA_BUNDLE" -w '  HTTP %{http_code}\\n' "$@"; }
kcurl -X POST "$EP/orders" -H 'Idempotency-Key: 9f1c7a52-0187-4d2e-9b55-6f2f6b0a1c3d' -d '{"storeId":"ST-PUN-0042"}'
kcurl "$EP/orders/ORD-2026-000187"
kcurl -X DELETE "$EP/orders/ORD-2026-000187"
curl -sS -i --cacert "$AWS_CA_BUNDLE" -X OPTIONS "$EP/orders" -H 'Origin: https://shop.kiranaloop.example' -H 'Access-Control-Request-Method: POST' -H 'Access-Control-Request-Headers: authorization,idempotency-key' | grep -iE '^(HTTP|access-control)'
kcurl "$EP/internal/orders"
eval "$(aws configure export-credentials --format env)"
kcurl --aws-sigv4 'aws:amz:ap-south-1:execute-api' --user "$AWS_ACCESS_KEY_ID:$AWS_SECRET_ACCESS_KEY" \${AWS_SESSION_TOKEN:+-H "x-amz-security-token: $AWS_SESSION_TOKEN"} "$EP/internal/orders"
kcurl "$EP/distributor/orders" -H 'x-distributor-id: DS-HYD-0007' -H 'x-distributor-key: demo-key-hyd-0007'
kcurl "$EP/distributor/orders" -H 'x-distributor-id: DS-HYD-0007' -H 'x-distributor-key: guessed-key'
kcurl "$EP/distributor/orders" -H 'x-distributor-id: DS-HYD-0007'`, run: { id: 'm08-l4-http-api', env: 'emulator', transcript: true, timeout: 240 } }
      ],
      after: `What to notice:

- **The 40-second integration was refused**: HTTP API integrations stop at 30,000 ms, and no quota request changes that. Keep the function timeout below the integration timeout (10 s against 29 s here, the budget from {{lesson:m08-l3}}), or the client gets 504 while the function carries on writing.
- **Routing.** \`POST /orders\` matched exactly; \`GET /orders/ORD-2026-000187\` matched \`GET /orders/{id}\`, and the function received the ID in \`pathParameters\` and the header as \`idempotency-key\`, in lower case, as payload 2.0 always delivers headers. \`DELETE\` matched no route, so API Gateway answered 404 itself.
- **CORS.** The preflight got 204 with the allowed origin, methods and headers, although no \`OPTIONS\` route exists: the CORS configuration answers it.
- **IAM.** The unsigned call got 403. The signed call reached the function, which saw the caller's ARN. AWS Emulator checks the signature but does not evaluate IAM policies; in AWS the caller also needs \`execute-api:Invoke\` on \`arn:aws:execute-api:ap-south-1:<account>:<api-id>/$default/GET/internal/orders\`.
- **Lambda authorizer.** The right key returned 200 with \`distributorId\` in the authorizer context; a wrong key got 403 (the function said no); a missing header got 401 without the authorizer running at all.
- **Throttling** was stored on the stage (100 a second by default, 50 on \`POST /orders\`), but AWS Emulator does not enforce it: in AWS a client above the target receives 429.`
    },
    {
      title: 'What only a REST API does, and a function URL for webhooks',
      intro: `This continues in the same emulator and work folder. The first tab builds \`kl-partner-api\`, a REST API for distributors, with a JSON Schema model, a validator, a required \`Idempotency-Key\` header and two usage plans: a standard plan for DS-HYD-0007 and a trial plan, with a quota of two requests a day, for a new distributor, DS-PUN-0003. The second tab gives a webhook function a public function URL and shows the two permissions it needs.`,
      tabs: [
        { label: 'order-schema.json', lang: 'json', file: 'order-schema.json', code: `{
  "$schema": "http://json-schema.org/draft-04/schema#",
  "title": "PartnerOrder",
  "type": "object",
  "required": ["storeId", "items"],
  "properties": {
    "storeId": { "type": "string", "pattern": "^ST-[A-Z]{3}-[0-9]{4}$" },
    "items": {
      "type": "array", "minItems": 1, "maxItems": 50,
      "items": {
        "type": "object", "required": ["productId", "qty"],
        "properties": { "productId": { "type": "string" }, "qty": { "type": "integer", "minimum": 1 } }
      }
    }
  }
}` },
        { label: 'REST API (AWS CLI)', lang: 'bash', code: `ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
ROLE_ARN=$(aws iam get-role --role-name kl-place-order-role --query Role.Arn --output text)
FN_ARN=$(aws lambda create-function --function-name kl-partner-orders --runtime python3.15 --handler place_order.handler --role "$ROLE_ARN" --zip-file fileb://place_order.zip --timeout 10 --query FunctionArn --output text)
aws lambda wait function-active-v2 --function-name kl-partner-orders

# Resources and a POST method that needs an API key, a valid body and the Idempotency-Key header
REST_ID=$(aws apigateway create-rest-api --name kl-partner-api --endpoint-configuration types=REGIONAL --tags project=kiranaloop,lab=m08,owner=purvam,expires=2027-01-31 --query id --output text)
ROOT_ID=$(aws apigateway get-resources --rest-api-id "$REST_ID" --query "items[?path=='/'].id" --output text)
RES_ID=$(aws apigateway create-resource --rest-api-id "$REST_ID" --parent-id "$ROOT_ID" --path-part orders --query id --output text)
aws apigateway create-model --rest-api-id "$REST_ID" --name PartnerOrder --content-type application/json --schema file://order-schema.json --query name --output text
VALIDATOR_ID=$(aws apigateway create-request-validator --rest-api-id "$REST_ID" --name body-and-headers --validate-request-body --validate-request-parameters --query id --output text)
aws apigateway put-method --rest-api-id "$REST_ID" --resource-id "$RES_ID" --http-method POST --authorization-type NONE --api-key-required --request-validator-id "$VALIDATOR_ID" --request-models application/json=PartnerOrder --request-parameters method.request.header.Idempotency-Key=true --query '{method:httpMethod,apiKeyRequired:apiKeyRequired}' --output json
aws apigateway put-integration --rest-api-id "$REST_ID" --resource-id "$RES_ID" --http-method POST --type AWS_PROXY --integration-http-method POST --uri "arn:aws:apigateway:ap-south-1:lambda:path/2015-03-31/functions/$FN_ARN/invocations" --timeout-in-millis 29000 --query '[type,timeoutInMillis]' --output text
aws lambda add-permission --function-name kl-partner-orders --statement-id kl-partner-api --action lambda:InvokeFunction --principal apigateway.amazonaws.com --source-arn "arn:aws:execute-api:ap-south-1:$ACCOUNT:$REST_ID/*/POST/orders" > /dev/null
aws apigateway create-deployment --rest-api-id "$REST_ID" --stage-name prod --description 'partner API v1' --query description --output text

# Two usage plans: standard for DS-HYD-0007, a 2-a-day trial for DS-PUN-0003
STD_PLAN=$(aws apigateway create-usage-plan --name kl-partner-standard --throttle burstLimit=100,rateLimit=50 --quota limit=100000,period=MONTH --api-stages apiId=$REST_ID,stage=prod --query id --output text)
TRIAL_PLAN=$(aws apigateway create-usage-plan --name kl-partner-trial --throttle burstLimit=2,rateLimit=1 --quota limit=2,period=DAY --api-stages apiId=$REST_ID,stage=prod --query id --output text)
KEY_HYD=$(aws apigateway create-api-key --name DS-HYD-0007 --enabled --query id --output text)
KEY_PUN=$(aws apigateway create-api-key --name DS-PUN-0003 --enabled --query id --output text)
aws apigateway create-usage-plan-key --usage-plan-id "$STD_PLAN" --key-id "$KEY_HYD" --key-type API_KEY --query name --output text
aws apigateway create-usage-plan-key --usage-plan-id "$TRIAL_PLAN" --key-id "$KEY_PUN" --key-type API_KEY --query name --output text
HYD=$(aws apigateway get-api-key --api-key "$KEY_HYD" --include-value --query value --output text)
PUN=$(aws apigateway get-api-key --api-key "$KEY_PUN" --include-value --query value --output text)

# AWS URL: https://$REST_ID.execute-api.ap-south-1.amazonaws.com/prod/orders. AWS Emulator routes by Host header.
order() { curl -sS --cacert "$AWS_CA_BUNDLE" -w '  HTTP %{http_code}\\n' -X POST "$AWS_ENDPOINT_URL/prod/orders" -H "Host: $REST_ID.execute-api.ap-south-1.amazonaws.com" -H 'Content-Type: application/json' "$@"; }
GOOD='{"storeId":"ST-PUN-0042","items":[{"productId":"PR-ATTA-5KG","qty":4}]}'
order -H 'Idempotency-Key: a1' -d "$GOOD"
order -H "x-api-key: $HYD" -H 'Idempotency-Key: a2' -d '{"storeId":"PUNE-42","items":[]}'
order -H "x-api-key: $HYD" -d "$GOOD"
order -H "x-api-key: $HYD" -H 'Idempotency-Key: a3' -d "$GOOD"
for N in 1 2 3; do order -H "x-api-key: $PUN" -H "Idempotency-Key: p$N" -d "$GOOD"; done`, run: { id: 'm08-l4-rest-api', env: 'emulator', transcript: true, timeout: 240 } },
        { label: 'Function URL (AWS CLI)', lang: 'bash', code: `ROLE_ARN=$(aws iam get-role --role-name kl-place-order-role --query Role.Arn --output text)
aws lambda create-function --function-name kl-upi-webhook --runtime python3.15 --handler place_order.handler --role "$ROLE_ARN" --zip-file fileb://place_order.zip --timeout 10 --query FunctionName --output text
aws lambda wait function-active-v2 --function-name kl-upi-webhook
URL=$(aws lambda create-function-url-config --function-name kl-upi-webhook --auth-type NONE --invoke-mode BUFFERED --query FunctionUrl --output text)
aws lambda get-function-url-config --function-name kl-upi-webhook --query '{auth:AuthType,mode:InvokeMode}' --output json

# Permission 1 of 2: anyone may call the URL. On its own this is not enough.
aws lambda add-permission --function-name kl-upi-webhook --statement-id url-public --action lambda:InvokeFunctionUrl --principal '*' --function-url-auth-type NONE > /dev/null
curl -sS --cacert "$AWS_CA_BUNDLE" -w '  HTTP %{http_code}\\n' -X POST "\${URL}upi/callback" -d '{"orderId":"ORD-2026-000187","status":"SUCCESS"}'

# Permission 2 of 2: lambda:InvokeFunction, but only through the function URL
aws lambda add-permission --function-name kl-upi-webhook --statement-id url-invoke --action lambda:InvokeFunction --principal '*' --invoked-via-function-url --query Statement --output text
curl -sS --cacert "$AWS_CA_BUNDLE" -w '  HTTP %{http_code}\\n' -X POST "\${URL}upi/callback" -d '{"orderId":"ORD-2026-000187","status":"SUCCESS"}'`, run: { id: 'm08-l4-function-url', env: 'emulator', transcript: true } }
      ],
      after: `What to notice:

- **Without a key** the REST API answered 403 \`Forbidden\` before anything else.
- **Validation** happened in the gateway: the body broke the model (\`storeId\` pattern, empty \`items\`), so 400 \`Invalid request body\`; the request without \`Idempotency-Key\` got 400 \`Missing required request parameters\`. The function never ran for either. With an HTTP API, both checks would be your code's job.
- **The payload format** for a REST proxy integration is 1.0: the stand-in built the route from \`httpMethod\` and \`resource\` and found the API key ID in \`requestContext.identity\`.
- **Usage plans.** DS-PUN-0003's trial plan allows two requests a day: the third got 429 \`Limit Exceeded\`. AWS treats quotas and throttles as best-effort targets, so use them to share capacity fairly between clients, and use authorisation, WAF and AWS Budgets for security and cost.
- **The function URL** returned 403 with a link to the documentation while only \`lambda:InvokeFunctionUrl\` was granted. Once \`lambda:InvokeFunction\` was added with the \`lambda:InvokedViaFunctionUrl\` condition (shown in the statement), the call reached the function, which saw a payload 2.0 event with the route \`$default\` and answered 201 to the POST. AWS Emulator enforces this rule, which applies to function URLs created since October 2025. With auth type \`NONE\` the URL is public, so \`kl-upi-webhook\` must verify the gateway's signature before it trusts a callback.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `\`kl-orders-api\` has three routes: \`GET /orders/{id}\`, \`ANY /{proxy+}\` and \`$default\`. Which route receives \`GET /orders/ORD-2026-000187/lines\`?`, options: [
      { text: '`ANY /{proxy+}`', correct: true, why: '`{id}` matches exactly one path segment, so `GET /orders/{id}` does not match two segments after /orders. The greedy `{proxy+}` route matches any path and has priority over `$default`.' },
      { text: '`GET /orders/{id}`, with id = ORD-2026-000187/lines', correct: false, why: 'A path variable without + never spans a slash. Only a greedy variable such as `{proxy+}` does.' },
      { text: '`$default`', correct: false, why: '`$default` catches only what no other route matches, and `ANY /{proxy+}` matches this request.' },
      { text: 'None: API Gateway returns 404', correct: false, why: 'It would, if the greedy route and `$default` did not exist.' }
    ] },
    { type: 'command', prompt: `The festival sale starts tomorrow. Write the AWS CLI command that sets \`POST /orders\` on the \`$default\` stage of \`kl-orders-api\` (its ID is in \`$API_ID\`) to a target of 200 requests a second with a burst of 400.`, accept: [
      're:^aws apigatewayv2 update-stage (?=.*--api-id \\S+(\\s|$))(?=.*--stage-name \\\\?\\$default(\\s|$))(?=.*--route-settings \\{post ?/orders:\\{(throttlingratelimit:200,throttlingburstlimit:400|throttlingburstlimit:400,throttlingratelimit:200)\\}\\}(\\s|$)).*$'
    ], model: `aws apigatewayv2 update-stage --api-id "$API_ID" --stage-name '$default' --route-settings '{"POST /orders":{"ThrottlingRateLimit":200,"ThrottlingBurstLimit":400}}'`, explain: `Route settings override the stage's default route settings for one route. Quote \`$default\` in single quotes so the shell does not expand it. The limits cannot exceed the account's Regional quota (10,000 a second, burst 5,000 by default), and Lambda behind the route needs the concurrency too: 200 requests a second at 120 ms is 24 concurrent executions.` },
    { type: 'open', prompt: `A logistics partner, KL Express Freight, will call KiranaLoop to fetch delivery slots and post proof-of-delivery photos (up to 8 MB each). They want a contract: 20 requests a second, 500,000 calls a month, malformed requests rejected with clear errors, and the security team wants AWS WAF managed rules in front. Choose the API type and the authorisation method, and say what you would do about the photos. Write four to six sentences.`, checklist: [
      'Chooses a REST API, because usage plans with API keys, request validation and a directly attached WAF web ACL are REST features',
      'Uses a usage plan (rate 20, a monthly quota of 500,000) to meter the partner, not to authenticate it',
      'Authenticates with something stronger than the API key: IAM with a role the partner assumes, a JWT authorizer with Cognito client credentials, or mutual TLS',
      'Keeps 8 MB photos out of API Gateway and Lambda: returns a presigned S3 upload URL instead ({{lesson:m06-l5}})',
      'Mentions that usage plan limits are best-effort targets, so budgets and alarms still watch the cost'
    ], model: `A **REST API**: the contract needs per-client throttling and a quota (a usage plan with a rate of 20 a second and a monthly quota of 500,000 on KL Express Freight's API key), request validation with a JSON Schema model, and a Regional WAF web ACL attached to the \`prod\` stage, none of which an HTTP API offers. The API key only identifies the partner for metering; authentication is a **JWT authorizer** fed by a Cognito user pool app client that uses the client-credentials grant (or IAM with a role the partner assumes, if they run on AWS). Photos do not travel through the API: \`POST /deliveries/{id}/photo\` returns a short-lived presigned S3 PUT URL limited to that key and content type, so 8 MB uploads cost no API Gateway or Lambda time and stay under every payload limit. Usage plan limits are best-effort, so an AWS Budgets alert and a CloudWatch alarm on the partner's request count back them up.` }
  ],
  mistakes: [
    { mistake: `Treating an API key as authentication ("only partners with a key can call us").`, fix: `API keys travel in a header, get logged and copied, and a key in one usage plan opens every API in that plan. Authenticate with IAM, a JWT or a Lambda authorizer; use keys only to meter clients in usage plans.` },
    { mistake: `Creating the integration and the route but not the Lambda permission, then seeing 500 Internal Server Error on every call.`, fix: `Add \`lambda:InvokeFunction\` for \`apigateway.amazonaws.com\` with a \`--source-arn\` scoped to the API (and a separate one for each Lambda authorizer). The console adds it for you; the CLI, CloudFormation and CDK need it written down.` },
    { mistake: `Giving the function a 60-second timeout behind an HTTP API.`, fix: `The client gets 504 after 30 seconds while the function keeps running and may still write the order; a retry then creates a duplicate unless the \`Idempotency-Key\` is honoured. Keep the function timeout below the integration timeout, and move long work to an asynchronous flow that returns 202 and a status URL ({{lesson:m08-l3}}).` },
    { mistake: `Protecting the \`$default\` route of an HTTP API with an authorizer and finding that browsers fail every CORS preflight.`, fix: `Preflight \`OPTIONS\` requests carry no token, so the authorizer rejects them. Configure CORS on the API and add an \`OPTIONS /{proxy+}\` route without authorisation, which has priority over \`$default\`.` },
    { mistake: `Choosing a REST API for every new API "in case we need the features", or an HTTP API and then discovering the security team requires WAF on it.`, fix: `Decide from the requirement list: HTTP API by default at less than a third of the price; REST API when you need usage plans, validation, direct WAF, caching, a private endpoint or streaming. Or keep the HTTP API and put CloudFront with WAF in front.` }
  ],
  production: `### Cost
At 6 million requests a month the HTTP API costs about {{cost:apigw.http.million * 6}} and a REST API {{cost:apigw.rest.million * 6}}. Optional extras add up: a REST API cache is billed for every hour it exists, and access logs pay CloudWatch Logs ingestion at {{price:cloudwatch.logs.ingest.gb}}, so set a log retention period.

### Logs and metrics
Turn on access logging for every stage with a JSON format that includes \`$context.requestId\`, \`$context.routeKey\`, \`$context.status\`, \`$context.integrationLatency\`, \`$context.authorizer.error\` and \`$context.integrationErrorMessage\`. Those last two fields turn a vague 500 or 403 into "the authorizer failed" or "Lambda permission missing". Alarm on 5XX rate and on latency percentiles, not on averages (Module 12).

### Security
Keep the default endpoint for internal tests only and give clients a custom domain (\`api.kiranaloop.example\`) with an ACM certificate in ap-south-1, so you can move the API later without changing apps; set \`disable-execute-api-endpoint\` once the domain works. For an HTTP API, WAF means CloudFront in front, plus a secret header that the API checks so nobody calls it directly. Partners with their own PKI can use mutual TLS on a custom domain.

### Scale and failure
Raise route limits and Lambda concurrency together before a festival sale, and test the whole path with a load test: the first limit hit is often Lambda's concurrency or a DynamoDB partition, not API Gateway. In the recovery Region the default throttle quota may be lower (Hyderabad starts at 2,500 a second), so request the increase before the disaster recovery drill.`,
  deeper: `### Payload format 1.0 and 2.0
Payload 2.0 (HTTP APIs, function URLs) is smaller: header names are lower case, repeated headers are joined with commas, cookies arrive in a \`cookies\` array, and the route is in \`routeKey\`. A function may return only a body, and API Gateway then assumes status 200 and JSON. Payload 1.0 (REST APIs, and HTTP APIs that ask for it) keeps header case, adds \`multiValueHeaders\` and \`multiValueQueryStringParameters\`, and always needs \`statusCode\` in the response. A function behind both kinds of API, like the stand-in above, must handle both.

### Calling AWS services without a function
An HTTP API route can start the order saga directly: an \`AWS_PROXY\` integration with subtype \`StepFunctions-StartExecution\` and a role that API Gateway assumes. REST APIs can call any AWS service action through mapping templates. Removing a function that only forwards requests removes its cost, its cold starts and its code, but you lose the place to validate input in code and to shape the response.

### The newer REST JWT authorizer
Since 17 November 2026 a REST API can validate JWTs natively, from several issuers at once, each with its own audiences and extra claim rules. It accepts RS256 to RS512 and ES256 to ES512 (the HTTP API version accepts RSA algorithms only), allows 60 seconds of clock skew, rejects HMAC-signed and unsigned tokens, and needs the issuer's discovery document and key set to be reachable from the internet, even for private APIs. Use the Cognito user pool authorizer when you want any app client of a pool accepted without listing client IDs.

### WebSocket APIs
API Gateway's third type keeps a connection open so the server can push messages, for example a delivery tracker that updates a store's screen. It is priced per message and per connection-minute, and backends reply through a callback URL with the connection ID. KiranaLoop does not need it yet.`,
  interview: {
    answer: `I start with an HTTP API: it is less than a third of the REST price, deploys automatically and has a built-in JWT authorizer, which covers a mobile or web backend signed in through Cognito. I choose a REST API when the requirement list names one of its features: usage plans with API keys for partners, request validation in the gateway, AWS WAF attached directly, caching, a private API or response streaming. A Lambda function URL is right for a single function with simple needs, such as a webhook that checks a signature itself. Whatever the type, I keep the function timeout under the 29- or 30-second integration limit, set route throttles, enable access logs, and never treat an API key as authentication.`,
    followups: [
      { q: 'Some requests need 45 seconds of processing. What do you do?', a: 'Change the flow rather than the timeout: accept the request, start the work asynchronously (SQS or a Step Functions execution), return 202 with a status URL or notify by webhook. An HTTP API cannot exceed 30 seconds; a Regional REST API can request a longer timeout, but it may reduce the account throttle quota and keeps a connection open for the whole time.' },
      { q: 'How do you stop one client from overwhelming the API and the database behind it?', a: 'Layer the limits: a route throttle in API Gateway, per-client usage plans if it is a REST API, a WAF rate-based rule per IP or per key at CloudFront, and reserved concurrency on the function so it cannot exceed what the database can take. Clients retry 429s with backoff and jitter.' }
    ]
  },
  recall: {
    line: 'HTTP API: cheaper, Regional, JWT/IAM/Lambda authorizers, CORS config, 30 s fixed timeout, no WAF, keys or validation. REST API: usage plans and keys, validation, WAF, caching, private and edge endpoints, 29 s default. Account throttle 10,000 rps + 5,000 burst per Region. Function URL: one function, IAM or NONE, needs InvokeFunctionUrl and InvokeFunction.',
    cards: [
      { front: 'Name four features you get only with an API Gateway REST API.', back: 'API keys with usage plans (per-client throttling and quotas), request validation with models, AWS WAF attached directly, caching; also private and edge-optimised endpoints, response streaming, mock integrations and X-Ray.' },
      { front: 'Maximum integration timeout of an HTTP API, and of a REST API?', back: 'HTTP API: 30 seconds, fixed. REST API: 29 seconds by default; Regional and private REST APIs can request more, possibly with a lower account throttle quota.' },
      { front: 'Which permissions does a function URL with auth type NONE need?', back: 'Two resource-policy statements: lambda:InvokeFunctionUrl (with lambda:FunctionUrlAuthType = NONE) and lambda:InvokeFunction (with lambda:InvokedViaFunctionUrl = true). With only the first, every call gets 403.' },
      { front: 'What do 401 and 403 mean from a JWT or Lambda authorizer?', back: '401: the credentials are missing, malformed, expired or untrusted (or an identity source is missing). 403: the credentials are valid but not allowed, for example a token without the route\'s scope or a Lambda authorizer that said no.' }
    ]
  },
  quick: [
    { id: 'm08-l4-q1', type: 'single', stem: `The security team requires AWS managed WAF rules in front of KiranaLoop's order API, which is an API Gateway **HTTP API**. What is the least disruptive way to meet the requirement?`, options: [
      { text: 'Put CloudFront with a web ACL in front of the HTTP API, and have the API reject requests that lack a secret header CloudFront adds', correct: true, why: 'WAF cannot be associated with an HTTP API, but it can protect a CloudFront distribution in front of it; the secret header closes the direct path.' },
      { text: 'Associate a Regional web ACL with the HTTP API\'s $default stage', correct: false, why: 'WAF does not support HTTP APIs; the association is rejected.' },
      { text: 'Turn on the HTTP API\'s built-in managed rules', correct: false, why: 'HTTP APIs have no built-in WAF rules. Their protection features are throttling and authorizers.' },
      { text: 'Add a usage plan with a low quota', correct: false, why: 'HTTP APIs have no usage plans, and a quota is not a substitute for WAF rules such as SQL injection detection.' }
    ] },
    { id: 'm08-l4-q2', type: 'multi', stem: 'Which features require an API Gateway **REST API** rather than an HTTP API? (Choose three.)', options: [
      { text: 'Per-client quotas with API keys and usage plans', correct: true, why: 'Usage plans exist only for REST APIs.' },
      { text: 'Validating the request body against a JSON Schema model before the integration runs', correct: true, why: 'Request validators and models are REST features; HTTP APIs leave validation to your code.' },
      { text: 'A private API reachable only through an interface VPC endpoint', correct: true, why: 'Private endpoints are a REST API endpoint type; HTTP APIs are Regional only.' },
      { text: 'A JWT authorizer that validates Cognito tokens', correct: false, why: 'HTTP APIs have had JWT authorizers from the start (and REST APIs gained them in November 2026).' },
      { text: 'Automatic CORS preflight responses from a CORS configuration', correct: false, why: 'That is an HTTP API feature; REST APIs need an OPTIONS method set up for CORS.' }
    ] },
    { id: 'm08-l4-q3', type: 'short', stem: 'What is the maximum integration timeout of an API Gateway HTTP API, in seconds?', accept: ['30', '30 s', '30 seconds', 're:^30\\s*(s|sec|seconds?)?$'], explain: 'HTTP API integrations can wait at most 30 seconds, and this cannot be raised. REST APIs default to 29 seconds, and Regional and private REST APIs can request a longer timeout.' }
  ],
  refs: [
    { title: 'Choose between REST APIs and HTTP APIs (API Gateway Developer Guide)', url: 'https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-vs-rest.html' },
    { title: 'Amazon API Gateway quotas (API Gateway Developer Guide)', url: 'https://docs.aws.amazon.com/apigateway/latest/developerguide/limits.html' },
    { title: 'Control access to Lambda function URLs (Lambda Developer Guide)', url: 'https://docs.aws.amazon.com/lambda/latest/dg/urls-auth.html' }
  ]
}]);
