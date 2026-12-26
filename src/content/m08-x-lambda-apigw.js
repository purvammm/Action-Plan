/* The lambda-apigw reference cheat sheet (A11: "Lambda and API Gateway limits"): Lambda limits and defaults,
   invocation types and their retries, concurrency rules, cost formulas, API Gateway HTTP versus REST versus
   function URLs, authorizer choices, the timeout chain, Step Functions, and the CLI commands of Module 8.
   Every number was checked on 26 Dec 2026 (sources in research/modules/m08-b.md). Task m08b; the module's
   cheatsheet ref is set by the wrap writer. */
COURSE.addCheatsheet({
  id: 'lambda-apigw',
  module: 'm08',
  title: 'Lambda, API Gateway and Step Functions: limits, rules and commands',
  blocks: [
    { type: 'table', caption: 'Lambda Event Function limits and defaults (per Region)', head: ['Setting or limit', 'Value', 'Note'], rows: [
      ['Memory', '128–10,240 MB in 1 MB steps; default 128 MB', 'CPU scales with memory: 1,769 MB = 1 vCPU. New accounts may have a lower maximum at first'],
      ['Timeout', 'Default 3 s; maximum 1,800 s (30 min) since 19 Nov 2026', '5,400 s for asynchronous and event source mapping invocations on Lambda Managed Instances. AWS Emulator 1.0.1367 still stops at 900 s'],
      ['Init phase', '10 s on demand', 'Up to 15 min with provisioned concurrency, SnapStart or Managed Instances; billed for all functions since 1 Aug 2025'],
      ['`/tmp`', '512–10,240 MB; default 512 MB', 'Above 512 MB billed per GB-second'],
      ['Payload', '6 MB request and 6 MB response (synchronous); 200 MB streamed response; 1 MB asynchronous event', 'Request line and headers: 1 MB in total. Streaming beyond 6 MB runs at 2 MB/s'],
      ['Deployment package', '50 MB zipped (direct upload), 250 MB unzipped with layers, 10 GB container image', '5 layers; environment variables 4 KB in total; resource-based policy 20 KB'],
      ['Concurrency quota', '1,000 concurrent executions per account per Region', 'Raised on request to tens of thousands; new accounts start lower and are raised automatically'],
      ['Scaling rate', '1,000 new execution environments every 10 s per function', 'Synchronous requests: up to 10 a second per unit of concurrency'],
      ['File descriptors / processes', '1,024 / 1,024', 'Per execution environment']
    ] },
    { type: 'table', caption: 'Invocation types: who retries, and where failures go', head: ['Invocation', 'Typical sources', 'Retries', 'Failures end up', 'Set'], rows: [
      ['Synchronous (`RequestResponse`)', 'API Gateway, function URL, ALB, SDK `invoke`, Step Functions `lambda:invoke`', 'None by Lambda: the caller (or its SDK) decides', 'In the caller\'s response', 'Function timeout below the caller\'s; idempotency key'],
      ['Asynchronous (`Event`)', 'S3, SNS, EventBridge, `invoke --invocation-type Event`', 'Function errors: 2 more attempts (0–2), 1 min then 2 min apart. Throttles and 5xx: up to 6 h, backoff 1 s to 5 min', 'On-failure destination (SQS, SNS, S3, Lambda, EventBridge) or a DLQ (standard SQS or SNS); otherwise discarded', '`MaximumRetryAttempts`, `MaximumEventAgeInSeconds` (60–21,600); duplicates are possible'],
      ['SQS event source mapping', 'Standard and FIFO queues', 'The batch reappears after the visibility timeout until `maxReceiveCount`', 'The queue\'s own DLQ (redrive policy), not the function\'s', 'Visibility ≥ 6 × function timeout (+ batching window); `maxReceiveCount` ≥ 5; `ReportBatchItemFailures`'],
      ['Kinesis or DynamoDB Streams mapping', 'Stream shards', 'The batch is retried until it succeeds or the records expire (default −1 = unlimited), blocking the shard', 'On-failure destination (SQS or SNS)', '`MaximumRetryAttempts` (up to 10,000), `MaximumRecordAgeInSeconds` (up to 604,800), `BisectBatchOnFunctionError`, `ReportBatchItemFailures`']
    ] },
    { type: 'table', caption: 'Concurrency rules', head: ['Rule', 'Detail'], rows: [
      ['Little\'s law', 'Concurrency = requests a second × average duration in seconds: 400 orders a second at 120 ms need 48'],
      ['Reserved concurrency', 'A guaranteed share and a hard cap for one function; no charge. At least 100 units must stay unreserved. 0 throttles every invocation'],
      ['Provisioned concurrency', 'Pre-initialised environments on a version or alias, at most the reserved concurrency; billed every hour it is configured; allocation takes a minute or two'],
      ['SnapStart', 'Java 11+, Python 3.12+, .NET 8+, on published versions and aliases only; not with provisioned concurrency, EFS, S3 Files or `/tmp` above 512 MB; free for Java'],
      ['SQS mapping scaling', 'Starts with 5 concurrent invokes, adds up to 300 a minute, up to 1,250 (standard queues); maximum concurrency setting 2–1,000; FIFO limited by message groups'],
      ['Throttle errors', 'Synchronous callers get 429 `TooManyRequestsException`; asynchronous events wait in the queue and are retried']
    ] },
    { type: 'table', caption: 'Cost formulas (ap-south-1)', head: ['Item', 'Formula', 'Prices'], rows: [
      ['Event Function', 'requests × price + memory (GB) × billed seconds × price', '{{price:lambda.requests.million}}; {{price:lambda.gbsecond.arm}} Arm, {{price:lambda.gbsecond.x86}} x86'],
      ['Always free (every account, every month)', '1,000,000 requests and 400,000 GB-seconds', 'On the Free plan, usage beyond this is paid from credits'],
      ['Provisioned concurrency', 'environments × memory (GB) × seconds configured × price, plus duration at a lower rate', '{{price:lambda.provisioned.gbsecond.x86}}; duration {{price:lambda.provisioned.duration.gbsecond.x86}}'],
      ['Extras', '`/tmp` above 512 MB; SnapStart on Python and .NET (Java free)', '{{price:lambda.storage.gbsecond}}; cache {{price:lambda.snapstart.cache.gbsecond}}, restore {{price:lambda.snapstart.restore.gb}}'],
      ['Web Function (Arm)', 'requests × price + active vCPU-seconds × price + memory GB held × seconds × price', '{{price:lambda.web.request.million}}; {{price:lambda.web.vcpu.second}}; {{price:lambda.web.memory.gbsecond}}'],
      ['API Gateway', 'requests × price (HTTP APIs metered in 512 KB chunks)', 'HTTP {{price:apigw.http.million}}; REST {{price:apigw.rest.million}}'],
      ['Step Functions', 'Standard: state transitions (retries included). Express: requests + GB-seconds (100 ms, 64 MB chunks)', '{{price:sfn.standard.1k}} (4,000 free a month); {{price:sfn.express.million}} + {{price:sfn.express.gbsecond}}'],
      ['Cognito user pools', 'monthly active users above the free 10,000 (Lite, Essentials); every MAU on Plus', 'Essentials {{price:cognito.essentials.mau}}; Lite from {{price:cognito.lite.mau}}; Plus {{price:cognito.plus.mau}}'],
      ['Worked example', 'kl-place-order, 1,024 MB, 120 ms, 1 million requests on Arm', '{{cost:lambda.requests.million + lambda.gbsecond.arm * 120000}} before the free allowance']
    ] },
    { type: 'table', caption: 'HTTP API, REST API or function URL', head: ['', 'HTTP API', 'REST API', 'Function URL'], rows: [
      ['Price', '{{price:apigw.http.million}}', '{{price:apigw.rest.million}}', 'Lambda charges only'],
      ['Endpoint', 'Regional', 'Regional, edge-optimised, private', 'Public only, `https://<id>.lambda-url.<region>.on.aws`'],
      ['Auth', 'IAM, JWT, Lambda authorizer', 'IAM, Cognito user pool, JWT (since 17 Nov 2026), Lambda authorizer, resource policy', '`AWS_IAM` or `NONE` (plus code checks)'],
      ['Per-client keys and quotas', 'No', 'Usage plans with API keys (best-effort)', 'No'],
      ['Validation, caching, WAF, X-Ray', 'No (WAF through CloudFront)', 'Yes', 'No (WAF through CloudFront)'],
      ['Throttling', 'Account, stage, route', 'Account, stage, method, per client', 'Reserved concurrency only'],
      ['Integration timeout', '30 s maximum, fixed', '29 s default; Regional and private can request more', 'The function timeout'],
      ['Payload', '10 MB', '10 MB', '6 MB buffered, 200 MB streamed'],
      ['CORS', 'CORS configuration; preflights answered for you', '`OPTIONS` method plus headers in every response', 'CORS configuration'],
      ['Deploy', '`$default` stage, auto-deploy', 'Deployments to stages, canary', 'Immediately']
    ] },
    { type: 'table', caption: 'Who may call: authorisation choices', head: ['Mechanism', 'Use for', 'Checks', 'Failure'], rows: [
      ['IAM (`AWS_IAM`)', 'AWS workloads and staff roles', 'SigV4 signature and `execute-api:Invoke` (or `lambda:InvokeFunctionUrl`)', '403'],
      ['JWT authorizer', 'Users and services with OIDC or OAuth 2.0 tokens (Cognito, any IdP)', 'Signature (JWKS cached up to 2 h), `iss`, `aud` or `client_id`, `exp`/`nbf`/`iat`, route scopes', '401 bad or missing token; 403 missing scope'],
      ['Cognito user pool authorizer (REST)', 'Any app client of the listed pools', 'Token from the pool; scopes for access tokens', '401 / 403'],
      ['Lambda authorizer', 'Non-JWT credentials, rules needing a lookup', 'Your code; result cached by identity source for the TTL', '401 missing identity source; 403 denied; 500 authorizer error'],
      ['API key (REST)', 'Metering clients in usage plans', 'Key is valid and in a plan for the stage', '403; 429 `Limit Exceeded` over quota. Not authentication'],
      ['Function URL `NONE`', 'Webhooks that carry their own signature', 'Nothing: your code verifies the caller', 'Policy needs `lambda:InvokeFunctionUrl` and `lambda:InvokeFunction`, or 403']
    ] },
    { type: 'callout', kind: 'tip', title: 'The timeout chain, outside in', md: `Each layer gives up before the layer that called it, and every retried write carries the same \`Idempotency-Key\`:

1. **Store app:** 12 s per try, one retry with the same key.
2. **HTTP API \`kl-orders-api\`:** 30 s at most (a REST API 29 s by default), then 504.
3. **\`kl-place-order\`:** Lambda timeout 10 s, checking the time left before each call.
4. **SDK calls** to DynamoDB and the payment gateway: about 800 ms per attempt and 1.5 s in total.
5. **Long work** goes asynchronous: return 202, run a Step Functions Standard execution (per-Task \`TimeoutSeconds\`, execution timeout) and report status separately.
6. **Queues:** SQS visibility timeout at least 6 × the consumer's function timeout.` },
    { type: 'table', caption: 'Step Functions: Standard or Express', head: ['', 'Standard', 'Express'], rows: [
      ['Duration', 'Up to 1 year', 'Up to 5 minutes'],
      ['Semantics', 'Exactly once', 'At least once (asynchronous); at most once (synchronous)'],
      ['History', '90 days in the service; 25,000 events per execution', 'CloudWatch Logs only'],
      ['Patterns', 'Request Response, `.sync`, `.waitForTaskToken`', 'Request Response only'],
      ['Also', 'Distributed Map, activities, redrive (14 days), versions and aliases', 'Synchronous start (`StartSyncExecution`) for request-response APIs'],
      ['Limits for both', '256 KiB input and output per state and execution', 'Execution names unique per state machine (90 days for Standard)']
    ] },
    { type: 'table', caption: 'Step Functions states, errors and integrations', head: ['Item', 'Rules'], rows: [
      ['States', 'Task (work), Choice (branch; no `End`), Wait (seconds or timestamp), Parallel (all branches, array output), Map (Inline up to 40 concurrent; Distributed up to 10,000 child executions, Standard only), Pass, Succeed, Fail'],
      ['Query languages', 'JSONata (`QueryLanguage: "JSONata"`): `Arguments`, `Output`, `Assign`, `{% … %}`, `$states.input`, `$states.result`, `$states.errorOutput`, `$states.context`. JSONPath (default): `InputPath`, `Parameters` (`.$`), `ResultSelector`, `ResultPath`, `OutputPath`'],
      ['Retry', '`ErrorEquals`, `IntervalSeconds` (default 1), `MaxAttempts` (3), `BackoffRate` (2.0), `MaxDelaySeconds`, `JitterStrategy` (`FULL` or `NONE`, default `NONE`); each retry is a billed transition'],
      ['Catch', 'After retries run out; first matching catcher wins; `States.ALL` must be alone and last; `States.Runtime` is never caught'],
      ['Error names', '`States.ALL`, `States.TaskFailed` (all but timeouts), `States.Timeout`, `States.Permissions`; `Lambda.ServiceException`, `Lambda.TooManyRequestsException`, `Sandbox.Timedout`; `DynamoDB.ConditionalCheckFailedException` (optimised), `DynamoDb.<Exception>` (SDK integration); your exception class name'],
      ['Integrations', 'Optimised: `arn:aws:states:::lambda:invoke`, `:::dynamodb:updateItem`, `:::sqs:sendMessage` …; AWS SDK: `arn:aws:states:::aws-sdk:<service>:<action>` (400+ services); HTTP Task for HTTPS APIs'],
      ['Saga', 'Each step paired with an idempotent compensation; the irreversible step (payment) last before confirmation; compensations retried and alarmed; execution named after the order']
    ] },
    { type: 'callout', kind: 'note', title: 'Choosing a compute form', md: `- **Event Function:** event-driven and spiky request work; one request per environment; scales to zero.
- **Web Function:** a Node.js (Python preview) HTTP server; up to 64 requests per environment; billed for active CPU and memory held; launched October 2026 in five Regions, not Mumbai.
- **Lambda Managed Instances:** Event Functions on EC2 instances Lambda manages; EC2 price plus a 15% fee; steady high volume; does not scale to zero.
- **Fargate or EC2:** steady traffic above roughly 5–10 requests a second that keeps tasks busy, or long-running servers.
- **Lambda MicroVMs:** isolated, suspendable VMs for code that users or AI write (up to 8 hours).` },
    { type: 'code', lang: 'bash', caption: 'Commands from Module 8', illustrative: 'Reference commands for your own account; lessons 8.1 to 8.7 run each of them (with full arguments) against AWS Emulator and show the real output', code: `# Lambda: create, size, invoke, protect
aws lambda create-function --function-name kl-place-order --runtime java25 --architectures arm64 \\
  --handler com.kiranaloop.orders.PlaceOrderHandler --memory-size 1024 --timeout 10 \\
  --role "$ROLE_ARN" --zip-file fileb://kl-place-order.zip --snap-start ApplyOn=PublishedVersions
aws lambda invoke --function-name kl-place-order --payload fileb://event.json out.json
aws lambda invoke --function-name kl-invoice-notify --invocation-type Event --payload fileb://event.json out.json
aws lambda get-account-settings --query 'AccountLimit.[ConcurrentExecutions,UnreservedConcurrentExecutions]'
aws lambda put-function-concurrency --function-name kl-get-order --reserved-concurrent-executions 200
VERSION=$(aws lambda publish-version --function-name kl-get-order --query Version --output text)
aws lambda create-alias --function-name kl-get-order --name live --function-version "$VERSION"
aws lambda put-provisioned-concurrency-config --function-name kl-get-order --qualifier live --provisioned-concurrent-executions 10
aws lambda delete-provisioned-concurrency-config --function-name kl-get-order --qualifier live

# Failure handling: asynchronous retries and destinations, SQS partial batch responses
aws lambda put-function-event-invoke-config --function-name kl-invoice-notify --maximum-retry-attempts 1 \\
  --maximum-event-age-in-seconds 3600 --destination-config '{"OnFailure":{"Destination":"'"$DLQ_ARN"'"}}'
aws lambda create-event-source-mapping --function-name kl-inventory-reserve --event-source-arn "$QUEUE_ARN" \\
  --batch-size 10 --function-response-types ReportBatchItemFailures

# HTTP API with a Lambda proxy integration, a JWT authorizer and route throttling
API_ID=$(aws apigatewayv2 create-api --name kl-orders-api --protocol-type HTTP \\
  --cors-configuration 'AllowOrigins=https://shop.kiranaloop.example,AllowMethods=GET,POST' --query ApiId --output text)
INT_ID=$(aws apigatewayv2 create-integration --api-id "$API_ID" --integration-type AWS_PROXY \\
  --integration-uri "$FN_ARN" --payload-format-version 2.0 --timeout-in-millis 29000 --query IntegrationId --output text)
AUTH_ID=$(aws apigatewayv2 create-authorizer --api-id "$API_ID" --name kl-store-app --authorizer-type JWT \\
  --identity-source '$request.header.Authorization' \\
  --jwt-configuration "Audience=$CLIENT_ID,Issuer=https://cognito-idp.ap-south-1.amazonaws.com/$POOL_ID" --query AuthorizerId --output text)
aws apigatewayv2 create-route --api-id "$API_ID" --route-key 'POST /orders' --target "integrations/$INT_ID" \\
  --authorization-type JWT --authorizer-id "$AUTH_ID"
aws apigatewayv2 create-stage --api-id "$API_ID" --stage-name '$default' --auto-deploy \\
  --route-settings '{"POST /orders":{"ThrottlingRateLimit":50,"ThrottlingBurstLimit":100}}'
aws lambda add-permission --function-name kl-place-order --statement-id kl-orders-api --action lambda:InvokeFunction \\
  --principal apigateway.amazonaws.com --source-arn "arn:aws:execute-api:ap-south-1:$ACCOUNT:$API_ID/*"

# REST API usage plan for a distributor
PLAN_ID=$(aws apigateway create-usage-plan --name kl-partner-standard --throttle burstLimit=100,rateLimit=50 \\
  --quota limit=100000,period=MONTH --api-stages apiId=$REST_ID,stage=prod --query id --output text)
aws apigateway create-usage-plan-key --usage-plan-id "$PLAN_ID" --key-id "$KEY_ID" --key-type API_KEY

# Function URL with auth type NONE: both permissions
aws lambda create-function-url-config --function-name kl-upi-webhook --auth-type NONE
aws lambda add-permission --function-name kl-upi-webhook --statement-id url-public --action lambda:InvokeFunctionUrl \\
  --principal '*' --function-url-auth-type NONE
aws lambda add-permission --function-name kl-upi-webhook --statement-id url-invoke --action lambda:InvokeFunction \\
  --principal '*' --invoked-via-function-url

# Cognito: a pool, a public app client, a user, a sign-in (terminal tests only)
POOL_ID=$(aws cognito-idp create-user-pool --pool-name kl-store-users --query UserPool.Id --output text)
CLIENT_ID=$(aws cognito-idp create-user-pool-client --user-pool-id "$POOL_ID" --client-name kl-store-app \\
  --explicit-auth-flows ALLOW_USER_SRP_AUTH ALLOW_USER_PASSWORD_AUTH ALLOW_REFRESH_TOKEN_AUTH --query UserPoolClient.ClientId --output text)
aws cognito-idp admin-create-user --user-pool-id "$POOL_ID" --username owner-st-pun-0042 --message-action SUPPRESS
aws cognito-idp initiate-auth --client-id "$CLIENT_ID" --auth-flow USER_PASSWORD_AUTH \\
  --auth-parameters "USERNAME=owner-st-pun-0042,PASSWORD=$PASSWORD" > tokens.json

# Step Functions: validate, create, start (idempotently), inspect
aws stepfunctions validate-state-machine-definition --definition file://saga.json
SM=$(aws stepfunctions create-state-machine --name kl-order-saga --type STANDARD --definition file://saga.json \\
  --role-arn "$SFN_ROLE" --query stateMachineArn --output text)
aws stepfunctions start-execution --state-machine-arn "$SM" --name ORD-2026-000187 --input file://order-187.json
aws stepfunctions describe-execution --execution-arn "$EX" --query '[status, error, cause]'
aws stepfunctions get-execution-history --execution-arn "$EX" --query 'events[?ends_with(type, \`StateEntered\`)].stateEnteredEventDetails.name'
aws stepfunctions start-sync-execution --state-machine-arn "$EXPRESS_SM" --input file://cart.json --query output` }
  ]
});
