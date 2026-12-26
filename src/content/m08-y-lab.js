/* Module 8 lab: the KiranaLoop "place order" API. An HTTP API with a JWT authorizer on kl-store-users, the Java 25
   function kl-place-order (arm64, SnapStart on a published version behind the alias live) that writes the order and
   its Idempotency-Key record in one DynamoDB transaction and starts the Standard workflow kl-order-saga (ReserveStock,
   MockUpiPayment, ConfirmOrder; compensation ReleaseStock). Files in labs/m08-orders-api/. Task m08w. */
(function () {
  const ORDER_NORMALIZE = [
    ['ORD-2026-\\d{6}', 'ORD-2026-<n>'], ['env [0-9a-f]{8}', 'env <id>'], ['\\s+\\d+ ms\\b', ' <n> ms'],
    ['2026-12-\\d\\dT\\d\\d:\\d\\d:\\d\\d(\\.\\d+)?(Z|\\+05:30)', '<time>'], ['612\\d{9}', '612<n>'], ['ORDER#2026-12-\\d\\d#', 'ORDER#<date>#']
  ];

  COURSE.extendModule('m08', {
    lab: {
      id: 'm08-lab',
      title: 'The KiranaLoop place-order API: JWT, SnapStart, idempotency and a saga',
      minutes: 60,
      project: 'P2',
      milestone: 'M8 API and saga',
      billing: { hourly: false },
      goal: `Build the order path of KiranaLoop the way {{lesson:m08-l2}} to {{lesson:m08-l7}} designed it, and prove it behaves under the three things that go wrong in real life: a payment that fails, a phone that sends the same order twice, and a token that is missing or forged. You build four parts by hand with the AWS CLI. The Python function \`kl-mock-upi-payment\` and the Standard workflow \`kl-order-saga\` reserve the stock of every line in one transaction, take a mock UPI payment, and either confirm the order or release the stock. The Java 25 function \`kl-place-order\` (arm64, SnapStart on a published version behind the alias \`live\`) checks the request, prices it on the server, writes the order and its \`Idempotency-Key\` record in one DynamoDB transaction and starts the saga. The HTTP API \`kl-orders-api\` has \`POST /orders\` and \`GET /orders/{id}\` behind a JWT authorizer that trusts the user pool \`kl-store-users\`. You rehearse all of it in AWS Emulator first, then run it in your account.`,
      done: `\`POST /orders\` with a valid ID token answers **201** with an order ID, and its saga ends \`SUCCEEDED\` with the order \`CONFIRMED\`. An order whose payer declines (the UPI ID \`st-pun-0042@okdecline\` forces the failure) also gets 201, but its saga runs \`ReleaseStock\`: the stock is back at its starting value and the order is \`FAILED\`. A retry of the first request with the **same \`Idempotency-Key\`** returns the same order ID, and the store has no second order. \`verify.sh\` checks these three, plus that SnapStart is \`On\` for the version behind \`live\`, that both routes require the JWT authorizer and that no provisioned concurrency exists. After \`cleanup.sh\` the sweep is clean.`,
      ran: `Tested on 26 December 2026 in the build sandbox, which has no AWS account. In the example runner: the Maven builds of \`solution/\` (Java 25, AWS SDK for Java 2.x {{fact:versions.sdkJava}}, aws-lambda-java-events 3.17.0, org.crac 1.5.0) with its 12 unit tests, and of \`starter/\`, which compiles with the four tests of EXERCISE 1 and 2 skipped; \`mvn test\` and \`cdk synth\` of \`base-cdk\` with cdk-nag (\`tools/cdk-check.sh\` passed: four unit tests, two written acknowledgements). Then, against AWS Emulator 1.0.1367: \`base-emulator.sh\`, \`seed-stock.sh\`, \`solution/deploy-saga.sh\`, three executions of \`kl-order-saga\` started by hand (paid, declined, a gateway timeout retried), the Java handler through \`LocalApi\` on the build machine against the emulator's DynamoDB, Step Functions and real Cognito ID tokens (a new order, its saga, \`GET\`, a declined payment with its compensation, a replay with the same key and a reused key with a different body), \`solution/deploy-api.sh\` (the java25 arm64 function with SnapStart, version 1 \`On\`, the alias, the API with its JWT authorizer), three calls through the emulator's \`kl-orders-api\`, the starter stopping at EXERCISE 4 and 2, \`verify.sh\` (every check passed) and \`cleanup.sh\` with the sweep. AWS Emulator runs Step Functions with its waits, retries and catches, the DynamoDB SDK integration with transactions, Python functions, Cognito tokens signed with RS256 and the JWT authorizer, and it checks the saga's execution role. It cannot run java25 functions, so a request with a valid token reached the integration and got 500; that is why \`LocalApi\` exists. Also against AWS Emulator, by hand: the saga with its role missing \`dynamodb:PutItem\`, then \`DeleteItem\` (the emulator refused both and named the missing action, failing ReserveStock and ReleaseStock), and a redrive after the policy was fixed, which resumed at ReleaseStock and put the 4 bags back once. All scripts pass \`bash -n\` and shellcheck 0.12.0. Not run, because they need a real account: \`cdk deploy\`, kl-place-order running on Lambda behind the API, the SnapStart snapshot and its \`Restore Duration\`, IAM evaluation of the function's role (the handler's SDK calls ran outside a function, where the emulator does not check them), throttling, and real DynamoDB conflict rates.`,
      setup: [
        `You need the Module 1 baseline (the \`kl-dev\` profile and the sweep), Java 25, Maven 3.10, \`jq\`, \`curl\`, \`zip\`, the AWS CDK CLI with the \`cdk bootstrap\` from Module 5, and AWS Emulator. Work in \`labs/m08-orders-api\`. The lab bills per request only, so there is no timer; still, run \`cleanup.sh\` at the end, because the table, the log groups and the user pool are easy to forget.

**Three terminals.** Terminal 1 talks to your account (\`aws login\`, \`AWS_PROFILE=kl-dev\`). Terminal 2 runs \`aws-emulator\`. Terminal 3 is pointed at the emulator with \`source ../tools/emulator-env.sh\` and is where you rehearse.

**What is ready-made, and what you build.** \`base-cdk/\` deploys what Modules 7 and 8.5 already taught: \`kl-orders\` with GSI1, the sparse GSI2 and TTL on \`expiresAt\`, and the user pool \`kl-store-users\` (custom attribute \`storeId\`) with its public app client \`kl-store-app\`. \`base-emulator.sh\` builds the same in AWS Emulator, and \`seed-stock.sh\` writes the stock of Sharma Kirana Stores. You build the topic of the module: the mock payment, the saga, the function with its version and alias, the API and its authorizer. \`starter/\` has five EXERCISE gaps; \`solution/\` is complete. The helper \`kl-orders.sh\` places and reads orders the way the store app would, and \`token.sh\` signs in the test user \`owner-st-pun-0042\` with a random password that is never stored.`,
        { type: 'diagram', id: 'm08-lab-d1', title: 'What you build', desc: 'On the left, you in WSL 2 with token.sh and kl-orders.sh. token.sh signs the test user in to the Cognito user pool kl-store-users and receives an ID token. kl-orders.sh sends POST /orders with that token as a bearer token and an Idempotency-Key header to the HTTP API kl-orders-api in ap-south-1. Its JWT authorizer checks the token against the pool\'s public keys, issuer and app client before any code runs, and answers 401 itself when the token is missing or forged. Valid requests go to the alias live of the Java 25 function kl-place-order, a published version with SnapStart. The function writes the order and the idempotency record to the table kl-orders in one transaction and starts an execution of the Standard workflow kl-order-saga named after the order. The saga reserves the stock in kl-orders, invokes the Python function kl-mock-upi-payment, and either confirms the order or releases the stock and marks the order FAILED. In AWS Emulator the function runs on your machine through LocalApi instead, because the emulator cannot run Java.', w: 5, h: 3,
          groups: [ { label: 'ap-south-1 · your account (or AWS Emulator)', from: [1, 0], to: [4, 2], kind: 'region' } ],
          nodes: [
            { id: 'you', label: 'You (WSL 2)', sub: 'token.sh, kl-orders.sh', icon: 'laptop', at: [0, 1] },
            { id: 'pool', label: 'kl-store-users', sub: 'ID token, custom:storeId', icon: 'user-pool', at: [1, 0] },
            { id: 'api', label: 'kl-orders-api', sub: 'HTTP API · JWT authorizer', icon: 'api', at: [1, 1], tone: 'accent' },
            { id: 'fn', label: 'kl-place-order:live', sub: 'java25 · arm64 · SnapStart', icon: 'function', at: [2, 1], tone: 'accent' },
            { id: 'table', label: 'kl-orders', sub: 'order + key: one transaction', icon: 'table', at: [3, 0] },
            { id: 'saga', label: 'kl-order-saga', sub: 'Standard workflow', icon: 'workflow', at: [3, 2], tone: 'accent' },
            { id: 'upi', label: 'kl-mock-upi-payment', sub: 'Python · @okdecline fails', icon: 'function', at: [4, 2] },
            { id: 'local', label: 'LocalApi', sub: 'emulator rehearsal only', icon: 'server', at: [0, 2], tone: 'muted' }
          ],
          edges: [
            { from: 'you', to: 'pool', label: 'sign in', style: 'dashed' },
            { from: 'you', to: 'api', label: 'POST /orders' },
            { from: 'api', to: 'fn', label: 'payload 2.0' },
            { from: 'fn', to: 'table', label: 'TransactWriteItems' },
            { from: 'fn', to: 'saga', label: 'StartExecution' },
            { from: 'saga', to: 'table', label: 'reserve, confirm or release' },
            { from: 'saga', to: 'upi', label: 'invoke' },
            { from: 'local', to: 'table', style: 'dotted' }
          ] },
        { type: 'table', caption: 'kl-order-saga, state by state (saga.json, JSONata)', head: ['State', 'Integration', 'What it does', 'When it fails'], rows: [
          ['ReserveStock', '`aws-sdk:dynamodb:transactWriteItems`', 'One transaction: `qty = qty - n` for every line only if `qty >= n`, plus the marker `RESERVATION#<orderId>` (only if new, kept 7 days by TTL)', '`DynamoDb.TransactionCanceledException` goes to WhyNotReserved'],
          ['WhyNotReserved, ReserveBackOff', 'Choice, Wait 1 s', 'Reads the cancellation reasons: `TransactionConflict` (another order held the same item) waits and tries again, up to 5 times; anything else means not enough stock', '`OUT_OF_STOCK` or `STOCK_BUSY`, then MarkOrderFailed'],
          ['MockUpiPayment', '`lambda:invoke` of kl-mock-upi-payment', 'The pivot: collects `totalInr` from the payer\'s UPI ID', '`UpiGatewayTimeout` is retried twice with jitter; `PaymentDeclined` and anything left go to ReleaseStock'],
          ['ConfirmOrder', '`dynamodb:updateItem`', 'Sets the order `CONFIRMED` with the UTR; after the pivot it is retried forward, never compensated', 'Throttling and internal errors retried 6 times'],
          ['ReleaseStock, WhyNotReleased, ReleaseBackOff', '`aws-sdk:dynamodb:transactWriteItems`, Choice, Wait', 'The compensation: adds every line back and deletes the marker only if it exists, so a second run changes nothing; conflicts are tried again until it succeeds', 'A failed condition means the stock was released before: carry on'],
          ['MarkOrderFailed, OrderFailed', '`dynamodb:updateItem`, Fail', 'Sets the order `FAILED` with `failureReason`; the execution ends with that error', 'Throttling retried']
        ] },
        `**Decisions to notice.**

- **The store comes from the token, the price from the table.** The body carries only \`items\` and \`upiVpa\`. \`kl-place-order\` takes the store from the verified \`custom:storeId\` claim, so nobody can order for another store by editing JSON, and reads the price of each product from its stock item, so nobody can choose their own price. That is also why the ID token is used: access tokens carry no custom attributes.
- **One transaction for the order and its key.** The order item and the record \`IDEMPOTENCY#<key>\` are written together, each only if new ({{lesson:m07-l8}}). A repeated key cancels the transaction, and \`ReturnValuesOnConditionCheckFailure: ALL_OLD\` hands back the first record in the cancellation reason, so the replay needs no second read. A different body under the same key (its SHA-256 hash differs) gets 422. There is no \`IN_PROGRESS\` state to expire, unlike {{lesson:m08-l3}}, because nothing is written until everything is.
- **201, then the saga.** The order is created at once and answered with 201 and \`status: PLACED\`; reserving, paying and confirming take a few seconds more, and \`GET /orders/{id}\` shows where it got to. The execution is named after the order, so starting it twice is harmless: the replay branch starts it again on purpose, in case the first start failed.
- **Retry only what can succeed later.** The saga retries a gateway timeout, throttling and transaction conflicts, never a decline or a failed stock condition. The compensation is idempotent because of the marker, as the mistakes of {{lesson:m08-l7}} recommend.
- **A timeout budget from the outside in.** SDK calls get 800 ms an attempt and 2 s in total, the function 10 s, the API's integration 12 s, below the HTTP API's maximum of 30 s ({{lesson:m08-l3}}).
- **SnapStart on the alias, priming without writes.** \`deploy-api.sh\` publishes a version on every run, which is when Lambda runs Init and \`beforeCheckpoint\` and takes the snapshot, then moves \`live\` to it. The API integrates with \`kl-place-order:live\`, never \`$LATEST\`, which would run without the snapshot ({{lesson:m08-l2}}).`
      ],
      steps: [
        { title: 'Build kl-place-order and run its unit tests', md: `\`kl-place-order\` is a Maven project in the package \`com.kiranaloop.orders\`: Java 25, the AWS SDK for Java 2.x {{fact:versions.sdkJava}} through its bill of materials (only the \`dynamodb\` and \`sfn\` clients, with the URLConnection HTTP client), the Lambda event types and \`org.crac\` for the SnapStart hooks. The classes are small on purpose: \`OrderRequest\` validates and hashes the body (an HTTP API has no request validation), \`PlaceOrderService\` holds the rules and can be tested with fakes, \`DynamoOrderStore\` and \`StepFunctionsSaga\` talk to AWS, and \`PlaceOrderHandler\` maps the payload 2.0 event. \`LocalApi\` is not part of the function: it plays API Gateway and Lambda on your machine for the rehearsal. Build both folders; the first build downloads about 20 MB of jars.`,
          code: { lang: 'bash', code: `(cd solution && mvn -q -B package)
grep -h 'Tests run' solution/target/surefire-reports/*.txt
(cd starter && mvn -q -B package)
grep -h 'Tests run' starter/target/surefire-reports/*.txt | grep 'Skipped: [1-9]'
ls solution/target/lib | wc -l`, run: { id: 'm08-lab-build', env: 'bash', transcript: true, cwd: 'labs/m08-orders-api', timeout: 600, normalize: [['Time elapsed: [0-9.]+ s', 'Time elapsed: <t> s']] } },
          expect: `Three test classes and 12 tests with no failures in \`solution/\`, the starter with four skipped tests (the exercises), and 38 runtime jars in \`target/lib\`.` },
        { title: 'Read the base before you deploy it', md: `\`base-cdk/\` is the Module 5 pattern again: a CDK app in Java with pinned versions, unit tests and the cdk-nag AWS Solutions checks. Its tests check the table's keys, both indexes, TTL and point-in-time recovery, the admin-only pool with an immutable \`storeId\`, and a public app client with password sign-in and no OAuth pages. Two cdk-nag findings are acknowledged in the code with written reasons: no MFA for a test user whose random password is reset on every sign-in, and no Plus feature plan, whose threat protection is billed per monthly active user with no free tier.`,
          code: { lang: 'bash', code: `mvn -q -B test
grep -h 'Tests run' target/surefire-reports/*.txt
cdk synth --no-notices -q
jq -r '.Resources[].Type' cdk.out/KlOrdersBase.template.json | sort | uniq -c`, run: { id: 'm08-lab-base-cdk', env: 'bash', transcript: true, cwd: 'labs/m08-orders-api/base-cdk', timeout: 900, normalize: [['Time elapsed: [0-9.]+ s', 'Time elapsed: <t> s']] } },
          expect: `Four tests and no failures, a synth with no cdk-nag error (the CDK CLI also prints a note about feature flags, which does not matter here), and three resources: the table, the user pool and its client. Nothing in the base bills by the hour.` },
        { title: 'Rehearse in AWS Emulator: the base and the stock', md: `Start AWS Emulator in terminal 2 and point terminal 3 at it with \`source ../tools/emulator-env.sh\`. \`base-emulator.sh\` builds what base-cdk deploys, with plain CLI calls and the same names and tags, and refuses to run against a real account. Then seed the stock: three products for ST-PUN-0042, each with its quantity, reorder level and price in ₹. Run \`seed-stock.sh\` again whenever you want the starting quantities back.`,
          code: { lang: 'bash', code: `./base-emulator.sh
./seed-stock.sh`, run: { id: 'm08-lab-base', env: 'emulator', transcript: true, cwd: 'labs/m08-orders-api' } },
          expect: `\`kl-orders\` ACTIVE and on-demand with GSI1 and GSI2, TTL on \`expiresAt\`, the pool with a 12-character password policy and \`custom:storeId\`, and the stock: atta 40 at ₹310, oil 30 at ₹155, toor dal 25 at ₹160.` },
        { title: 'Rehearse: deploy the saga and run it on its own', md: `Read \`solution/saga/saga.json\` and \`solution/saga/upi.py\` with the table above, then run \`solution/deploy-saga.sh\`. It gives each function a log group with 7 days of retention before Lambda creates one without, writes the saga's execution role with exactly three DynamoDB actions on \`kl-orders\` and one function (a transaction needs the permissions of each action inside it; there is no \`TransactWriteItems\` permission), validates the definition and creates the Standard workflow. Then test the saga before any Java exists: put an order item as the handler would, and start an execution named after it. The mock gateway decides by the payer's UPI ID. Predict the atta stock after each of the three orders of 4 bags.`,
          code: { lang: 'bash', code: `solution/deploy-saga.sh
SM="arn:aws:states:ap-south-1:$(aws sts get-caller-identity --query Account --output text):stateMachine:kl-order-saga"
saga() {   # $1 order ID, $2 the UPI ID of the payer: write the order as kl-place-order would, then start its saga
  aws dynamodb put-item --table-name kl-orders --item "{\\"PK\\":{\\"S\\":\\"STORE#ST-PUN-0042\\"},\\"SK\\":{\\"S\\":\\"ORDER#2026-12-26#$1\\"},\\"GSI1PK\\":{\\"S\\":\\"ORDER#$1\\"},\\"GSI1SK\\":{\\"S\\":\\"ORDER\\"},\\"storeId\\":{\\"S\\":\\"ST-PUN-0042\\"},\\"status\\":{\\"S\\":\\"PLACED\\"}}"
  aws stepfunctions start-execution --state-machine-arn "$SM" --name "$1" --query startDate --output text > /dev/null \\
    --input "{\\"orderId\\":\\"$1\\",\\"storeId\\":\\"ST-PUN-0042\\",\\"orderSk\\":\\"ORDER#2026-12-26#$1\\",\\"items\\":[{\\"productId\\":\\"PR-ATTA-5KG\\",\\"qty\\":4}],\\"totalInr\\":1240,\\"upiVpa\\":\\"$2\\"}"
  ./kl-orders.sh wait "$1"
  ./kl-orders.sh stock
}
saga ORD-2026-900001 st-pun-0042@okaxis
saga ORD-2026-900002 st-pun-0042@okdecline
saga ORD-2026-900003 st-pun-0042@oktimeout
echo "failed payment attempts before ORD-2026-900003 was paid: $(aws stepfunctions get-execution-history --execution-arn "\${SM/:stateMachine:/:execution:}:ORD-2026-900003" --query 'length(events[?type==\`TaskFailed\`])' --output text)"
aws dynamodb query --table-name kl-orders --key-condition-expression 'PK = :pk AND begins_with(SK, :r)' \\
  --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"},":r":{"S":"RESERVATION#"}}' --query 'Items[].SK.S' --output text`, run: { id: 'm08-lab-saga', env: 'emulator', transcript: true, cwd: 'labs/m08-orders-api', timeout: 300, normalize: ORDER_NORMALIZE } },
          expect: `ORD-2026-900001 \`SUCCEEDED\` and \`CONFIRMED\` with a UTR, atta 40 → 36. ORD-2026-900002 \`FAILED\` with \`PAYMENT_FAILED: PaymentDeclined; stock released\`, through ReleaseStock and MarkOrderFailed, and atta back at 36: the compensation worked. ORD-2026-900003 failed once with \`UpiGatewayTimeout\`, was retried and confirmed, atta 32. Two reservation markers remain, for the two confirmed orders; the declined order's marker was deleted with the release.` },
        { title: 'Read the handler: where priming happens and what the snapshot must not hold', md: `In \`solution/src/main/java/com/kiranaloop/orders/PlaceOrderHandler.java\` everything in the field initialisers is Init: with SnapStart it runs once per published version, and every new execution environment is restored from the memory it produced. So the fields hold only what is the same everywhere: the clients, the mapper, the configuration. The excerpt shows the two hooks. \`beforeCheckpoint\` primes the request path without a single write, because it runs at publish time against your real table. What must not come from the snapshot is created later: the order ID and its random digits per request (from a \`SecureRandom\`, which Lambda reseeds after a restore), "now" per request, credentials through the default chain, and the environment ID in \`afterRestore\`.`,
          code: { lang: 'java', code: `/** SnapStart: runs once when Lambda publishes a version, just before the snapshot. Prime, but never write. */
@Override
public void beforeCheckpoint(org.crac.Context<? extends Resource> context) throws Exception {
  SdkWarmUp.warmUp(DynamoDbClient.class);                 // the SDK request path, without a network call
  SdkWarmUp.warmUp(SfnClient.class);
  OrderRequest sample = OrderRequest.parse(SAMPLE_ORDER);  // Jackson, validation and hashing
  sample.hash("ST-PUN-0042");
  PlaceOrderService.sagaInput("ORD-2026-000000", "ST-PUN-0042", "ORDER#2026-01-01#ORD-2026-000000", 0, sample);
  ddb.getItem(g -> g.tableName(table).key(Map.of("PK", AttributeValue.fromS("PRIMING"), "SK", AttributeValue.fromS("PRIMING"))));
  if (!sagaArn.isEmpty()) {
    sfn.describeStateMachine(d -> d.stateMachineArn(sagaArn));   // warms the Step Functions client with a read
  }
}

/** SnapStart: runs in every execution environment restored from the snapshot. */
@Override
public void afterRestore(org.crac.Context<? extends Resource> context) {
  environmentId = newEnvironmentId();   // made during Init it would be the same in every restored environment
}`, illustrative: 'An excerpt of solution/src/main/java/com/kiranaloop/orders/PlaceOrderHandler.java; the next step runs it, through LocalApi, against AWS Emulator.' },
          expect: `Find in the file: the clients built once with their time budget, \`register(this)\` in the constructor (the runtime keeps only a weak reference to a hook), and \`PlaceOrderService.randomOrderNumber()\`, called per request.` },
        { title: 'Rehearse: the handler on your machine, through the SnapStart lifecycle', md: `AWS Emulator registers java25 functions but cannot run them, so \`kl-orders.sh\` sends the rehearsal's requests through \`LocalApi\`. It signs the test user in to the emulator's \`kl-store-users\`, puts the token's claims into the payload 2.0 event as the JWT authorizer would (in AWS the authorizer verifies the signature first), creates the handler, calls \`beforeCheckpoint\` and \`afterRestore\` as Lambda does around a snapshot, and sends the request. \`KL_TIMINGS=1\` prints how long each phase took. Place an order of 2 bags of atta and 3 packets of toor dal with a fixed key, wait for its saga, then read the order back.`,
          code: { lang: 'bash', code: `OUT=$(KL_TIMINGS=1 ./kl-orders.sh place --key 7f3c9a12-0042-0001 --item PR-ATTA-5KG:2 --item PR-TOOR-1KG:3 2>&1); echo "$OUT"
ORDER=$(tail -1 <<< "$OUT" | jq -r .orderId)
./kl-orders.sh wait "$ORDER"
./kl-orders.sh get "$ORDER" | tail -1 | jq -c '{orderId, status, totalInr, utr, lines}'
./kl-orders.sh stock`, run: { id: 'm08-lab-local', env: 'emulator', transcript: true, cwd: 'labs/m08-orders-api', timeout: 300, normalize: ORDER_NORMALIZE } },
          expect: `The first sign-in creates the test user. Init and priming take most of the time and happen before the request; the request itself takes a fraction of it: priming moved the first SDK calls off the request path. Then \`HTTP 201\` with a \`Location\` header and \`{"orderId":"ORD-2026-…","status":"PLACED","totalInr":1100,…}\` (2 × ₹310 + 3 × ₹160), the saga \`SUCCEEDED\` through ReserveStock, MockUpiPayment and ConfirmOrder, the order \`CONFIRMED\` with its UTR, and atta 32 → 30, toor dal 25 → 22.` },
        { title: 'Rehearse: force a payment failure, then retry with the same key', md: `Now the two failures of Done. First an order whose payer declines: it is accepted (201), and the saga must put its 5 bags back. Then the store app's retry: the phone timed out on the first order and sends exactly the same request again, with the same \`Idempotency-Key\`. Last, a buggy client that reuses that key for a different order. Predict the three status codes and the stock before you run it.`,
          code: { lang: 'bash', code: `./kl-orders.sh stock
OUT=$(./kl-orders.sh place --key 2b9d41e0-0042-0002 --vpa st-pun-0042@okdecline --item PR-ATTA-5KG:5 2>&1); echo "$OUT"
DECLINED=$(tail -1 <<< "$OUT" | jq -r .orderId)
./kl-orders.sh wait "$DECLINED"
./kl-orders.sh stock
./kl-orders.sh get "$DECLINED" | tail -1 | jq -c '{orderId, status, failureReason}'
# The phone timed out: the same request again, with the same key
./kl-orders.sh place --key 7f3c9a12-0042-0001 --item PR-ATTA-5KG:2 --item PR-TOOR-1KG:3
# A different order under the same key
./kl-orders.sh place --key 7f3c9a12-0042-0001 --item PR-ATTA-5KG:20
aws dynamodb query --table-name kl-orders --key-condition-expression 'PK = :pk AND begins_with(SK, :o)' --select COUNT \\
  --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"},":o":{"S":"ORDER#"}}' --query Count`, run: { id: 'm08-lab-failure', env: 'emulator', transcript: true, cwd: 'labs/m08-orders-api', timeout: 300, normalize: ORDER_NORMALIZE } },
          expect: `The declined order gets 201, its saga ends \`FAILED\` (\`PAYMENT_FAILED: PaymentDeclined; stock released\`) and atta is 30 before and after: the stock went down at ReserveStock and came back at ReleaseStock. The retry gets 201 with **the same order ID** as the previous step and \`Idempotent-Replayed: true\`; the different order gets 422. The store has 5 orders: the three of the saga step, the first order and the declined one. The replay wrote nothing.` },
        { title: 'Rehearse: the function, its version, the alias and the API', md: `Read \`solution/deploy-api.sh\`, then run it. It zips the classes and jars (leaving \`LocalApi\` out), writes a role that may do exactly what the handler does (\`PutItem\`, \`GetItem\` and \`BatchGetItem\` on the table, \`Query\` on GSI1 only, \`StartExecution\` and \`DescribeStateMachine\` on the saga, and logs), creates \`kl-place-order\` with SnapStart on published versions, publishes version 1, points \`live\` at it and builds the API with its JWT authorizer. Then a direct invoke shows what the emulator cannot do, and three calls through the API show what it can: it checks the token as API Gateway does, then fails to run the function.`,
          code: { lang: 'bash', code: `solution/deploy-api.sh
source ./lab-env.sh > /dev/null
TOKEN=$(./token.sh)
FORGED=$(python3 -c "import sys, base64, json; h, p, s = sys.argv[1].split('.'); c = json.loads(base64.urlsafe_b64decode(p + '=' * (-len(p) % 4))); c['custom:storeId'] = 'ST-HYD-0019'; print(h + '.' + base64.urlsafe_b64encode(json.dumps(c).encode()).decode().rstrip('=') + '.' + s)" "$TOKEN")
aws lambda invoke --function-name kl-place-order:live --payload '{}' /dev/null 2>&1 | grep -o 'The runtime java25 is not supported[^,]*'
call() { curl -sS --cacert "$AWS_CA_BUNDLE" -w '  HTTP %{http_code}\\n' -X POST "$API_URL/orders" -H 'Content-Type: application/json' -H 'Idempotency-Key: 5d0c7e21-0042-0003' -d '{"items":[{"productId":"PR-OIL-1L","qty":1}],"upiVpa":"st-pun-0042@okaxis"}' "$@"; }
call
call -H "Authorization: Bearer $FORGED"
call -H "Authorization: Bearer $TOKEN"`, run: { id: 'm08-lab-api', env: 'emulator', transcript: true, cwd: 'labs/m08-orders-api', timeout: 300, normalize: [['https://127\\.0\\.0\\.1:\\d+', 'https://127.0.0.1:<port>']] } },
          expect: `The package (38 jars, about 11 MB), \`kl-place-order\` version 1 on java25 and arm64 with \`PublishedVersions\` and \`On\`, both routes with \`JWT\`, and the integration on \`kl-place-order:live\` with payload 2.0 and 12,000 ms. The direct invoke: \`The runtime java25 is not supported by this emulator\`. Through the API with no token: 401 from the authorizer. The forged token, whose store was edited to ST-HYD-0019: 401, because the signature no longer matches. A valid token: 500, because the request passed the authorizer and the emulator could not run java25. In your account that third call is a 201.` },
        { title: 'Write your own: the five exercises', md: `Fill the gaps in \`starter/\`. Each one says what breaks without it:

1. \`PlaceOrderService.place\`, the \`KeyAlreadyUsed\` branch: replay the first answer when the hash matches (with the order ID, sort key, total and time from the record, and \`replayed = true\`), 422 when it does not. Without it, every retry fails.
2. \`DynamoOrderStore.createRequest\`: the two conditional \`Put\` actions, order first, key record second with \`ALL_OLD\`. Without it nothing is written.
3. \`PlaceOrderHandler.beforeCheckpoint\`: the priming. Without it everything still works, but the first request after each restore pays for class loading: compare the \`KL_TIMINGS\` lines before and after.
4. \`saga/saga.json\`: \`ReleaseStock\`, \`WhyNotReleased\` and \`ReleaseBackOff\`, and the Catch of \`MockUpiPayment\` pointed at \`ReleaseStock\`. Without it a failed payment keeps the stock.
5. \`deploy-api.sh\`: the JWT authorizer and both routes. Without it there is no API, or worse, an open one.

The scripts stop with a message while an exercise is missing, as below. When the Java is done, delete the \`@Disabled\` lines in \`src/test/java\`, run \`(cd starter && mvn -q -B package)\` so the tests check your work, then \`export KL_CODE="$PWD/starter"\` so that \`kl-orders.sh\` and \`verify.sh\` run your handler, and repeat the rehearsal with \`starter/deploy-saga.sh\` and \`starter/deploy-api.sh\` (run \`./cleanup.sh\` against the emulator first for a clean start).`,
          code: { lang: 'bash', code: `starter/deploy-saga.sh
KL_CODE="$PWD/starter" ./kl-orders.sh place --key 9e1f3a77-0042-0004`, run: { id: 'm08-lab-starter', env: 'emulator', transcript: true, cwd: 'labs/m08-orders-api', timeout: 300, expectExit: 'nonzero' } },
          expect: `\`starter/deploy-saga.sh\` stops before it creates anything: "EXERCISE 4 is not done". The starter's handler runs (its priming is empty, so it starts cold) until \`DynamoOrderStore.createRequest\` throws "EXERCISE 2 is not done", which in Lambda would be a function error and a 500 from the API.` },
        { title: 'Deploy the base in your account', md: `Open terminal 1, which is not pointed at the emulator, sign in and deploy base-cdk. The table and the user pool cost nothing while idle except a few kilobytes of storage. Then seed the stock.`,
          code: { lang: 'bash', code: `aws login --profile kl-dev --remote
export AWS_PROFILE=kl-dev
(cd base-cdk && cdk deploy -c expires="$(date -u -d '+2 days' +%F)")
./seed-stock.sh`, illustrative: 'Needs a real AWS account.' },
          expect: `The outputs KlOrdersBase.TableName (\`kl-orders\`), KlOrdersBase.UserPoolId (\`ap-south-1_…\`), KlOrdersBase.AppClientId and KlOrdersBase.Issuer, then the three stock items.` },
        { title: 'Deploy your saga and your API', md: `Build your starter and deploy it. Publishing a SnapStart version takes longer than a plain one, often a minute or two, because Lambda runs Init and \`beforeCheckpoint\`, then snapshots, encrypts and caches the result; \`deploy-api.sh\` waits until the version is \`Active\`. Init with priming appears once in the log group as an \`INIT_REPORT\` line at publish time, not on a request.`,
          code: { lang: 'bash', code: `(cd starter && mvn -q -B package)
starter/deploy-saga.sh
starter/deploy-api.sh`, illustrative: 'Needs a real AWS account: AWS Emulator cannot run java25, so only your account runs kl-place-order on Lambda.' },
          expect: `The same lines as the rehearsal, with your account's ARNs, version 1 \`On\`, and the endpoint \`https://<api-id>.execute-api.ap-south-1.amazonaws.com\`.` },
        { title: 'Place orders through kl-orders-api and read the restore', md: `In your account \`kl-orders.sh\` calls the API with curl and a fresh ID token. Place an order, force a payment failure, and retry with the same key, as in the rehearsal. Then read the function's \`REPORT\` lines: an invocation in a new environment shows \`Restore Duration\` (the SnapStart restore) where a function without SnapStart shows \`Init Duration\`; later invocations in the same environment show neither.`,
          code: { lang: 'bash', code: `OUT=$(./kl-orders.sh place --key 7f3c9a12-0042-0101 --item PR-ATTA-5KG:2); echo "$OUT"
./kl-orders.sh wait "$(tail -1 <<< "$OUT" | jq -r .orderId)"
OUT=$(./kl-orders.sh place --vpa st-pun-0042@okdecline --item PR-ATTA-5KG:5); echo "$OUT"
./kl-orders.sh wait "$(tail -1 <<< "$OUT" | jq -r .orderId)" && ./kl-orders.sh stock
./kl-orders.sh place --key 7f3c9a12-0042-0101 --item PR-ATTA-5KG:2
aws logs filter-log-events --log-group-name /aws/lambda/kl-place-order --filter-pattern '"Restore Duration"' \\
  --query 'events[].message' --output text | tail -3`, illustrative: 'Needs a real AWS account: the call through the API and the SnapStart restore run only on Lambda.' },
          expect: `\`HTTP 201 (via kl-orders-api)\` with an order ID, the declined order 201 and then \`FAILED\` with the stock restored, and the retry 201 with the same order ID and \`Idempotent-Replayed: true\`. A \`REPORT\` line such as \`Duration: 182.40 ms … Restore Duration: 312.55 ms\` for the first call; the exact numbers vary.` }
      ],
      verify: {
        md: `\`verify.sh\` checks the configuration first: the table and its TTL, the pool's \`custom:storeId\` and public client, the Python payment function, the Standard workflow with \`ReleaseStock\` behind the payment's Catch, \`kl-place-order\` on java25 and arm64 with SnapStart, the alias \`live\` on a published version whose SnapStart status is \`On\`, no provisioned concurrency, the integration on the alias with its 12-second timeout, the JWT authorizer of \`kl-store-users\` on both routes, log retention and tags. Then it places three real orders for Done: a new one (201, \`CONFIRMED\`, 2 bags fewer), a declined one (\`FAILED\`, stock unchanged) and a retry of the first with the same key (the same order ID, no new order). Here it ran against AWS Emulator after the rehearsal, so its orders went through \`LocalApi\`, as it says; in your account it calls \`kl-orders-api\`.`,
        code: { lang: 'bash', code: `./verify.sh`, run: { id: 'm08-lab-verify', env: 'emulator', cwd: 'labs/m08-orders-api', timeout: 420, normalize: ORDER_NORMALIZE.concat([['\\(version \\d+\\)', '(version <n>)'], ['version \\d+', 'version <n>']]) } }
      },
      failures: [
        { symptom: '`kl-orders.sh place` answers `HTTP 401 {"message":"Unauthorized"}` although it sends a token, or `HTTP 403 {"error":"the token carries no valid custom:storeId claim"}`.', cause: '401 comes from the JWT authorizer: the token expired (ID tokens last 60 minutes), or the authorizer still trusts an old pool, because base-cdk was destroyed and deployed again and the new pool has a new ID and app client. 403 comes from the function: the request carried an access token, which has no custom attributes, or a user created without `custom:storeId`.', fix: 'Take a fresh token with `./token.sh` (kl-orders.sh does on every call). Compare `aws apigatewayv2 get-authorizers --api-id "$API_ID"` with `source ./lab-env.sh` (POOL_ID, CLIENT_ID) and re-run `deploy-api.sh`, which updates the authorizer. Check the user with `aws cognito-idp admin-get-user --user-pool-id "$POOL_ID" --username owner-st-pun-0042`.' },
        { symptom: 'Every call with a valid token gets `HTTP 500 {"message":"Internal Server Error"}`, and nothing new appears in `/aws/lambda/kl-place-order`.', cause: 'API Gateway may not invoke what the integration names: the permission was added to the function, but the integration points at the alias `live` (or the other way round), so the invoke is refused before any code runs.', fix: 'Compare `aws apigatewayv2 get-integrations --api-id "$API_ID" --query "Items[0].IntegrationUri"` with `aws lambda get-policy --function-name kl-place-order --qualifier live`. The statement must be on the qualifier the integration uses, for `apigateway.amazonaws.com`, with the API\'s `execute-api` ARN as `SourceArn`. `deploy-api.sh` adds it to the alias; re-run it, and turn on access logs with `$context.integrationErrorMessage` to see the reason.' },
        { symptom: 'POST answers `503 {"error":"order ORD-2026-… is saved but its saga did not start; retry with the same Idempotency-Key"}`, or `./kl-orders.sh wait` shows the saga `FAILED` in ReserveStock or ReleaseStock with `DynamoDb.DynamoDbException` and a message that names the missing permission, such as `dynamodb:PutItem`.', cause: 'For the 503: the function could not call `StartExecution`, because `SAGA_ARN` is empty or wrong (the function was deployed before the saga existed) or its role lacks `states:StartExecution` on that ARN. For the saga: its role lacks one of the actions inside a transaction (`PutItem` for the marker, `UpdateItem` for the stock, `DeleteItem` for the release); a transaction is authorised action by action.', fix: 'Read `aws lambda get-function-configuration --function-name kl-place-order:live --query Environment` and the log line in `/aws/lambda/kl-place-order`; run `deploy-saga.sh` before `deploy-api.sh` and deploy again. The order is safe meanwhile: retry with the same key and the replay starts its saga. For the saga, the error names the missing action: put it back with `deploy-saga.sh`, then `aws stepfunctions redrive-execution --execution-arn …:ORD-2026-…`, which resumes at the failed state. A redrive after a failed ReleaseStock releases the stock exactly once.' }
      ],
      cleanup: {
        md: `\`cleanup.sh\` deletes the API first (its routes, integration, authorizer and stage go with it), then \`kl-place-order\` with every version, the alias and its permission, its log group and role, then \`kl-order-saga\` and its role, \`kl-mock-upi-payment\` with its log group and role, then the base: the stack \`KlOrdersBase\` in your account, or what \`base-emulator.sh\` built. A \`kl-orders\` table tagged with another lab is kept. It ends with the sweep. Here it ran against the emulator after \`verify.sh\`.`,
        code: { lang: 'bash', code: `./cleanup.sh`, run: { id: 'm08-lab-cleanup', env: 'emulator', cwd: 'labs/m08-orders-api', timeout: 300, normalize: [['\\d\\d:\\d\\d UTC', '<hh:mm> UTC']] } }
      },
      cost: {
        items: [
          { label: 'Lambda requests: kl-place-order and kl-mock-upi-payment, a few dozen invocations', price: 'lambda.requests.million', qty: 0.0001, per: 'lab' },
          { label: 'Lambda compute on arm64: about 1 GB × 0.5 s per order call plus the small payment function', price: 'lambda.gbsecond.arm', qty: 20, per: 'lab' },
          { label: 'HTTP API requests to kl-orders-api', price: 'apigw.http.million', qty: 0.0001, per: 'lab' },
          { label: 'Step Functions Standard state transitions: 3 to 10 per order, about 20 orders (4,000 transitions a month are free)', price: 'sfn.standard.1k', qty: 0.2, per: 'lab' },
          { label: 'DynamoDB on-demand writes: two transactions and two updates per order, at 2 units per transactional item', price: 'ddb.ondemand.wru.million', qty: 0.001, per: 'lab' },
          { label: 'DynamoDB on-demand reads: prices, GET /orders/{id}, verify.sh', price: 'ddb.ondemand.rru.million', qty: 0.001, per: 'lab' },
          { label: 'DynamoDB storage and point-in-time recovery for a few kilobytes, prorated', price: 'ddb.pitr.gbmonth', qty: 0.001, per: 'month' },
          { label: 'CloudWatch Logs ingestion from both functions (under 1 MB)', price: 'cloudwatch.logs.ingest.gb', qty: 0.001, per: 'lab' },
          { label: 'Cognito user pool kl-store-users: one monthly active user', usdOnce: 0, note: 'Inside the 10,000 Essentials monthly active users that are free each month.' },
          { label: 'SnapStart for a Java function, versions and the alias', usdOnce: 0, note: 'SnapStart has no charge for Java (Python and .NET pay to cache and restore snapshots); versions count only towards the code storage quota.' }
        ],
        sessionHours: 1,
        notes: `Nothing in this lab bills by the hour, so there is no timer: Lambda, API Gateway and Step Functions charge per request or transition, DynamoDB on-demand per request, and the whole lab is a fraction of a cent, mostly inside the always-free Lambda allowance ({{lesson:m08-l6}}). Left in place for a month, it costs only the storage of a few kilobytes and the logs, which expire after 7 days. The one way to turn this design into an hourly bill is provisioned concurrency, which SnapStart cannot be combined with anyway: one 1 GB x86 environment would cost about {{cost:lambda.provisioned.gbsecond.x86 * 3600 * 730}} a month whether or not anyone orders, which is why \`verify.sh\` fails if any is configured. At production volume the saga is the biggest item: about {{cost:sfn.standard.1k * 6}} per 1,000 orders at six transitions each, against {{cost:apigw.http.million / 1000}} for 1,000 API calls.`
      },
      reflection: `The saga answers 201 at once and confirms a few seconds later, so the store app shows "placed" before it knows whether the payment worked. What would you change if the business wanted the store owner to see "paid" or "declined" before the screen moves on: a synchronous Express workflow behind the API, polling \`GET /orders/{id}\`, or a push notification when the saga ends? Say what each choice costs in latency, money and failure handling, and what happens to the 30-second API limit when the UPI switch is slow.`,
      folder: 'labs/m08-orders-api'
    }
  });
})();
