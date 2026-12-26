/* Lesson 9.5 (60 minutes): event-driven patterns. Events and commands, choreography versus orchestration, the dual-write
   problem and the transactional outbox on DynamoDB Streams, versioned events and tolerant readers, ordering per store
   and deduplication, back-pressure with SQS and Lambda maximum concurrency, and why exactly once means at-least-once
   delivery plus idempotency. Task m09b. Names: outbox items OUTBOX#<eventId> in kl-orders, the inventory service's own
   table kl-inventory, FIFO queue kl-order-status.fifo, distributor pick list DS-PUN-0003. */
COURSE.addLessons('m09', [{
  id: 'm09-l5',
  num: '9.5',
  title: 'Event-driven patterns',
  minutes: 60,
  label: 'Core',
  prereqs: ['m09-l1', 'm09-l2', 'm09-l3', 'm07-l8', 'm08-l3', 'm08-l7'],
  exam: ['2.1', '2.2'],
  simple: `In an event-driven system a service announces what has happened, such as "order placed", and other services react on their own instead of being called one by one. The hard part is the guarantees: an event must go out if and only if the change really happened, consumers must cope with events that arrive twice, late or out of order, and a slow consumer must not be swamped. This lesson gives a pattern for each problem, and shows why "exactly once" in practice means delivering at least once and making every handler safe to repeat.`,
  analogy: {
    text: `Think of a big family wedding. When the date is fixed, the bride's father posts it in the family group, and the caterer, the decorator and the cousins each act on it without him phoning anyone: that is choreography. The wedding planner with a checklist, who calls each vendor in turn and rebooks the tent when one cancels, is orchestration. Messages get forwarded twice and arrive late, so everyone has learnt to check "have I already booked this?" before booking again.`,
    limit: `Relatives can phone each other to sort out confusion; services cannot, so each event must carry its own ID, version and data to be handled correctly on its own.`
  },
  how: [
    `### Events, commands and two ways to coordinate
An **event** is a fact in the past tense, published by the service that owns it and never changed: \`OrderPlaced\`. A **command** is a request to one handler, which may refuse it: \`ReserveStock\`.

With **{{term:choreography}}**, services subscribe to events and react, with no coordinator: \`OrderPlaced\` on \`kl-orders-bus\` reaches the inventory, notification and analytics queues, and a fourth consumer needs only one more rule. With **{{term:orchestration}}**, one coordinator calls each step, waits, retries and compensates, as the Step Functions saga \`kl-order-saga\` does when it reserves stock, takes the mock UPI payment and confirms or releases the stock ({{lesson:m08-l7}}). KiranaLoop orchestrates inside the order process, which must finish or undo itself, and choreographs between domains that react independently.`,
    { type: 'table', caption: 'Choreography or orchestration', head: ['', 'Choreography (events on a bus)', 'Orchestration (a workflow)'], rows: [
      ['Coupling', 'The producer knows no consumers', 'The workflow knows every step and its interface'],
      ['Where the flow lives', 'Spread over rules and consumers; draw it, or nobody can see it', 'In one definition with an execution history per order'],
      ['Failures', 'Each consumer retries and dead-letters on its own; undoing work needs compensating events', 'Retry and Catch in one place; compensation steps run in order'],
      ['KiranaLoop', 'After an order is placed: stock pick lists, notifications, analytics', 'Placing the order: reserve, pay, confirm or compensate']
    ] },
    `### The dual-write problem and the transactional outbox
The obvious code writes the order to DynamoDB and then calls \`PutEvents\`: two systems, no shared transaction. If the process dies between the calls, the order exists but no event is ever sent, so no pick list and no message to the store owner. Publish first, and a failed write leaves an event about an order that does not exist. Retries cannot repair either case, because nobody knows which half happened. This is the **dual-write problem**.

The {{term:transactional outbox}} removes the second write from the request. The order, the stock decrements and an **outbox item** (\`PK = OUTBOX#evt-ORD-2026-000187-placed\`) go into **one** \`TransactWriteItems\` call ({{lesson:m07-l8}}). A **relay** reads the table's {{term:DynamoDB Streams}} stream, which holds only committed changes, and publishes each new outbox item to \`kl-orders-bus\`, so the event exists if and only if the order does. The relay can be a Lambda function, as in the example below, or an {{term:EventBridge Pipes}} pipe filtered on the \`OUTBOX#\` prefix; because an input transformer copies DynamoDB values as text, the pipe then needs a small enrichment function to turn the stored detail back into JSON ({{lesson:m09-l2}} shows the problem).

Lessons 7.8 and 9.2 publish from the order item itself. An explicit outbox item lets the transaction fix the event's exact shape and version, whatever relay forwards it; a TTL removes it a week later. The relay delivers **at least once**: one that crashes after publishing but before saving its checkpoint reads the same records again, so consumers deduplicate. With a relational database the pattern is the same: an outbox table in the same SQL transaction, read by a poller or by change data capture.`,
    { type: 'diagram', kind: 'sequence', id: 'm09-l5-d1', title: 'One order, one transaction, one effect', desc: 'The order API sends one TransactWriteItems call to kl-orders that writes the order, decrements stock and puts the outbox item OUTBOX#evt-ORD-2026-000187-placed; all three commit or none do. The table stream passes the committed outbox insert to the relay, which publishes OrderPlaced to kl-orders-bus. The relay crashes before saving its checkpoint, reads the same record again and publishes a second copy, so the rule delivers two messages to kl-inventory-q. The inventory service handles each in one transaction that puts the marker EVENT#evt-ORD-2026-000187-placed only if it is absent and adds the lines to the pick list; the second copy fails the condition and changes nothing.', actors: ['Order API', 'kl-orders', 'Relay', 'kl-orders-bus', 'kl-inventory-q', 'Inventory service'], steps: [
      { from: 0, to: 1, label: 'TransactWriteItems: order, stock, OUTBOX# item' },
      { note: 'all commit or none', at: 1 },
      { from: 1, to: 2, label: 'stream: INSERT OUTBOX# (committed only)', style: 'dashed' },
      { from: 2, to: 3, label: 'PutEvents OrderPlaced' },
      { note: 'crash before checkpoint: read again', at: 2 },
      { from: 2, to: 3, label: 'PutEvents again (duplicate)' },
      { from: 3, to: 4, label: 'rule delivers two messages' },
      { from: 4, to: 5, label: 'receive both' },
      { note: 'marker if absent + pick list in one transaction; the copy changes nothing', at: 5 }
    ] },
    `### Versioning events
An event is a contract with consumers you may not know. EventBridge's envelope has its own \`version\` field (always \`0\`), so KiranaLoop puts \`schemaVersion\` inside \`detail\`, next to an \`eventId\` derived from the business fact.

- **Compatible changes** add optional fields. Consumers ignore unknown fields and default missing ones (the tolerant reader), so nothing breaks.
- **Breaking changes** remove, rename or retype a field, or change its meaning, such as replacing \`totalInr\` with \`total: { amountPaise, currency }\`. They need a new \`schemaVersion\` and a rollout order: consumers first, accepting both versions (an **upcaster** turns old events into the new shape); then the producer, publishing both for a while if needed (rules can match \`detail.schemaVersion\`); old code goes only when no old event can arrive, **including archive replays** ({{lesson:m09-l2}}).
- **An unknown newer version** goes to the DLQ, never guessed at.

The EventBridge schema registry records event shapes; the AWS Glue Schema Registry checks compatibility for Kinesis and MSK producers.`,
    { type: 'code', lang: 'python', caption: 'A consumer that accepts OrderPlaced versions 1 and 2 (runs locally)', code: `"""An OrderPlaced consumer that accepts schema versions 1 and 2 and parks versions it does not know."""
V1 = {"schemaVersion": 1, "eventId": "evt-ORD-2026-000187-placed", "orderId": "ORD-2026-000187", "storeId": "ST-PUN-0042",
      "items": [{"productId": "PR-ATTA-5KG", "qty": 4}, {"productId": "PR-TOOR-1KG", "qty": 5}, {"productId": "PR-OIL-1L", "qty": 2}],
      "totalInr": 2195, "placedAt": "2026-12-23T18:42:10+05:30"}
# Version 2: totalInr became total {amountPaise, currency} (breaking); deliverySlot and items[].unit are new (additive)
V2 = {"schemaVersion": 2, "eventId": "evt-ORD-2026-000190-placed", "orderId": "ORD-2026-000190", "storeId": "ST-HYD-0101",
      "items": [{"productId": "PR-OIL-1L", "qty": 2, "unit": "bottle"}], "total": {"amountPaise": 31000, "currency": "INR"},
      "placedAt": "2026-12-24T09:15:00+05:30", "deliverySlot": "2026-12-24#16:00-18:00"}
V3 = {**V2, "schemaVersion": 3, "eventId": "evt-ORD-2026-000194-placed", "orderId": "ORD-2026-000194"}


def upcast(detail):
    """Return the event in the newest shape this consumer understands (version 2)."""
    version = detail.get("schemaVersion", 1)          # events from before the field existed count as version 1
    if version == 1:
        newer = {k: v for k, v in detail.items() if k != "totalInr"}
        return {**newer, "schemaVersion": 2, "total": {"amountPaise": detail["totalInr"] * 100, "currency": "INR"}}
    if version == 2:
        return detail
    raise ValueError(f"schemaVersion {version} is newer than this consumer")


def handle(detail):
    order = upcast(detail)
    slot = order.get("deliverySlot", "not chosen")    # an optional field gets a default, never a KeyError
    lines = ", ".join(f'{i["productId"]} x{i["qty"]}' for i in order["items"])   # unknown fields such as unit are ignored
    return f'{order["orderId"]} (sent as v{detail.get("schemaVersion", 1)}): ₹{order["total"]["amountPaise"] / 100:,.2f}, slot {slot}, {lines}'


for event in (V1, V2, V3):
    try:
        print(handle(event))
    except ValueError as error:
        print(f'{event["orderId"]}: {error}; parked in the DLQ to replay after the upgrade')`, run: { id: 'm09-l5-versions', env: 'python' } },
    `### Ordering and deduplication
Order exists only where a channel promises it: per message group in an SQS {{term:FIFO queue}}, per partition key in Kinesis ({{lesson:m09-l3}}), per item in DynamoDB Streams. SQS standard queues, SNS standard topics and the classic EventBridge bus promise none (the newer Custom Event Bus orders within an event group, {{lesson:m09-l2}}), and even an ordered channel reorders when a producer retries, so design for order **per entity**, not globally.

In a FIFO queue, \`MessageGroupId = storeId\` keeps each store's status changes in sequence while stores run in parallel; a Lambda consumer runs no more invocations at once than there are active groups. The price is **head-of-line blocking**: a message in flight, or failing again and again, holds back its group until it is deleted or moved to the DLQ. Where no channel keeps order, put the entity's version in the event (\`statusVersion: 3\`) and apply it only with a condition such as \`attribute_not_exists(statusVersion) OR statusVersion < :v\`, so a late, older event changes nothing.

Deduplication happens in two places. **Producer side**, a FIFO deduplication ID (or the Custom Event Bus's publish-time deduplication) drops a repeated send within 5 minutes; the classic bus that \`kl-orders-bus\` uses has nothing similar. **Consumer side**, the one you always need, a marker keyed by \`eventId\` is written with a condition **in the same transaction as the effect** and kept (with a TTL) for as long as copies can arrive, including redrives and replays. Some effects are naturally idempotent: \`SET status = PACKED\` can run twice, \`ADD qty 4\` cannot.`,
    { type: 'widget', widget: 'queue-sim', preset: 'fifo-groups', caption: 'A FIFO queue with one message group per store: order inside a group, parallel work across groups, and a stuck message that blocks only its own store.' },
    `### Back-pressure
**{{term:back-pressure}}** is what happens when consumers are slower than producers: something must buffer, slow down or refuse. Without a plan, a burst reaches the weakest dependency. At the Diwali sale a distributor's stock API that accepts 20 requests a second would get 33, start failing, and retries would add more load.

A queue is the buffer: SQS keeps messages for its retention period (4 days by default, up to 14) while the consumer pulls at the rate you allow. For a Lambda consumer, the event source mapping's \`ScalingConfig.MaximumConcurrency\` (2 to 1,000) caps the invocations one queue can run at once. Keep the function's {{term:reserved concurrency}} at least that high, or throttled invocations return messages to the queue, count as receives and push healthy messages into the DLQ. Alarm on \`ApproximateAgeOfOldestMessage\` before it nears the business deadline or the retention. Stream consumers fall behind the same way, with a growing iterator age, and at the edge API Gateway throttling returns 429 so clients slow down ({{lesson:m08-l4}}).`,
    { type: 'code', lang: 'python', caption: 'The Diwali spike: the queue absorbs the burst, a capped consumer drains it safely (runs locally)', code: `"""A festival spike into kl-inventory-q: the queue absorbs the burst, a capped consumer drains it at a safe rate."""
arrivals = [100] * 5 + [2000] * 10 + [100] * 15     # orders per minute: normal, a 20x sale spike for 10 minutes, normal
MAX_CONCURRENCY, BATCH, SECONDS_PER_BATCH = 4, 10, 2.0
capacity = MAX_CONCURRENCY * BATCH * 60 / SECONDS_PER_BATCH      # messages the consumer can finish per minute
print(f"Consumer limit: {MAX_CONCURRENCY} concurrent batches x {BATCH} messages / {SECONDS_PER_BATCH:.0f} s "
      f"= {capacity:,.0f} per minute ({capacity / 60:.0f} calls a second to the distributor's API, its limit is 20)")
print("minute  arrived  processed  backlog  wait for a new message")
backlog = 0
for minute, arrived in enumerate(arrivals, start=1):
    processed = min(capacity, backlog + arrived)
    backlog += arrived - processed
    wait_min = backlog / capacity                     # Little's law: time in queue = backlog / throughput
    if minute in (1, 5, 6, 10, 15, 16, 20, 22, 23, 25):
        print(f"{minute:>6}  {arrived:>7,}  {processed:>9,.0f}  {backlog:>7,.0f}  {wait_min:>5.1f} min")
print(f"Without the cap: {max(arrivals) / 60:.0f} calls a second at the peak, {max(arrivals) / 60 - 20:.0f} above the API's limit")`, run: { id: 'm09-l5-backpressure', env: 'python' } },
    `The queue grew to 8,000 messages and the oldest waited under 7 minutes, while the distributor's API never saw more than 20 calls a second. Inventory pick lists can wait 7 minutes; a payment cannot, which is why the payment step stays synchronous inside the saga.

### "Exactly once" is at-least-once plus idempotency
Duplicates come from ordinary failures: a producer retries a timed-out call that had worked, a relay crashes before its checkpoint, a consumer crashes after its side effect but before deleting the message, a visibility timeout expires during slow work, or someone redrives a DLQ or replays an archive. The services' promises are narrower than they sound:

- **At least once:** SQS standard, SNS, EventBridge targets, Lambda event source mappings, Kinesis consumers, Firehose to most destinations.
- **Exactly once, within one boundary:** an SQS FIFO queue (like the Custom Event Bus) drops a repeated send within 5 minutes; DynamoDB Streams holds each change once; Kinesis delivery to S3 writes each shard's records once; Step Functions Standard runs each state once unless a Retry rule repeats it.

None of these covers your side effect: a message delivered once is still processed twice if the consumer crashes before acknowledging it. Effectively-once processing is built, not bought: **{{term:at-least-once delivery}} plus an idempotent consumer**, with a stable {{term:idempotency key}} and a check that commits with the effect. When the effect lives outside your database (an SMS, a payment), pass the key to the provider, or record "in progress" with an expiry and "done" afterwards, as Powertools idempotency does ({{lesson:m08-l3}}).`
  ],
  examples: [
    {
      title: 'The outbox end to end: one transaction, a duplicate publish, one effect',
      intro: `Real output from AWS Emulator (DynamoDB with Streams, EventBridge, SQS). The program places \`ORD-2026-000187\` with the outbox item in the same transaction, tries an oversell (\`ORD-2026-000188\`, 40 bags), runs the relay twice to imitate a crash before the checkpoint, and lets the inventory consumer handle what arrives. Predict first: how many messages reach \`kl-inventory-q\`, and how many bags of atta end up on the pick list?`,
      tabs: [
        { label: 'Python (boto3)', lang: 'python', code: `"""Transactional outbox for OrderPlaced: one DynamoDB transaction, a stream relay to EventBridge, an idempotent consumer."""
import json
import time
import boto3
from botocore.exceptions import ClientError

ddb, streams, events, sqs = (boto3.client(n) for n in ("dynamodb", "dynamodbstreams", "events", "sqs"))
BUS, STORE = "kl-orders-bus", "ST-PUN-0042"
S, N = (lambda v: {"S": v}), (lambda v: {"N": str(v)})
WEEK = 7 * 86400

# Set-up from earlier lessons: kl-orders with a stream, the inventory service's own table, the bus, a rule and its queue
for name, stream in (("kl-orders", {"StreamEnabled": True, "StreamViewType": "NEW_IMAGE"}), ("kl-inventory", {"StreamEnabled": False})):
    ddb.create_table(TableName=name, BillingMode="PAY_PER_REQUEST", StreamSpecification=stream,
                     AttributeDefinitions=[{"AttributeName": k, "AttributeType": "S"} for k in ("PK", "SK")],
                     KeySchema=[{"AttributeName": "PK", "KeyType": "HASH"}, {"AttributeName": "SK", "KeyType": "RANGE"}])
    ddb.get_waiter("table_exists").wait(TableName=name)
for product, qty in (("PR-ATTA-5KG", 34), ("PR-TOOR-1KG", 18), ("PR-OIL-1L", 20)):
    ddb.put_item(TableName="kl-orders", Item={"PK": S(f"STORE#{STORE}"), "SK": S(f"STOCK#{product}"), "qty": N(qty)})
events.create_event_bus(Name=BUS)
queue_url = sqs.create_queue(QueueName="kl-inventory-q")["QueueUrl"]
queue_arn = sqs.get_queue_attributes(QueueUrl=queue_url, AttributeNames=["QueueArn"])["Attributes"]["QueueArn"]
rule_arn = events.put_rule(Name="kl-orderplaced-to-inventory", EventBusName=BUS,
                           EventPattern=json.dumps({"source": ["kl.orders"], "detail-type": ["OrderPlaced"]}))["RuleArn"]
sqs.set_queue_attributes(QueueUrl=queue_url, Attributes={"Policy": json.dumps({"Version": "2012-10-17", "Statement": [{
    "Effect": "Allow", "Principal": {"Service": "events.amazonaws.com"}, "Action": "sqs:SendMessage", "Resource": queue_arn,
    "Condition": {"ArnEquals": {"aws:SourceArn": rule_arn}}}]})})
events.put_targets(Rule="kl-orderplaced-to-inventory", EventBusName=BUS, Targets=[{"Id": "inventory", "Arn": queue_arn}])


def place_order(order_id, lines, placed_at):
    """The order, every stock decrement and the outbox event: all committed together, or none of them."""
    event_id = f"evt-{order_id}-placed"                  # derived from the business fact, so every retry gets the same ID
    detail = {"schemaVersion": 1, "eventId": event_id, "orderId": order_id, "storeId": STORE,
              "items": [{"productId": p, "qty": q} for p, q, _ in lines],
              "totalInr": sum(q * price for _, q, price in lines), "placedAt": placed_at}
    actions = [{"Put": {"TableName": "kl-orders", "ConditionExpression": "attribute_not_exists(PK)", "Item": {
        "PK": S(f"STORE#{STORE}"), "SK": S(f"ORDER#{placed_at[:10]}#{order_id}"), "status": S("PLACED"),
        "totalInr": N(detail["totalInr"])}}}]
    actions += [{"Update": {"TableName": "kl-orders", "Key": {"PK": S(f"STORE#{STORE}"), "SK": S(f"STOCK#{p}")},
                            "UpdateExpression": "SET qty = qty - :n", "ConditionExpression": "qty >= :n",
                            "ExpressionAttributeValues": {":n": N(q)}}} for p, q, _ in lines]
    actions.append({"Put": {"TableName": "kl-orders", "ConditionExpression": "attribute_not_exists(PK)", "Item": {
        "PK": S(f"OUTBOX#{event_id}"), "SK": S("EVENT"), "detailType": S("OrderPlaced"), "detail": S(json.dumps(detail)),
        "expiresAt": N(int(time.time()) + WEEK)}}})      # TTL tidies the outbox a week later
    try:
        ddb.transact_write_items(TransactItems=actions)
        print(f"{order_id}: one transaction wrote the order, {len(lines)} stock updates and outbox item {event_id}")
    except ClientError as e:
        reasons = [r["Code"] for r in e.response.get("CancellationReasons", [])]
        print(f"{order_id}: cancelled {reasons}: no order, no outbox item, so no event")


def relay(label):
    """Publishes every new outbox item from the table's stream to the bus (in production: a Pipe or a Lambda function)."""
    stream_arn = ddb.describe_table(TableName="kl-orders")["Table"]["LatestStreamArn"]
    published = 0
    for shard in streams.describe_stream(StreamArn=stream_arn)["StreamDescription"]["Shards"]:
        it = streams.get_shard_iterator(StreamArn=stream_arn, ShardId=shard["ShardId"], ShardIteratorType="TRIM_HORIZON")["ShardIterator"]
        for rec in streams.get_records(ShardIterator=it)["Records"]:
            image = rec["dynamodb"].get("NewImage", {})
            if rec["eventName"] == "INSERT" and image["PK"]["S"].startswith("OUTBOX#"):
                events.put_events(Entries=[{"EventBusName": BUS, "Source": "kl.orders", "DetailType": image["detailType"]["S"],
                                            "Detail": image["detail"]["S"]}])
                published += 1
    print(f"{label}: published {published} event(s)")


def handle(message):
    """Inventory consumer: the 'already processed' marker and the effect commit in one transaction."""
    envelope = json.loads(message["Body"])
    detail = envelope["detail"]
    actions = [{"Put": {"TableName": "kl-inventory", "ConditionExpression": "attribute_not_exists(PK)",
                        "Item": {"PK": S(f"EVENT#{detail['eventId']}"), "SK": S("PROCESSED"), "expiresAt": N(int(time.time()) + WEEK)}}}]
    actions += [{"Update": {"TableName": "kl-inventory", "Key": {"PK": S("PICKLIST#DS-PUN-0003"), "SK": S(line["productId"])},
                            "UpdateExpression": "ADD qty :q", "ExpressionAttributeValues": {":q": N(line["qty"])}}}
                for line in detail["items"]]
    try:
        ddb.transact_write_items(TransactItems=actions)
        outcome = "applied: lines added to the distributor's pick list"
    except ClientError as e:
        reasons = [r["Code"] for r in e.response.get("CancellationReasons", [])]
        if e.response["Error"]["Code"] != "TransactionCanceledException" or reasons[0] != "ConditionalCheckFailed":
            raise                                         # a real failure: let SQS deliver the message again
        outcome = "duplicate: marker exists, nothing changed"
    print(f"  EventBridge id {envelope['id']}, eventId {detail['eventId']}: {outcome}")
    sqs.delete_message(QueueUrl=queue_url, ReceiptHandle=message["ReceiptHandle"])


place_order("ORD-2026-000187", [("PR-ATTA-5KG", 4, 265), ("PR-TOOR-1KG", 5, 165), ("PR-OIL-1L", 2, 155)], "2026-12-23T18:42:10+05:30")
place_order("ORD-2026-000188", [("PR-ATTA-5KG", 40, 265)], "2026-12-23T18:44:02+05:30")
relay("Relay, first run")
relay("Relay restarted before it saved its checkpoint")    # it reads the same records again: a duplicate publish

messages = []
for _ in range(10):
    messages += sqs.receive_message(QueueUrl=queue_url, MaxNumberOfMessages=10, WaitTimeSeconds=1).get("Messages", [])
    if len(messages) >= 2:
        break
print(f"kl-inventory-q delivered {len(messages)} messages")
for m in messages:
    handle(m)
pick = ddb.query(TableName="kl-inventory", KeyConditionExpression="PK = :pk", ExpressionAttributeValues={":pk": S("PICKLIST#DS-PUN-0003")})
print("Pick list DS-PUN-0003:", ", ".join(f'{i["SK"]["S"]} {i["qty"]["N"]}' for i in pick["Items"]))`, run: { id: 'm09-l5-outbox', env: 'python', emulator: true } }
      ],
      after: `What to notice:

- **The oversell left nothing behind:** \`ORD-2026-000188\` failed its stock condition, so the order, the decrement and the outbox item were all cancelled, and no event can ever exist for it.
- **The relay published twice** because its second run read the stream from the start, as after a crash before the checkpoint. A Lambda function or a pipe checkpoints after each successful batch, so this happens only on failures, but it happens.
- **The copies have different EventBridge IDs and the same \`eventId\`.** Every \`PutEvents\` call gets a new envelope ID (and a redriven message a new message ID), so deduplicate on your own key.
- **Marker and effect committed together:** the second copy failed the marker's condition, the whole transaction was cancelled, and the pick list shows 4 bags of atta, not 8. A separate marker write could instead lose the effect if the consumer crashed in between.
- **Only real failures are re-raised:** a duplicate is deleted; any other error leaves the message for redelivery and, after the receive limit, the DLQ ({{lesson:m09-l1}}).`
    },
    {
      title: 'Per-store order in a FIFO queue: groups, deduplication and a blocked group',
      intro: `Real output from AWS Emulator. Status changes for two stores go into \`kl-order-status.fifo\` with the store ID as the message group and a deduplication ID that names the change; the PACKED change for ORD-2026-000187 is sent twice. One consumer then takes the first Pune message and keeps it in flight. Predict: what does a second consumer get when it asks for ten messages?`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `Q=$(aws sqs create-queue --queue-name kl-order-status.fifo --attributes FifoQueue=true --query QueueUrl --output text)
send() { aws sqs send-message --queue-url "$Q" --message-group-id "$1" --message-deduplication-id "$2" --message-body "$3" --query SequenceNumber --output text; }
send ST-PUN-0042 ORD-2026-000187-PLACED '{"orderId":"ORD-2026-000187","status":"PLACED"}'
send ST-HYD-0101 ORD-2026-000190-PLACED '{"orderId":"ORD-2026-000190","status":"PLACED"}'
send ST-PUN-0042 ORD-2026-000187-PACKED '{"orderId":"ORD-2026-000187","status":"PACKED"}'
# A producer retry within 5 minutes: same deduplication ID, so SQS returns the same sequence number and stores nothing new
send ST-PUN-0042 ORD-2026-000187-PACKED '{"orderId":"ORD-2026-000187","status":"PACKED"}'
send ST-HYD-0101 ORD-2026-000190-PACKED '{"orderId":"ORD-2026-000190","status":"PACKED"}'
send ST-PUN-0042 ORD-2026-000187-OUT '{"orderId":"ORD-2026-000187","status":"OUT_FOR_DELIVERY"}'
aws sqs get-queue-attributes --queue-url "$Q" --attribute-names ApproximateNumberOfMessages --query Attributes.ApproximateNumberOfMessages --output text
# Consumer A takes the first Pune message and is still working on it
MSG=$(aws sqs receive-message --queue-url "$Q" --max-number-of-messages 1 --visibility-timeout 60 --message-system-attribute-names MessageGroupId)
echo "$MSG" | jq -r '.Messages[] | "\\(.Attributes.MessageGroupId) \\(.Body)"'
# Consumer B asks for ten: Hyderabad flows, Pune waits behind its in-flight message
aws sqs receive-message --queue-url "$Q" --max-number-of-messages 10 --message-system-attribute-names MessageGroupId --output json | jq -r '.Messages[]? | "\\(.Attributes.MessageGroupId) \\(.Body)"'
aws sqs receive-message --queue-url "$Q" --max-number-of-messages 10 --query 'length(Messages || \`[]\`)' --output text
# Consumer A finishes and deletes its message: the Pune group moves on, in order
aws sqs delete-message --queue-url "$Q" --receipt-handle "$(echo "$MSG" | jq -r '.Messages[0].ReceiptHandle')"
aws sqs receive-message --queue-url "$Q" --max-number-of-messages 10 --message-system-attribute-names MessageGroupId --output json | jq -r '.Messages[]? | "\\(.Attributes.MessageGroupId) \\(.Body)"'`, run: { id: 'm09-l5-fifo', env: 'emulator', transcript: true } }
      ],
      after: `What to notice:

- **The retried PACKED send returned the same sequence number** and the queue holds five messages, not six: producer-side deduplication within 5 minutes. A retry ten minutes later, or a duplicate made downstream, would get through.
- **Groups run independently:** with Pune's first message in flight, consumer B received both Hyderabad messages in order and nothing from Pune.
- **A third receive got nothing,** because Hyderabad's messages were in flight too. This head-of-line blocking would last until a poison message reached the DLQ.
- **Deleting the head unblocked the group,** and PACKED then OUT_FOR_DELIVERY arrived in order.`
    }
  ],
  tryIt: [
    { type: 'widget', widget: 'queue-sim', preset: 'idempotent-consumer', prompt: `Run the idempotent-consumer preset. Before you press play, predict how many times the side effect (adding the order to the pick list) runs when the same message is delivered three times, first **without** and then **with** the idempotency store. Then run both and compare.`, model: `Without the store, the effect runs once per delivery: three times, so the pick list triples. With the store, the first delivery writes the marker and applies the effect; the second and third find the marker and do nothing, so the effect runs once. The queue delivered the message three times in both runs: idempotency changes the outcome, not the delivery.` },
    { type: 'order', prompt: `\`OrderPlaced\` must change \`totalInr\` (rupees) into \`total: { amountPaise, currency }\`, a breaking change. Put the rollout steps in a safe order.`, items: [
      'Define schemaVersion 2 and write an upcaster from version 1 to version 2',
      'Deploy every consumer so that it accepts both versions',
      'Switch the producer (the outbox transaction) to write version 2',
      'Watch the DLQs and metrics until no version 1 events are published',
      'Remove version 1 handling only after no archived version 1 event can be replayed'
    ], explain: `Consumers move first, so no consumer ever sees a version it cannot read. The producer switches only when every consumer is ready (or publishes both versions for a while). The upcaster stays until the archive retention has passed, because a replay ({{lesson:m09-l2}}) can bring old version 1 events back.` },
    { type: 'open', prompt: `Change the pipe \`kl-orders-outbox\` from {{lesson:m09-l2}} so that it publishes the \`OUTBOX#\` items instead of order items, replacing the Python relay. In five to seven sentences, describe its source settings, filter, enrichment, target, and how it handles failures and duplicates.`, checklist: [
      'Source: the kl-orders stream ARN, starting position TRIM_HORIZON (LATEST can miss records while the pipe starts)',
      'Filter: eventName INSERT and dynamodb.Keys.PK.S beginning with OUTBOX#, so other changes never reach the bus',
      'Enrichment: a small Lambda function parses the stored detail string, because an input transformer copies DynamoDB values as text; target kl-orders-bus with source kl.orders and detail-type OrderPlaced',
      'Failures: a retry policy with a maximum record age under the 24-hour stream retention, and a dead-letter queue',
      'Says that the pipe delivers at least once, so consumers deduplicate on eventId, and that it keeps order per item'
    ], model: `The source is the \`kl-orders\` stream from \`TRIM_HORIZON\`, because a new pipe can take minutes to start polling and \`LATEST\` would skip what arrived meanwhile. A filter passes only \`INSERT\` records whose \`dynamodb.Keys.PK.S\` begins with \`OUTBOX#\`. An enrichment Lambda function parses each record's \`detail\` string and returns it as JSON, which an input transformer cannot do with DynamoDB text; the target is \`kl-orders-bus\` with source \`kl.orders\` and detail-type \`OrderPlaced\`. A retry policy with a maximum record age under the stream's 24 hours, plus a dead-letter queue, parks a record that cannot be published instead of losing it. Delivery is at least once, so consumers deduplicate on \`eventId\`; order is kept per item, and per partition key with a parallelisation factor above 1.` }
  ],
  mistakes: [
    { mistake: `Writing to DynamoDB and then calling \`PutEvents\` in the same Lambda function, and calling it "eventually consistent".`, fix: `That is a dual write: a crash or timeout between the calls loses the event, and publishing first can announce an order that was never stored. Write an outbox item in the same transaction and let a relay publish from the stream.` },
    { mistake: `Deduplicating on the EventBridge event \`id\` or the SQS \`MessageId\`.`, fix: `Each \`PutEvents\` call and each redrive creates a new ID, so duplicates look unique. Put a stable \`eventId\`, derived from the business fact, in the event and deduplicate on it.` },
    { mistake: `Marking an event as processed in one write and applying its effect in another.`, fix: `A crash between the two either loses the effect (marker first) or repeats it (effect first). Commit the marker and the effect in one transaction, or record "in progress" with an expiry and "done" after the effect.` },
    { mistake: `Letting a consumer scale up to meet a spike and calling the distributor's API as fast as messages arrive.`, fix: `The downstream fails, retries add load and healthy messages reach the DLQ. Cap the event source mapping with \`MaximumConcurrency\`, keep reserved concurrency at least as high, back off on 429s and let the queue hold the backlog.` }
  ],
  production: `### KiranaLoop's event rules
- Every event carries \`eventId\` (derived from the fact), \`schemaVersion\`, the entity's ID and version, and the time it happened. It carries no personal data: the notification service looks up the store owner's phone number itself, with its own permissions.
- Events leave a service only through its outbox. Each consumer has its own queue, DLQ and alarm on DLQ depth above zero, and a marker TTL longer than the archive's replay window.
- Correlation: \`orderId\` appears in every event and log line, so one search shows an order's whole path across the asynchronous hops; Module 12 adds traces.

### What the guarantees cost
The inventory consumer's transaction for a three-line order writes four items at two units each: 8 write units, plus 2 for the outbox item in the producer's transaction. At 1.5 million orders a month that is about 15 million write units, {{cost:ddb.ondemand.wru.million * 15}} on demand, and the extra \`PutEvents\` calls cost {{cost:eventbridge.events.million * 1.5}}. Losing or doubling a distributor's pick list costs more.

### When not to go asynchronous
Keep a step synchronous when the caller needs its answer now, such as the payment result or an out-of-stock refusal. Use events for what can happen seconds or minutes later, and give users a status they can check.`,
  deeper: `### Thin and fat events
A **notification event** carries IDs only, and consumers call back for details: small and always current, but coupled to the producer's API and uptime. An **event-carried state transfer** event includes the data consumers need, as \`OrderPlaced\` does with its items, so consumers work alone at the cost of larger events and more schema care. Carry what a consumer needs to act, and nothing more.

### Why not a distributed transaction?
Two-phase commit across services would hold locks across networks and make every service as available as the least available one. Sagas give up atomic isolation for availability: each step commits locally and publishes reliably (the outbox), and failures are undone by compensating actions ({{lesson:m08-l7}}).

### Exactly once inside Kafka
Kafka's idempotent producers and transactions give exactly-once processing for read-process-write cycles **between Kafka topics**. The moment a consumer writes to a database or calls an API, you are back to idempotent handlers.`,
  interview: {
    answer: `I assume every message can arrive twice, late or out of order, and design for it. The producer never dual-writes: it puts the event in an outbox item in the same DynamoDB transaction as the order, and a pipe publishes from the stream, so the event exists if and only if the order does. Every event has a stable eventId and a schemaVersion. Consumers are idempotent: a marker on eventId commits in the same transaction as the effect. Where order matters I scope it to the entity, with FIFO message groups or partition keys by store. Queues absorb bursts, and maximum concurrency protects the downstream. That is what "exactly once" really means: at-least-once delivery plus idempotency.`,
    followups: [
      { q: 'Why not use an SQS FIFO queue and get exactly-once processing?', a: 'FIFO only stops duplicate sends within a 5-minute deduplication interval inside that queue. A producer retry after ten minutes, a relay that publishes twice, a consumer that crashes before deleting the message, or a DLQ redrive still produce duplicates, so the consumer must be idempotent anyway.' },
      { q: 'Choreography or orchestration for placing an order?', a: 'Orchestration: reserve stock, take payment and confirm must finish or be compensated in order, and the saga\'s history shows exactly where each order is. Choreography fits what happens after the order is placed, where inventory, notifications and analytics react independently and new consumers join without changing the order service.' }
    ]
  },
  recall: {
    line: 'Event = fact, command = request · choreography between domains, orchestration inside a process · outbox: event item in the same transaction, relay from the stream, at least once · deduplicate on your own eventId, marker and effect in one transaction · order per entity (FIFO group, partition key, entity version) · back-pressure: queue + MaximumConcurrency (2–1,000) ≤ reserved concurrency · exactly once = at-least-once + idempotency.',
    cards: [
      { front: 'What is the dual-write problem, and how does the transactional outbox solve it?', back: 'Writing to the database and then publishing an event are two operations with no shared transaction, so a crash between them loses or invents an event. The outbox writes the event as an item in the same transaction as the change; a relay publishes committed outbox items from the stream, at least once.' },
      { front: 'Why must consumers deduplicate on their own eventId, not the EventBridge id or the SQS MessageId?', back: 'A re-published event gets a new EventBridge id and a redriven message a new MessageId, so duplicates look unique. A stable eventId derived from the business fact is the same in every copy.' },
      { front: 'How do you roll out a breaking change to an event?', back: 'New schemaVersion; consumers first (accept both, upcast the old one); then the producer; remove old handling only after no old event can arrive, including archive replays.' },
      { front: 'What caps a Lambda consumer of an SQS queue, and what must you set with it?', back: 'ScalingConfig.MaximumConcurrency on the event source mapping (2 to 1,000). Keep the function\'s reserved concurrency at least that high, or throttled invocations return messages to the queue and can push healthy messages into the DLQ.' }
    ]
  },
  quick: [
    { id: 'm09-l5-q1', type: 'single', stem: 'The order Lambda function writes the order to DynamoDB and then calls `PutEvents`. Sometimes the function times out between the two calls. What is the most reliable fix?', options: [
      { text: 'Write an outbox item in the same DynamoDB transaction as the order, and publish it from the table\'s stream', correct: true, why: 'The event is committed with the order or not at all; the relay publishes only committed changes, at least once.' },
      { text: 'Call `PutEvents` first, then write the order', correct: false, why: 'A failed write would then leave an event about an order that does not exist.' },
      { text: 'Increase the function timeout and retry `PutEvents` three times', correct: false, why: 'Retries help with transient errors, but a crash or timeout between the calls still loses the event, because nothing remembers it must be sent.' },
      { text: 'Send the event to an SQS FIFO queue for exactly-once delivery', correct: false, why: 'FIFO deduplication does not make two separate writes atomic; the gap between the database write and the send remains.' }
    ] },
    { id: 'm09-l5-q2', type: 'multi', stem: 'Which practices make the inventory consumer safe when `OrderPlaced` arrives twice? (Choose two.)', options: [
      { text: 'Write a marker keyed by the event\'s own eventId with a condition, in the same transaction as the effect', correct: true, why: 'The second copy fails the condition and the whole transaction, so the effect happens once.' },
      { text: 'Make the effect naturally idempotent where possible, such as setting a status rather than adding a quantity', correct: true, why: 'Running SET status = PACKED twice gives the same result; ADD qty 4 twice does not.' },
      { text: 'Deduplicate on the EventBridge event id', correct: false, why: 'A re-published event gets a new id, so this misses exactly the duplicates the outbox relay creates.' },
      { text: 'Rely on the EventBridge rule to deliver each event once', correct: false, why: 'EventBridge delivers to targets at least once; duplicates are possible.' }
    ] },
    { id: 'm09-l5-q3', type: 'match', stem: 'Match each problem with the pattern or setting that addresses it.', pairs: [
      { left: 'An order is stored but its event is never published', right: 'Transactional outbox' },
      { left: 'The same event is processed twice', right: 'Idempotent consumer with an eventId marker' },
      { left: 'One store\'s status changes must stay in sequence', right: 'FIFO queue with the store ID as message group' },
      { left: 'A sale spike overwhelms the distributor\'s API', right: 'Queue buffer with Lambda maximum concurrency' }
    ], explain: 'The outbox makes publishing atomic with the change; the marker makes duplicates harmless; message groups scope order to an entity; a queue plus a concurrency cap turns a spike into a backlog that drains at a safe rate.' }
  ],
  refs: [
    { title: 'Transactional outbox pattern (AWS Prescriptive Guidance, Cloud design patterns)', url: 'https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html' },
    { title: 'Amazon DynamoDB stream as a source for EventBridge Pipes (Amazon EventBridge User Guide)', url: 'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-pipes-dynamodb.html' },
    { title: 'Scaling and maximum concurrency for SQS event source mappings (AWS Lambda Developer Guide)', url: 'https://docs.aws.amazon.com/lambda/latest/dg/services-sqs-scaling.html' }
  ]
}]);
