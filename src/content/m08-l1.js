/* Lesson 8.1: the Lambda execution model and concurrency (Event Functions, synchronous, asynchronous and poll-based
   invocation, the execution environment lifecycle, cold starts, memory and CPU, timeouts, /tmp, reserved and
   provisioned concurrency). The emulator example uses a small Python function: AWS Emulator runs Python and Node.js. */
COURSE.addLessons('m08', [{
  id: 'm08-l1',
  num: '8.1',
  title: 'Lambda execution model and concurrency',
  minutes: 60,
  label: 'Core',
  prereqs: ['m01-l1', 'm01-l3', 'm02-l4', 'm05-l4'],
  exam: ['3.2', '2.1', '4.2'],
  simple: `AWS Lambda runs your code only when something asks for it: an API request, a file upload, a message in a queue. Each copy of your code handles one request at a time inside a small isolated environment that Lambda creates when needed, reuses while traffic lasts and removes later. You choose the memory (which also sets the CPU), a time limit and how many copies may run at once; Lambda looks after the servers and the scaling.`,
  analogy: {
    text: `Think of a delivery agency that supplies riders to KiranaLoop on demand. When an order comes in, a rider who is already briefed and waiting takes it at once (a warm start). If every rider is busy, the agency calls in a new one, who first collects a bag, a phone and the route map before he can leave (a cold start). Each rider carries one order at a time. KiranaLoop can tell the agency "never more than 20 riders for us" (reserved concurrency), or pay a retainer to keep 50 briefed riders waiting at the shop during the morning rush (provisioned concurrency).`,
    limit: `A rider remembers yesterday's routes and you can ask for the same rider again; a Lambda execution environment is frozen between requests, can be removed at any moment, and you never choose which one serves a request.`
  },
  how: [
    `### Event Functions: the handler model
A Lambda **function** is your code plus its configuration: runtime (for example \`java25\` or \`python3.15\`), memory, timeout, execution role ({{lesson:m02-l4}}) and environment variables. You write a **handler**, the method Lambda calls with two arguments: the **event** (a JSON document describing what happened) and a **context** object (request ID, time left before the timeout, memory). Code outside the handler, such as static fields and constructors in Java, runs once per execution environment and is then reused.

AWS now calls this original kind of function an {{term:Event Function}}; the console labels it "Event function". Only the name changed: the API (\`CreateFunction\`, \`Invoke\`), the CLI, \`AWS::Lambda::Function\` in CloudFormation and every ARN still say *function*. Two newer kinds sit beside it: {{term:Web Function}}s, where your Node.js HTTP server (or a Python one, in public preview) listens on a port and one environment serves many requests ({{lesson:m08-l6}}), and Lambda MicroVMs, long-lived isolated sandboxes for user or AI-generated code, which this course does not use. In this module, "function" means an Event Function.

### Three ways to invoke a function
The function runs the same way in all three cases. What changes is who waits for the result, who retries and where failures go ({{lesson:m08-l3}}).`,
    { type: 'table', caption: 'How events reach a Lambda function', head: ['Invocation', 'Who calls, and how', 'What the caller gets', 'Retries', 'KiranaLoop example'], rows: [
      ['**Synchronous** (`RequestResponse`)', 'API Gateway, an Application Load Balancer, a function URL, or your code through the SDK; request and response up to 6 MB each', 'The function\'s result or error after it finishes', 'None by Lambda; the caller decides (the AWS SDKs and CLI retry throttles on their own)', '`POST /orders` from the store app to `kl-place-order`'],
      ['**Asynchronous** (`Event`)', 'Amazon S3, Amazon SNS, EventBridge, or `--invocation-type Event`; events up to 1 MB', '`202 Accepted` at once: Lambda has queued the event', 'Function errors twice by default, then a destination or dead-letter queue; throttles for up to 6 hours', 'A new invoice PDF in S3 triggers a WhatsApp notice to the store owner'],
      ['**Poll-based** (an {{term:event source mapping}})', 'Lambda\'s own pollers read SQS, Kinesis, DynamoDB Streams, Amazon MQ, Kafka or DocumentDB and invoke synchronously with a **batch** of records', 'Nothing: nobody outside is waiting', 'Decided by the source: an SQS message returns after its visibility timeout until it reaches the dead-letter queue', '`kl-inventory-q` feeds the stock-reservation function (Module 9)']
    ] },
    `### The execution environment lifecycle
An {{term:execution environment}} is a Firecracker microVM with your runtime and code. By default, Lambda never runs two requests in one environment at the same time, so every concurrent request needs its own.

- **Init** starts any extensions, boots the runtime (for Java, the JVM) and runs your static initialisation. It is limited to 10 seconds; if it takes longer, Lambda retries it at the first invocation under the normal function timeout. Init time is billed and is what users feel as a {{term:cold start}}.
- **Invoke** runs the handler. The function **timeout** (default 3 seconds, maximum 1,800 seconds, that is 30 minutes) covers this whole phase.
- After returning, the environment is **frozen**: no CPU, but memory, open connections and \`/tmp\` stay. The next request can **thaw** and reuse it (a warm start). Unfinished background threads also resume then, so finish your work before the handler returns.
- **Shutdown** happens after a while without traffic, and every few hours even under constant load. A crash or timeout resets the environment, and the next request runs Init again.

In steady production traffic, cold starts usually hit under 1% of requests and take from under 100 ms to more than a second; Java is at the slow end ({{lesson:m08-l2}} fixes that).`,
    { type: 'diagram', id: 'm08-l1-d1', title: 'Two execution environments of kl-place-order during a burst', desc: 'Time runs from left to right in two rows, one per execution environment. In environment A, the first request triggers Init (extensions, runtime start and static code, at most 10 seconds), then Invoke 1 runs the handler. The environment is then frozen, keeping memory, connections and /tmp until Lambda shuts it down after idle time or after a few hours. Request 3 thaws it and runs Invoke 3 as a warm start. Environment B exists only because request 2 arrived while A was busy: it runs its own Init (a second cold start) and then Invoke 2. The number of environments busy at the same time is the function\'s concurrency.', w: 4, h: 2,
      groups: [
        { label: 'Execution environment A', from: [0, 0], to: [3, 0], kind: 'plain' },
        { label: 'Execution environment B (request 2 arrived while A was busy)', from: [0, 1], to: [3, 1], kind: 'plain' }
      ],
      nodes: [
        { id: 'ia', label: 'Init', sub: 'extensions, runtime, static code; max 10 s', icon: 'box', at: [0, 0], tone: 'accent' },
        { id: 'v1', label: 'Invoke 1', sub: 'cold start', icon: 'function', at: [1, 0] },
        { id: 'fz', label: 'Frozen', sub: 'memory and /tmp kept until an idle shutdown', icon: 'disk', at: [2, 0], tone: 'muted' },
        { id: 'v3', label: 'Invoke 3', sub: 'warm start', icon: 'function', at: [3, 0], tone: 'ok' },
        { id: 'ib', label: 'Init', sub: 'a second cold start', icon: 'box', at: [0, 1], tone: 'accent' },
        { id: 'v2', label: 'Invoke 2', sub: 'runs in parallel with Invoke 1', icon: 'function', at: [1, 1] }
      ],
      edges: [
        { from: 'ia', to: 'v1' }, { from: 'v1', to: 'fz' }, { from: 'fz', to: 'v3', label: 'thaw' },
        { from: 'ib', to: 'v2' }
      ] },
    `### Memory, CPU, timeout and /tmp
Memory is the one performance dial: Lambda gives CPU in proportion to it.`,
    { type: 'table', caption: 'The settings that size an Event Function', head: ['Setting', 'Range and default', 'What it really controls'], rows: [
      ['Memory', '128–10,240 MB in 1 MB steps; default 128 MB', 'CPU too: at 1,769 MB the function has one vCPU, below that a share of one. Price is per GB-second: {{price:lambda.gbsecond.x86}} on x86_64, {{price:lambda.gbsecond.arm}} on arm64 (Graviton)'],
      ['Timeout', '1–1,800 seconds; default 3 seconds', 'The longest one invocation may run. Synchronous callers may stop waiting sooner: an HTTP API after 30 seconds, a REST API after 29 seconds by default'],
      ['Ephemeral storage (`/tmp`)', '512–10,240 MB; default 512 MB', 'Scratch disk per environment, kept between warm invocations and never shared. Above 512 MB it costs {{price:lambda.storage.gbsecond}}'],
      ['Architecture', '`x86_64` (default) or `arm64`', 'Every supported runtime offers both; arm64 is about 20% cheaper per GB-second']
    ] },
    `A single-threaded Java function at 512 MB gets under a third of a vCPU, and its JIT compiler and garbage collector compete with your code for it. More memory often makes such a function faster *and* cheaper, because duration falls faster than the price per second rises. That is a simplification: measure it (see "In production").

### Concurrency
{{term:Concurrency}} is the number of requests in flight at the same moment, which equals the number of busy environments. Little's law gives it: concurrency = requests per second × average duration in seconds. At the festival peak of 400 orders a second and 200 ms each, \`kl-place-order\` needs 400 × 0.2 = 80 environments.

- **Account quota:** 1,000 concurrent executions per Region by default, shared by all functions, and requests per second are capped at 10 times that. New accounts start lower and AWS raises the quota automatically with usage, so check \`aws lambda get-account-settings\` before a load test.
- **Scaling rate:** each function can add 1,000 environments every 10 seconds. Requests beyond any limit fail with \`429 TooManyRequestsException\` (throttling).
- {{term:reserved concurrency}} is both a cap and a guarantee for one function, at no charge. It protects a database from a burst and protects the function from noisy neighbours. At least 100 units of the account quota always stay unreserved, and a reservation of 0 switches the function off.
- {{term:provisioned concurrency}} keeps a number of environments initialised, so requests skip Init. It applies to a published version or alias (never \`$LATEST\`), takes a minute or two to allocate, and is billed for as long as it is configured, in five-minute steps ({{price:lambda.provisioned.gbsecond.x86}}, plus a lower duration price while requests run). Beyond it, extra requests spill over to normal on-demand environments, which start cold.`,
    { type: 'widget', widget: 'lambda-sim', preset: 'default', caption: 'kl-place-order at a steady 50 requests a second. Step through the first seconds: concurrency peaks far above 50 × 0.2 = 10 while the first environments run Init, then settles at 10.' }
  ],
  examples: [
    {
      title: 'Cold and warm starts, timeouts and concurrency controls in AWS Emulator',
      intro: `AWS Emulator runs Python and Node.js functions but not Java, so this example uses a ten-line Python stand-in for a stock check; {{lesson:m08-l2}} builds the Java handler. Predict before you read the output: which invocation reports an \`Init Duration\`, and what does a call return when the function's reserved concurrency is 0?`,
      tabs: [
        { label: 'stock.py', lang: 'python', file: 'stock.py', code: `"""kl-stock-check: is a product in stock for a store? Shows what Lambda keeps between invocations."""
import os
import time

COLD = True                                   # module code runs once per environment, during Init
STOCK = {("ST-PUN-0042", "PR-ATTA-5KG"): 37}


def handler(event, context):
    global COLD
    cold, COLD = COLD, False
    if event.get("simulateSlowMs"):            # lets us exceed the timeout on purpose
        time.sleep(event["simulateSlowMs"] / 1000)
    qty = STOCK.get((event.get("storeId"), event.get("productId")), 0)
    tmp = os.statvfs("/tmp")
    return {"qty": qty, "coldStart": cold, "memoryMb": int(context.memory_limit_in_mb),
            "secondsLeft": context.get_remaining_time_in_millis() // 1000,
            "tmpMb": tmp.f_blocks * tmp.f_frsize // 2**20}` },
        { label: 'AWS CLI', lang: 'bash', code: `aws iam create-role --role-name kl-stock-check-role --query Role.Arn --output text \\
  --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}'
zip -q stock.zip stock.py
aws lambda create-function --function-name kl-stock-check --runtime python3.15 --handler stock.handler \\
  --role arn:aws:iam::000000000000:role/kl-stock-check-role --zip-file fileb://stock.zip \\
  --memory-size 512 --timeout 3 --architectures arm64 \\
  --tags project=kiranaloop,lab=m08,owner=purvam,expires=2026-12-31 \\
  --query '{State:State,MemoryMb:MemorySize,TimeoutS:Timeout,TmpMb:EphemeralStorage.Size,Arch:Architectures[0]}'
aws lambda wait function-active-v2 --function-name kl-stock-check
# 1. Two synchronous calls: the first one runs Init, the second reuses the environment
for i in 1 2; do
  aws lambda invoke --function-name kl-stock-check --cli-binary-format raw-in-base64-out \\
    --payload '{"storeId":"ST-PUN-0042","productId":"PR-ATTA-5KG"}' --log-type Tail \\
    --query LogResult --output text out.json | base64 -d | grep REPORT
  cat out.json; echo
done
# 2. A configuration change replaces the environments, so the next call is cold again
aws lambda update-function-configuration --function-name kl-stock-check --memory-size 1769 \\
  --ephemeral-storage Size=1024 --query '[MemorySize,EphemeralStorage.Size]' --output text
aws lambda wait function-updated-v2 --function-name kl-stock-check
aws lambda invoke --function-name kl-stock-check --cli-binary-format raw-in-base64-out \\
  --payload '{"storeId":"ST-PUN-0042","productId":"PR-ATTA-5KG"}' out.json >/dev/null; cat out.json; echo
# 3. Asynchronous and dry-run calls: Lambda answers before, or instead of, running the code
aws lambda invoke --function-name kl-stock-check --invocation-type Event --cli-binary-format raw-in-base64-out \\
  --payload '{"storeId":"ST-PUN-0042"}' async.json
aws lambda invoke --function-name kl-stock-check --invocation-type DryRun --cli-binary-format raw-in-base64-out \\
  --payload '{}' dry.json
# 4. Four seconds of work in a three-second function
aws lambda invoke --function-name kl-stock-check --cli-binary-format raw-in-base64-out \\
  --payload '{"simulateSlowMs":4000}' --query '[StatusCode,FunctionError]' --output text slow.json; cat slow.json; echo
# 5. The account pool, a reservation, and the 100 units that always stay unreserved
aws lambda get-account-settings --query 'AccountLimit.[ConcurrentExecutions,UnreservedConcurrentExecutions]' --output text
aws lambda put-function-concurrency --function-name kl-stock-check --reserved-concurrent-executions 20
aws lambda get-account-settings --query 'AccountLimit.UnreservedConcurrentExecutions'
aws lambda put-function-concurrency --function-name kl-stock-check --reserved-concurrent-executions 950
# 6. Reserved concurrency 0 is the emergency off switch
aws lambda put-function-concurrency --function-name kl-stock-check --reserved-concurrent-executions 0
aws lambda invoke --function-name kl-stock-check --cli-binary-format raw-in-base64-out --payload '{}' zero.json
aws lambda delete-function-concurrency --function-name kl-stock-check
# 7. Provisioned concurrency needs a published version or an alias
aws lambda publish-version --function-name kl-stock-check --query Version --output text
aws lambda create-alias --function-name kl-stock-check --name live --function-version 1 --query AliasArn --output text
aws lambda put-provisioned-concurrency-config --function-name kl-stock-check --qualifier '$LATEST' \\
  --provisioned-concurrent-executions 5
aws lambda put-provisioned-concurrency-config --function-name kl-stock-check --qualifier live \\
  --provisioned-concurrent-executions 5 --query Status --output text
aws lambda get-provisioned-concurrency-config --function-name kl-stock-check --qualifier live \\
  --query '[Status,AllocatedProvisionedConcurrentExecutions]' --output text`, run: { id: 'm08-l1-lifecycle', env: 'emulator', transcript: true, timeout: 240 } }
      ],
      after: `What to notice in this real output from AWS Emulator:

- **Cold, then warm.** Only the first \`REPORT\` line has \`Init Duration\`, and the function itself reports \`coldStart: true\` and then \`false\`: the module-level variable survived because the second call ran in the same, thawed environment. In AWS the same \`REPORT\` line appears in CloudWatch Logs; the emulator's durations and memory figures are its own, not Lambda's.
- **A configuration change means new environments.** After the memory and \`/tmp\` update, the next call is cold again and sees 1,769 MB and 1,024 MB of \`/tmp\`.
- **Asynchronous calls return 202 with an empty body**: the event is queued, and nobody learns here whether the code succeeded ({{lesson:m08-l3}}). \`DryRun\` returns 204 after checking the request and permissions without running anything.
- **A timeout is a function error, not an HTTP error.** \`StatusCode\` is still 200, \`FunctionError\` is \`Unhandled\` and the body says the task timed out after 3 seconds. A synchronous caller has to look at \`FunctionError\`.
- **Concurrency is accounting.** Reserving 20 drops the unreserved pool from 1,000 to 980; asking for 950 fails because 100 units must stay unreserved. With a reservation of 0, the call is throttled with \`TooManyRequestsException\` (reason \`ReservedFunctionConcurrentInvocationLimitExceeded\`) after the CLI's own two retries.
- **Provisioned concurrency** is refused on \`$LATEST\` and accepted on the \`live\` alias. The emulator reports \`READY\` at once; AWS needs a minute or two.

One difference to know: AWS Emulator 1.0.1367 still rejects timeouts above 900 seconds, the old maximum. AWS accepts up to 1,800.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `At 9 a.m. the store app sends 600 \`POST /orders\` requests a second, and \`kl-place-order\` takes 120 ms on average. The account has the default quota. What happens?`, options: [
      { text: 'About 72 environments are busy at once, well inside the quota: no throttling once they have started.', correct: true, why: 'Little\'s law: 600 × 0.12 = 72 concurrent executions. The quota is 1,000 concurrent executions and 10,000 requests a second.' },
      { text: 'It needs 600 environments, because each one handles one request.', correct: false, why: 'Each environment handles one request *at a time*; with 120 ms per request it serves about 8 requests a second.' },
      { text: 'It is throttled, because Lambda allows only 10 requests a second per environment.', correct: false, why: 'The 10× rule applies to the whole quota (10 × 1,000 = 10,000 requests a second), not to each environment.' },
      { text: 'It needs 72,000 environments: 600 × 120.', correct: false, why: 'Duration must be in seconds: 120 ms is 0.12 s.' }
    ] },
    { type: 'fill', prompt: `Function memory can be set from ___ MB to ___ MB. At ___ MB a function has the equivalent of one vCPU, and the timeout can be at most ___ seconds.`, answers: [['128'], ['10240', '10,240'], ['1769', '1,769'], ['1800', '1,800']], explain: `Memory is 128–10,240 MB in 1 MB steps, with CPU in proportion (1,769 MB = one vCPU). The maximum timeout is now 1,800 seconds (30 minutes); older material, and AWS Emulator 1.0.1367, still say 900.` },
    { type: 'widget', widget: 'lambda-sim', preset: 'reserved-throttle', prompt: `kl-place-order receives 150 requests a second at 200 ms each, with reserved concurrency 20. Raise the reserved concurrency until throttling stops once the function is warm. What is the smallest value, and why are some requests still throttled in the first two seconds?`, model: `30, which is what Little's law predicts (150 × 0.2 = 30). From 30 upwards nothing is throttled after the first seconds. At the very start, though, every new environment is busy for its 2-second Init plus 200 ms, so the function briefly needs about ten times more environments; with 30 reserved, roughly 300 requests are throttled while the first environments start. Little's law describes the steady state, and cold starts inflate concurrency, which is one reason to keep headroom above the formula.` }
  ],
  mistakes: [
    { mistake: `Sizing concurrency from requests per second: "we expect 5,000 requests a second, so we need 5,000 concurrency".`, fix: `Use Little's law: requests per second × average duration in seconds. At 200 ms, 5,000 requests a second need 1,000. For very short functions also check the requests-per-second cap, which is 10 times the concurrency quota.` },
    { mistake: `Creating SDK clients, reading configuration and opening connections inside the handler on every call.`, fix: `Do it once during Init: in static fields or the constructor in Java, at module level in Python. Warm invocations then reuse the client and its connections, which saves time and money.` },
    { mistake: `Keeping per-user or per-request data in static fields or \`/tmp\` and assuming it is either shared or gone.`, fix: `Each environment has its own memory and \`/tmp\`, which survive between that environment's requests. They are never shared between environments and they can leak one store's data into the next request. Keep shared state in DynamoDB, S3 or ElastiCache, and clear what you write to \`/tmp\`.` },
    { mistake: `Setting the maximum timeout "to be safe" on a function behind API Gateway.`, fix: `API Gateway stops waiting after 29 seconds (REST API, default) or 30 seconds (HTTP API), but the function keeps running and is billed. Set the function timeout a little below the caller's, and the SDK timeouts below that ({{lesson:m08-l3}}).` },
    { mistake: `Expecting reserved concurrency to warm the function, or trying to put provisioned concurrency on \`$LATEST\`.`, fix: `Reserved concurrency only caps and guarantees capacity; it starts nothing. Provisioned concurrency does pre-initialise environments, but only on a published version or an alias, and it costs money for as long as it is configured.` }
  ],
  production: `### Tune memory with data
Use AWS Lambda Power Tuning (an open-source Step Functions tool) or the memory recommendations in AWS Compute Optimizer to run the function at several memory sizes and compare duration and cost. For Java, start at 1,024 MB or more and let the measurements decide. Try \`arm64\`: Java runs on Graviton without code changes and the GB-second is about 20% cheaper.

### Protect what is behind the function
Lambda scales faster than most databases. Give \`kl-place-order\` reserved concurrency that matches what DynamoDB or an RDS Proxy can absorb (Module 7), and alarm on the \`Throttles\`, \`ConcurrentExecutions\` and \`Errors\` metrics. A throttle you chose is better than a database that falls over.

### Pay for warmth only when it matters
Provisioned concurrency for 50 environments of 1 GB costs about {{cost:lambda.provisioned.gbsecond.x86 * 50 * 3600}} for every hour it is on, whether requests arrive or not. Schedule it with Application Auto Scaling for the morning ordering rush and festival sales, and switch it off at night. For Java, SnapStart ({{lesson:m08-l2}}) usually removes most of the cold-start pain at no extra cost, so try it first.

### Security and operations
Each function gets its own execution role with least privilege ({{lesson:m02-l4}}). Set a log retention on its CloudWatch log group, because Lambda creates the group without one. Tag every function (\`project=kiranaloop\`, \`lab=m08\`, \`owner=purvam\`, \`expires\`) so the clean-up sweep can find it.`,
  deeper: `### Init in detail
Init has three parts: extension init, runtime init and function init. With provisioned concurrency or SnapStart, Init may run for up to 15 minutes (130 seconds or the function timeout, whichever is higher, capped at 900 seconds), because it happens before any request waits. On-demand functions keep the 10-second limit. Lambda sometimes initialises an environment shortly before a request arrives, so you may see a gap between Init and Invoke in traces; do not depend on it. After a crash or timeout, the next request runs a "suppressed init" whose time is added to that invocation's duration rather than reported as \`Init Duration\`.

### Where concurrency limits bite
The scaling rate is per function, so two functions can each add 1,000 environments every 10 seconds, but they share the account quota. Provisioned concurrency is allocated at up to 6,000 environments a minute per function, and none of it serves requests until the whole amount is ready. If the provisioned concurrency of all versions and aliases adds up to the function's reserved concurrency, every invocation runs on provisioned environments and \`$LATEST\` is throttled.

### Beyond one request per environment
Lambda Managed Instances run Event Functions on EC2 capacity that Lambda manages in your account; there one environment can serve several requests at once, and asynchronous and event source mapping invocations may run for up to 90 minutes. Web Functions also serve many requests per environment ({{lesson:m08-l6}}). Both change the concurrency maths above, which assumes the default one request per environment.`,
  interview: {
    answer: `When a request arrives, Lambda looks for a free, warm execution environment for that function. If there is none, it creates one: it starts the runtime and runs my initialisation code, which is the cold start, and then calls the handler. After the response the environment is frozen and reused for later requests, but each environment handles one request at a time, so concurrency equals requests per second times duration. I size memory by measuring, because memory also sets CPU. I use reserved concurrency to cap a function so it cannot overload the database, and provisioned concurrency or SnapStart when cold-start latency matters, for example on the KiranaLoop order API during a sale.`,
    followups: [
      { q: 'Reserved or provisioned concurrency: what is the difference?', a: 'Reserved concurrency is a free cap and guarantee: at most N environments for this function, and N kept out of the shared pool. Provisioned concurrency keeps N environments initialised on a version or alias so requests skip Init; it is billed for as long as it is configured, and extra requests spill over to normal, cold environments.' },
      { q: 'A function behind API Gateway sometimes takes 40 seconds. What happens?', a: 'API Gateway stops waiting after 29 or 30 seconds and returns an error to the client, but the function carries on until it finishes or hits its own timeout, and I pay for that time. The client may retry and create duplicate work, so I keep the function timeout below API Gateway\'s, move long work to an asynchronous path such as SQS or Step Functions, and make the operation idempotent.' }
    ]
  },
  recall: {
    line: 'One request per environment; concurrency = requests per second × duration; Init (max 10 s) is the cold start; memory 128–10,240 MB sets CPU (1,769 MB = 1 vCPU); timeout up to 1,800 s; /tmp 512–10,240 MB; 1,000 account concurrency by default; reserved = cap and guarantee, provisioned = pre-initialised and billed.',
    cards: [
      { front: 'Synchronous, asynchronous and poll-based invocation: who retries?', back: 'Synchronous: the caller (Lambda does not). Asynchronous: Lambda, twice for function errors and for up to 6 hours for throttles, then a destination or DLQ. Poll-based: the source, for example SQS through the visibility timeout and maxReceiveCount.' },
      { front: 'What survives between two warm invocations of the same environment?', back: 'Static fields and objects created during Init, open connections, files in /tmp and unfinished background threads. Nothing is shared between different environments.' },
      { front: 'How do you calculate the concurrency a function needs?', back: 'Little\'s law: average requests per second × average duration in seconds. 400 orders a second at 200 ms need 80 concurrent executions.' },
      { front: 'Reserved concurrency of 0: what does it do?', back: 'It throttles every invocation of the function: synchronous callers get 429 TooManyRequestsException, and asynchronous events go to the on-failure destination or DLQ. It is the emergency off switch, for example to stop a recursive loop.' }
    ]
  },
  quick: [
    { id: 'm08-l1-q1', type: 'single', stem: 'An S3 event notification invokes a function whenever a store uploads an invoice PDF. Which invocation type is it, and what does S3 receive?', options: [
      { text: 'Asynchronous: Lambda queues the event and S3 gets an immediate acknowledgement; Lambda handles retries.', correct: true, why: 'S3, SNS and EventBridge invoke functions asynchronously. Lambda keeps the event in its own queue and retries function errors twice by default.' },
      { text: 'Synchronous: S3 waits for the function\'s result and retries if it fails.', correct: false, why: 'S3 does not wait for the function; synchronous callers are API Gateway, load balancers, function URLs and direct SDK calls.' },
      { text: 'Poll-based: an event source mapping reads the bucket for new objects.', correct: false, why: 'Event source mappings read queues and streams such as SQS, Kinesis and DynamoDB Streams, not S3 buckets.' },
      { text: 'Synchronous, but S3 gives up after 30 seconds.', correct: false, why: 'That limit belongs to API Gateway HTTP APIs, a synchronous caller.' }
    ] },
    { id: 'm08-l1-q2', type: 'multi', stem: 'Which statements about provisioned concurrency are true? (Choose two.)', options: [
      { text: 'It is configured on a published version or an alias, not on $LATEST.', correct: true, why: 'Lambda refuses provisioned concurrency on the unpublished version, as the example showed.' },
      { text: 'It is billed for as long as it is configured, even when no requests arrive.', correct: true, why: 'You pay per GB-second of configured concurrency, plus a lower duration price for requests that run on it.' },
      { text: 'Requests beyond the provisioned amount are throttled.', correct: false, why: 'They spill over to on-demand environments (with cold starts), unless reserved concurrency caps the function.' },
      { text: 'It is free, like reserved concurrency.', correct: false, why: 'Only reserved concurrency is free.' }
    ] },
    { id: 'm08-l1-q3', type: 'short', stem: 'A function takes 250 ms per request and receives 2,000 requests a second. How many concurrent executions does it need?', accept: ['500', 're:^500\\s*(concurrent( executions)?|environments)?$'], explain: 'Little\'s law: 2,000 × 0.25 = 500 concurrent executions, within the default quota of 1,000.' }
  ],
  refs: [
    { title: 'Understanding the Lambda execution environment lifecycle (AWS Lambda Developer Guide)', url: 'https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtime-environment.html' },
    { title: 'Understanding Lambda Event Function scaling (AWS Lambda Developer Guide)', url: 'https://docs.aws.amazon.com/lambda/latest/dg/lambda-concurrency.html' },
    { title: 'Lambda quotas (AWS Lambda Developer Guide)', url: 'https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html' }
  ]
}]);
