/* Extra verified prices for lessons 7.1–7.4 (task m07a): RDS Multi-AZ options, backup storage, Extended Support
   year 3, RDS Proxy, Aurora I/O-Optimized and provisioned Aurora, Global Database writes, ElastiCache Valkey nodes
   with synchronous durability, and MemoryDB. On-demand USD for Asia Pacific (Mumbai), ap-south-1, read on
   26 Dec 2026 from the AWS Price List Bulk API offer files named in "src" (AmazonRDS published 18 Dec 2026,
   AmazonElastiCache 24 Dec 2026, AmazonMemoryDB 11 Sep 2026), each with its human pricing page in "url". */
(function () {
  var D = '2026-12-26';
  var API = 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/';
  function p(label, usd, unit, url, offer, notes) {
    return { label: label, usd: usd, unit: unit, region: 'ap-south-1', checked: D, url: url,
      src: API + offer + '/current/ap-south-1/index.json', notes: notes || '' };
  }
  var RDSPG = 'https://aws.amazon.com/rds/postgresql/pricing/';
  var AURORA = 'https://aws.amazon.com/rds/aurora/pricing/';
  var PROXY = 'https://aws.amazon.com/rds/proxy/pricing/';
  var EC = 'https://aws.amazon.com/elasticache/pricing/';
  var MDB = 'https://aws.amazon.com/memorydb/pricing/';

  COURSE.setFacts({
    prices: {
      'rds.pg.m6gd.large.hour': p('RDS for PostgreSQL db.m6gd.large, Single-AZ', 0.27, 'per hour', RDSPG, 'AmazonRDS',
        '2 vCPUs, 8 GiB memory and local NVMe storage (Graviton2). Instance hours only. Price List usage type InstanceUsage:db.m6gd.large.'),
      'rds.pg.m6gd.large.multiaz.hour': p('RDS for PostgreSQL db.m6gd.large, Multi-AZ DB instance (one standby)', 0.54, 'per hour', RDSPG, 'AmazonRDS',
        'Covers the primary and its standby, so twice the Single-AZ price. Price List usage type Multi-AZUsage:db.m6gd.large.'),
      'rds.pg.m6gd.large.cluster.hour': p('RDS for PostgreSQL db.m6gd.large, Multi-AZ DB cluster (writer and two readable standbys)', 0.742, 'per hour', RDSPG, 'AmazonRDS',
        'The price list entry for the "Multi-AZ (readable standbys)" deployment option, billed per hour for the deployment; storage is priced separately. Multi-AZ DB clusters only run on NVMe-based classes such as db.m6gd and db.r6gd. Price List usage type Multi-AZClusterUsage:db.m6gd.large.'),
      'rds.backup.gbmonth': p('RDS backup storage beyond the free allocation', 0.095, 'per GB-month', RDSPG, 'AmazonRDS',
        'Automated backups and manual snapshots are free up to 100% of the database storage you provision in the Region; only the excess is billed. Price List usage type RDS:ChargedBackupUsage.'),
      'rds.extended.vcpu.y3.hour': p('RDS Extended Support for PostgreSQL, year 3', 0.228, 'per vCPU-hour', RDSPG, 'AmazonRDS',
        'Twice the year 1 and 2 rate (rds.extended.vcpu.hour). Charged for every vCPU of every instance running the major version, Multi-AZ standbys included. Price List usage type ExtendedSupport:Yr3:PostgreSQL13.'),
      'rdsproxy.vcpu.hour': p('RDS Proxy for provisioned instances', 0.017, 'per vCPU-hour of the target instances', PROXY, 'AmazonRDS',
        'Charged for the vCPUs of the DB instances behind the proxy (RDS for PostgreSQL, MySQL, MariaDB and SQL Server, and provisioned Aurora), billed per second with a 10-minute minimum after a billable change. The default proxy endpoint is free; each extra endpoint adds interface endpoint charges. Price List usage type RDS:ProxyUsage.'),
      'rdsproxy.acu.hour': p('RDS Proxy for Aurora Serverless v2', 0.023, 'per ACU-hour of the target cluster', PROXY, 'AmazonRDS',
        'Charged for the Aurora capacity units the serverless instances behind the proxy consume. Price List usage type RDS:Proxy-ASv2-Usage.'),
      'aurora.serverless.acu.iopt.hour': p('Aurora Serverless v2 capacity (Aurora I/O-Optimized)', 0.24, 'per ACU-hour', AURORA, 'AmazonRDS',
        'One third more than Aurora Standard (aurora.serverless.acu.hour), in exchange for no I/O charges. Price List usage type Aurora:ServerlessV2IOOptimizedUsage.'),
      'aurora.storage.iopt.gbmonth': p('Aurora storage (Aurora I/O-Optimized)', 0.248, 'per GB-month', AURORA, 'AmazonRDS',
        'Charged on the storage the cluster uses; read and write I/O are included. Price List usage type Aurora:IO-OptimizedStorageUsage.'),
      'aurora.pg.r8g.large.hour': p('Aurora PostgreSQL db.r8g.large, provisioned (Aurora Standard)', 0.314, 'per hour', AURORA, 'AmazonRDS',
        '2 vCPUs and 16 GiB memory (Graviton4), the memory of about 8 ACUs. With Aurora I/O-Optimized the same instance costs 0.408 per hour. Storage and I/O are extra. Price List usage type InstanceUsage:db.r8g.large.'),
      'aurora.global.rwio.million': p('Aurora Global Database replicated write I/O', 0.22, 'per million replicated write I/Os', AURORA, 'AmazonRDS',
        'Charged for writes replicated from the primary Region to each secondary Region, on top of inter-Region data transfer. Price List usage type Aurora:ReplicatedWriteIO.'),
      'elasticache.r7g.large.valkey.hour': p('ElastiCache cache.r7g.large node, Valkey', 0.1792, 'per node-hour', EC, 'AmazonElastiCache',
        '2 vCPUs and about 13 GiB memory (Graviton3), 20% less than the same node with Redis OSS or Memcached. Price List usage type NodeUsage:cache.r7g.large.'),
      'elasticache.r7g.large.valkey.syncdur.hour': p('ElastiCache synchronous durability, cache.r7g.large Valkey node', 0.0323, 'per node-hour', EC, 'AmazonElastiCache',
        'Added to every node-hour of a node-based Valkey 9.0+ cluster that uses synchronous writes to the Multi-AZ transactional log (18% of the node price); asynchronous durability has no extra charge. Price List usage type SyncDurability-NodeUsage:cache.r7g.large.'),
      'memorydb.r7g.large.valkey.hour': p('MemoryDB db.r7g.large node, Valkey', 0.2219, 'per node-hour', MDB, 'AmazonMemoryDB',
        'Data written is free up to 10 TB a month for Valkey, then 0.04 per GB; snapshot storage beyond the free allocation is 0.023 per GB-month. Price List usage type NodeUsage:db.r7g.large:Valkey.')
    },
    sources: [
      { id: 'm07a-price-list', title: 'AWS Price List Bulk API, ap-south-1 offer files for AmazonRDS, AmazonElastiCache and AmazonMemoryDB', url: 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonRDS/current/ap-south-1/index.json', date: 'published 18 Dec 2026 (RDS), 24 Dec 2026 (ElastiCache), 11 Sep 2026 (MemoryDB)', checked: D, used: 'The 14 prices added for lessons 7.1–7.4 (RDS Multi-AZ options, backup storage, Extended Support year 3, RDS Proxy, Aurora I/O-Optimized and db.r8g.large, Global Database writes, ElastiCache Valkey nodes and synchronous durability, MemoryDB).' },
      { id: 'm07a-proxy-pricing', title: 'Amazon RDS Proxy pricing', url: 'https://aws.amazon.com/rds/proxy/pricing/', date: 'n.d.', checked: D, used: 'Priced per vCPU-hour of the underlying provisioned instances and per ACU-hour for Aurora Serverless; per-second billing with a 10-minute minimum; extra endpoints are billed as PrivateLink interface endpoints.' },
      { id: 'm07a-elasticache-pricing', title: 'Amazon ElastiCache pricing', url: 'https://aws.amazon.com/elasticache/pricing/', date: 'page data 24 Dec 2026', checked: D, used: 'Serverless minimums (100 MB for Valkey, 1 GB for Redis OSS and Memcached), 1 ECPU per KB transferred, durability options on Valkey 9.0 (synchronous writes 18% extra), and Redis OSS Extended Support premiums of 80% (years 1–2) and 160% (year 3).' }
    ]
  });
})();
