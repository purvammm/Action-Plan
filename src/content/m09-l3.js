/* Lesson 9.3 (30 minutes): Kinesis Data Streams. Shards and partition keys, ordering per key, provisioned versus
   on-demand (Standard and Advantage), consumers (shared throughput, enhanced fan-out, Lambda), retention, resharding,
   and a dated note on the 2025–2026 additions. Task m09b. KiranaLoop stream: kl-delivery-events (van position pings). */
COURSE.addLessons('m09', [{
  id: 'm09-l3',
  num: '9.3',
  title: 'Kinesis Data Streams',
  minutes: 30,
  label: 'High priority',
  prereqs: ['m09-l1', 'm07-l8'],
  exam: ['3.5', '2.1'],
  simple: `A Kinesis data stream is a log that many programs write to and read from at the same time. Records stay in it for a day or longer, so every reader goes through them at its own pace and can read them again. Each record carries a partition key, and all records with the same key land in the same shard, in the order they were written.`,
  analogy: {
    text: `Picture the depot ledgers for KiranaLoop's delivery vans. The depot keeps a few numbered ledgers (shards), and every message from van VAN-PUN-07 is written in the same ledger, one line under the other, so anyone reading it sees the van's route in order. The ETA, analytics and alerts teams read the same ledgers with their own bookmarks, and pages older than the retention period are torn out.`,
    limit: `A ledger page has no speed limit, but a shard accepts at most 1 MB or 1,000 records a second, so one very busy key can fill its shard while the others sit idle.`
  },
  how: [
    `### A stream is a log, not a queue
A {{term:Amazon Kinesis Data Streams}} record is a **partition key** (a string you choose, up to 256 characters), a **data blob** (up to 1 MiB by default, 10 MiB if you raise the stream's limit) and a **sequence number** that Kinesis assigns. Records are readable within about a second and stay for the **retention period**: 24 hours by default, up to 8,760 hours (365 days).

Reading removes nothing. A queue ({{lesson:m09-l1}}) hands each message to one consumer, which deletes it; a stream lets every consumer read every record from its own position, and start again from the oldest record (\`TRIM_HORIZON\`), the newest (\`LATEST\`), a sequence number or a timestamp. Choose Kinesis when several independent readers need the same ordered data, or when you need to replay it.

### Shards and partition keys
Capacity and order both come from {{term:shard}}s. Kinesis hashes the partition key with MD5 into a 128-bit number, and each shard owns a range of those numbers. Limits apply **per shard**:

- **Write:** 1 MB a second **or** 1,000 records a second, whichever comes first.
- **Read:** 2 MB a second and 5 \`GetRecords\` calls a second, shared by all ordinary consumers; one call returns up to 10 MB or 10,000 records.

Sequence numbers only grow within a shard, and one key always maps to one shard, so **order is guaranteed per partition key**, and only per key: two vans on different shards have no order between them. KiranaLoop keys by van ID, so each van's pings stay in order and 3,000 vans spread evenly. The city would be a bad key: three values, and all of Pune on one shard. One key can never exceed one shard's write limit, in any mode.

**Resharding** splits a shard into two children (or merges two into one) and closes the parent. Consumers finish a parent before reading its children, which keeps each key's order; the Kinesis Client Library and Lambda do this for you.`,
    { type: 'table', caption: 'The three capacity modes (ap-south-1 prices)', head: ['', 'Provisioned', 'On-demand Standard', 'On-demand Advantage'], rows: [
      ['Capacity', 'You set the shard count (`UpdateShardCount`, split, merge)', 'Kinesis manages shards. A new stream takes 4 MB/s in; it serves up to double its 30-day write peak at once and may throttle if traffic more than doubles within 15 minutes. Up to 200 MB/s in by default in ap-south-1', 'The same scaling, plus **warm throughput**: raise a stream\'s ready capacity before a known peak at no charge, and scale it down again'],
      ['Price', '{{price:kinesis.shard.hour}}, plus {{price:kinesis.put.million}}', '{{price:kinesis.ondemand.stream.hour}}, plus {{price:kinesis.ondemand.gb.in}} written (each record rounded up to 1 KB) and {{price:kinesis.ondemand.gb.out}}', 'No stream-hour charge: {{price:kinesis.advantage.gb.in}} and {{price:kinesis.advantage.gb.out}}, with an account-wide minimum of 25 MiB/s each way'],
      ['Registered consumers', '20 per stream', '20 per stream', '50 per stream'],
      ['Fits', 'Steady, forecastable traffic', 'New, spiky or unknown traffic', 'Large, steady volume; an account-level setting kept for at least 24 hours']
    ] },
    `A stream can switch between provisioned and on-demand twice in 24 hours, without downtime.

### Three ways to read
- **Shared-throughput consumers** loop on \`GetShardIterator\` and \`GetRecords\`, sharing each shard's 2 MB/s and 5 calls a second; delivery takes about 200 ms with one consumer and about 1 second with five.
- **{{term:enhanced fan-out}}** consumers are registered on the stream, and Kinesis pushes records to them over HTTP/2 (\`SubscribeToShard\`), each with its **own** 2 MB/s per shard and about 70 ms of delay. On a provisioned stream that costs {{price:kinesis.efo.consumer-shard.hour}} plus {{price:kinesis.efo.gb}}.
- **A Lambda {{term:event source mapping}}** processes one batch per shard at a time, in order, at least once. A batch that keeps failing blocks its shard until it succeeds, expires or is split off to an on-failure destination ({{lesson:m08-l3}}); \`ParallelizationFactor\` (up to 10) runs several batches per shard and still keeps each key's order.

Java services often use the **Kinesis Client Library**, which leases shards to workers and checkpoints in a DynamoDB table. Whatever the reader, watch \`GetRecords.IteratorAgeMilliseconds\`: when it nears the retention period, records are about to expire unread.`,
    { type: 'diagram', id: 'm09-l3-d1', title: 'kl-delivery-events: two shards, two kinds of consumer', desc: 'The driver app on 3,000 KiranaLoop delivery vans writes a position ping every five seconds to the stream kl-delivery-events, with the van ID as the partition key. Kinesis hashes each key with MD5: VAN-HYD-05 and VAN-BLR-10 fall in the lower half of the hash range and go to shard 0, VAN-PUN-07 falls in the upper half and goes to shard 1, so each van\'s pings stay in order on one shard. The ETA service is an enhanced fan-out consumer: Kinesis pushes the records of both shards to it, with its own 2 MB per second per shard. The geofence alert function is a Lambda event source mapping that polls both shards with GetRecords and shares the ordinary 2 MB per second per shard.', w: 5, h: 3,
      groups: [ { label: 'kl-delivery-events · 2 shards', from: [1, 0], to: [1, 2], kind: 'boundary' } ],
      nodes: [
        { id: 'vans', label: 'Driver app', sub: '3,000 vans, a ping every 5 s', icon: 'phone', at: [0, 1] },
        { id: 'sh0', label: 'Shard 0', sub: 'VAN-HYD-05, VAN-BLR-10', icon: 'stream', at: [1, 0] },
        { id: 'sh1', label: 'Shard 1', sub: 'VAN-PUN-07', icon: 'stream', at: [1, 2] },
        { id: 'eta', label: 'ETA service', sub: 'enhanced fan-out', icon: 'container', at: [2, 1], tone: 'accent' },
        { id: 'geo', label: 'Geofence alerts', sub: 'Lambda, shared reads', icon: 'function', at: [4, 1] }
      ],
      edges: [
        { from: 'vans', to: 'sh0', label: 'MD5(van ID)' }, { from: 'vans', to: 'sh1', label: 'MD5(van ID)' },
        { from: 'sh0', to: 'eta', label: 'push' }, { from: 'sh1', to: 'eta', label: 'push' },
        { from: 'sh0', to: 'geo', label: 'poll', style: 'dashed' }, { from: 'sh1', to: 'geo', label: 'poll', style: 'dashed' }
      ] },
    { type: 'callout', kind: 'note', title: 'Added in 2025 and 2026', md: `From the Kinesis Data Streams document history (checked 26 December 2026): records up to **10 MiB** (27 October 2025; keep them rare, shard throughput is unchanged); **delivery to S3 and to streaming tables** with no consumer to run (31 August 2026, {{lesson:m09-l4}}); **service-managed record distribution** (23 September 2026), which ignores partition keys when order does not matter; and **queues** (17 November 2026): workers receive and acknowledge single records with a visibility timeout and a built-in dead-letter state, at least once and without order. The last three need on-demand streams.` }
  ],
  examples: [
    {
      title: 'Van pings: predict the shard, write a batch, read each shard in order',
      intro: `Real output from AWS Emulator, which implements the Kinesis API with shard hashing, sequence numbers, consumers and resharding. The Python tab creates a stream with two shards, predicts a van's shard from the MD5 of its ID, writes nine pings for three vans in one \`PutRecords\` call and reads both shards from the oldest record. Predict first: in what order will shard 0 return its records?`,
      tabs: [
        { label: 'Python (boto3)', lang: 'python', code: `"""Van position pings for kl-delivery-events: predict each record's shard, write a batch, read every shard in order."""
import hashlib
import json
import boto3

kinesis = boto3.client("kinesis")
STREAM = "kl-delivery-events"

kinesis.create_stream(StreamName=STREAM, ShardCount=2,
                      Tags={"project": "kiranaloop", "lab": "m09", "owner": "purvam", "expires": "2027-01-31"})
kinesis.get_waiter("stream_exists").wait(StreamName=STREAM)
shards = kinesis.list_shards(StreamName=STREAM)["Shards"]


def shard_for(partition_key):
    """MD5 turns the key into a 128-bit number; the shard whose hash key range holds it gets the record."""
    h = int(hashlib.md5(partition_key.encode()).hexdigest(), 16)
    return next(s["ShardId"] for s in shards
                if int(s["HashKeyRange"]["StartingHashKey"]) <= h <= int(s["HashKeyRange"]["EndingHashKey"]))


for s in shards:
    r = s["HashKeyRange"]
    share = (int(r["EndingHashKey"]) - int(r["StartingHashKey"]) + 1) / 2 ** 128
    print(f'{s["ShardId"]}: hash keys {r["StartingHashKey"]} to {r["EndingHashKey"]} ({share:.0%} of the space)')

# Three vans, three pings each, interleaved as they arrive; one PutRecords call carries all nine
vans = {"VAN-PUN-07": (18.5204, 73.8567), "VAN-HYD-05": (17.3850, 78.4867), "VAN-BLR-10": (12.9716, 77.5946)}
records = []
for ping in range(1, 4):
    for van, (lat, lon) in vans.items():
        body = {"vanId": van, "ping": ping, "lat": round(lat + ping / 1000, 4), "lon": lon, "orderId": "ORD-2026-000187"}
        records.append({"PartitionKey": van, "Data": json.dumps(body).encode()})
result = kinesis.put_records(StreamName=STREAM, Records=records)
print(f'PutRecords: {len(records)} records, FailedRecordCount {result["FailedRecordCount"]}')
for rec, res in zip(records, result["Records"]):
    if "ErrorCode" in res:          # a partial failure: resend only these records, with backoff
        print("  failed:", rec["PartitionKey"], res["ErrorCode"])
    elif rec["PartitionKey"] == "VAN-PUN-07":
        print(f'  VAN-PUN-07 -> {res["ShardId"]} (predicted {shard_for("VAN-PUN-07")}), sequence {res["SequenceNumber"]}')

# A shared-throughput consumer: read each shard from its oldest record
for s in shards:
    it = kinesis.get_shard_iterator(StreamName=STREAM, ShardId=s["ShardId"], ShardIteratorType="TRIM_HORIZON")["ShardIterator"]
    batch = kinesis.get_records(ShardIterator=it, Limit=100)
    print(f'{s["ShardId"]}: {len(batch["Records"])} records, MillisBehindLatest {batch["MillisBehindLatest"]}')
    for r in batch["Records"]:
        print(f'  {r["PartitionKey"]} ping {json.loads(r["Data"])["ping"]}, sequence ...{r["SequenceNumber"][-6:]}')`, run: { id: 'm09-l3-pings', env: 'python', emulator: true } },
        { label: 'AWS CLI: consumers, retention, resharding', lang: 'bash', code: `ARN=$(aws kinesis describe-stream-summary --stream-name kl-delivery-events --query StreamDescriptionSummary.StreamARN --output text)
# An enhanced fan-out consumer for the ETA service
aws kinesis register-stream-consumer --stream-arn "$ARN" --consumer-name kl-eta-efo --query 'Consumer.[ConsumerName,ConsumerStatus]' --output text
aws kinesis list-stream-consumers --stream-arn "$ARN" --query 'Consumers[].[ConsumerName,ConsumerStatus]' --output text
# Retention: 24 hours by default; raise it for a consumer that may be down over a weekend
aws kinesis increase-stream-retention-period --stream-name kl-delivery-events --retention-period-hours 168
aws kinesis increase-stream-retention-period --stream-name kl-delivery-events --retention-period-hours 9000
# Double the capacity: each open shard splits into two children
aws kinesis update-shard-count --stream-name kl-delivery-events --target-shard-count 4 --scaling-type UNIFORM_SCALING --query '[CurrentShardCount,TargetShardCount]' --output text
aws kinesis wait stream-exists --stream-name kl-delivery-events
aws kinesis list-shards --stream-name kl-delivery-events --query 'Shards[].[ShardId,ParentShardId,SequenceNumberRange.EndingSequenceNumber]' --output text
# On-demand: no shard count to choose
aws kinesis create-stream --stream-name kl-clickstream --stream-mode-details StreamMode=ON_DEMAND
aws kinesis wait stream-exists --stream-name kl-clickstream
aws kinesis describe-stream-summary --stream-name kl-clickstream --query 'StreamDescriptionSummary.{Mode:StreamModeDetails.StreamMode,OpenShards:OpenShardCount,WarmMiBps:WarmThroughput.CurrentMiBps,MaxRecordKiB:MaxRecordSizeInKiB}'
aws kinesis update-stream-warm-throughput --stream-name kl-clickstream --warm-throughput-mi-bps 50
# Clean up: provisioned shards bill for every hour they exist
aws kinesis delete-stream --stream-name kl-delivery-events
aws kinesis delete-stream --stream-name kl-delivery-events --enforce-consumer-deletion
aws kinesis delete-stream --stream-name kl-clickstream`, run: { id: 'm09-l3-cli', env: 'emulator', transcript: true } }
      ],
      after: `What to notice:

- **The partition key alone picks the shard.** VAN-PUN-07 went to the shard its MD5 hash predicted, every time.
- **Order is per shard.** Shard 0 returned VAN-HYD-05 and VAN-BLR-10 interleaved exactly as written, with growing sequence numbers; nothing orders shard 0 against shard 1.
- **\`PutRecords\` can partly fail**: under throttling some entries return \`ProvisionedThroughputExceededException\` while the call succeeds, and you resend only those.
- **Retention above 8,760 hours is refused**, and **resharding** closed both parents (they now have an ending sequence number) and opened four children that name their parents.
- **A new on-demand stream** started with four shards and 4 MiB/s of warm throughput; raising it failed because warm throughput needs On-demand Advantage, an account-level setting.
- **A stream with registered consumers** is deleted only with \`--enforce-consumer-deletion\`.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `During the Diwali sale the storefront sends **1,800 click events a second, 0.4 KB each**, to a provisioned stream read by two \`GetRecords\` consumers. What is the smallest shard count that handles it?`, options: [
      { text: 'Two: the 1,000 records a second limit decides, not the bytes', correct: true, why: '1,800 records/s needs 2 shards. Bytes in are 720 KB/s (one shard would do); reads are 2 × 720 KB/s = 1.44 MB/s, under one shard\'s 2 MB/s.' },
      { text: 'One: 720 KB/s is under 1 MB/s', correct: false, why: 'The write limit is 1 MB/s **or** 1,000 records a second; 1,800 records a second breaks the record limit.' },
      { text: 'Three: two consumers double the write load', correct: false, why: 'Consumers add read load, not write load, and 1.44 MB/s of reads fits in one shard.' },
      { text: 'Four: one per consumer and one per 1 MB/s', correct: false, why: 'Consumers do not get shards of their own; ordinary consumers share each shard\'s 2 MB/s.' }
    ] },
    { type: 'command', prompt: `Write the AWS CLI command that registers an enhanced fan-out consumer named \`kl-eta-efo\` on the stream whose ARN is in the shell variable \`ARN\`.`, accept: [
      're:^aws kinesis register-stream-consumer (?=.*--stream-arn "?\\$\\{?ARN\\}?"?(\\s|$))(?=.*--consumer-name "?kl-eta-efo"?(\\s|$)).*$'
    ], model: 'aws kinesis register-stream-consumer --stream-arn "$ARN" --consumer-name kl-eta-efo', explain: `Registration takes the stream **ARN**, not its name, and the consumer starts in \`CREATING\`. The consumer then calls \`SubscribeToShard\` per shard (the KCL and Lambda do that for you). A stream takes 20 registered consumers, 50 with On-demand Advantage.` }
  ],
  mistakes: [
    { mistake: `Using a low-cardinality partition key, such as the city or the order status, and watching one shard throttle while the others idle.`, fix: `Use a key with many evenly spread values that is also the unit of order you need: van ID, store ID, order ID. If order does not matter, use a random key or service-managed distribution.` },
    { mistake: `Adding a fourth and fifth \`GetRecords\` consumer and seeing all of them slow down or throttle.`, fix: `Ordinary consumers share 2 MB/s and 5 calls a second per shard. Register extra readers for enhanced fan-out, each with its own 2 MB/s per shard.` },
    { mistake: `Expecting a stream consumer to skip a bad record, so one poison record stops a Lambda consumer's shard for a day.`, fix: `A stream consumer moves on only after success. Set \`BisectBatchOnFunctionError\`, \`MaximumRetryAttempts\`, \`MaximumRecordAgeInSeconds\` and an on-failure destination ({{lesson:m08-l3}}), or use a queue when records must fail on their own.` },
    { mistake: `Keeping 24-hour retention on a stream whose consumer is fixed only on Monday morning.`, fix: `Alarm on \`GetRecords.IteratorAgeMilliseconds\` well below the retention, and raise retention for streams you cannot afford to lose (extra cost per shard-hour up to 7 days, per GB-month beyond).` }
  ],
  production: `### What kl-delivery-events costs
3,000 vans pinging every 5 seconds is 600 records a second of 0.5 KB: about 300 KB/s in, 600 KB/s out for two readers, 1,555 million records a month.

- **Provisioned, two shards** (one fits; the second is headroom): {{cost:kinesis.shard.hour * 2 * 730}} plus {{cost:kinesis.put.million * 1555.2}} of PUT payload units, about {{cost:kinesis.shard.hour * 2 * 730 + kinesis.put.million * 1555.2}} a month.
- **On-demand Standard:** the stream {{cost:kinesis.ondemand.stream.hour * 730}}, writes {{cost:kinesis.ondemand.gb.in * 1483}} (each 0.5 KB ping is billed as 1 KB, 1,483 GB) and reads {{cost:kinesis.ondemand.gb.out * 1483}}, about {{cost:kinesis.ondemand.stream.hour * 730 + kinesis.ondemand.gb.in * 1483 + kinesis.ondemand.gb.out * 1483}} a month.
- **On-demand Advantage** bills its 25 MiB/s minimum each way, about {{cost:kinesis.advantage.gb.in * 63281.25 + kinesis.advantage.gb.out * 63281.25}} a month: only for volumes far above KiranaLoop's.

Steady traffic is several times cheaper on provisioned shards; on-demand earns its price when traffic is spiky or unknown. On on-demand, batch a van's pings into fewer, larger records if consumers allow it, because of the 1 KB rounding.

### Safety and operations
Encrypt the stream with KMS, grant producers \`kinesis:PutRecord*\` and consumers read actions on this one stream ARN, and use an interface endpoint so private subnets reach Kinesis without a NAT gateway. Alarm on iterator age and \`WriteProvisionedThroughputExceeded\`. Provisioned streams are on the "never leave running" list: delete lab streams when you finish.`,
  deeper: `### Order survives only what the producer preserves
Kinesis keeps records in the order it **receives** them. If a \`PutRecords\` batch partly fails and you resend the failed entries, they land after newer records, so a van's pings can arrive out of order. When order matters, send a key's records one call at a time (\`PutRecord\` with \`SequenceNumberForOrdering\` set to the previous sequence number makes Kinesis enforce it), or put a per-key counter in the payload and let consumers drop anything older than what they have seen.

### Hot keys
On-demand streams split a shard that sustains more than about 500 KB/s, but evenly: they cannot isolate one heavy key. In provisioned mode you can split exactly where the heat is, and \`ExplicitHashKey\` places a record at a chosen point of the hash space.

### Streams compared
DynamoDB Streams ({{lesson:m07-l8}}) is the change log DynamoDB writes for you: 24 hours, two readers per shard. Kinesis Data Streams is a log you write to: up to a year, 20 or 50 registered readers. Apache Kafka on Amazon MSK ({{lesson:m09-l4}}) gives the same log model with the Kafka protocol and ecosystem.`,
  interview: {
    answer: `I use Kinesis Data Streams when several consumers need the same ordered data, or I need to replay it. Records stay 24 hours by default, up to a year, and reading does not delete them. Capacity and order come from shards: each takes 1 MB or 1,000 records a second in and 2 MB a second out, and the partition key picks the shard, so order holds per key. For KiranaLoop's van pings I key by van ID: each van stays in order and the load spreads. With more than one or two readers I use enhanced fan-out, which gives each its own 2 MB a second per shard. Spiky traffic goes on-demand; steady traffic is cheaper on provisioned shards.`,
    followups: [
      { q: 'One shard is throttling while the others are idle. What is happening and what do you do?', a: 'A hot partition key: one key or a few carry most of the traffic, and a key cannot exceed one shard. Find it in the shard-level metrics, then choose a key with more values, add a suffix to spread a heavy key whose order does not matter, or split that shard at the right hash point in provisioned mode.' },
      { q: 'Kinesis or SQS for KiranaLoop order notifications?', a: 'SQS. Each notification is independent work for one consumer and needs per-message retries and a DLQ, not replay or many readers. Kinesis fits when many readers need the same ordered data, such as van positions for ETA, alerts and analytics.' }
    ]
  },
  recall: {
    line: 'Shard: 1 MB/s or 1,000 records/s in, 2 MB/s and 5 GetRecords/s out (shared) · MD5(partition key) picks the shard: order per key only · retention 24 h default, 8,760 h max · enhanced fan-out: own 2 MB/s per shard, ~70 ms, 20 consumers (50 Advantage) · on-demand: 2× the 30-day peak at once, 1 KB rounding.',
    cards: [
      { front: 'What are the write and read limits of one Kinesis shard?', back: 'Write: 1 MB a second or 1,000 records a second. Read: 2 MB a second and 5 GetRecords calls a second, shared by ordinary consumers; each enhanced fan-out consumer gets its own 2 MB a second per shard.' },
      { front: 'Where does Kinesis Data Streams guarantee order?', back: 'Within a shard, so per partition key (one key always maps to one shard). There is no order across shards, and resent records from a partly failed PutRecords can land behind newer ones.' },
      { front: 'Provisioned or on-demand?', back: 'Provisioned: you set shards, cheapest for steady traffic. On-demand Standard: no planning, serves double the 30-day peak at once, billed per stream-hour and per GB. On-demand Advantage: an account setting with lower per-GB prices, warm throughput and a 25 MiB/s minimum.' }
    ]
  },
  quick: [
    { id: 'm09-l3-q1', type: 'single', stem: 'KiranaLoop must process each delivery van\'s position updates in the order the van sent them, across 3,000 vans. Which partition key should the producer use?', options: [
      { text: 'The van ID', correct: true, why: 'A van\'s records all go to one shard in order, and 3,000 distinct keys spread the load evenly.' },
      { text: 'The city', correct: false, why: 'Three values put each city on one shard (a hot shard), and per-van order comes only by accident.' },
      { text: 'A random UUID per record', correct: false, why: 'The load spreads well, but a van\'s records scatter across shards, so their order is lost.' },
      { text: 'The record timestamp', correct: false, why: 'Each timestamp is its own key, so a van\'s records land on different shards with no order between them.' }
    ] },
    { id: 'm09-l3-q2', type: 'multi', stem: 'Which statements about Kinesis Data Streams are true? (Choose two.)', options: [
      { text: 'Several applications can read the same records independently, each from its own position', correct: true, why: 'Reading does not remove records; each consumer tracks its own position until the retention period ends.' },
      { text: 'Enhanced fan-out gives each registered consumer its own 2 MB a second per shard', correct: true, why: 'Records are pushed over HTTP/2 to each registered consumer with dedicated throughput, at extra cost.' },
      { text: 'A record is deleted as soon as one consumer reads it', correct: false, why: 'That is queue behaviour. Stream records stay until the retention period expires.' },
      { text: 'On-demand mode removes the per-key throughput limit', correct: false, why: 'One partition key is still limited to one shard\'s 1 MB or 1,000 records a second in every mode.' }
    ] },
    { id: 'm09-l3-q3', type: 'short', stem: 'What is the maximum retention period of a Kinesis data stream, in hours?', accept: ['8760', '8,760', '8760 hours', '8,760 hours', 're:^8,?760\\s*h(ours)?$'], explain: '8,760 hours, which is 365 days. The default is 24 hours; longer retention costs extra, at one rate up to 7 days and per GB-month beyond.' }
  ],
  refs: [
    { title: 'Quotas and limits (Amazon Kinesis Data Streams Developer Guide)', url: 'https://docs.aws.amazon.com/streams/latest/dev/service-sizes-and-limits.html' },
    { title: 'Choose the right mode to stream in (Amazon Kinesis Data Streams Developer Guide)', url: 'https://docs.aws.amazon.com/streams/latest/dev/how-do-i-size-a-stream.html' },
    { title: 'Develop enhanced fan-out consumers with dedicated throughput (Amazon Kinesis Data Streams Developer Guide)', url: 'https://docs.aws.amazon.com/streams/latest/dev/enhanced-consumers.html' }
  ]
}]);
