/* Lesson 9.1: Amazon SQS. Standard and FIFO queues (message groups, deduplication), the visibility timeout, long
   polling, dead-letter queues and redrive, delay queues, retention and the 1 MiB message limit, at-least-once
   delivery and an idempotent consumer with a DynamoDB conditional write. Task m09a. */
COURSE.addLessons('m09', [{
  id: 'm09-l1',
  num: '9.1',
  title: 'SQS: queues, visibility timeouts, DLQs and idempotent consumers',
  minutes: 60,
  label: 'Core',
  prereqs: ['m06-l5', 'm07-l8', 'm08-l3'],
  exam: ['2.1', '2.2'],
  simple: `A queue sits between the service that has work and the service that does it. The order API drops a message in and carries on; a worker takes it out when it has capacity and deletes it only after the work is done. If the worker crashes, the message comes back for another try, so every worker must cope with seeing the same message twice.`,
  analogy: {
    text: `Think of the order desk at a distributor's godown. Order slips go into a tray. A packer takes a slip and turns it face down while packing, so nobody else picks it up. If the packer stamps it done, the slip is thrown away; if the packer goes home sick, the slip is turned face up again after half an hour for someone else. A slip that keeps failing (a product code nobody recognises) goes to the supervisor's tray after three attempts.`,
    limit: `A paper slip exists once, but SQS can occasionally hand the same message to two workers, and a slow packer may still finish after the slip was turned face up again, so the work itself has to be safe to repeat.`
  },
  how: [
    `### A queue between the order API and its workers
{{term:Amazon SQS}} stores messages until a consumer asks for them. A producer, such as the order API \`kl-place-order\`, calls \`SendMessage\` and carries on; SQS keeps the message redundantly across Availability Zones. A consumer, such as the inventory worker, calls \`ReceiveMessage\` when it has capacity: SQS never pushes. The queue decouples the two sides in time (the worker can be down for an hour), in rate (a festival-sale burst waits in the queue instead of overloading the worker) and in failure (a message whose processing fails is tried again).

Receiving does not remove a message. SQS hides it for the {{term:visibility timeout}} and returns a {{term:receipt handle}}, a token for this one delivery; the message is now *in flight*. When the work succeeds, the consumer calls \`DeleteMessage\` with that receipt handle. When the consumer crashes or the work fails, it does nothing: the timeout expires, the message becomes visible again, and the next receive returns it with \`ApproximateReceiveCount\` one higher. After \`maxReceiveCount\` receives, the redrive policy moves it to a {{term:dead-letter queue (DLQ)}}. KiranaLoop gives every consumer its own pair: \`kl-inventory-q\` and \`kl-inventory-dlq\`, \`kl-notifications-q\` and \`kl-notifications-dlq\`, \`kl-analytics-q\` and \`kl-analytics-dlq\`.`,
    { type: 'diagram', kind: 'sequence', id: 'm09-l1-d1', title: 'One message, two receives and a delete', desc: 'The order API sends an OrderPlaced message for ORD-2026-000187 to kl-inventory-q. Worker A receives it with receipt handle 1 and receive count 1; SQS hides the message for the visibility timeout. Worker A crashes before deleting it. When the timeout expires the message is visible again: worker B receives the same message with a new receipt handle 2 and receive count 2, processes it and deletes it with receipt handle 2. If a message is received maxReceiveCount times without being deleted, SQS moves it to the dead-letter queue kl-inventory-dlq instead of delivering it again.',
      actors: ['Order API', 'kl-inventory-q', 'Worker A', 'Worker B'],
      steps: [
        { from: 0, to: 1, label: 'SendMessage (OrderPlaced)' },
        { from: 2, to: 1, label: 'ReceiveMessage (long poll)' },
        { from: 1, to: 2, label: 'message, receipt handle 1, count 1', style: 'dashed' },
        { note: 'hidden for the visibility timeout', at: 1 },
        { note: 'crashes before DeleteMessage', at: 2 },
        { from: 3, to: 1, label: 'ReceiveMessage after the timeout' },
        { from: 1, to: 3, label: 'same message, handle 2, count 2', style: 'dashed' },
        { from: 3, to: 1, label: 'DeleteMessage (handle 2)' },
        { note: 'no delete after maxReceiveCount receives: moved to kl-inventory-dlq', at: 1 }
      ] },
    { type: 'widget', widget: 'queue-sim', preset: 'standard-retry', caption: 'A standard queue whose consumer fails once and succeeds on the retry: watch the receive count and the moment the message becomes visible again.' },
    `### Standard or FIFO
You choose the type when you create a queue and cannot convert it later.`,
    { type: 'table', caption: 'Standard and FIFO queues (quotas for ap-south-1, checked 26 December 2026)', head: ['', 'Standard queue', 'FIFO queue'], rows: [
      ['Ordering', 'Best effort: usually in order, never guaranteed', 'Strict order within each {{term:message group ID}}; groups are independent'],
      ['Duplicates', '{{term:at-least-once delivery}}: a message is occasionally delivered twice', 'No duplicates introduced: a send that repeats a deduplication ID within 5 minutes is accepted and dropped'],
      ['Throughput', 'Nearly unlimited calls per second per action', '300 calls a second per action (3,000 messages with batches of 10); high throughput mode in Mumbai: up to 9,000 calls (90,000 messages batched)'],
      ['In flight', 'About 120,000 messages', '120,000 messages'],
      ['Delay per message', 'Yes, `DelaySeconds` on each send', 'No, only on the whole queue'],
      ['Name and DLQ', 'Any name; the DLQ must be standard', 'Name ends in `.fifo`; the DLQ must be FIFO'],
      ['Requests', '{{price:sqs.standard.million}}', '{{price:sqs.fifo.million}}'],
      ['KiranaLoop uses it for', 'Work per order where order does not matter: stock counts, notifications, analytics', 'Changes that must apply in sequence per key: the status updates of one store\'s orders']
    ] },
    `A FIFO queue never lets two receives work on one group at the same time: while a message of group \`ST-PUN-0042\` is in flight, later messages of that group wait until it is deleted or its visibility timeout expires (one receive may take several messages of a group, in order), and other groups carry on in parallel. Many group values (a store, an order) give parallelism; one value for everything gives a single-file queue. Deduplication uses the {{term:message deduplication ID}} you send or, with content-based deduplication, a SHA-256 hash of the body (not the attributes). It only catches resends **within 5 minutes**: it protects against a producer retrying after a timeout, not against a worker processing a message twice.`,
    { type: 'widget', widget: 'queue-sim', preset: 'fifo-groups', caption: 'FIFO message groups per store: order within a group, parallelism across groups.' },
    `### The visibility timeout
The default is 30 seconds, the range 0 seconds to 12 hours, set on the queue or on each receive. Set it above the longest time a worker needs. Too short, and a second worker takes the message while the first is still working, so one order is counted twice. Too long, and the messages of a crashed worker wait that long for their next attempt. A slow job extends its own timeout with \`ChangeMessageVisibility\` as a heartbeat, but never beyond 12 hours from the first receive; setting it to 0 hands a message back at once. For a Lambda consumer the rule is a visibility timeout of at least six times the function timeout ({{lesson:m08-l3}}). Always delete with the receipt handle of the *latest* receive: an old one can return success without deleting anything.`,
    { type: 'widget', widget: 'queue-sim', preset: 'visibility-too-short', caption: 'A visibility timeout shorter than the processing time: a second consumer starts on the same message.' },
    `### Short and long polling
By default \`ReceiveMessage\` uses short polling: it asks a sample of SQS servers and answers at once, so it can return nothing while messages exist. {{term:long polling}} (\`WaitTimeSeconds\` on the call or \`ReceiveMessageWaitTimeSeconds\` on the queue, at most 20 seconds) asks all servers and holds the request open until a message arrives or the wait ends. One receive returns up to 10 messages. Every receive is a billed request, empty or not, so long polling is both quicker to react and cheaper; KiranaLoop sets 20 seconds on every queue.

### Dead-letter queues and redrive
The redrive policy names the DLQ (same type, account and Region) and \`maxReceiveCount\`. A value of 1 parks a message after a single failed attempt; 3 to 5 is usual, and Lambda's guidance is at least 5. A redrive allow policy on the DLQ can limit which source queues may use it. Mind retention: in a standard queue a message keeps its original enqueue time when it moves, so a DLQ with the default 4 days deletes it sooner than you think. Give DLQs the 14-day maximum. (FIFO queues reset the time when the message moves.)

When the bug is fixed, {{term:redrive}} moves the messages back: \`StartMessageMoveTask\` sends them to the source queue or another queue of the same type, at a rate you can cap (up to 500 messages a second), for at most 36 hours per task. Redriven messages are new messages with a new message ID and enqueue time, and SQS cannot filter or edit them on the way. Alarm on any message in a DLQ (Module 12).`,
    { type: 'widget', widget: 'queue-sim', preset: 'poison-dlq', caption: 'A malformed message fails every time and moves to the DLQ after maxReceiveCount receives.' },
    `### Delays, retention and size
A delay queue (\`DelaySeconds\`, up to 15 minutes) hides new messages before their first delivery. Messages are kept for 4 days by default, from 60 seconds to 14 days, and then deleted unread. A message, attributes included, can be 1 byte to **1 MiB** (1,048,576 bytes): the limit rose from 256 KiB on 4 August 2025. Each 64 KB of payload is billed as one request, so a 1 MiB message counts as 16. Large documents such as invoice PDFs stay in S3 with their key in the message (the claim-check pattern; the SQS Extended Client Library automates it up to 2 GB). New queues are encrypted with SSE-SQS by default at no charge; choose SSE-KMS with a customer managed key when a key policy must decide who can read ({{lesson:m02-l6}}).

### At-least-once delivery and the idempotent consumer
Duplicates are normal, not a fault. A standard queue occasionally delivers a message twice, a visibility timeout can expire during slow work, a worker can finish the work and crash before \`DeleteMessage\`, and a producer can resend after a timeout. A consumer is idempotent when processing a message twice has the same effect as processing it once ({{term:idempotency}}). The recipe:

1. Take an {{term:idempotency key}} from the business data, such as \`OrderPlaced#ORD-2026-000187\`, never the SQS message ID, which changes with every resend and redrive.
2. Record the key with a {{term:conditional write}} (\`attribute_not_exists\`) in the **same DynamoDB transaction** as the effect, so both happen or neither does ({{lesson:m07-l8}}).
3. Delete the message only after that transaction commits.
4. Treat a failed condition as "already done": delete the message and move on.

Give the record a TTL longer than any retry or replay window. Why this is what "exactly once" means in practice is the subject of {{lesson:m09-l5}}.`
  ],
  examples: [
    {
      title: 'A poison message: visibility timeout, receive count, DLQ and redrive',
      intro: `This runs against AWS Emulator. It builds \`kl-inventory-q\` with its dead-letter queue, sends a malformed \`OrderPlaced\` event and plays a worker that crashes on it every time. Predict two things first: how long the long poll in step 5 waits, and what the fourth receive returns.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `TAGS=project=kiranaloop,lab=m09,owner=purvam,expires=2027-01-31
# 1. The dead-letter queue first, because the work queue's redrive policy names it. Keep failures 14 days.
DLQ_URL=$(aws sqs create-queue --queue-name kl-inventory-dlq --tags "$TAGS" \\
  --attributes MessageRetentionPeriod=1209600 --query QueueUrl --output text)
DLQ_ARN=$(aws sqs get-queue-attributes --queue-url "$DLQ_URL" --attribute-names QueueArn --query Attributes.QueueArn --output text)
# 2. The work queue: a 5-second visibility timeout keeps this demo short (use your slowest processing time),
#    long polling of 20 seconds, and the dead-letter queue after 3 receives
jq -n --arg dlq "$DLQ_ARN" '{VisibilityTimeout: "5", ReceiveMessageWaitTimeSeconds: "20",
  RedrivePolicy: ({deadLetterTargetArn: $dlq, maxReceiveCount: 3} | tojson)}' > queue-attributes.json
Q_URL=$(aws sqs create-queue --queue-name kl-inventory-q --tags "$TAGS" \\
  --attributes file://queue-attributes.json --query QueueUrl --output text)
aws sqs get-queue-attributes --queue-url "$Q_URL" --attribute-names All --query 'Attributes.{visibility: VisibilityTimeout,
  longPoll: ReceiveMessageWaitTimeSeconds, retention: MessageRetentionPeriod, maxBytes: MaximumMessageSize,
  sseSqs: SqsManagedSseEnabled, redrive: RedrivePolicy}'
# 3. A malformed OrderPlaced event (no items): the inventory worker fails on it every time
aws sqs send-message --queue-url "$Q_URL" --message-body '{"orderId":"ORD-2026-000187","storeId":"ST-PUN-0042"}' \\
  --query MessageId --output text
# 4. Receive 1. The worker crashes before DeleteMessage, so the message stays in flight, hidden
aws sqs receive-message --queue-url "$Q_URL" --attribute-names ApproximateReceiveCount \\
  --query 'Messages[0].[MessageId,Attributes.ApproximateReceiveCount]' --output text
aws sqs receive-message --queue-url "$Q_URL" --wait-time-seconds 0 --query 'length(Messages || \`[]\`)'
# 5. A long poll waits until the visibility timeout ends, then returns the same message again
SECONDS=0; aws sqs receive-message --queue-url "$Q_URL" --attribute-names ApproximateReceiveCount \\
  --query 'Messages[0].[MessageId,Attributes.ApproximateReceiveCount]' --output text; echo "long poll returned after \${SECONDS} s"
SECONDS=0; aws sqs receive-message --queue-url "$Q_URL" --attribute-names ApproximateReceiveCount \\
  --query 'Messages[0].[MessageId,Attributes.ApproximateReceiveCount]' --output text; echo "long poll returned after \${SECONDS} s"
# 6. The fourth receive gets nothing: SQS moved the message to the dead-letter queue instead
aws sqs receive-message --queue-url "$Q_URL" --wait-time-seconds 10 --query 'length(Messages || \`[]\`)'
aws sqs get-queue-attributes --queue-url "$DLQ_URL" --attribute-names ApproximateNumberOfMessages \\
  --query Attributes.ApproximateNumberOfMessages --output text
# 7. Look at it in the DLQ, then hand it back at once (visibility timeout 0) so it can be redriven
aws sqs receive-message --queue-url "$DLQ_URL" --attribute-names All --output json > dlq.json
jq -r '.Messages[0] | "body: \\(.Body)\\nmoved from: \\(.Attributes.DeadLetterQueueSourceArn)\\nreceives: \\(.Attributes.ApproximateReceiveCount)"' dlq.json
aws sqs change-message-visibility --queue-url "$DLQ_URL" --visibility-timeout 0 \\
  --receipt-handle "$(jq -r '.Messages[0].ReceiptHandle' dlq.json)"
# 8. A message one byte over the limit is refused
head -c 1048577 /dev/zero | tr '\\0' 'x' > too-big.txt
aws sqs send-message --queue-url "$Q_URL" --message-body file://too-big.txt --query MessageId --output text \\
  || echo "refused: the limit is 1,048,576 bytes (1 MiB)"
# 9. The worker is fixed: redrive the DLQ back to its source queue, 10 messages a second at most
aws sqs start-message-move-task --source-arn "$DLQ_ARN" --max-number-of-messages-per-second 10 --query TaskHandle --output text > /dev/null
until [ "$(aws sqs list-message-move-tasks --source-arn "$DLQ_ARN" --query 'Results[0].Status' --output text)" = COMPLETED ]; do sleep 1; done
aws sqs list-message-move-tasks --source-arn "$DLQ_ARN" --query 'Results[0].[Status,ApproximateNumberOfMessagesMoved]' --output text
# 10. The fixed worker processes it and deletes it with the receipt handle of this receive
aws sqs receive-message --queue-url "$Q_URL" --attribute-names ApproximateReceiveCount --output json > fixed.json
jq -r '.Messages[0] | "\\(.MessageId), receive \\(.Attributes.ApproximateReceiveCount): \\(.Body)"' fixed.json
aws sqs delete-message --queue-url "$Q_URL" --receipt-handle "$(jq -r '.Messages[0].ReceiptHandle' fixed.json)"
aws sqs get-queue-attributes --queue-url "$Q_URL" --attribute-names ApproximateNumberOfMessages ApproximateNumberOfMessagesNotVisible \\
  --query Attributes`, run: { id: 'm09-l1-poison', env: 'emulator', transcript: true, timeout: 240 } }
      ],
      after: `What to notice:

- The queue reports **1048576** as \`MaximumMessageSize\` and SSE-SQS switched on without being asked: both are the defaults for a new queue. The message one byte larger was refused.
- While the message was in flight, a short poll (\`--wait-time-seconds 0\`) returned nothing. The long polls waited about 5 seconds, the visibility timeout, and returned **the same message ID** with the receive count going 1, 2, 3.
- The fourth receive returned nothing because the count would have exceeded \`maxReceiveCount\`: SQS moved the message to \`kl-inventory-dlq\` and stamped it with \`DeadLetterQueueSourceArn\`. Nothing was lost, and nothing kept failing in a loop.
- The redrive completed and the fixed worker deleted the message, leaving both counts at 0. In AWS a redriven message is a **new message**, with a new message ID and enqueue time. AWS Emulator kept the old ID and went on counting (receive 5). Either way, the message ID is no basis for idempotency: key it on business data.`
    },
    {
      title: 'Two defences against duplicates: FIFO deduplication and an idempotent consumer',
      intro: `The first tab sends status updates for two stores to a FIFO queue, including a resend of the same update, and plays three workers. The second tab is the KiranaLoop inventory worker in Java 25 with the AWS SDK for Java 2.x: it reads \`OrderPlaced\` events (in the EventBridge format that lesson 9.2 produces) from the standard \`kl-inventory-q\` of the first example and adds each order to the store's units sold for the day in \`kl-orders\`. It receives the same order twice, once because the publisher retried and once because the worker crashes before \`DeleteMessage\`. Predict the final count.`,
      tabs: [
        { label: 'FIFO queue (AWS CLI)', lang: 'bash', code: `TAGS=project=kiranaloop,lab=m09,owner=purvam,expires=2027-01-31
# Status changes of one order must apply in order; different stores can be processed in parallel
F_URL=$(aws sqs create-queue --queue-name kl-order-status.fifo --tags "$TAGS" \\
  --attributes FifoQueue=true,ContentBasedDeduplication=false --query QueueUrl --output text)
# send <message group> <order> <status>: the deduplication ID names the change, so a resend has the same one
send() { aws sqs send-message --queue-url "$F_URL" --message-group-id "$1" --message-deduplication-id "$2-$3" \\
  --message-body "{\\"orderId\\":\\"$2\\",\\"status\\":\\"$3\\"}" --query '[MessageId,SequenceNumber]' --output text; }
send ST-PUN-0042 ORD-2026-000187 PLACED
send ST-PUN-0042 ORD-2026-000187 PACKED
send ST-HYD-0115 ORD-2026-000188 PLACED
# The producer timed out and sent PACKED again: accepted, same message ID, not stored twice
send ST-PUN-0042 ORD-2026-000187 PACKED
send ST-PUN-0042 ORD-2026-000187 DISPATCHED
aws sqs get-queue-attributes --queue-url "$F_URL" --attribute-names ApproximateNumberOfMessages \\
  --query Attributes.ApproximateNumberOfMessages --output text
# Three workers ask for one message each. While a group has a message in flight, the group waits.
for worker in 1 2 3; do
  aws sqs receive-message --queue-url "$F_URL" --attribute-names MessageGroupId --output json > "worker$worker.json"
  if [ -s "worker$worker.json" ]; then
    echo "worker $worker gets: $(jq -r '.Messages[0] | "\\(.Attributes.MessageGroupId) \\(.Body)"' "worker$worker.json")"
  else echo "worker $worker gets: nothing"; fi
done
# Worker 1 finishes PLACED and deletes it: the Pune group moves on to PACKED, never to DISPATCHED first
aws sqs delete-message --queue-url "$F_URL" --receipt-handle "$(jq -r '.Messages[0].ReceiptHandle' worker1.json)"
aws sqs receive-message --queue-url "$F_URL" --attribute-names MessageGroupId \\
  --query 'Messages[0].[Attributes.MessageGroupId,Body]' --output text`, run: { id: 'm09-l1-fifo', env: 'emulator', transcript: true } },
        { label: 'Idempotent consumer (Java)', lang: 'java', code: `import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;
import software.amazon.awssdk.services.dynamodb.model.TransactWriteItem;
import software.amazon.awssdk.services.dynamodb.model.TransactionCanceledException;
import software.amazon.awssdk.services.sqs.SqsClient;
import software.amazon.awssdk.services.sqs.model.Message;
import software.amazon.awssdk.services.sqs.model.MessageSystemAttributeName;

/** The kl-inventory worker: adds every OrderPlaced event to the store's units sold for the day, once per order,
    even though SQS can deliver the same event more than once. */
public class InventoryConsumer {
  record Item(String productId, int qty) {}
  record OrderPlaced(String orderId, String storeId, List<Item> items, int totalInr, String placedAt) {}
  record Event(String id, OrderPlaced detail) {}        // the EventBridge envelope; other fields are ignored

  static final String TABLE = "kl-orders";
  static final ObjectMapper JSON = new ObjectMapper().disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
  static final SqsClient SQS = SqsClient.create();
  static final DynamoDbClient DDB = DynamoDbClient.create();

  public static void main(String[] args) throws Exception {
    String queue = SQS.getQueueUrl(b -> b.queueName("kl-inventory-q")).queueUrl();
    // The producer side: an order, the same order again (the publisher retried after a timeout), a second order
    for (String body : List.of(event("evt-0001", "ORD-2026-000187", 4), event("evt-0002", "ORD-2026-000187", 4),
        event("evt-0003", "ORD-2026-000189", 2))) {
      SQS.sendMessage(b -> b.queueUrl(queue).messageBody(body));
    }
    boolean crashNext = true;                            // the first successful message is never deleted
    int deleted = 0;
    while (deleted < 3) {
      List<Message> batch = SQS.receiveMessage(b -> b.queueUrl(queue).maxNumberOfMessages(10).waitTimeSeconds(10)
          .messageSystemAttributeNames(MessageSystemAttributeName.APPROXIMATE_RECEIVE_COUNT)).messages();
      for (Message m : batch) {
        Event e = JSON.readValue(m.body(), Event.class);
        String outcome = apply(e);
        String line = String.format("receive %s  %s %s: %s", m.attributes().get(MessageSystemAttributeName.APPROXIMATE_RECEIVE_COUNT),
            e.id(), e.detail().orderId(), outcome);
        if (crashNext && outcome.startsWith("applied")) {
          crashNext = false;
          System.out.println(line + ", then the worker crashed before DeleteMessage");
          continue;
        }
        SQS.deleteMessage(b -> b.queueUrl(queue).receiptHandle(m.receiptHandle()));
        deleted++;
        System.out.println(line + ", deleted");
      }
    }
    var day = DDB.getItem(b -> b.tableName(TABLE).consistentRead(true)
        .key(Map.of("PK", s("STORE#ST-PUN-0042"), "SK", s("SALESDAY#2026-12-23")))).item();
    System.out.printf("ST-PUN-0042 on 2026-12-23: %s units sold in %s orders%n", day.get("unitsSold").n(), day.get("orders").n());
  }

  /** One transaction: claim the order for this consumer, then count it. If the claim exists, DynamoDB cancels both
      writes, so a redelivered or republished event cannot move the counter again. */
  static String apply(Event e) {
    OrderPlaced o = e.detail();
    int units = o.items().stream().mapToInt(Item::qty).sum();
    long keepUntil = Instant.now().plusSeconds(30L * 24 * 3600).getEpochSecond();   // TTL: beyond queue + DLQ retention (4 + 14 days)
    try {
      DDB.transactWriteItems(t -> t.transactItems(
          TransactWriteItem.builder().put(p -> p.tableName(TABLE)
              .item(Map.of("PK", s("IDEMPOTENCY#kl-inventory#OrderPlaced#" + o.orderId()), "SK", s("CONSUMED"),
                  "eventId", s(e.id()), "expiresAt", n(keepUntil)))
              .conditionExpression("attribute_not_exists(PK)")).build(),
          TransactWriteItem.builder().update(u -> u.tableName(TABLE)
              .key(Map.of("PK", s("STORE#" + o.storeId()), "SK", s("SALESDAY#" + o.placedAt().substring(0, 10))))
              .updateExpression("ADD unitsSold :u, orders :one")
              .expressionAttributeValues(Map.of(":u", n(units), ":one", n(1)))).build()));
      return "applied, +" + units + " units";
    } catch (TransactionCanceledException ex) {
      if ("ConditionalCheckFailed".equals(ex.cancellationReasons().get(0).code())) return "duplicate, skipped";
      throw ex;                                          // anything else: let the message come back and retry
    }
  }

  static String event(String id, String orderId, int qty) {
    return """
        {"version":"0","id":"%s","source":"kl.orders","detail-type":"OrderPlaced","detail":{"orderId":"%s",\\
        "storeId":"ST-PUN-0042","items":[{"productId":"PR-ATTA-5KG","qty":%d}],"totalInr":%d,\\
        "placedAt":"2026-12-23T10:15:00+05:30"}}""".formatted(id, orderId, qty, qty * 265);
  }

  static AttributeValue s(String v) { return AttributeValue.fromS(v); }
  static AttributeValue n(long v) { return AttributeValue.fromN(Long.toString(v)); }
}`, run: { id: 'm09-l1-idempotent', env: 'java', emulator: true, timeout: 240,
          setup: `aws dynamodb create-table --table-name kl-orders --billing-mode PAY_PER_REQUEST \\
  --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \\
  --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE > /dev/null
aws dynamodb wait table-exists --table-name kl-orders` } }
      ],
      after: `What to notice:

- **FIFO.** The resent PACKED update came back with the message ID and sequence number of the first one and the queue held 4 messages, not 5. Worker 1 got the Pune store's first update and worker 2 the Hyderabad store's; worker 3 got nothing, because both groups had a message in flight. After worker 1 deleted PLACED, the next Pune message was PACKED, never DISPATCHED first.
- **Idempotent consumer.** Order ORD-2026-000187 reached the worker three times: the original, the publisher's retry with a new event ID, and the redelivery after the crash. The claim \`IDEMPOTENCY#kl-inventory#OrderPlaced#ORD-2026-000187\` made the second and third a no-op, so the day shows **6 units in 2 orders**. Without it the counter would say 14 units in 4 orders.
- The claim and the counter change are one \`TransactWriteItems\` call. If they were two calls, a crash between them would leave the order counted but unclaimed (counted again later) or claimed but uncounted (lost).
- FIFO deduplication caught a resend within 5 minutes at the queue. The consumer's claim catches everything else: redeliveries, crashes, replays days later, and the standard queues that KiranaLoop uses for most consumers.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `\`kl-notifications-q\` has the default visibility timeout of 30 seconds. The notification worker calls an SMS gateway that sometimes takes 45 seconds to answer, and two copies of the worker are running. What happens to an \`OrderPlaced\` message during one of those slow calls?`, options: [
      { text: 'At 30 seconds the message becomes visible again, the second worker receives it, and the store owner can get two SMS messages.', correct: true, why: 'The visibility timeout ended while the first worker was still busy. Raise the timeout above the slowest call (or extend it with ChangeMessageVisibility) and make the worker idempotent.' },
      { text: 'Nothing: SQS keeps a message hidden for as long as a worker is still processing it.', correct: false, why: 'SQS knows nothing about processing. It only counts down the visibility timeout from the receive.' },
      { text: 'The message moves to the DLQ, because it was not deleted in time.', correct: false, why: 'It moves only after maxReceiveCount receives. One expired timeout only makes it visible again.' },
      { text: 'The first worker\'s DeleteMessage fails with an error, so it knows it was too slow.', correct: false, why: 'A delete with an old receipt handle can return success without deleting anything. The worker gets no clear signal.' }
    ] },
    { type: 'fill', prompt: `SQS keeps a message for ___ days by default and at most ___ days. A long poll waits at most ___ seconds, and the largest message is ___ MiB.`, answers: [['4', 'four'], ['14', 'fourteen'], ['20', 'twenty'], ['1', 'one']], explain: `Retention runs from 60 seconds to 14 days with a default of 4 days, so give a DLQ 14 days. Long polling waits up to 20 seconds. The message size limit has been 1 MiB (1,048,576 bytes) since August 2025, attributes included.` },
    { type: 'widget', widget: 'queue-sim', preset: 'idempotent-consumer', prompt: `Duplicates of one \`OrderPlaced\` event arrive at a consumer that keeps an idempotency store. Before you run it, predict how many times the side effect (the units-sold counter) changes and what happens to each copy of the message. Then run it and compare.`, model: `The side effect happens once. The first copy writes the idempotency record and the effect together, then the message is deleted. Every later copy finds the record, does nothing else and is deleted too, so no copy ends in the DLQ and the counter moves once.` }
  ],
  mistakes: [
    { mistake: 'Leaving the visibility timeout at 30 seconds for work that can take longer, then finding the same order counted or notified twice.', fix: 'Set the timeout above the slowest processing time (for Lambda, at least six times the function timeout), extend it with `ChangeMessageVisibility` for long jobs, and make the consumer idempotent anyway.' },
    { mistake: 'Deleting the message as soon as it is received, "to avoid duplicates", so a crash mid-way loses the work for good.', fix: 'Delete only after the work has committed. A duplicate is cheap with an idempotent consumer; a lost order event is not.' },
    { mistake: 'Running without a DLQ, or with `maxReceiveCount` of 1, or with a DLQ that keeps messages only the default 4 days.', fix: 'Pair every queue with a DLQ of the same type, set `maxReceiveCount` to 3–5 (at least 5 for Lambda), give the DLQ 14 days of retention, and alarm when it is not empty.' },
    { mistake: 'Using the SQS message ID, or the receipt handle, as the idempotency key.', fix: 'Both change: a producer retry, a redrive or a replay creates a new message ID, and every receive has a new receipt handle. Key on business identity, for example the event type and order ID.' },
    { mistake: 'Choosing a FIFO queue "so that nothing is ever processed twice".', fix: 'FIFO deduplicates only identical sends within 5 minutes. Consumers can still crash, time out and see a message again. FIFO is for ordering; idempotency is still the consumer\'s job.' }
  ],
  production: [
    `**One queue per consumer.** Each consumer (inventory, notifications, analytics) owns a queue and a DLQ, so a slow or broken consumer never holds up the others, and each can be scaled, paused and redriven alone. Lesson 9.2 fans one event out to all three.

**Watch the right metrics.** \`ApproximateAgeOfOldestMessage\` tells you consumers are falling behind before customers notice; \`ApproximateNumberOfMessagesVisible\` on a DLQ above 0 means work is failing; a high \`NumberOfEmptyReceives\` means a worker is short polling. Module 12 turns these into alarms.

**Cost.** Requests are the bill: sends, receives (empty ones too), deletes and visibility changes, in 64 KB chunks. KiranaLoop's 1.2 million orders a month through one queue is about 3.6 million requests (send, receive, delete), {{cost:sqs.standard.million * 2.6}} after the free million. Batching 10 messages per call cuts that by up to ten. An idle worker that short polls every 100 ms makes about 26 million empty receives a month ({{cost:sqs.standard.million * 26}}); a 20-second long poll makes about 130,000 ({{cost:sqs.standard.million * 0.13}}).

**Security.** Give each worker's role only \`sqs:ReceiveMessage\`, \`sqs:DeleteMessage\`, \`sqs:ChangeMessageVisibility\` and \`sqs:GetQueueAttributes\` on its own queue, and producers only \`sqs:SendMessage\`. AWS services that send to a queue (S3, SNS, EventBridge) need a queue policy pinned with \`aws:SourceArn\` ({{lesson:m06-l5}}). Workers in private subnets reach SQS through an interface endpoint instead of a NAT gateway.

**Lambda consumers.** An event source mapping polls for you, in batches. Without partial batch responses, one bad message returns the whole batch to the queue ({{lesson:m08-l3}}).`,
    { type: 'widget', widget: 'queue-sim', preset: 'partial-batch', caption: 'A Lambda batch of ten where one message fails, with and without partial batch responses.' }
  ],
  deeper: `### Receipt handles and in-flight limits
Each receive gets a new receipt handle, and \`DeleteMessage\` or \`ChangeMessageVisibility\` must use the latest one. On rare occasions a standard queue returns a message even after a delete, when a server holding a copy was unavailable: one more reason the consumer must be idempotent. About 120,000 messages can be in flight per standard queue (120,000 for FIFO); past that, short polls fail with \`OverLimit\` and long polls return nothing. Consumers that forget to delete reach it first.

### Inside FIFO throughput
SQS spreads a FIFO queue over partitions by hashing the message group ID. Each partition serves 300 calls a second per action (3,000 messages batched). High throughput mode (\`DeduplicationScope=messageGroup\`, \`FifoThroughputLimit=perMessageGroupId\`) adds partitions up to the Regional quota, 9,000 calls a second per action in Mumbai. It helps only if traffic is spread over many group IDs; one busy group stays on one partition.

### Fair queues for a noisy store
A standard queue whose messages carry a \`MessageGroupId\` becomes a fair queue (since July 2025): when one tenant, say a large chain of stores, floods the queue, SQS returns other tenants' messages first, so their wait stays short. Ordering is unchanged (none), consumers need no changes, and the requests involved are charged an extra {{price:sqs.fair.million}}.

### Retries move to the back
For a standard queue whose \`maxReceiveCount\` is above 3, SQS moves a message that has been received 3 or more times to the back of the queue, so a poison message does not keep delaying fresh ones. \`ApproximateAgeOfOldestMessage\` then reports the oldest message that has not reached that threshold.`,
  interview: {
    answer: `SQS gives at-least-once delivery, so I design every consumer to be idempotent. A message stays in the queue while a worker processes it, hidden by the visibility timeout, which I set above the slowest processing time. The worker deletes it only after the work commits. Duplicates still happen: a timeout expires, a worker crashes before deleting, a producer retries. So the consumer records an idempotency key taken from the business data, for example OrderPlaced plus the order ID, with a DynamoDB conditional write in the same transaction as the effect; a repeat finds the key and does nothing. Messages that keep failing go to a dead-letter queue after three to five receives, with an alarm, and I redrive them once the bug is fixed.`,
    followups: [
      { q: 'When would you use a FIFO queue instead?', a: 'When changes for the same key must apply in order, such as status updates of one order, and the volume fits FIFO throughput. I pick the message group ID per key (a store or an order) so groups run in parallel. FIFO deduplication only covers identical sends within 5 minutes, so the consumer still has to be idempotent.' },
      { q: 'How do you choose the visibility timeout for a Lambda consumer?', a: 'At least six times the function timeout, as AWS recommends, plus the batching window, because Lambda may retry a throttled batch. The function timeout itself must cover a whole batch. With a maxReceiveCount of at least 5, transient throttles do not push good messages into the DLQ.' }
    ]
  },
  recall: {
    line: 'Receive hides, delete removes; visibility 30 s default (0 s–12 h); long poll up to 20 s; retention 4 days default (60 s–14 days); 1 MiB per message; DLQ after maxReceiveCount; FIFO orders per group and deduplicates resends for 5 minutes; consumers must be idempotent.',
    cards: [
      { front: 'What happens to an SQS message that is received but never deleted?', back: 'It becomes visible again when the visibility timeout ends and is delivered again with a higher ApproximateReceiveCount. After maxReceiveCount receives, the redrive policy moves it to the DLQ.' },
      { front: 'What does FIFO deduplication protect against, and what not?', back: 'It drops a send whose deduplication ID (or body hash) repeats within 5 minutes, such as a producer retry. It does not stop a consumer from processing a message twice after a crash or an expired visibility timeout.' },
      { front: 'Why must a DLQ keep messages longer than its source queue?', back: 'In a standard queue a message keeps its original enqueue time when it moves, so it expires from the DLQ that much sooner. Give DLQs the 14-day maximum.' },
      { front: 'Which key makes an SQS consumer idempotent?', back: 'A key from the business data (event type plus order ID), written with a conditional write in the same transaction as the effect. Not the message ID: resends and redrives get new ones.' }
    ]
  },
  quick: [
    { id: 'm09-l1-q1', type: 'single', stem: 'A KiranaLoop worker polls an empty queue in a tight loop and the SQS bill shows millions of requests a month with almost no messages. What change fixes it?', options: [
      { text: 'Set ReceiveMessageWaitTimeSeconds to 20 on the queue (long polling).', correct: true, why: 'Each receive then waits up to 20 seconds for a message instead of returning empty at once, cutting empty receives from millions to about 130,000 a month per poller.' },
      { text: 'Increase the visibility timeout.', correct: false, why: 'The visibility timeout hides received messages; it does nothing for receives that find no message.' },
      { text: 'Switch to a FIFO queue.', correct: false, why: 'FIFO requests cost more, and short polling a FIFO queue wastes requests in the same way.' },
      { text: 'Add a delay of 15 minutes to the queue.', correct: false, why: 'A delay hides new messages before their first delivery; the worker would poll an empty-looking queue even more.' }
    ] },
    { id: 'm09-l1-q2', type: 'multi', stem: 'Which statements about SQS dead-letter queues are true? (Choose two.)', options: [
      { text: 'A FIFO queue\'s dead-letter queue must also be a FIFO queue.', correct: true, why: 'The DLQ must be the same type as its source queue, in the same account and Region.' },
      { text: 'A redriven message arrives in the source queue as a new message, with a new message ID.', correct: true, why: 'StartMessageMoveTask creates new messages with a new message ID and enqueue time, which is why idempotency keys must not be message IDs.' },
      { text: 'SQS moves a message to the DLQ as soon as one processing attempt fails.', correct: false, why: 'Only after it has been received maxReceiveCount times without being deleted.' },
      { text: 'A redrive can filter or edit messages before moving them.', correct: false, why: 'SQS moves them as they are; filtering or fixing needs your own consumer.' }
    ] },
    { id: 'm09-l1-q3', type: 'short', stem: 'For how many minutes does an SQS FIFO queue remember a message deduplication ID?', accept: ['5', 'five', '5 minutes', 're:^5\\s*min(ute)?s?$'], explain: 'The deduplication interval is 5 minutes. A resend with the same deduplication ID after that is stored as a new message.' }
  ],
  refs: [
    { title: 'Amazon SQS visibility timeout (Amazon SQS Developer Guide)', url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html' },
    { title: 'Using dead-letter queues in Amazon SQS (Amazon SQS Developer Guide)', url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html' },
    { title: 'Amazon SQS message quotas (Amazon SQS Developer Guide)', url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/quotas-messages.html' }
  ]
}]);
