/* The messaging cheat sheet (A11: "messaging choice (SQS, SNS, EventBridge, Kinesis)"): which service to choose, the
   guarantees, throughput and cost model of each, the limits of SQS, SNS, EventBridge, Pipes, Scheduler, Kinesis Data
   Streams and Data Firehose, the idempotent-consumer checklist and the CLI commands of Module 9. Values checked on
   official AWS pages on 26 December 2026 (research/modules/m09-a.md). Task m09a. */
COURSE.addCheatsheet({
  id: 'messaging',
  module: 'm09',
  title: 'Messaging and event services: which one, guarantees and limits',
  blocks: [
    { type: 'table', caption: 'Which service: the shape of the problem', head: ['Service', 'Model', 'Use it when', 'Fan-out', 'Retention and replay'], rows: [
      ['SQS standard queue', 'Queue: consumers poll, each message is handled by one consumer', 'One group of workers gets through tasks at its own pace: bursts, retries, outages', 'None; one queue per consumer, fed by SNS or EventBridge', '60 s to 14 days (default 4); gone once deleted; DLQ redrive, no replay'],
      ['SQS FIFO queue', 'Queue with ordered message groups', 'Changes that must apply in order per key (a store, an order)', 'None', 'As standard; deduplication IDs remembered for 5 minutes'],
      ['SNS topic (standard or FIFO)', 'Topic: pushes a copy to every subscription', 'Simple, high-volume fan-out; messages to people (SMS, email, push)', '12.5 million subscriptions (FIFO: 100), each with a filter policy', 'Not kept; FIFO topics can archive 1 to 365 days and replay to a subscription'],
      ['EventBridge Custom Event Bus - Classic', 'Router: rules match event patterns, up to 5 targets each', 'Events between services and teams, routed on any field; AWS service and SaaS events', '300 rules per bus (adjustable) × 5 targets', 'Archive (days or indefinitely); replay to the same bus, all or chosen rules'],
      ['EventBridge Custom Event Bus (Sep 2026)', 'Router with subscribers (one target each) and built-in storage', 'One bus shared across accounts with AWS RAM; ordered or deduplicated events; consumers that start in the past', '10,000 subscribers per bus (adjustable)', '1 to 365 days (24 hours included); replay is a subscriber\'s starting position'],
      ['Kinesis Data Streams', 'Ordered, replayable log in shards; each consumer keeps its own position', 'Several consumers read and re-read the same ordered stream: clicks, telemetry, change data', '20 enhanced fan-out consumers (50 with On-demand Advantage) plus shared-throughput readers', '24 hours by default, up to 365 days; re-read from any position'],
      ['Amazon Data Firehose', 'Managed delivery: buffers records and writes batches', 'Land streaming data in S3, Redshift, OpenSearch, Splunk, Snowflake, Iceberg tables or HTTP endpoints, with format conversion', 'One destination per stream (plus optional S3 backup)', 'Retries; Direct PUT data kept up to 24 hours while the destination is down; no replay'],
      ['Amazon MSK', 'Managed Apache Kafka: brokers, topics, partitions', 'The team already uses Kafka or needs its ecosystem (Kafka Connect, Kafka Streams) and long retention', 'Any number of consumer groups', 'Per topic, by time or size; consumer groups re-read from any offset']
    ] },
    { type: 'table', caption: 'Guarantees, throughput and cost model (ap-south-1)', head: ['Service', 'Delivery', 'Ordering', 'Throughput (defaults)', 'Cost model'], rows: [
      ['SQS standard', 'At least once; rare duplicates', 'Best effort', 'Nearly unlimited; about 120,000 in flight', '{{price:sqs.standard.million}} (each 64 KB counts as one request); 1 million requests a month free'],
      ['SQS FIFO', 'No duplicate sends within 5 minutes; consumers still need idempotency', 'Per message group', '300 calls/s per action (3,000 messages batched); high throughput mode up to 9,000 calls/s (90,000 messages)', '{{price:sqs.fifo.million}}'],
      ['SNS', 'At least once; standard topics can duplicate', 'Standard: none; FIFO: per message group', 'Standard: 1,500 publishes/s per account; FIFO: 300/s per group, 3,000/s per topic', '{{price:sns.publish.million}} after 1 million free; no per-message charge to SQS and Lambda (data transfer applies); FIFO {{price:sns.fifo.publish.million}} plus per GB; body filtering {{price:sns.filter.payload.gb}}'],
      ['EventBridge classic bus', 'At least once; retries up to 24 h and 185 attempts; DLQ per target', 'None', '`PutEvents` 600 requests/s (10 entries each), 1,100 invocations/s; both adjustable', '{{price:eventbridge.events.million}} (each 64 KB counts as one event); free delivery to targets in the same account; archive {{price:eventbridge.archive.gb}} plus {{price:eventbridge.archive.gbmonth}}'],
      ['EventBridge Custom Event Bus', 'At least once; publish-time deduplication within 5 minutes', 'Per `EventGroupId`, for FIFO subscribers', '500,000 events/s per bus; 1,500 (events + KB)/s per event group', '{{price:eventbridge.custom.ingress.gb}}; {{price:eventbridge.custom.egress.gb}} for each subscriber; {{price:eventbridge.custom.retention.gbmonth}} beyond 24 h; events rounded up to 1 KB'],
      ['Kinesis Data Streams', 'At least once: consumers checkpoint and can re-read', 'Per partition key, within its shard', 'Provisioned, per shard: 1 MB/s or 1,000 records/s in, 2 MB/s out shared (2 MB/s more per enhanced fan-out consumer). On-demand: 4 MB/s in at first, up to 200 MB/s', 'Provisioned {{price:kinesis.shard.hour}} plus PUT payload units; on-demand {{price:kinesis.ondemand.stream.hour}} plus {{price:kinesis.ondemand.gb.in}} written, reads extra'],
      ['Data Firehose', 'At least once: retries can duplicate', 'Not guaranteed', 'Direct PUT per stream: 1 MiB/s, 1,000 requests/s, 100,000 records/s, raised automatically on throttling', '{{price:firehose.gb}}, each record rounded up to 5 KB'],
      ['Amazon MSK', 'At least once by default; Kafka transactions for exactly-once inside Kafka', 'Per partition', 'Set by brokers and partitions', 'Provisioned: per broker-hour plus storage; Serverless: per cluster-hour, partition-hour and GB in and out']
    ] },
    { type: 'callout', kind: 'tip', title: 'Decision rules', md: `1. **One group of workers** gets through tasks: SQS. Use FIFO only when order per key matters.
2. **Several consumers** need each event: SNS or EventBridge in front, **one queue per consumer**.
3. Routing on content, AWS service or SaaS events, schedules or replays: **EventBridge**. Plain high-volume fan-out or messages to people: **SNS**.
4. Consumers must **re-read an ordered stream** or need days of history: **Kinesis Data Streams** (or MSK if the team already runs Kafka).
5. Land a stream in S3 or a warehouse, batched and converted: **Firehose**.
6. One source to one target with filtering and enrichment: **Pipes**. At a time or on a cron: **Scheduler**.
7. Whatever you choose, delivery is at least once: **make every consumer idempotent**.` },
    { type: 'table', caption: 'SQS limits and defaults', head: ['Setting', 'Value'], rows: [
      ['Message size', '1 byte to 1 MiB (1,048,576 bytes) including attributes, since 4 Aug 2025; up to 2 GB through S3 with the Extended Client Library'],
      ['Attributes, batch', 'Up to 100 attributes per message; 10 messages and 1 MiB per batch request'],
      ['Retention', '60 s to 14 days, default 4 days; give DLQs 14 days (a standard queue keeps the original enqueue time when a message moves)'],
      ['Visibility timeout', '0 s to 12 h, default 30 s; `ChangeMessageVisibility` cannot go past 12 h from the first receive; 0 hands a message back'],
      ['Polling', 'Short polling by default; long polling with `WaitTimeSeconds` up to 20 s; up to 10 messages per receive'],
      ['Delay', 'Queue delay 0 to 15 min; per-message delay on standard queues only'],
      ['In flight', 'About 120,000 (standard; short polls then fail with `OverLimit`), 120,000 (FIFO)'],
      ['FIFO', 'Name ends in `.fifo`; `MessageGroupId` required; deduplication ID or content-based (SHA-256 of the body) for 5 minutes; high throughput: `DeduplicationScope=messageGroup`, `FifoThroughputLimit=perMessageGroupId`'],
      ['Redrive policy', '`deadLetterTargetArn` and `maxReceiveCount` (3 to 5 usual; at least 5 for Lambda); DLQ of the same type, account and Region; a redrive allow policy can name up to 10 source queues'],
      ['DLQ redrive', '`StartMessageMoveTask` back to the source or another queue of the same type; custom rate up to 500 messages/s; 36 h per task; 100 active tasks per account; redriven messages get new IDs'],
      ['Encryption', 'SSE-SQS by default at no charge; SSE-KMS with a data key reuse period of 1 min to 24 h (default 5 min)'],
      ['Lambda consumer', 'Visibility timeout at least 6 × the function timeout (plus the batch window); partial batch responses ({{lesson:m08-l3}})']
    ] },
    { type: 'table', caption: 'SNS limits and defaults', head: ['Setting', 'Value'], rows: [
      ['Message size', '256 KiB by default; up to 1 MiB with `MaximumMessageSize` (since Sep 2026), then only SQS, Lambda and Firehose subscriptions, at most 100; up to 2 GB through S3 with the Extended Client Libraries'],
      ['Topics, subscriptions', '100,000 standard and 1,000 FIFO topics per account; 12.5 million subscriptions per standard topic, 100 per FIFO topic'],
      ['Filter policies', '`FilterPolicyScope` `MessageAttributes` (default, free) or `MessageBody` (per GB scanned); 5 keys, 150 value combinations, 256 KB; 200 per topic, 10,000 per account'],
      ['Delivery', 'Raw message delivery for SQS, Firehose and HTTP/S; queue policy for `sns.amazonaws.com` pinned with `aws:SourceArn`; `PublishBatch` of 10'],
      ['Retries', 'SQS and Lambda: 100,015 attempts over 23 days; email, SMS, push: 50 attempts over 6 hours; HTTP/S: your delivery policy, at most 3,600 s; DLQ per subscription'],
      ['FIFO topics', 'Ordered per message group, deduplicated for 5 minutes; deliver to SQS FIFO or standard queues; archive 1 to 365 days for replay']
    ] },
    { type: 'table', caption: 'EventBridge limits and defaults', head: ['Setting', 'Custom Event Bus - Classic', 'Custom Event Bus (September 2026)'], rows: [
      ['Routing', 'Rules: 300 per bus (adjustable), 5 targets each', 'Subscribers: 10,000 per bus (adjustable), one target each'],
      ['Publishing', '`PutEvents`: 10 entries and 1 MB per request (since Jan 2026); 600 requests/s per account in Mumbai', '`PutEvents` (JSON) and `PutRawEvents` (Avro, Protobuf, bytes): 100 entries and 1 MB per request'],
      ['Retries', 'Default 24 h and 185 attempts; `MaximumRetryAttempts` 0 to 185, `MaximumEventAgeInSeconds` 60 to 86,400', 'Default 5 attempts within 300 s; same ranges'],
      ['Failed events', 'DLQ per target: a standard SQS queue; permission and missing-target errors skip retries', 'On-failure SQS queue per subscriber; the delivery role must be able to send to it'],
      ['Ordering, deduplication', 'None', 'FIFO subscribers per `EventGroupId`; deduplication by key or content within 300 s'],
      ['Keeping events', 'Archive per bus with an optional pattern; replay to the same bus, all or listed rules (`FilterArns`), adds `replay-name`, not in order; wait 10 min for archiving; 10 replays at once per account', 'Retention 1 to 365 days; starting position `LATEST` or `POINT_IN_TIME` (horizon or a timestamp); 5 subscribers replaying at once per bus'],
      ['Patterns', '2,048 characters (adjustable); 30 rules with wildcards per bus; `test-event-pattern`', 'Up to 3 filters per subscriber (`DATA`, `METADATA`, `SYSTEM_METADATA`), 4,096 bytes'],
      ['Access', 'Bus resource policy; queue policies with `aws:SourceArn` for SQS targets', 'AWS RAM sharing; a delivery role per subscriber; IAM actions keep the `events:` prefix'],
      ['Where and how', 'Every commercial Region, Hyderabad included; `aws events`', 'Mumbai yes, Hyderabad not yet; `aws eventsv2`']
    ] },
    { type: 'table', caption: 'Pipes, Scheduler, Kinesis Data Streams and Firehose', head: ['Service', 'Limits and defaults'], rows: [
      ['EventBridge Pipes', 'Sources: SQS, Kinesis, DynamoDB Streams, Amazon MQ, Amazon MSK, Apache Kafka. Optional filter, enrichment (Lambda, Step Functions, API Gateway, API destination) and input template; keeps the order of the source; 1,000 pipes per account; {{price:eventbridge.pipes.million}} after filtering'],
      ['EventBridge Scheduler', '`at()`, `rate()` and `cron()` with a time zone; flexible window; retries 0 to 185 attempts within 60 s to 24 h; DLQ; `ActionAfterCompletion DELETE`; 10 million schedules per Region; 1,000 invocations/s in Mumbai; input up to 256 KB; 14 million invocations a month free, then {{price:eventbridge.scheduler.million}}'],
      ['Kinesis Data Streams', 'Records up to 10 MiB (since Oct 2025, set per stream); retention 24 h to 365 days (extra charge above 24 h); `GetRecords` 5 calls/s and 2 MB/s per shard; enhanced fan-out 2 MB/s per consumer per shard; switch between on-demand and provisioned twice per 24 h'],
      ['Data Firehose', 'Records up to 1,000 KiB; `PutRecordBatch` 500 records or 4 MiB; buffer 1 to 128 MiB and 0 to 900 s (defaults 5 MiB and 300 s); converts JSON to Parquet or ORC; 2,000 streams per account in Mumbai']
    ] },
    { type: 'steps', items: [
      '**Idempotency key from business data**: event type plus business ID, for example `OrderPlaced#ORD-2026-000187` (add a version if one entity emits the same event type more than once). Never the message ID or the receipt handle: resends, redrives and replays change them.',
      '**Record the key and the effect together**: a DynamoDB `TransactWriteItems` with `attribute_not_exists(PK)` on the key item, or a unique constraint in the same SQL transaction.',
      '**A failed condition means "already done"**: delete or acknowledge the message and move on.',
      '**Acknowledge after the commit, never before**: a crash between work and delete gives a duplicate, which the key absorbs; deleting first loses the work.',
      '**Protect side effects outside your database**: pass an idempotency key to payment and SMS providers, and check `replay-name` (or the delivery type) before contacting people during a replay.',
      '**Keep keys long enough**: a TTL beyond the queue and DLQ retention and any replay window you want to deduplicate.',
      '**Tune and watch**: visibility timeout above the slowest processing time, a DLQ with `maxReceiveCount` 3 to 5, alarms on DLQ depth and on `ApproximateAgeOfOldestMessage`.',
      '**Test it**: deliver the same message twice in a test and assert one effect.'
    ] },
    { type: 'code', lang: 'bash', caption: 'Commands of Module 9', illustrative: 'Reference commands for your own account (variables such as $QUEUE_ARN and $HANDLE come from earlier commands); lessons 9.1 and 9.2 run each SQS, SNS, EventBridge, Pipes and Scheduler command against AWS Emulator with real output, and lessons 9.3 and 9.4 cover the Kinesis and Firehose ones', code: `TAGS=project=kiranaloop,lab=m09,owner=purvam,expires=2027-01-31

# --- SQS: a DLQ (14 days), then the work queue with long polling and a redrive policy
DLQ_URL=$(aws sqs create-queue --queue-name kl-inventory-dlq --tags "$TAGS" --attributes MessageRetentionPeriod=1209600 --query QueueUrl --output text)
DLQ_ARN=$(aws sqs get-queue-attributes --queue-url "$DLQ_URL" --attribute-names QueueArn --query Attributes.QueueArn --output text)
jq -n --arg dlq "$DLQ_ARN" '{VisibilityTimeout: "60", ReceiveMessageWaitTimeSeconds: "20",
  RedrivePolicy: ({deadLetterTargetArn: $dlq, maxReceiveCount: 5} | tojson)}' > queue-attributes.json
Q_URL=$(aws sqs create-queue --queue-name kl-inventory-q --tags "$TAGS" --attributes file://queue-attributes.json --query QueueUrl --output text)
aws sqs send-message --queue-url "$Q_URL" --message-body file://event.json
aws sqs receive-message --queue-url "$Q_URL" --max-number-of-messages 10 --wait-time-seconds 20 --attribute-names ApproximateReceiveCount
aws sqs change-message-visibility --queue-url "$Q_URL" --receipt-handle "$HANDLE" --visibility-timeout 120   # heartbeat (0 = hand back)
aws sqs delete-message --queue-url "$Q_URL" --receipt-handle "$HANDLE"
aws sqs get-queue-attributes --queue-url "$Q_URL" --attribute-names ApproximateNumberOfMessages ApproximateNumberOfMessagesNotVisible
aws sqs start-message-move-task --source-arn "$DLQ_ARN" --max-number-of-messages-per-second 10    # redrive to the source queue
aws sqs list-message-move-tasks --source-arn "$DLQ_ARN"

# --- SQS FIFO: group per store, deduplication ID per change
F_URL=$(aws sqs create-queue --queue-name kl-order-status.fifo --tags "$TAGS" --attributes FifoQueue=true --query QueueUrl --output text)
aws sqs send-message --queue-url "$F_URL" --message-group-id ST-PUN-0042 --message-deduplication-id ORD-2026-000187-PACKED \\
  --message-body '{"orderId":"ORD-2026-000187","status":"PACKED"}'

# --- SNS: topic, raw delivery to a queue with a body filter (the queue policy must allow sns.amazonaws.com)
TOPIC=$(aws sns create-topic --name kl-order-events --query TopicArn --output text)
jq -n '{RawMessageDelivery: "true", FilterPolicyScope: "MessageBody",
  FilterPolicy: ({eventType: ["OrderPlaced"], totalInr: [{numeric: [">=", 5000]}]} | tojson)}' > sub.json
aws sns subscribe --topic-arn "$TOPIC" --protocol sqs --notification-endpoint "$QUEUE_ARN" --attributes file://sub.json
aws sns publish --topic-arn "$TOPIC" --message file://order.json \\
  --message-attributes '{"eventType":{"DataType":"String","StringValue":"OrderPlaced"}}'
aws sns set-topic-attributes --topic-arn "$TOPIC" --attribute-name MaximumMessageSize --attribute-value 1048576

# --- EventBridge (Custom Event Bus - Classic): bus, tested pattern, rule, target with retries and a DLQ
BUS_ARN=$(aws events create-event-bus --name kl-orders-bus --query EventBusArn --output text)
aws events test-event-pattern --event-pattern file://order-placed.json --event file://sample-event.json
RULE_ARN=$(aws events put-rule --name kl-inventory-orders --event-bus-name kl-orders-bus --event-pattern file://order-placed.json --query RuleArn --output text)
aws events put-targets --event-bus-name kl-orders-bus --rule kl-inventory-orders --targets \\
  "Id=inventory,Arn=$QUEUE_ARN,RetryPolicy={MaximumRetryAttempts=20,MaximumEventAgeInSeconds=3600},DeadLetterConfig={Arn=$DLQ_ARN}"
aws events put-events --entries file://entries.json
aws events create-archive --archive-name kl-orders-archive --event-source-arn "$BUS_ARN" --retention-days 30
aws events start-replay --replay-name kl-inventory-fix-1 --event-source-arn "$ARCHIVE_ARN" \\
  --event-start-time 2026-12-23T00:00:00Z --event-end-time 2026-12-23T06:00:00Z \\
  --destination "{\\"Arn\\":\\"$BUS_ARN\\",\\"FilterArns\\":[\\"$RULE_ARN\\"]}"
aws events describe-replay --replay-name kl-inventory-fix-1 --query '[State,EventLastReplayedTime]'

# --- EventBridge Custom Event Bus (eventsv2): retention, a subscriber that starts at the oldest event
BUS2=$(aws eventsv2 create-event-bus --name kl-orders-bus-v2 --storage-configuration RetentionPeriodInDays=7 --query EventBusArn --output text)
aws eventsv2 create-subscriber --name kl-analytics --event-bus-arn "$BUS2" --starting-position POINT_IN_TIME \\
  --point-in-time-configuration PointType=HORIZON --invoke-configuration "{\\"TargetArn\\":\\"$QUEUE_ARN\\",\\"RoleArn\\":\\"$ROLE_ARN\\"}"
aws eventsv2 put-events --event-bus-arn "$BUS2" --entries file://entries-v2.json

# --- Pipes and Scheduler
aws pipes create-pipe --name kl-orders-outbox --role-arn "$PIPE_ROLE" --source "$STREAM_ARN" \\
  --source-parameters file://pipe-source.json --target "$BUS_ARN" --target-parameters file://pipe-target.json
aws scheduler create-schedule --name kl-daily-digest --schedule-expression 'cron(0 21 * * ? *)' --schedule-expression-timezone Asia/Kolkata \\
  --flexible-time-window Mode=FLEXIBLE,MaximumWindowInMinutes=15 --target "{\\"Arn\\":\\"$QUEUE_ARN\\",\\"RoleArn\\":\\"$SCHED_ROLE\\",\\"Input\\":\\"{}\\"}"

# --- Kinesis Data Streams and Data Firehose (lessons 9.3 and 9.4)
aws kinesis create-stream --stream-name kl-order-clicks --stream-mode-details StreamMode=ON_DEMAND
aws kinesis put-record --stream-name kl-order-clicks --partition-key ST-PUN-0042 --data '{"page":"catalogue"}' --cli-binary-format raw-in-base64-out
aws kinesis increase-stream-retention-period --stream-name kl-order-clicks --retention-period-hours 168
aws firehose put-record --delivery-stream-name kl-orders-to-s3 --record '{"Data":"eyJvcmRlcklkIjoiT1JELTIwMjYtMDAwMTg3In0K"}'` }
  ]
});
