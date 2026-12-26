/* Lesson 8.6 (30 minutes): Lambda cost, quotas and Web Functions: request and GB-second maths, the always-free
   allowance and the Free plan, account concurrency quotas, the break-even against Fargate, Lambda Managed
   Instances, and Lambda Web Functions (with Lambda MicroVMs at awareness level). Task m08b. */
COURSE.addLessons('m08', [{
  id: 'm08-l6',
  num: '8.6',
  title: 'Lambda cost, quotas and Web Functions',
  minutes: 30,
  label: 'High priority',
  prereqs: ['m08-l1', 'm08-l2', 'm05-l5'],
  exam: ['4.2', '3.2'],
  simple: `Lambda bills an Event Function for each request and for compute time in GB-seconds: the memory you configure multiplied by how long the code runs. One million requests and 400,000 GB-seconds a month are always free, and on the Free plan anything beyond that is paid from your credits. Lambda is cheapest for spiky or modest traffic; for steady, busy traffic, containers that serve many requests at once cost less. Web Functions, launched in October 2026, run an ordinary HTTP server on Lambda and bill active CPU time instead of waiting time.`,
  analogy: {
    text: `An Event Function is an auto-rickshaw with a meter: a fixed charge when you get in (the request) and a rate per minute that depends on the size of the vehicle (memory × time). For a few trips a day it is far cheaper than renting a car for the month, which is what an always-on container is. If you travel all day, every day, the rented car wins. A Web Function is a shared taxi whose meter runs only while the engine works: several passengers share each ride.`,
    limit: `A shared taxi's meter does stop at traffic lights, but a Web Function still pays for its memory while it waits between passengers, so a quiet Web Function can cost more than an Event Function.`
  },
  how: [
    `### What an Event Function costs
An {{term:Event Function}} (the classic Lambda function, renamed in October 2026 with no code change) is billed for two things:

- **Requests:** {{price:lambda.requests.million}}. Asynchronous events count one request per 256 KB, plus one per extra 64 KB.
- **Duration** in {{term:GB-second}}s: memory in GB × billed seconds, rounded up to 1 ms per invocation, at {{price:lambda.gbsecond.arm}} on Arm (Graviton) or {{price:lambda.gbsecond.x86}} on x86. Since 1 August 2025 the Init phase of a cold start is billed too, for every function.

\`kl-place-order\` at 1,024 MB and 120 ms uses 0.12 GB-seconds per request, so a million orders cost {{cost:lambda.requests.million + lambda.gbsecond.arm * 120000}} on Arm. Memory buys CPU in proportion (1,769 MB is one vCPU), so more memory often shortens the run, and the cost per request can stay flat while latency falls: measure, do not guess.

Extras: \`/tmp\` above 512 MB ({{price:lambda.storage.gbsecond}}); provisioned concurrency, {{price:lambda.provisioned.gbsecond.x86}} for every configured environment around the clock plus a lower duration rate; SnapStart, free for Java, billed on Python and .NET. Around the function sit costs that are often bigger: API Gateway ({{price:apigw.http.million}} for an HTTP API), CloudWatch Logs ({{price:cloudwatch.logs.ingest.gb}} ingested) and data transfer.

### The always-free allowance and the Free plan
Every account gets **1 million requests and 400,000 GB-seconds of Event Function compute each month**, with no end date, across all Regions and both architectures. That is about 3.3 million calls of \`kl-place-order\`. On the Free plan the allowance is used first and your credits pay for the rest, until the plan ends after six months or when the credits run out ({{lesson:m01-l4}}). API Gateway's million free calls a month is a 12-month offer for accounts opened before 15 July 2025, not an always-free allowance, so on the Free plan API calls are paid from credits from the first one.

### Concurrency quotas
- **1,000 concurrent executions per Region** by default, shared by every function, raised on request to tens of thousands. New accounts start **lower** (concurrency and memory) and AWS raises them with usage: check \`aws lambda get-account-settings\` before a load test.
- Each function adds up to **1,000 execution environments every 10 seconds**; synchronous calls are limited to 10 a second per unit of concurrency.
- **Reserved concurrency** must leave at least 100 units unreserved, so a new account with a low quota may not be able to reserve any.
- Quotas are per Region (ap-south-2 needs its own before the Module 13 drill). Request increases in Service Quotas (code \`L-B99A9384\` for concurrent executions) days before a festival sale.`,
    { type: 'widget', widget: 'lambda-sim', preset: 'provisioned', caption: 'Provisioned concurrency removes cold starts for the first 50 concurrent requests and shows what keeping those environments costs every hour, whether or not requests arrive.' },
    `### When containers are cheaper
An Event Function environment serves **one request at a time**, and you pay for its memory for the whole request, including time spent waiting on DynamoDB. A Fargate task ({{term:Fargate}}, Module 10) costs the same every second it runs, busy or idle, but one task serves many requests at once. So Lambda wins for spiky, low or unpredictable traffic and anything that should cost nothing at night; containers win for steady traffic that keeps them busy. The worked example finds the crossover for \`kl-place-order\`.

Between the two sits **Lambda Managed Instances**: Event Functions on EC2 instances that Lambda runs and patches in your VPC, each environment serving several requests at once, billed at the EC2 price plus a 15% management fee and {{price:lambda.requests.million}} (Savings Plans apply to the EC2 part). It suits high, steady volumes with the Lambda programming model.

### Lambda Web Functions
A {{term:Web Function}} runs your own HTTP server listening on a port: Express or Hono on Node.js 24 or 26, with Python 3.15 in preview and no Java runtime. Lambda gives it an HTTPS endpoint (IAM or application-managed authentication), runs environments that each serve up to 64 concurrent requests by default, scales them to zero, streams responses and can serve several Regions behind one endpoint. A request may run 30 seconds by default, up to 900.

It is billed per request ({{price:lambda.web.request.million}}), per **active** CPU second ({{price:lambda.web.vcpu.second}}) and per GB-second of memory **held** while each environment exists, idle time included ({{price:lambda.web.memory.gbsecond}}); Arm only. Waiting on a database costs almost nothing, so Web Functions suit slow, I/O-bound endpoints and server-side rendered sites. At launch on 12 October 2026 they ran in five Regions (N. Virginia, Ohio, Oregon, Tokyo, Ireland), not Mumbai, although the Mumbai price list already shows their rates: check AWS Capabilities by Region before planning on them. KiranaLoop's Java order API stays on Event Functions; a future Node.js storefront is a candidate.

**Lambda MicroVMs** (generally available since June 2026, in Mumbai since August 2026) are a third form: isolated, suspendable virtual machines for running code that users or AI tools write, for up to 8 hours. KiranaLoop's APIs do not need them.`
  ],
  examples: [
    {
      title: 'Price the order API, find the break-even with Fargate, and read your quotas',
      intro: `The Python tab computes what AWS meters for KiranaLoop's order API under stated assumptions (2 orders per store a day, 4 status checks per order, a 3-day Diwali sale at 20 times normal traffic, Arm functions). It runs locally with no AWS calls; the table after the run turns the quantities into money. The second tab reads the concurrency quotas in AWS Emulator and tries to break them.`,
      tabs: [
        { label: 'lambda_bill.py', lang: 'python', code: `"""Billable quantities for KiranaLoop's order API on Lambda, and the same work on Fargate.

Prices change, so this computes what AWS meters: requests, GB-seconds, vCPU-seconds and task-hours.
The table after the run turns them into money with current ap-south-1 prices.
"""
import math

DAY = 86_400
MONTH = 30 * DAY                      # a 30-day month keeps the numbers readable
FREE_REQUESTS, FREE_GB_S = 1_000_000, 400_000   # always free, every month, per account


def gb_seconds(requests, memory_mb, avg_ms):
    """Event Functions bill configured memory x duration (rounded up to 1 ms per invocation)."""
    return requests * (memory_mb / 1024) * (avg_ms / 1000)


# Assumptions (measure your own): 20,000 stores place 2 orders a day; each order is followed by 4 status checks.
place = {"memory_mb": 1024, "avg_ms": 120}   # kl-place-order, Java 25 with SnapStart, arm64
status = {"memory_mb": 512, "avg_ms": 25}    # kl-get-order, arm64
months = {"normal month": 40_000 * 30, "Diwali month": 40_000 * 27 + 800_000 * 3}   # 3 sale days at 20x

print("1) KiranaLoop order API on Lambda (arm64)")
print(f"   {'':<14}{'requests':>12}{'GB-seconds':>13}{'billable req':>14}{'billable GB-s':>15}")
for name, orders in months.items():
    req = orders * 5
    gbs = gb_seconds(orders, **place) + gb_seconds(orders * 4, **status)
    print(f"   {name:<14}{req:>12,}{gbs:>13,.0f}{max(0, req - FREE_REQUESTS):>14,}{max(0, gbs - FREE_GB_S):>15,.0f}")

print("2) The same million kl-place-order requests at different memory sizes (measured durations)")
for memory_mb, avg_ms in ((512, 260), (1024, 120), (1769, 75), (2048, 70)):
    print(f"   {memory_mb:>5} MB x {avg_ms:>3} ms = {gb_seconds(1_000_000, memory_mb, avg_ms):>9,.0f} GB-seconds")

print("3) Steady traffic: Lambda (1,024 MB, 120 ms, arm64) or Fargate tasks (1 vCPU, 2 GB, arm64)")
PER_TASK_RPS = 25                     # assumption: one task serves 25 requests a second at about 70% CPU
print(f"   {'req/s':>6}{'requests a month':>18}{'Lambda GB-s':>14}{'tasks':>7}{'task-hours':>12}")
for rps in (1, 5, 10, 25, 50, 100):
    req = rps * MONTH
    tasks = max(2, math.ceil(rps / PER_TASK_RPS))      # never fewer than 2, one per Availability Zone
    print(f"   {rps:>6}{req:>18,}{gb_seconds(req, 1024, 120):>14,.0f}{tasks:>7}{tasks * 720:>12,}")

print("4) An I/O-bound endpoint at 10 requests a second, 5 ms of CPU per request, 512 MB")
req = 10 * MONTH
for wait_ms in (25, 800):            # 25 ms: a DynamoDB read; 800 ms: waiting for a distributor's server
    print(f"   {wait_ms:>3} ms per request  Event Function: {req:,} requests, {gb_seconds(req, 512, wait_ms):,.0f} GB-seconds")
concurrent = 10 * 0.8                 # Little's law at 800 ms: 8 requests in flight, far below 64 per environment
print(f"   Web Function (both cases, {concurrent:.0f} in flight, one 0.5 GB environment all month): "
      f"{req:,} requests, {req * 0.005:,.0f} vCPU-seconds, {0.5 * MONTH:,.0f} GB-seconds of memory")`, run: { id: 'm08-l6-bill', env: 'python' } },
        { label: 'Quotas (AWS CLI)', lang: 'bash', code: `aws lambda get-account-settings --query AccountLimit --output json
aws service-quotas get-service-quota --service-code lambda --quota-code L-B99A9384 --query 'Quota.{name:QuotaName,value:Value,adjustable:Adjustable}' --output json

printf 'def handler(event, context):\\n    return {"statusCode": 200}\\n' > get_order.py
python3 -m zipfile -c get_order.zip get_order.py
ROLE_ARN=$(aws iam create-role --role-name kl-get-order-role --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}' --query Role.Arn --output text)
aws lambda create-function --function-name kl-get-order --runtime python3.15 --handler get_order.handler --role "$ROLE_ARN" --zip-file fileb://get_order.zip --memory-size 512 --architectures arm64 --tags project=kiranaloop,lab=m08,owner=purvam,expires=2027-01-31 --query '[FunctionName,MemorySize,Architectures[0]]' --output text
aws lambda wait function-active-v2 --function-name kl-get-order

# Reserved concurrency: at least 100 units must stay unreserved for every other function
aws lambda put-function-concurrency --function-name kl-get-order --reserved-concurrent-executions 950
aws lambda put-function-concurrency --function-name kl-get-order --reserved-concurrent-executions 200
aws lambda get-account-settings --query 'AccountLimit.{quota:ConcurrentExecutions,unreserved:UnreservedConcurrentExecutions}' --output json

# Provisioned concurrency needs a version or alias, and must fit inside the reservation
VERSION=$(aws lambda publish-version --function-name kl-get-order --query Version --output text)
aws lambda create-alias --function-name kl-get-order --name live --function-version "$VERSION" --query Name --output text
aws lambda put-provisioned-concurrency-config --function-name kl-get-order --qualifier live --provisioned-concurrent-executions 300
aws lambda put-provisioned-concurrency-config --function-name kl-get-order --qualifier live --provisioned-concurrent-executions 10 --query '{requested:RequestedProvisionedConcurrentExecutions,status:Status}' --output json
aws lambda delete-provisioned-concurrency-config --function-name kl-get-order --qualifier live && echo "provisioned concurrency removed: it bills every hour it exists"

# Memory stops at 10,240 MB
aws lambda update-function-configuration --function-name kl-get-order --memory-size 10241`, run: { id: 'm08-l6-quotas', env: 'emulator', transcript: true, expectExit: 'nonzero' } }
      ],
      after: `Turning the quantities into ap-south-1 money (Arm prices, before credits):

| Case | Lambda | Compare with |
| --- | --- | --- |
| 1. Normal month (6 million requests) | Requests {{cost:lambda.requests.million * 5}}; compute free (204,000 GB-seconds is inside the 400,000) | The HTTP API in front: {{cost:apigw.http.million * 6}} |
| 1. Diwali month (17.4 million) | {{cost:lambda.requests.million * 16.4 + lambda.gbsecond.arm * 191600}} | The HTTP API: {{cost:apigw.http.million * 17.4}} |
| 2. Memory for 1 million orders | 512 MB {{cost:lambda.gbsecond.arm * 130000}}, 1,024 MB {{cost:lambda.gbsecond.arm * 120000}}, 1,769 MB {{cost:lambda.gbsecond.arm * 129565}}, 2,048 MB {{cost:lambda.gbsecond.arm * 140000}} | Latency falls from 260 ms to 70 ms for about the same price |
| 3. Steady 1 request a second | {{cost:lambda.requests.million * 2.592 + lambda.gbsecond.arm * 311040}} | Two Fargate tasks: {{cost:1440 * (fargate.vcpu.hour.arm + 2 * fargate.gb.hour.arm)}} |
| 3. Steady 5 a second | {{cost:lambda.requests.million * 12.96 + lambda.gbsecond.arm * 1555200}} | Two tasks: {{cost:1440 * (fargate.vcpu.hour.arm + 2 * fargate.gb.hour.arm)}} |
| 3. Steady 10 a second | {{cost:lambda.requests.million * 25.92 + lambda.gbsecond.arm * 3110400}} | Two tasks: {{cost:1440 * (fargate.vcpu.hour.arm + 2 * fargate.gb.hour.arm)}} |
| 3. Steady 50 a second | {{cost:lambda.requests.million * 129.6 + lambda.gbsecond.arm * 15552000}} | Two tasks: {{cost:1440 * (fargate.vcpu.hour.arm + 2 * fargate.gb.hour.arm)}} |
| 3. Steady 100 a second | {{cost:lambda.requests.million * 259.2 + lambda.gbsecond.arm * 31104000}} | Four tasks: {{cost:2880 * (fargate.vcpu.hour.arm + 2 * fargate.gb.hour.arm)}} |
| 4. I/O-bound, 25 ms per request | Event Function {{cost:lambda.requests.million * 25.92 + lambda.gbsecond.arm * 324000}} | Web Function {{cost:lambda.web.request.million * 25.92 + lambda.web.vcpu.second * 129600 + lambda.web.memory.gbsecond * 1296000}} |
| 4. I/O-bound, 800 ms per request | Event Function {{cost:lambda.requests.million * 25.92 + lambda.gbsecond.arm * 10368000}} | Web Function {{cost:lambda.web.request.million * 25.92 + lambda.web.vcpu.second * 129600 + lambda.web.memory.gbsecond * 1296000}} |

What to notice:

- **At KiranaLoop's normal volume Lambda's compute is free** and the request charge is small; the HTTP API in front costs more than the functions, so look at API Gateway, logs and data transfer before tuning memory.
- **Memory is a latency setting more than a cost setting** in this range: four sizes cost within about 15% of each other.
- **The crossover with Fargate** lies between 5 and 10 requests a second of steady traffic, under these assumptions; beyond it each extra request on Lambda costs money while the tasks still have room. Fargate's line does not include the ALB that a container service needs ({{price:elb.alb.hour}} plus capacity units), and Lambda's does not include API Gateway: compare whole paths.
- **Web Functions** cost more than an Event Function for a fast endpoint, because their memory is paid all month and their request price is higher, but far less when each request waits 800 ms on another system, because waiting uses no CPU.
- **Quotas in the emulator**: the account has 1,000 concurrent executions, and reserving 950 for one function failed because 100 must stay unreserved. Provisioned concurrency of 300 failed because it exceeds the function's reservation of 200; 10 succeeded, and was removed at once because it bills every hour. Memory above 10,240 MB is refused. A new real account may show a much lower quota than 1,000 here.`
    }
  ],
  tryIt: [
    { type: 'fill', prompt: `\`kl-place-order\` runs at 1,024 MB for an average of 120 ms and receives 1.2 million requests a month: that is ___ GB-seconds. At 2,048 MB it runs in 70 ms: ___ GB-seconds. The always-free allowance is ___ GB-seconds a month.`, answers: [['144000', '144,000'], ['168000', '168,000'], ['400000', '400,000']], explain: `GB-seconds = requests × memory in GB × seconds: 1,200,000 × 1 × 0.12 = 144,000, and 1,200,000 × 2 × 0.07 = 168,000. Doubling the memory raised the GB-seconds by a sixth but cut latency by 50 ms. Both fit inside the 400,000 free GB-seconds, so only the requests beyond the first million are billed: {{cost:lambda.requests.million * 0.2}}.` },
    { type: 'widget', widget: 'lambda-sim', preset: 'provisioned', prompt: `Run the **Provisioned concurrency for the burst** preset. What does keeping 50 environments of 1,024 MB provisioned cost per hour and per month, and what happens to requests beyond the 50th concurrent one? Then set provisioned concurrency to 0, turn **SnapStart** on and run it again: what changes in the cold starts and in the fixed cost?`, model: `Fifty provisioned environments of 1 GB cost about {{cost:lambda.provisioned.gbsecond.x86 * 50 * 3600}} an hour, {{cost:lambda.provisioned.gbsecond.x86 * 50 * 3600 * 730}} for a 730-hour month, before a single request (the widget uses the x86 price; Arm is 20% less). Requests beyond 50 at once spill over to on-demand environments, which start cold, so the burst still shows cold starts once concurrency passes 50. With provisioned concurrency at 0 and SnapStart on, every new environment starts cold again, but each cold start is a snapshot restore of a few hundred milliseconds instead of a 2-second Init, and the fixed cost is zero: SnapStart has no extra charge for Java. For KiranaLoop's order API, SnapStart is the default and provisioned concurrency is a festival-day tool with a schedule that removes it afterwards.` },
    { type: 'open', prompt: `KiranaLoop's analytics team proposes moving \`kl-place-order\` (1,024 MB, 120 ms, Java 25 with SnapStart) to two Fargate tasks behind an ALB "because containers are cheaper". Normal traffic averages 1.4 orders a second with a peak of 30 a second before the morning delivery slot, and 400 a second during the Diwali sale. Write four to six sentences: what do you recommend, and what numbers would change your mind?`, checklist: [
      'Computes or estimates the Lambda cost at 1.4 requests a second as well below two always-on tasks plus an ALB',
      'Notes the peaks: 30 a second at 120 ms is only about 4 concurrent executions, but 400 a second needs about 48 and the tasks would need to scale out in time',
      'Keeps Lambda for now, and names the crossover: steady traffic above roughly 5 to 10 requests a second makes containers (or Lambda Managed Instances) worth a look',
      'Compares whole paths: API Gateway versus ALB, logs, operations effort',
      'Suggests measuring with real metrics (Duration, ConcurrentExecutions) before deciding'
    ], model: `Keep \`kl-place-order\` on Lambda. At an average of 1.4 orders a second it handles about 3.6 million requests and 435,000 GB-seconds a month, roughly {{cost:lambda.requests.million * 2.6 + lambda.gbsecond.arm * 35000}} after the free allowance, while two always-on Arm tasks cost {{cost:1440 * (fargate.vcpu.hour.arm + 2 * fargate.gb.hour.arm)}} plus an ALB at {{cost:elb.alb.hour * 720}} before capacity units. The peaks favour Lambda too: 30 orders a second needs about 4 concurrent executions and the Diwali peak of 400 about 48, which Lambda reaches in seconds while containers must scale out ahead of time. I would revisit the choice if steady traffic stayed above 5 to 10 a second most of the day, if the function's duration grew because it waits on slow services, or if an existing ECS cluster and ALB could be shared, and I would decide from a month of real Duration and ConcurrentExecutions metrics, not from planning averages.` }
  ],
  mistakes: [
    { mistake: `Pricing a Lambda design from requests and GB-seconds alone, and being surprised by the bill.`, fix: `Add the parts around the function: API Gateway requests, CloudWatch Logs ingestion (a chatty logger can cost more than Lambda), provisioned concurrency hours, NAT gateway traffic for functions in a VPC, and data transfer. Tag everything and check Cost Explorer by service.` },
    { mistake: `Planning a load test or a sale against the default 1,000 concurrency on a new account.`, fix: `Run \`aws lambda get-account-settings\` first: new accounts start lower and are raised automatically with usage. Request an increase in Service Quotas days ahead, in every Region you use, and set reserved concurrency only where a downstream system needs protecting.` },
    { mistake: `Leaving provisioned concurrency switched on after a festival sale.`, fix: `It bills for every configured environment every hour. Schedule it with Application Auto Scaling (scale up before the sale, back to zero after), alarm on its cost, and prefer SnapStart for Java, which is free.` },
    { mistake: `Choosing the lowest memory setting "to save money".`, fix: `CPU scales with memory, so a 128 MB Java function may run so long that it costs more and times out. Measure duration at several sizes (the open-source AWS Lambda Power Tuning tool automates this) and pick the cheapest size that meets the latency goal.` }
  ],
  production: `### Unit economics
Finance asks for the cost per 1,000 orders, not per GB-second. For the API and functions above it is tiny: five HTTP API calls and five invocations per order come to about {{cost:apigw.http.million * 0.005 + lambda.requests.million * 0.005 + lambda.gbsecond.arm * 170}} per 1,000 orders before the free allowance. The whole order path adds DynamoDB, logs and the Step Functions saga, whose state transitions turn out to be the largest item ({{lesson:m08-l7}}). The cost estimator's **orders-per-1000** preset lets you change each assumption. Recalculate after every architecture change and publish the figure in the project README (P2).

### Guardrails
Set AWS Budgets alerts for the Lambda and API Gateway services, an alarm on \`ConcurrentExecutions\` approaching the account quota and on \`Throttles\`, and log retention on every function's log group. Reserved concurrency doubles as a cost cap: a function limited to 50 cannot run up a thousand-environment bill when a bug loops.

### Savings
Arm (Graviton) is 20% cheaper per GB-second and usually as fast for Java; switch unless a native library prevents it. Compute Savings Plans cover Lambda duration and provisioned concurrency, not requests ({{lesson:m05-l5}}). Batch work arriving through SQS can run with larger batches and fewer invocations.

### Choosing the compute form
Event Functions for event-driven and spiky request work; Web Functions for Node.js web applications and I/O-heavy endpoints once they reach your Region; Lambda Managed Instances or Fargate for steady high volume; MicroVMs only for untrusted code. Record the reason and the numbers in an ADR, so the decision can be revisited when traffic changes.`,
  deeper: `### Why the crossover moves
The break-even depends on numbers you control: duration (every millisecond of waiting is billed on an Event Function), memory, and how many requests a container serves at once. Caching a slow read, the SDK's asynchronous clients or batched writes move the line towards Lambda; a CPU-heavy function under high, steady traffic moves it towards containers. Use measured durations, including the slow tail, which also drives concurrency.

### What Web Functions change in design
One environment serves up to 64 requests at once by default (1 to 128), so concurrent requests share one process, as on any web server: connection pools and caches must be thread-safe, or asynchronous in Node.js. Each endpoint can set a rate limit (100 to 10,000 requests a second, per Region) and a maximum number of environments to protect a database. The account defaults are 100,000 requests a second and 2,000 Arm vCPUs per Region, lower for new accounts.

### Lambda Managed Instances in numbers
Lambda starts three instances by default for AZ resiliency, scales on CPU use and in-flight requests, and without traffic scales down to the minimum number of execution environments you configure, not to zero, so it always costs at least the instances that host them plus the 15% fee. Asynchronous and event source mapping invocations may run for up to 90 minutes there, against 30 minutes on demand.`,
  interview: {
    answer: `I estimate Lambda cost from two meters: requests, at a fixed price per million, and GB-seconds, memory times duration, with 400,000 GB-seconds and a million requests free every month. Then I add what sits around the function: API Gateway, CloudWatch Logs, provisioned concurrency and data transfer, which are often larger. To control it I use Arm, tune memory by measurement because CPU scales with it, keep functions from waiting on slow calls, cap runaway functions with reserved concurrency and alarm on budgets. For steady traffic above roughly 5 to 10 requests a second, containers or Lambda Managed Instances usually become cheaper, because they serve many requests at once while Lambda bills each one.`,
    followups: [
      { q: 'A function waits 800 ms on a partner API for every request. What are your options?', a: 'On an Event Function I pay for the 800 ms of waiting at full memory. Options: call the partner asynchronously and return early, cache its answers, lower memory only if CPU is not the bottleneck, or move the endpoint to a Web Function, which bills active CPU, not waiting, and serves many requests per environment.' },
      { q: 'Your load test throttles at 10 concurrent executions on a new account. Why?', a: 'New accounts start with reduced Lambda concurrency and memory quotas that AWS raises automatically with usage. Check get-account-settings, request an increase in Service Quotas for that Region, and retest; reserved concurrency cannot help, because at least 100 units must stay unreserved.' }
    ]
  },
  recall: {
    line: 'Event Function bill = requests × price + memory GB × seconds × price (Init billed too). Always free: 1 M requests + 400,000 GB-s a month; Free plan credits pay the rest. Account: 1,000 concurrent per Region by default (new accounts lower), +1,000 environments per 10 s per function, 100 must stay unreserved. Containers win for steady busy traffic; Web Functions bill active CPU and memory held.',
    cards: [
      { front: 'How is an Event Function\'s compute measured and billed?', back: 'In GB-seconds: configured memory in GB × billed duration (rounded up to 1 ms per invocation, including the Init phase since August 2025), at a lower price on Arm than on x86.' },
      { front: 'What does the always-free Lambda allowance include, and how does it work on the Free plan?', back: '1 million requests and 400,000 GB-seconds of Event Function compute every month, with no end date. On the Free plan the allowance applies first; usage beyond it is paid from the Free plan credits.' },
      { front: 'How do Lambda Web Functions differ from Event Functions?', back: 'Your HTTP server listens on a port; one environment serves many concurrent requests (64 by default); billing is per request, active vCPU time and memory held for the environment\'s life; Node.js 24/26 (Python 3.15 preview), no Java; launched October 2026 in five Regions, not Mumbai.' }
    ]
  },
  quick: [
    { id: 'm08-l6-q1', type: 'single', stem: 'The account\'s Lambda concurrency quota in ap-south-1 is 1,000. `kl-place-order` already has 850 reserved. What happens when you try to reserve 100 for `kl-get-order`?', options: [
      { text: 'It fails: at least 100 units must remain unreserved, and only 50 would', correct: true, why: 'You can reserve up to the unreserved concurrency minus 100: 150 − 100 = 50 is the most kl-get-order can get.' },
      { text: 'It succeeds and leaves 50 for all other functions', correct: false, why: 'Lambda keeps a minimum of 100 unreserved units for functions without reservations.' },
      { text: 'It succeeds, and Lambda raises the account quota automatically', correct: false, why: 'Quota increases come from Service Quotas requests or AWS\'s automatic raises with usage, not from reservations.' },
      { text: 'It succeeds, because reservations only count when the functions run', correct: false, why: 'Reserved concurrency is set aside for the function whether it is used or not.' }
    ] },
    { id: 'm08-l6-q2', type: 'multi', stem: 'Which changes increase the bill of an on-demand Event Function that serves the same number of requests? (Choose two.)', options: [
      { text: 'A downstream call that now takes 500 ms longer, while the function waits for it', correct: true, why: 'Duration is billed in full, waiting included, at the configured memory.' },
      { text: 'Raising memory from 1,024 MB to 4,096 MB when the duration barely changes', correct: true, why: 'GB-seconds grow with memory; more memory only pays off when it shortens the run.' },
      { text: 'More time between requests, so environments sit idle', correct: false, why: 'Idle on-demand environments are not billed (provisioned concurrency is a different matter).' },
      { text: 'Switching from x86_64 to arm64 with the same duration', correct: false, why: 'Arm GB-seconds are about 20% cheaper.' },
      { text: 'Turning on SnapStart for a Java function', correct: false, why: 'SnapStart has no extra charge for Java managed runtimes.' }
    ] },
    { id: 'm08-l6-q3', type: 'short', stem: 'How many GB-seconds of Event Function compute does Lambda\'s always-free allowance include each month?', accept: ['400000', '400,000', '400 000', '400k', '400,000 GB-seconds', '400000 GB-s'], explain: 'Every account gets 400,000 GB-seconds and 1 million requests a month, with no end date. On the Free plan, usage beyond this is paid from credits.' }
  ],
  refs: [
    { title: 'AWS Lambda pricing', url: 'https://aws.amazon.com/lambda/pricing/' },
    { title: 'Lambda quotas (AWS Lambda Developer Guide)', url: 'https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html' },
    { title: 'AWS Lambda Web Functions (AWS Lambda Developer Guide)', url: 'https://docs.aws.amazon.com/lambda/latest/dg/web-functions.html' }
  ]
}]);
