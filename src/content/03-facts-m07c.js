/* Extra verified prices and sources for lessons 7.8 and 7.9 and the db-select cheat sheet (task m07c): DynamoDB
   on-demand backup storage, restores, exports to S3 and imports from S3. On-demand USD for Asia Pacific (Mumbai),
   ap-south-1, read on 26 Dec 2026 from the AWS Price List Bulk API offer file AmazonDynamoDB (publication date
   10 Dec 2026), each with its human pricing page in "url". The other DynamoDB prices (ddb.*) are in 02-facts.js. */
(function () {
  var D = '2026-12-26';
  var SRC = 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonDynamoDB/current/ap-south-1/index.json';
  var DDB = 'https://aws.amazon.com/dynamodb/pricing/';
  function p(label, usd, unit, notes) {
    return { label: label, usd: usd, unit: unit, region: 'ap-south-1', checked: D, url: DDB, src: SRC, notes: notes || '' };
  }

  COURSE.setFacts({
    prices: {
      'ddb.backup.gbmonth': p('DynamoDB on-demand backup storage', 0.114, 'per GB-month',
        'Full backups made with CreateBackup or AWS Backup, billed for their size until you delete them. Price List usage type APS3-TimedBackupStorage-ByteHrs.'),
      'ddb.restore.gb': p('DynamoDB table restore (from a backup or point in time)', 0.171, 'per GB restored',
        'Charged on the size of the data restored into the new table. Adding a replica to a global table that already holds data is also billed as a restore in the new Region. Price List usage type APS3-RestoreDataSize-Bytes.'),
      'ddb.export.gb': p('DynamoDB export to Amazon S3', 0.114, 'per GB exported',
        'Full exports are billed on the size of the table (with its local secondary indexes) at the export time; incremental exports on the data processed, with a 10 MB minimum. S3 storage and PUT requests are extra. Price List usage types APS3-ExportDataSize-Bytes and APS3-IncrementalExportDataSize-Bytes.'),
      'ddb.import.gb': p('DynamoDB import from Amazon S3', 0.171, 'per GB imported',
        'Billed on the uncompressed size of the source data processed, including items that fail to load; no write capacity is consumed. Price List usage type APS3-ImportDataSize-Bytes.')
    },
    sources: [
      { id: 'm07c-ddb-price-list', title: 'AWS Price List Bulk API: AmazonDynamoDB offer file for ap-south-1', url: SRC, date: 'published 10 Dec 2026', checked: D,
        used: 'Prices for on-demand backup storage, restores, exports and imports; confirmed the ddb.* prices in 02-facts.js (on-demand, provisioned, storage, PITR, replicated writes) and the always-free 25 WCU and 25 RCU (18,600 unit-hours a month).' },
      { id: 'm07c-ddb-capacity', title: 'DynamoDB on-demand capacity mode, provisioned capacity mode and considerations when switching (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/on-demand-capacity-mode.html', date: 'n.d.', checked: D,
        used: 'New on-demand tables sustain 4,000 writes and 12,000 reads a second; instant scaling to double the previous peak, throttling possible beyond that within 30 minutes; optional maximum throughput; switching to on-demand up to four times in a rolling 24 hours, to provisioned at any time.' },
      { id: 'm07c-ddb-warm', title: 'Understanding DynamoDB warm throughput (Amazon DynamoDB Developer Guide) and Amazon DynamoDB pricing', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/warm-throughput.html', date: 'n.d.', checked: D,
        used: 'Warm throughput is free; pre-warming costs a one-time fee of one RCU or WCU at the regional rate per unit added; values cannot be decreased.' },
      { id: 'm07c-ddb-autoscaling', title: 'Managing throughput capacity automatically with DynamoDB auto scaling (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/AutoScaling.html', date: 'n.d.', checked: D,
        used: 'Target utilisation 20 to 90 percent; scale-out after two consecutive minutes above target, scale-in after 15 data points below; several minutes to update; scalable targets, policies and alarms are not deleted with the table.' },
      { id: 'm07c-ddb-transactions', title: 'Amazon DynamoDB Transactions: how it works (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html', date: 'n.d.', checked: D,
        used: '100 actions on distinct items, 4 MB, same account and Region; two underlying reads or writes per item, also when cancelled; client tokens valid for 10 minutes; atomic only in the Region of the call for global tables.' },
      { id: 'm07c-ddb-ttl', title: 'Using time to live (TTL) in DynamoDB (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html', date: 'n.d.', checked: D,
        used: 'Expired items are deleted within a few days at no write cost and remain readable until then; stream records from the service principal dynamodb.amazonaws.com; enabling takes about an hour; UpdateTimeToLive is not idempotent.' },
      { id: 'm07c-ddb-streams', title: 'Change data capture for DynamoDB Streams (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Streams.html', date: 'n.d.', checked: D,
        used: '24-hour retention, four view types, each record exactly once, per-item ordering, one shard per partition, up to two readers per shard (one for global tables).' },
      { id: 'm07c-ddb-pitr', title: 'Point-in-time backups for DynamoDB and Restoring a DynamoDB table (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Point-in-time-recovery.html', date: 'n.d.', checked: D,
        used: 'Recovery period 1 to 35 days (default 35) at the same price; restores always create a new table; auto scaling, IAM policies, alarms, tags, streams, TTL, deletion protection and PITR must be set again.' },
      { id: 'm07c-ddb-mrsc', title: 'Multi-Region strong consistency (MRSC) and multi-Region eventual consistency (MREC) for global tables (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/global-tables-mrsc.html', date: 'n.d.', checked: D,
        used: 'MRSC needs exactly three of 15 Regions (ap-south-1 is one, ap-south-2 is not) and does not support TTL, LSIs or transactions; MREC replicates typically within a second with last-writer-wins.' },
      { id: 'm07c-ddb-bulkput', title: 'Amazon DynamoDB now supports bulk put items (AWS What\'s New)', url: 'https://aws.amazon.com/about-aws/whats-new/2026/11/amazon-dynamodb-now-supports-bulk-put-items/', date: '5 Nov 2026', checked: D,
        used: 'Generally available; loads S3 data into an existing table without using its capacity; Standard tier in all commercial Regions.' },
      { id: 'm07c-ddb-vector', title: 'Amazon DynamoDB now supports real-time vector search (AWS What\'s New)', url: 'https://aws.amazon.com/about-aws/whats-new/2026/08/amazon-dynamodb-vector-search/', date: '5 Aug 2026', checked: D,
        used: 'Vector search with vector indexes is generally available in all commercial Regions; named in the db-select cheat sheet as an option for similarity search.' },
      { id: 'm07c-timestream', title: 'Amazon Timestream for LiveAnalytics availability change (Amazon Timestream Developer Guide)', url: 'https://docs.aws.amazon.com/timestream/latest/developerguide/AmazonTimestreamForLiveAnalytics-availability-change.html', date: '20 Jun 2025', checked: D,
        used: 'LiveAnalytics is closed to new customers; new customers are pointed to Timestream for InfluxDB.' }
    ]
  });
})();
