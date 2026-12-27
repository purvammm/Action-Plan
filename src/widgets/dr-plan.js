/* DR strategy planner logic for the 'dr-planner' widget (A8 item 8). Simulated estimates, no DOM.
   Global `DrPlan` in the browser, module.exports in Node (uses Tokens.formatUsd from src/lib/tokens.js).
   plan(model, prices) returns estimated RPO and RTO ranges with the reasoning, the monthly standby cost range
   (computed from the shared price table where a price exists; anything else is listed as "price not available in
   this build"), a failover timeline (detect, decide, promote, scale, switch traffic, verify; manual and automated
   steps), a failback checklist, warnings and sources. Simulated estimates; the M13 drill measures the real numbers.
   Sources, all read on 23 Dec 2026:
   - Disaster Recovery of Workloads on AWS: Recovery in the Cloud (AWS whitepaper, published 12 Feb 2021)
     https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html
     (the four strategies; pilot light keeps data live and servers switched off; warm standby runs a scaled-down,
     fully working copy; active/active has no failover as such; Aurora global database replicates with typical
     latency under a second and a secondary can be promoted in less than one minute; manually initiated failover is
     often used; prefer data plane operations; automatic failover on health checks should be used with caution;
     replication also copies corruption, so keep point-in-time backups) and
     https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/business-continuity-plan-bcp.html (RTO, RPO).
   - https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication.html: S3 RTC replicates 99.99 percent of new
     objects within 15 minutes, backed by an SLA (the RTC page, .../replication-time-control.html, says 99.9 percent
     and "most objects in seconds"); https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication-troubleshoot.html:
     without RTC the majority of objects replicate within 15 minutes and large objects can take several hours.
   - https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/global-tables-mrec.html: MREC copies a change to
     the other replicas typically within a second or less, and the RPO depends on that delay;
     https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/global-tables-mrsc.html: MRSC gives an RPO of zero
     for acknowledged writes with exactly three Regions from a list of 15 that includes ap-south-1 but not ap-south-2;
     https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/global-tables-billing.html (read 26 Dec 2026):
     replicated writes are billed in every replica Region, and replication between them has no data transfer charge.
   - https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-global-database-disaster-recovery.html:
     Aurora Global Database RPO is typically measured in seconds and RTO can be in the order of minutes.
   - https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.XRgn.html (cross-Region replicas lag more)
     and https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.Promote.html (promotion reboots the
     instance and takes several minutes or longer, depending on its size).
   - https://docs.aws.amazon.com/aws-backup/latest/devguide/cross-region-backup.html (the first copy is full, later
     copies of incremental resources are incremental).
   - https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/high_availability_origin_failover.html (origin
     groups fail over GET, HEAD and OPTIONS only; by default CloudFront tries the primary for up to 30 seconds, 3
     connection attempts of 10 seconds, on every request).
   - https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/dns-failover-determining-health-of-endpoints.html (checks
     every 10 or 30 seconds; unhealthy after the failure threshold, default 3; healthy if more than 18% of checkers agree).
   - https://docs.aws.amazon.com/global-accelerator/latest/dg/introduction-how-it-works.html (new connections move to a
     healthy endpoint at once; established TCP connections stay until the 340-second idle timeout) and
     https://docs.aws.amazon.com/global-accelerator/latest/dg/about-endpoint-groups-health-check-options.html.
   Labelled estimates (no document gives them): snapshot and backup restore and copy times, replica lag ranges,
   compute start-up and scale-out times, DNS cache delays, human decision and verification times. */
(function (root) {
  'use strict';
  var Tokens = root.Tokens;
  if (!Tokens && typeof require === 'function') { try { Tokens = require('../lib/tokens.js'); } catch (e) { Tokens = null; } }

  var MIN = 60, HOUR = 3600, HOURS_MONTH = 730;
  var LABEL = 'Simulated estimates; the M13 drill measures the real numbers.';
  var MISSING = 'price not available in this build';
  var CHECKED = '2026-12-23';
  var REGIONS = { primary: { code: 'ap-south-1', name: 'Asia Pacific (Mumbai)' }, recovery: { code: 'ap-south-2', name: 'Asia Pacific (Hyderabad)' } };

  var SOURCES = {
    wp: { title: 'Disaster Recovery of Workloads on AWS: Recovery in the Cloud (AWS whitepaper, 12 Feb 2021)', url: 'https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html' },
    wpObjectives: { title: 'DR whitepaper: recovery objectives (RTO and RPO)', url: 'https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/business-continuity-plan-bcp.html' },
    s3repl: { title: 'Amazon S3 User Guide: replicating objects (S3 RTC)', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication.html' },
    s3trouble: { title: 'Amazon S3 User Guide: troubleshooting replication', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication-troubleshoot.html' },
    ddbMrec: { title: 'DynamoDB Developer Guide: global tables, multi-Region eventual consistency', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/global-tables-mrec.html' },
    ddbMrsc: { title: 'DynamoDB Developer Guide: global tables, multi-Region strong consistency', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/global-tables-mrsc.html' },
    aurora: { title: 'Aurora User Guide: switchover or failover in Aurora Global Database', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-global-database-disaster-recovery.html' },
    rdsXr: { title: 'RDS User Guide: read replicas in a different AWS Region', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.XRgn.html' },
    rdsPromote: { title: 'RDS User Guide: promoting a read replica', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.Promote.html' },
    backup: { title: 'AWS Backup Developer Guide: creating backup copies across AWS Regions', url: 'https://docs.aws.amazon.com/aws-backup/latest/devguide/cross-region-backup.html' },
    cf: { title: 'CloudFront Developer Guide: origin failover', url: 'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/high_availability_origin_failover.html' },
    r53: { title: 'Route 53 Developer Guide: how health checks determine health', url: 'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/dns-failover-determining-health-of-endpoints.html' },
    ga: { title: 'Global Accelerator Developer Guide: how it works', url: 'https://docs.aws.amazon.com/global-accelerator/latest/dg/introduction-how-it-works.html' },
    gaHc: { title: 'Global Accelerator Developer Guide: health check options', url: 'https://docs.aws.amazon.com/global-accelerator/latest/dg/about-endpoint-groups-health-check-options.html' }
  };

  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function mk(o, extra) { if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; }); return o; }
  function num(v, d) { var n = typeof v === 'number' ? v : parseFloat(v); return isFinite(n) && n >= 0 ? n : (d === undefined ? 0 : d); }
  function formatUsd(v) {
    if (Tokens && typeof Tokens.formatUsd === 'function') return Tokens.formatUsd(v);
    return typeof v === 'number' && isFinite(v) ? 'USD ' + v.toFixed(2) : 'USD ?';
  }
  function fmtDuration(s) {
    s = Math.max(0, Math.round(s));
    if (s === 0) return '0 s';
    if (s < 120) return s + ' s';
    if (s < 10 * MIN) return String(Math.round(s / 30) / 2) + ' min';
    if (s < 90 * MIN) return Math.round(s / MIN) + ' min';
    var h = s / HOUR;
    return (h < 10 ? String(Math.round(h * 2) / 2) : String(Math.round(h))) + ' h';
  }
  function fmtRange(a, b) { return a === b ? fmtDuration(a) : fmtDuration(a) + ' to ' + fmtDuration(b); }
  function hours(n) { return n === 1 ? '1 hour' : n + ' hours'; }

  function F(key, label, def, extra) { return mk({ key: key, label: label, def: def, type: 'number', min: 0, step: 'any' }, extra); }
  function S(key, label, def, options) { return { key: key, label: label, def: def, type: 'select', options: options }; }
  function B(key, label, def) { return { key: key, label: label, def: def, type: 'bool' }; }

  // ------------------------------------------------------------------ choices
  var STRATEGIES = {
    'backup-restore': { label: 'Backup and restore', blurb: 'Backups are copied to the recovery Region; the rest is deployed from code after the disaster. The whitepaper puts RPO and RTO in hours.' },
    'pilot-light': { label: 'Pilot light', blurb: 'Data is replicated live; the application is deployed but switched off until failover. RPO and RTO in tens of minutes.' },
    'warm-standby': { label: 'Warm standby', blurb: 'A scaled-down but fully working copy runs all the time; failover only scales it up. RPO and RTO in minutes.' },
    'active-active': { label: 'Multi-site active/active', blurb: 'Both Regions serve users all the time; losing one moves its users to the other. Near-zero RPO and RTO.' }
  };
  var ORDER = ['active-active', 'warm-standby', 'pilot-light', 'backup-restore'];

  var STORES = {
    's3': { label: 'S3 Cross-Region Replication', fields: [B('rtc', 'Replication Time Control (RTC)', false), F('gb', 'Data stored (GB)', 5), F('changeGb', 'New or changed data per month (GB)', 1), F('objects', 'New objects per month', 10000, { step: 1 })] },
    'ddb-global': { label: 'DynamoDB global table (MREC)', fields: [F('gb', 'Table size (GB)', 1), F('writes', 'Write units per month', 1000000, { step: 1 })] },
    'rds-replica': { label: 'RDS cross-Region read replica', fields: [F('gb', 'Storage (GB)', 20), F('changeGb', 'Replicated changes per month (GB)', 5)] },
    'rds-snapshot': { label: 'RDS snapshot copy to the recovery Region', fields: [F('gb', 'Database size (GB)', 20), F('changeGb', 'Changed data per month (GB)', 5), F('interval', 'Hours between snapshot copies', 24, { step: 1 })] },
    'aurora-global': { label: 'Aurora Global Database', fields: [F('gb', 'Storage used (GB)', 20), F('changeGb', 'Replicated changes per month (GB)', 5), F('io', 'Write I/Os per month (millions)', 1)] },
    'backup-copy': { label: 'AWS Backup cross-Region copy', fields: [F('gb', 'Backup size (GB)', 20), F('changeGb', 'Changed data per month (GB)', 5), F('interval', 'Hours between backups', 24, { step: 1 })] }
  };
  var LIVE = { 'ddb-global': true, 'rds-replica': true, 'aurora-global': true };
  var BACKUPS = { 'rds-snapshot': true, 'backup-copy': true };

  var EC2 = [['t4g.small', 't4g.small'], ['t4g.micro', 't4g.micro'], ['t3.small', 't3.small'], ['m8g.large', 'm8g.large'], ['c8g.large', 'c8g.large'], ['m7i-flex.large', 'm7i-flex.large']];
  var COMPUTE = {
    asg: { label: 'EC2 Auto Scaling group', unit: 'instances', fields: [F('count', 'Production instances', 4, { step: 1 }), S('instance', 'Instance type', 't4g.small', EC2)] },
    fargate: { label: 'ECS on Fargate', unit: 'tasks', fields: [F('count', 'Production tasks', 4, { step: 1 }), F('vcpu', 'vCPU per task', 0.5, { step: 0.25 }), F('gb', 'Memory per task (GB)', 1, { step: 0.5 }), S('arch', 'Architecture', 'arm', [['arm', 'Arm (Graviton)'], ['x86', 'x86']])] },
    lambda: { label: 'Lambda functions', unit: 'functions', fields: [] }
  };
  var ENTRY = {
    route53: { label: 'Route 53 failover records' },
    cloudfront: { label: 'CloudFront origin group' },
    ga: { label: 'Global Accelerator' }
  };
  var DECISIONS = { manual: 'Manual: the on-call engineer starts the runbook', auto: 'Automatic: an alarm starts the runbook' };

  function defaultsOf(fields) { var q = {}; fields.forEach(function (f) { q[f.key] = f.def; }); return q; }
  function normalise(fields, q) {
    var out = defaultsOf(fields);
    fields.forEach(function (f) {
      var v = q ? q[f.key] : undefined;
      if (v === undefined || v === null || v === '') return;
      if (f.type === 'number') out[f.key] = num(v, f.def);
      else if (f.type === 'bool') out[f.key] = v === true || v === 'true';
      else if (f.options.some(function (o) { return o[0] === v; })) out[f.key] = v;
    });
    return out;
  }
  function storeQ(id, q) { return normalise(STORES[id].fields, q); }
  function computeQ(c) {
    var type = c && COMPUTE[c.type] ? c.type : 'asg';
    var q = normalise(COMPUTE[type].fields, c);
    q.type = type;
    return q;
  }

  // ------------------------------------------------------------------ per data store: RPO, recovery step, standby cost, failback
  function storeRpo(id, q) {
    switch (id) {
      case 's3': return q.rtc
        ? { min: 15, max: 15 * MIN, why: 'S3 RTC replicates most new objects in seconds and 99.9% of them within 15 minutes (the figure on the RTC page and in its SLA).', src: 's3repl' }
        : { min: MIN, max: 3 * HOUR, estimate: true, why: 'Without RTC replication has no time commitment: the majority of objects replicate within 15 minutes, but large objects can take several hours.', src: 's3trouble' };
      case 'ddb-global': return { min: 1, max: MIN, estimate: true, why: 'A global table (MREC) copies each change to the other replicas typically within a second or less; the RPO is the replication delay at the moment of failure (watch the ReplicationLatency metric).', src: 'ddbMrec' };
      case 'aurora-global': return { min: 1, max: MIN, estimate: true, why: 'Aurora Global Database replicates with a typical lag under a second, and its RPO is typically measured in seconds; Aurora PostgreSQL can enforce an upper bound with the rds.global_db_rpo parameter.', src: 'aurora' };
      case 'rds-replica': return { min: 5, max: 5 * MIN, estimate: true, why: 'A cross-Region read replica replicates asynchronously and lags more than a replica in the same Region; the RPO is the replica lag when the primary is lost.', src: 'rdsXr' };
      case 'rds-snapshot': return { min: 15 * MIN, max: q.interval * HOUR + 2 * HOUR, estimate: true, why: 'Everything written after the last snapshot that reached ' + REGIONS.recovery.code + ' is lost: up to ' + hours(q.interval) + ' between copies, plus the copy time (15 minutes to 2 hours, an estimate).', src: 'wp' };
      case 'backup-copy': return { min: 10 * MIN, max: q.interval * HOUR + 2 * HOUR, estimate: true, why: 'Data written after the last backup copy is lost: up to ' + hours(q.interval) + ' between backups, plus the copy time (an estimate). The first copy is full; later copies are incremental.', src: 'backup' };
    }
    return { min: 0, max: 0, why: '' };
  }
  function storeRecovery(id) {
    switch (id) {
      case 's3': return { min: 0, max: 0, who: 'automated', title: 'Use the replica bucket', text: 'Nothing to promote: the replica bucket in ' + REGIONS.recovery.code + ' is already readable. Point writes at it (the origin group handles reads).', src: 's3repl' };
      case 'ddb-global': return { min: 0, max: 0, who: 'automated', title: 'Write to the ' + REGIONS.recovery.code + ' replica', text: 'Nothing to promote: every MREC replica accepts writes. Items written in ' + REGIONS.primary.code + ' but not yet replicated are missing until that Region returns.', src: 'ddbMrec' };
      case 'aurora-global': return { min: MIN, max: 5 * MIN, who: 'automated', title: 'Fail over the Aurora global database', text: 'The runbook promotes the ' + REGIONS.recovery.code + ' secondary cluster to primary: under a minute in the whitepaper, in the order of minutes in the Aurora User Guide.', src: 'aurora' };
      case 'rds-replica': return { min: 5 * MIN, max: 30 * MIN, estimate: true, who: 'automated', title: 'Promote the RDS read replica', text: 'RDS reboots the replica and makes it a standalone primary: several minutes or longer, depending on its size. The old primary cannot rejoin as it is.', src: 'rdsPromote' };
      case 'rds-snapshot': return { min: 20 * MIN, max: 2 * HOUR, estimate: true, who: 'automated', title: 'Restore the latest copied snapshot', text: 'Restore the snapshot to a new DB instance in ' + REGIONS.recovery.code + '. The time grows with the database size (an estimate; measure it in a drill).', src: 'wp' };
      case 'backup-copy': return { min: 30 * MIN, max: 4 * HOUR, estimate: true, who: 'automated', title: 'Restore from the copied backups', text: 'Restore each resource from the recovery points in the ' + REGIONS.recovery.code + ' vault (an estimate; it depends on the resource type and size).', src: 'backup' };
    }
    return null;
  }
  // A cost part: low and high quantities of one price (or of two prices), cost = usd × qty / per.
  function P(group, label, lowPrice, lowQty, highPrice, highQty, per, unit, note) {
    return { group: group, label: label, low: { price: lowPrice, qty: lowQty }, high: { price: highPrice, qty: highQty }, per: per || 1, unit: unit || '', note: note || '' };
  }
  function P1(group, label, price, qty, per, unit, note) { return P(group, label, price, qty, price, qty, per, unit, note); }
  var XFER = 'Replication traffic, Mumbai to Hyderabad';
  function storeCost(id, q) {
    var g = STORES[id].label;
    switch (id) {
      case 's3': return [
        P(g, 'Replica storage in ' + REGIONS.recovery.code, 's3.standard-ia.gbmonth', q.gb, 's3.standard.gbmonth', q.gb, 1, 'GB-month', 'Low: replicas kept in S3 Standard-IA; high: S3 Standard.'),
        P1(g, XFER, 'data.interregion.gb', q.changeGb, 1, 'GB'),
        P1(g, 'PUT requests for the replicas', 's3.put.1k', q.objects, 1000, 'requests')
      ].concat(q.rtc ? [P1(g, 'S3 RTC charge per GB replicated', 's3.rtc.transfer.gb', q.changeGb, 1, 'GB', 'Charged on top of the replication traffic, the PUT requests and the replica storage.')] : []);
      case 'ddb-global': return [
        P1(g, 'Replicated writes in ' + REGIONS.recovery.code, 'ddb.global.rwru.million', q.writes, 1e6, 'rWRUs', 'DynamoDB charges no cross-Region data transfer for replicating a global table.'),
        P1(g, 'Replica storage', 'ddb.storage.gbmonth', q.gb, 1, 'GB-month', 'The price notes mention a free storage allowance per Region; it is not subtracted here.')
      ];
      case 'rds-replica': return [
        P(g, 'Replica instance db.t4g.micro (Single-AZ to Multi-AZ)', 'rds.pg.t4g.micro.hour', HOURS_MONTH, 'rds.pg.t4g.micro.multiaz.hour', HOURS_MONTH, 1, 'h', 'db.t4g.micro is the only RDS class in this build\u2019s price table.'),
        P(g, 'Replica gp3 storage', 'rds.gp3.gbmonth', q.gb, 'rds.gp3.gbmonth', q.gb * 2, 1, 'GB-month', 'Multi-AZ storage is charged at twice the Single-AZ rate.'),
        P1(g, XFER, 'data.interregion.gb', q.changeGb, 1, 'GB')
      ];
      case 'rds-snapshot': return [
        P1(g, 'Snapshot storage in ' + REGIONS.recovery.code, 'rds.snapshot.gbmonth', q.gb, 1, 'GB-month'),
        P1(g, 'Snapshot copy traffic (incremental after the first full copy)', 'data.interregion.gb', q.changeGb, 1, 'GB')
      ];
      case 'aurora-global': return [
        P(g, 'Secondary cluster capacity, 0.5 to 2 ACUs', 'aurora.serverless.acu.hour', 0.5 * HOURS_MONTH, 'aurora.serverless.acu.hour', 2 * HOURS_MONTH, 1, 'ACU-hours', 'Low: minimum capacity with no reader; high: a reader sized to take over.'),
        P1(g, 'Secondary storage', 'aurora.storage.gbmonth', q.gb, 1, 'GB-month'),
        P1(g, XFER, 'data.interregion.gb', q.changeGb, 1, 'GB'),
        P1(g, 'Replicated write I/Os in ' + REGIONS.recovery.code, 'aurora.global.rwio.million', q.io * 1e6, 1e6, 'I/Os')
      ];
      case 'backup-copy': return [
        P1(g, 'Copied backups in ' + REGIONS.recovery.code + ' (warm storage)', 'backup.warm.gbmonth', q.gb, 1, 'GB-month', 'This is the price for S3 backups; other resource types have their own backup storage prices.'),
        P1(g, 'Copy traffic (incremental after the first full copy)', 'data.interregion.gb', q.changeGb, 1, 'GB')
      ];
    }
    return [];
  }
  function storeFailback(id) {
    switch (id) {
      case 's3': return 'S3: replicate the objects written in ' + REGIONS.recovery.code + ' back to the primary bucket (a replication rule in the other direction, plus S3 Batch Replication for objects created during the outage).';
      case 'ddb-global': return 'DynamoDB: confirm the ' + REGIONS.primary.code + ' replica has caught up (ReplicationLatency, item counts for a sample of keys); the global table replicates in both directions once the Region is back.';
      case 'rds-replica': return 'RDS: the old primary cannot rejoin. Create a new cross-Region read replica in ' + REGIONS.primary.code + ' from the promoted instance, let it catch up, then promote it in a planned window.';
      case 'rds-snapshot': return 'RDS: take a final snapshot in ' + REGIONS.recovery.code + ', copy it to ' + REGIONS.primary.code + ', restore it and reconcile writes made after the snapshot.';
      case 'aurora-global': return 'Aurora: add ' + REGIONS.primary.code + ' back as a secondary Region, wait for it to catch up, then use a switchover (planned, without data loss) to move the writer back.';
      case 'backup-copy': return 'AWS Backup: back up the data created in ' + REGIONS.recovery.code + ', copy it to ' + REGIONS.primary.code + ' and restore it there before moving traffic.';
    }
    return '';
  }

  // ------------------------------------------------------------------ detect, decide, scale, switch, verify
  var DETECT = {
    route53: { min: 30, max: 90, who: 'automated', title: 'Route 53 health checks fail', text: 'Health checkers probe the primary endpoint every 10 or 30 seconds; after 3 consecutive failures (the default threshold) it is unhealthy, and the CloudWatch alarm on the health check pages the on-call engineer.', src: 'r53' },
    cloudfront: { min: 0, max: 30, who: 'automated', title: 'CloudFront sees the primary origin fail', text: 'Each GET, HEAD or OPTIONS request that gets a failover status code or times out is retried on the secondary origin. By default CloudFront tries the primary for up to 30 seconds (3 connection attempts of 10 seconds) on every request.', src: 'cf' },
    ga: { min: 30, max: 90, who: 'automated', title: 'Global Accelerator health checks fail', text: 'Health checks run at the interval and threshold count you set (here every 10 to 30 seconds, 3 failures); the endpoint group in ' + REGIONS.primary.code + ' is then unhealthy.', src: 'gaHc' }
  };
  var SWITCH = {
    route53: { min: MIN, max: 5 * MIN, estimate: true, who: 'automated', title: 'DNS answers move to ' + REGIONS.recovery.code, text: 'Route 53 answers with the secondary failover record once the primary is unhealthy; clients move as their DNS caches expire (a 60-second TTL here; some resolvers keep answers longer).', src: 'r53' },
    cloudfront: { min: 0, max: 30, who: 'automated', title: 'Requests go to the secondary origin', text: 'Automatic and per request for GET, HEAD and OPTIONS. Every request still tries the primary first, so lower the connection timeout and attempts. POST /orders does not fail over: the API needs its own switch (a Route 53 record or an ARC routing control).', src: 'cf' },
    ga: { min: 0, max: MIN, who: 'automated', title: 'New connections go to ' + REGIONS.recovery.code, text: 'Global Accelerator sends new connections to the healthy endpoint group at once; established TCP connections stay until they close or reach the 340-second idle timeout.', src: 'ga' }
  };
  var DECIDE = {
    manual: { min: 5 * MIN, max: 30 * MIN, estimate: true, who: 'manual', title: 'Decide to fail over', text: 'The on-call engineer confirms a Regional problem (alarms, the AWS Health Dashboard), declares a disaster and starts the automated runbook. The whitepaper notes that manually initiated failover is often used.', src: 'wp' },
    auto: { min: 0, max: MIN, who: 'automated', title: 'The alarm starts the runbook', text: 'No human in the loop: fast, but a false alarm also fails over. The whitepaper advises caution with automatic failover.', src: 'wp' }
  };
  var VERIFY = { min: 5 * MIN, max: 15 * MIN, estimate: true, who: 'manual', title: 'Verify the recovered service', text: 'Smoke tests before declaring recovery: load the storefront, place a test order and read it back, check error rates and replication status.' };
  var SCALE = {
    asg: { 'backup-restore': [20 * MIN, 60 * MIN], 'pilot-light': [5 * MIN, 15 * MIN], 'warm-standby': [3 * MIN, 10 * MIN], 'active-active': [0, 3 * MIN] },
    fargate: { 'backup-restore': [15 * MIN, 45 * MIN], 'pilot-light': [3 * MIN, 10 * MIN], 'warm-standby': [MIN, 5 * MIN], 'active-active': [0, 2 * MIN] },
    lambda: { 'backup-restore': [10 * MIN, 30 * MIN], 'pilot-light': [MIN, 5 * MIN], 'warm-standby': [0, 2 * MIN], 'active-active': [0, MIN] }
  };
  function scaleText(strategy, c) {
    var n = Math.max(1, Math.round(c.count || 1));
    var units = c.type === 'asg' ? n + ' ' + c.instance + ' instances' : c.type === 'fargate' ? n + ' Fargate tasks' : 'the functions';
    if (strategy === 'backup-restore') return 'Deploy the application stacks in ' + REGIONS.recovery.code + ' from code (CDK or CloudFormation), then start ' + units + '.';
    if (strategy === 'pilot-light') {
      if (c.type === 'asg') return 'Raise the Auto Scaling group from 0 to ' + units + '; they boot, run user data and pass the load balancer health checks.';
      if (c.type === 'fargate') return 'Raise the ECS service from 0 to ' + units + '; the tasks pull the image and pass health checks.';
      return 'Switch the deployed functions on (enable the event source mappings, lift reserved concurrency of zero) and let them scale.';
    }
    if (strategy === 'warm-standby') {
      if (c.type === 'lambda') return 'Lambda scales with the traffic; raise the concurrency quota in ' + REGIONS.recovery.code + ' before you need it.';
      return 'Scale the standby from its minimum to full production size (' + units + ').';
    }
    return 'The surviving Region takes all users; auto scaling adds capacity for the extra load.';
  }

  // standby compute, by strategy: [low units, high units, load balancers low, high]
  function standbyUnits(strategy, n) {
    if (strategy === 'backup-restore') return [0, 0, 0, 0];
    if (strategy === 'pilot-light') return [0, 0, 0, 1];
    if (strategy === 'warm-standby') return [1, Math.max(1, Math.ceil(n / 2)), 1, 1];
    return [n, n, 1, 1];
  }
  function computeCost(strategy, c) {
    if (c.type === 'lambda') return [];
    var n = Math.max(1, Math.round(c.count || 1));
    var u = standbyUnits(strategy, n);
    var g = COMPUTE[c.type].label;
    var parts = [];
    var note = strategy === 'warm-standby' ? 'Low: one ' + (c.type === 'asg' ? 'instance' : 'task') + '; high: half of production.' : strategy === 'active-active' ? 'The second Region runs at full production size.' : '';
    if (c.type === 'asg') parts.push(P(g, 'Standby instances, ' + c.instance, 'ec2.' + c.instance + '.hour', u[0] * HOURS_MONTH, 'ec2.' + c.instance + '.hour', u[1] * HOURS_MONTH, 1, 'instance-hours', note));
    else {
      parts.push(P(g, 'Standby tasks: vCPU', 'fargate.vcpu.hour.' + c.arch, u[0] * c.vcpu * HOURS_MONTH, 'fargate.vcpu.hour.' + c.arch, u[1] * c.vcpu * HOURS_MONTH, 1, 'vCPU-hours', note));
      parts.push(P(g, 'Standby tasks: memory', 'fargate.gb.hour.' + c.arch, u[0] * c.gb * HOURS_MONTH, 'fargate.gb.hour.' + c.arch, u[1] * c.gb * HOURS_MONTH, 1, 'GB-hours'));
    }
    var lbNote = strategy === 'pilot-light' ? 'Low: created at failover; high: kept ready.' : '';
    parts.push(P('Load balancer', 'Application Load Balancer in ' + REGIONS.recovery.code, 'elb.alb.hour', u[2] * HOURS_MONTH, 'elb.alb.hour', u[3] * HOURS_MONTH, 1, 'h', lbNote));
    parts.push(P('Load balancer', 'Its public IPv4 addresses (two AZs)', 'vpc.ipv4.hour', u[2] * 2 * HOURS_MONTH, 'vpc.ipv4.hour', u[3] * 2 * HOURS_MONTH, 1, 'address-hours'));
    return parts.filter(function (p) { return p.low.qty > 0 || p.high.qty > 0; });
  }
  function entryCost(entry) {
    if (entry === 'route53') return [P('Entry point', 'Route 53 health checks (two)', 'route53.healthcheck.month', 0, 'route53.healthcheck.month', 2, 1, 'health checks', 'Low: inside the free health checks of AWS endpoints (price notes); high: charged.')];
    if (entry === 'ga') return [P1('Entry point', 'Global Accelerator fixed fee', 'ga.accelerator.hour', HOURS_MONTH, 1, 'h', 'Plus a data transfer-premium per GB, which is not in this build\u2019s price table.')];
    return [];
  }
  function priceParts(parts, prices) {
    var rows = [], missing = [], low = 0, high = 0;
    parts.forEach(function (p) {
      var pl = prices[p.low.price], ph = prices[p.high.price];
      var ok = pl && typeof pl.usd === 'number' && isFinite(pl.usd) && ph && typeof ph.usd === 'number' && isFinite(ph.usd);
      var ids = p.low.price === p.high.price ? [p.low.price] : [p.low.price, p.high.price];
      var row = { group: p.group, label: p.label, priceIds: ids, unit: p.unit, note: p.note, lowQty: p.low.qty, highQty: p.high.qty, missing: !ok };
      if (!ok) { row.low = 0; row.high = 0; row.priceText = MISSING; rows.push(row); missing.push(row); return; }
      row.low = pl.usd * p.low.qty / p.per;
      row.high = ph.usd * p.high.qty / p.per;
      row.sources = ids.map(function (id) { var x = prices[id]; return { id: id, usd: x.usd, unit: x.unit || '', region: x.region || '', checked: x.checked || '', url: x.url || '' }; });
      low += row.low; high += row.high;
      rows.push(row);
    });
    return { rows: rows, missing: missing, low: low, high: high };
  }

  // ------------------------------------------------------------------ the plan
  function normaliseModel(m) {
    var out = { id: m.id || 'custom', title: m.title || '', intro: m.intro || '', strategy: STRATEGIES[m.strategy] ? m.strategy : 'pilot-light', stores: {}, compute: computeQ(m.compute),
      entry: ENTRY[m.entry] ? m.entry : 'route53', decision: m.decision === 'auto' ? 'auto' : 'manual',
      targets: { rpo: num(m.targets && m.targets.rpo, 15), rto: num(m.targets && m.targets.rto, 60) } };
    Object.keys(STORES).forEach(function (id) { if (m.stores && m.stores[id]) out.stores[id] = storeQ(id, m.stores[id]); });
    return out;
  }
  function verdict(r, targetSec) {
    if (!(targetSec > 0) || r.max === null) return null;
    if (r.max <= targetSec) return 'meets';
    if (r.min > targetSec) return 'misses';
    return 'may miss';
  }
  function plan(model, prices) {
    var m = normaliseModel(model || {});
    prices = prices || {};
    var ids = Object.keys(m.stores);
    var st = m.strategy, c = m.compute;
    var warnings = [], notes = [];

    // RPO: the store that can lose the most data decides.
    var by = ids.map(function (id) { var r = storeRpo(id, m.stores[id]); return mk({ store: id, label: STORES[id].label }, r); });
    var rpo = { min: null, max: null, by: by };
    by.forEach(function (r) { rpo.min = rpo.min === null ? r.min : Math.max(rpo.min, r.min); rpo.max = rpo.max === null ? r.max : Math.max(rpo.max, r.max); });
    if (by.length) {
      var worst = by.slice().sort(function (a, b) { return b.max - a.max; })[0];
      rpo.why = 'The data store that can lose the most data sets the RPO: ' + worst.label + ' (up to ' + fmtDuration(worst.max) + ').';
    } else rpo.why = 'No data store is replicated or backed up, so there is no recovery point.';
    rpo.target = m.targets.rpo * MIN;
    rpo.verdict = verdict(rpo, rpo.target);

    // Timeline and RTO: detect + decide + the slower of (data recovery, compute) + switch + verify.
    var aa = st === 'active-active';
    var steps = [];
    var det = DETECT[m.entry];
    steps.push(mk({ phase: 'detect' }, det));
    var dec = aa ? { min: 0, max: 0, who: 'automated', title: 'No failover decision', text: 'Both Regions already serve users; health checks take the failed Region out of routing without a decision. Someone still declares the incident.', src: 'wp' } : DECIDE[m.decision];
    steps.push(mk({ phase: 'decide' }, dec));
    var promote = ids.map(function (id) { return mk({ phase: 'promote', store: id }, storeRecovery(id)); });
    if (!promote.length) promote.push({ phase: 'promote', min: 0, max: 0, who: 'manual', title: 'No data to recover', text: 'Pick at least one data store.' });
    promote.forEach(function (s) { steps.push(s); });
    var sc = SCALE[c.type][st];
    steps.push({ phase: 'scale', min: sc[0], max: sc[1], estimate: true, who: 'automated', parallel: true, title: aa ? 'Absorb the extra load' : 'Bring compute to full size', text: scaleText(st, c) });
    steps.push(mk({ phase: 'switch' }, SWITCH[m.entry]));
    var ver = aa ? { min: 0, max: 0, who: 'manual', title: 'Verify while users are served', text: 'Users are already on the surviving Region, so verification is off the critical path: watch error rates and replication.', src: 'wp' } : VERIFY;
    steps.push(mk({ phase: 'verify' }, ver));

    var pMin = Math.max.apply(null, promote.map(function (s) { return s.min; }));
    var pMax = Math.max.apply(null, promote.map(function (s) { return s.max; }));
    var t0 = [0, 0];
    function seqStep(s, start) { s.start = [start[0], start[1]]; s.end = [start[0] + s.min, start[1] + s.max]; return s.end; }
    var t = seqStep(steps[0], t0);
    t = seqStep(steps[1], t);
    var afterDecide = t;
    steps.filter(function (s) { return s.phase === 'promote' || s.phase === 'scale'; }).forEach(function (s) { seqStep(s, afterDecide); });
    var parEnd = [afterDecide[0] + Math.max(pMin, sc[0]), afterDecide[1] + Math.max(pMax, sc[1])];
    var sw = steps.filter(function (s) { return s.phase === 'switch'; })[0];
    t = seqStep(sw, parEnd);
    var vf = steps.filter(function (s) { return s.phase === 'verify'; })[0];
    t = seqStep(vf, t);
    var rto = { min: t[0], max: t[1], target: m.targets.rto * MIN };
    rto.verdict = verdict(rto, rto.target);
    var parts = [
      { phase: 'detect', label: 'detect', max: det.max }, { phase: 'decide', label: 'the decision', max: dec.max },
      { phase: 'promote', label: 'data recovery', max: pMax }, { phase: 'scale', label: 'compute scale-out', max: sc[1] },
      { phase: 'switch', label: 'the traffic switch', max: SWITCH[m.entry].max }, { phase: 'verify', label: 'verification', max: ver.max }
    ];
    var biggest = parts.slice().sort(function (a, b) { return b.max - a.max; })[0];
    rto.why = 'RTO adds detection, the decision, the slower of data recovery and compute scale-out (they run in parallel), the traffic switch and verification. The largest step here is ' + biggest.label + ' (up to ' + fmtDuration(biggest.max) + ').';
    rto.biggest = biggest.phase;
    steps.forEach(function (s, i) { s.n = i + 1; s.range = fmtRange(s.min, s.max); s.source = s.src ? SOURCES[s.src] : null; });

    // Standby cost: what the recovery Region costs while the primary is healthy.
    var costParts = [];
    ids.forEach(function (id) { costParts = costParts.concat(storeCost(id, m.stores[id])); });
    costParts = costParts.concat(computeCost(st, c)).concat(entryCost(m.entry));
    var cost = priceParts(costParts, prices);
    cost.note = 'Monthly cost of the standby while the primary is healthy, at ' + REGIONS.primary.code + ' prices (used as an estimate for ' + REGIONS.recovery.code + '); the primary Region and failover traffic are not included.';
    if (m.entry === 'cloudfront') cost.extra = 'CloudFront origin groups have no extra charge: the distribution costs the same with or without DR.';

    // Warnings and notes.
    if (!ids.length) warnings.push('Pick at least one data store: without data in ' + REGIONS.recovery.code + ' there is nothing to recover.');
    var live = ids.filter(function (id) { return LIVE[id]; }), backups = ids.filter(function (id) { return BACKUPS[id]; });
    if (st === 'backup-restore' && live.length) warnings.push('Live replicas (' + live.map(function (id) { return STORES[id].label; }).join(', ') + ') are more than backup and restore needs: with them the data side is already a pilot light.');
    if (st !== 'backup-restore' && backups.length) warnings.push(backups.map(function (id) { return STORES[id].label; }).join(' and ') + ' keeps the RPO in hours; ' + STRATEGIES[st].label.toLowerCase() + ' keeps data live in the recovery Region (whitepaper).');
    if (aa && m.stores['rds-replica']) warnings.push('An RDS read replica takes no writes until it is promoted, so writes are not active/active. Use DynamoDB global tables, or send every write to one Region.');
    if (aa && m.stores['aurora-global']) warnings.push('Aurora Global Database has one writer Region: writes from ' + REGIONS.recovery.code + ' are forwarded to it, and wait for a failover if that Region is lost.');
    if (m.entry === 'cloudfront') warnings.push('CloudFront fails over only GET, HEAD and OPTIONS requests. The storefront fails over by itself; POST /orders needs Route 53 failover or an ARC routing control in front of the API.');
    if (m.decision === 'auto' && !aa) notes.push('Automatic failover reacts in seconds but also to false alarms; the whitepaper advises caution and a manually initiated, automated runbook.');
    if (m.stores.s3 && !m.stores.s3.rtc && rpo.target > 0 && rpo.target < 3 * HOUR) notes.push('S3 replication without RTC has no time commitment. Turn on RTC (99.9% of new objects within 15 minutes, with an SLA) if objects need a bounded RPO.');
    if (m.stores['ddb-global'] && rpo.target > 0 && rpo.target <= MIN) notes.push('For an RPO of zero, DynamoDB multi-Region strong consistency (MRSC) replicates each write before acknowledging it, but it needs exactly three Regions from a list of 15 that includes ' + REGIONS.primary.code + ' and not ' + REGIONS.recovery.code + '.');
    if (c.type === 'lambda' && (st === 'pilot-light' || st === 'warm-standby')) notes.push('Lambda costs nothing while idle, so a pilot light and a warm standby cost the same for compute; the difference is whether the functions are deployed, configured and tested.');
    if (rto.biggest === 'decide') notes.push('The human decision is the largest step: rehearse it, agree the trigger in advance and keep the runbook to one command.');
    notes.push('Replication also copies deletes and corruption: keep point-in-time backups as well (whitepaper).');

    // Failback checklist.
    var down = st === 'pilot-light' ? 'Scale ' + REGIONS.recovery.code + ' back to zero (pilot light).' : st === 'warm-standby' ? 'Scale ' + REGIONS.recovery.code + ' back to its standby size.' : st === 'backup-restore' ? 'Delete the stacks deployed in ' + REGIONS.recovery.code + ' and keep only the backup copies.' : 'Return both Regions to their normal share of traffic.';
    var shift = m.entry === 'ga' ? 'Move traffic back gradually with the endpoint group traffic dial, watching errors at each step.' : m.entry === 'cloudfront' ? 'Check the origin group order (primary first) and move the API record back, then watch errors.' : 'Move traffic back gradually (weighted records, or the failover record once the primary health check is healthy), watching errors.';
    var failback = ['Confirm ' + REGIONS.primary.code + ' is healthy again (AWS Health Dashboard, your own canaries) and that you understand what failed.', 'Announce a failback window and freeze risky changes.']
      .concat(ids.map(storeFailback))
      .concat([shift, down, 'Turn backups and replication back on in the original direction and check RPO monitoring again.', 'Write down the measured RTO and RPO and update the runbook (the M13 drill does this for real).']);

    return {
      label: LABEL, model: m, regions: REGIONS, strategy: { id: st, label: STRATEGIES[st].label, blurb: STRATEGIES[st].blurb },
      rpo: rpo, rto: rto, cost: cost, timeline: steps, failback: failback, warnings: warnings, notes: notes,
      sources: Object.keys(SOURCES).map(function (k) { return mk({ id: k, checked: CHECKED }, SOURCES[k]); })
    };
  }
  function sweep(model, prices) {
    return ORDER.map(function (s) { var mm = clone(model); mm.strategy = s; var p = plan(mm, prices); return { strategy: s, label: STRATEGIES[s].label, rpo: p.rpo, rto: p.rto, cost: { low: p.cost.low, high: p.cost.high } }; });
  }
  function typicalStores(strategy) {
    if (strategy === 'backup-restore') return { s3: { rtc: false }, 'backup-copy': {} };
    if (strategy === 'pilot-light') return { s3: { rtc: false }, 'ddb-global': {}, 'rds-replica': {} };
    if (strategy === 'warm-standby') return { s3: { rtc: true }, 'ddb-global': {}, 'aurora-global': {} };
    return { s3: { rtc: true }, 'ddb-global': {} };
  }

  // ------------------------------------------------------------------ presets
  var PRESETS = {
    'kl-default': { title: 'KiranaLoop: Mumbai primary, Hyderabad recovery', strategy: 'pilot-light',
      intro: 'The M13 design: the storefront bucket replicates to ap-south-2 behind a CloudFront origin group, the kl-orders table has a global table replica, and the Lambda order API is deployed in ap-south-2 but switched off.',
      stores: { s3: { rtc: false, gb: 2, changeGb: 0.5, objects: 2000 }, 'ddb-global': { gb: 1, writes: 300000 } },
      compute: { type: 'lambda' }, entry: 'cloudfront', decision: 'manual', targets: { rpo: 15, rto: 60 } },
    'payments-rpo-1min': { title: 'Payments service: an RPO of one minute', strategy: 'warm-standby',
      intro: 'A payments ledger that may lose at most one minute of data: Aurora Global Database for the ledger, a DynamoDB global table for idempotency keys, a scaled-down ECS service in ap-south-2 and Global Accelerator in front.',
      stores: { 'aurora-global': { gb: 50, changeGb: 20, io: 5 }, 'ddb-global': { gb: 2, writes: 3000000 } },
      compute: { type: 'fargate', count: 4, vcpu: 1, gb: 2, arch: 'arm' }, entry: 'ga', decision: 'manual', targets: { rpo: 1, rto: 15 } },
    'pilot-light': { title: 'Pilot light', strategy: 'pilot-light',
      intro: 'Data is replicated live to ap-south-2 (S3, a DynamoDB global table and an RDS read replica); the Auto Scaling group there has a desired capacity of zero until failover.',
      stores: { s3: { rtc: false, gb: 5, changeGb: 1, objects: 10000 }, 'ddb-global': { gb: 1, writes: 1000000 }, 'rds-replica': { gb: 20, changeGb: 5 } },
      compute: { type: 'asg', count: 4, instance: 't4g.small' }, entry: 'route53', decision: 'manual', targets: { rpo: 15, rto: 60 } },
    'warm-standby': { title: 'Warm standby', strategy: 'warm-standby',
      intro: 'A scaled-down copy runs all the time in ap-south-2: S3 with RTC, a DynamoDB global table, an Aurora Global Database secondary and one Fargate task, scaled up on failover.',
      stores: { s3: { rtc: true, gb: 5, changeGb: 1, objects: 10000 }, 'ddb-global': { gb: 1, writes: 1000000 }, 'aurora-global': { gb: 20, changeGb: 5, io: 2 } },
      compute: { type: 'fargate', count: 4, vcpu: 0.5, gb: 1, arch: 'arm' }, entry: 'route53', decision: 'manual', targets: { rpo: 15, rto: 30 } }
  };
  function preset(id) {
    var key = PRESETS[id] ? id : 'kl-default';
    var p = clone(PRESETS[key]);
    p.id = key;
    return normaliseModel(p);
  }

  var api = {
    LABEL: LABEL, MISSING: MISSING, REGIONS: REGIONS, SOURCES: SOURCES, CHECKED: CHECKED,
    STRATEGIES: STRATEGIES, ORDER: ORDER, STORES: STORES, COMPUTE: COMPUTE, ENTRY: ENTRY, DECISIONS: DECISIONS,
    storeQ: storeQ, computeQ: computeQ, normaliseModel: normaliseModel, plan: plan, sweep: sweep, typicalStores: typicalStores,
    PRESETS: PRESETS, presets: Object.keys(PRESETS), preset: preset,
    fmtDuration: fmtDuration, fmtRange: fmtRange, formatUsd: formatUsd
  };
  root.DrPlan = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
