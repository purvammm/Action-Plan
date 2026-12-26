/* Extra verified prices and sources for lessons 9.3–9.5 (task m09b): Kinesis Data Streams (PUT payload units, on-demand
   reads, On-demand Advantage, enhanced fan-out, S3 delivery), Amazon Data Firehose options (format conversion, dynamic
   partitioning) and Amazon MSK (Serverless, Standard and Express brokers). On-demand USD for Asia Pacific (Mumbai),
   ap-south-1, read on 26 Dec 2026 from the AWS Price List Bulk API offer files named in "src" (AmazonKinesis and
   AmazonKinesisFirehose published 10 Dec 2026, AmazonMSK 7 Dec 2026), each with its human pricing page in "url".
   kinesis.shard.hour, kinesis.ondemand.stream.hour, kinesis.ondemand.gb.in and firehose.gb are in 02-facts.js. */
(function () {
  var D = '2026-12-26';
  var API = 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/';
  function p(label, usd, unit, url, offer, notes) {
    return { label: label, usd: usd, unit: unit, region: 'ap-south-1', checked: D, url: url,
      src: API + offer + '/current/ap-south-1/index.json', notes: notes || '' };
  }
  var KDS = 'https://aws.amazon.com/kinesis/data-streams/pricing/';
  var FH = 'https://aws.amazon.com/firehose/pricing/';
  var MSK = 'https://aws.amazon.com/msk/pricing/';

  COURSE.setFacts({
    prices: {
      // Kinesis Data Streams
      'kinesis.put.million': p('Kinesis Data Streams PUT payload units (provisioned mode)', 0.0185, 'per million PUT payload units (25 KB each)', KDS, 'AmazonKinesis',
        'Each record is counted in 25 KB chunks: a 5 KB record is one unit, a 35 KB record two. Price List usage type APS3-PutRequestPayloadUnits.'),
      'kinesis.ondemand.gb.out': p('Kinesis Data Streams On-demand Standard data retrieval (GetRecords)', 0.0517, 'per GB read', KDS, 'AmazonKinesis',
        'Billed on the bytes read, with no rounding; enhanced fan-out reads on on-demand streams cost 0.0638 per GB. Price List usage type APS3-OnDemand-BilledOutgoingBytes.'),
      'kinesis.advantage.gb.in': p('Kinesis Data Streams On-demand Advantage data ingested', 0.0409, 'per GB written', KDS, 'AmazonKinesis',
        'No stream-hour charge in this mode. The account commits to at least 25 MiB/s of ingest across all on-demand streams in the Region; usage below it is billed as a shortfall at the same rate. Price List usage type APS3-Advantage-BilledIncomingBytes.'),
      'kinesis.advantage.gb.out': p('Kinesis Data Streams On-demand Advantage data retrieved (including enhanced fan-out)', 0.0207, 'per GB read', KDS, 'AmazonKinesis',
        'The account also commits to at least 25 MiB/s of retrieval; enhanced fan-out reads have no premium in this mode. Price List usage type APS3-Advantage-BilledOutgoingBytes.'),
      'kinesis.efo.consumer-shard.hour': p('Kinesis Data Streams enhanced fan-out consumer-shard hour (provisioned mode)', 0.0175, 'per consumer-shard hour', KDS, 'AmazonKinesis',
        'Charged for every hour each registered enhanced fan-out consumer is subscribed to each shard. Price List usage type APS3-EnhancedFanoutHour.'),
      'kinesis.efo.gb': p('Kinesis Data Streams enhanced fan-out data retrieval (provisioned mode)', 0.0152, 'per GB read', KDS, 'AmazonKinesis',
        'Price List usage type APS3-ReadBytes.'),
      'kinesis.s3delivery.gb': p('Kinesis Data Streams delivery to general purpose S3 buckets (On-demand Standard channel)', 0.0356, 'per GB delivered', KDS, 'AmazonKinesis',
        'Delivery to streaming tables on Apache Iceberg (S3 Tables) costs 0.0453 per GB; with On-demand Advantage 0.0142 (S3) and 0.0181 (S3 Tables). S3 storage and requests are extra. Price List usage type APS3-On-demand-Standard-Channel-ProcessedBytes-S3Destination.'),
      // Amazon Data Firehose
      'firehose.conversion.gb': p('Amazon Data Firehose format conversion (JSON to Parquet or ORC)', 0.021, 'per GB converted', FH, 'AmazonKinesisFirehose',
        'Added to ingestion and computed on the GB billed for ingestion, so the 5 KB record rounding applies. Price List usage type APS3-DFCBilledBytes.'),
      'firehose.dp.gb': p('Amazon Data Firehose dynamic partitioning, data processed', 0.029, 'per GB processed', FH, 'AmazonKinesisFirehose',
        'Plus 0.0072 per 1,000 objects delivered to S3 and, with the jq parser, 0.10 per JQ processing hour. Price List usage type APS3-DPBytesDelivered.'),
      'firehose.dp.objects.1k': p('Amazon Data Firehose dynamic partitioning, objects delivered', 0.0072, 'per 1,000 S3 objects', FH, 'AmazonKinesisFirehose',
        'Price List usage type APS3-S3DeliveryObjectCount.'),
      // Amazon MSK
      'msk.serverless.cluster.hour': p('Amazon MSK Serverless cluster', 0.79, 'per cluster-hour', MSK, 'AmazonMSK',
        'Plus 0.0016 per partition-hour, 0.11 per GB in, 0.056 per GB out and 0.114 per GB-month of storage. Price List usage type APS3-KafkaServerless-ClusterHours.'),
      'msk.serverless.partition.hour': p('Amazon MSK Serverless partition', 0.0016, 'per partition-hour', MSK, 'AmazonMSK',
        'Price List usage type APS3-KafkaServerless-PartitionHours.'),
      'msk.express.m7g.large.hour': p('Amazon MSK Provisioned, Express broker express.m7g.large', 0.2916, 'per broker-hour', MSK, 'AmazonMSK',
        'Express clusters run in three AZs (at least three brokers). Storage is pay-as-you-go at 0.114 per GB-month and data written costs 0.0071 per GB. Price List usage type APS3-Express.m7g.large.'),
      'msk.standard.m7g.large.hour': p('Amazon MSK Provisioned, Standard broker kafka.m7g.large', 0.1458, 'per broker-hour', MSK, 'AmazonMSK',
        'Broker storage (EBS) is extra at 0.114 per GB-month. Price List usage type APS3-Kafka.m7g.large.')
    },
    sources: [
      { id: 'm09b-price-list', title: 'AWS Price List Bulk API: AmazonKinesis, AmazonKinesisFirehose and AmazonMSK offer files for ap-south-1', url: API + 'AmazonKinesis/current/ap-south-1/index.json', date: 'published 10 Dec 2026 (Kinesis, Firehose), 7 Dec 2026 (MSK)', checked: D,
        used: 'The 13 prices added for lessons 9.3–9.5; confirmed kinesis.shard.hour (0.0175), kinesis.ondemand.stream.hour (0.0517), kinesis.ondemand.gb.in (0.1023) and firehose.gb (0.034, first 500 TB) in 02-facts.js.' },
      { id: 'm09b-kds-limits', title: 'Quotas and limits (Amazon Kinesis Data Streams Developer Guide)', url: 'https://docs.aws.amazon.com/streams/latest/dev/service-sizes-and-limits.html', date: 'n.d.', checked: D,
        used: 'Per shard 1 MB/s or 1,000 records/s in, 2 MB/s and 5 GetRecords/s out; GetRecords 10 MB or 10,000 records; payload up to 10 MiB; new on-demand streams 4 MB/s in and 8 MB/s out, up to 200 MB/s in ap-south-1; 20 registered consumers (50 On-demand Advantage); two mode switches per 24 h; retention 24 to 8,760 h; 50 on-demand streams per account by default.' },
      { id: 'm09b-kds-modes', title: 'Choose the right mode to stream in (Amazon Kinesis Data Streams Developer Guide)', url: 'https://docs.aws.amazon.com/streams/latest/dev/how-do-i-size-a-stream.html', date: 'n.d.', checked: D,
        used: 'On-demand Standard serves double the 30-day write peak, may throttle when traffic more than doubles within 15 minutes, splits shards above 500 KB/s; On-demand Advantage: account-level, warm throughput at no extra cost, data prices at least 60% lower, 25 MiB/s ingest and retrieval minimum, 24-hour minimum period; shard formula for provisioned mode.' },
      { id: 'm09b-kds-history', title: 'Document history (Amazon Kinesis Data Streams Developer Guide)', url: 'https://docs.aws.amazon.com/streams/latest/dev/history.html', date: '17 Nov 2026 (latest entry)', checked: D,
        used: 'Dates of the 2025–2026 additions: large records up to 10 MiB (27 Oct 2025), warm throughput scale-down (22 Jul 2026), streaming tables and S3 delivery (31 Aug 2026), service-managed record distribution (23 Sep 2026), queues (17 Nov 2026).' },
      { id: 'm09b-kds-efo', title: 'Develop enhanced fan-out consumers with dedicated throughput (Amazon Kinesis Data Streams Developer Guide)', url: 'https://docs.aws.amazon.com/streams/latest/dev/enhanced-consumers.html', date: 'n.d.', checked: D,
        used: 'Dedicated 2 MB/s per shard per consumer pushed over HTTP/2; about 70 ms propagation against about 200 ms (one consumer) to 1,000 ms (five) for shared throughput; queues and enhanced fan-out consumers share the registered consumer limit; 50 consumers on On-demand Advantage available in ap-south-1.' },
      { id: 'm09b-firehose', title: 'Amazon Data Firehose Developer Guide: Quota, record format conversion, dynamic partitioning, data delivery and S3 object names; BufferingHints (API Reference)', url: 'https://docs.aws.amazon.com/firehose/latest/dev/limits.html', date: 'n.d.', checked: D,
        used: 'Buffer size 1–128 MiB (default 5) and interval 0–900 s (default 300); Parquet or ORC conversion from JSON with a Glue table, S3 only, buffer at least 64 MiB; dynamic partitioning only at creation, cannot be disabled, 500 active partitions; record 1,000 KiB; PutRecordBatch 500 records or 4 MiB; Direct PUT 1 MiB/s, 1,000 requests/s and 100,000 records/s per stream outside three large Regions; 24-hour retry window; at-least-once delivery except to S3, Iceberg and Snowflake; default YYYY/MM/dd/HH UTC prefix; Snowflake destination ends 15 Dec 2027.' },
      { id: 'm09b-msk', title: 'Amazon MSK Developer Guide: What is Amazon MSK, Express brokers, MSK Serverless and quotas', url: 'https://docs.aws.amazon.com/msk/latest/developerguide/msk-broker-types-express.html', date: 'n.d.', checked: D,
        used: 'Standard and Express brokers (up to 3× throughput per broker, 20× faster scaling, pay-as-you-go storage, three AZs only, Kafka 3.8, 3.9 and 4.2); MSK Serverless needs IAM access control and two subnets per VPC, and allows 200 MBps in and 400 MBps out per cluster, 5 MBps in per partition, 2,400 partitions.' },
      { id: 'm09b-lambda-esm', title: 'AWS Lambda Developer Guide: Kinesis event source mappings and scaling for SQS event source mappings', url: 'https://docs.aws.amazon.com/lambda/latest/dg/services-sqs-scaling.html', date: 'n.d.', checked: D,
        used: 'Kinesis: one batch per shard in order, at least once, ParallelizationFactor 1–10 keeps per-key order. SQS: maximum concurrency 2–1,000 per event source mapping, independent of reserved concurrency; default scaling to 1,250 concurrent invokes, adding up to 300 a minute; provisioned mode is an alternative that cannot be combined with maximum concurrency; FIFO concurrency is capped by the number of message groups.' }
    ]
  });
})();
