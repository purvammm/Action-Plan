/* Lesson 8.3: failure handling, retries and idempotency (retries by invocation type, asynchronous retries,
   destinations and DLQs, SQS batches and partial batch responses, poison messages, idempotency keys and the
   Powertools idempotency utility, timeout chains from API Gateway through Lambda to downstream calls).
   Emulator examples use Python functions (AWS Emulator runs Python and Node.js); the Java code runs locally or
   against the emulator's DynamoDB. */
(function () {
  const idempotentOrders = String.raw`import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ThreadLocalRandom;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.*;

/** The Idempotency-Key pattern behind POST /orders, written out by hand against kl-orders. */
public class IdempotentOrders {
  static final String TABLE = "kl-orders";
  static final DynamoDbClient DDB = DynamoDbClient.create();

  record Reply(int status, String orderId, String note) {
    public String toString() { return status + " " + (orderId == null ? "" : orderId + " ") + note; }
  }

  public static void main(String[] args) throws Exception {
    String body = "{\"storeId\":\"ST-PUN-0042\",\"items\":[{\"productId\":\"PR-ATTA-5KG\",\"qty\":2}]}";
    System.out.println("1) First request:          " + placeOrder("7f3c9a12-store-app", body));
    System.out.println("2) Client retry, same key: " + placeOrder("7f3c9a12-store-app", body));
    String changed = body.replace("\"qty\":2", "\"qty\":20");
    System.out.println("3) Same key, new body:     " + placeOrder("7f3c9a12-store-app", changed));
    System.out.println("4) No Idempotency-Key:     " + placeOrder(null, body));

    // 5) A double-tap: 20 copies of one request arrive at the same moment in different environments
    var replies = new ConcurrentHashMap<Integer, Integer>();
    var orderIds = ConcurrentHashMap.<String>newKeySet();
    try (var pool = Executors.newFixedThreadPool(20)) {
      for (int i = 0; i < 20; i++) pool.submit(() -> {
        Reply r = placeOrder("b41e07d5-double-tap", body);
        replies.merge(r.status(), 1, Integer::sum);
        if (r.status() == 201) orderIds.add(r.orderId());
      });
    }
    long written = DDB.query(q -> q.tableName(TABLE).keyConditionExpression("PK = :pk")
        .expressionAttributeValues(Map.of(":pk", s("STORE#ST-PUN-0042"))).select(Select.COUNT)).count();
    System.out.println("5) 20 simultaneous copies: every 201 carried the same order: " + (orderIds.size() == 1)
        + "; the rest were told 409 (in progress): " + replies.keySet().stream().allMatch(c -> c == 201 || c == 409));
    System.out.println("   Orders stored for ST-PUN-0042 after all five tests: " + written);

    var stored = DDB.getItem(g -> g.tableName(TABLE).consistentRead(true)
        .key(Map.of("PK", s("IDEMPOTENCY#7f3c9a12-store-app"), "SK", s("REQUEST")))).item();
    long hours = Math.round((Long.parseLong(stored.get("expiresAt").n()) - Instant.now().getEpochSecond()) / 3600.0);
    System.out.println("6) Record for key 7f3c9a12-store-app: status=" + stored.get("status").s() + ", orderId="
        + stored.get("orderId").s() + ", requestHash=" + stored.get("requestHash").s().substring(0, 12) + "..., TTL in about " + hours + " h");
  }

  static Reply placeOrder(String idempotencyKey, String body) {
    if (idempotencyKey == null || idempotencyKey.isBlank()) return new Reply(400, null, "Idempotency-Key header is required");
    Map<String, AttributeValue> key = Map.of("PK", s("IDEMPOTENCY#" + idempotencyKey), "SK", s("REQUEST"));
    String hash = sha256(body);
    long now = Instant.now().getEpochSecond();
    try {   // claim the key: only one caller can create this item
      DDB.putItem(p -> p.tableName(TABLE).conditionExpression("attribute_not_exists(PK)")
          .returnValuesOnConditionCheckFailure(ReturnValuesOnConditionCheckFailure.ALL_OLD)
          .item(Map.of("PK", key.get("PK"), "SK", key.get("SK"), "status", s("IN_PROGRESS"), "requestHash", s(hash),
              "expiresAt", n(now + 24 * 3600))));       // DynamoDB TTL removes the record after a day
    } catch (ConditionalCheckFailedException seen) {
      Map<String, AttributeValue> old = seen.item();
      if (!old.get("requestHash").s().equals(hash)) return new Reply(422, null, "Idempotency-Key was already used with a different body");
      if (old.get("status").s().equals("IN_PROGRESS")) return new Reply(409, null, "the first request with this key is still running");
      return new Reply(201, old.get("orderId").s(), "replayed from the idempotency record");
    }
    String orderId = "ORD-2026-%06d".formatted(ThreadLocalRandom.current().nextInt(1_000_000));
    DDB.putItem(p -> p.tableName(TABLE).conditionExpression("attribute_not_exists(PK)")
        .item(Map.of("PK", s("STORE#ST-PUN-0042"), "SK", s("ORDER#2026-12-26#" + orderId),
            "GSI1PK", s("ORDER#" + orderId), "GSI1SK", s("ORDER"), "status", s("PLACED"))));
    DDB.updateItem(u -> u.tableName(TABLE).key(key)    // record the outcome so retries get the same answer
        .updateExpression("SET #st = :done, orderId = :id").expressionAttributeNames(Map.of("#st", "status"))
        .expressionAttributeValues(Map.of(":done", s("COMPLETED"), ":id", s(orderId))));
    return new Reply(201, orderId, "created");
  }

  static String sha256(String text) {
    try {
      return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8)));
    } catch (Exception e) { throw new IllegalStateException(e); }
  }

  static AttributeValue s(String v) { return AttributeValue.fromS(v); }
  static AttributeValue n(long v) { return AttributeValue.fromN(Long.toString(v)); }
}`;

  const timeoutBudget = String.raw`import java.net.ServerSocket;
import java.net.Socket;
import java.net.URI;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.exception.ApiCallTimeoutException;
import software.amazon.awssdk.core.retry.RetryMode;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;

/** A dependency that accepts connections and never answers, and an SDK client with a time budget. */
public class TimeoutBudget {
  public static void main(String[] args) throws Exception {
    AtomicInteger attempts = new AtomicInteger();
    ServerSocket stuck = new ServerSocket(0);                     // a "database" that hangs
    Thread.ofVirtual().start(() -> {
      while (true) {
        try { Socket s = stuck.accept(); attempts.incrementAndGet(); Thread.ofVirtual().start(() -> sleepQuietly(s)); }
        catch (Exception e) { return; }
      }
    });

    DynamoDbClient ddb = DynamoDbClient.builder()
        .region(Region.AP_SOUTH_1)
        .endpointOverride(URI.create("http://127.0.0.1:" + stuck.getLocalPort()))
        .credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create("local", "local")))
        .overrideConfiguration(o -> o
            .apiCallAttemptTimeout(Duration.ofMillis(800))         // each try
            .apiCallTimeout(Duration.ofMillis(1500))               // the whole call, retries included
            .retryStrategy(RetryMode.STANDARD))                    // up to 3 attempts with backoff and jitter
        .build();

    long start = System.nanoTime();
    try {
      ddb.getItem(g -> g.tableName("kl-orders").key(Map.of("PK", AttributeValue.fromS("STORE#ST-PUN-0042"), "SK", AttributeValue.fromS("PROFILE"))));
    } catch (ApiCallTimeoutException e) {
      double seconds = Math.round((System.nanoTime() - start) / 1e8) / 10.0;
      System.out.println("GetItem gave up after about " + seconds + " s: " + e.getClass().getSimpleName());
    }
    System.out.println("Connection attempts the stuck service saw: " + attempts.get());
    stuck.close();
  }

  static void sleepQuietly(Socket s) {
    try (s) { Thread.sleep(60_000); } catch (Exception ignored) { }
  }
}`;

  const notifyPy = `"""kl-invoice-notify: tells a store owner on WhatsApp that a new invoice is ready (the gateway is simulated)."""
import json


def handler(event, context):
    store = event["storeId"]
    if store == "ST-HYD-0019":                 # the gateway rejects this store's phone number every time
        raise RuntimeError("WhatsApp gateway rejected the phone number of " + store)
    print(json.dumps({"notified": store, "invoice": event["invoiceKey"]}))
    return {"notified": store}`;

  const asyncCli = String.raw`aws iam create-role --role-name kl-invoice-notify-role --query Role.Arn --output text \
  --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}'
# Lambda sends failure records with the function's own role, so it needs sqs:SendMessage on the queue
aws iam put-role-policy --role-name kl-invoice-notify-role --policy-name failure-destination \
  --policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"sqs:SendMessage","Resource":"arn:aws:sqs:ap-south-1:000000000000:kl-invoice-notify-failed"}]}'
FAILED_URL=$(aws sqs create-queue --queue-name kl-invoice-notify-failed --query QueueUrl --output text)
zip -q notify.zip notify.py
aws lambda create-function --function-name kl-invoice-notify --runtime python3.15 --handler notify.handler \
  --role arn:aws:iam::000000000000:role/kl-invoice-notify-role --zip-file fileb://notify.zip \
  --tags project=kiranaloop,lab=m08,owner=purvam,expires=2026-12-31 --query State --output text
aws lambda wait function-active-v2 --function-name kl-invoice-notify
# Defaults are 2 retries and 6 hours. Here: 1 retry, events at most 1 hour old, and an on-failure destination
aws lambda put-function-event-invoke-config --function-name kl-invoice-notify \
  --maximum-retry-attempts 1 --maximum-event-age-in-seconds 3600 \
  --destination-config '{"OnFailure":{"Destination":"arn:aws:sqs:ap-south-1:000000000000:kl-invoice-notify-failed"}}' \
  --query '{Retries:MaximumRetryAttempts,MaxAgeS:MaximumEventAgeInSeconds,OnFailure:DestinationConfig.OnFailure.Destination}'
# Two invoice events, delivered asynchronously
aws lambda invoke --function-name kl-invoice-notify --invocation-type Event --cli-binary-format raw-in-base64-out \
  --payload '{"storeId":"ST-PUN-0042","invoiceKey":"invoices/ST-PUN-0042/2026-12/INV-000187.pdf"}' ok.json
aws lambda invoke --function-name kl-invoice-notify --invocation-type Event --cli-binary-format raw-in-base64-out \
  --payload '{"storeId":"ST-HYD-0019","invoiceKey":"invoices/ST-HYD-0019/2026-12/INV-000188.pdf"}' bad.json
# Lambda retries the failing event about a minute later, then sends its record to the queue
for i in $(seq 1 30); do
  RECORD=$(aws sqs receive-message --queue-url "$FAILED_URL" --wait-time-seconds 10 --query 'Messages[0].Body' --output text)
  [ "$RECORD" != "None" ] && break
done
echo "$RECORD" | jq '{condition: .requestContext.condition, attempts: .requestContext.approximateInvokeCount,
  storeId: .requestPayload.storeId, functionError: .responseContext.functionError, error: .responsePayload.errorMessage}'`;

  const reservePy = `"""kl-inventory-reserve: reserves stock for each order message from kl-inventory-q.
Each attempt is counted in kl-orders, so the output can show how often a message was processed."""
import json
import os

import boto3

ddb = boto3.client("dynamodb")
PARTIAL = os.environ.get("PARTIAL_BATCH") == "true"       # lets one function show both behaviours


def reserve(body):
    order = json.loads(body)
    ddb.update_item(TableName="kl-orders",
                    Key={"PK": {"S": "STORE#" + order["storeId"]}, "SK": {"S": "RESERVATION#" + order["orderId"]}},
                    UpdateExpression="ADD attempts :one", ExpressionAttributeValues={":one": {"N": "1"}})
    if not order.get("qty"):
        raise ValueError("qty missing for " + order["orderId"])


def handler(event, context):
    failures = []
    for record in event["Records"]:
        try:
            reserve(record["body"])
        except Exception:
            if not PARTIAL:
                raise                                          # one bad message fails the whole batch
            failures.append({"itemIdentifier": record["messageId"]})
    return {"batchItemFailures": failures}`;

  const redriveJson = String.raw`{
  "VisibilityTimeout": "12",
  "RedrivePolicy": "{\"deadLetterTargetArn\":\"arn:aws:sqs:ap-south-1:000000000000:kl-inventory-dlq\",\"maxReceiveCount\":\"3\"}"
}`;

  const batchCli = String.raw`aws iam create-role --role-name kl-inventory-reserve-role --query Role.Arn --output text \
  --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}'
aws iam put-role-policy --role-name kl-inventory-reserve-role --policy-name kl-inventory-reserve \
  --policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":["sqs:ReceiveMessage","sqs:DeleteMessage","sqs:GetQueueAttributes","sqs:ChangeMessageVisibility"],"Resource":"arn:aws:sqs:ap-south-1:000000000000:kl-inventory-q"},{"Effect":"Allow","Action":"dynamodb:UpdateItem","Resource":"arn:aws:dynamodb:ap-south-1:000000000000:table/kl-orders"}]}'
# The DLQ first, then kl-inventory-q: visibility timeout 6 x the 2-second function timeout, DLQ after 3 receives
DLQ_URL=$(aws sqs create-queue --queue-name kl-inventory-dlq --query QueueUrl --output text)
Q_URL=$(aws sqs create-queue --queue-name kl-inventory-q --attributes file://redrive.json --query QueueUrl --output text)
zip -q reserve.zip reserve.py
aws lambda create-function --function-name kl-inventory-reserve --runtime python3.15 --handler reserve.handler \
  --role arn:aws:iam::000000000000:role/kl-inventory-reserve-role --zip-file fileb://reserve.zip --timeout 2 \
  --tags project=kiranaloop,lab=m08,owner=purvam,expires=2026-12-31 --query State --output text
aws lambda wait function-active-v2 --function-name kl-inventory-reserve
send_orders() {
  for n in "$@"; do
    qty=2; [ "$n" = "$POISON" ] && qty=null
    aws sqs send-message --queue-url "$Q_URL" --query MessageId --output text >/dev/null \
      --message-body "{\"orderId\":\"ORD-2026-000$n\",\"storeId\":\"ST-PUN-0042\",\"productId\":\"PR-ATTA-5KG\",\"qty\":$qty}"
  done
}
wait_for_dlq() {
  for i in $(seq 1 40); do
    [ "$(aws sqs get-queue-attributes --queue-url "$DLQ_URL" --attribute-names ApproximateNumberOfMessages \
         --query Attributes.ApproximateNumberOfMessages --output text)" -ge "$1" ] && break
    sleep 3
  done
}
attempts() {
  aws dynamodb scan --table-name kl-orders --filter-expression 'begins_with(SK, :r)' \
    --expression-attribute-values '{":r":{"S":"RESERVATION#"}}' --query 'Items[].[SK.S,attempts.N]' --output text | sort
  echo "In the DLQ: $(aws sqs receive-message --queue-url "$DLQ_URL" --max-number-of-messages 10 \
    --query 'Messages[].Body' --output text | jq -r .orderId | sort | paste -sd' ')"
}
# Round 1: no partial batch responses. ORD-2026-000191 has no qty, so it can never succeed
POISON=191 send_orders 187 188 189 190 191
UUID=$(aws lambda create-event-source-mapping --function-name kl-inventory-reserve \
  --event-source-arn arn:aws:sqs:ap-south-1:000000000000:kl-inventory-q \
  --batch-size 10 --maximum-batching-window-in-seconds 1 --query UUID --output text)
wait_for_dlq 5
attempts
# Round 2: report only the failed messages
aws sqs purge-queue --queue-url "$DLQ_URL"
aws lambda update-function-configuration --function-name kl-inventory-reserve \
  --environment 'Variables={PARTIAL_BATCH=true}' --query LastUpdateStatus --output text
aws lambda wait function-updated-v2 --function-name kl-inventory-reserve
aws lambda update-event-source-mapping --uuid "$UUID" --function-response-types ReportBatchItemFailures \
  --query FunctionResponseTypes --output text
POISON=196 send_orders 192 193 194 195 196
wait_for_dlq 1
attempts`;

  const inventoryJava = String.raw`import com.amazonaws.services.lambda.runtime.Context;
import com.amazonaws.services.lambda.runtime.RequestHandler;
import com.amazonaws.services.lambda.runtime.events.SQSBatchResponse;
import com.amazonaws.services.lambda.runtime.events.SQSEvent;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.List;

/** The kl-inventory-q consumer in Java, reporting only the failed messages. main() stands in for Lambda and SQS. */
public class InventoryReserve implements RequestHandler<SQSEvent, SQSBatchResponse> {
  interface Stock { void reserve(String orderId, String productId, int qty); }

  private static final ObjectMapper JSON = new ObjectMapper();
  private final Stock stock;

  InventoryReserve(Stock stock) { this.stock = stock; }

  @Override
  public SQSBatchResponse handleRequest(SQSEvent event, Context context) {
    List<SQSBatchResponse.BatchItemFailure> failures = new ArrayList<>();
    for (SQSEvent.SQSMessage message : event.getRecords()) {
      try {                                                   // one bad message must not fail the batch
        JsonNode order = JSON.readTree(message.getBody());
        int qty = order.path("qty").asInt(0);
        if (qty <= 0) throw new IllegalArgumentException("qty missing for " + order.path("orderId").asText());
        stock.reserve(order.get("orderId").asText(), order.get("productId").asText(), qty);
      } catch (Exception e) {
        System.out.println("failed " + message.getMessageId() + ": " + e.getMessage());
        failures.add(new SQSBatchResponse.BatchItemFailure(message.getMessageId()));
      }
    }
    return new SQSBatchResponse(failures);                    // an empty list means "the whole batch succeeded"
  }

  public static void main(String[] args) throws Exception {
    var handler = new InventoryReserve((orderId, productId, qty) ->
        System.out.println("reserved " + qty + " x " + productId + " for " + orderId));
    List<SQSEvent.SQSMessage> batch = new ArrayList<>();
    for (int n = 187; n <= 191; n++) {
      var message = new SQSEvent.SQSMessage();
      message.setMessageId("msg-" + n);
      message.setBody("{\"orderId\":\"ORD-2026-000" + n + "\",\"storeId\":\"ST-PUN-0042\",\"productId\":\"PR-ATTA-5KG\",\"qty\":"
          + (n == 191 ? "null" : "2") + "}");
      batch.add(message);
    }
    var event = new SQSEvent();
    event.setRecords(batch);
    System.out.println("Response to Lambda: " + JSON.writeValueAsString(handler.handleRequest(event, null)));
  }
}`;

  const tableIfMissing = String.raw`aws dynamodb describe-table --table-name kl-orders >/dev/null 2>&1 || {
  aws dynamodb create-table --table-name kl-orders --billing-mode PAY_PER_REQUEST \
    --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \
    --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE >/dev/null
  aws dynamodb wait table-exists --table-name kl-orders
}`;

  COURSE.addLessons('m08', [{
    id: 'm08-l3',
    num: '8.3',
    title: 'Failure handling, retries and idempotency',
    minutes: 60,
    label: 'Core',
    prereqs: ['m08-l1', 'm08-l2', 'm07-l5', 'm01-l3'],
    exam: ['2.1', '2.2'],
    simple: `Things fail: a payment gateway times out, a message arrives malformed, a weak mobile signal makes the store app send the same order twice. Lambda retries some failures on its own, and each way of invoking a function retries differently, so you decide where failed events end up instead of losing them. Because retries mean the same work can arrive more than once, every operation that changes data must be idempotent: doing it twice has the same effect as doing it once.`,
    analogy: {
      text: `A courier with a parcel for a kirana store rings the bell; nobody answers, so he tries again a little later, gives up after the second try and leaves the parcel on the depot's "undelivered" shelf with a note saying why (a destination or dead-letter queue). When the store owner phones twice about the same order, a careful shopkeeper reads out the order slip number (the idempotency key) and says "already booked" instead of sending a second load.`,
      limit: `The shopkeeper remembers the first call; Lambda, SQS and API Gateway do not, so a duplicate arrives looking brand new, and the "already booked" check has to live in your data store, not in anyone's memory.`
    },
    how: [
      `### Who retries depends on how the function was invoked
In lesson {{lesson:m08-l1}} you met the three invocation types. Their failure behaviour is what you design around.`,
      { type: 'table', caption: 'Retries and failure paths by invocation type', head: ['Invocation', 'Who retries, how often', 'Where a failure ends up', 'What you configure'], rows: [
        ['Synchronous (API Gateway, function URL, SDK)', 'Lambda never does; the caller may (the AWS SDKs and CLI retry throttles and timeouts; API Gateway does not retry)', 'An error returned to the caller', 'Client retries with backoff and an `Idempotency-Key`; timeouts shorter than the caller\'s'],
        ['Asynchronous (S3, SNS, EventBridge)', 'Lambda: function errors twice by default (after 1 minute, then 2), configurable 0–2; throttles and system errors with backoff for up to 6 hours', 'Dropped, unless you add an on-failure **destination** or a **dead-letter queue**', '`MaximumRetryAttempts`, `MaximumEventAgeInSeconds` (60–21,600), `DestinationConfig`'],
        ['Event source mapping on SQS', 'The queue: the message becomes visible again after the visibility timeout, until `maxReceiveCount`', 'The **queue\'s** dead-letter queue (its redrive policy)', 'Visibility timeout, redrive policy, `ReportBatchItemFailures`, batch size and window'],
        ['Event source mapping on Kinesis or DynamoDB Streams', 'Lambda retries the batch until it succeeds or the records expire, holding up that shard', 'An on-failure destination for the mapping', '`BisectBatchOnFunctionError`, `MaximumRetryAttempts`, `MaximumRecordAgeInSeconds` (Module 9)']
      ] },
      `Even without errors, an asynchronous event can be delivered twice, because Lambda's internal queue is eventually consistent, and SQS promises at-least-once delivery. Duplicates are normal, not a bug to wait for.

### Destinations and dead-letter queues for asynchronous events
An **on-failure destination** receives a JSON record when an event fails every attempt or grows older than the maximum age. The record says why (\`condition\`: \`RetriesExhausted\` or \`EventAgeExceeded\`), how many attempts were made, the original event and the error, which speeds up triage. Targets are a standard SQS queue, a standard SNS topic, another function, an EventBridge bus, or (for failures only) an S3 bucket. An **on-success destination** can chain the next step. A {{term:dead-letter queue}} (DLQ) on the function is the older option: an SQS or SNS standard queue or topic that gets only the event, with the error code and message as attributes, and it is set per function, not per version or alias. Prefer destinations for new designs. Either way, the function's execution role needs permission to send there (\`sqs:SendMessage\`, \`sns:Publish\`, \`events:PutEvents\`), and FIFO queues and topics are not supported.

### SQS batches, partial failures and poison messages
For SQS, Lambda's pollers receive up to the **batch size** (10 by default, up to 10,000 for a standard queue, which needs a batching window of at least 1 second above 10) and invoke the function synchronously. If the function returns normally, Lambda deletes the whole batch. If it throws, *every* message in the batch becomes visible again after the visibility timeout, including those already processed, so they are processed again.

With \`ReportBatchItemFailures\` turned on for the mapping, the function returns \`{"batchItemFailures": [{"itemIdentifier": "<messageId>"}]}\` and Lambda deletes everything else. An empty list means full success. An exception, invalid JSON or an unknown message ID still fails the whole batch. On a FIFO queue, stop at the first failure and report it and every later message, to keep the order.

A {{term:poison message}} can never succeed: a missing quantity, a product that no longer exists. Without a redrive policy it cycles forever. With one, it moves to the queue's DLQ after \`maxReceiveCount\` receives (AWS recommends at least 5). Set the visibility timeout to at least six times the function timeout, plus the batching window, so a slow batch is not redelivered while it is still running.`,
      { type: 'widget', widget: 'queue-sim', preset: 'partial-batch', caption: 'A batch of ten from kl-inventory-q where one message fails, with and without partial batch responses. Predict how often each message is processed before you run it.' },
      `### Idempotency keys
{{term:Idempotency}} means that repeating an operation has no further effect: \`SET status = PAID\` is idempotent; \`ADD qty -2\` is not. Creating an order is never naturally idempotent, so the client makes it so. The store app generates an {{term:idempotency key}} (a UUID) once per tap of "Place order", sends it in the \`Idempotency-Key\` header, and reuses it for every retry of that tap. The server then:

1. Claims the key with a conditional write (\`attribute_not_exists(PK)\`) of a record \`IN_PROGRESS\` with a hash of the request body and a TTL.
2. Does the work (the order write is itself conditional) and stores the outcome in the record: \`COMPLETED\` and the order ID.
3. On a repeat, returns the stored response; answers \`409\` if the first attempt is still running, and \`422\` if the same key arrives with a different body.

Queue consumers do the same with a business key from the message (\`orderId\` plus the step, such as \`reserve\`), not the SQS message ID, which changes when a producer sends the same event again.`,
      { type: 'example', title: 'The Idempotency-Key flow against kl-orders', intro: `A single Java file implements the three steps above with the AWS SDK for Java 2.x against \`kl-orders\` in AWS Emulator, then fires 20 copies of one request at the same moment, as a double-tapping user on a flaky network would.`, tabs: [
        { label: 'IdempotentOrders.java', lang: 'java', code: idempotentOrders, run: { id: 'm08-l3-idempotency', env: 'java', emulator: true, timeout: 240, setup: tableIfMissing, normalize: [['ORD-2026-\\d{6}', 'ORD-2026-<n>']] } }
      ], after: `The retry got the *same* order ID back, the changed body was refused with 422, and 20 simultaneous copies created exactly one order: one request won the conditional write and the others saw \`IN_PROGRESS\` (409) or, if they came after it finished, the stored result. Two orders exist in total, one per key. In production the record's \`expiresAt\` attribute is the table's TTL attribute ({{lesson:m07-l8}}), and the \`IN_PROGRESS\` state needs its own short expiry, so that a request that crashed after claiming the key can be retried.` },
      `In production you rarely hand-write this. The **Powertools for AWS Lambda (Java) idempotency utility** (\`software.amazon.lambda:powertools-idempotency-dynamodb\` 2.12.0) does it with an \`@Idempotent\` annotation or the functional \`Idempotency.makeIdempotent(...)\`. It stores records in a DynamoDB table (partition key \`id\`, TTL attribute \`expiration\`) with the states \`INPROGRESS\`, \`COMPLETED\` and \`EXPIRED\`, keeps them for one hour by default, raises \`IdempotencyAlreadyInProgressException\` for concurrent duplicates, can validate that a repeated payload has not changed, and deletes the record when your code throws, so a failed attempt can be retried. Call \`Idempotency.registerLambdaContext(context)\` so an in-progress record expires with the invocation's remaining time.`,
      { type: 'code', lang: 'java', code: String.raw`public PlaceOrderHandler() {
  Idempotency.config()
      .withConfig(IdempotencyConfig.builder()
          .withEventKeyJMESPath("headers.\"idempotency-key\"")     // HTTP API payload 2.0 lower-cases header names
          .withPayloadValidationJMESPath("powertools_json(body)")  // same key with a different body is refused
          .withThrowOnNoIdempotencyKey(true)
          .withExpiration(Duration.ofHours(24))
          .build())
      .withPersistenceStore(DynamoDBPersistenceStore.builder().withTableName("kl-idempotency").build())
      .configure();
}

@Idempotent
public APIGatewayV2HTTPResponse handleRequest(APIGatewayV2HTTPEvent event, Context context) { ... }`, caption: 'The same rules with Powertools (annotation style, AspectJ weaving required)', illustrative: 'needs the Lambda runtime and AspectJ weaving in the build; the hand-written version above, which ran, shows what the utility stores and checks' },
      `### Timeout chains
Every caller stops waiting at some point. If an inner layer can wait longer than the layer above it, the client sees an error while the work carries on, retries, and creates a duplicate unless the operation is idempotent. So budget the timeouts from the outside in, each shorter than its caller.`,
      { type: 'diagram', id: 'm08-l3-d1', title: 'A timeout budget for POST /orders', desc: 'Two rows of four boxes. The top row is the request path from left to right: the store app sends POST /orders with an Idempotency-Key and waits 12 seconds per try, retrying once with the same key; the HTTP API kl-orders-api waits at most 30 seconds, its maximum integration timeout; the Lambda function kl-place-order has a 10-second timeout; its SDK calls to DynamoDB and the mock UPI gateway have an 800 ms attempt timeout and a 1.5-second total. The bottom row, under three of the boxes, shows what happens when a limit is reached: the SDK raises ApiCallTimeoutException after 1.5 seconds, well inside the function timeout; the function checks its remaining time and answers 503 asking the client to retry with the same key; and the store app retries once with the same key and receives the stored order. Because the function always answers within 10 seconds, the HTTP API never reaches its own 30-second limit, after which it would return an error while the function kept running. Every inner limit is shorter than the one outside it.', w: 4, h: 2,
        groups: [
          { label: 'Request path: each limit shorter than its caller\'s', from: [0, 0], to: [3, 0], kind: 'plain' },
          { label: 'When a limit is reached', from: [0, 1], to: [3, 1], kind: 'plain' }
        ],
        nodes: [
          { id: 'app', label: 'Store app', sub: '12 s per try, 1 retry', icon: 'phone', at: [0, 0] },
          { id: 'api', label: 'kl-orders-api', sub: 'HTTP API: gives up at 30 s', icon: 'api', at: [1, 0] },
          { id: 'fn', label: 'kl-place-order', sub: 'Lambda timeout 10 s', icon: 'function', at: [2, 0], tone: 'accent' },
          { id: 'dep', label: 'DynamoDB, UPI gateway', sub: 'SDK: 800 ms a try, 1.5 s total', icon: 'db', at: [3, 0] },
          { id: 'app2', label: 'Retry, same key', sub: 'gets the stored order', icon: 'user', at: [0, 1], tone: 'ok' },
          { id: 'fn2', label: 'Checks time left', sub: '503: retry with same key', icon: 'function', at: [2, 1] },
          { id: 'dep2', label: 'ApiCallTimeoutException', sub: 'after 1.5 s', icon: 'alarm', at: [3, 1], tone: 'bad' }
        ],
        edges: [
          { from: 'app', to: 'api', label: 'POST /orders' }, { from: 'api', to: 'fn', label: 'invoke' }, { from: 'fn', to: 'dep', label: 'SDK calls' },
          { from: 'dep', to: 'dep2', style: 'dotted' }, { from: 'dep2', to: 'fn2', style: 'dashed' }, { from: 'fn2', to: 'app2', label: 'error, then retry', style: 'dashed' }
        ] },
      `The outer limits are fixed: an HTTP API waits at most 30 seconds and a REST API 29 seconds by default; Step Functions and function URLs wait until the function returns. Inside the function, \`context.getRemainingTimeInMillis()\` tells you whether another call still fits. The SDK enforces the inner budget: \`apiCallAttemptTimeout\` bounds each try and \`apiCallTimeout\` the whole call, retries included.`,
      { type: 'code', lang: 'java', code: timeoutBudget, caption: 'An SDK client with a time budget against a dependency that never answers', run: { id: 'm08-l3-timeouts', env: 'java', timeout: 120 } }
    ],
    examples: [
      {
        title: 'Asynchronous retries and an on-failure destination',
        intro: `\`kl-invoice-notify\` runs asynchronously when a new invoice PDF lands in S3 and sends a WhatsApp notice. One store's phone number is always rejected. This runs in AWS Emulator, which implements the retry delay, so the run waits about a minute. Predict: how many times does the failing event run, and what reaches the queue?`,
        tabs: [
          { label: 'notify.py', lang: 'python', file: 'notify.py', code: notifyPy },
          { label: 'AWS CLI', lang: 'bash', code: asyncCli, run: { id: 'm08-l3-async', env: 'emulator', transcript: true, timeout: 300 } }
        ],
        after: `What to notice in this real output from AWS Emulator:

- Both \`invoke\` calls returned **202** at once: the caller learns nothing about success or failure.
- The good event ran once. The bad one ran **twice** (\`approximateInvokeCount: 2\`: the first attempt plus the one retry configured), about a minute apart, and then Lambda sent the record with \`condition: RetriesExhausted\`, the original payload and the error message to \`kl-invoice-notify-failed\`.
- Nothing was lost and nothing was hidden in a log file. An alarm on that queue's depth tells you a store is not being notified; after fixing the phone number, a small script can replay the \`requestPayload\` values.
- With the defaults (2 retries) the record would arrive after about three minutes and show 3 attempts.`
      },
      {
        title: 'Partial batch responses and a poison message on kl-inventory-q',
        intro: `The stock-reservation consumer reads \`kl-inventory-q\` through an event source mapping. Each attempt is counted in \`kl-orders\` so you can see how often every message was processed. Round 1 fails the whole batch when one message is bad; round 2 reports only the failed message. AWS Emulator runs the Python version; the Java tab is the same consumer as a Java team would write it, run locally with a test batch. The run takes about two minutes. Predict the attempt counts for both rounds.`,
        tabs: [
          { label: 'reserve.py', lang: 'python', file: 'reserve.py', code: reservePy },
          { label: 'redrive.json', lang: 'json', file: 'redrive.json', code: redriveJson },
          { label: 'AWS CLI', lang: 'bash', code: batchCli, run: { id: 'm08-l3-batch', env: 'emulator', transcript: true, timeout: 420, setup: tableIfMissing } },
          { label: 'InventoryReserve.java', lang: 'java', code: inventoryJava, run: { id: 'm08-l3-batch-java', env: 'java', timeout: 120 } }
        ],
        after: `What to notice:

- **Round 1** (no partial batch responses): the four good orders were processed **3 times each**, and all five messages, good ones included, ended in \`kl-inventory-dlq\`. One malformed message caused twelve reservation attempts for four orders (eight of them duplicates) and pushed four good orders into the DLQ.
- **Round 2** (\`ReportBatchItemFailures\`): the good orders were processed **once**, only \`ORD-2026-000196\` was retried, and after its third receive it alone moved to the DLQ. That is how a poison message should end: parked, visible and harmless.
- The Java handler returned exactly the shape Lambda expects, \`{"batchItemFailures":[{"itemIdentifier":"msg-191"}]}\`, by catching each message's exception instead of letting it escape.
- Even round 2 retried a message that could never succeed. Telling the two kinds of failure apart (a malformed message versus a busy database) and sending the first kind straight to a "rejected" queue saves retries.
- In real code the reservation itself is idempotent (a conditional write keyed on the order ID), so even round 1's repeats would not reserve stock three times. Partial batch responses reduce duplicates; only idempotency makes them harmless.
- This demo uses \`maxReceiveCount\` 3 to finish quickly; use at least 5 in production.`
      }
    ],
    tryIt: [
      { type: 'predict', prompt: `\`kl-inventory-reserve\` has \`ReportBatchItemFailures\` turned on. A batch of 10 arrives; while processing message 7, the code throws a \`NullPointerException\` that nothing catches. What does Lambda do?`, options: [
        { text: 'Treats the whole batch as failed: all 10 messages become visible again after the visibility timeout.', correct: true, why: 'An exception (or a timeout) is a complete failure even with partial batch responses. Catch errors per message and report their IDs instead.' },
        { text: 'Deletes messages 1–6 and retries 7–10.', correct: false, why: 'Lambda never infers progress from an exception; it only knows what your response tells it.' },
        { text: 'Retries only message 7.', correct: false, why: 'That needs a returned batchItemFailures list naming message 7, which an uncaught exception never produces.' },
        { text: 'Sends message 7 straight to the dead-letter queue.', correct: false, why: 'Messages reach the queue\'s DLQ only after maxReceiveCount receives, and here all ten are received again.' }
      ] },
      { type: 'command', prompt: `Write the AWS CLI command that makes \`kl-invoice-notify\` retry a failed asynchronous event **once**, discard events older than **2 hours**, and send failure records to \`arn:aws:sqs:ap-south-1:000000000000:kl-invoice-notify-failed\`.`, accept: [
        're:^aws lambda put-function-event-invoke-config (?=.*--function-name kl-invoice-notify)(?=.*--maximum-retry-attempts 1)(?=.*--maximum-event-age-in-seconds 7200)(?=.*--destination-config .*OnFailure.*Destination.*arn:aws:sqs:ap-south-1:000000000000:kl-invoice-notify-failed).*$',
        're:^aws lambda update-function-event-invoke-config (?=.*--function-name kl-invoice-notify)(?=.*--maximum-retry-attempts 1)(?=.*--maximum-event-age-in-seconds 7200)(?=.*--destination-config .*OnFailure.*Destination.*arn:aws:sqs:ap-south-1:000000000000:kl-invoice-notify-failed).*$'
      ], model: `aws lambda put-function-event-invoke-config --function-name kl-invoice-notify --maximum-retry-attempts 1 --maximum-event-age-in-seconds 7200 --destination-config '{"OnFailure":{"Destination":"arn:aws:sqs:ap-south-1:000000000000:kl-invoice-notify-failed"}}'`, explain: `\`put-function-event-invoke-config\` replaces the whole configuration; \`update-function-event-invoke-config\` changes only what you pass. Retries range from 0 to 2 and the maximum age from 60 to 21,600 seconds. The execution role also needs \`sqs:SendMessage\` on the queue.` },
      { type: 'open', prompt: `Design the timeout budget for \`POST /orders\`: the store app, \`kl-orders-api\` (HTTP API), \`kl-place-order\` (Lambda, DynamoDB conditional write and a call to the mock UPI gateway). Give a number for each layer, say where retries happen, and explain why a client retry cannot create a second order.`, checklist: [
        'Each layer\'s timeout is shorter than its caller\'s, and the HTTP API\'s 30-second maximum is respected',
        'SDK calls have both a per-attempt and a total timeout, and the function checks its remaining time before a slow call',
        'Retries happen in exactly one or two deliberate places, with backoff, not at every layer',
        'The client reuses the same Idempotency-Key for its retry, and the server stores and replays the outcome',
        'Long or uncertain work (the payment) can move to an asynchronous path such as Step Functions'
      ], model: `Store app: 12 seconds per attempt, one retry with the **same** \`Idempotency-Key\` and a jittered delay. HTTP API: its integration timeout is at most 30 seconds, but the function finishes well before that. \`kl-place-order\`: timeout 10 seconds. Inside it: DynamoDB calls with an 800 ms attempt timeout and a 1.5-second total (the SDK's standard retries happen inside that budget), and the UPI call with a 3-second total; before calling UPI the function checks that \`getRemainingTimeInMillis()\` leaves at least 4 seconds, and otherwise answers 503 "retry with the same key". The client retry is safe because the first request claimed the key with a conditional write: a repeat gets the stored order (201), a concurrent one gets 409, a changed body gets 422. For a slow payment provider, return 202 with the order ID and let a Step Functions saga ({{lesson:m08-l7}}) finish the payment asynchronously.` }
    ],
    mistakes: [
      { mistake: `Configuring a dead-letter queue on the Lambda function to catch failed SQS messages.`, fix: `A function's DLQ (or on-failure destination) is for **asynchronous** invocations only. For an SQS event source, put the redrive policy and DLQ on the **source queue** and set \`maxReceiveCount\`.` },
      { mistake: `Letting one bad message throw out of a batch handler, so the good messages are processed again and finally land in the DLQ with the bad one.`, fix: `Turn on \`ReportBatchItemFailures\`, catch errors per message and return their IDs in \`batchItemFailures\`, as round 2 of the example did. Powertools' batch utility does the bookkeeping for you.` },
      { mistake: `A visibility timeout equal to or shorter than the function timeout.`, fix: `Lambda refuses a mapping whose function timeout exceeds the visibility timeout, but with equal values a batch that waited in the batching window or was retried after a throttle can become visible again while it is still being handled. Use at least six times the function timeout plus the batching window, and raise the queue's timeout before the function's.` },
      { mistake: `Generating the idempotency key on the server, or deriving it from a timestamp or the SQS message ID.`, fix: `The key must be the same for every retry of one user action: the client creates it once per tap and resends it. Consumers use a business key from the message body, such as \`orderId\` plus the step.` },
      { mistake: `A function timeout of 60 seconds behind an HTTP API, and SDK clients with no timeouts at all.`, fix: `The API gives up at 30 seconds while the function keeps working, and the client's retry duplicates the order. Budget from the outside in: function below the API, SDK attempt and total timeouts below the function, and idempotency for whatever still slips through.` }
    ],
    production: `### Make failures visible
Alarm when any DLQ or failure destination has messages (\`ApproximateNumberOfMessagesVisible\` above 0), on \`DestinationDeliveryFailures\` and \`DeadLetterErrors\` (Lambda could not even record the failure), on \`AsyncEventAge\` for asynchronous backlogs, and on \`ApproximateAgeOfOldestMessage\` for queues. A DLQ nobody watches only delays the loss of data. Keep a tested redrive procedure (SQS can move messages back with a redrive task, Module 9) and fix the cause before replaying.

### Choose retry counts deliberately
Every retry is a billed invocation and more load on a struggling dependency. Fail fast on errors that will never succeed (validation), retry with backoff and jitter on those that might (throttling, timeouts), and limit concurrency with the mapping's \`MaximumConcurrency\` (2 to 1,000) or reserved concurrency so retries cannot overwhelm the database. Never let two layers both retry three times; that is nine attempts.

### Idempotency in practice
Store idempotency records with a TTL long enough to cover the client's retry window (KiranaLoop: 24 hours) and an in-progress expiry about as long as the function timeout. Keep responses small (DynamoDB items are capped at 400 KB). Make side effects downstream idempotent too: pass the order ID as the mock UPI gateway's idempotency token, so a retried payment is not charged twice.

### Cost
Retries, DLQ messages and idempotency records are cheap compared with a duplicate order. The hand-written flow above adds two small writes per order (claim and complete), about {{cost:ddb.ondemand.wru.million * 2}} per million orders on an on-demand table, plus a little storage until the TTL removes the records.`,
    deeper: `### "Exactly once" is at-least-once plus idempotency
SQS standard queues, Lambda's asynchronous queue and most HTTP clients deliver at least once. SQS FIFO queues add five-minute deduplication on the producer side, but a consumer that crashes after its side effect and before the delete still sees the message again. The only end-to-end guarantee you can build is at-least-once delivery with idempotent processing. Module 9 adds the transactional outbox for the publish side.

### When Lambda's asynchronous queue cannot keep up
Lambda's asynchronous queue is eventually consistent and can deliver an event twice. If the function cannot keep up, events can also age out or be dropped before they run; the \`AsyncEventsDropped\` metric counts them, and an on-failure destination receives a record with \`EventAgeExceeded\`. Reserved concurrency of 0 sends new asynchronous events straight to the destination or DLQ without retries.

### Recursive loops
A function that writes to the queue, topic, bucket or event bus that triggers it can loop forever. Lambda detects such loops through SQS, SNS, S3 and EventBridge custom buses (using tracing headers) and stops the chain after about 16 invocations, records \`RecursiveInvocationsDropped\` and emails the account contacts. It cannot see loops through other services, such as DynamoDB, so design them out.

### Streams behave differently
Kinesis and DynamoDB Streams keep order per shard, so one failing record blocks the records behind it until it succeeds or expires; partial batch responses there name the failing record's sequence number (Module 9).`,
    interview: {
      answer: `I start from the fact that delivery is at least once: API clients retry, SQS redelivers and asynchronous events can arrive twice. For the KiranaLoop order API the client sends an Idempotency-Key that it reuses on every retry. The function claims the key in DynamoDB with a conditional write, places the order with another conditional write, and stores the result, so a repeat gets the same order, a concurrent duplicate gets 409 and a changed body gets 422; in production I would use the Powertools idempotency utility. Around that I set timeouts from the outside in, put on-failure destinations on asynchronous functions, and use partial batch responses and a dead-letter queue on SQS consumers, with alarms on every DLQ.`,
      followups: [
        { q: 'What happens when a Lambda function consuming from SQS fails halfway through a batch?', a: 'By default the whole batch is a failure: every message, including those already processed, becomes visible again after the visibility timeout and is processed again. Each one that keeps failing (or keeps arriving in a batch with the failing one) reaches maxReceiveCount and moves to the DLQ, so good messages can end up there too. With ReportBatchItemFailures the function returns only the failed message IDs, Lambda deletes the rest, and only the failures are retried. An uncaught exception still fails the whole batch.' },
        { q: 'Destination or dead-letter queue for an asynchronous function?', a: 'An on-failure destination: it supports SQS, SNS, Lambda, EventBridge and S3, can be set per version or alias, and its record includes the error, the attempt count and the reason. A function DLQ keeps only the event payload and is set per function. Neither applies to SQS event sources, where the DLQ belongs on the queue.' }
      ]
    },
    recall: {
      line: 'Synchronous: the caller retries. Asynchronous: Lambda retries function errors twice (1 and 2 minutes) and keeps events up to 6 hours, then an on-failure destination or DLQ. SQS: visibility timeout ≥ 6 × function timeout, maxReceiveCount ≥ 5, ReportBatchItemFailures. Idempotency key from the client, claimed with a conditional write. Timeouts shrink inwards.',
      cards: [
        { front: 'What does Lambda do with a failed asynchronous event by default?', back: 'Retries function errors twice (about 1 minute, then 2 minutes later) and throttles or system errors for up to 6 hours, then discards the event unless an on-failure destination or DLQ is configured.' },
        { front: 'When does Lambda treat an SQS batch as a complete failure even with ReportBatchItemFailures?', back: 'When the function throws or times out, returns invalid JSON, or reports an empty, null or unknown itemIdentifier. An empty or null batchItemFailures list means complete success.' },
        { front: 'What makes a create operation such as POST /orders idempotent?', back: 'A client-generated Idempotency-Key reused on retries; the server claims it with a conditional write (IN_PROGRESS plus a request hash and TTL), does the work, stores COMPLETED and the response, and replays it for repeats (409 while in progress, 422 for a different body).' },
        { front: 'How long does an HTTP API wait for a Lambda integration?', back: 'At most 30 seconds (a REST API 29 seconds by default). The function keeps running after the API gives up, so its timeout must be shorter.' }
      ]
    },
    quick: [
      { id: 'm08-l3-q1', type: 'single', stem: 'kl-inventory-reserve reads kl-inventory-q through an event source mapping. Where should failed messages end up so the team can inspect and replay them?', options: [
        { text: 'In a dead-letter queue set in kl-inventory-q\'s redrive policy, with maxReceiveCount of at least 5', correct: true, why: 'For SQS event sources, retries and the DLQ are the queue\'s job.' },
        { text: 'In an on-failure destination on the function', correct: false, why: 'Function destinations apply to asynchronous invocations, not to SQS event source mappings.' },
        { text: 'In the function\'s DeadLetterConfig', correct: false, why: 'That DLQ is also for asynchronous invocations only.' },
        { text: 'Nowhere: Lambda retries SQS messages until they succeed', correct: false, why: 'Without a redrive policy a poison message does cycle until the queue\'s retention period ends, and then it is lost.' }
      ] },
      { id: 'm08-l3-q2', type: 'multi', stem: 'Which settings make an SQS-triggered function safer against duplicates and poison messages? (Choose three.)', options: [
        { text: 'A visibility timeout of at least six times the function timeout', correct: true, why: 'Otherwise a slow batch becomes visible again while it is still being processed.' },
        { text: 'ReportBatchItemFailures with per-message error handling', correct: true, why: 'Only the failed messages are retried; the good ones are deleted.' },
        { text: 'A redrive policy with a DLQ and maxReceiveCount of at least 5', correct: true, why: 'Poison messages are parked after a few receives instead of cycling.' },
        { text: 'A function timeout longer than the visibility timeout', correct: false, why: 'Lambda rejects such a mapping, and it would cause duplicates.' },
        { text: 'MaximumRetryAttempts of 2 on the function', correct: false, why: 'That setting is for asynchronous invocations; SQS retries come from the queue.' }
      ] },
      { id: 'm08-l3-q3', type: 'short', stem: 'What value of FunctionResponseTypes turns on partial batch responses for an SQS event source mapping?', accept: ['ReportBatchItemFailures', 're:^\\["?ReportBatchItemFailures"?\\]$'], explain: 'Set it with --function-response-types ReportBatchItemFailures on create- or update-event-source-mapping, and return {"batchItemFailures":[{"itemIdentifier": messageId}]} from the function.' }
    ],
    refs: [
      { title: 'How Lambda handles errors and retries with asynchronous invocation (AWS Lambda Developer Guide)', url: 'https://docs.aws.amazon.com/lambda/latest/dg/invocation-async-error-handling.html' },
      { title: 'Handling errors for an SQS event source in Lambda (AWS Lambda Developer Guide)', url: 'https://docs.aws.amazon.com/lambda/latest/dg/services-sqs-errorhandling.html' },
      { title: 'Idempotency (Powertools for AWS Lambda, Java)', url: 'https://docs.aws.amazon.com/powertools/java/latest/utilities/idempotency/' }
    ]
  }]);
})();
