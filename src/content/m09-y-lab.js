/* Module 9 lab: the KiranaLoop OrderPlaced fan-out. kl-orders-bus with one rule per consumer, three SQS queues
   with dead-letter queues and queue policies, the archive kl-orders-archive, three Java consumers (inventory,
   notifications, analytics through the Firehose stream kl-orders-raw to S3), a malformed event parked in a DLQ and a
   replay of one chosen event. Files in labs/m09-events/. Task m09w. */
COURSE.extendModule('m09', {
  lab: {
    id: 'm09-lab',
    title: 'Fan out OrderPlaced to three consumers, park a poison event and replay one',
    minutes: 60,
    project: 'P2',
    milestone: 'M9 events',
    billing: { hourly: false },
    goal: `Give KiranaLoop's \`OrderPlaced\` event three independent consumers, each behind its own queue, and prove the three guarantees an event-driven design lives on: every consumer gets the event, a bad event is parked instead of lost or looping, and a past event can be delivered again to the one consumer that needs it. You build the bus kl-orders-bus with one rule per consumer, the queues kl-inventory-q, kl-notifications-q and kl-analytics-q with their dead-letter queues and queue policies, and the archive kl-orders-archive. Then you run three small Java consumers: inventory counts each order once and refuses events it cannot trust, notifications sends one SMS per order (printed here) and none for replays, and analytics forwards everything to the Firehose stream kl-orders-raw, which writes GZIP JSON lines to S3.`,
    done: `One \`OrderPlaced\` event published to kl-orders-bus reaches all three targets: kl-inventory-q, kl-notifications-q and kl-analytics-q. A malformed \`OrderPlaced\` (ORD-2026-000199 from an old store app, without \`items\`) is rejected by the inventory consumer three times and then moved by SQS to kl-inventory-dlq. A replay of kl-orders-archive for the one second that holds ORD-2026-000188, filtered to the analytics rule, delivers that event again to kl-analytics-q and from there to S3, marked with \`replay-name\`, while inventory and notifications see nothing. \`verify.sh\` checks the three: it publishes a test event and finds it in all three queues, and it finds the malformed event in the DLQ and the replayed copy in the data lake. It also checks the bus, the rules and their targets, the queue and redrive policies, the archive, the Firehose stream, and that ORD-2026-000187, published twice, was counted once. After \`cleanup.sh\` the sweep is clean.`,
    ran: `Tested on 26 December 2026 in the build sandbox, which has no AWS account. In the example runner: the Maven build of \`solution/\` and \`starter/\` (Java 25, AWS SDK for Java 2.x {{fact:versions.sdkJava}}, Jackson 2.23.1) with their unit tests (12 pass in the solution; in the starter 5 pass and the 7 for EXERCISE 4 and 5 are skipped until you enable them); then, against AWS Emulator 1.0.1367, every rehearsal step on this page in order: \`solution/setup-events.sh\`, \`publish.sh\` with both event files, \`queues.sh\`, the three consumers (two or three times each), \`data-lake.sh\`, a look into kl-inventory-dlq, \`solution/replay-one.sh\`, \`starter/setup-events.sh\` stopping at EXERCISE 1, \`verify.sh\` (every check passed) and \`cleanup.sh\` with the sweep. The outputs on this page come from those runs. By hand, against the same emulator, the whole sequence ran twice more, and a probe showed that the queue policy is enforced: with no policy, or with one pinned to another rule, nothing arrived and \`FailedInvocations\` counted the failures. All scripts pass \`bash -n\` and shellcheck 0.12.0. Not run, because they need a real account: the steps in your account, the consumers with \`aws login\` credentials, the archive's delay of up to 10 minutes and AWS's one-minute replay slices (\`replay-one.sh\` waits for both; the emulator archived and replayed at once), real SQS counts, which are approximate, and IAM decisions on the CLI calls, which the emulator does not evaluate.`,
    setup: [
      `You need the Module 1 baseline (the \`kl-dev\` profile and the sweep), Java 25, Maven 3.10 and \`jq\` in WSL 2, AWS Emulator for the rehearsal, and your bucket suffix \`KL_SUFFIX\` from lesson 6.1 (in the emulator it defaults to \`7f3a\`). Work in \`labs/m09-events\`. Nothing here is billed by the hour: EventBridge charges per event published, archived and replayed, SQS per request, Firehose per GB ingested, S3 per request and GB stored, and DynamoDB on-demand per request. The whole lab costs a fraction of a US cent (the Cost section has the lines).

**What is ready-made, and what you write.** \`solution/setup-events.sh\` builds the pipeline from four JSON files next to it. \`publish.sh\` stands in for the order service: in KiranaLoop the pipe kl-orders-outbox of {{lesson:m09-l2}} publishes each new order from the kl-orders stream ({{lesson:m09-l5}} explains why), while here a script sends the events in \`events/\` so that you control exactly what arrives. \`kl-events.sh\` runs the three consumers, a Maven project in the package \`com.kiranaloop.events\`; \`queues.sh\` prints queue depths and \`data-lake.sh\` reads what Firehose delivered. \`starter/\` holds the same files with six EXERCISE gaps: three in the JSON files (the redrive policy, the queue policy, the archive), two in the inventory consumer (the checks that reject a malformed event, the idempotent transaction) and one in \`replay-one.sh\` (the replay itself). Rehearse with \`solution/\` in AWS Emulator first, then write your own and run it in your account.

**No base-cdk.** The only piece from an earlier module is the table kl-orders (Module 7), where the consumers keep their idempotency records. \`setup-events.sh\` creates it on demand if it does not exist and tags it lab=m09, so \`cleanup.sh\` deletes it again. If an earlier lab's kl-orders is still there, the lab only adds items to it, and \`cleanup.sh\` removes only those.`,
      { type: 'diagram', id: 'm09-lab-d1', title: 'What you build', desc: 'publish.sh, standing in for the order service, sends OrderPlaced and OrderCancelled events to the bus kl-orders-bus in ap-south-1. The archive kl-orders-archive, below the bus, keeps every kl.orders event for 30 days, and a replay sends archived events back to the bus, filtered to one rule. Three rules on the bus each send a copy to one queue: kl-inventory-orders and kl-notifications-orders match OrderPlaced and send to kl-inventory-q and kl-notifications-q; kl-analytics-orders matches every kl.orders event and sends to kl-analytics-q. Each queue policy admits only its own rule. The inventory consumer reads kl-inventory-q and writes a claim and the store\'s daily figures to the DynamoDB table kl-orders in one transaction; a message it rejects is received three times and then moved by SQS to kl-inventory-dlq, drawn above its queue (the other two queues have dead-letter queues too, not drawn). The notifications consumer reads kl-notifications-q and prints one SMS per order. The analytics consumer reads kl-analytics-q and sends rows to the Firehose stream kl-orders-raw, which writes GZIP JSON lines to the bucket kl-analytics-<suffix>.', w: 5, h: 5,
        groups: [ { label: 'ap-south-1 (Mumbai)', from: [1, 0], to: [4, 4], kind: 'region' } ],
        nodes: [
          { id: 'pub', label: 'publish.sh', sub: 'stands in for the order service', icon: 'laptop', at: [0, 2] },
          { id: 'bus', label: 'kl-orders-bus', sub: '3 rules, one per consumer', icon: 'bus', at: [1, 2], tone: 'accent' },
          { id: 'arch', label: 'kl-orders-archive', sub: 'kl.orders, 30 days', icon: 'backup', at: [1, 4], tone: 'muted' },
          { id: 'dlq', label: 'kl-inventory-dlq', sub: 'after 3 receives', icon: 'queue', at: [2, 0], tone: 'bad' },
          { id: 'qi', label: 'kl-inventory-q', sub: 'OrderPlaced', icon: 'queue', at: [2, 1] },
          { id: 'qn', label: 'kl-notifications-q', sub: 'OrderPlaced', icon: 'queue', at: [2, 2] },
          { id: 'qa', label: 'kl-analytics-q', sub: 'every kl.orders event', icon: 'queue', at: [2, 3] },
          { id: 'ci', label: 'Inventory consumer', sub: 'idempotent, rejects bad events', icon: 'server', at: [3, 1] },
          { id: 'cn', label: 'Notifications consumer', sub: 'one SMS per order', icon: 'phone', at: [3, 2] },
          { id: 'ca', label: 'Analytics consumer', sub: 'one row per event', icon: 'server', at: [3, 3] },
          { id: 'ddb', label: 'kl-orders', sub: 'claims and daily figures', icon: 'table', at: [4, 1] },
          { id: 'fh', label: 'kl-orders-raw', sub: 'Firehose, 1 MiB or 60 s', icon: 'stream', at: [4, 3] },
          { id: 's3', label: 'kl-analytics-<suffix>', sub: 'raw/ GZIP JSON lines', icon: 'bucket', at: [4, 4] }
        ],
        edges: [
          { from: 'pub', to: 'bus', label: 'PutEvents' },
          { from: 'bus', to: 'arch', label: 'archive, replay', style: 'dashed', dir: '<->' },
          { from: 'bus', to: 'qi' }, { from: 'bus', to: 'qn' }, { from: 'bus', to: 'qa' },
          { from: 'qi', to: 'dlq', label: 'redrive', style: 'dotted' },
          { from: 'qi', to: 'ci' }, { from: 'qn', to: 'cn' }, { from: 'qa', to: 'ca' },
          { from: 'ci', to: 'ddb', label: 'transaction' },
          { from: 'ca', to: 'fh', label: 'PutRecordBatch' },
          { from: 'fh', to: 's3', label: 'PutObject' }
        ] },
      { type: 'table', caption: 'Names and settings used in this lab', head: ['Thing', 'Name or value', 'Why'], rows: [
        ['Bus', '`kl-orders-bus`, a Custom Event Bus - Classic', 'Archive and replay, and it exists in Hyderabad too for Module 13 ({{lesson:m09-l2}})'],
        ['Rules', '`kl-inventory-orders` and `kl-notifications-orders`: `OrderPlaced` from `kl.orders`; `kl-analytics-orders`: every `kl.orders` event', 'One rule per consumer, so that a replay can reach one consumer and no other'],
        ['Queues', '`kl-<consumer>-q`: visibility timeout 10 s, long polling 20 s, 4 days, SSE-SQS, the DLQ after 3 receives', 'These consumers finish a message in milliseconds; set the timeout above your slowest processing time (six times the function timeout for a Lambda consumer)'],
        ['Dead-letter queues', '`kl-<consumer>-dlq`, 14 days', 'A message in a standard queue keeps its enqueue time when it moves, so the DLQ must keep messages longer than the source'],
        ['Queue policies', 'Allow `events.amazonaws.com` to call `sqs:SendMessage`, with `ArnEquals` on `aws:SourceArn` for the queue\'s own rule', 'EventBridge uses the queue\'s policy when the target has no execution role (a role with `sqs:SendMessage` on the target is the other option since March 2025). With neither, it accepts the event and delivers nothing; with a looser policy, any rule could fill the queue'],
        ['Archive', '`kl-orders-archive`: `{"source": ["kl.orders"]}`, 30 days', 'The classic bus keeps no events of its own'],
        ['Idempotency records', '`IDEMPOTENCY#kl-inventory#OrderPlaced#<orderId>` with SK `CONSUMED`, and `…#kl-notifications#…` with SK `SMS`, in `kl-orders`; TTL `expiresAt` after 35 days', 'Keyed on the business event, not the EventBridge `id` or the SQS `MessageId`; kept longer than the 30 days in which a replay can bring a copy back'],
        ['Sales figures', '`STORE#<storeId>` with SK `SALESDAY#<date>`: `unitsSold`, `orders`', 'What the inventory consumer maintains, as in {{lesson:m09-l1}}'],
        ['Analytics', 'Firehose `kl-orders-raw` (role `kl-firehose-delivery`) to `s3://kl-analytics-<suffix>/raw/`, GZIP, 1 MiB or 60 s; failures under `errors/`; objects expire after 30 days', 'The names of {{lesson:m09-l4}}; the small buffer is for the lab only'],
        ['Events', '`events/orders.json`: ORD-2026-000187, 188 and 189, a retry of 187, and `OrderCancelled` for ORD-2026-000150; `events/malformed.json`: ORD-2026-000199 without `items`', 'Each one tests a guarantee: fan-out, idempotency, pattern matching, the DLQ, the replay']
      ] },
      `**Decisions to notice.**

- **A queue for every consumer, even analytics.** EventBridge can deliver to a Firehose stream directly, which would remove the analytics consumer. KiranaLoop keeps the queue so that analytics has the same buffer, DLQ and redrive as the others and can shape rows in code. When no reshaping is needed, the direct target (with an input transformer) is a sound, cheaper choice.
- **Reject, do not guess.** The inventory consumer does not delete an event it cannot trust: SQS counts the receives and parks it after three, and an alarm on the DLQ would tell someone. Each consumer checks only what it needs, so the same old-format event still gets its SMS and its analytics row.
- **Notifications claim first, then send.** An SMS is outside the database, so no transaction covers both. A conditional write before sending gives at most one SMS per order, even with two workers on two copies at once. A crash between the claim and the send loses that one SMS. Replayed events never send one.
- **Choosing one event to replay.** A replay selects by the time in the event and by rule (\`FilterArns\`), not by order ID. \`publish.sh\` sends events two seconds apart, so one second of the archive holds one lab event. On a busy bus that second would hold others too, which is one more reason every consumer must be idempotent.`
    ],
    steps: [
      { title: 'Build the consumers', md: `kl-events is a small Maven project: Java 25, the AWS SDK for Java 2.x {{fact:versions.sdkJava}} pinned through the SDK's bill of materials (the \`sqs\`, \`dynamodb\` and \`firehose\` clients, plus \`signin\` so that the SDK can use an \`aws login\` session) and Jackson for the JSON. \`mvn -q -B package\` compiles, runs the unit tests and copies the dependency jars to \`target/lib\`, so that \`java -jar\` finds them. Build \`solution/\` to rehearse with, and \`starter/\` once to see that it compiles. The tests need no network: they parse sample events and check the transaction request the inventory consumer would send. The first build downloads the SDK jars from Maven Central.`,
        code: { lang: 'bash', code: `(cd solution && mvn -q -B package)
grep -h 'Tests run' solution/target/surefire-reports/*.txt
(cd starter && mvn -q -B package)
grep -h 'Tests run' starter/target/surefire-reports/*.txt
ls -l solution/target/kl-events.jar | awk '{ print $5 " bytes", $NF }'
ls solution/target/lib | wc -l
./kl-events.sh help`, run: { id: 'm09-lab-build', env: 'bash', transcript: true, cwd: 'labs/m09-events', timeout: 600 } },
        expect: `Four test classes in the solution with 12 tests and no failures; in the starter the 7 tests of \`OrderPlacedTest\` and \`InventoryTransactionTest\` are skipped (EXERCISE 4 and 5). A jar of about 30 KB with about 50 jars in \`target/lib\`, and the usage: \`inventory\`, \`notifications\` and \`analytics\`.` },
      { title: 'Read what the inventory consumer decides', md: `Each consumer gets one event at a time from \`QueueWorker\`, which long-polls its queue and deletes only the messages that the consumer reports as done. The inventory consumer has three outcomes. A malformed event is **rejected** and left in the queue. A new order is **applied** in one \`TransactWriteItems\` call: a claim item with \`attribute_not_exists(PK)\` and the update of the store's day. A second copy of the order cancels that transaction on its condition and is reported as a **duplicate**: deleted, nothing changed. Anything else (throttling, a network error) throws, so the message comes back after the visibility timeout. Read the files in \`solution/src/main/java/com/kiranaloop/events/\`: \`OrderPlaced.parse\` holds the checks and \`InventoryConsumer.transaction\` the two writes.`,
        code: { lang: 'java', code: `// InventoryConsumer.handle: reject, apply or skip; never guess
public Outcome handle(Envelope event) {
  OrderPlaced order;
  try {
    order = OrderPlaced.parse(event.detail());            // orderId, storeId, items, totalInr, placedAt
  } catch (MalformedEventException e) {
    return Outcome.leave("rejected: " + e.getMessage());  // not deleted: SQS counts the receives
  }
  try {
    ddb.transactWriteItems(transaction(table, event, order, Instant.now()));   // claim + figures, all or nothing
    return Outcome.done("applied: +" + order.units() + (order.units() == 1 ? " unit" : " units") + " for " + order.storeId() + " on " + order.day());
  } catch (TransactionCanceledException e) {
    if (e.hasCancellationReasons() && "ConditionalCheckFailed".equals(e.cancellationReasons().get(0).code())) {
      return Outcome.done("duplicate: " + order.orderId() + " is already counted, nothing changed");
    }
    throw e;   // throttling or a conflict: the message comes back and is tried again
  }
}`, illustrative: 'An excerpt of solution/src/main/java/com/kiranaloop/events/InventoryConsumer.java; the build above compiles and unit-tests it, and the steps below run it against AWS Emulator.' },
        expect: `Notice what the consumer never does: it never deletes a message it could not handle, and it never uses the EventBridge \`id\` or the SQS \`MessageId\` as its idempotency key. A publisher's retry gets a new event ID, so the key is the business event: \`OrderPlaced\` plus the order ID.` },
      { title: 'Rehearse in AWS Emulator: build the pipeline', md: `Start AWS Emulator in a second terminal (\`aws-emulator\`), point this one at it with \`source ../tools/emulator-env.sh\`, and run the setup script. Read its sections first. The dead-letter queues come before the queues, because each redrive policy names its DLQ. Each queue policy is written before its rule gets the queue as a target, so that the first event already gets through. The archive exists before the first event is published, because it keeps only what arrives after it. A new IAM role can take a few seconds to reach Firehose, so the script retries that one refusal for a minute.`,
        code: { lang: 'bash', code: `solution/setup-events.sh`, run: { id: 'm09-lab-setup', env: 'emulator', transcript: true, cwd: 'labs/m09-events', timeout: 300 } },
        expect: `The table, six queues, the bus, three rules each with its pattern and its own queue policy, the archive with its pattern and 30 days, the bucket, the role and the stream \`ACTIVE\`, and the last line "events pipeline ready".` },
      { title: 'Rehearse: publish the orders and watch them fan out', md: `Publish the five events of \`events/orders.json\`. Before you look at the queues, predict how many messages each one holds: three orders, a retry of the first order (the publisher timed out and sent it again, so EventBridge gives it a new event ID) and one cancellation.`,
        code: { lang: 'bash', code: `./publish.sh events/orders.json
./queues.sh`, run: { id: 'm09-lab-publish', env: 'emulator', transcript: true, cwd: 'labs/m09-events' } },
        expect: `Five event IDs, then 4 messages in kl-inventory-q and in kl-notifications-q (their rules match \`OrderPlaced\` only) and 5 in kl-analytics-q (its rule matches every \`kl.orders\` event). Every event reached every queue whose rule matches it: the first Done criterion. The DLQs are empty.` },
      { title: 'Rehearse: run the three consumers', md: `Each consumer drains its own queue and stops after 20 seconds without a message. Predict two lines first: what inventory does with the fourth message, and what notifications does with it. Then let analytics forward its five rows and wait for Firehose, which writes an object when 1 MiB has arrived or 60 seconds have passed.`,
        code: { lang: 'bash', code: `./kl-events.sh inventory
./kl-events.sh notifications
./kl-events.sh analytics
./data-lake.sh --until ORD-2026-000150`, run: { id: 'm09-lab-consume', env: 'emulator', transcript: true, cwd: 'labs/m09-events', timeout: 300, normalize: [['\\d+ object\\(s\\)', '<n> object(s)']] } },
        expect: `Inventory applies three orders (+6 units and +1 unit for ST-PUN-0042, +10 for ST-HYD-0115) and reports the retry of ORD-2026-000187 as a duplicate. Notifications prints three SMS and sends none for the retry. Analytics sends five rows, and within about a minute the data lake shows all five, the retry included: analytics keeps everything and de-duplicates when it queries.` },
      { title: 'Rehearse: a malformed event, rejected three times, then parked', md: `An old version of the store app still sends orders in the shape it used before the \`items\` list existed: one \`productId\` and \`qty\` at the top level. Publish such an event and run the inventory consumer. Predict how many times it sees the event and how long that takes with a 10-second visibility timeout and \`maxReceiveCount\` 3. Then look at the message in the dead-letter queue (and make it visible again at once, so that it stays for whoever investigates), and run the other two consumers.`,
        code: { lang: 'bash', code: String.raw`./publish.sh events/malformed.json
./kl-events.sh inventory
DLQ_URL=$(aws sqs get-queue-url --queue-name kl-inventory-dlq --query QueueUrl --output text)
aws sqs receive-message --queue-url "$DLQ_URL" --attribute-names All --output json > work/dlq.json
jq -r '.Messages[0] | "moved from: \(.Attributes.DeadLetterQueueSourceArn)\nreceives:   \(.Attributes.ApproximateReceiveCount)\ndetail:     \(.Body | fromjson | .detail | tojson)"' work/dlq.json
aws sqs change-message-visibility --queue-url "$DLQ_URL" --visibility-timeout 0 --receipt-handle "$(jq -r '.Messages[0].ReceiptHandle' work/dlq.json)"
./kl-events.sh notifications
./kl-events.sh analytics
./queues.sh`, run: { id: 'm09-lab-poison', env: 'emulator', transcript: true, cwd: 'labs/m09-events', timeout: 300 } },
        expect: `Receives 1, 2 and 3, about 10 seconds apart, each "rejected: items is missing" and not deleted; then nothing more, because SQS moved the message to kl-inventory-dlq instead of delivering a fourth time: the second Done criterion. The DLQ message names kl-inventory-q as its source. AWS Emulator carried the three receives over and added the one you just made, so it says 4. Notifications sends the SMS for ORD-2026-000199 and analytics stores its row: they need no \`items\`.` },
      { title: 'Rehearse: replay one chosen event to analytics only', md: `Suppose the analytics team asks for ORD-2026-000188 again, say because a bad clean-up deleted the object that held it. Store owners must not get a second SMS, and inventory must not count the order again. \`replay-one.sh\` finds the time at which kl-orders-bus received the event (in the data lake row), replays exactly that second of kl-orders-archive with \`FilterArns\` set to \`kl-analytics-orders\`, and waits until the replay has finished. Predict which queues receive the copy, then run the analytics consumer and watch the copy arrive in S3.`,
        code: { lang: 'bash', code: `solution/replay-one.sh ORD-2026-000188
./queues.sh
./kl-events.sh analytics
./data-lake.sh --until kl-analytics-ord-2026-000188`, run: { id: 'm09-lab-replay', env: 'emulator', transcript: true, cwd: 'labs/m09-events', timeout: 300, normalize: [['\\d+ object\\(s\\)', '<n> object(s)']] } },
        expect: `The replay \`COMPLETED\` for a one-second window with one rule in \`FilterArns\`; one message in kl-analytics-q and none in the other two queues; the analytics consumer prints \`(replay kl-analytics-ord-2026-000188)\`, and the data lake now holds ORD-2026-000188 twice, the second row with that replay name: the third Done criterion. AWS Emulator archived and replayed at once and kept the event's original \`id\` and \`time\`. In AWS, wait 10 minutes after publishing (the script tells you), allow a minute or two for the replay, and do not rely on the \`id\`: the documentation promises only the added \`replay-name\`.` },
      { title: 'Write your own: the six exercises', md: `Now fill the gaps in \`starter/\`. Each one says what breaks without it:

1. \`redrive-policy.json\`: the dead-letter queue after 3 receives. Without it a poison message loops for 4 days and then disappears unseen.
2. \`queue-policy.json\`: the \`aws:SourceArn\` condition that admits only the queue's own rule.
3. \`archive.json\`: the pattern (every \`kl.orders\` event) and 30 days. Without an archive there is nothing to replay.
4. \`OrderPlaced.items()\` in \`src/main/java\`: the checks that reject the old-format event.
5. \`InventoryConsumer.transaction()\`: the claim and the figures in one transaction.
6. \`start_replay()\` in \`replay-one.sh\`: the \`start-replay\` call with \`FilterArns\`.

\`starter/setup-events.sh\` checks the three JSON files before it creates anything, as you see here. The Java consumer stops with the message of EXERCISE 4 or 5 (exit code 3) as soon as a message needs the missing code. The messages it had received stay in flight and come back after 10 seconds, but that receive counts: after three such runs the orders sit in kl-inventory-dlq, so redrive them (\`aws sqs start-message-move-task\`, {{lesson:m09-l1}}) or start again with \`./cleanup.sh\`. When the Java code is done, delete the two \`@Disabled\` lines in \`src/test/java\`, build with \`(cd starter && mvn -q -B package)\` so that the tests check your work, run \`export KL_EVENTS_JAR="$PWD/starter/target/kl-events.jar"\` so that \`./kl-events.sh\` uses your build, and repeat the rehearsal with \`./cleanup.sh\` first, then the starter scripts.`,
        code: { lang: 'bash', code: `starter/setup-events.sh`, run: { id: 'm09-lab-starter', env: 'emulator', transcript: true, cwd: 'labs/m09-events', expectExit: 'nonzero' } },
        expect: `"redrive-policy.json: EXERCISE 1 is not done: …", and nothing created. After the six exercises the starter scripts print what the solution printed, and \`./verify.sh\` against the emulator prints only PASS lines.` },
      { title: 'Run it in your account', md: `Open a terminal that is not pointed at the emulator, sign in, and run your starter version end to end. In AWS the queue counts in \`queues.sh\` are approximate and can lag a little, and an event usually reaches the queues within a second. Two waits are real. Firehose writes the first object about a minute after the analytics consumer runs. The archive can lag up to 10 minutes, so \`replay-one.sh\` refuses until ORD-2026-000188 is 10 minutes old: use the wait for the malformed event, which needs only about 30 seconds. The replay itself then takes a minute or two, because AWS processes replays in one-minute slices of event time.`,
        code: { lang: 'bash', code: `aws login --profile kl-dev --remote
export AWS_PROFILE=kl-dev
echo "KL_SUFFIX=$KL_SUFFIX"   # your suffix from lesson 6.1
export KL_EVENTS_JAR="$PWD/starter/target/kl-events.jar"
starter/setup-events.sh
./publish.sh events/orders.json && ./queues.sh
./kl-events.sh inventory && ./kl-events.sh notifications && ./kl-events.sh analytics
./data-lake.sh --until ORD-2026-000150
./publish.sh events/malformed.json
./kl-events.sh inventory && ./kl-events.sh notifications && ./kl-events.sh analytics
starter/replay-one.sh ORD-2026-000188      # once ORD-2026-000188 is 10 minutes old
./kl-events.sh analytics && ./data-lake.sh --until kl-analytics-ord-2026-000188 --timeout 180`, illustrative: 'Needs a real AWS account, a browser and your MFA device; the rehearsal steps above ran the same scripts against AWS Emulator.' },
        expect: `The same lines as in the rehearsal, with your account ID in the ARNs and real event IDs. If \`replay-one.sh\` says to wait, it names the UTC time after which it will run. Then run \`./verify.sh\` in the same terminal.` }
    ],
    verify: {
      md: `\`verify.sh\` checks the wiring first: the bus and its tags; per consumer the rule (enabled, and its pattern tested with \`test-event-pattern\` against a sample \`OrderPlaced\` and a sample \`OrderCancelled\`), its one target, the queue's long polling and redrive policy, the DLQ's 14 days and the queue policy (only \`events.amazonaws.com\`, only for that rule); the archive; the Firehose stream; Block Public Access on the bucket; TTL on the table. Then Done. From the evidence the steps left: the malformed event in kl-inventory-dlq with kl-inventory-q as its source (it makes the message visible again at once), the completed replay with the analytics rule as its only filter and its copy in the data lake, and ORD-2026-000187 counted once in ST-PUN-0042's figures for 2026-12-23. Live: it publishes a test \`OrderPlaced\`, ORD-2026-900001, and must find it in all three queues within 30 seconds; it deletes it there. That last check needs empty queues, so run the three consumers first. Here it ran against AWS Emulator after the rehearsal.`,
      code: { lang: 'bash', code: `./verify.sh`, run: { id: 'm09-lab-verify', env: 'emulator', cwd: 'labs/m09-events', timeout: 300, normalize: [['receive count \\d+', 'receive count <n>']] } }
    },
    failures: [
      { symptom: '`publish.sh` prints an event ID for every event, but `queues.sh` shows 0 messages in one of the queues.', cause: 'EventBridge accepted the events and could not deliver them. Either the queue has no policy that admits the rule (and the target has no execution role), or the policy names another rule\'s ARN (a typo in the rule name, a rule on another bus, an ARN left from a deleted rule), or the rule\'s pattern matches nothing (`orderPlaced` instead of `OrderPlaced`, `detailType` instead of `detail-type`). EventBridge tells nobody except its `FailedInvocations` metric.', fix: 'Test the pattern: `aws events test-event-pattern --event-pattern "$(aws events describe-rule --name kl-inventory-orders --event-bus-name kl-orders-bus --query EventPattern --output text)" --event file://sample.json`. Read the policy the queue really has with `aws sqs get-queue-attributes --queue-url "$(aws sqs get-queue-url --queue-name kl-inventory-q --query QueueUrl --output text)" --attribute-names Policy --query Attributes.Policy --output text | jq .` and compare its `aws:SourceArn` with `aws events describe-rule --name kl-inventory-orders --event-bus-name kl-orders-bus --query Arn`. Run `setup-events.sh` again; it writes every policy again. Events published while the policy was wrong were not delivered, so publish them again or replay them.' },
      { symptom: 'The malformed ORD-2026-000199 never reaches kl-inventory-dlq: the inventory consumer prints receive 4, 5, 6 … or the message disappears from kl-inventory-q without arriving in the DLQ.', cause: 'kl-inventory-q has no redrive policy (EXERCISE 1 missing, or the policy points at another queue), so SQS delivers the message for its whole retention period and then deletes it. If it disappears at once, your consumer deletes rejected messages too, so nothing is retried and nothing is parked.', fix: 'Check `aws sqs get-queue-attributes --queue-url "$(aws sqs get-queue-url --queue-name kl-inventory-q --query QueueUrl --output text)" --attribute-names RedrivePolicy` for `kl-inventory-dlq` and `maxReceiveCount` 3, fix `redrive-policy.json` and run your setup script again. In your Java code, a rejected event must return `Outcome.leave(…)`. Then publish `events/malformed.json` again.' },
      { symptom: 'In your account `replay-one.sh` reports `COMPLETED`, but kl-analytics-q stays empty and `data-lake.sh --until kl-analytics-ord-2026-000188` times out.', cause: 'The replay found nothing in its window. Usually the replay started too early (you skipped the 10-minute wait, so the event was not in the archive yet), or the window misses the event because it was computed from another row or a clock that is wrong. Less often the archive was created after the event was published, or the analytics rule or its queue policy was deleted and created again in between, so the filtered rule ARN admits nothing.', fix: 'Read `EventStartTime`, `EventEndTime` and `EventLastReplayedTime` in `aws events describe-replay --replay-name kl-analytics-ord-2026-000188`, and compare them with the row in `./data-lake.sh`. Check `date -u` against the real time: WSL 2 can drift after the laptop sleeps, and `wsl --shutdown` in PowerShell fixes it. Then run `replay-one.sh ORD-2026-000188` again: it picks the next free name (`…-2`). Run `./kl-events.sh analytics` after the replay and give Firehose its minute.' }
    ],
    cleanup: {
      md: `\`cleanup.sh\` works newest first. It cancels any replay still running, then deletes the Firehose stream (so that nothing more lands in the bucket), the role, every object in kl-analytics-<suffix> and the bucket. Then it deletes the archive: archives cannot carry tags, so the sweep would not see one left behind, and it bills for storage. Next it removes the rules' targets and the rules, then the bus, then the six queues with any messages in them, and the table kl-orders if this lab created it (otherwise only this lab's claims and figures). It ends with the sweep. Finished replays cannot be deleted; they cost nothing and EventBridge removes them after 90 days. After a queue is deleted, SQS needs 60 seconds before a queue with the same name can be created again. Here it ran against the emulator after \`verify.sh\`.`,
      code: { lang: 'bash', code: `./cleanup.sh`, run: { id: 'm09-lab-cleanup', env: 'emulator', cwd: 'labs/m09-events', timeout: 300, normalize: [['sweep: \\S+ \\d{2}:\\d{2} UTC', 'sweep: <time> UTC'], ['\\d+ object\\(s\\)', '<n> object(s)']] } }
    },
    cost: {
      items: [
        { label: 'EventBridge custom events: the lab publishes 7 events, verify.sh 1 and the replay 1, each under 64 KB (replayed events are billed as published ones)', price: 'eventbridge.events.million', qty: 0.00001, per: 'lab' },
        { label: 'EventBridge archive processing: those events, about 10 KB in all', price: 'eventbridge.archive.gb', qty: 0.00001, per: 'lab' },
        { label: 'EventBridge archive storage: about 10 KB for 30 days', price: 'eventbridge.archive.gbmonth', qty: 0.00001, per: 'lab' },
        { label: 'SQS requests: deliveries, long polls, deletes and the scripts\' attribute reads (about 600); the first million a month are free', price: 'sqs.standard.million', qty: 0.0006, per: 'lab' },
        { label: 'Firehose ingestion: about 10 records, each billed as 5 KB', price: 'firehose.gb', qty: 0.00005, per: 'lab' },
        { label: 'S3 PUT and LIST requests: Firehose\'s objects, the bucket settings and data-lake.sh\'s listings (about 100)', price: 's3.put.1k', qty: 0.1, per: 'lab' },
        { label: 'S3 GET requests: data-lake.sh downloads each object once (about 20)', price: 's3.get.1k', qty: 0.02, per: 'lab' },
        { label: 'S3 Standard storage: a few KB of GZIP rows, counted as a whole month', price: 's3.standard.gbmonth', qty: 0.00001, per: 'lab' },
        { label: 'DynamoDB on-demand writes: claims and figures in transactions, which count double (about 50 write request units)', price: 'ddb.ondemand.wru.million', qty: 0.00005, per: 'lab' },
        { label: 'The bus, rules, queues and their policies, the archive itself, an idle Firehose stream, the IAM role, SSE-SQS, an empty table, finished replays', usdOnce: 0, note: 'No charge while they exist: every line above is billed per use.' }
      ],
      sessionHours: 1,
      notes: `Nothing in this lab is billed by the hour, so forgetting it costs almost nothing: the rows and the archived events cost fractions of a cent a month. Still run \`cleanup.sh\`: the sweep reports anything tagged project=kiranaloop and buckets named kl-*, and later labs expect a clean account. At KiranaLoop's scale the same lines matter. 1.2 million \`OrderPlaced\` events a month cost {{cost:eventbridge.events.million * 1.2}} to publish, about {{cost:eventbridge.archive.gb * 1.2 + eventbridge.archive.gbmonth * 1.2}} to archive for a month at 1 KB each, and about 10.8 million SQS requests across the three queues (send, receive and delete each), {{cost:sqs.standard.million * 9.8}} after the free million, less with batching. Firehose bills each record as at least 5 KB, so one row per record costs {{cost:firehose.gb * 5.72}} a month; joining ten rows into one record (still under 5 KB) cuts that to {{cost:firehose.gb * 0.572}}. A replay of the whole month to one rule bills all 1.2 million events again, {{cost:eventbridge.events.million * 1.2}}, which is another reason to replay narrow windows to one rule.`
    },
    reflection: `The data lake now holds ORD-2026-000187 twice (the publisher's retry, with a new event ID) and ORD-2026-000188 twice (the replay, with \`replayName\`). How should the analytics team's daily order count de-duplicate both, and on which key? Then the harder case: suppose the inventory consumer, not analytics, had a bug that counted only the first item of every order for three days. Its claims would make it skip every replayed order. How would you reprocess those days: delete the claims for the window first, include a processing version in the claim key, or correct the figures another way, and what could go wrong with each?`,
    folder: 'labs/m09-events'
  }
});
