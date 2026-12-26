# Lab 12: Instrument the order API and catch a slow payment

> Generated from the course content by `tools/build.mjs`. Edit `src/content/`, not this file.

**Module:** 12 · Observability and operations  
**Time:** about 60 minutes  
**Portfolio project:** P3 (M12 observability)

> **Hourly-billed resources.** The three alarms and the dashboard `kl-orders` have monthly prices that CloudWatch charges by the hour for as long as they exist: about USD 0.0045 (ap-south-1 prices checked 2026-12-23) an hour, or USD 3.30 (ap-south-1 prices checked 2026-12-23) a month if they are forgotten (an account's first 10 alarms and 3 dashboards are free). Small next to a NAT gateway, but they never stop on their own. Custom metrics are charged only for hours in which data arrives, and everything else per request. Run `cleanup.sh` before the timer ends. Set a timer for 50 minutes and clean up before it ends.

## Goal

Make the order path of Module 8 explain itself, then break it on purpose and prove that it does. You add the three signals of this module to `kl-place-order`, `kl-order-saga` and `kl-orders-api`: one JSON log line per request that carries the order ID and the X-Ray trace ID (lesson 12.2 (Logs and Logs Insights)), the business metric `OrdersPlaced` in Embedded Metric Format with no `PutMetricData` call (lesson 12.1 (CloudWatch metrics, alarms and dashboards)), and one trace per order from the Java function through every state of the saga (lesson 12.3 (Tracing with OpenTelemetry)). On top come three alarms that notify the SNS topic `kl-ops-alerts`, a metric filter, 7-day retention on every log group and the dashboard `kl-orders`. Then you inject the fault a store owner would feel: the mock UPI gateway answers 3 seconds late. The API still answers 201 at once, because the payment happens later in the saga, so the lab is also a lesson in what to alarm on.

## Done when

With a 3-second delay injected in `kl-mock-upi-payment`, the latency alarm **`kl-order-confirm-p99`** (the p99 of `kl-order-saga`'s `ExecutionTime` in `AWS/States`, above 2,000 ms in 3 of 5 minutes) goes to **ALARM** and notifies `kl-ops-alerts`, while the API's own p99 alarm `kl-orders-api-p99` stays quiet. The **trace** of an order placed during the delay starts at `kl-place-order` and shows the **slow span** inside the saga. Every request leaves a JSON log line with `orderId` and `traceId`, `OrdersPlaced` has data, and the dashboard **`kl-orders` is exported** to `work/kl-orders-dashboard.json`. `verify.sh` checks these and the configuration: retention on the three log groups, tracing on both functions and the saga, the JSON log format, access logs, the metric filter, and the three alarms (`kl-order-confirm-p99`, `kl-orders-api-p99`, `kl-orders-api-5xx`) on the right metrics with ALARM and OK actions. After `cleanup.sh` the sweep is clean.

## How this lab was tested

Tested on 26 December 2026 in the build sandbox, which has no AWS account. In the example runner, in one group with one AWS Emulator 1.0.1367: the Maven builds of `solution/` (19 unit tests) and `starter/` (two tests skipped for EXERCISE 1 and 2); `base-emulator.sh`, `seed-stock.sh`, `solution/deploy-saga.sh` and `solution/deploy-api.sh`; `solution/observe.sh`; one order followed to its log line, its EMF metric and its trace; a minute of normal load; `inject-delay.sh 3000` and three minutes of load, until `kl-order-confirm-p99` went to ALARM and its notification reached `kl-ops-inbox`; the evidence (alarm history, metrics side by side, Logs Insights on both functions, the trace of a slow order); `inject-delay.sh 0` and the recovery to OK; the dashboard export; the starter stopping at EXERCISE 5 and 3; `verify.sh` (every check passed, with NOTE lines for what only an account shows) and `cleanup.sh` with the sweep. The Java handler ran on the build machine through `LocalApi`, because the emulator cannot run java25 functions; `kl-orders.sh` sent its log lines to `/aws/lambda/kl-place-order` and its segment to X-Ray, where the emulator extracted the EMF metrics, applied the metric filter and joined the segment to the saga's. The emulator evaluated the alarms by itself, published `AWS/States`, `AWS/Lambda` and `AWS/ApiGateway` metrics, ran the Python mock gateway with active tracing, traced `kl-order-saga` from the header in `StartExecution`, ran Logs Insights queries, validated the dashboard and delivered SNS to SQS. Three gaps showed: it records the saga's states with no duration; it runs a Standard workflow inside `StartExecution` until the first Wait state, so in the rehearsal the handler waits for the payment (`LocalTracing` gives that call 10 seconds so the SDK does not retry it, which made the emulator run the saga twice in an earlier attempt); and it moved an alarm when new data points arrived rather than every minute, so the recovery step keeps placing orders until the alarm is OK. `tools/cdk-check.sh labs/m12-observability/base-cdk` passed (four unit tests, cdk-nag with two written acknowledgements); every script passes `bash -n` and shellcheck 0.12.0. Not run, because they need a real account: `cdk deploy`, kl-place-order on Lambda behind the API, the OpenTelemetry layer and Application Signals, real API Gateway latency and 5xx data, X-Ray traces with state durations and the payment function inside the saga's trace, email notifications and IAM evaluation of the X-Ray and Logs permissions.

## Setup

You need the Module 1 baseline (the `kl-dev` profile and the sweep), Java 25, Maven 3.10, `jq`, `curl`, `zip`, Python 3, the AWS CDK CLI with the `cdk bootstrap` from Module 5, and AWS Emulator. Work in `labs/m12-observability`, with the three terminals of Module 8: terminal 1 for your account (`aws login`, `AWS_PROFILE=kl-dev`), terminal 2 running `aws-emulator`, and terminal 3 pointed at it with `source ../tools/emulator-env.sh`. Start from a clean account: if the `kl-orders` table or `kl-orders-api` of Module 8 or Module 11 still exist, run that lab's cleanup first.

**What is ready-made, and what you build.** The order path is the one you built in Module 8, copied here with this lab's tags (`lab=m12`): `base-cdk/` (the table `kl-orders` and the user pool `kl-store-users`), `base-emulator.sh`, `seed-stock.sh` (ten times the Module 8 stock, so the load runs never sell out), `token.sh`, and in `solution/` the saga, the Java function and the scripts that deploy them. Module 12's additions are the topic: `OrderTelemetry` and the trace header in the Java code, the tracing and log settings in `deploy-saga.sh` and `deploy-api.sh`, and `observe.sh` with `dashboard.jq` for retention, the metric filter, the topic, the alarms and the dashboard. `starter/` has five EXERCISE gaps. Three helpers drive the lab: `kl-orders.sh` places, reads, loads and traces orders, `inject-delay.sh` makes the mock gateway slow, and `trace-waterfall.py` draws a trace.

**What bills.** The alarms and the dashboard are the only lines that keep billing while they exist: monthly prices, charged by the hour (see the warning at the top). Custom metrics are charged only for the hours in which data arrives, and the functions, the saga, the API, logs and traces per request or per GB. `cleanup.sh` removes everything that bills.

*Diagram (shown in the course app): The order path and its signals.* On the left, you in WSL 2 run kl-orders.sh, which sends POST /orders to the HTTP API kl-orders-api. API Gateway publishes Latency and 5xx metrics and writes an access log line, and passes the request to the Java function kl-place-order, which answers 201 before any payment happens. The function prints one JSON line per request to its log group: CloudWatch Logs keeps it 7 days, a metric filter counts ERROR lines, and the Embedded Metric Format part of the line becomes the metric OrdersPlaced. The function starts the Standard workflow kl-order-saga and passes its X-Ray trace header with StartExecution. The saga invokes the mock UPI gateway kl-mock-upi-payment, where inject-delay.sh adds a 3-second delay. Step Functions publishes the saga's ExecutionTime to CloudWatch metrics. The function, the saga and the mock gateway send their segments to X-Ray, which joins them into one trace per order. Three alarms watch the metrics; the one on the saga's p99 ExecutionTime fires during the delay and notifies the SNS topic kl-ops-alerts, which delivers to your email and to the test queue kl-ops-inbox. The dashboard kl-orders shows the metrics and a Logs Insights table of the latest orders, and is exported as JSON.

*The signals of the order path, and the question each one answers*

| Signal | Where it comes from | What it answers during this incident |
|---|---|---|
| One JSON line per request of `kl-place-order` | `System.out` → `/aws/lambda/kl-place-order` (7 days) | Which order, which store, which trace? (`orderId`, `storeId`, `traceId`, `latencyMs`) |
| `OrdersPlaced`, `OrderValueInr` (`KiranaLoop/Orders`, dimensions `Service`, `City`) | The `_aws` part of the same line, extracted by CloudWatch Logs | Are store owners still ordering, and for how much? |
| `PlaceOrderErrors` | Metric filter `kl-place-order-errors` on `{ $.level = "ERROR" }` | Is the handler failing requests? |
| `ExecutionTime` p99 of `kl-order-saga` (`AWS/States`) | Step Functions, at no charge | How long do store owners wait for confirmation? Alarm **`kl-order-confirm-p99`** |
| `Latency` p99 and `5xx` of `kl-orders-api` (`AWS/ApiGateway`) | API Gateway, at no charge | Is the synchronous path slow or failing? Alarms `kl-orders-api-p99`, `kl-orders-api-5xx` |
| `Duration` of `kl-mock-upi-payment` (`AWS/Lambda`) | Lambda, at no charge | Which step is slow? A cause: dashboard only |
| Access log of `kl-orders-api` | The `$default` stage → `/aws/apigateway/kl-orders-api` | What did API Gateway see for one request? (`requestId` = the line's `apiRequestId`) |
| One trace per order | Lambda active tracing, the OpenTelemetry layer, Step Functions tracing | Where exactly did the time go for this order? |

**Decisions to notice.**

- **Alarm on what the fault slows.** `kl-place-order` writes the order, starts the saga and answers 201 in about 200 ms; the payment happens afterwards, inside `kl-order-saga`. A 3-second delay at the UPI gateway therefore leaves the API's latency where it was, and an alarm on it would stay green while every store owner waits for a confirmation. So the latency alarm `kl-order-confirm-p99` watches the p99 of the saga's `ExecutionTime`, the time from the start to the close of each execution: Step Functions publishes it at no charge, and it measures what the store owner waits for. `kl-orders-api-p99` stays, because a slow synchronous path is a different fault with a different cause. The payment function's `Duration` is a cause, not a symptom: it goes on the dashboard, not on the pager. Lesson 12.1 rehearsed the same alarm on a custom `OrderConfirmLatency` metric; the saga's own metric measures the same interval with no code and no custom-metric charge, and keeps reporting when your code is broken.
- **3 of 5 minutes, missing data as good.** One slow minute does not page anyone; three in five do. No executions means nothing is slow, and no 5xx means no errors, so missing data counts as not breaching. A saga that never closes produces no `ExecutionTime` at all: the reflection question comes back to this.
- **One action per alarm, here.** Each alarm notifies `kl-ops-alerts` on ALARM and on OK, so you can watch each one. In production, put them under the composite alarm of lesson 12.1 (CloudWatch metrics, alarms and dashboards), so that one incident is one page.
- **The order's log line is its metric.** It is printed with `System.out.println`: with the JSON log format, Lambda wraps `LambdaLogger` output in its own JSON object, which would bury the `_aws` directive inside `message`, while a line that already is JSON passes through unchanged. `orderId` and `storeId` stay plain properties; the only dimensions are `Service` and `City`. Replays of an `Idempotency-Key` are logged but not counted.
- **The trace header crosses the asynchronous hop.** Step Functions joins a caller's trace only if the caller passes its trace header. Lambda gives a Java function its header in the system property `com.amazonaws.xray.traceHeader`; `StepFunctionsSaga` passes it to `StartExecution`, and the OpenTelemetry layer's SDK instrumentation also sends one as an HTTP header, which Step Functions prefers.
- **An HTTP API sends no traces to X-Ray.** Only REST APIs do. So each trace starts at `kl-place-order`, and API Gateway's share of a request is in its metrics (`Latency` against `IntegrationLatency`) and in the access log, joined to the function's line by request ID.
- **Seven days of logs.** Every log group of the lab gets its retention before its first line arrives, and `observe.sh` sets it again on all three.

## Steps

### 1. Build kl-place-order with its telemetry, and run the unit tests

The Maven project is Module 8's `kl-place-order` with one new class and two changes. `OrderTelemetry` builds the JSON line of each request and, for a new order, turns it into an Embedded Metric Format document. `PlaceOrderHandler` prints that line once per request. `StepFunctionsSaga` passes the invocation's trace header to `StartExecution`. Two classes are for the rehearsal only and stay out of the Lambda zip: `LocalApi`, which plays API Gateway and Lambda as in Module 8, and `LocalTracing`, which records the handler's SDK calls as X-Ray subsegments, the job the OpenTelemetry layer does in Lambda. Build both folders; the dependencies are those of Module 8.

```bash
(cd solution && mvn -q -B package)
grep -h 'Tests run' solution/target/surefire-reports/*.txt
(cd starter && mvn -q -B package)
grep -h 'Tests run' starter/target/surefire-reports/*.txt | grep 'Skipped: [1-9]'
```

Output (real, ran 2026-12-26 locally):

```text
$ (cd solution && mvn -q -B package)
$ grep -h 'Tests run' solution/target/surefire-reports/*.txt
Tests run: 1, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.069 s -- in com.kiranaloop.orders.DynamoOrderStoreTest
Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.151 s -- in com.kiranaloop.orders.OrderRequestTest
Tests run: 5, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.026 s -- in com.kiranaloop.orders.OrderTelemetryTest
Tests run: 7, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.154 s -- in com.kiranaloop.orders.PlaceOrderServiceTest
Tests run: 2, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.010 s -- in com.kiranaloop.orders.StepFunctionsSagaTest
$ (cd starter && mvn -q -B package)
$ grep -h 'Tests run' starter/target/surefire-reports/*.txt | grep 'Skipped: [1-9]'
Tests run: 5, Failures: 0, Errors: 0, Skipped: 1, Time elapsed: 0.026 s -- in com.kiranaloop.orders.OrderTelemetryTest
Tests run: 2, Failures: 0, Errors: 0, Skipped: 1, Time elapsed: 0.009 s -- in com.kiranaloop.orders.StepFunctionsSagaTest
```

**Expected:** Five test classes and 19 tests with no failures in `solution/`: the 12 of Module 8, five for `OrderTelemetry` and two for `StepFunctionsSaga`. The starter compiles, with one skipped test for each Java exercise.

### 2. Read what the handler now writes

Open `solution/src/main/java/com/kiranaloop/orders/OrderTelemetry.java` next to this excerpt. Every request prints exactly one line, after the reply is known, so a single Logs Insights query or metric filter can see the route, the status and the time together. The trace header comes from Lambda, not from the request, and is read once per invocation.

```java
// PlaceOrderHandler.handleRequest: one JSON line per request, printed to stdout
OrderTelemetry.Request request = new OrderTelemetry.Request(route, storeId, context.getAwsRequestId(),
    event.getRequestContext() == null ? null : event.getRequestContext().getRequestId(),
    System.getProperty(OrderTelemetry.TRACE_PROPERTY), environmentId);
long latencyMs = (System.nanoTime() - started) / 1_000_000;
System.out.println(OrderTelemetry.toJson(OrderTelemetry.line(Instant.now(), request, reply, latencyMs)));

// OrderTelemetry.line: a new order (201, not a replay) also becomes an EMF document
if (status == 201 && !reply.replayed() && total instanceof Number n) {
  addOrderMetrics(line, now.toEpochMilli(), n.intValue());
}

// StepFunctionsSaga.start: the saga joins the trace of the request that started it
String traceHeader = System.getProperty(OrderTelemetry.TRACE_PROPERTY, "");
sfn.startExecution(b -> {
  b.stateMachineArn(stateMachineArn).name(orderId).input(inputJson);
  if (!traceHeader.isBlank()) {
    b.traceHeader(traceHeader);   // Root=<trace ID>;Parent=<segment ID>;Sampled=<0 or 1>
  }
});
```

*Illustrative (not run): An excerpt of three files in solution/src/main/java/com/kiranaloop/orders; the following steps run them through LocalApi against AWS Emulator.*

**Expected:** In `OrderTelemetry.java`, find the keys every line carries and the `_aws` object of `addOrderMetrics`; in `OrderTelemetryTest.java`, the two assertions that fail if `orderId` or `storeId` ever becomes a dimension.

### 3. Rehearse in AWS Emulator: the order path, with tracing and JSON logs

Start AWS Emulator in terminal 2 and point terminal 3 at it. The base and the stock come first, then the saga and the function. Compared with Module 8, `deploy-saga.sh` turns on Lambda active tracing for the mock gateway (with `KL_PAYMENT_DELAY_MS=0`) and X-Ray tracing for `kl-order-saga`, with the four X-Ray actions on the saga's role; `deploy-api.sh` adds active tracing and the JSON log format to `kl-place-order`, JSON access logs on the API's `$default` stage and, when `KL_OTEL_LAYER_ARN` is set, the OpenTelemetry layer. AWS Emulator serves no layers of other accounts, so the rehearsal runs without it.

```bash
./base-emulator.sh
./seed-stock.sh
solution/deploy-saga.sh
solution/deploy-api.sh
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ ./base-emulator.sh
kl-orders: created
kl-orders	ACTIVE	PAY_PER_REQUEST	GSI1,GSI2
ENABLING	expiresAt
kl-store-users: created
kl-store-app: created
kl-store-users	12	True	custom:storeId
$ ./seed-stock.sh
stock PR-ATTA-5KG	400	310
stock PR-OIL-1L	300	155
stock PR-TOOR-1KG	250	160
$ solution/deploy-saga.sh
log group /aws/lambda/kl-mock-upi-payment: retention 7 days
kl-mock-upi-payment: created
kl-mock-upi-payment	python3.15	arm64	Active
kl-mock-upi-payment: injected delay 0 ms
OK	0
kl-order-saga: created
kl-order-saga	STANDARD	ACTIVE	tracing=true
states: ReserveStock WhyNotReserved ReserveBackOff MockUpiPayment ConfirmOrder ReleaseStock WhyNotReleased ReleaseBackOff MarkOrderFailed OrderFailed
$ solution/deploy-api.sh
package: 38 jars in lib/, 16 classes, 11M
kl-place-order: created
kl-place-order: no OpenTelemetry layer (KL_OTEL_LAYER_ARN is not set): Lambda active tracing only
kl-place-order	1	java25	arm64	On	Active	JSON	0
kl-orders-api: created
POST /orders	JWT
GET /orders/{id}	JWT
AWS_PROXY	arn:aws:lambda:ap-south-1:000000000000:function:kl-place-order:live	2.0	12000
access log: /aws/apigateway/kl-orders-api
kl-orders-api: https://127.0.0.1:41391
```

**Expected:** `kl-mock-upi-payment` with `Active` tracing and no injected delay, `kl-order-saga` with `tracing=true`, `kl-place-order` version 1 with SnapStart `On`, `Active` tracing, the `JSON` log format and no layer, both routes behind `JWT`, and the access log in `/aws/apigateway/kl-orders-api`.

### 4. Rehearse: the observability layer

Read `solution/observe.sh` and `solution/dashboard.jq`, then run the script. It sets 7-day retention on the three log groups, creates the metric filter, the topic `kl-ops-alerts` with `kl-ops-inbox` subscribed (an SQS queue that stands in for your inbox, so scripts can read the notifications), the three alarms and the dashboard. The dashboard is a jq program because a dashboard body is JSON, which allows no comments and no parameters; jq fills in the API ID, the saga's ARN and the account. Predict the state of the three alarms right after they are created.

```bash
solution/observe.sh
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ solution/observe.sh
/aws/apigateway/kl-orders-api	7	STANDARD
/aws/lambda/kl-mock-upi-payment	7	STANDARD
/aws/lambda/kl-place-order	7	STANDARD
kl-place-order-errors	{ $.level = "ERROR" }	PlaceOrderErrors
sqs	arn:aws:sqs:ap-south-1:000000000000:kl-ops-inbox
kl-order-confirm-p99	AWS/States	ExecutionTime	p99	2000.0	INSUFFICIENT_DATA	1
kl-orders-api-5xx	AWS/ApiGateway	5xx	Sum	5.0	INSUFFICIENT_DATA	1
kl-orders-api-p99	AWS/ApiGateway	Latency	p99	500.0	INSUFFICIENT_DATA	1
dashboard validation messages: 0
dashboard kl-orders: 9 widgets, 7733 bytes
```

**Expected:** Three log groups with 7 days, the metric filter on `{ $.level = "ERROR" }`, the SQS subscription, three alarms in `INSUFFICIENT_DATA` (no evaluation yet), each with one action, and a dashboard of 9 widgets with no validation messages.

### 5. Rehearse: one order, followed through its log line, its metric and its trace

Before breaking anything, follow one healthy order through all three signals. `kl-orders.sh trace` reads the order's line in `/aws/lambda/kl-place-order`, takes its `traceId` and asks X-Ray for that trace: this is how you go from "ORD-2026-… is stuck" to the right trace in seconds. Logs Insights finds the same order by its fields, and the EMF part of its line has already become a data point of `OrdersPlaced`. A minute of normal load then gives the dashboard a baseline.

```bash
OUT=$(./kl-orders.sh place --item PR-ATTA-5KG:2); echo "$OUT"
ORDER=$(tail -1 <<< "$OUT" | jq -r .orderId)
./kl-orders.sh wait "$ORDER"
./kl-orders.sh trace "$ORDER"
q() {   # a Logs Insights query over the last 15 minutes of one log group
  local id
  id=$(aws logs start-query --log-group-name "$1" --query-string "$2" --query queryId --output text \
    --start-time $(( $(date +%s) - 900 )) --end-time $(( $(date +%s) + 60 )))
  for i in $(seq 1 30); do
    [ "$(aws logs get-query-results --query-id "$id" --query status --output text)" = Complete ] && break
    sleep 1
  done
  aws logs get-query-results --query-id "$id" --output json | jq -r '.results[] | map(select(.field != "@ptr") | "\(.field)=\(.value)") | join("  ")'
}
q /aws/lambda/kl-place-order 'fields orderId, status, latencyMs, traceId | filter ispresent(OrdersPlaced) | limit 3'
aws cloudwatch get-metric-statistics --namespace KiranaLoop/Orders --metric-name OrdersPlaced \
  --dimensions Name=Service,Value=kl-place-order Name=City,Value=Pune --statistics Sum --period 60 \
  --start-time "$(date -u -d '-5 min' +%FT%TZ)" --end-time "$(date -u -d '+1 min' +%FT%TZ)" --query 'Datapoints[].Sum' --output text
./kl-orders.sh load 1 10 | tail -2
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ OUT=$(./kl-orders.sh place --item PR-ATTA-5KG:2); echo "$OUT"
token.sh: created the test user owner-st-pun-0042 for ST-PUN-0042
Idempotency-Key: c9908e79-43a5-4f7a-b260-3e3114f8ce00
{"timestamp":"2026-12-26T22:22:21.188Z","level":"INFO","message":"order placed","Service":"kl-place-order","City":"Pune","route":"POST /orders","status":201,"storeId":"ST-PUN-0042","orderId":"ORD-2026-806257","replayed":false,"totalInr":620,"latencyMs":225,"requestId":"99d2ee21-8dd5-4d70-b4f3-64685dde9125","apiRequestId":"MTMyYTM5YmUtMmY=","traceId":"1-6b303e1c-be988d113159698bf6472cba","environmentId":"a6b51610","_aws":{"Timestamp":1798323741188,"CloudWatchMetrics":[{"Namespace":"KiranaLoop/Orders","Dimensions":[["Service","City"]],"Metrics":[{"Name":"OrdersPlaced","Unit":"Count"},{"Name":"OrderValueInr","Unit":"None"}]}]},"OrdersPlaced":1,"OrderValueInr":620}
HTTP 201 (LocalApi: the handler on this machine; trace 1-6b303e1c-be988d113159698bf6472cba)
Location: /orders/ORD-2026-806257
{"orderId":"ORD-2026-806257","status":"PLACED","totalInr":620,"placedAt":"2026-12-27T03:52:20+05:30"}
$ ORDER=$(tail -1 <<< "$OUT" | jq -r .orderId)
$ ./kl-orders.sh wait "$ORDER"
ORD-2026-806257	SUCCEEDED	{"orderId":"ORD-2026-806257","status":"CONFIRMED","utr":"612806257001"}
states: ReserveStock MockUpiPayment ConfirmOrder
$ ./kl-orders.sh trace "$ORDER"
log line: {"timestamp":"2026-12-26T22:22:21.188Z","message":"order placed","orderId":"ORD-2026-806257","status":201,"latencyMs":225,"traceId":"1-6b303e1c-be988d113159698bf6472cba"}
trace 1-6b303e1c-be988d113159698bf6472cba: 11 spans, one # = 100 ms
span                                  starts    takes
kl-place-order                           0ms    240ms  ##
  DynamoDB                              14ms      9ms  #
  DynamoDB                              37ms     62ms  #
  StepFunctions                        104ms    129ms  #
  kl-order-saga                        113ms    616ms  ######
    ReserveStock                       113ms      0ms  #
      DynamoDB                         113ms      0ms  #
    MockUpiPayment                     113ms      0ms  #
      Lambda                           113ms      0ms  #
    ConfirmOrder                       113ms      0ms  #
      DynamoDB                         113ms      0ms  #
$ q() {   # a Logs Insights query over the last 15 minutes of one log group
  local id
  id=$(aws logs start-query --log-group-name "$1" --query-string "$2" --query queryId --output text \
    --start-time $(( $(date +%s) - 900 )) --end-time $(( $(date +%s) + 60 )))
  for i in $(seq 1 30); do
    [ "$(aws logs get-query-results --query-id "$id" --query status --output text)" = Complete ] && break
    sleep 1
  done
  aws logs get-query-results --query-id "$id" --output json | jq -r '.results[] | map(select(.field != "@ptr") | "\(.field)=\(.value)") | join("  ")'
}
$ q /aws/lambda/kl-place-order 'fields orderId, status, latencyMs, traceId | filter ispresent(OrdersPlaced) | limit 3'
orderId=ORD-2026-806257  status=201  latencyMs=225  traceId=1-6b303e1c-be988d113159698bf6472cba
$ aws cloudwatch get-metric-statistics --namespace KiranaLoop/Orders --metric-name OrdersPlaced \
  --dimensions Name=Service,Value=kl-place-order Name=City,Value=Pune --statistics Sum --period 60 \
  --start-time "$(date -u -d '-5 min' +%FT%TZ)" --end-time "$(date -u -d '+1 min' +%FT%TZ)" --query 'Datapoints[].Sum' --output text
1.0
$ ./kl-orders.sh load 1 10 | tail -2
22:23:34 HTTP 201 ORD-2026-223793
22:23:41 6 of 6 orders answered 201
```

**Expected:** The handler's JSON line, with its `_aws` directive, then `HTTP 201` and the saga `SUCCEEDED` through ReserveStock, MockUpiPayment and ConfirmOrder. The waterfall shows `kl-place-order` at about 250 ms with two DynamoDB calls and the `StartExecution` call, and `kl-order-saga` under it. The emulator records the saga's states with no duration; in your account each state has its own time. Logs Insights returns the order's fields, `OrdersPlaced` for Pune has a Sum of 1, and the minute of load places six more orders.

### 6. Rehearse: inject the 3-second delay and watch the alarms

Now the fault. `inject-delay.sh 3000` sets `KL_PAYMENT_DELAY_MS` on `kl-mock-upi-payment`, so every payment waits 3 seconds, as a slow UPI switch would. Three minutes of load then place an order every 10 seconds. Predict which of the three alarms goes to ALARM, and after how many minutes, before you run it. In your account allow up to five minutes: metrics arrive about a minute late, and alarms are evaluated once a minute.

```bash
./inject-delay.sh 3000
./kl-orders.sh load 3 10
for i in $(seq 1 24); do
  [ "$(aws cloudwatch describe-alarms --alarm-names kl-order-confirm-p99 --query 'MetricAlarms[0].StateValue' --output text)" = ALARM ] && break
  sleep 5
done
aws cloudwatch describe-alarms --alarm-names kl-order-confirm-p99 kl-orders-api-p99 kl-orders-api-5xx \
  --query 'MetricAlarms[].[AlarmName, StateValue]' --output text
aws cloudwatch describe-alarms --alarm-names kl-order-confirm-p99 --query 'MetricAlarms[0].StateReason' --output text
QURL=$(aws sqs get-queue-url --queue-name kl-ops-inbox --query QueueUrl --output text)
aws sqs receive-message --queue-url "$QURL" --max-number-of-messages 10 --visibility-timeout 0 \
  --query 'Messages[].Body' --output json | jq -r '.[] | fromjson | .Subject'
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ ./inject-delay.sh 3000
22:23:49 kl-mock-upi-payment: KL_PAYMENT_DELAY_MS=3000 (every payment now waits that long)
$ ./kl-orders.sh load 3 10
22:23:57 one order of 1 x PR-ATTA-5KG every 10 s for 3 min
22:24:04 HTTP 201 ORD-2026-250941
22:24:13 HTTP 201 ORD-2026-136648
22:24:23 HTTP 201 ORD-2026-299681
22:24:34 HTTP 201 ORD-2026-833826
22:24:43 HTTP 201 ORD-2026-071600
22:24:53 HTTP 201 ORD-2026-751286
22:25:04 HTTP 201 ORD-2026-556145
22:25:13 HTTP 201 ORD-2026-606515
22:25:24 HTTP 201 ORD-2026-818736
22:25:33 HTTP 201 ORD-2026-195193
22:25:43 HTTP 201 ORD-2026-468556
22:25:54 HTTP 201 ORD-2026-256273
22:26:03 HTTP 201 ORD-2026-555122
22:26:14 HTTP 201 ORD-2026-167679
22:26:23 HTTP 201 ORD-2026-154160
22:26:33 HTTP 201 ORD-2026-276849
22:26:44 HTTP 201 ORD-2026-157350
22:26:53 HTTP 201 ORD-2026-890364
22:26:57 18 of 18 orders answered 201
$ for i in $(seq 1 24); do
  [ "$(aws cloudwatch describe-alarms --alarm-names kl-order-confirm-p99 --query 'MetricAlarms[0].StateValue' --output text)" = ALARM ] && break
  sleep 5
done
$ aws cloudwatch describe-alarms --alarm-names kl-order-confirm-p99 kl-orders-api-p99 kl-orders-api-5xx \
  --query 'MetricAlarms[].[AlarmName, StateValue]' --output text
kl-order-confirm-p99	ALARM
kl-orders-api-5xx	OK
kl-orders-api-p99	OK
$ aws cloudwatch describe-alarms --alarm-names kl-order-confirm-p99 --query 'MetricAlarms[0].StateReason' --output text
Threshold Crossed: 3 out of the last 5 datapoints [3575.0 (26/12/26 22:26:00), 3576.0 (26/12/26 22:25:00), 3585.0 (26/12/26 22:24:00)] were greater than the threshold (2000.0) (minimum 3 datapoints for OK -> ALARM transition).
$ QURL=$(aws sqs get-queue-url --queue-name kl-ops-inbox --query QueueUrl --output text)
$ aws sqs receive-message --queue-url "$QURL" --max-number-of-messages 10 --visibility-timeout 0 \
  --query 'Messages[].Body' --output json | jq -r '.[] | fromjson | .Subject'
OK: "kl-orders-api-p99" in ap-south-1
OK: "kl-orders-api-5xx" in ap-south-1
OK: "kl-order-confirm-p99" in ap-south-1
ALARM: "kl-order-confirm-p99" in ap-south-1
```

**Expected:** Every order still answers 201. After the third slow minute `kl-order-confirm-p99` is `ALARM`, and its reason lists three p99 data points of about 3,600 ms against the threshold of 2,000. The inbox holds its ALARM notification next to the OK notifications the three alarms sent when they were first evaluated. `kl-orders-api-p99` and `kl-orders-api-5xx` stay `OK`: in the rehearsal no request passes through `kl-orders-api`, because `LocalApi` plays it, and in your account they stay OK for the reason this lab is about.

### 7. Rehearse: follow the evidence from the alarm to the slow span

Follow the evidence the way you would at 2 a.m.: the alarm says what customers feel, the metrics say which part is slow, the logs say which orders, and the trace says where the time went. One `get-metric-data` call puts the saga's p99, the payment function's p99, the handler's errors and the API's p99 side by side, minute by minute. The mock gateway's own JSON lines carry `delayMs` and `latencyMs`, which Logs Insights groups by minute. The newest slow payment names an order, and its trace is one command away.

In this rehearsal `kl-place-order`'s own span is long too, about 3.2 seconds. That is a gap of the emulator, not of the design: AWS Emulator runs a Standard workflow inside the `StartExecution` call until the workflow's first Wait state, so the handler waits for the payment (AWS starts the execution and answers at once; `LocalTracing` gives that one call 10 seconds in the rehearsal, or the SDK would time out after 800 ms, retry, and the emulator would run the saga twice). In your account the same waterfall shows `kl-place-order` at about 200 ms and the 3 seconds inside `MockUpiPayment` and `kl-mock-upi-payment`, the picture of lesson 12.3 (Tracing with OpenTelemetry).

```bash
aws cloudwatch describe-alarm-history --alarm-name kl-order-confirm-p99 --history-item-type StateUpdate --output json \
  | jq -r '.AlarmHistoryItems[0] | "\(.Timestamp)  \(.HistorySummary)"'
SAGA_ARN=$(aws stepfunctions list-state-machines --query "stateMachines[?name=='kl-order-saga'].stateMachineArn | [0]" --output text)
API_ID=$(aws apigatewayv2 get-apis --query "Items[?Name=='kl-orders-api'].ApiId | [0]" --output text)
jq -n --arg saga "$SAGA_ARN" --arg api "$API_ID" '[
  {Id: "saga", Label: "kl-order-saga ExecutionTime p99", MetricStat: {Period: 60, Stat: "p99", Metric: {Namespace: "AWS/States",
     MetricName: "ExecutionTime", Dimensions: [{Name: "StateMachineArn", Value: $saga}]}}},
  {Id: "upi", Label: "kl-mock-upi-payment Duration p99", MetricStat: {Period: 60, Stat: "p99", Metric: {Namespace: "AWS/Lambda",
     MetricName: "Duration", Dimensions: [{Name: "FunctionName", Value: "kl-mock-upi-payment"}]}}},
  {Id: "errors", Label: "PlaceOrderErrors", MetricStat: {Period: 60, Stat: "Sum", Metric: {Namespace: "KiranaLoop/Orders",
     MetricName: "PlaceOrderErrors"}}},
  {Id: "api", Label: "kl-orders-api Latency p99", MetricStat: {Period: 60, Stat: "p99", Metric: {Namespace: "AWS/ApiGateway",
     MetricName: "Latency", Dimensions: [{Name: "ApiId", Value: $api}]}}}]' > side-by-side.json
aws cloudwatch get-metric-data --metric-data-queries file://side-by-side.json --scan-by TimestampAscending \
  --start-time "$(date -u -d '-15 min' +%FT%TZ)" --end-time "$(date -u -d '+1 min' +%FT%TZ)" --output json \
  | jq -r '.MetricDataResults[] | "\(.Label): \(.Values | map(floor | tostring) | join(", "))"'
rm side-by-side.json
q() {   # the Logs Insights helper of the previous step
  local id
  id=$(aws logs start-query --log-group-name "$1" --query-string "$2" --query queryId --output text \
    --start-time $(( $(date +%s) - 900 )) --end-time $(( $(date +%s) + 60 )))
  for i in $(seq 1 30); do
    [ "$(aws logs get-query-results --query-id "$id" --query status --output text)" = Complete ] && break
    sleep 1
  done
  aws logs get-query-results --query-id "$id" --output json | jq -r '.results[] | map(select(.field != "@ptr") | "\(.field)=\(.value)") | join("  ")'
}
q /aws/lambda/kl-mock-upi-payment 'filter outcome = "PAID" | stats count(*) as payments, max(delayMs) as delayMs, pct(latencyMs, 99) as p99 by bin(1m)'
ORDER=$(aws logs filter-log-events --log-group-name /aws/lambda/kl-mock-upi-payment --filter-pattern '{ $.delayMs = 3000 }' \
  --query 'events[-1].message' --output json | jq -r 'fromjson | .orderId')
./kl-orders.sh trace "$ORDER"
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ aws cloudwatch describe-alarm-history --alarm-name kl-order-confirm-p99 --history-item-type StateUpdate --output json \
  | jq -r '.AlarmHistoryItems[0] | "\(.Timestamp)  \(.HistorySummary)"'
2026-12-26T22:27:00.499000+00:00  Alarm updated from OK to ALARM
$ SAGA_ARN=$(aws stepfunctions list-state-machines --query "stateMachines[?name=='kl-order-saga'].stateMachineArn | [0]" --output text)
$ API_ID=$(aws apigatewayv2 get-apis --query "Items[?Name=='kl-orders-api'].ApiId | [0]" --output text)
$ jq -n --arg saga "$SAGA_ARN" --arg api "$API_ID" '[
  {Id: "saga", Label: "kl-order-saga ExecutionTime p99", MetricStat: {Period: 60, Stat: "p99", Metric: {Namespace: "AWS/States",
     MetricName: "ExecutionTime", Dimensions: [{Name: "StateMachineArn", Value: $saga}]}}},
  {Id: "upi", Label: "kl-mock-upi-payment Duration p99", MetricStat: {Period: 60, Stat: "p99", Metric: {Namespace: "AWS/Lambda",
     MetricName: "Duration", Dimensions: [{Name: "FunctionName", Value: "kl-mock-upi-payment"}]}}},
  {Id: "errors", Label: "PlaceOrderErrors", MetricStat: {Period: 60, Stat: "Sum", Metric: {Namespace: "KiranaLoop/Orders",
     MetricName: "PlaceOrderErrors"}}},
  {Id: "api", Label: "kl-orders-api Latency p99", MetricStat: {Period: 60, Stat: "p99", Metric: {Namespace: "AWS/ApiGateway",
     MetricName: "Latency", Dimensions: [{Name: "ApiId", Value: $api}]}}}]' > side-by-side.json
$ aws cloudwatch get-metric-data --metric-data-queries file://side-by-side.json --scan-by TimestampAscending \
  --start-time "$(date -u -d '-15 min' +%FT%TZ)" --end-time "$(date -u -d '+1 min' +%FT%TZ)" --output json \
  | jq -r '.MetricDataResults[] | "\(.Label): \(.Values | map(floor | tostring) | join(", "))"'
kl-order-saga ExecutionTime p99: 615, 576, 3585, 3576, 3575
kl-mock-upi-payment Duration p99: 12, 1, 3012, 3002, 3002
PlaceOrderErrors: 0, 0, 0, 0, 0
kl-orders-api Latency p99:
$ rm side-by-side.json
$ q() {   # the Logs Insights helper of the previous step
  local id
  id=$(aws logs start-query --log-group-name "$1" --query-string "$2" --query queryId --output text \
    --start-time $(( $(date +%s) - 900 )) --end-time $(( $(date +%s) + 60 )))
  for i in $(seq 1 30); do
    [ "$(aws logs get-query-results --query-id "$id" --query status --output text)" = Complete ] && break
    sleep 1
  done
  aws logs get-query-results --query-id "$id" --output json | jq -r '.results[] | map(select(.field != "@ptr") | "\(.field)=\(.value)") | join("  ")'
}
$ q /aws/lambda/kl-mock-upi-payment 'filter outcome = "PAID" | stats count(*) as payments, max(delayMs) as delayMs, pct(latencyMs, 99) as p99 by bin(1m)'
bin(1m)=2026-12-26 22:22:00.000  payments=3  delayMs=0  p99=0
bin(1m)=2026-12-26 22:23:00.000  payments=5  delayMs=3000  p99=3001
bin(1m)=2026-12-26 22:24:00.000  payments=6  delayMs=3000  p99=3001
bin(1m)=2026-12-26 22:25:00.000  payments=6  delayMs=3000  p99=3001
bin(1m)=2026-12-26 22:26:00.000  payments=5  delayMs=3000  p99=3001
$ ORDER=$(aws logs filter-log-events --log-group-name /aws/lambda/kl-mock-upi-payment --filter-pattern '{ $.delayMs = 3000 }' \
  --query 'events[-1].message' --output json | jq -r 'fromjson | .orderId')
$ ./kl-orders.sh trace "$ORDER"
log line: {"timestamp":"2026-12-26T22:26:51.925Z","message":"order placed","orderId":"ORD-2026-890364","status":201,"latencyMs":3188,"traceId":"1-6b303f28-88bb610d8aff60a16e2bb0f1"}
trace 1-6b303f28-88bb610d8aff60a16e2bb0f1: 11 spans, one # = 100 ms
span                                  starts    takes
kl-place-order                           0ms   3203ms  ################################
  DynamoDB                              15ms     11ms  #
  DynamoDB                              46ms     62ms  #
  StepFunctions                        112ms   3084ms  ###############################
  kl-order-saga                        119ms   3573ms  ####################################
    ReserveStock                       119ms      0ms  #
      DynamoDB                         119ms      0ms  #
    MockUpiPayment                     119ms      0ms  #
      Lambda                           119ms      0ms  #
    ConfirmOrder                       119ms      0ms  #
      DynamoDB                         119ms      0ms  #
```

**Expected:** The alarm history's last move, from OK to ALARM. Side by side: the saga's p99 jumps from about 600 ms to about 3,600 ms and the payment function's from a few milliseconds to about 3,000, while `PlaceOrderErrors` stays 0, so nothing failed: it is slow. The API row has no values here because no request went through `kl-orders-api`; in your account it stays flat. Logs Insights shows the payments of each minute with their `delayMs` and p99, and the trace of the newest slow order puts the time under `kl-order-saga`.

### 8. Rehearse: remove the delay and watch the alarm recover

Fix the fault and let the alarm close the incident: remove the delay and keep the orders flowing for four minutes, as store owners would. The OK notification is how the people who were paged learn that it is over. Predict how long the alarm stays in ALARM after the last slow minute.

```bash
./inject-delay.sh 0
./kl-orders.sh load 4 10 | tail -1
for i in $(seq 1 12); do
  [ "$(aws cloudwatch describe-alarms --alarm-names kl-order-confirm-p99 --query 'MetricAlarms[0].StateValue' --output text)" = OK ] && break
  sleep 5
done
aws cloudwatch describe-alarm-history --alarm-name kl-order-confirm-p99 --history-item-type StateUpdate --output json \
  | jq -r '.AlarmHistoryItems[] | "\(.Timestamp)  \(.HistorySummary)"'
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ ./inject-delay.sh 0
22:27:22 kl-mock-upi-payment: KL_PAYMENT_DELAY_MS=0 (every payment now waits that long)
$ ./kl-orders.sh load 4 10 | tail -1
22:31:30 24 of 24 orders answered 201
$ for i in $(seq 1 12); do
  [ "$(aws cloudwatch describe-alarms --alarm-names kl-order-confirm-p99 --query 'MetricAlarms[0].StateValue' --output text)" = OK ] && break
  sleep 5
done
$ aws cloudwatch describe-alarm-history --alarm-name kl-order-confirm-p99 --history-item-type StateUpdate --output json \
  | jq -r '.AlarmHistoryItems[] | "\(.Timestamp)  \(.HistorySummary)"'
2026-12-26T22:31:30.789000+00:00  Alarm updated from ALARM to OK
2026-12-26T22:27:00.499000+00:00  Alarm updated from OK to ALARM
2026-12-26T22:22:12.342000+00:00  Alarm updated from INSUFFICIENT_DATA to OK
```

**Expected:** New orders confirm fast again, and a few minutes after the last slow minute (about four here) the alarm is `OK`: it needs fewer than 3 breaching points among the last 5. The history, newest first, shows the alarm going from INSUFFICIENT_DATA to OK when it was created, to ALARM during the delay and back to OK, and each move sent a notification to `kl-ops-alerts`. (In this rehearsal the emulator moved the alarm on arriving data points, so the run keeps placing orders until it is OK; CloudWatch evaluates every minute either way.)

### 9. Export the dashboard as JSON

A dashboard someone built by clicking is gone the day someone deletes it. `get-dashboard` returns the body exactly as CloudWatch stores it; `jq .` makes it readable. Copy `work/kl-orders-dashboard.json` into your `kiranaloop-platform` repository (for example as `observability/kl-orders-dashboard.json`) before `cleanup.sh` deletes `work/`. The export holds your account ID, the API ID and the saga's ARN, so treat it as generated output: the source stays `dashboard.jq`, or a `Dashboard` construct in the CDK app of Module 11.

```bash
mkdir -p work
aws cloudwatch get-dashboard --dashboard-name kl-orders --query DashboardBody --output text | jq . > work/kl-orders-dashboard.json
jq -r '.widgets[] | "\(.type)\t\(.x),\(.y)\t\(.properties.title // "title row")"' work/kl-orders-dashboard.json
wc -c < work/kl-orders-dashboard.json | awk '{print $1 " bytes"}'
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ mkdir -p work
$ aws cloudwatch get-dashboard --dashboard-name kl-orders --query DashboardBody --output text | jq . > work/kl-orders-dashboard.json
$ jq -r '.widgets[] | "\(.type)\t\(.x),\(.y)\t\(.properties.title // "title row")"' work/kl-orders-dashboard.json
text	0,0	title row
metric	0,2	Orders per minute, all cities (OrdersPlaced, EMF)
metric	8,2	Order confirmation: kl-order-saga ExecutionTime
metric	16,2	API answer time: kl-orders-api
metric	0,8	API answers: 4xx, 5xx and requests
metric	8,8	Lambda duration p99: the payment and the handler
metric	16,8	Saga outcomes and handler errors
alarm	0,14	Alarms
log	8,14	Latest orders: paste a traceId into X-Ray
$ wc -c < work/kl-orders-dashboard.json | awk '{print $1 " bytes"}'
7733 bytes
```

**Expected:** Nine widgets with their positions: the title row, three symptom graphs, three cause graphs, the alarm status and the Logs Insights table, about 8 KB of JSON.

### 10. Write your own: the five exercises

Fill the gaps in `starter/`. Each one says what breaks without it:

1. `OrderTelemetry.addOrderMetrics`: the `_aws` directive and the two metric values. Without it orders still work, which is right (telemetry must never break the order path), but `OrdersPlaced` has no data and the first graph stays empty.
2. `StepFunctionsSaga.start`: pass the trace header to `StartExecution`. Without it the saga starts a trace of its own, and the trace you find from an order's log line ends at the `StartExecution` call.
3. `observe.sh`: the alarm `kl-order-confirm-p99` on the p99 of `AWS/States` `ExecutionTime`. Without it nothing pages anyone when payments are slow.
4. `dashboard.jq`: the graph of the saga's `ExecutionTime`, the first thing the person on call needs.
5. `deploy-saga.sh`: X-Ray permissions on the saga's role and tracing on the state machine.

The scripts stop with a message while an exercise is missing, as below; the Java gaps show in the output instead. When the Java is done, delete the `@Disabled` lines in `src/test/java`, run `(cd starter && mvn -q -B package)` so the tests check your work, then `export KL_CODE="$PWD/starter"` so that `kl-orders.sh` runs your handler, and repeat the rehearsal with `starter/deploy-saga.sh`, `starter/deploy-api.sh` and `starter/observe.sh` (run `./cleanup.sh` against the emulator first for a clean start).

```bash
starter/deploy-saga.sh
OUT=$(KL_CODE="$PWD/starter" ./kl-orders.sh place); ORDER=$(tail -1 <<< "$OUT" | jq -r .orderId)
grep '^{"timestamp"' <<< "$OUT" | jq -c '{message, orderId, traceId, emf: has("_aws")}'
./kl-orders.sh wait "$ORDER" | head -1
./kl-orders.sh trace "$ORDER"
starter/observe.sh > /dev/null
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ starter/deploy-saga.sh
deploy-saga.sh: EXERCISE 5 is not done: kl-order-saga-role has no X-Ray permissions, or SAGA_TRACING is not enabled=true.
$ OUT=$(KL_CODE="$PWD/starter" ./kl-orders.sh place); ORDER=$(tail -1 <<< "$OUT" | jq -r .orderId)
$ grep '^{"timestamp"' <<< "$OUT" | jq -c '{message, orderId, traceId, emf: has("_aws")}'
{"message":"order placed","orderId":"ORD-2026-031764","traceId":"1-6b30404f-b51d455c6f6b1c392270c60c","emf":false}
$ ./kl-orders.sh wait "$ORDER" | head -1
ORD-2026-031764	SUCCEEDED	{"orderId":"ORD-2026-031764","status":"CONFIRMED","utr":"612031764001"}
$ ./kl-orders.sh trace "$ORDER"
log line: {"timestamp":"2026-12-26T22:31:43.851Z","message":"order placed","orderId":"ORD-2026-031764","status":201,"latencyMs":183,"traceId":"1-6b30404f-b51d455c6f6b1c392270c60c"}
trace 1-6b30404f-b51d455c6f6b1c392270c60c: 4 spans, one # = 100 ms
span                                  starts    takes
kl-place-order                           0ms    198ms  ##
  DynamoDB                              14ms      9ms  #
  DynamoDB                              37ms     61ms  #
  StepFunctions                        101ms     90ms  #
$ starter/observe.sh > /dev/null
observe.sh: EXERCISE 3 is not done: this run did not create or update kl-order-confirm-p99 on the p99 of AWS/States ExecutionTime.
```

**Expected:** `starter/deploy-saga.sh` stops before it changes anything: "EXERCISE 5 is not done". The starter's handler answers 201, but its line has no `_aws` (EXERCISE 1). The saga still confirms the order, yet the order's trace holds only `kl-place-order` and its three SDK calls: the saga is in a trace of its own (EXERCISE 2). `starter/observe.sh` stops at "EXERCISE 3 is not done".

### 11. Deploy the base and the order path in your account

Open terminal 1, which is not pointed at the emulator, sign in, and deploy base-cdk. Turn on Application Signals once for the account (it creates a service-linked role), then build your starter and deploy it with two values the scripts read from the environment: the ap-south-1 ARN of the Java layer from the table "AWS Lambda Layer for OpenTelemetry ARNs" on the [ADOT Lambda page](https://aws-otel.github.io/docs/getting-started/lambda/) (layer versions change often, so the lab does not pin one), and the email address for `kl-ops-alerts`. Confirm the subscription from the email AWS sends, or no notification arrives. Publishing the SnapStart version takes a minute or two, as in Module 8.

```bash
aws login --profile kl-dev --remote
export AWS_PROFILE=kl-dev
(cd base-cdk && cdk deploy -c expires="$(date -u -d '+2 days' +%F)")
./seed-stock.sh
aws application-signals start-discovery
read -r -p 'Java layer ARN for ap-south-1 (ADOT Lambda page): ' KL_OTEL_LAYER_ARN; export KL_OTEL_LAYER_ARN
read -r -p 'Email address for kl-ops-alerts: ' KL_ALERT_EMAIL; export KL_ALERT_EMAIL
(cd starter && mvn -q -B package)
starter/deploy-saga.sh
starter/deploy-api.sh
starter/observe.sh
```

*Illustrative (not run): Needs a real AWS account: AWS Emulator cannot run java25 or attach the OpenTelemetry layer, and only your account sends email.*

**Expected:** The stack outputs as in Module 8, `kl-place-order` version 1 `On`, `Active`, `JSON` and `1` layer, the line "email subscription for …: open the message from AWS Notifications and confirm it", and the three alarms. In the CloudWatch console, the dashboard `kl-orders` appears under Dashboards.

### 12. Break it in your account and read the real trace

Give the dashboard a few normal minutes, inject the delay and keep the load running while you watch the dashboard and your inbox. Then read the real trace and Application Signals: this is the picture the rehearsal could only approximate.

```bash
./kl-orders.sh load 2 10 | tail -1
./inject-delay.sh 3000
./kl-orders.sh load 6 10 | tail -1
aws cloudwatch describe-alarms --alarm-names kl-order-confirm-p99 kl-orders-api-p99 kl-orders-api-5xx \
  --query 'MetricAlarms[].[AlarmName, StateValue]' --output text
ORDER=$(aws logs filter-log-events --log-group-name /aws/lambda/kl-mock-upi-payment --filter-pattern '{ $.delayMs = 3000 }' \
  --query 'events[-1].message' --output json | jq -r 'fromjson | .orderId')
./kl-orders.sh trace "$ORDER"
./inject-delay.sh 0
./kl-orders.sh load 5 10 | tail -1
mkdir -p work && aws cloudwatch get-dashboard --dashboard-name kl-orders --query DashboardBody --output text | jq . > work/kl-orders-dashboard.json
```

*Illustrative (not run): Needs a real AWS account: the calls through kl-orders-api, real traces and the email notifications happen only there.*

**Expected:** An ALARM email for `kl-order-confirm-p99` within about five minutes of the first slow order, none for `kl-orders-api-p99`, and an OK email a few minutes after the delay is removed. The waterfall starts with `kl-place-order` at about 200 ms; under `kl-order-saga`, `MockUpiPayment` and the segments of `kl-mock-upi-payment` take about 3,000 ms each. On the dashboard the saga's p99 climbs while the API's stays flat. In Application Signals, `kl-place-order` appears with its latency, faults and the DynamoDB and Step Functions calls the layer recorded.

## Verify

`verify.sh` checks the configuration first: retention on the three log groups, active tracing and the JSON log format on `kl-place-order`, active tracing on the mock gateway, tracing on `kl-order-saga`, the API's access log, the metric filter, the three alarms with their metrics, statistics, thresholds and ALARM and OK actions on `kl-ops-alerts`, the inbox subscription and the dashboard. Then the Done criteria, from what the last two hours left behind: JSON lines with an order ID and a trace ID, `OrdersPlaced` data, an ALARM in the history of `kl-order-confirm-p99` whose breaching data points are all above 3,000 ms, the API's p99 alarm quiet, notifications in the inbox, a trace that starts at `kl-place-order` with a slow span of at least 2,900 ms below it, and the export matching the live dashboard. NOTE lines are information, not checks. Here it ran against AWS Emulator after the recovery; in your account the NOTE about the handler waiting becomes a check that `kl-place-order` answered in under a second.

```bash
./verify.sh
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
== Configuration
PASS log group /aws/lambda/kl-place-order keeps logs 7 days
PASS log group /aws/lambda/kl-mock-upi-payment keeps logs 7 days
PASS log group /aws/apigateway/kl-orders-api keeps logs 7 days
PASS kl-place-order has Lambda active tracing and the JSON log format
PASS kl-mock-upi-payment has Lambda active tracing
PASS kl-order-saga sends its traces to X-Ray
PASS kl-orders-api writes access logs to /aws/apigateway/kl-orders-api
NOTE kl-place-order:live has no OpenTelemetry layer (set KL_OTEL_LAYER_ARN and re-run deploy-api.sh in your account; AWS Emulator has none)
PASS metric filter kl-place-order-errors turns ERROR lines into PlaceOrderErrors
PASS kl-order-confirm-p99 watches the p99 of AWS/States ExecutionTime (above 2,000 ms) and notifies kl-ops-alerts on ALARM and OK
PASS kl-orders-api-p99 watches the p99 of AWS/ApiGateway Latency (above 500 ms) and notifies kl-ops-alerts on ALARM and OK
PASS kl-orders-api-5xx watches AWS/ApiGateway 5xx (5 or more) and notifies kl-ops-alerts on ALARM and OK
PASS kl-ops-alerts delivers to the test inbox kl-ops-inbox
PASS dashboard kl-orders shows the saga's p99 next to the API's
== Done
PASS /aws/lambda/kl-place-order has 50 JSON 'order placed' lines with an order ID and a trace ID, for example ORD-2026-031764 in 1-6b30404f-b51d455c6f6b1c392270c60c
PASS OrdersPlaced has data: 49 orders in the last two hours (KiranaLoop/Orders, from EMF)
PASS kl-order-confirm-p99 went to ALARM with every breaching p99 data point at 3575 ms or more: the injected 3-second delay
NOTE kl-order-confirm-p99 is OK now, and the injected delay is 0 ms
NOTE kl-orders-api-p99 had no data to judge in AWS Emulator: the rehearsal's orders went through LocalApi, not kl-orders-api
PASS kl-ops-alerts delivered 5 notification(s) to kl-ops-inbox
PASS trace 1-6b303e7f-944718afed99701b29fb24a2 starts at kl-place-order and shows the slow span: kl-place-order > kl-order-saga took 3586 ms; kl-place-order itself took 3212 ms
NOTE in AWS Emulator kl-place-order waits for the saga (3212 ms): the emulator runs a Standard workflow inside StartExecution until its first Wait state; in your account it answers in well under a second
PASS the dashboard is exported as JSON: work/kl-orders-dashboard.json has the 9 widgets of kl-orders
PASS kl-orders is tagged project=kiranaloop, lab=m12
== 0 check(s) failed
```

## If something goes wrong

- **`kl-order-confirm-p99` stays `OK` (or `INSUFFICIENT_DATA`) although the payments are slow, and the dashboard's confirmation graph is empty.** Cause: The alarm does not watch the metric the saga publishes: the `StateMachineArn` dimension is mistyped or names another state machine, the statistic is `Average` instead of `p99`, or the alarm was created on the API's `Latency`. Or there was too little slow traffic: three of five one-minute periods must breach, and in your account metrics arrive about a minute late. Fix: Copy the dimensions from `aws cloudwatch list-metrics --namespace AWS/States --metric-name ExecutionTime`, compare them with `aws cloudwatch describe-alarms --alarm-names kl-order-confirm-p99 --query "MetricAlarms[0].[Dimensions, ExtendedStatistic]"`, and re-run `observe.sh`. Keep `./kl-orders.sh load` running for at least five minutes after `./inject-delay.sh 3000`, and read the alarm's `StateReason`, which lists the data points it judged.
- **`./kl-orders.sh trace ORD-…` shows `kl-place-order` and its SDK calls but no `kl-order-saga`, while X-Ray holds the saga in a separate trace (or nothing at all).** Cause: The trace context did not cross the asynchronous hop: `StartExecution` carried no trace header (EXERCISE 2), tracing is off on `kl-order-saga`, or its role lacks the X-Ray actions, so Step Functions cannot send its segments (EXERCISE 5). In your account a request that was not sampled has no trace at all; at the lab's load every request falls inside the reservoir of one a second. Fix: Check `aws stepfunctions describe-execution --execution-arn …:ORD-… --query traceHeader` (empty means no header was passed), `aws stepfunctions describe-state-machine --state-machine-arn … --query tracingConfiguration` and the role's policy in `aws iam get-role-policy --role-name kl-order-saga-role --policy-name kl-order-saga-role-access`. Fix and redeploy, then place a new order: X-Ray cannot join traces after the fact. Allow half a minute after the saga ends before you look.
- **Orders succeed and their lines are in `/aws/lambda/kl-place-order`, but `OrdersPlaced` never appears in `aws cloudwatch list-metrics --namespace KiranaLoop/Orders`.** Cause: CloudWatch Logs found no valid EMF document: the line was written through `LambdaLogger`, which the JSON log format wraps in its own object so `_aws` sits inside `message`; `Timestamp` is in seconds instead of milliseconds, or older than two weeks; a dimension named in `Dimensions` has no top-level key of the same name; or the log group uses the Essentials class (formerly Infrequent Access), which extracts no metrics. Fix: Read one raw line with `aws logs filter-log-events --log-group-name /aws/lambda/kl-place-order --max-items 1`: it must start with `{` and have `_aws`, `Service`, `City` and `OrdersPlaced` at the top level. Check the class with `aws logs describe-log-groups --log-group-name-prefix /aws/lambda/kl-place-order --query "logGroups[0].logGroupClass"`; a group created in the wrong class must be deleted and created again as Standard. The unit test `aNewOrderIsAnEmbeddedMetricFormatDocument` catches the first three causes before you deploy.

## Clean up

`cleanup.sh` deletes newest first: the dashboard and the three alarms, the metric filter, the topic (its subscriptions go with it) and the inbox, then the order path as in Module 8 (the API and its access log group, `kl-place-order` with its versions, alias, log group and role, `kl-order-saga` and its role, `kl-mock-upi-payment` with its log group and role), then the base (the stack `KlOrdersBase` in your account, or what `base-emulator.sh` built), then `work/` with the exported dashboard. Custom metrics and X-Ray traces cannot be deleted; they cost nothing more once no data arrives. It ends with the sweep. Here it ran against the emulator after `verify.sh`.

```bash
./cleanup.sh
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
dashboard kl-orders: deleted
alarm kl-order-confirm-p99: deleted
alarm kl-orders-api-p99: deleted
alarm kl-orders-api-5xx: deleted
metric filter kl-place-order-errors: deleted
topic kl-ops-alerts: deleted
queue kl-ops-inbox: deleted
kl-orders-api: deleted
log group /aws/apigateway/kl-orders-api: deleted
kl-place-order: deleted
log group /aws/lambda/kl-place-order: deleted
role kl-place-order-role: deleted
kl-order-saga: deleted
role kl-order-saga-role: deleted
kl-mock-upi-payment: deleted
log group /aws/lambda/kl-mock-upi-payment: deleted
role kl-mock-upi-role: deleted
user pool kl-store-users: deleted
kl-orders: deleted
work/: removed
== sweep
KiranaLoop sweep: 2026-12-26 22:33 UTC, Regions: ap-south-1 ap-south-2 us-east-1
STATE REGION      CHECK                          RESOURCE
SKIP  ap-south-2  Region not enabled             -

Skipped (not enabled): ap-south-2
PASS: nothing billable found in 66 checks.
```

## Reflection

`kl-order-confirm-p99` caught the slow payment because it watches the saga, not the API. Name one customer-facing failure that none of the three alarms would catch, for example a saga that never closes (so `ExecutionTime` has no data point at all) or a store app that cannot reach the API (so there is no traffic to be slow), and the metric, alarm and missing-data setting you would add for it.

## Files

- `starter/`: what you begin with
- `solution/`: a finished version to compare with
- `verify.sh`: prints PASS or FAIL per check
- `cleanup.sh`: deletes everything this lab created
- `cost.md`: what the lab costs, and what it costs if left running
