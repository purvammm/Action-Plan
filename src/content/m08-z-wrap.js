/* Module 8 wrap: summary, references and the module quiz over lessons 8.1 to 8.7. The cheat sheet is lambda-apigw
   (m08-x-lambda-apigw.js). Module 8 has no weekly review and no checkpoint. Task m08w. */
COURSE.extendModule('m08', {
  summary: `**How Lambda runs code.** An {{term:Event Function}} handles one event at a time in an {{term:execution environment}} that Lambda creates (a {{term:cold start}}: runtime start plus your Init code), reuses while traffic lasts and removes later. Synchronous callers retry for themselves; asynchronous events are retried twice and kept up to 6 hours; queues and streams are polled by an event source mapping. Memory sets the CPU too; size {{term:concurrency}} with Little's law (requests a second × seconds per request), protect a function with {{term:reserved concurrency}} and buy predictable starts with {{term:provisioned concurrency}}, which bills by the hour.

**Java on Lambda.** Implement \`RequestHandler\` with typed events, build SDK clients once with only the modules and HTTP client you need, package jars in \`lib/\`, and prefer arm64. {{term:SnapStart}} runs Init when you publish a version and restores every new environment from the snapshot; prime the request path in \`beforeCheckpoint\` without writes, and create anything unique (IDs, random values, "now") after the restore. It works on versions and aliases, never \`$LATEST\`, and not with provisioned concurrency.

**Failures are normal.** Use on-failure destinations for asynchronous functions, the queue's dead-letter queue and a {{term:partial batch response}} for SQS consumers, and timeouts that shrink from the client inwards (an HTTP API waits at most 30 seconds). Delivery is at least once, so every write that matters is idempotent: the client sends an {{term:idempotency key}}, the server claims it with a conditional write and replays the stored answer.

**The front door.** An {{term:HTTP API}} is the cheap default with JWT, IAM and Lambda authorizers and CORS; a {{term:REST API}} adds usage plans, request validation, WAF, caching and private endpoints; a {{term:function URL}} serves one function. A Cognito {{term:user pool}} signs store owners in and issues ID, access and refresh tokens; the API checks each {{term:JWT}}'s signature, issuer, audience, expiry and scopes before your code runs, and the code trusts claims, never the body.

**Cost and limits.** An Event Function costs requests plus GB-seconds, with 1 million requests and 400,000 GB-seconds free each month; add API Gateway, logs and transitions. New accounts may start with low concurrency quotas. Steady, busy traffic is often cheaper on containers or Lambda Web Functions.

**Workflows.** {{term:Step Functions}} runs Standard workflows (exactly once, up to a year, billed per transition) and Express workflows (at least once or at most once, up to 5 minutes, billed per request and duration). Retry only transient errors, catch the rest, and build a {{term:saga}} where each step has a {{term:compensating action}} that is idempotent and retried until it succeeds.

**The lab** placed KiranaLoop orders through \`kl-orders-api\` with a JWT authorizer and \`kl-place-order\` (java25, arm64, SnapStart behind \`live\`), which wrote each order and its key record in one transaction and started \`kl-order-saga\`: a declined payment released the stock, and a retry with the same \`Idempotency-Key\` returned the same order.`,
  references: [
    { title: 'Understanding the Lambda execution environment lifecycle (AWS Lambda Developer Guide)', url: 'https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtime-environment.html' },
    { title: 'API Gateway HTTP APIs (Amazon API Gateway Developer Guide)', url: 'https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api.html' },
    { title: 'Understanding user pool JSON web tokens (Amazon Cognito Developer Guide)', url: 'https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-tokens-with-identity-providers.html' },
    { title: 'What is Step Functions? (AWS Step Functions Developer Guide)', url: 'https://docs.aws.amazon.com/step-functions/latest/dg/welcome.html' },
    { title: 'Making retries safe with idempotent APIs (Amazon Builders\' Library)', url: 'https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/' }
  ],
  cheatsheet: { ref: 'lambda-apigw' },
  quiz: [
    { id: 'm08-q01', type: 'single', difficulty: 2, lesson: 'm08-l1', stem: 'The account\'s Lambda concurrency quota in ap-south-1 is 1,000, and `kl-inventory-reserve` has 200 of it reserved. During the festival sale `kl-place-order` (no reservation) receives 6,000 requests a second at 150 ms each. What happens?', options: [
      { text: 'It needs about 900 concurrent executions but only 800 are left unreserved for every other function, so some requests are throttled with 429; raise the quota before the sale or shorten the duration', correct: true, why: 'Little\'s law: 6,000 × 0.15 s = 900. Reserved concurrency is carved out of the account quota, so the remaining functions share 1,000 − 200 = 800.' },
      { text: 'Nothing: 6,000 requests a second is far below the quota of 1,000 concurrent executions', correct: false, why: 'The quota counts executions running at the same moment, not requests a second; at 150 ms each, 6,000 a second keep about 900 busy.' },
      { text: 'Lambda borrows the 200 reserved for `kl-inventory-reserve` while that function is idle', correct: false, why: 'Reserved concurrency is kept for its function even when idle; that is what makes it a guarantee.' },
      { text: 'API Gateway queues the extra requests until an execution environment is free', correct: false, why: 'A synchronous invocation that Lambda throttles fails at once with 429 TooManyRequestsException; the client must retry.' }
    ] },
    { id: 'm08-q02', type: 'multi', difficulty: 2, lesson: 'm08-l1', stem: 'What can a function rely on between two invocations? Select all that apply.', options: [
      { text: 'An SDK client created in a static field during Init is reused when the same execution environment handles the next request', correct: true, why: 'Warm invocations reuse the environment, its static fields and its open connections; that is why clients belong in Init.' },
      { text: 'Files written to `/tmp` are still there if the same environment is reused', correct: true, why: 'Ephemeral storage lives as long as the environment, so it is a cache, never a place for one request\'s data.' },
      { text: 'A static counter shows how many requests the function has handled in total', correct: false, why: 'Each environment has its own memory; several run at once and any can be removed at any time.' },
      { text: 'The next request from the same user reaches the same environment', correct: false, why: 'Lambda gives no affinity: any free environment of the function may take any request.' },
      { text: 'A background thread started by the handler finishes before the environment is frozen', correct: false, why: 'The environment is frozen as soon as the handler returns; unfinished work resumes only if the environment is used again, or never.' }
    ] },
    { id: 'm08-q03', type: 'multi', difficulty: 2, lesson: 'm08-l2', stem: 'Which of these belong in the `beforeCheckpoint` hook of `kl-place-order`, which runs with SnapStart? Select all that apply.', options: [
      { text: '`SdkWarmUp.warmUp(DynamoDbClient.class)`', correct: true, why: 'It loads and exercises the SDK\'s request path without a network call, so the snapshot holds warm code.' },
      { text: 'Parsing and hashing a sample order body', correct: true, why: 'Jackson, validation and hashing load classes on first use; priming moves that cost off the first request.' },
      { text: 'A `GetItem` of a key that does not exist', correct: true, why: 'A read with no side effects opens the TLS connection and warms the DynamoDB marshallers.' },
      { text: 'A test order written to `kl-orders` to warm the transaction path', correct: false, why: 'The hook runs at publish time against your real table; a write there creates real data on every deployment.' },
      { text: 'Drawing the random digits that the next order ID will use', correct: false, why: 'Every environment restored from the snapshot would start with the same digits. Draw them per request.' }
    ] },
    { id: 'm08-q04', type: 'short', difficulty: 1, lesson: 'm08-l2', stem: 'With the AWS CLI you turn SnapStart on with `--snap-start ApplyOn=…`. Which value turns it on?', accept: ['PublishedVersions', 're:^applyon\\s*=\\s*publishedversions$'], explain: '`ApplyOn=PublishedVersions` (the other value is `None`). The snapshot is taken when you publish a version, so callers must invoke a version or an alias such as `live`, never `$LATEST` ({{lesson:m08-l2}}).' },
    { id: 'm08-q05', type: 'order', difficulty: 2, lesson: 'm08-l3', stem: 'A store owner taps "Place order" on a weak mobile signal. Put the steps of the safe retry in order, as `kl-place-order` handles it.', items: [
      'The store app creates one Idempotency-Key for this tap',
      'The first POST /orders writes the order and the key record in one conditional transaction, but the 201 is lost on the way back',
      'The app sends the same request again with the same key',
      'The transaction is cancelled because the key record exists, and ALL_OLD returns the first record',
      'The function finds the stored request hash equal to this request\'s hash',
      'It answers 201 with the first order ID and Idempotent-Replayed: true'
    ], explain: 'The key belongs to the user action, not to the attempt, so every retry carries it. The cancelled transaction writes nothing, and a different body under the same key would get 422 instead of the replay ({{lesson:m08-l3}}).' },
    { id: 'm08-q06', type: 'single', difficulty: 3, lesson: 'm08-l3', stem: '`kl-inventory-reserve` reads `kl-inventory-q` with `ReportBatchItemFailures` turned on. It catches an exception for message 3 of a batch of 10, logs it, and returns `{"batchItemFailures": []}` because of a bug. What happens to message 3?', options: [
      { text: 'Lambda treats the batch as fully processed and deletes all 10 messages, so message 3 is lost', correct: true, why: 'An empty list means complete success. Only IDs listed in batchItemFailures stay on the queue for another try.' },
      { text: 'It becomes visible again after the visibility timeout and is retried', correct: false, why: 'That happens only when the function lists its ID, throws, or times out.' },
      { text: 'It moves to the queue\'s dead-letter queue at once', correct: false, why: 'Messages reach the DLQ only after maxReceiveCount receives; this one was deleted.' },
      { text: 'Lambda sends it to the function\'s on-failure destination', correct: false, why: 'Function destinations apply to asynchronous invocations, not to SQS event source mappings.' }
    ] },
    { id: 'm08-q07', type: 'match', difficulty: 2, lesson: 'm08-l4', stem: 'Match each KiranaLoop requirement to the API Gateway or Lambda feature that meets it.', pairs: [
      { left: 'Each distributor gets 20 requests a second and 500,000 calls a month', right: 'A REST API usage plan with API keys' },
      { left: 'AWS managed WAF rules in front of the HTTP API `kl-orders-api`', right: 'CloudFront with a web ACL in front of the API' },
      { left: 'Payment callbacks that the function authenticates by checking the gateway\'s signature', right: 'A function URL with auth type NONE' },
      { left: 'Store owners signed in with Cognito call `POST /orders`', right: 'An HTTP API JWT authorizer' }
    ], explain: 'Usage plans and keys meter clients but do not authenticate them; WAF cannot attach to an HTTP API directly; a function URL is one function\'s public door, so its code must verify every caller; a JWT authorizer checks Cognito tokens with no code and no extra charge ({{lesson:m08-l4}}).' },
    { id: 'm08-q08', type: 'single', difficulty: 2, lesson: 'm08-l4', stem: '`kl-orders-api` (an HTTP API, integration timeout 30 s) calls `kl-place-order`, whose timeout is 60 s. When the UPI gateway is slow, clients get 504 and some stores find their order twice. What fixes the cause?', options: [
      { text: 'Keep the function well below the integration timeout (10 s here), give its SDK calls their own short timeouts, honour the Idempotency-Key, and take the payment out of the request in a saga', correct: true, why: 'The API gives up at 30 s while the function carries on; the client\'s retry then creates a second order. A shorter budget inside, idempotency and an asynchronous payment remove both problems.' },
      { text: 'Raise the HTTP API\'s integration timeout to 60 s', correct: false, why: 'An HTTP API cannot wait longer than 30 seconds; no quota request changes that.' },
      { text: 'Switch to a REST API, which waits longer by default', correct: false, why: 'A REST API defaults to 29 seconds; asking for more keeps a connection open the whole time and still leaves the retry problem.' },
      { text: 'Add provisioned concurrency so the function starts faster', correct: false, why: 'The time goes into the slow gateway, not into cold starts, and provisioned concurrency bills by the hour.' }
    ] },
    { id: 'm08-q09', type: 'multi', difficulty: 2, lesson: 'm08-l5', stem: 'The JWT authorizer of `kl-orders-api` trusts `kl-store-users` with the store app\'s client ID as its audience. Which statements are true? Select all that apply.', options: [
      { text: 'A token whose payload was edited to another store ID gets 401, because the signature no longer matches', correct: true, why: 'The authorizer verifies the signature with the pool\'s public keys before it reads any claim.' },
      { text: 'For an access token, which has no `aud`, the authorizer compares `client_id` with the audience', correct: true, why: 'That is how API Gateway accepts both ID tokens (aud) and access tokens (client_id).' },
      { text: 'A valid token without the scope a route requires gets 403', correct: true, why: 'The credentials are valid but not allowed: 403, not 401.' },
      { text: '`kl-place-order` must verify the signature again before it trusts `custom:storeId`', correct: false, why: 'The function runs only after the authorizer accepted the token; it reads the verified claims from the event.' },
      { text: 'The authorizer fetches the pool\'s keys from Cognito on every request', correct: false, why: 'It caches the key set (for up to two hours) and fetches it again for an unknown key ID.' }
    ] },
    { id: 'm08-q10', type: 'short', difficulty: 1, lesson: 'm08-l5', stem: 'By default, how many minutes is a Cognito user pool ID token valid?', accept: ['60', '60 minutes', '1 hour', 'one hour', 're:^(60\\s*(min|mins|minutes?)?|1\\s*(h|hr|hour))$'], explain: 'ID and access tokens last 1 hour by default (5 minutes to 1 day); refresh tokens 30 days. That is why `token.sh` signs in again for every call in the lab ({{lesson:m08-l5}}).' },
    { id: 'm08-q11', type: 'short', difficulty: 2, lesson: 'm08-l6', stem: 'A function with 512 MB of memory runs 1.2 million times a month for 200 ms each. How many GB-seconds of compute does it use in the month?', accept: ['120000', '120,000', '120000 gb-seconds', '120,000 gb-seconds', 're:^120[, ]?000(\\s*gb-?s(econds?)?)?$'], explain: '1,200,000 × 0.2 s × 0.5 GB = 120,000 GB-seconds, inside the 400,000 GB-seconds of the always-free allowance; only the 0.2 million requests above the free million would be billed ({{lesson:m08-l6}}).' },
    { id: 'm08-q12', type: 'single', difficulty: 2, lesson: 'm08-l6', stem: 'Which KiranaLoop workload is the strongest case for moving from Lambda Event Functions to containers on Fargate?', options: [
      { text: 'The catalogue API, busy at a steady 400 requests a second from morning to midnight every day', correct: true, why: 'Steady, high, predictable traffic keeps containers busy, and one container serves many requests at once; per-invocation billing loses there.' },
      { text: 'The invoice-upload handler, a few hundred PDFs a day in bursts', correct: false, why: 'Spiky, modest traffic is where Lambda is cheapest: nothing runs, or bills, between bursts.' },
      { text: 'The nightly low-stock report, which runs for two minutes', correct: false, why: 'A short scheduled job costs a few GB-seconds on Lambda; a container would have to start or wait for it.' },
      { text: 'The payment webhook, called a few times a minute', correct: false, why: 'Low, irregular traffic fits Lambda and a function URL.' }
    ] },
    { id: 'm08-q13', type: 'single', difficulty: 2, lesson: 'm08-l7', stem: 'In `kl-order-saga`, the Python function behind `MockUpiPayment` raises `PaymentDeclined` when the payer says no, and `UpiGatewayTimeout` when the UPI switch does not answer. Which Retry and Catch design is right?', options: [
      { text: 'Retry only `UpiGatewayTimeout` (and Lambda service errors) with backoff and jitter; catch everything else, including `PaymentDeclined`, and go to `ReleaseStock`', correct: true, why: 'A timeout may succeed on the next try; a decline is an answer. The catcher runs the compensation for the stock that was reserved.' },
      { text: 'Retry `States.ALL` three times, then catch and go to `ReleaseStock`', correct: false, why: 'Retrying a decline asks the payer again and again and delays the compensation; every retry is also a billed transition.' },
      { text: 'Retry `PaymentDeclined` once in case the payer changes their mind, then fail the execution', correct: false, why: 'Failing without a catcher leaves the reserved stock taken: no compensation runs.' },
      { text: 'No Retry or Catch: let the execution fail and have a person release the stock', correct: false, why: 'The saga exists so that compensation is automatic; a person is for the rare compensation that keeps failing.' }
    ] },
    { id: 'm08-q14', type: 'multi', difficulty: 3, lesson: 'm08-l7', stem: '`ReleaseStock` can run twice for the same order, for example after a redrive. In the lab it is one transaction that adds every line back and deletes the item `RESERVATION#<orderId>` with the condition `attribute_exists(PK)`. Which statements are true? Select all that apply.', options: [
      { text: 'A second run is cancelled by the condition and changes no stock', correct: true, why: 'The marker was deleted by the first run, so the whole transaction, stock updates included, is refused.' },
      { text: 'The saga must tell that cancellation apart from a TransactionConflict, which is worth retrying', correct: true, why: 'A conflict means another order held the same stock item at that moment and nothing was written; WhyNotReleased waits and tries again.' },
      { text: '`SET qty = qty + :n` alone would make the release idempotent', correct: false, why: 'Each run adds the quantity again; only the marker makes the second run a no-op.' },
      { text: 'Naming the execution after the order makes `ReleaseStock` idempotent', correct: false, why: 'The name stops a second execution from starting; it does nothing about a state that runs twice inside one execution or after a redrive.' },
      { text: 'Standard workflows never run a state twice, so no marker is needed', correct: false, why: 'Exactly-once applies only without Retry; retries and redrives run a state again.' }
    ] }
  ]
});
