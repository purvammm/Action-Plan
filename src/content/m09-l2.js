/* Lesson 9.2: SNS fan-out and EventBridge. SNS topics, subscriptions, filter policies (attributes and body), raw
   delivery, SNS to SQS fan-out, FIFO topics and large messages; EventBridge buses, rules, event patterns, retries and
   target DLQs, archive and replay, the Custom Event Bus of September 2026, Pipes and Scheduler; choosing between SQS,
   SNS and EventBridge. Task m09a. */
COURSE.addLessons('m09', [{
  id: 'm09-l2',
  num: '9.2',
  title: 'SNS fan-out and EventBridge',
  minutes: 60,
  label: 'Core',
  prereqs: ['m09-l1', 'm06-l5'],
  exam: ['2.1', '2.2'],
  simple: `SNS works like a loudspeaker: a message published to a topic is copied to every subscriber, and each subscriber can say which messages it wants. EventBridge is a router for events: it reads each event and sends it to the targets whose rules match, can keep copies to replay later, and also runs schedules and point-to-point pipes. Behind either one, each consumer reads from its own queue, so it can work at its own pace.`,
  analogy: {
    text: `SNS is a distributor's broadcast list: one message goes to every store on the list, and a store can ask to hear only about atta and oil. EventBridge is the sorting desk at a courier hub: it reads the label on each parcel, sends it to every bin whose rule matches, and keeps a register of parcels so yesterday's can be sent again when a shop lost its delivery.`,
    limit: `A courier hub sends each parcel exactly once and in the order it arrived; SNS and EventBridge deliver at least once, may duplicate, and (outside FIFO topics and the Custom Event Bus) do not keep order.`
  },
  how: [
    `### One event, many consumers
When an order is placed, three KiranaLoop consumers need to know: inventory updates the day's sales figures, notifications sends an SMS to the store owner, and analytics loads the order into the data lake. If the order API called each of them, it would get slower with every new consumer and fail whenever one was down. Instead it publishes one \`OrderPlaced\` event, and a router copies it to every interested consumer: this is {{term:fan-out}}. SNS and EventBridge both **push** copies, unlike SQS, which waits to be polled. Each KiranaLoop consumer still reads from its own SQS queue, so it can be slow, paused or broken without losing events, with the DLQ and redrive of {{lesson:m09-l1}}.`,
    { type: 'diagram', id: 'm09-l2-d1', title: 'KiranaLoop fans OrderPlaced out through kl-orders-bus', desc: 'The order API kl-place-order writes each order to the DynamoDB table kl-orders in one transaction. The table stream feeds the pipe kl-orders-outbox, which publishes an OrderPlaced event to the EventBridge bus kl-orders-bus. The bus copies every kl.orders event into the archive kl-orders-archive. Three rules on the bus each send a copy to one queue: OrderPlaced events to kl-inventory-q and to kl-notifications-q, and every kl.orders event to kl-analytics-q. The inventory worker, the SMS sender and a Firehose stream to S3 read from those queues; each queue has its own dead-letter queue, not drawn.', w: 5, h: 3,
      groups: [ { label: 'ap-south-1 (Mumbai)', from: [0, 0], to: [4, 2], kind: 'region' } ],
      nodes: [
        { id: 'api', label: 'kl-place-order', sub: 'order API (Lambda)', icon: 'function', at: [0, 0] },
        { id: 'ddb', label: 'kl-orders', sub: 'table + stream', icon: 'table', at: [0, 1] },
        { id: 'pipe', label: 'kl-orders-outbox', sub: 'EventBridge pipe', icon: 'pipeline', at: [1, 1] },
        { id: 'bus', label: 'kl-orders-bus', sub: 'event bus, 3 rules', icon: 'bus', at: [2, 1], tone: 'accent' },
        { id: 'arch', label: 'kl-orders-archive', sub: 'replay later', icon: 'backup', at: [2, 2], tone: 'muted' },
        { id: 'qi', label: 'kl-inventory-q', icon: 'queue', at: [3, 0] },
        { id: 'qn', label: 'kl-notifications-q', icon: 'queue', at: [3, 1] },
        { id: 'qa', label: 'kl-analytics-q', icon: 'queue', at: [3, 2] },
        { id: 'wi', label: 'Inventory worker', icon: 'function', at: [4, 0] },
        { id: 'wn', label: 'SMS sender', icon: 'phone', at: [4, 1] },
        { id: 'fh', label: 'Firehose to S3', icon: 'stream', at: [4, 2] }
      ],
      edges: [
        { from: 'api', to: 'ddb', label: 'transaction' },
        { from: 'ddb', to: 'pipe', label: 'new orders', style: 'dashed' },
        { from: 'pipe', to: 'bus', label: 'PutEvents' },
        { from: 'bus', to: 'arch', label: 'all events', style: 'dotted' },
        { from: 'bus', to: 'qi', label: 'OrderPlaced' },
        { from: 'bus', to: 'qn', label: 'OrderPlaced' },
        { from: 'bus', to: 'qa', label: 'kl.orders' },
        { from: 'qi', to: 'wi' }, { from: 'qn', to: 'wn' }, { from: 'qa', to: 'fh' }
      ] },
    `### SNS: topics, subscriptions and filter policies
An {{term:Amazon SNS}} topic is a named channel. A publisher calls \`Publish\`, and SNS delivers a copy to every **subscription**: an SQS queue, a Lambda function, a Firehose stream, an HTTPS endpoint, email, SMS or mobile push. A standard topic takes up to 12.5 million subscriptions and delivers at least once, in no fixed order. Deliveries to SQS and Lambda are retried for a long time (100,015 attempts over 23 days); a subscription can also have its own DLQ for messages it could never deliver.

A {{term:filter policy}} on a subscription decides what that subscriber receives, so the publisher never needs to know who listens. By default it matches **message attributes** (free); with \`FilterPolicyScope\` set to \`MessageBody\` it matches fields of the JSON body, billed at {{price:sns.filter.payload.gb}}. A policy has at most 5 keys and 150 combinations of values, and a topic up to 200 policies. With {{term:raw message delivery}} the queue receives the body exactly as published; without it, SNS wraps the body in a JSON envelope with the message ID, topic and signature.

Two traps. The queue's own policy must let \`sns.amazonaws.com\` send, pinned to the topic with \`aws:SourceArn\` (the SQS console adds it, the CLI does not); otherwise the publish succeeds and the message goes nowhere. And a topic accepts 256 KiB by default; since September 2026 \`MaximumMessageSize\` raises that to 1 MiB, but such a topic serves only SQS, Lambda and Firehose subscriptions, at most 100 of them.

**FIFO topics** (names end in \`.fifo\`) keep order per message group, drop duplicate publishes within 5 minutes, deliver to SQS queues (up to 100 subscriptions), and can archive messages for 1 to 365 days so that a subscription can replay them. They handle 300 messages a second per group and, by default, 3,000 a second per topic.

### EventBridge: buses, rules and event patterns
An {{term:Amazon EventBridge}} event is JSON with a fixed envelope (\`version\`, \`id\`, \`source\`, \`detail-type\`, \`account\`, \`time\`, \`region\`, \`resources\`) and your payload in \`detail\`. An {{term:event bus}} receives events. The **default bus** receives events from AWS services, such as an instance changing state. A **custom bus** such as \`kl-orders-bus\` receives your own through \`PutEvents\`: up to 10 entries and 1 MB per call (raised from 256 KB in January 2026). A partner bus receives events from SaaS applications.

An {{term:EventBridge rule}} pairs an {{term:event pattern}} with up to 5 targets (SQS, Lambda, Step Functions, SNS, Kinesis, Firehose, an API destination, another bus and more). A pattern lists the values an event must have: values in one array are alternatives, separate fields must all match, and operators such as \`prefix\`, \`anything-but\`, \`numeric\`, \`exists\`, \`wildcard\` and \`$or\` refine it. Matching is exact and case-sensitive, and a pattern that matches nothing raises no error, so test it with \`test-event-pattern\`. An input transformer can reshape the event for each target. Delivery is at least once, in no order. When a target fails, EventBridge retries with backoff for up to 24 hours and 185 attempts (both adjustable per target), then drops the event unless the target has a DLQ, a standard SQS queue.

An {{term:archive and replay}} keeps events for later. An archive records the events of one bus that match its pattern, for a number of days or indefinitely (archiving costs {{price:eventbridge.archive.gb}}, storage {{price:eventbridge.archive.gbmonth}}). A **replay** sends the events of a time window back to the same bus, to all rules or to chosen ones (\`FilterArns\`), each with a \`replay-name\` field added. Replayed events arrive out of order and among live traffic, and are billed as new events. Archiving lags, so AWS recommends waiting 10 minutes before replaying recent events.

### The Custom Event Bus (September 2026)
On 24 September 2026 AWS launched a second kind of custom bus, the {{term:EventBridge Custom Event Bus}}, and renamed the original **Custom Event Bus - Classic**, with all its APIs unchanged. The new bus replaces rules and targets with **subscribers**: each has its own filters, one target, one retry policy (default 5 attempts within 300 seconds) and one DLQ, and delivers through an IAM role. The bus keeps every event for 1 to 365 days, so a subscriber can start at a point in the past (a replay without an archive) or deliver in order within an \`EventGroupId\`, and the bus itself can drop a repeated publish within 5 minutes. It can be shared with other accounts through AWS RAM, and it is billed per GB rather than per event: {{price:eventbridge.custom.ingress.gb}}, and {{price:eventbridge.custom.egress.gb}} to each subscriber. Its CLI is \`aws eventsv2\`; IAM actions keep the \`events:\` prefix.

AWS recommends the new bus for new applications. It runs in Mumbai but not yet in Hyderabad, so KiranaLoop keeps \`kl-orders-bus\` on the classic bus: its recovery copy in ap-south-2 (Module 13) needs the same bus type there, and most existing systems and study material use the classic model. Know both.

### Pipes and Scheduler
{{term:EventBridge Pipes}} connects **one source to one target** with optional filtering, enrichment (Lambda, Step Functions, API Gateway or an API destination) and an input template, and keeps the order of the source. Sources are SQS, Kinesis, DynamoDB Streams, Amazon MQ, Amazon MSK and Apache Kafka; you pay {{price:eventbridge.pipes.million}} only for events that pass the filter. KiranaLoop's pipe turns each new order item in the \`kl-orders\` stream into an \`OrderPlaced\` event on \`kl-orders-bus\`: the outbox publisher of {{lesson:m07-l8}}. The pattern itself is the subject of {{lesson:m09-l5}}.

{{term:EventBridge Scheduler}} invokes a target at a time: once (\`at(...)\`), at a rate (\`rate(...)\`) or on a cron expression in a time zone such as \`Asia/Kolkata\`, optionally within a flexible window. It retries (up to 185 attempts within 24 hours), takes a DLQ, can delete one-time schedules after they run, and allows 10 million schedules per Region. The first 14 million invocations a month are free, then {{price:eventbridge.scheduler.million}}. KiranaLoop schedules a reminder before each delivery slot and a digest at 21:00 IST every evening (\`cron(0 21 * * ? *)\` in \`Asia/Kolkata\`).`,
    { type: 'table', caption: 'SQS, SNS or EventBridge?', head: ['', 'SQS', 'SNS', 'EventBridge'], rows: [
      ['Model', 'A queue: consumers poll, and each message is handled by one consumer', 'A topic: pushes a copy to every subscription', 'A router: matches each event against rules (or subscribers) and pushes copies to targets'],
      ['Use it when', 'One group of workers must get through tasks at its own pace', 'Many subscribers need the same message quickly, including SMS, email and mobile push', 'Events flow between teams and services, routed on any field; AWS service and SaaS events; schedules'],
      ['Filtering', 'None: a consumer receives everything in its queue', 'Filter policies on attributes or on the body', 'Event patterns on any field'],
      ['Ordering', 'FIFO queues, per message group', 'FIFO topics, per message group', 'None on the classic bus; per event group on the Custom Event Bus'],
      ['Keeps messages', 'Up to 14 days, until processed', 'No (FIFO topics: archive for up to 365 days)', 'Archive and replay (classic); 1 to 365 days of retention (Custom Event Bus)'],
      ['Price in ap-south-1', '{{price:sqs.standard.million}}', '{{price:sns.publish.million}}; no per-message charge for deliveries to SQS and Lambda', '{{price:eventbridge.events.million}} on the classic bus; per GB on the Custom Event Bus']
    ] },
    { type: 'callout', kind: 'tip', title: 'A quick rule', md: `Give every consumer its own queue. Fan out with SNS for simple, high-volume routing or messages to people, and with EventBridge to route on content, react to AWS or SaaS events, schedule or replay. Consumers that must re-read one ordered stream need Kinesis Data Streams ({{lesson:m09-l3}}).` }
  ],
  examples: [
    {
      title: 'Fan out with SNS: filter policies and the queue policy people forget',
      intro: `This runs against AWS Emulator. It creates the topic \`kl-order-events\` and the three consumer queues, subscribes them with different filter policies, and publishes before and after the queues allow SNS to send. Predict which queue receives which of the three events in step 5.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `# 1. One topic for order events, and one queue per consumer
TOPIC=$(aws sns create-topic --name kl-order-events --query TopicArn --output text \\
  --tags Key=project,Value=kiranaloop Key=lab,Value=m09 Key=owner,Value=purvam Key=expires,Value=2027-01-31)
for q in kl-inventory-q kl-notifications-q kl-analytics-q; do
  aws sqs create-queue --queue-name "$q" --tags project=kiranaloop,lab=m09,owner=purvam,expires=2027-01-31 > /dev/null
done
url() { aws sqs get-queue-url --queue-name "$1" --query QueueUrl --output text; }
arn() { aws sqs get-queue-attributes --queue-url "$(url "$1")" --attribute-names QueueArn --query Attributes.QueueArn --output text; }
# 2. Subscriptions with raw delivery (the body only, no SNS envelope) and a filter policy where the consumer needs one:
#    inventory filters on a message attribute, notifications on the JSON body, analytics takes everything
jq -n '{RawMessageDelivery: "true", FilterPolicy: ({eventType: ["OrderPlaced", "OrderCancelled"]} | tojson)}' > inventory.json
jq -n '{RawMessageDelivery: "true", FilterPolicyScope: "MessageBody",
  FilterPolicy: ({eventType: ["OrderPlaced"], totalInr: [{numeric: [">=", 5000]}]} | tojson)}' > notifications.json
jq -n '{RawMessageDelivery: "true"}' > analytics.json
for c in inventory notifications analytics; do
  aws sns subscribe --topic-arn "$TOPIC" --protocol sqs --notification-endpoint "$(arn kl-$c-q)" \\
    --attributes "file://$c.json" --return-subscription-arn --query SubscriptionArn --output text > /dev/null
done
# 3. Publish one order. SNS accepts it ...
publish() { aws sns publish --topic-arn "$TOPIC" --message "$1" --query MessageId --output text \\
  --message-attributes "$(jq -n --arg t "$(jq -r .eventType <<< "$1")" '{eventType: {DataType: "String", StringValue: $t}}')"; }
publish '{"eventType":"OrderPlaced","orderId":"ORD-2026-000187","storeId":"ST-PUN-0042","totalInr":6480}'
# ... but no queue has it: nothing allows SNS to send to these queues yet, and the publisher is never told
sleep 1
for q in kl-inventory-q kl-notifications-q kl-analytics-q; do
  echo "$q: $(aws sqs get-queue-attributes --queue-url "$(url $q)" --attribute-names ApproximateNumberOfMessages --query Attributes.ApproximateNumberOfMessages --output text) messages"
done
# 4. The fix: a queue policy that lets this topic, and only this topic, send to each queue
for q in kl-inventory-q kl-notifications-q kl-analytics-q; do
  jq -n --arg q "$(arn $q)" --arg t "$TOPIC" '{Version: "2012-10-17", Statement: [{Sid: "OnlyKlOrderEvents", Effect: "Allow",
    Principal: {Service: "sns.amazonaws.com"}, Action: "sqs:SendMessage", Resource: $q, Condition: {ArnEquals: {"aws:SourceArn": $t}}}]}' > policy.json
  aws sqs set-queue-attributes --queue-url "$(url $q)" --attributes "$(jq -n --rawfile p policy.json '{Policy: $p}')"
done
# 5. Three events: a large order in Pune, a small one in Bengaluru, a delivery
publish '{"eventType":"OrderPlaced","orderId":"ORD-2026-000187","storeId":"ST-PUN-0042","totalInr":6480}'
publish '{"eventType":"OrderPlaced","orderId":"ORD-2026-000188","storeId":"ST-BLR-0310","totalInr":1250}'
publish '{"eventType":"OrderDelivered","orderId":"ORD-2026-000150","storeId":"ST-PUN-0042","totalInr":3200}'
# 6. What each consumer receives (and deletes)
for q in kl-inventory-q kl-notifications-q kl-analytics-q; do
  aws sqs receive-message --queue-url "$(url $q)" --max-number-of-messages 10 --wait-time-seconds 2 --output json > got.json
  jq -r --arg q "$q" '.Messages[] | "\\($q): \\(.Body | fromjson | "\\(.eventType) \\(.orderId) ₹\\(.totalInr)")"' got.json
  jq -r '.Messages[].ReceiptHandle' got.json | while read -r h; do aws sqs delete-message --queue-url "$(url $q)" --receipt-handle "$h"; done
done
# 7. EventBridge feeds these queues in the next example: deleting the topic also removes its subscriptions
aws sns delete-topic --topic-arn "$TOPIC"`, run: { id: 'm09-l2-sns', env: 'emulator', transcript: true } }
      ],
      after: `What to notice:

- The first publish returned a message ID, yet all three queues stayed empty: nothing allowed SNS to send to them. SNS does not tell the publisher; in AWS the failure shows only in the topic's \`NumberOfNotificationsFailed\` metric, or in a subscription DLQ if you configured one. AWS Emulator enforces this queue policy check as AWS does.
- After the queue policies, **inventory** got both orders (attribute filter on \`eventType\`), **notifications** got only the ₹6,480 order (body filter: \`OrderPlaced\` and \`totalInr\` of 5,000 or more), and **analytics** got all three.
- Raw delivery means each queue received exactly the JSON that was published. Without it the body would sit inside SNS's envelope, under \`Message\`.
- The publisher knows nothing about the consumers. A fourth consumer needs only a queue, a policy and a subscription.`
    },
    {
      title: 'EventBridge: rules, an archive and a replay, then the Custom Event Bus, Pipes and Scheduler',
      intro: `The three queues of the first example are now fed by EventBridge. The first tab builds \`kl-orders-bus\` (a classic bus) with one rule per consumer and an archive, publishes the events in \`orders.json\`, and replays them for the inventory consumer only. The second tab shows what the newer Custom Event Bus does differently. The third connects the \`kl-orders\` stream to the bus with a pipe and schedules a reminder. All of it runs against AWS Emulator; before you run the first tab, predict which queues the replay reaches.`,
      tabs: [
        { label: 'order-placed.json', lang: 'json', file: 'order-placed.json', code: `{
  "source": ["kl.orders"],
  "detail-type": ["OrderPlaced"]
}` },
        { label: 'orders.json', lang: 'json', file: 'orders.json', code: `[
  { "type": "OrderPlaced",
    "detail": { "orderId": "ORD-2026-000187", "storeId": "ST-PUN-0042", "items": [{ "productId": "PR-ATTA-5KG", "qty": 4 }],
                "totalInr": 1060, "placedAt": "2026-12-23T10:15:00+05:30" } },
  { "type": "OrderPlaced",
    "detail": { "orderId": "ORD-2026-000188", "storeId": "ST-HYD-0115", "items": [{ "productId": "PR-TOOR-1KG", "qty": 10 }],
                "totalInr": 1650, "placedAt": "2026-12-23T10:17:30+05:30" } },
  { "type": "OrderCancelled",
    "detail": { "orderId": "ORD-2026-000150", "storeId": "ST-PUN-0042", "reason": "duplicate order" } }
]` },
        { label: 'Classic bus (AWS CLI)', lang: 'bash', code: `url() { aws sqs get-queue-url --queue-name "$1" --query QueueUrl --output text; }
arn() { aws sqs get-queue-attributes --queue-url "$(url "$1")" --attribute-names QueueArn --query Attributes.QueueArn --output text; }
# show: what each consumer receives (the consumer deletes what it handled)
SUMMARY='[.[0].Messages[]?.Body | fromjson | "\\(.["detail-type"]) \\(.detail.orderId)" + (if .["replay-name"] then " (replay \\(.["replay-name"]))" else "" end)] | if length == 0 then "nothing" else join(", ") end'
show() { for c in inventory notifications analytics; do
  aws sqs receive-message --queue-url "$(url kl-$c-q)" --max-number-of-messages 10 --wait-time-seconds 2 --output json > got.json
  echo "kl-$c-q: $(jq -rs "$SUMMARY" got.json)"
  jq -r '.Messages[]?.ReceiptHandle' got.json | while read -r h; do aws sqs delete-message --queue-url "$(url kl-$c-q)" --receipt-handle "$h"; done
done; }
# 1. The custom bus for KiranaLoop's order events (a Custom Event Bus - Classic)
BUS_ARN=$(aws events create-event-bus --name kl-orders-bus --query EventBusArn --output text \\
  --tags Key=project,Value=kiranaloop Key=lab,Value=m09 Key=owner,Value=purvam Key=expires,Value=2027-01-31)
# 2. Test the pattern before you trust it: an event as EventBridge delivers it, then the same with a lower-case typo
jq '.[0] | {version: "0", id: "7d4f2c1e-0a7b-4c1d-9d3b-000000000187", "detail-type": .type, source: "kl.orders",
  account: "000000000000", time: "2026-12-23T04:45:00Z", region: "ap-south-1", resources: [], detail}' orders.json > sample-event.json
jq -c . sample-event.json
aws events test-event-pattern --event-pattern file://order-placed.json --event file://sample-event.json --query Result
aws events test-event-pattern --event-pattern file://order-placed.json --query Result \\
  --event "$(jq '.["detail-type"] = "orderPlaced"' sample-event.json)"
# 3. route <consumer> <pattern>: a rule per consumer, a queue policy that admits only that rule, and the target
route() {
  local rule
  rule=$(aws events put-rule --name "kl-$1-orders" --event-bus-name kl-orders-bus --event-pattern "$2" --query RuleArn --output text)
  jq -n --arg q "$(arn "kl-$1-q")" --arg r "$rule" '{Version: "2012-10-17", Statement: [{Effect: "Allow",
    Principal: {Service: "events.amazonaws.com"}, Action: "sqs:SendMessage", Resource: $q, Condition: {ArnEquals: {"aws:SourceArn": $r}}}]}' > policy.json
  aws sqs set-queue-attributes --queue-url "$(url "kl-$1-q")" --attributes "$(jq -n --rawfile p policy.json '{Policy: $p}')"
  aws events put-targets --event-bus-name kl-orders-bus --rule "kl-$1-orders" --targets "Id=$1,Arn=$(arn "kl-$1-q")" \\
    --query FailedEntryCount --output text
}
route inventory "$(cat order-placed.json)"
route notifications "$(cat order-placed.json)"
route analytics '{"source": ["kl.orders"]}'
# 4. Archive every kl.orders event for 30 days
ARCHIVE=$(aws events create-archive --archive-name kl-orders-archive --event-source-arn "$BUS_ARN" --retention-days 30 \\
  --event-pattern '{"source": ["kl.orders"]}' --query ArchiveArn --output text)
# 5. Publish the three events. Detail must be a JSON string, so jq builds the entries from orders.json
jq -c '[.[] | {EventBusName: "kl-orders-bus", Source: "kl.orders", DetailType: .type, Detail: (.detail | tojson)}]' orders.json > entries.json
aws events put-events --entries file://entries.json --query '{failed: FailedEntryCount, accepted: length(Entries)}'
show
aws events describe-archive --archive-name kl-orders-archive --query '{state: State, events: EventCount, retentionDays: RetentionDays}'
# 6. The inventory team fixed a bug and wants the last hour of events again, for its own rule only
INVENTORY_RULE=$(aws events describe-rule --name kl-inventory-orders --event-bus-name kl-orders-bus --query Arn --output text)
aws events start-replay --replay-name kl-inventory-fix-1 --event-source-arn "$ARCHIVE" \\
  --event-start-time "$(date -u -d '-1 hour' +%FT%TZ)" --event-end-time "$(date -u +%FT%TZ)" \\
  --destination "$(jq -n --arg b "$BUS_ARN" --arg r "$INVENTORY_RULE" '{Arn: $b, FilterArns: [$r]}')" --query State --output text
until [ "$(aws events describe-replay --replay-name kl-inventory-fix-1 --query State --output text)" = COMPLETED ]; do sleep 2; done
show`, run: { id: 'm09-l2-classic', env: 'emulator', transcript: true, timeout: 240 } },
        { label: 'Custom Event Bus (AWS CLI)', lang: 'bash', code: `url() { aws sqs get-queue-url --queue-name "$1" --query QueueUrl --output text; }
arn() { aws sqs get-queue-attributes --queue-url "$(url "$1")" --attribute-names QueueArn --query Attributes.QueueArn --output text; }
got() { aws sqs receive-message --queue-url "$(url "$1")" --max-number-of-messages 10 --wait-time-seconds 5 --output json \\
  | jq -rs --arg q "$1" '"\\($q): " + ([.[0].Messages[]?.Body | fromjson | "\\(.["detail-type"]) \\(.detail.orderId)"] | join(", "))'; }
for q in kl-inventory-v2-q kl-analytics-v2-q; do
  aws sqs create-queue --queue-name "$q" --tags project=kiranaloop,lab=m09,owner=purvam,expires=2027-01-31 > /dev/null
done
# 1. A Custom Event Bus that keeps every event for 7 days (24 hours are included in the price)
BUS=$(aws eventsv2 create-event-bus --name kl-orders-bus-v2 --storage-configuration RetentionPeriodInDays=7 \\
  --tags project=kiranaloop,lab=m09,owner=purvam,expires=2027-01-31 --query EventBusArn --output text)
aws eventsv2 describe-event-bus --event-bus-arn "$BUS" --query '{state: State, retentionDays: StorageConfiguration.RetentionPeriodInDays}'
# 2. Subscribers deliver with a role that trusts events.amazonaws.com and may send to KiranaLoop's queues
ROLE=$(aws iam create-role --role-name kl-eventbus-delivery --query Role.Arn --output text --assume-role-policy-document \\
  '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"events.amazonaws.com"},"Action":"sts:AssumeRole"}]}')
aws iam put-role-policy --role-name kl-eventbus-delivery --policy-name send-to-kl-queues --policy-document \\
  '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"sqs:SendMessage","Resource":"arn:aws:sqs:ap-south-1:*:kl-*"}]}'
# 3. One subscriber per target. The inventory subscriber filters OrderPlaced and starts at LATEST (from now on)
jq -n '{Filters: [{Scope: "DATA", Pattern: ({source: ["kl.orders"], "detail-type": ["OrderPlaced"]} | tojson)}]}' > filter.json
aws eventsv2 create-subscriber --name kl-inventory --event-bus-arn "$BUS" --filter-configuration file://filter.json \\
  --invoke-configuration "$(jq -n --arg t "$(arn kl-inventory-v2-q)" --arg r "$ROLE" '{TargetArn: $t, RoleArn: $r}')" \\
  --query '[Type,StartingPosition,State]' --output text
# 4. publish <order> <total>: the deduplication ID makes a retry within 5 minutes harmless
publish() { aws eventsv2 put-events --event-bus-arn "$BUS" --query 'Entries[0].SuccessCode' --output text --entries \\
  "$(jq -n --arg id "$1" --argjson total "$2" '[{Source: "kl.orders", DetailType: "OrderPlaced",
    Detail: ({orderId: $id, storeId: "ST-PUN-0042", totalInr: $total} | tojson), SystemMetadata: {DeduplicationId: ("OrderPlaced#" + $id)}}]')"; }
publish ORD-2026-000187 1060
publish ORD-2026-000187 1060
publish ORD-2026-000188 1650
got kl-inventory-v2-q
# 5. A subscriber created now can start at the oldest retained event: a replay with no archive
aws eventsv2 create-subscriber --name kl-analytics --event-bus-arn "$BUS" \\
  --starting-position POINT_IN_TIME --point-in-time-configuration PointType=HORIZON \\
  --invoke-configuration "$(jq -n --arg t "$(arn kl-analytics-v2-q)" --arg r "$ROLE" '{TargetArn: $t, RoleArn: $r}')" \\
  --query '[StartingPosition,State]' --output text
got kl-analytics-v2-q`, run: { id: 'm09-l2-custom-bus', env: 'emulator', transcript: true, normalize: [['event-busv2/kl-orders-bus-v2/[a-z0-9]+', 'event-busv2/kl-orders-bus-v2/<id>']] } },
        { label: 'Pipes and Scheduler (AWS CLI)', lang: 'bash', code: `url() { aws sqs get-queue-url --queue-name "$1" --query QueueUrl --output text; }
arn() { aws sqs get-queue-attributes --queue-url "$(url "$1")" --attribute-names QueueArn --query Attributes.QueueArn --output text; }
role() {   # role <name> <service principal> <permissions policy JSON>
  aws iam create-role --role-name "$1" --query Role.Arn --output text --assume-role-policy-document \\
    "$(jq -n --arg s "$2" '{Version: "2012-10-17", Statement: [{Effect: "Allow", Principal: {Service: $s}, Action: "sts:AssumeRole"}]}')"
  aws iam put-role-policy --role-name "$1" --policy-name "$1" --policy-document "$3"
}
BUS_ARN=$(aws events describe-event-bus --name kl-orders-bus --query Arn --output text)
STREAM=$(aws dynamodb describe-table --table-name kl-orders --query Table.LatestStreamArn --output text)
# 1. Pipes: new order items in kl-orders' stream become OrderPlaced events on kl-orders-bus (the outbox of lesson 7.8)
PIPE_ROLE=$(role kl-orders-outbox-pipe pipes.amazonaws.com "$(jq -n --arg s "$STREAM" --arg b "$BUS_ARN" '{Version: "2012-10-17",
  Statement: [{Effect: "Allow", Action: ["dynamodb:DescribeStream", "dynamodb:GetRecords", "dynamodb:GetShardIterator", "dynamodb:ListStreams"], Resource: $s},
              {Effect: "Allow", Action: "events:PutEvents", Resource: $b}]}')")
jq -n '{DynamoDBStreamParameters: {StartingPosition: "LATEST", BatchSize: 10},
  FilterCriteria: {Filters: [{Pattern: ({eventName: ["INSERT"], dynamodb: {Keys: {SK: {S: [{prefix: "ORDER#"}]}}}} | tojson)}]}}' > pipe-source.json
jq -n '{EventBridgeEventBusParameters: {Source: "kl.orders", DetailType: "OrderPlaced"},
  InputTemplate: "{\\"orderId\\": <$.dynamodb.NewImage.orderId.S>, \\"storeId\\": <$.dynamodb.NewImage.storeId.S>, \\"totalInr\\": <$.dynamodb.NewImage.totalInr.N>, \\"placedAt\\": <$.dynamodb.NewImage.placedAt.S>}"}' > pipe-target.json
aws pipes create-pipe --name kl-orders-outbox --role-arn "$PIPE_ROLE" --source "$STREAM" --source-parameters file://pipe-source.json \\
  --target "$BUS_ARN" --target-parameters file://pipe-target.json --query DesiredState --output text
until [ "$(aws pipes describe-pipe --name kl-orders-outbox --query CurrentState --output text)" = RUNNING ]; do sleep 1; done
# The checkout writes an order item and a stock item; only the order passes the pipe's filter
aws dynamodb put-item --table-name kl-orders --item '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"ORDER#2026-12-23#ORD-2026-000191"},
  "orderId":{"S":"ORD-2026-000191"},"storeId":{"S":"ST-PUN-0042"},"totalInr":{"N":"2120"},"placedAt":{"S":"2026-12-23T11:02:00+05:30"}}'
aws dynamodb put-item --table-name kl-orders --item '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"STOCK#PR-ATTA-5KG"},"qty":{"N":"18"}}'
# The bus rules from the first tab route the event to all three queues
for c in inventory notifications analytics; do
  echo "kl-$c-q: $(aws sqs receive-message --queue-url "$(url kl-$c-q)" --wait-time-seconds 10 --query 'Messages[0].Body' --output text \\
    | jq -r '"\\(.["detail-type"]) \\(.detail.orderId), totalInr \\(.detail.totalInr | tojson)"')"
done
# 2. Scheduler: a one-time reminder before a delivery slot (here 5 seconds ahead) that deletes itself after it runs
SEND_ROLE=$(role kl-scheduler-send scheduler.amazonaws.com "$(jq -n --arg q "$(arn kl-notifications-q)" '{Version: "2012-10-17",
  Statement: [{Effect: "Allow", Action: "sqs:SendMessage", Resource: $q}]}')")
aws scheduler create-schedule --name kl-slot-reminder-ord-2026-000187 --schedule-expression "at($(date -u -d '+5 sec' +%FT%T))" \\
  --schedule-expression-timezone UTC --flexible-time-window Mode=OFF --action-after-completion DELETE --query ScheduleArn --output text \\
  --target "$(jq -n --arg a "$(arn kl-notifications-q)" --arg r "$SEND_ROLE" '{Arn: $a, RoleArn: $r,
    Input: ({type: "SlotReminder", orderId: "ORD-2026-000187", slot: "2026-12-24 16:00-18:00"} | tojson)}')"
aws sqs receive-message --queue-url "$(url kl-notifications-q)" --wait-time-seconds 15 --query 'Messages[0].Body' --output text
aws scheduler list-schedules --query 'length(Schedules)'`, run: { id: 'm09-l2-pipes-scheduler', env: 'emulator', transcript: true, timeout: 240,
          setup: `aws dynamodb create-table --table-name kl-orders --billing-mode PAY_PER_REQUEST \\
  --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \\
  --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE \\
  --stream-specification StreamEnabled=true,StreamViewType=NEW_AND_OLD_IMAGES > /dev/null
aws dynamodb wait table-exists --table-name kl-orders` } }
      ],
      after: `What to notice:

- **Test patterns first.** The real event matched; the same event with \`orderPlaced\` did not. In production that typo would raise no error: \`PutEvents\` succeeds and the event reaches no rule.
- **One rule per consumer.** Inventory and notifications use the same pattern but separate rules, so the replay with \`FilterArns\` reached only \`kl-inventory-q\`, marked with \`replay-name\`. Had both shared one rule, the replay would also have sent every SMS again. Analytics received the \`OrderCancelled\` event too, because its pattern is the whole \`kl.orders\` source.
- AWS Emulator archived and replayed at once. In AWS, archiving lags (wait 10 minutes before replaying recent events), \`EventCount\` is reconciled over 24 hours, and replays run in one-minute slices of event time, not in the original order.
- **Custom Event Bus.** The repeated publish came back \`DEDUPLICATED\`, so inventory received each order once. The analytics subscriber, created after the events were published, started at the oldest retained event and received both: replay without an archive. Delivery used the role, not a queue policy.
- **Pipes.** Only the order item passed the pipe's filter, and the existing rules sent the event to all three queues. \`totalInr\` arrived as the string \`"2120"\`: an input template copies text, and DynamoDB JSON stores numbers as strings. Reshaping (numbers, the \`items\` list) needs an enrichment step such as a Lambda function.
- **Scheduler.** The one-time reminder fired on time and deleted itself (\`ActionAfterCompletion DELETE\`), so no schedules were left.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `A developer publishes an order with \`"DetailType": "orderPlaced"\` to \`kl-orders-bus\`, whose rules match \`"detail-type": ["OrderPlaced"]\`. What does the \`PutEvents\` call return, and where does the event go?`, options: [
      { text: '`FailedEntryCount: 0` and an event ID; no rule matches, so no target receives it (the archive keeps it if its pattern matches).', correct: true, why: 'EventBridge accepted the event; matching is a separate, exact and case-sensitive step, and a match on nothing is not an error. test-event-pattern in CI catches this.' },
      { text: 'A ValidationException, because the detail-type is not defined on the bus.', correct: false, why: 'Buses have no schema of allowed detail-types; any string is accepted.' },
      { text: 'Success, and EventBridge delivers it anyway because the match is case-insensitive.', correct: false, why: 'Event patterns are case-sensitive unless you use the equals-ignore-case operator.' },
      { text: 'Success, and the event goes to the bus\'s dead-letter queue.', correct: false, why: 'Target DLQs receive events that matched a rule but could not be delivered. An unmatched event goes nowhere.' }
    ] },
    { type: 'fill', prompt: `An SNS subscription filter policy matches message ___ by default; to filter on fields of the JSON body, set \`FilterPolicyScope\` to ___. An EventBridge rule can have at most ___ targets.`, answers: [['attributes', 'message attributes', 'MessageAttributes'], ['MessageBody'], ['5', 'five']], explain: `The default scope is MessageAttributes (free); MessageBody filters on the payload and is billed per GB scanned. A classic EventBridge rule takes up to five targets; for more, add rules, or use the Custom Event Bus, where each subscriber has one target.` },
    { type: 'mcq', prompt: `KiranaLoop's analytics team shipped a bug that dropped \`items\` from every order it loaded in the last three days. They have fixed it and want those days of order events again, without the store owners getting their SMS a second time. Today the events flow through \`kl-orders-bus\` (classic) with an archive. What do you do?`, options: [
      { text: 'Start a replay of the archive for those three days with FilterArns set to the analytics rule only.', correct: true, why: 'The replay re-sends the archived events to the bus, but only the listed rules evaluate them, so only kl-analytics-q receives them. This works because analytics has its own rule.' },
      { text: 'Redrive kl-analytics-dlq into kl-analytics-q.', correct: false, why: 'The DLQ holds only messages that failed repeatedly. These were processed without errors, only wrongly, so they never reached the DLQ.' },
      { text: 'Replay the archive to all rules; the notifications consumer will ignore old events.', correct: false, why: 'Nothing makes it ignore them unless it checks replay-name or is idempotent per order: store owners would get duplicate SMS messages.' },
      { text: 'Ask the order team to publish the three days of orders again.', correct: false, why: 'Every consumer would receive them as new events, and producers should not be the recovery tool for one consumer\'s bug.' }
    ] }
  ],
  mistakes: [
    { mistake: 'Subscribing a queue to a topic, or making it a rule target, from the CLI or infrastructure code without a queue policy, and wondering why nothing arrives.', fix: 'Add a queue policy that allows `sns.amazonaws.com` or `events.amazonaws.com` to call `sqs:SendMessage`, pinned with `aws:SourceArn` to the topic or rule. For an EventBridge rule there is a second way: give the target an IAM execution role (`RoleArn`) that allows `sqs:SendMessage` on the queue; EventBridge uses the queue policy only when the target has no role. Watch `NumberOfNotificationsFailed` (SNS) and `FailedInvocations` (EventBridge).' },
    { mistake: 'Writing event patterns from memory: `detailType` instead of `detail-type`, `OrderPlaced` in one service and `orderPlaced` in another, or a number matched as a string.', fix: 'Patterns match exactly and fail silently. Keep a real sample event per type and run `aws events test-event-pattern` in CI for every rule.' },
    { mistake: 'Putting two consumers behind one rule, then replaying for one of them and re-running the other\'s side effects (SMS, emails, payments).', fix: 'One rule per consumer, replays with `FilterArns`, and consumers that are idempotent per business key and check `replay-name` before side effects that people notice.' },
    { mistake: 'Subscribing a Lambda function or an HTTPS endpoint directly for work that must not be lost.', fix: 'Put an SQS queue with a DLQ between the topic or bus and the consumer. Direct deliveries are retried for a while and then dropped, unless the subscription or target has a DLQ.' },
    { mistake: 'Assuming EventBridge or a standard SNS topic delivers `OrderCancelled` after `OrderPlaced`.', fix: 'Neither keeps order. Make consumers tolerate any order (compare versions or timestamps), or use a FIFO topic to FIFO queues, or a FIFO subscriber on the Custom Event Bus, when the order really matters ({{lesson:m09-l5}}).' }
  ],
  production: `**Pick by what you route on.** KiranaLoop uses EventBridge for domain events between services (\`OrderPlaced\`, \`OrderCancelled\`, \`PaymentFailed\`), because consumers filter on any field, AWS service events can join the same rules, and the archive makes recovery possible. SNS stays for messages to people (SMS, email, push) and for simple, high-volume fan-out.

**Cost at KiranaLoop's scale.** 1.2 million \`OrderPlaced\` events a month of about 1 KB each cost {{cost:eventbridge.events.million * 1.2}} to publish on the classic bus, with free delivery to queues in the same account; archiving them adds {{cost:eventbridge.archive.gb * 1.2}} a month plus {{cost:eventbridge.archive.gbmonth * 1.2}} for each month's events kept. Through SNS the publishes cost {{cost:sns.publish.million * 0.2}} after the free million, plus data transfer for the bytes delivered to SQS. On the Custom Event Bus with three subscribers and 7 days of retention: about {{cost:eventbridge.custom.ingress.gb * 1.2 + eventbridge.custom.egress.gb * 3.6 + eventbridge.custom.retention.gbmonth * 0.24}} a month. Every option is cheap here; the differences matter at billions of events, many cross-account consumers or large payloads (each 64 KB counts as one event on the classic bus, one request on SNS).

**Security.** Grant \`events:PutEvents\` only on \`kl-orders-bus\` and only to the publishers, and pin every queue policy to its rule or topic with \`aws:SourceArn\`. If a bus or topic uses a customer managed KMS key, its key policy must let the service use it. Cross-account consumers get a bus resource policy (classic) or an AWS RAM share (Custom Event Bus), never IAM users.

**Operations.** Alarm on each target's \`FailedInvocations\` and \`InvocationsSentToDLQ\`, and on every DLQ (Module 12). Version event schemas from the start: add fields, never rename or remove them in place ({{lesson:m09-l5}}).`,
  deeper: `### Quotas that shape a design in Mumbai
On the classic bus, \`PutEvents\` is limited to 600 requests a second per account in ap-south-1 (10 entries each, so up to 6,000 events a second) and rule invocations to 1,100 a second; both are soft limits that you can raise, and throttled invocations are delayed, not lost. An account can have 300 rules per bus. SNS standard topics in Mumbai accept 1,500 published messages a second per account by default, FIFO topics 3,000. Batching (\`PublishBatch\`, 10 messages) reduces the number of requests, not the message count.

### What EventBridge does when a target fails
Errors that cannot succeed (a missing queue, no permission) skip the retries and go straight to the target's DLQ, if there is one. Each DLQ message carries attributes such as \`ERROR_CODE\`, \`ERROR_MESSAGE\`, \`RULE_ARN\` and \`RETRY_ATTEMPTS\`, so you can see why it failed before you resend it. Targets that are slow but healthy are retried with exponential backoff and jitter.

### Ordering on the Custom Event Bus
Publishers set an \`EventGroupId\` (say, the store ID); a subscriber of type \`FIFO\` delivers each group in sequence, for example to an SQS FIFO queue, while other subscribers of the same bus stay unordered. For ordered delivery to Lambda the bus can invoke the function synchronously and count an event as delivered only when the function succeeds.`,
  interview: {
    answer: `I start from the consumer. If one service has work to get through at its own pace, that is an SQS queue. If several services need the same event, I fan out: EventBridge when we route on content, want AWS service events in the same rules, or need archive and replay; SNS when the fan-out is simple and high-volume or goes to people by SMS or email. Either way, every consumer gets its own queue with a dead-letter queue, so one slow consumer never blocks or loses events for the others. For KiranaLoop, OrderPlaced goes to an EventBridge bus with one rule per consumer, an archive for replays, and idempotent workers behind SQS queues. If consumers must re-read an ordered stream, I would use Kinesis instead.`,
    followups: [
      { q: 'How would you replay events after a bug in one consumer?', a: 'With the classic bus, replay a time window from the archive to that consumer\'s rule only, using FilterArns; the events carry replay-name and arrive out of order, so the consumer must be idempotent. With the Custom Event Bus, create or update a subscriber with a starting position in the past, within the bus retention.' },
      { q: 'Why put an SQS queue between EventBridge and a Lambda consumer?', a: 'EventBridge retries a failing target for up to 24 hours and then drops the event or sends it to a DLQ. A queue absorbs bursts and outages for days, lets Lambda scale with batch size and concurrency controls, and gives partial batch responses and a redrive path. The new bus\'s synchronous Lambda delivery reduces that need, but the queue is still the safe default.' }
    ]
  },
  recall: {
    line: 'SNS pushes a copy to every subscription (filter on attributes or body, raw delivery, queue policy needed); EventBridge routes events with patterns (5 targets per rule, retries 24 h and 185 attempts, DLQ per target), archives and replays; the Custom Event Bus (September 2026) has subscribers, retention, ordering and dedup; Pipes connect one source to one target; Scheduler runs one-time and cron schedules.',
    cards: [
      { front: 'What are the two scopes of an SNS filter policy, and what do they cost?', back: 'MessageAttributes, the default, is free. MessageBody matches fields of the JSON payload and is billed per GB of payload scanned, for delivered and filtered-out messages alike.' },
      { front: 'What does an EventBridge replay do, and what does it not do?', back: 'It re-sends archived events of a time window to the same bus, to all rules or to chosen ones (FilterArns), adding replay-name. It does not keep the original order, and replayed events are billed and processed like new ones.' },
      { front: 'What happens when an EventBridge target keeps failing?', back: 'EventBridge retries with backoff for up to 24 hours and 185 attempts by default (adjustable per target), then drops the event unless the target has an SQS standard DLQ. Permission and missing-resource errors go straight to the DLQ.' },
      { front: 'Custom Event Bus versus Custom Event Bus - Classic?', back: 'The new bus (24 Sep 2026) has subscribers with one target each, 1–365 days of retention, replay by starting position, ordering per EventGroupId, publish-time dedup, RAM sharing and per-GB pricing. Classic has rules with up to 5 targets, archives, per-event pricing, and runs in more Regions, including Hyderabad.' }
    ]
  },
  quick: [
    { id: 'm09-l2-q1', type: 'single', stem: 'KiranaLoop\'s payment provider is an EventBridge SaaS partner and sends all its payment events to KiranaLoop\'s account. Only `PaymentFailed` events for amounts over ₹10,000 should reach a fraud-review queue. Which service fits best?', options: [
      { text: 'EventBridge, with a partner event bus and a rule whose pattern matches the detail-type and a numeric amount', correct: true, why: 'EventBridge receives SaaS partner events on a partner bus and filters on any field, including numeric ranges, before sending to the queue.' },
      { text: 'An SQS FIFO queue that the provider writes to directly', correct: false, why: 'SQS cannot filter; the fraud worker would receive every payment event and discard most of them.' },
      { text: 'An SNS topic with an email subscription', correct: false, why: 'The work belongs in a queue for a reviewing service, and SaaS integration and content routing are EventBridge\'s strengths.' },
      { text: 'A Kinesis data stream', correct: false, why: 'Kinesis is for ordered, replayable streams read by several consumers, not for filtering a few events out of a SaaS feed.' }
    ] },
    { id: 'm09-l2-q2', type: 'multi', stem: 'Which statements about EventBridge Custom Event Bus - Classic are true? (Choose two.)', options: [
      { text: 'A rule can have up to five targets.', correct: true, why: 'Five targets per rule is a fixed quota; add rules for more consumers.' },
      { text: 'An archive can replay events only to the bus that originally received them.', correct: true, why: 'Replays go back to the source bus, to all of its rules or to the ones listed in FilterArns.' },
      { text: 'Events are delivered to targets in the order they were published.', correct: false, why: 'Delivery is at least once with no ordering guarantee. Ordering per event group exists only on the newer Custom Event Bus.' },
      { text: 'PutEvents fails when an event matches no rule.', correct: false, why: 'Unmatched events are accepted and silently go nowhere, which is why patterns need tests.' }
    ] },
    { id: 'm09-l2-q3', type: 'short', stem: 'An SNS topic must also deliver to a mobile push endpoint. Up to how many KiB can its messages be?', accept: ['256', '256 KiB', '256 KB', 're:^256\\s*k(i)?b?$'], explain: 'Topics accept 256 KiB by default. MaximumMessageSize can raise the limit to 1 MiB (1,024 KiB), but only for topics whose subscriptions are all SQS, Lambda or Firehose, at most 100 of them.' }
  ],
  refs: [
    { title: 'Amazon SNS message filtering (Amazon SNS Developer Guide)', url: 'https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html' },
    { title: 'Creating event patterns in Amazon EventBridge (Amazon EventBridge User Guide)', url: 'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-event-patterns.html' },
    { title: 'What is the EventBridge Custom Event Bus? (Amazon EventBridge User Guide)', url: 'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-custom-bus-what-is.html' }
  ]
}]);
