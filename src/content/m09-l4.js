/* Lesson 9.4 (30 minutes): Amazon Data Firehose and when to use Amazon MSK. Sources, processing order, buffering hints,
   object names and time zones, JSON to Parquet with a Glue table, dynamic partitioning and its limits, delivery
   semantics, the newer Kinesis Data Streams S3 delivery, and MSK Provisioned (Standard and Express brokers) and MSK
   Serverless with their cost floor. Task m09b. Names: bucket kl-analytics-<suffix>, role kl-firehose-delivery, Glue
   database kl_analytics with table orders_placed, Firehose streams kl-orders-raw and kl-orders-parquet, MSK cluster
   kl-events-msk. */
COURSE.addLessons('m09', [{
  id: 'm09-l4',
  num: '9.4',
  title: 'Data Firehose, and when to use Amazon MSK',
  minutes: 30,
  label: 'High priority',
  prereqs: ['m09-l3', 'm06-l2'],
  exam: ['3.5', '4.1'],
  simple: `Amazon Data Firehose is a delivery service: you send it records, and it gathers them into files and writes them to S3 or another destination, with nothing for you to run. It waits until it has collected enough data or enough time has passed, and on the way it can compress the files, turn JSON into a format built for fast queries and sort records into folders by a field. Amazon MSK runs Apache Kafka for you, which you need only when a team already depends on Kafka or on its features.`,
  analogy: {
    text: `Firehose is the sorting office at the end of a postal route. Letters arrive all day; staff bag them by destination (partitioning) and send a bag out when it is full or when the evening van leaves, whichever comes first (buffer size or interval). Amazon MSK is renting a private courier depot that speaks one widely used language, Kafka: very capable, and you pay rent for it every hour whether parcels arrive or not.`,
    limit: `A sorting office keeps an undeliverable letter until it can be delivered; Firehose retries a failing destination for at most 24 hours, after which records sent to it directly are lost.`
  },
  how: [
    `### What a Firehose stream does
An {{term:Amazon Data Firehose}} stream has one source, optional processing and one destination.

- **Sources:** Direct PUT (\`PutRecord\` and \`PutRecordBatch\` from your code, an EventBridge rule or CloudWatch Logs), a Kinesis data stream ({{lesson:m09-l3}}) or an MSK topic.
- **Processing, in this order:** de-aggregation, a Lambda transformation, dynamic partitioning, format conversion, then compression and delivery.
- **Destinations:** S3, Apache Iceberg tables (including S3 Tables), Amazon Redshift (loaded from S3), OpenSearch Service, Splunk and HTTP endpoints; Snowflake support ends on 15 December 2027.

Firehose is not a queue: nothing reads records back from it and nothing replays. A record can be up to 1,000 KiB and \`PutRecordBatch\` takes 500 records or 4 MiB. A Direct PUT stream in ap-south-1 starts at 1 MiB/s and raises its limit when throttled; retry the throttled records.

### Buffering decides file size and delay
Firehose writes an object when the buffer reaches its **size** or its **interval** passes, **whichever comes first**: size 1–128 MiB (default 5), interval 0–900 seconds (default 300; 0 delivers at once). Large buffers make few, large objects: fewer S3 requests and faster queries, but later data. Records are joined exactly as sent, so end each JSON record with a newline.

Objects are named \`<prefix>YYYY/MM/dd/HH/<stream>-<version>-<date-time>-<uuid>\`, in UTC unless you set \`CustomTimeZone\` (\`Asia/Calcutta\` for IST). Records that fail processing go to the error prefix with the reason; if S3 is unavailable, Firehose retries for up to 24 hours. Delivery to S3 adds no duplicates, but a producer that retries a timed-out \`PutRecord\` can, so analytics de-duplicates on \`orderId\` where it matters.

### Format conversion and dynamic partitioning
**Format conversion** turns JSON into **Apache Parquet** or **ORC**, compressed columnar formats in which a query reads only the columns it needs. Column names and types come from a table in AWS Glue; CSV and other inputs need a Lambda transformation to JSON first. It needs S3 and a buffer of at least 64 MiB, and costs {{price:firehose.conversion.gb}}.

**Dynamic partitioning** reads keys from each record (with jq or a Lambda function) into the prefix, such as \`city=!{partitionKeyFromQuery:city}/dt=!{timestamp:yyyy-MM-dd}/\`, so Athena scans only the folders a query names. It is set when the stream is created and cannot be turned off. A stream holds at most **500 active partitions** (2,500 on request) and sends records beyond that to the error prefix, so with 20,000 stores KiranaLoop partitions by city and day, not by store. It costs {{price:firehose.dp.gb}} plus {{price:firehose.dp.objects.1k}}.`,
    { type: 'diagram', id: 'm09-l4-d1', title: 'kl-orders-parquet: from OrderPlaced events to queryable files', desc: 'OrderPlaced events from the order service arrive at the Firehose stream kl-orders-parquet by Direct PUT. Inside the stream, records are buffered until 64 MiB or 60 seconds, then a jq query reads the city from the store ID for dynamic partitioning, and format conversion turns each JSON record into Parquet using the column types of the Glue table kl_analytics.orders_placed. Records that are not JSON go to the errors/ prefix of the bucket with the reason. Converted files land in the S3 bucket kl-analytics-<suffix> under city=PUN/dt=2026-12-23/ and similar folders, where Athena reads only the folders and columns a query needs.', w: 5, h: 2,
      groups: [ { label: 'Firehose stream kl-orders-parquet', from: [1, 0], to: [3, 0], kind: 'boundary' } ],
      nodes: [
        { id: 'src', label: 'Order service', sub: 'Direct PUT, OrderPlaced', icon: 'function', at: [0, 0] },
        { id: 'buf', label: 'Buffer', sub: '64 MiB or 60 s', icon: 'queue', at: [1, 0] },
        { id: 'part', label: 'Partition', sub: 'jq: city from storeId', icon: 'router', at: [2, 0] },
        { id: 'conv', label: 'Convert to Parquet', sub: 'Snappy', icon: 'pipeline', at: [3, 0], tone: 'accent' },
        { id: 's3', label: 'kl-analytics-<suffix>', sub: 'city=PUN/dt=2026-12-23/', icon: 'bucket', at: [4, 0] },
        { id: 'err', label: 'errors/ prefix', sub: 'not JSON, with the reason', icon: 'file', at: [2, 1], tone: 'bad' },
        { id: 'glue', label: 'Glue table', sub: 'kl_analytics.orders_placed', icon: 'table', at: [3, 1] },
        { id: 'athena', label: 'Athena', sub: 'reads needed folders and columns', icon: 'monitor', at: [4, 1] }
      ],
      edges: [
        { from: 'src', to: 'buf', label: 'PutRecord' }, { from: 'buf', to: 'part' }, { from: 'part', to: 'conv' },
        { from: 'conv', to: 's3', label: 'PutObject' }, { from: 'part', to: 'err', label: 'fails', style: 'dotted' },
        { from: 'glue', to: 'conv', label: 'schema', style: 'dashed' }, { from: 's3', to: 'athena', style: 'dashed' }
      ] },
    `### When Kafka on Amazon MSK
Apache Kafka is an open-source distributed log: a **topic** is split into ordered **partitions** (like shards), **consumer groups** track their **offset** in each, retention can be unlimited, and an ecosystem (Kafka Connect, Kafka Streams, many clients) surrounds it. {{term:Amazon MSK}} runs Kafka for you **inside your VPC**:

- **MSK Provisioned, Standard brokers:** you size brokers and storage and keep the most configuration control.
- **MSK Provisioned, Express brokers:** up to three times the throughput per broker, scaling up to 20 times faster, storage you never size; three AZs only.
- **MSK Serverless:** no brokers to size, IAM authentication only, 200 MBps in and 400 MBps out per cluster.

Choose MSK when a team already runs Kafka, needs the Kafka protocol or its connectors (such as change data capture from a database), or needs one log at very high throughput with long retention or compaction. Otherwise the AWS-native services are enough: SQS for work one consumer must finish, SNS or EventBridge for fan-out and routing, Kinesis Data Streams for an ordered, replayable stream, Firehose to land data. Kafka in depth belongs to the Distributed Systems and Apache Kafka course.`,
    { type: 'table', caption: 'Landing streaming data in S3, and where MSK fits (ap-south-1 prices)', head: ['', 'Data Firehose', 'Kinesis Data Streams S3 delivery', 'Amazon MSK'], rows: [
      ['Reads from', 'Direct PUT, a Kinesis stream, an MSK topic, AWS service logs', 'Its own on-demand stream (since 31 August 2026)', 'Kafka producers'],
      ['Processing', 'Lambda transformation, JSON to Parquet or ORC, dynamic partitioning, GZIP, Snappy or ZIP', 'S3: records as written, GZIP or ZSTD; Parquet only into streaming tables on Iceberg', 'Whatever your consumers or Kafka Connect do'],
      ['Delivers to', 'S3, Iceberg tables, Redshift, OpenSearch Service, Splunk, HTTP endpoints', 'S3 buckets, S3 Tables', 'Your consumers; Firehose or a connector for S3'],
      ['Freshness', '0–900 s buffer interval', '300–900 s', 'Milliseconds to consumers'],
      ['Price', '{{price:firehose.gb}} (each record rounded up to 5 KB), plus options', '{{price:kinesis.s3delivery.gb}}, plus the stream', '{{price:msk.serverless.cluster.hour}} for Serverless, {{price:msk.express.m7g.large.hour}} for an Express broker, plus data']
    ] }
  ],
  examples: [
    {
      title: 'OrderPlaced to S3: GZIP JSON lines and Parquet by city',
      intro: `Real output from AWS Emulator, which runs Firehose deliveries into S3, including buffering, compression, dynamic partitioning and Parquet conversion from a Glue table (it also checks the role's S3 permissions before writing). The program creates two streams: \`kl-orders-raw\` (GZIP JSON lines, buffer 1 MiB or 60 seconds) and \`kl-orders-parquet\` (Parquet partitioned by city and IST date). It sends three orders to both, one CSV line by mistake to the Parquet stream, and a burst of 7,000 small events to the raw stream. Predict first: which objects appear at once, and which after about a minute?`,
      tabs: [
        { label: 'Python (boto3)', lang: 'python', code: `"""OrderPlaced events into S3 through Amazon Data Firehose: buffering, object names, dynamic partitioning, Parquet."""
import gzip
import json
import os
import re
import time
import boto3

s3, iam, glue, firehose = (boto3.client(n) for n in ("s3", "iam", "glue", "firehose"))
BUCKET = "kl-analytics-" + os.environ.get("KL_SUFFIX", "demo")
TAGS = [{"Key": k, "Value": v} for k, v in {"project": "kiranaloop", "lab": "m09", "owner": "purvam", "expires": "2027-01-31"}.items()]

# 1. The bucket, the role Firehose assumes to write to it, and a Glue table that describes one OrderPlaced row
s3.create_bucket(Bucket=BUCKET, CreateBucketConfiguration={"LocationConstraint": "ap-south-1"})
trust = {"Version": "2012-10-17", "Statement": [{"Effect": "Allow", "Principal": {"Service": "firehose.amazonaws.com"},
                                                 "Action": "sts:AssumeRole"}]}
role_arn = iam.create_role(RoleName="kl-firehose-delivery", AssumeRolePolicyDocument=json.dumps(trust), Tags=TAGS)["Role"]["Arn"]
iam.put_role_policy(RoleName="kl-firehose-delivery", PolicyName="write-analytics-bucket", PolicyDocument=json.dumps({
    "Version": "2012-10-17", "Statement": [
        {"Effect": "Allow", "Action": ["s3:PutObject", "s3:GetObject", "s3:AbortMultipartUpload", "s3:ListBucket",
                                       "s3:ListBucketMultipartUploads", "s3:GetBucketLocation"],
         "Resource": [f"arn:aws:s3:::{BUCKET}", f"arn:aws:s3:::{BUCKET}/*"]},
        {"Effect": "Allow", "Action": ["glue:GetTable", "glue:GetTableVersion", "glue:GetTableVersions"],
         "Resource": ["arn:aws:glue:ap-south-1:*:catalog", "arn:aws:glue:ap-south-1:*:database/kl_analytics",
                      "arn:aws:glue:ap-south-1:*:table/kl_analytics/orders_placed"]}]}))
glue.create_database(DatabaseInput={"Name": "kl_analytics"})
glue.create_table(DatabaseName="kl_analytics", TableInput={"Name": "orders_placed", "StorageDescriptor": {"Columns": [
    {"Name": "orderid", "Type": "string"}, {"Name": "storeid", "Type": "string"}, {"Name": "totalinr", "Type": "int"},
    {"Name": "placedat", "Type": "string"}, {"Name": "items", "Type": "array<struct<productid:string,qty:int>>"}]}})


def to_s3(prefix, size_mib, **extra):
    return {"RoleARN": role_arn, "BucketARN": f"arn:aws:s3:::{BUCKET}", "Prefix": prefix,
            "ErrorOutputPrefix": "errors/!{firehose:error-output-type}/",
            "BufferingHints": {"SizeInMBs": size_mib, "IntervalInSeconds": 60}, **extra}


# 2a. Raw JSON lines, GZIP: an object is written at 1 MiB or after 60 seconds, whichever comes first
firehose.create_delivery_stream(DeliveryStreamName="kl-orders-raw", DeliveryStreamType="DirectPut", Tags=TAGS,
                                ExtendedS3DestinationConfiguration=to_s3("raw/", 1, CompressionFormat="GZIP"))
# 2b. Parquet, partitioned by city and IST date: jq reads the city from the store ID, the Glue table gives the columns
firehose.create_delivery_stream(DeliveryStreamName="kl-orders-parquet", DeliveryStreamType="DirectPut", Tags=TAGS,
    ExtendedS3DestinationConfiguration=to_s3(
        "parquet/city=!{partitionKeyFromQuery:city}/dt=!{timestamp:yyyy-MM-dd}/", 64, CustomTimeZone="Asia/Calcutta",
        DynamicPartitioningConfiguration={"Enabled": True},
        ProcessingConfiguration={"Enabled": True, "Processors": [{"Type": "MetadataExtraction", "Parameters": [
            {"ParameterName": "MetadataExtractionQuery", "ParameterValue": "{city: .storeId[3:6]}"},
            {"ParameterName": "JsonParsingEngine", "ParameterValue": "JQ-1.6"}]}]},
        DataFormatConversionConfiguration={"Enabled": True,
            "SchemaConfiguration": {"RoleARN": role_arn, "DatabaseName": "kl_analytics", "TableName": "orders_placed",
                                    "Region": "ap-south-1", "VersionId": "LATEST"},
            "InputFormatConfiguration": {"Deserializer": {"OpenXJsonSerDe": {}}},
            "OutputFormatConfiguration": {"Serializer": {"ParquetSerDe": {"Compression": "SNAPPY"}}}}))
for name in ("kl-orders-raw", "kl-orders-parquet"):
    while firehose.describe_delivery_stream(DeliveryStreamName=name)["DeliveryStreamDescription"]["DeliveryStreamStatus"] != "ACTIVE":
        time.sleep(1)
print("Both Firehose streams are ACTIVE")

# 3. Three orders to both streams, one CSV line sent by mistake, then a burst of 7,000 small events to the raw stream
orders = [("ORD-2026-000187", "ST-PUN-0042", [("PR-ATTA-5KG", 4), ("PR-TOOR-1KG", 5), ("PR-OIL-1L", 2)], 2195),
          ("ORD-2026-000190", "ST-HYD-0101", [("PR-OIL-1L", 4)], 620),
          ("ORD-2026-000189", "ST-PUN-0042", [("PR-ATTA-5KG", 1)], 265)]
start = time.time()
for order_id, store, items, total in orders:
    event = {"orderId": order_id, "storeId": store, "items": [{"productId": p, "qty": q} for p, q in items],
             "totalInr": total, "placedAt": "2026-12-23T18:42:10+05:30"}
    line = (json.dumps(event) + "\\n").encode()       # Firehose joins records as they are: add the newline yourself
    firehose.put_record(DeliveryStreamName="kl-orders-raw", Record={"Data": line})
    firehose.put_record(DeliveryStreamName="kl-orders-parquet", Record={"Data": line})
firehose.put_record(DeliveryStreamName="kl-orders-parquet", Record={"Data": b"ORD-2026-000192,ST-PUN-0042,640\\n"})
burst = [{"Data": (json.dumps({"orderId": f"ORD-2026-{n:06d}", "storeId": "ST-BLR-0007", "items": [{"productId": "PR-OIL-1L", "qty": 2}],
                               "totalInr": 310, "placedAt": "2026-12-23T19:00:00+05:30"}) + "\\n").encode()} for n in range(200, 7200)]
for i in range(0, len(burst), 500):                   # PutRecordBatch takes at most 500 records (and 4 MiB) per call
    assert firehose.put_record_batch(DeliveryStreamName="kl-orders-raw", Records=burst[i:i + 500])["FailedPutCount"] == 0
size = sum(len(r["Data"]) for r in burst)
print(f"Burst: {len(burst):,} records, {size / 1048576:.2f} MiB of data, billed as {len(burst) * 5 / 1024:.1f} MiB (5 KB per record)")

# 4. Watch the bucket: what arrives, and when
seen = set()
while time.time() - start < 150 and len(seen) < 4:
    for obj in s3.list_objects_v2(Bucket=BUCKET).get("Contents", []):
        key = obj["Key"]
        if key in seen:
            continue
        seen.add(key)
        body = s3.get_object(Bucket=BUCKET, Key=key)["Body"].read()
        print(f"after {time.time() - start:.0f} s: {key} ({obj['Size']:,} bytes)")
        if key.endswith(".gz"):
            lines = gzip.decompress(body).decode().splitlines()
            print(f"    GZIP JSON lines: {len(lines):,} records, the first is {json.loads(lines[0])['orderId']}")
        elif body[:4] == b"PAR1":
            found = sorted({m.decode() for m in re.findall(rb"ORD-2026-\\d{6}", body)})
            print(f"    Parquet (starts and ends with PAR1), orders inside: {', '.join(found)}")
        else:
            error = json.loads(body.decode().splitlines()[0])
            print(f"    error record: {error['errorCode']}: {error['errorMessage']}")
    time.sleep(2)`, run: { id: 'm09-l4-firehose', env: 'python', emulator: true, timeout: 240, normalize: [['\\d{4}/\\d{2}/\\d{2}/\\d{2}/', 'YYYY/MM/dd/HH/'], ['\\d{4}-\\d{2}-\\d{2}-\\d{2}-\\d{2}-\\d{2}', '<date-time>'], ['dt=\\d{4}-\\d{2}-\\d{2}', 'dt=<date>'], ['\\(\\d[\\d,]* bytes\\)', '(<size> bytes)']] } },
        { label: 'AWS CLI: an MSK Serverless cluster (control plane only)', lang: 'bash', code: `# Amazon MSK runs inside your VPC: even a serverless cluster needs subnets in two AZs and a security group
VPC=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --query Vpc.VpcId --output text)
A=$(aws ec2 create-subnet --vpc-id "$VPC" --cidr-block 10.20.10.0/24 --availability-zone ap-south-1a --query Subnet.SubnetId --output text)
B=$(aws ec2 create-subnet --vpc-id "$VPC" --cidr-block 10.20.11.0/24 --availability-zone ap-south-1b --query Subnet.SubnetId --output text)
SG=$(aws ec2 create-security-group --group-name kl-msk-clients --description "Kafka clients of kl-events-msk" --vpc-id "$VPC" --query GroupId --output text)
aws kafka create-cluster-v2 --cluster-name kl-events-msk --tags project=kiranaloop,lab=m09,owner=purvam,expires=2027-01-31 \\
  --serverless "{\\"VpcConfigs\\":[{\\"SubnetIds\\":[\\"$A\\",\\"$B\\"],\\"SecurityGroupIds\\":[\\"$SG\\"]}],\\"ClientAuthentication\\":{\\"Sasl\\":{\\"Iam\\":{\\"Enabled\\":true}}}}" \\
  --query '[ClusterName,ClusterType,State]' --output text
ARN=$(aws kafka list-clusters-v2 --cluster-name-filter kl-events-msk --query 'ClusterInfoList[0].ClusterArn' --output text)
for i in $(seq 1 60); do [ "$(aws kafka describe-cluster-v2 --cluster-arn "$ARN" --query ClusterInfo.State --output text)" = ACTIVE ] && break; sleep 2; done
aws kafka describe-cluster-v2 --cluster-arn "$ARN" --query 'ClusterInfo.{State:State,Type:ClusterType,Subnets:length(Serverless.VpcConfigs[0].SubnetIds),IamAuth:Serverless.ClientAuthentication.Sasl.Iam.Enabled}'
# Kafka clients connect to a bootstrap broker string with SASL/IAM, from inside the VPC
aws kafka get-bootstrap-brokers --cluster-arn "$ARN" --query 'keys(@)'
# A serverless cluster bills every cluster-hour it exists: delete it when you are done
aws kafka delete-cluster --cluster-arn "$ARN" --query State --output text`, run: { id: 'm09-l4-msk', env: 'emulator', transcript: true } }
      ],
      after: `What to notice:

- **The size limit fired first for the raw stream:** 1.1 MiB filled its 1 MiB buffer, so one GZIP object with all 7,003 records appeared at once, at about 2% of the JSON's size.
- **The interval fired for the Parquet stream:** its 64 MiB buffer never filled, so after about 60 seconds it wrote one Parquet file per city, under \`city=PUN/\` and \`city=HYD/\`.
- **Time zones differ by stream:** the raw key uses the UTC hour folder; the Parquet stream uses IST for the \`dt=\` folder and the file name.
- **The CSV line failed at partitioning,** the step before conversion, and landed in \`errors/metadata-extraction-failed/\` with the reason; the good records were delivered.
- **1.09 MiB of burst data is billed as 34.2 MiB,** because Direct PUT rounds each record up to 5 KB.
- **The MSK cluster is a VPC resource** with subnets, a security group and IAM authentication. AWS Emulator keeps the cluster record but runs no Kafka brokers, so producing and consuming was not tested.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `A Firehose stream to S3 keeps the default buffering hints (5 MiB, 300 seconds). At night it receives **10 KB a second**. How often does a new object appear, and roughly how big is it?`, options: [
      { text: 'Every 5 minutes, about 2.9 MiB: the interval passes before the buffer fills', correct: true, why: '300 s × 10 KB/s = 3,000 KB ≈ 2.9 MiB, less than 5 MiB, so the 300-second interval decides.' },
      { text: 'Every 8.5 minutes, when 5 MiB has arrived', correct: false, why: 'Firehose does not wait past the interval; whichever comes first wins.' },
      { text: 'Once an hour, because the prefix changes every hour', correct: false, why: 'The YYYY/MM/dd/HH prefix only names the folder; objects are written whenever the buffer is flushed.' },
      { text: 'One object per record, because the traffic is low', correct: false, why: 'Only an interval of 0 (zero buffering) delivers almost at once; the default buffers for 300 seconds.' }
    ] },
    { type: 'open', prompt: `For each KiranaLoop need, choose Firehose, Kinesis Data Streams' own S3 delivery, Amazon MSK, or EventBridge with SQS, and give one reason: (a) land every OrderPlaced event in S3 as Parquet for Athena; (b) a newly acquired distributor company streams stock changes from its existing Kafka Connect pipeline and wants to keep it; (c) keep a raw copy of the van pings already flowing through the on-demand stream \`kl-delivery-events\`; (d) send each new order to the inventory and notification services.`, checklist: [
      '(a) Firehose: JSON to Parquet with a Glue table, partitioned by city and date',
      '(b) Amazon MSK: they already depend on the Kafka protocol and Kafka Connect',
      '(c) Kinesis Data Streams S3 delivery (or Firehose reading the stream): no code to run, records as written',
      '(d) EventBridge rules to SQS queues: per-consumer queues, retries and DLQs; no stream needed',
      'Mentions a cost or limit for at least one choice (5 KB rounding, 500 partitions, MSK cluster-hours)'
    ], model: `(a) **Firehose** with format conversion and partitioning by city and IST date: Parquet that Athena scans by folder and column. (b) **Amazon MSK**: their producers, connectors and skills are Kafka, so MSK keeps them unchanged, at the price of cluster-hours. (c) **The stream's own S3 delivery**: records as sent, GZIP or ZSTD, every 5 to 15 minutes, no consumer to run; Firehose reading the stream if you need conversion or partitioning. (d) **EventBridge to SQS** ({{lesson:m09-l2}}): each service gets its own queue with retries and a DLQ; nothing needs replay.` }
  ],
  mistakes: [
    { mistake: `Setting a tiny buffer (1 MiB, 60 s) or zero buffering on an analytics stream, which writes thousands of small objects a day.`, fix: `Small objects mean more S3 requests and slower Athena queries. Use the largest buffer the freshness need allows: 64–128 MiB with Parquet, 300–900 seconds.` },
    { mistake: `Sending JSON records without a newline, so each object is one long line of \`}{\` that Athena cannot read.`, fix: `End every record with \`\\n\` in the producer, or add the \`AppendDelimiterToRecord\` processor to the stream.` },
    { mistake: `Partitioning by a key with many values, such as \`orderId\` or \`storeId\` across 20,000 stores.`, fix: `A stream holds 500 active partitions; beyond that, records go to the error prefix, and files become tiny. Partition by a few values per buffer interval (city, date, hour).` },
    { mistake: `Choosing Amazon MSK for a small team's event bus because "Kafka is the industry standard".`, fix: `MSK bills cluster or broker hours from the first minute and brings Kafka operations with it. Without a Kafka dependency, EventBridge, SQS and Kinesis do the job for far less.` }
  ],
  production: `### What the analytics pipeline costs
KiranaLoop places about 50,000 orders a day, 1.5 million a month. Each OrderPlaced event is about 0.5 KB but Direct PUT bills 5 KB, so 7.15 GB of ingestion a month: {{cost:firehose.gb * 7.15}}, plus {{cost:firehose.conversion.gb * 7.15}} for Parquet conversion. Dynamic partitioning bills the 0.72 GB really processed, {{cost:firehose.dp.gb * 0.72}}, plus about 26,000 objects (3 cities, one object per 5-minute interval) for {{cost:firehose.dp.objects.1k * 25.92}}. That is about {{cost:firehose.gb * 7.15 + firehose.conversion.gb * 7.15 + firehose.dp.gb * 0.72 + firehose.dp.objects.1k * 25.92}} a month. For high-volume, tiny events, join several into one record first (and enable multi-record de-aggregation if the stream partitions them).

A Kafka cluster costs money before any data arrives: three Express brokers {{cost:msk.express.m7g.large.hour * 3 * 730}} a month, three Standard brokers {{cost:msk.standard.m7g.large.hour * 3 * 730}} plus storage, MSK Serverless {{cost:msk.serverless.cluster.hour * 730}} plus {{cost:msk.serverless.partition.hour * 30 * 730}} for 30 partitions.

### Safety
Give the Firehose role \`s3:PutObject\` on its bucket only and \`glue:GetTable*\` on its one table, encrypt with SSE-KMS, alarm on \`DeliveryToS3.DataFreshness\`, and add a lifecycle rule for the \`errors/\` prefix. Delivery into a VPC (OpenSearch, HTTP endpoints) adds a per-AZ hourly charge.`,
  deeper: `### Lambda transformations
The function receives a batch of records (\`recordId\`, base64 \`data\`) and returns each with \`Ok\`, \`Dropped\` or \`ProcessingFailed\`; failures go to the error prefix, and source record backup keeps every original in S3 for reprocessing. Use it to turn CSV into JSON or mask personal data before partitioning.

### Kafka words mapped to Kinesis
A Kafka partition is a shard, an offset is a sequence number, a consumer group is a set of workers sharing a stream's shards (as the KCL does), and a topic's retention is the stream's retention. Differences: Kafka consumers commit offsets themselves, compaction has no Kinesis equivalent, and MSK capacity is brokers and partitions that you size (except on Serverless), not shards.`,
  interview: {
    answer: `To land events in S3 for analytics I use Data Firehose: producers or an EventBridge rule send records, and Firehose buffers them by size or time, whichever comes first, then writes compressed files. For KiranaLoop's OrderPlaced events I convert JSON to Parquet with a Glue table and partition by city and date, so Athena reads only the folders and columns it needs. I keep the buffer large, end records with a newline, watch the 500-partition limit and remember the 5 KB rounding for small records. Firehose is not a queue: no replay, no consumers. I choose Amazon MSK only when a team needs Kafka itself; otherwise SQS, EventBridge and Kinesis are cheaper and simpler.`,
    followups: [
      { q: 'Firehose or Kinesis Data Streams?', a: 'Kinesis Data Streams when applications must read the records, in order, possibly several times. Firehose when the goal is to deliver data to S3 or another destination with no consumer code. They combine well: a stream for the real-time readers, and Firehose (or the stream\'s own S3 delivery) reading it to land a copy.' },
      { q: 'What happens if the S3 bucket is unavailable for a day?', a: 'Firehose retries delivery for up to 24 hours. With Direct PUT, data older than that is lost; with a Kinesis stream as the source, records wait in the stream for its retention period. Alarm on data freshness long before 24 hours.' }
    ]
  },
  recall: {
    line: 'Firehose: source → (Lambda, partitioning, Parquet/ORC) → destination · buffer 1–128 MiB (default 5) or 0–900 s (default 300), whichever first · Parquet needs a Glue table, S3 and 64 MiB · dynamic partitioning: create time only, 500 active partitions · 5 KB rounding on Direct PUT · retries 24 h · MSK = Kafka in your VPC: Standard, Express, Serverless.',
    cards: [
      { front: 'When does Firehose write an object to S3?', back: 'When the buffer reaches its size (1–128 MiB, default 5) or its interval passes (0–900 s, default 300), whichever comes first. Dynamic partitioning keeps one buffer per active partition.' },
      { front: 'What does Firehose need to convert JSON to Parquet?', back: 'A schema in an AWS Glue table, a JSON deserializer (OpenX or Hive), a Parquet or ORC serializer, S3 as the destination and a buffer of at least 64 MiB. Other formats need a Lambda transformation to JSON first.' },
      { front: 'When is Amazon MSK the right choice?', back: 'When a team needs Apache Kafka itself: existing Kafka producers and consumers, Kafka Connect or Streams, the Kafka protocol, or one log at very high throughput with long retention or compaction. Otherwise SQS, SNS, EventBridge or Kinesis is simpler and cheaper.' }
    ]
  },
  quick: [
    { id: 'm09-l4-q1', type: 'single', stem: 'Store activity events must arrive in S3 as Parquet files partitioned by city and date, with no servers or consumer code to run. What fits best?', options: [
      { text: 'Amazon Data Firehose with format conversion and dynamic partitioning', correct: true, why: 'Firehose converts JSON to Parquet using a Glue table and writes city and date prefixes from the record itself.' },
      { text: 'Kinesis Data Streams with a Lambda consumer that writes each record to S3', correct: false, why: 'It works, but you write, run and scale the consumer, and one object per record makes thousands of tiny files.' },
      { text: 'Amazon SQS with S3 as a subscriber', correct: false, why: 'SQS has no subscribers and cannot write to S3; something would have to poll it.' },
      { text: 'Amazon MSK with an S3 sink connector', correct: false, why: 'Possible, but it adds a Kafka cluster billed by the hour and a connector to run, for a job Firehose does as a managed service.' }
    ] },
    { id: 'm09-l4-q2', type: 'multi', stem: 'Which statements about Amazon Data Firehose are true? (Choose two.)', options: [
      { text: 'It writes an object when the buffer size is reached or the buffer interval passes, whichever comes first', correct: true, why: 'Both hints apply; the first one reached triggers delivery.' },
      { text: 'Dynamic partitioning can only be enabled when the stream is created', correct: true, why: 'It cannot be added to an existing stream, and once enabled it cannot be disabled.' },
      { text: 'Consumers can read records back from a Firehose stream to replay them', correct: false, why: 'Firehose only delivers; for replay, read the destination or put a Kinesis data stream in front.' },
      { text: 'It converts CSV to Parquet directly', correct: false, why: 'Format conversion reads JSON only; CSV needs a Lambda transformation to JSON first.' }
    ] },
    { id: 'm09-l4-q3', type: 'short', stem: 'A Direct PUT record of 3 KB is billed by Firehose as how many KB of ingestion?', accept: ['5', '5 KB', '5KB', 're:^5\\s*kb?$'], explain: 'Ingestion is billed in 5 KB increments per record: a 3 KB record counts as 5 KB, a 12 KB record as 15 KB. Batch tiny events into fewer records to avoid paying for air.' }
  ],
  refs: [
    { title: 'Understand data delivery in Amazon Data Firehose', url: 'https://docs.aws.amazon.com/firehose/latest/dev/basic-deliver.html' },
    { title: 'Convert input data format in Amazon Data Firehose', url: 'https://docs.aws.amazon.com/firehose/latest/dev/record-format-conversion.html' },
    { title: 'Welcome to the Amazon MSK Developer Guide (What is Amazon MSK?)', url: 'https://docs.aws.amazon.com/msk/latest/developerguide/what-is-msk.html' }
  ]
}]);
