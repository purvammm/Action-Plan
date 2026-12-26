/* Lesson 7.8: capacity modes (on-demand with a maximum, provisioned with auto scaling, switching rules), read and
   write unit maths for one KiranaLoop order, warm throughput, TTL, DynamoDB Streams with the low-stock consumer and
   the outbox, TransactWriteItems with cancellation reasons and client tokens, batch operations. Task m07c. */
COURSE.addLessons('m07', [{
  id: 'm07-l8',
  num: '7.8',
  title: 'Capacity modes, TTL, Streams and transactions',
  minutes: 60,
  label: 'Core',
  prereqs: ['m07-l5', 'm07-l6', 'm07-l7'],
  exam: ['3.3', '4.3', '2.1'],
  simple: `DynamoDB counts every read and write in units, and you either pay per request (on-demand) or rent a number of units per hour (provisioned). Time to Live deletes items when their expiry time has passed, Streams hand every change to other programs, and a transaction changes several items together or not at all. Together they let KiranaLoop place an order, reduce stock and record the request in one step, then tell the rest of the system about it.`,
  analogy: {
    text: `A kirana store can pay a delivery company per parcel (on-demand) or hire two delivery boys for the month (provisioned): per parcel is dearer, but the hired boys are paid even on quiet days and cannot cope when Diwali orders arrive all at once. TTL is the "use by" sticker that tells the cleaner what to throw out on the next round. The stream is the carbon copy of every bill, read by the person who reorders stock. A transaction is the shopkeeper who writes the bill, takes the goods off the shelf and stamps the ledger in one movement, or does none of it.`,
    limit: `A cleaner who sees an expired sticker removes the item today; DynamoDB may take days, and until then the "expired" item is still on the shelf for anyone who asks for it.`
  },
  how: [
    `### Units: what DynamoDB counts
DynamoDB measures throughput and cost in units. A **read unit** covers up to 4 KB: a strongly consistent read costs 1, an eventually consistent read 0.5 and a transactional read 2 ({{lesson:m07-l5}}). A **write unit** covers up to 1 KB: a normal write costs 1 and a transactional write 2, because DynamoDB prepares and then commits each item. Sizes round up per item, a Query adds up the items it reads before rounding, and every global secondary index that gains, changes or loses an entry pays its own write units (a key change is a delete plus a put). In on-demand mode the units are called **request units** (RRU and WRU) and billed per million; in provisioned mode they are **capacity units** ({{term:RCU}} and {{term:WCU}}) that you rent per hour.

Capacity planning therefore starts from what one business event costs, not from item counts:`,
    { type: 'table', caption: 'One KiranaLoop order in DynamoDB units (items up to 1 KB to write, 4 KB to read)', head: ['When', 'Operation', 'Units'], rows: [
      ['Checkout checks three products', '`BatchGetItem` of 3 stock items, eventually consistent', '1.5 read'],
      ['Place the order', '`TransactWriteItems`: the order, 3 stock decrements and the idempotency record, 5 items × 2', '10 write'],
      ['Make the order findable by ID', 'GSI1 gains one entry (index writes are never doubled)', '1 write'],
      ['Store owner watches the status 4 times', '`Query` on GSI1, 4 × 0.5', '2 read'],
      ['Order history page', 'One `Query` of about 8 KB, 2 × 0.5', '1 read'],
      ['PACKED, OUT_FOR_DELIVERY, DELIVERED', '3 × `UpdateItem`, each 1 on the table and 1 on GSI1 (a projected attribute changes)', '6 write'],
      ['**Total per order**', '', '**17 write, 4.5 read**']
    ] },
    `### Two capacity modes
With the {{term:on-demand capacity mode}} (\`PAY_PER_REQUEST\`, the default and the mode AWS recommends) you pay for each request and DynamoDB finds the capacity. With the {{term:provisioned capacity mode}} you decide how many units the table has each hour and pay for them whether they are used or not, usually letting Application Auto Scaling adjust the number.`,
    { type: 'table', caption: 'On-demand versus provisioned (ap-south-1 prices)', head: ['', 'On-demand', 'Provisioned'], rows: [
      ['You pay for', 'Every request: {{price:ddb.ondemand.wru.million}} per million write request units, {{price:ddb.ondemand.rru.million}} per million read request units', 'Capacity per hour, used or not: {{price:ddb.wcu.hour}} per WCU, {{price:ddb.rcu.hour}} per RCU; the first 25 of each are always free'],
      ['How it scales', 'Instantly to double the previous peak; a new table serves 4,000 writes and 12,000 reads a second at once. Going beyond double within 30 minutes can throttle', 'Target tracking auto scaling (target 20–90%, AWS recommends 70%) acts after 2 minutes above the target and scales in after 15 data points below; the update itself takes several minutes. {{term:burst capacity}} saves up to 300 seconds of unused units for short spikes'],
      ['Limits', 'Default quota of 40,000 read and 40,000 write units a second per table; an optional maximum per table and GSI (best effort) caps cost', 'The same per-table quota and 80,000 per account; capacity decreases: 4 at any time, then 1 more each hour (27 a day)'],
      ['Commitments', 'None', 'Reserved capacity: 1 year, or 3 years in some Regions, in blocks of 100 units, Standard table class only'],
      ['Fits', 'New, spiky or unknown traffic; tables that sit idle', 'Steady, predictable traffic that someone watches']
    ] },
    `You can switch a table from provisioned to on-demand **up to four times in a rolling 24 hours**, and from on-demand to provisioned at any time; a switch takes several minutes, and the AWS CLI keeps the auto scaling settings while the console deletes them. Neither mode changes the partition limits of 3,000 read and 1,000 write units a second per partition: a hot key throttles in both.

### Warm throughput
Every table and GSI reports a {{term:warm throughput}}: the reads and writes a second it can serve at once, free and visible in \`DescribeTable\`. A new on-demand table starts at 12,000 reads and 4,000 writes; the values grow with use and never shrink. Before a planned peak above them, such as a launch at 50 times the usual rate, you **pre-warm** with \`update-table --warm-throughput\`. That is a one-time fee of one RCU-hour or WCU-hour per unit added ({{price:ddb.wcu.hour}} per write unit), and the new values cannot be lowered. KiranaLoop's busiest sale hour needs about 680 write units a second, far below 4,000, so it does not pre-warm. Its real risk is auto scaling lag, as the model shows.`,
    {
      type: 'example',
      title: 'A festival month in units: on-demand, provisioned, and the sale opening',
      intro: `KiranaLoop's month has normal traffic (0.1 orders a second at night, 0.8 in shop hours, 2 in the evening rush) and a four-day festival sale at 20 times normal, as in {{lesson:m01-l1}}. The program counts the units DynamoDB bills in each mode, then replays 09:00 on the first sale day for a provisioned table that has only auto scaling. It prints quantities only; the table after it turns them into money with the course's verified ap-south-1 prices.`,
      tabs: [
        { label: 'Python', lang: 'python', code: `"""Billable DynamoDB units for kl-orders: a normal month, and a month with a four-day festival sale."""
import math

HOURS = 30 * 24
SALE_DAYS = range(24, 28)        # days 25 to 28 of the month run at 20 times normal traffic
TARGET = 0.70                    # auto scaling target utilisation
MIN_UNITS = 5                    # auto scaling minimum capacity
FLOOR = {"W": 1000, "R": 300}    # scheduled minimum during shop hours on sale days

# Units one order consumes in its life, from the table above (the examples below measure the transaction)
UNITS = {"W": 10 + 1 + 6,        # transaction (5 items x 2) + GSI1 entry + 3 status updates
         "R": 1.5 + 2.0 + 1.0}   # stock check + 4 status reads + order history


def orders_per_second(hour, sale):
    day, hod = divmod(hour, 24)
    rate = 2.0 if 19 <= hod < 22 else 0.8 if 9 <= hod < 22 else 0.1   # evening rush, shop hours, night
    return rate * (20 if sale and day in SALE_DAYS else 1)


def capacity_hours(sale, kind, floor=False):
    total = 0
    for h in range(HOURS):
        units = max(MIN_UNITS, math.ceil(orders_per_second(h, sale) * UNITS[kind] / TARGET))
        if floor and sale and h // 24 in SALE_DAYS and 9 <= h % 24 < 22:
            units = max(units, FLOOR[kind])
        total += units
    return total


print(f"Per order: {UNITS['W']} write units, {UNITS['R']} read units")
for name, sale in (("Normal month", False), ("Festival month", True)):
    orders = sum(orders_per_second(h, sale) * 3600 for h in range(HOURS))
    peak = {k: max(math.ceil(orders_per_second(h, sale) * UNITS[k] / TARGET) for h in range(HOURS)) for k in "WR"}
    print(f"\\n{name}: {orders:,.0f} orders")
    print(f"  on-demand                {orders * UNITS['W'] / 1e6:8.2f} M WRU {orders * UNITS['R'] / 1e6:7.2f} M RRU")
    print(f"  provisioned, scaling     {capacity_hours(sale, 'W'):8,} WCU-h {capacity_hours(sale, 'R'):7,} RCU-h")
    if sale:
        print(f"  + scheduled sale floor   {capacity_hours(sale, 'W', True):8,} WCU-h {capacity_hours(sale, 'R', True):7,} RCU-h")
    print(f"  provisioned for the peak {peak['W'] * HOURS:8,} WCU-h {peak['R'] * HOURS:7,} RCU-h"
          f"  ({peak['W']} WCU and {peak['R']} RCU all month)")

# 09:00 on day 25, provisioned with auto scaling only: demand jumps from the night rate to shop hours
need = orders_per_second(24 * 24 + 9, True) * UNITS["W"]
before = orders_per_second(24 * 24 + 8, True) * UNITS["W"]
cap = math.ceil(before / TARGET)
burst = 300 * (cap - before)     # burst capacity: up to 5 minutes of unused capacity
throttled, minute = 0.0, 0
print(f"\\nSale opens at 09:00: {need:.0f} write units a second needed, {cap} WCU provisioned")
while cap < need:
    for _ in range(5):           # assumption: about 5 minutes from breach to new capacity (alarm + UpdateTable)
        short = (need - cap) * 60
        used = min(burst, short)
        burst -= used
        throttled += short - used
        minute += 1
    cap = math.ceil(cap / TARGET)  # throttled writes are not consumed, so each step sees at most 100% of cap
    print(f"  after {minute:2} minutes: {cap} WCU")
print(f"  {throttled:,.0f} write units throttled: the writes of about {throttled / UNITS['W']:,.0f} orders")
print(f"With the scheduled floor: {FLOOR['W']} WCU at 09:00, nothing throttled")
print(f"On-demand: {need:.0f} is far below the 4,000 write units a new table serves at once, nothing throttled")`, run: { id: 'm07-l8-capacity', env: 'python' } }
      ],
      after: `The same months in ap-south-1 money:

| Month | On-demand | Provisioned, auto scaling only | Auto scaling and a scheduled sale floor | Provisioned for the peak all month |
| --- | --- | --- | --- | --- |
| Normal | {{cost:ddb.ondemand.wru.million * 27.72 + ddb.ondemand.rru.million * 7.34}} | {{cost:ddb.wcu.hour * 12060 + ddb.rcu.hour * 4620}} | not needed | {{cost:ddb.wcu.hour * 35280 + ddb.rcu.hour * 9360}} |
| Festival | {{cost:ddb.ondemand.wru.million * 97.96 + ddb.ondemand.rru.million * 25.93}} | {{cost:ddb.wcu.hour * 39832 + ddb.rcu.hour * 11792}}, with about 25 minutes of throttling when the sale opens | {{cost:ddb.wcu.hour * 64608 + ddb.rcu.hour * 20176}} | {{cost:ddb.wcu.hour * 699840 + ddb.rcu.hour * 185760}} |

What to notice:

- **Provisioned is cheaper per unit when it is busy.** One WCU-hour absorbs 3,600 writes, so at 100% use a provisioned write costs {{cost:ddb.wcu.hour / 3600 * 1000000}} per million against {{price:ddb.ondemand.wru.million}} on demand. With the prices checked on 23 December 2026, provisioned wins once you keep it more than about 29% busy on average.
- **Auto scaling follows hours, not steps.** Throttled requests are not counted as consumed, so each scaling step can raise capacity by only about 1 / 0.7 = 1.4 times, and the model needs five steps to climb from 49 to 293 WCU. This is a simplification: the five minutes per step combine the documented two-minute alarm with the "several minutes" an update takes.
- **A schedule fixes the opening, if someone remembers every sale.** On-demand needs nothing and costs {{cost:ddb.ondemand.wru.million * 97.96 + ddb.ondemand.rru.million * 25.93 - ddb.wcu.hour * 64608 - ddb.rcu.hour * 20176}} more in the festival month. Sizing for the peak all month is the expensive mistake.
- **Left out:** the always-free 25 WCU and 25 RCU of provisioned capacity (about 18,600 unit-hours each a month, which would cover the whole normal month), storage at {{price:ddb.storage.gbmonth}}, and the few writes of the low-stock consumer.

KiranaLoop's decision: **on-demand**, with a maximum of 4,000 read and 2,000 write request units a second as a cost guard rail. It revisits provisioned capacity, with a schedule and reserved capacity for the base, when traffic is steady and the saving pays for the operational work.`
    },
    `### Time to Live
{{term:DynamoDB TTL}} deletes items whose expiry time has passed, without consuming write units ([how TTL works](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html)). You turn it on per table and name one attribute; each item keeps its expiry there as a **Number of Unix epoch seconds** (a string, or a time more than five years in the past, is ignored).

- **Deletion is lazy.** Expired items are typically deleted within a few days, and until then reads still return them. Filter them out (\`expiresAt > :now\`) or check in code; TTL must never decide business timing.
- **Deletions are visible.** Each one reaches the stream as a \`REMOVE\` record whose \`userIdentity\` is type \`Service\`, principal \`dynamodb.amazonaws.com\`, and leaves every index like any delete.
- **Set-up is slow and strict.** Enabling takes about an hour; \`UpdateTimeToLive\` is not idempotent (a second call within an hour, or when TTL is already on, fails with \`ValidationException\`); a restored table comes back without TTL.

KiranaLoop sets \`expiresAt\` on idempotency records (24 hours, the window of the order API's \`Idempotency-Key\` in Module 8) and on delivery-slot holds (\`SK = SLOTHOLD#2026-12-24#16:00-18:00\`, 15 minutes at checkout). The checkout treats a hold as free once \`expiresAt\` has passed; TTL only tidies up.

### Streams
A {{term:DynamoDB Streams}} stream is the table's change log: every item change (insert, update or delete) becomes a stream record, kept for **24 hours**. The view type decides what a record holds: \`KEYS_ONLY\`, \`NEW_IMAGE\`, \`OLD_IMAGE\` or \`NEW_AND_OLD_IMAGES\`. Each change appears **exactly once**, and the records of one item arrive in the order of its changes (there is no order across items). Design for at most two readers per shard, one for a global table. Usually a Lambda event source mapping reads the stream: it polls the shards, passes batches to a function, retries failures and filters records, and its reads are not charged.

kl-orders streams \`NEW_AND_OLD_IMAGES\` to two consumers:

- The **low-stock consumer** reads stock records. When \`qty\` crosses below \`reorderLevel\` (old image at or above it, new image below), it sets \`GSI2PK = LOWSTOCK#<store>\`, so the item appears in the {{term:sparse index}} GSI2 and on the distributor's reorder screen; when a delivery lifts \`qty\` again, it removes the attribute.
- The **outbox publisher** turns each new order item into an \`OrderPlaced\` event on \`kl-orders-bus\`. The stream holds only committed changes, so the event is sent if and only if the order exists: a {{term:transactional outbox}} without an outbox table (Module 9 builds it with EventBridge Pipes).

Both consumers must be idempotent: a failed batch is retried, so a record stored once can be processed twice. When you need records for up to a year or more readers, Kinesis Data Streams for DynamoDB is the alternative, with occasional duplicates.`,
    { type: 'diagram', id: 'm07-l8-d1', title: 'kl-orders and the programs around it', desc: 'The order API, the Lambda function kl-place-order, writes to the kl-orders table in ap-south-1 with one TransactWriteItems call per order. The table runs in on-demand mode with a maximum of 2,000 write request units a second. The TTL process inside DynamoDB deletes expired idempotency records and delivery-slot holds at no write cost. Every committed change, including TTL deletions, goes to the table\'s stream, which keeps records for 24 hours with new and old images. Two Lambda consumers read the stream. The low-stock consumer sets the GSI2 keys on a stock item when its quantity falls below the reorder level, which adds the item to the sparse GSI2 index. The outbox publisher sends an OrderPlaced event for every new order to the EventBridge bus kl-orders-bus, which Module 9 builds.', w: 5, h: 3,
      groups: [
        { label: 'DynamoDB · ap-south-1', from: [1, 0], to: [2, 2], kind: 'region' }
      ],
      nodes: [
        { id: 'api', label: 'Order API', sub: 'kl-place-order', icon: 'function', at: [0, 1] },
        { id: 'table', label: 'kl-orders', sub: 'on-demand, max 2,000 WRU/s', icon: 'table', at: [1, 1], tone: 'accent' },
        { id: 'ttl', label: 'TTL process', sub: 'expired keys and holds', icon: 'alarm', at: [1, 2], tone: 'muted' },
        { id: 'gsi2', label: 'GSI2 (sparse)', sub: 'LOWSTOCK#<store>', icon: 'table', at: [1, 0] },
        { id: 'stream', label: 'Stream', sub: '24 h, NEW_AND_OLD_IMAGES', icon: 'stream', at: [2, 1] },
        { id: 'low', label: 'Low-stock consumer', sub: 'stock records only', icon: 'function', at: [3, 0] },
        { id: 'outbox', label: 'Outbox publisher', sub: 'new order items', icon: 'pipeline', at: [3, 2] },
        { id: 'bus', label: 'kl-orders-bus', sub: 'OrderPlaced (Module 9)', icon: 'bus', at: [4, 2] }
      ],
      edges: [
        { from: 'api', to: 'table', label: 'TransactWriteItems' },
        { from: 'ttl', to: 'table', label: 'free deletes', style: 'dashed' },
        { from: 'table', to: 'stream', label: 'every change' },
        { from: 'stream', to: 'low', label: 'MODIFY stock' },
        { from: 'stream', to: 'outbox', label: 'INSERT order' },
        { from: 'low', to: 'gsi2', label: 'SET GSI2PK', style: 'dashed' },
        { from: 'outbox', to: 'bus', label: 'PutEvents' }
      ] },
    `### Transactions
\`TransactWriteItems\` applies up to **100 actions** (\`Put\`, \`Update\`, \`Delete\`, \`ConditionCheck\`) to up to 100 distinct items in tables of one account and Region, all or nothing; the request can be up to 4 MB. \`TransactGetItems\` reads up to 100 items as one consistent snapshot. A {{term:DynamoDB transaction}} is serialisable against other writes, costs two units per item even when it is cancelled, cannot name the same item twice, and cannot target an index.

If any condition fails, nothing is written and DynamoDB returns \`TransactionCanceledException\` with **one cancellation reason per action, in request order**: \`None\` for actions that would have succeeded, \`ConditionalCheckFailed\`, \`TransactionConflict\` (another request was changing the item) and a few others. With \`ReturnValuesOnConditionCheckFailure=ALL_OLD\`, a failed action's reason carries the item as it is now, so the API can answer "only 30 bags left" without another read. The SDK does not retry a cancelled transaction: a conflict is worth a retry with backoff, a failed condition is an answer.

A **client request token** makes the call idempotent for 10 minutes. The same request with the same token returns success without applying anything again; the same token with any changed parameter fails with \`IdempotentParameterMismatchException\`. For the 24-hour window of the order API, the transaction also writes KiranaLoop's own idempotency record. In a global table, a transaction is atomic only in the Region that ran it ({{lesson:m07-l9}}).`,
    { type: 'diagram', kind: 'sequence', id: 'm07-l8-d2', title: 'Placing ORD-2026-000187 in one transaction', desc: 'The store owner\'s app sends POST /orders with the Idempotency-Key chk-5b0e7c1a-0042-17 to the order API. The API sends one TransactWriteItems call to kl-orders with the client token ord-187-attempt-1: put the order if it does not exist, reduce the stock of each of the three products only if enough is left, and put the idempotency record if it does not exist. DynamoDB prepares and commits all five items, two write units each, or none of them. It answers with success, or with TransactionCanceledException and one reason per action. The API returns 201 Created. When the phone times out and retries, the API sends the identical request with the same token within 10 minutes; DynamoDB returns success without writing anything again, and the app receives the same order.', actors: ['Store app', 'Order API', 'kl-orders'], steps: [
      { from: 0, to: 1, label: 'POST /orders (Idempotency-Key chk-5b0e7c1a-0042-17)' },
      { from: 1, to: 2, label: 'TransactWriteItems, token ord-187-attempt-1: order if absent, 3 × stock if qty >= n, key if absent' },
      { note: 'prepare and commit: 2 write units per item, also when cancelled', at: 2 },
      { from: 2, to: 1, label: 'success, or TransactionCanceledException with one reason per action', style: 'dashed' },
      { from: 1, to: 0, label: '201 Created ORD-2026-000187', style: 'dashed' },
      { from: 0, to: 1, label: 'retry after a timeout (same key)' },
      { from: 1, to: 2, label: 'identical request, same token, within 10 minutes' },
      { from: 2, to: 1, label: 'success, nothing applied again', style: 'dashed' },
      { from: 1, to: 0, label: '201 Created, the same order', style: 'dashed' }
    ] },
    `### Batch operations
\`BatchWriteItem\` sends up to **25** put or delete requests (at most 16 MB, items up to 400 KB) in one call, and \`BatchGetItem\` reads up to **100** keys (16 MB, eventually consistent unless you ask). They save round trips, not units, and they are not transactions: each write is atomic on its own, conditions and updates are not allowed, and DynamoDB rejects the whole batch for more than 25 requests or two requests for the same key. Anything throttled comes back in \`UnprocessedItems\` or \`UnprocessedKeys\`. Resend those with exponential backoff yourself, because the SDK's automatic retries cover failed calls, not unprocessed items. To load files, bulk put items (generally available since 5 November 2026) writes S3 objects into an existing table without using its capacity, and import from S3 creates a new table ({{lesson:m07-l9}}).`
  ],
  examples: [
    {
      title: 'Capacity settings: an on-demand ceiling, warm throughput and auto scaling',
      intro: `Real output from AWS Emulator. The commands create \`kl-orders\` in on-demand mode with a maximum throughput, a stream and the two GSIs, then create a provisioned twin and attach target tracking, a scheduled action for the sale and a clean-up. Predict first: what warm throughput does a brand-new on-demand table report, and how many CloudWatch alarms does one target tracking policy create?`,
      tabs: [
        { label: 'gsis.json', lang: 'json', file: 'gsis.json', code: `[
  { "IndexName": "GSI1",
    "KeySchema": [ { "AttributeName": "GSI1PK", "KeyType": "HASH" }, { "AttributeName": "GSI1SK", "KeyType": "RANGE" } ],
    "Projection": { "ProjectionType": "ALL" } },
  { "IndexName": "GSI2",
    "KeySchema": [ { "AttributeName": "GSI2PK", "KeyType": "HASH" }, { "AttributeName": "GSI2SK", "KeyType": "RANGE" } ],
    "Projection": { "ProjectionType": "INCLUDE", "NonKeyAttributes": [ "productName", "qty", "reorderLevel" ] } }
]` },
        { label: 'AWS CLI', lang: 'bash', code: `# kl-orders on demand, with a cost ceiling, a stream for its consumers and the two GSIs
aws dynamodb create-table --table-name kl-orders \\
  --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \\
    AttributeName=GSI1PK,AttributeType=S AttributeName=GSI1SK,AttributeType=S \\
    AttributeName=GSI2PK,AttributeType=S AttributeName=GSI2SK,AttributeType=S \\
  --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE \\
  --global-secondary-indexes file://gsis.json \\
  --billing-mode PAY_PER_REQUEST \\
  --on-demand-throughput MaxReadRequestUnits=4000,MaxWriteRequestUnits=2000 \\
  --stream-specification StreamEnabled=true,StreamViewType=NEW_AND_OLD_IMAGES \\
  --tags Key=project,Value=kiranaloop Key=owner,Value=purvam \\
  --query TableDescription.TableStatus --output text
aws dynamodb wait table-exists --table-name kl-orders
aws dynamodb describe-table --table-name kl-orders \\
  --query 'Table.{Mode:BillingModeSummary.BillingMode,Max:OnDemandThroughput,Warm:WarmThroughput,Stream:StreamSpecification.StreamViewType}'

# A provisioned twin with auto scaling, to see what Application Auto Scaling creates
aws dynamodb create-table --table-name kl-orders-provisioned \\
  --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \\
  --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE \\
  --billing-mode PROVISIONED --provisioned-throughput ReadCapacityUnits=5,WriteCapacityUnits=50 \\
  --query TableDescription.TableStatus --output text
aws dynamodb wait table-exists --table-name kl-orders-provisioned
aws application-autoscaling register-scalable-target --service-namespace dynamodb \\
  --resource-id table/kl-orders-provisioned --scalable-dimension dynamodb:table:WriteCapacityUnits \\
  --min-capacity 50 --max-capacity 1000 --query ScalableTargetARN --output text
aws application-autoscaling put-scaling-policy --service-namespace dynamodb \\
  --resource-id table/kl-orders-provisioned --scalable-dimension dynamodb:table:WriteCapacityUnits \\
  --policy-name kl-orders-wcu-70 --policy-type TargetTrackingScaling \\
  --target-tracking-scaling-policy-configuration '{"TargetValue":70.0,"PredefinedMetricSpecification":{"PredefinedMetricType":"DynamoDBWriteCapacityUtilization"}}' \\
  --query 'length(Alarms)'
aws cloudwatch describe-alarms \\
  --query 'MetricAlarms[].[MetricName,ComparisonOperator,Threshold,EvaluationPeriods]' --output table

# Raise the floor before the sale opens: 08:45 IST on 25 December 2026
aws application-autoscaling put-scheduled-action --service-namespace dynamodb \\
  --resource-id table/kl-orders-provisioned --scalable-dimension dynamodb:table:WriteCapacityUnits \\
  --scheduled-action-name kl-sale-floor --schedule 'cron(45 8 25 12 ? 2026)' --timezone Asia/Kolkata \\
  --scalable-target-action MinCapacity=1000,MaxCapacity=2000
aws application-autoscaling describe-scheduled-actions --service-namespace dynamodb \\
  --query 'ScheduledActions[].[ScheduledActionName,Schedule,Timezone,ScalableTargetAction.MinCapacity]' --output text

# Deleting a table leaves its scaling target, policy and alarms behind, so remove them first
aws application-autoscaling deregister-scalable-target --service-namespace dynamodb \\
  --resource-id table/kl-orders-provisioned --scalable-dimension dynamodb:table:WriteCapacityUnits
aws cloudwatch describe-alarms --query 'length(MetricAlarms)'
aws dynamodb delete-table --table-name kl-orders-provisioned --query TableDescription.TableStatus --output text`, run: { id: 'm07-l8-capacity-cli', env: 'emulator', transcript: true, timeout: 300 } }
      ],
      after: `What to notice:

- The new on-demand table reports a warm throughput of **12,000 reads and 4,000 writes** a second, the documented starting point, and keeps the maximum of 4,000 reads and 2,000 writes. The maximum is a target, not a hard ceiling: burst capacity can briefly exceed it.
- One target tracking policy created **four alarms**. The high alarm sums one minute of \`ConsumedWriteCapacityUnits\` and fires above 2,100 (70% of 50 WCU × 60 seconds) after 2 data points; the low alarm needs 15. That asymmetry is why scale-out takes minutes and scale-in takes a quarter of an hour.
- The scheduled action raises the minimum to 1,000 WCU at 08:45 IST on the first sale day, before the 09:00 jump that the model showed.
- Deregistering the scalable target also removed its policy and the policy's alarms (the alarm count is 0), and with them the scheduled action. On AWS, deleting only the table leaves all of these behind.
- AWS Emulator never throttles and does not enforce the four-switches-a-day limit, so the capacity behaviour itself comes from the model above, not from this output.`
    },
    {
      title: 'One order, one transaction: TTL, cancellation reasons and the stream',
      intro: `Real output from AWS Emulator, on the same \`kl-orders\` table. The first tab seeds Sharma Kirana Stores (\`ST-PUN-0042\`) with three stock items and two delivery-slot holds and turns TTL on. The Java tab (AWS SDK for Java 2.x) places \`ORD-2026-000187\` in one transaction and then tries four ways to break it. The last tab reads the stream as the low-stock consumer would and does its one write. Predict: how many write units does the five-item transaction cost, and which action of the oversell attempt fails?`,
      tabs: [
        { label: 'seed.json', lang: 'json', file: 'seed.json', code: `{
  "kl-orders": [
    { "PutRequest": { "Item": { "PK": { "S": "STORE#ST-PUN-0042" }, "SK": { "S": "PROFILE" },
        "storeName": { "S": "Sharma Kirana Stores" }, "city": { "S": "Pune" } } } },
    { "PutRequest": { "Item": { "PK": { "S": "STORE#ST-PUN-0042" }, "SK": { "S": "STOCK#PR-ATTA-5KG" },
        "productName": { "S": "Whole wheat atta, 5 kg" }, "qty": { "N": "34" }, "reorderLevel": { "N": "12" } } } },
    { "PutRequest": { "Item": { "PK": { "S": "STORE#ST-PUN-0042" }, "SK": { "S": "STOCK#PR-TOOR-1KG" },
        "productName": { "S": "Toor dal, 1 kg" }, "qty": { "N": "18" }, "reorderLevel": { "N": "15" } } } },
    { "PutRequest": { "Item": { "PK": { "S": "STORE#ST-PUN-0042" }, "SK": { "S": "STOCK#PR-OIL-1L" },
        "productName": { "S": "Sunflower oil, 1 litre" }, "qty": { "N": "25" }, "reorderLevel": { "N": "20" } } } }
  ]
}` },
        { label: 'Seed and TTL (AWS CLI)', lang: 'bash', code: `# Batch write: four items in one call; anything throttled would come back in UnprocessedItems
aws dynamodb batch-write-item --request-items file://seed.json --return-consumed-capacity TOTAL
# More than 25 requests in one call is rejected as a whole
python3 -c 'import json; print(json.dumps({"kl-orders": [{"PutRequest": {"Item": {"PK": {"S": "STORE#ST-PUN-%04d" % i}, "SK": {"S": "PROFILE"}}}} for i in range(26)]}))' > too-many.json
aws dynamodb batch-write-item --request-items file://too-many.json 2>&1 | grep -o 'Member must have length less than or equal to 25'

# Two delivery-slot holds: one expired 10 minutes ago, one valid for 15 more minutes
NOW=$(date +%s)
hold() { printf '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"SLOTHOLD#2026-12-24#%s"},"orderId":{"S":"%s"},"expiresAt":{"N":"%d"}}' "$1" "$2" "$3"; }
aws dynamodb put-item --table-name kl-orders --item "$(hold 07:00-09:00 ORD-2026-000186 $((NOW - 600)))"
aws dynamodb put-item --table-name kl-orders --item "$(hold 16:00-18:00 ORD-2026-000187 $((NOW + 900)))"
# Reads return expired items until TTL deletes them, so filter on the TTL attribute yourself
aws dynamodb query --table-name kl-orders \\
  --key-condition-expression 'PK = :pk AND begins_with(SK, :hold)' --filter-expression 'expiresAt > :now' \\
  --expression-attribute-values "{\\":pk\\":{\\"S\\":\\"STORE#ST-PUN-0042\\"},\\":hold\\":{\\"S\\":\\"SLOTHOLD#\\"},\\":now\\":{\\"N\\":\\"$NOW\\"}}" \\
  --query '{Returned:Count,Read:ScannedCount,Holds:Items[].SK.S}'

aws dynamodb update-time-to-live --table-name kl-orders --time-to-live-specification Enabled=true,AttributeName=expiresAt
aws dynamodb update-time-to-live --table-name kl-orders --time-to-live-specification Enabled=true,AttributeName=expiresAt
aws dynamodb describe-time-to-live --table-name kl-orders`, run: { id: 'm07-l8-ttl-cli', env: 'emulator', transcript: true } },
        { label: 'PlaceOrder.java', lang: 'java', code: `import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;
import software.amazon.awssdk.services.dynamodb.model.CancellationReason;
import software.amazon.awssdk.services.dynamodb.model.ConsumedCapacity;
import software.amazon.awssdk.services.dynamodb.model.IdempotentParameterMismatchException;
import software.amazon.awssdk.services.dynamodb.model.ReturnConsumedCapacity;
import software.amazon.awssdk.services.dynamodb.model.ReturnValuesOnConditionCheckFailure;
import software.amazon.awssdk.services.dynamodb.model.TransactWriteItem;
import software.amazon.awssdk.services.dynamodb.model.TransactionCanceledException;

/** Places a KiranaLoop order in one transaction: the order, every stock decrement and the idempotency record. */
public class PlaceOrder {
  static final String TABLE = "kl-orders";
  static final String STORE = "ST-PUN-0042";
  static final DynamoDbClient DDB = DynamoDbClient.create();

  record Line(String productId, int qty, int priceInr) {}
  record Checkout(String orderId, String idempotencyKey, List<TransactWriteItem> actions, List<String> labels) {}

  public static void main(String[] args) {
    var lines = List.of(new Line("PR-ATTA-5KG", 4, 265), new Line("PR-TOOR-1KG", 5, 165), new Line("PR-OIL-1L", 2, 155));
    var first = checkout("ORD-2026-000187", lines, "chk-5b0e7c1a-0042-17", "2026-12-23T18:42:10+05:30");
    submit(first, "ord-187-attempt-1");
    // The phone timed out, so the SDK resends exactly the same request with the same client token
    submit(first, "ord-187-attempt-1");
    // A buggy retry rebuilds the request (a new placedAt) but reuses the token
    submit(checkout("ORD-2026-000187", lines, "chk-5b0e7c1a-0042-17", "2026-12-23T18:42:41+05:30"), "ord-187-attempt-1");
    // Another checkout wants 40 bags of atta; only 30 are left
    submit(checkout("ORD-2026-000188", List.of(new Line("PR-ATTA-5KG", 40, 265)), "chk-9d41aa03-0042-18",
        "2026-12-23T18:44:02+05:30"), "ord-188-attempt-1");
    // The first checkout replayed 15 minutes later: the client token has expired, the Idempotency-Key has not
    submit(checkout("ORD-2026-000187", lines, "chk-5b0e7c1a-0042-17", "2026-12-23T18:57:12+05:30"), "ord-187-attempt-2");

    var left = new StringBuilder("Stock left at " + STORE + ":");
    for (Line l : lines) {
      var item = DDB.getItem(b -> b.tableName(TABLE).consistentRead(true).key(key("STORE#" + STORE, "STOCK#" + l.productId()))).item();
      left.append(' ').append(l.productId()).append('=').append(item.get("qty").n());
    }
    System.out.println(left);
  }

  /** Builds the transaction once, so that a retry can send exactly the same request. */
  static Checkout checkout(String orderId, List<Line> lines, String idempotencyKey, String placedAt) {
    long expiresAt = System.currentTimeMillis() / 1000 + 24 * 3600;   // TTL attribute: keep the key for 24 hours
    List<TransactWriteItem> actions = new ArrayList<>();
    List<String> labels = new ArrayList<>();

    Map<String, AttributeValue> order = new HashMap<>(key("STORE#" + STORE, "ORDER#2026-12-23#" + orderId));
    order.put("GSI1PK", s("ORDER#" + orderId));
    order.put("GSI1SK", s("ORDER"));
    order.put("orderId", s(orderId));
    order.put("status", s("PLACED"));
    order.put("totalInr", n(lines.stream().mapToInt(l -> l.qty() * l.priceInr()).sum()));
    order.put("placedAt", s(placedAt));
    order.put("lines", AttributeValue.fromL(lines.stream().map(l -> AttributeValue.fromM(Map.of(
        "productId", s(l.productId()), "qty", n(l.qty()), "priceInr", n(l.priceInr())))).toList()));
    actions.add(TransactWriteItem.builder().put(p -> p.tableName(TABLE).item(order)
        .conditionExpression("attribute_not_exists(PK)")).build());
    labels.add("Put order " + orderId);

    for (Line l : lines) {
      actions.add(TransactWriteItem.builder().update(u -> u.tableName(TABLE)
          .key(key("STORE#" + STORE, "STOCK#" + l.productId()))
          .updateExpression("SET qty = qty - :n, updatedAt = :at")
          .conditionExpression("qty >= :n")
          .expressionAttributeValues(Map.of(":n", n(l.qty()), ":at", s(placedAt)))
          .returnValuesOnConditionCheckFailure(ReturnValuesOnConditionCheckFailure.ALL_OLD)).build());
      labels.add("Update stock " + l.productId() + " -" + l.qty());
    }

    actions.add(TransactWriteItem.builder().put(p -> p.tableName(TABLE)
        .item(Map.of("PK", s("IDEMPOTENCY#" + idempotencyKey), "SK", s("REQUEST"),
            "orderId", s(orderId), "expiresAt", n(expiresAt)))
        .conditionExpression("attribute_not_exists(PK)")).build());
    labels.add("Put idempotency key " + idempotencyKey);
    return new Checkout(orderId, idempotencyKey, actions, labels);
  }

  static void submit(Checkout c, String clientToken) {
    try {
      var response = DDB.transactWriteItems(t -> t.transactItems(c.actions()).clientRequestToken(clientToken)
          .returnConsumedCapacity(ReturnConsumedCapacity.INDEXES));
      ConsumedCapacity used = response.consumedCapacity().get(0);
      if (used.writeCapacityUnits() != null) {
        System.out.printf("%s placed (token %s): %d actions, table %.1f write units, GSI1 %.1f%n", c.orderId(), clientToken,
            c.actions().size(), used.table().capacityUnits(), used.globalSecondaryIndexes().get("GSI1").capacityUnits());
      } else {
        System.out.printf("%s retried (token %s): already applied, nothing written, %.1f read units%n", c.orderId(), clientToken,
            used.readCapacityUnits());
      }
    } catch (IdempotentParameterMismatchException e) {
      System.out.printf("%s rejected (token %s): IdempotentParameterMismatch, the same token with a different request%n",
          c.orderId(), clientToken);
    } catch (TransactionCanceledException e) {
      System.out.printf("%s cancelled (token %s), nothing written:%n", c.orderId(), clientToken);
      List<CancellationReason> reasons = e.cancellationReasons();   // one per action, in request order
      for (int i = 0; i < reasons.size(); i++) {
        CancellationReason r = reasons.get(i);
        String detail = r.hasItem() && r.item().containsKey("qty") ? " (qty is " + r.item().get("qty").n() + ")" : "";
        System.out.printf("  [%d] %-44s %s%s%n", i, c.labels().get(i), r.code(), detail);
      }
      if ("ConditionalCheckFailed".equals(reasons.get(reasons.size() - 1).code())) {
        var known = DDB.getItem(b -> b.tableName(TABLE).consistentRead(true)
            .key(key("IDEMPOTENCY#" + c.idempotencyKey(), "REQUEST"))).item();
        System.out.printf("  The Idempotency-Key belongs to %s: return that order, change nothing%n", known.get("orderId").s());
      }
    }
  }

  static Map<String, AttributeValue> key(String pk, String sk) { return Map.of("PK", s(pk), "SK", s(sk)); }
  static AttributeValue s(String v) { return AttributeValue.fromS(v); }
  static AttributeValue n(long v) { return AttributeValue.fromN(Long.toString(v)); }
}`, run: { id: 'm07-l8-java-tx', env: 'java', emulator: true, timeout: 240 } },
        { label: 'Read the stream (AWS CLI)', lang: 'bash', code: `STREAM=$(aws dynamodb describe-table --table-name kl-orders --query Table.LatestStreamArn --output text)
SHARD=$(aws dynamodbstreams describe-stream --stream-arn "$STREAM" --query 'StreamDescription.Shards[0].ShardId' --output text)
ITER=$(aws dynamodbstreams get-shard-iterator --stream-arn "$STREAM" --shard-id "$SHARD" \\
  --shard-iterator-type TRIM_HORIZON --query ShardIterator --output text)
# Event, sort key, old qty, new qty, reorder level (slot holds skipped: TTL deletes them at its own pace)
aws dynamodbstreams get-records --shard-iterator "$ITER" --output text \\
  --query 'Records[?!starts_with(dynamodb.Keys.SK.S, \`"SLOTHOLD#"\`)].[eventName,dynamodb.Keys.SK.S,dynamodb.OldImage.qty.N,dynamodb.NewImage.qty.N,dynamodb.NewImage.reorderLevel.N]'

# The low-stock consumer's write for PR-TOOR-1KG: 13 is below its reorder level of 15
aws dynamodb update-item --table-name kl-orders \\
  --key '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"STOCK#PR-TOOR-1KG"}}' \\
  --update-expression 'SET GSI2PK = :low, GSI2SK = :sk' --condition-expression 'qty < reorderLevel' \\
  --expression-attribute-values '{":low":{"S":"LOWSTOCK#ST-PUN-0042"},":sk":{"S":"STOCK#PR-TOOR-1KG"}}' \\
  --return-consumed-capacity INDEXES --query ConsumedCapacity
aws dynamodb query --table-name kl-orders --index-name GSI2 \\
  --key-condition-expression 'GSI2PK = :low' --expression-attribute-values '{":low":{"S":"LOWSTOCK#ST-PUN-0042"}}' \\
  --query 'Items[].[SK.S,productName.S,qty.N,reorderLevel.N]' --output text`, run: { id: 'm07-l8-stream-cli', env: 'emulator', transcript: true } }
      ],
      after: `What to notice:

- **Batch write:** four items for 4.0 write units and an empty \`UnprocessedItems\`; the 26-request batch was rejected before anything was written.
- **TTL:** the Query read both holds (\`Read: 2\`) and returned only the live one: the filter, not TTL, hid the expired hold. The second \`update-time-to-live\` failed because the call is not idempotent. On AWS, enabling takes about an hour and the expired hold can stay readable for days; AWS Emulator deletes it within seconds.
- **The transaction** cost 10.0 write units on the table (5 items × 2) and 1.0 on GSI1, the figures the capacity model uses.
- **Retries:** the identical request with the same token changed nothing and reported read units; a rebuilt request with the old token was refused (IdempotentParameterMismatch). Build the request once and resend it unchanged.
- **The oversell** of 40 bags failed on action [1] only, and \`ALL_OLD\` returned the current 30. Nothing was written, not even the order. The M7 lab repeats this with 20 concurrent writers.
- **The replay 15 minutes later** failed on [0] and [4]: the order and the Idempotency-Key exist, so the API returns \`ORD-2026-000187\` instead of a second order.
- **The stream** holds every committed change in order for each item, including three stock \`MODIFY\` records with old and new quantities; the refused and cancelled attempts left no record. Toor dal fell from 18 to 13, below 15, so the consumer's conditional update cost 1 unit on the table and 1 on GSI2, and the sparse index now holds exactly that item.
- AWS Emulator reports no capacity for cancelled transactions; on AWS each still consumes two write units per item.`
    }
  ],
  tryIt: [
    { type: 'command', prompt: `\`kl-orders\` stays in on-demand mode. Write the AWS CLI command that sets its maximum throughput to 4,000 read request units and 2,000 write request units a second.`, accept: [
      're:^aws dynamodb update-table (?=.*--table-name kl-orders(\\s|$))(?=.*--on-demand-throughput (MaxReadRequestUnits=4000,MaxWriteRequestUnits=2000|MaxWriteRequestUnits=2000,MaxReadRequestUnits=4000)(\\s|$)).*$'
    ], model: 'aws dynamodb update-table --table-name kl-orders --on-demand-throughput MaxReadRequestUnits=4000,MaxWriteRequestUnits=2000', explain: `\`--on-demand-throughput\` sets the per-table maximum for an on-demand table (GSIs take their own setting in \`--global-secondary-index-updates\`). Requests above it are throttled with ThrottlingException, on a best-effort basis, and \`-1\` removes a limit. The setting exists to bound cost and protect downstream systems: at 2,000 write units a second a runaway loop costs at most {{cost:ddb.ondemand.wru.million * 2000 * 3600 / 1000000}} an hour.` },
    { type: 'widget', widget: 'ddb-modeller', preset: 'kl-orders', prompt: `A distributor's festival restock order has **40 lines**, so the order item grows to **2.5 KB**. In the modeller's **Units for one request** calculator, price the place-order transaction: the order item as a transactional write with one GSI1 entry of the same size (GSI1 projects all attributes), 40 stock decrements of about 200 bytes as transactional writes, and the idempotency record. Is the transaction still allowed?`, model: `The order item: 2.5 KB rounds up to 3 KB, so 3 × 2 = **6 write units**, plus a GSI1 entry of 3 KB that is not doubled, **3 units**: 9. Each stock decrement rounds up to 1 KB: 2 units, so 40 lines cost **80**. The idempotency record costs **2**. Total **91 write units** for 42 items, against 10 for the three-line order; units grow with item size and with every item in the transaction. It is still allowed: 42 actions are under the limit of 100 and far under 4 MB. A 100-line order would need 102 actions and must be split, for example by reserving stock in batches and placing the order last, or redesigned as one stock item per distributor shipment.` },
    { type: 'open', prompt: `Design the **low-stock consumer**: the Lambda function that reads the \`kl-orders\` stream and keeps the sparse GSI2 correct. Write five to seven sentences covering which records it processes, how it decides, what it writes, and what happens when it fails or sees the same record twice.`, checklist: [
      'Processes only stock items (an event filter on the SK prefix STOCK#), MODIFY and INSERT events',
      'Uses the old and new images to detect a crossing: old qty at or above reorderLevel, new qty below (and the reverse for a restock)',
      'Writes GSI2PK and GSI2SK with a condition (qty < reorderLevel), and REMOVEs them with the opposite condition, so a late or repeated record cannot set a wrong state',
      'Is idempotent: processing the same record twice gives the same result',
      'Handles failures with retries, bisecting the batch and an on-failure destination (Module 8), and alarms on the iterator age',
      'Optionally notifies the distributor (an event on kl-orders-bus) only when it actually changed the item'
    ], model: `The event source mapping filters the stream to \`INSERT\` and \`MODIFY\` records whose sort key starts with \`STOCK#\`, so order and idempotency records never invoke the function. For each record it compares the images: old \`qty\` at or above \`reorderLevel\` and new below means "just became low"; the reverse means "restocked". For "low" it runs \`UpdateItem\` with \`SET GSI2PK = LOWSTOCK#<store>, GSI2SK = STOCK#<product>\` and the condition \`qty < reorderLevel\`; for "restocked" it removes both attributes with \`qty >= reorderLevel\`. Because each write checks the item's current state, a repeated or late record does the same thing again or fails its condition harmlessly: the consumer is idempotent, and a \`ConditionalCheckFailedException\` is logged, not retried. Failed batches are retried with bisection, a record that keeps failing goes to an on-failure destination (an SQS queue), and an alarm on \`IteratorAge\` warns before the consumer falls 24 hours behind. Only when its own write succeeds does it publish a \`LowStock\` event for the distributor.` }
  ],
  mistakes: [
    { mistake: `Using TTL to end a delivery-slot hold or an offer "at 18:00 exactly".`, fix: `TTL deletes expired items within a few days and reads return them until then. Put the business rule in conditions and filters (\`expiresAt > :now\`) and let TTL only clean up.` },
    { mistake: `Retrying every \`TransactionCanceledException\` in a loop, or showing users "please try again" for all of them.`, fix: `Read the cancellation reasons, one per action in request order. \`ConditionalCheckFailed\` is an answer (out of stock, already placed); \`TransactionConflict\` can be retried with backoff and jitter. Ask for \`ALL_OLD\` so the reason carries the current item.` },
    { mistake: `Rebuilding the transaction on retry (a fresh timestamp or a new random ID) but sending the old client request token.`, fix: `DynamoDB refuses it with \`IdempotentParameterMismatchException\`. Build the request once and resend it unchanged, and keep your own idempotency record for windows longer than 10 minutes.` },
    { mistake: `Ignoring \`UnprocessedItems\` from \`BatchWriteItem\` because the call returned HTTP 200.`, fix: `A successful batch can still leave items unwritten under throttling. Loop until \`UnprocessedItems\` is empty, with exponential backoff, and count what you resent.` },
    { mistake: `Choosing provisioned capacity with auto scaling for a sale or launch and trusting it to keep up.`, fix: `Auto scaling reacts in minutes, and while requests are throttled it sees at most 100% use, so at a 70% target each step grows capacity only about 1.4 times. Use on-demand (pre-warmed if the peak is above its warm throughput), or raise the minimum with a scheduled action before the event.` }
  ],
  production: `### KiranaLoop's settings
\`kl-orders\` runs on demand with a maximum of 4,000 read and 2,000 write request units a second. The maximum is a guard rail: a retry storm at 2,000 write units a second costs about {{cost:ddb.ondemand.wru.million * 2000 * 3600 / 1000000}} an hour, while without it a bug could reach the default per-table quota of 40,000, about {{cost:ddb.ondemand.wru.million * 40000 * 3600 / 1000000}} an hour. Alarms watch \`ThrottledRequests\` and \`WriteThrottleEvents\`, and CloudWatch Contributor Insights names the keys behind any throttling.

### When to change mode
Move a table to provisioned capacity when its traffic is steady and you can keep it more than about 29% busy; then buy reserved capacity for the base (up to 54% off for one year and 77% for three years where that term is offered, in blocks of 100 units) and schedule the known peaks. Re-check after every big change in traffic, because the cheaper mode changes with the shape of the load, not with its size.

### Streams and transactions in operation
Alarm on the event source mapping's \`IteratorAge\`: a consumer that falls 24 hours behind loses records for good. Filter events at the mapping so each function sees only its record types, and give each consumer a role that can read only that stream and write only the attributes it owns. Keep transactions small: every item costs two units and adds a chance of \`TransactionConflict\`, which during a flash sale shows up first on the stock items of best-sellers. TTL deletes are free, but in a global table each replicated delete is a billed replicated write ({{lesson:m07-l9}}).`,
  deeper: `### Why transactions cost double
DynamoDB runs a transaction in two phases on every item (simplified): a prepare that checks the conditions and claims the items, so that conflicting requests fail, and a commit that applies the changes. Both phases consume units, which is also why a cancelled transaction is not free. Between a transaction and single-item writes (\`PutItem\`, \`UpdateItem\`, \`DeleteItem\`) isolation is serialisable; a \`BatchWriteItem\` as a whole is not isolated, though each of its writes is. The SDK retries \`TransactionInProgressException\` on its own; plan the extra read units those retries use.

### Shards and order
Each open shard belongs to exactly one table partition, and DynamoDB adds shards as it adds partitions. Shards also split under heavy writes, and a child shard must be read only after its parent is finished: that is how the records of one item stay in order. Lambda handles the lineage for you and runs one function instance per shard; raising \`ParallelizationFactor\` (up to 10) processes a shard with several instances while keeping each item's order. The DynamoDB Streams Kinesis Adapter does the same for the Kinesis Client Library; your own \`GetRecords\` loop would have to.

### Warm throughput is not adaptive capacity
Warm throughput is how much the whole table or index can take at once. Adaptive capacity ({{lesson:m07-l5}}) moves that capacity between partitions. A pre-warmed table still throttles a single hot key at 1,000 write units a second.

### Bulk loads
Bulk put items reads DynamoDB JSON or Amazon Ion files from S3 and writes them into an existing table on a separate path, so application traffic keeps its capacity. Each record can carry a condition expression (for example \`attribute_not_exists(PK)\` for insert-only loads), skipped and failed items are listed in a report in S3, and you choose a Standard or Accelerated tier. To create a new table and load it in one step, use import from S3 instead.`,
  interview: {
    answer: `For KiranaLoop's orders table I start on on-demand: traffic is spiky, a festival sale runs at 20 times normal, and on-demand absorbs up to double its previous peak instantly with nothing to schedule. I cap it with a maximum throughput so a bug cannot run up the bill. Provisioned capacity is about 3.5 times cheaper per unit when it stays busy, so I move to it with auto scaling, a schedule for sales and reserved capacity once traffic is steady. Placing an order is one TransactWriteItems: the order with attribute_not_exists, a conditional decrement per stock line and an idempotency record with a 24-hour TTL, all or nothing. A stream then publishes OrderPlaced and maintains the low-stock index.`,
    followups: [
      { q: 'Why not use BatchWriteItem to place the order?', a: 'It is not atomic and takes no conditions: some writes can succeed while others come back unprocessed, so you could store an order without reducing stock or reduce stock past zero. A transaction applies the order and every decrement together, and its conditions stop the oversell.' },
      { q: 'How do you publish the OrderPlaced event reliably?', a: 'Not from the API after the write, because the process can die between the two (the dual-write problem). The stream contains exactly the committed changes, so a consumer of the order INSERT records publishes the event: the stream is the outbox. The consumer must be idempotent, because a failed batch is retried.' }
    ]
  },
  recall: {
    line: 'Read unit 4 KB (strong 1, eventual 0.5, transactional 2), write unit 1 KB (1, transactional 2), plus GSI writes · on-demand: per request, instantly 2× the previous peak, optional maximum · provisioned: per hour, auto scaling acts in minutes, burst 300 s · to on-demand 4× per 24 h · TTL: epoch seconds, deleted within days · Streams: 24 h, exactly once, per-item order · transactions: 100 items, 4 MB, 2 units, reasons in order, token 10 min · batch: 25 writes or 100 reads, resend unprocessed.',
    cards: [
      { front: 'How fast can an on-demand table grow, and how fast can provisioned auto scaling react?', back: 'On-demand serves up to double its previous peak at once (a new table 4,000 writes and 12,000 reads a second); more than double within 30 minutes can throttle. Auto scaling acts after 2 minutes above target and takes several minutes to apply; it scales in after 15 data points below.' },
      { front: 'What does an item whose TTL has passed look like before DynamoDB deletes it?', back: 'Like any other item: reads, queries and scans still return it, typically for up to a few days. Filter on the TTL attribute. When it is deleted, the stream gets a REMOVE record from the service principal dynamodb.amazonaws.com.' },
      { front: 'What is in a TransactionCanceledException?', back: 'One cancellation reason per action, in request order: None, ConditionalCheckFailed, TransactionConflict and others. With ReturnValuesOnConditionCheckFailure=ALL_OLD the failed action\'s reason includes the current item. Nothing was written.' },
      { front: 'Limits of TransactWriteItems, BatchWriteItem and BatchGetItem?', back: 'TransactWriteItems: 100 actions on distinct items, 4 MB, 2 units per item. BatchWriteItem: 25 puts or deletes, 16 MB, no conditions or updates, UnprocessedItems. BatchGetItem: 100 keys, 16 MB, UnprocessedKeys.' }
    ]
  },
  quick: [
    { id: 'm07-l8-q1', type: 'single', stem: `A new product launch will send about 50 times the usual traffic to an on-demand DynamoDB table at 10:00 sharp, far above the table's current warm throughput. What prevents throttling at 10:00?`, options: [
      { text: 'Pre-warm the table by raising its warm throughput a day before', correct: true, why: 'Pre-warming makes the higher rate available instantly, for a one-time fee per unit added; the values never decrease afterwards.' },
      { text: 'Raise the table\'s on-demand maximum throughput', correct: false, why: 'The maximum only caps usage. It does not create capacity the table has not scaled to.' },
      { text: 'Switch to provisioned mode with auto scaling at 70%', correct: false, why: 'Auto scaling reacts minutes after the traffic arrives, and only by about 1.4 times per step while requests are throttled.' },
      { text: 'Enable DynamoDB Streams to absorb the extra writes', correct: false, why: 'Streams record changes after they are written; they add no capacity.' }
    ] },
    { id: 'm07-l8-q2', type: 'multi', stem: 'Which statements about DynamoDB Time to Live are true? (Choose two.)', options: [
      { text: 'Expired items can still be returned by reads until DynamoDB deletes them, typically within a few days', correct: true, why: 'Deletion is a background process; filter on the TTL attribute if expired items must not appear.' },
      { text: 'TTL deletions do not consume write capacity units', correct: true, why: 'They are free in the table\'s own Region; only replicated deletes in other global table Regions are billed.' },
      { text: 'The TTL attribute can hold an ISO 8601 date string', correct: false, why: 'It must be a Number holding Unix epoch seconds; other types are ignored.' },
      { text: 'TTL deletions are invisible to DynamoDB Streams', correct: false, why: 'They appear as REMOVE records with the service principal dynamodb.amazonaws.com as the user identity.' }
    ] },
    { id: 'm07-l8-q3', type: 'short', stem: 'A `TransactWriteItems` call puts or updates 5 items of 0.8 KB each in a table with no secondary indexes. How many write units does it consume?', accept: ['10', 'ten', '10 wcu', '10 wru', '10 write units', 're:^10(\\.0)?\\s*(write (capacity |request )?units?|wcus?|wrus?)?$'], explain: 'Each item rounds up to 1 KB, and a transactional write costs 2 units per KB (prepare and commit): 5 × 2 = 10. It consumes the same even if a condition fails and the transaction is cancelled.' }
  ],
  refs: [
    { title: 'DynamoDB throughput capacity: on-demand and provisioned modes (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/capacity-mode.html' },
    { title: 'Amazon DynamoDB Transactions: how it works (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html' },
    { title: 'Change data capture for DynamoDB Streams (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Streams.html' }
  ]
}]);
