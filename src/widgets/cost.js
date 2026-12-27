/* Cost estimator logic for the 'cost-estimator' widget (A8 item 4). Real arithmetic, no DOM.
   Global `CostCalc` in the browser, module.exports in Node (uses Tokens.formatUsd from src/lib/tokens.js).
   No price is typed in this file: every amount is a quantity times a price read at run time from the shared price
   table (COURSE.facts.prices from src/content/02-facts.js; each price has usd, unit, region, checked, url, notes).
   A price id missing from the table is reported as "price not available in this build" and left out of every total.
   Model:
   - A line is one resource from RESOURCES with its inputs (q). lineParts(line) turns it into parts, each tied to one
     price id. Time parts keep charging while the resource exists: per hour (count × hours) or per month (GB-month,
     per key per month), prorated by the hour unless the price says otherwise (a Route 53 hosted zone is charged for
     the whole month once it is kept for more than 12 hours). Usage parts (requests, GB processed or transferred,
     GB-seconds, LCU-hours) are charged once for the usage entered and stop when you clean up.
   - estimate(lines, prices, { sessionHours, usage }) gives the monthly cost (730 hours, or the hours set on a line),
     the cost per hour while everything exists, and the cost if left running for 24 hours, 7 days (168 hours) and a
     month (730 hours): the time parts for that many hours plus the usage. With usage 'once' (the default, and the
     convention of every lab's cost.md) the usage entered is what one lab did and is counted once; with usage
     'month' it is a monthly rate and is prorated over the period.
   - Scenario presets build their lines from inputs: 'nat-vs-endpoints' (natLines) and 'orders-per-1000' (unitLines).
   Simplified: on-demand list prices for one Region, before free allowances and credits (free-tier notes are shown
   when the price object has them); tiered prices use the first tier. */
(function (root) {
  'use strict';
  var Tokens = root.Tokens;
  if (!Tokens && typeof require === 'function') { try { Tokens = require('../lib/tokens.js'); } catch (e) { Tokens = null; } }

  var HOURS_MONTH = 730;
  var PERIODS = [
    { id: 'day', label: '1 day', hours: 24 },
    { id: 'week', label: '1 week', hours: 168 },
    { id: 'month', label: '1 month', hours: 730 }
  ];
  var MISSING = 'price not available in this build';
  var KIND_LABEL = { time: 'Keeps charging while it exists', usage: 'Stops when you clean up' };
  var DEFAULT_CREDITS = 100;
  var FREE_RE = /\bfree\b(?!\s+plan)/i;

  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function num(v, d) {
    var n = typeof v === 'number' ? v : parseFloat(v);
    return isFinite(n) && n >= 0 ? n : (d === undefined ? 0 : d);
  }
  function round(v, dp) { var f = Math.pow(10, dp === undefined ? 6 : dp); return Math.round(v * f) / f; }
  function fmtNum(n) {
    if (typeof n !== 'number' || !isFinite(n)) return String(n);
    var r = round(n, Math.abs(n) >= 100 ? 2 : 6);
    try { return r.toLocaleString('en-GB', { maximumFractionDigits: Math.abs(n) >= 100 ? 2 : 6 }); } catch (e) { return String(r); }
  }
  function formatUsd(v) {
    if (Tokens && typeof Tokens.formatUsd === 'function') return Tokens.formatUsd(v);
    return typeof v === 'number' && isFinite(v) ? 'USD ' + v.toFixed(2) : 'USD ?';
  }

  // ------------------------------------------------------------------ parts
  // T: per-hour price × count × hours. M: per-month price × count, prorated by the hour. U: usage once, qty / per.
  function T(price, count, hours, name, extra) { return mk({ price: price, kind: 'time', basis: 'hour', count: count, hours: hours, name: name }, extra); }
  function M(price, count, unit, name, extra) { return mk({ price: price, kind: 'time', basis: 'month', count: count, unit: unit, name: name }, extra); }
  function U(price, qty, per, unit, name, extra) { return mk({ price: price, kind: 'usage', qty: qty, per: per || 1, unit: unit, name: name }, extra); }
  function mk(p, extra) { if (extra) Object.keys(extra).forEach(function (k) { p[k] = extra[k]; }); return p; }

  function timeCost(p, usd, hours) {
    var f = p.factor || 1;
    if (p.basis === 'hour') return usd * p.count * f * hours;
    if (p.prorate === false) return hours > 12 ? usd * p.count * f * Math.max(1, Math.ceil(hours / HOURS_MONTH)) : 0;
    return usd * p.count * f * hours / HOURS_MONTH;
  }
  function hourlyRate(p, usd) {
    var f = p.factor || 1;
    return p.basis === 'hour' ? usd * p.count * f : usd * p.count * f / HOURS_MONTH;
  }
  function usageCost(p, usd) { return usd * p.qty * (p.factor || 1) / (p.per || 1); }
  function quantity(p) { return p.kind === 'usage' ? p.qty : p.count; }
  function qtyText(p) {
    var f = p.factor && p.factor !== 1 ? ' × ' + fmtNum(p.factor) : '';
    if (p.kind === 'time' && p.basis === 'hour') return fmtNum(p.count) + ' × ' + fmtNum(p.hours) + ' h' + f;
    if (p.kind === 'time') return fmtNum(p.count) + (p.unit ? ' ' + p.unit : '') + f;
    return fmtNum(p.qty) + (p.unit ? ' ' + p.unit : '') + f;
  }
  function priceText(usd, unit) { return usd === 0 ? (unit || 'no charge') : formatUsd(usd) + ' ' + (unit || ''); }

  // ------------------------------------------------------------------ resource catalogue (price ids, never prices)
  var EC2_TYPES = ['t4g.micro', 't4g.small', 't3.micro', 't3.small', 'c7i-flex.large', 'm7i-flex.large', 'c7i.large', 'm7i.large',
    'm7g.large', 'm8g.large', 'c8g.large', 'm9g.large', 'c9g.large'];
  var S3_CLASSES = [['standard', 'S3 Standard'], ['int.frequent', 'Intelligent-Tiering (Frequent Access)'], ['standard-ia', 'S3 Standard-IA'],
    ['onezone-ia', 'S3 One Zone-IA'], ['glacier-ir', 'Glacier Instant Retrieval'], ['glacier-fr', 'Glacier Flexible Retrieval'], ['deep-archive', 'Glacier Deep Archive']];
  var ARCH = [['arm', 'Arm (Graviton)'], ['x86', 'x86']];
  function F(key, label, def, extra) { return mk({ key: key, label: label, def: def, type: 'number', min: 0, step: 'any' }, extra); }
  function S(key, label, def, options, extra) { return mk({ key: key, label: label, def: def, type: 'select', options: options }, extra); }
  function B(key, label, def, extra) { return mk({ key: key, label: label, def: def, type: 'bool' }, extra); }
  var HOURS = F('hours', 'Hours per month', HOURS_MONTH, { hint: '730 = always on' });

  var RESOURCES = {
    // Networking
    'nat': { group: 'Networking', label: 'NAT gateway (zonal)', blurb: 'Each NAT gateway also has a public IPv4 address; add it as its own line.',
      fields: [F('count', 'NAT gateways', 1, { step: 1 }), HOURS, F('gb', 'GB processed', 0)],
      parts: function (q) { return [T('vpc.nat.zonal.hour', q.count, q.hours, 'NAT gateway, per hour'), U('vpc.nat.zonal.gb', q.gb, 1, 'GB', 'NAT gateway data processing')]; } },
    'nat-regional': { group: 'Networking', label: 'Regional NAT gateway',
      fields: [F('azs', 'Availability Zones it is active in', 2, { step: 1 }), HOURS, F('gb', 'GB processed', 0)],
      parts: function (q) { return [T('vpc.nat.regional.hour', q.azs, q.hours, 'Regional NAT gateway, per AZ-hour'), U('vpc.nat.regional.gb', q.gb, 1, 'GB', 'Regional NAT gateway data processing')]; } },
    'ipv4': { group: 'Networking', label: 'Public IPv4 addresses (including Elastic IPs)', blurb: 'Charged in use or idle, including the addresses of NAT gateways and load balancers.',
      fields: [F('count', 'Addresses', 1, { step: 1 }), HOURS],
      parts: function (q) { return [T('vpc.ipv4.hour', q.count, q.hours, 'Public IPv4 address, per hour')]; } },
    'endpoint-interface': { group: 'Networking', label: 'Interface VPC endpoints', blurb: 'Billed per endpoint per AZ in which it has a network interface.',
      fields: [F('count', 'Endpoints', 1, { step: 1 }), F('azs', 'AZs per endpoint', 2, { step: 1 }), HOURS, F('gb', 'GB processed', 0)],
      parts: function (q) { return [T('vpc.endpoint.interface.hour', q.count * q.azs, q.hours, 'Interface endpoint, per AZ-hour'), U('vpc.endpoint.interface.gb', q.gb, 1, 'GB', 'Interface endpoint data processing')]; } },
    'endpoint-gateway': { group: 'Networking', label: 'Gateway VPC endpoints (S3, DynamoDB)',
      fields: [F('count', 'Endpoints', 1, { step: 1 })],
      parts: function (q) { return [M('vpc.endpoint.gateway', q.count, q.count === 1 ? 'endpoint' : 'endpoints', 'Gateway endpoint')]; } },
    'tgw': { group: 'Networking', label: 'Transit Gateway attachments',
      fields: [F('count', 'Attachments', 1, { step: 1 }), HOURS, F('gb', 'GB processed', 0)],
      parts: function (q) { return [T('vpc.tgw.attachment.hour', q.count, q.hours, 'Transit Gateway attachment, per hour'), U('vpc.tgw.gb', q.gb, 1, 'GB', 'Transit Gateway data processing')]; } },
    'vpn': { group: 'Networking', label: 'Site-to-Site VPN connections',
      fields: [F('count', 'Connections', 1, { step: 1 }), HOURS],
      parts: function (q) { return [T('vpc.vpn.connection.hour', q.count, q.hours, 'Site-to-Site VPN connection, per hour')]; } },
    'reachability': { group: 'Networking', label: 'VPC Reachability Analyzer',
      fields: [F('analyses', 'Analyses run', 1, { step: 1 })],
      parts: function (q) { return [U('vpc.reachability.analysis', q.analyses, 1, q.analyses === 1 ? 'analysis' : 'analyses', 'Reachability Analyzer analysis')]; } },
    // Edge and DNS
    'alb': { group: 'Load balancing, edge and DNS', label: 'Application Load Balancer', blurb: 'An internet-facing load balancer also has a public IPv4 address in each AZ.',
      fields: [F('count', 'Load balancers', 1, { step: 1 }), HOURS, F('lcu', 'Average LCUs while in use', 0, { step: 0.1 })],
      parts: function (q) { return [T('elb.alb.hour', q.count, q.hours, 'Application Load Balancer, per hour'), U('elb.alb.lcu.hour', q.count * q.lcu * q.hours, 1, 'LCU-hours', 'Load balancer capacity units')]; } },
    'nlb': { group: 'Load balancing, edge and DNS', label: 'Network Load Balancer',
      fields: [F('count', 'Load balancers', 1, { step: 1 }), HOURS, F('lcu', 'Average NLCUs while in use', 0, { step: 0.1 })],
      parts: function (q) { return [T('elb.nlb.hour', q.count, q.hours, 'Network Load Balancer, per hour'), U('elb.nlb.lcu.hour', q.count * q.lcu * q.hours, 1, 'NLCU-hours', 'Network Load Balancer capacity units')]; } },
    'cloudfront': { group: 'Load balancing, edge and DNS', label: 'CloudFront (viewers in India)',
      fields: [F('gb', 'GB sent to viewers', 1), F('requests', 'HTTPS requests', 10000, { step: 1 })],
      parts: function (q) { return [U('cloudfront.india.gb', q.gb, 1, 'GB', 'CloudFront data transfer out'), U('cloudfront.india.https.10k', q.requests, 1e4, 'requests', 'CloudFront HTTPS requests')]; } },
    'waf': { group: 'Load balancing, edge and DNS', label: 'AWS WAF', blurb: 'These are the prices until 31 January 2027. From 1 February 2027 WAF charges per protected resource (a load balancer, distribution or API associated with a web ACL) instead of per web ACL and rule; see the cost-traps cheat sheet.',
      fields: [F('acls', 'Web ACLs', 1, { step: 1 }), F('rules', 'Rules or rule groups', 1, { step: 1 }), F('requests', 'Requests inspected', 0, { step: 1 })],
      parts: function (q) { return [M('waf.webacl.month', q.acls, q.acls === 1 ? 'web ACL' : 'web ACLs', 'WAF web ACL'), M('waf.rule.month', q.rules, q.rules === 1 ? 'rule' : 'rules', 'WAF rule'), U('waf.requests.million', q.requests, 1e6, 'requests', 'WAF requests')]; } },
    'route53': { group: 'Load balancing, edge and DNS', label: 'Route 53 hosted zone, queries and health checks',
      fields: [F('zones', 'Hosted zones', 1, { step: 1 }), F('queries', 'Standard queries', 0, { step: 1 }), F('checks', 'Health checks', 0, { step: 1 })],
      parts: function (q) { return [M('route53.zone.month', q.zones, q.zones === 1 ? 'hosted zone' : 'hosted zones', 'Route 53 hosted zone', { prorate: false }), U('route53.queries.million', q.queries, 1e6, 'queries', 'Route 53 queries'), M('route53.healthcheck.month', q.checks, q.checks === 1 ? 'health check' : 'health checks', 'Route 53 health check')]; } },
    'ga': { group: 'Load balancing, edge and DNS', label: 'Global Accelerator', blurb: 'Plus a data transfer-premium per GB that depends on source and destination.',
      fields: [F('count', 'Accelerators', 1, { step: 1 }), HOURS],
      parts: function (q) { return [T('ga.accelerator.hour', q.count, q.hours, 'Global Accelerator fixed fee')]; } },
    // Compute
    'ec2': { group: 'Compute and containers', label: 'EC2 instances (Linux, On-Demand)',
      fields: [S('type', 'Instance type', 't4g.small', EC2_TYPES.map(function (t) { return [t, t]; })), F('count', 'Instances', 1, { step: 1 }), HOURS],
      parts: function (q) { return [T('ec2.' + q.type + '.hour', q.count, q.hours, 'EC2 ' + q.type + ', per hour')]; } },
    'ebs': { group: 'Compute and containers', label: 'EBS gp3 volumes', blurb: 'Charged while the volume exists, even when the instance is stopped.',
      fields: [F('gb', 'GB provisioned', 8)],
      parts: function (q) { return [M('ebs.gp3.gbmonth', q.gb, 'GB', 'EBS gp3 storage')]; } },
    'ebs-snapshot': { group: 'Compute and containers', label: 'EBS snapshots',
      fields: [F('gb', 'GB stored', 8)],
      parts: function (q) { return [M('ebs.snapshot.gbmonth', q.gb, 'GB', 'EBS snapshot storage')]; } },
    'lambda': { group: 'Compute and containers', label: 'Lambda functions',
      fields: [F('requests', 'Invocations', 100000, { step: 1 }), F('ms', 'Average duration (ms)', 100, { step: 1 }), F('memory', 'Memory (MB)', 512, { step: 1 }), S('arch', 'Architecture', 'arm', ARCH)],
      parts: function (q) {
        var gbs = q.requests * q.ms / 1000 * q.memory / 1024;
        return [U('lambda.requests.million', q.requests, 1e6, 'requests', 'Lambda requests'), U('lambda.gbsecond.' + q.arch, gbs, 1, 'GB-seconds', 'Lambda compute (' + (q.arch === 'arm' ? 'Arm' : 'x86') + ')')];
      } },
    'fargate': { group: 'Compute and containers', label: 'ECS tasks on Fargate',
      fields: [F('tasks', 'Running tasks', 1, { step: 1 }), F('vcpu', 'vCPU per task', 0.5, { step: 0.25 }), F('gb', 'Memory per task (GB)', 1, { step: 0.5 }), S('arch', 'Architecture', 'arm', ARCH), HOURS],
      parts: function (q) { return [T('fargate.vcpu.hour.' + q.arch, q.tasks * q.vcpu, q.hours, 'Fargate vCPU'), T('fargate.gb.hour.' + q.arch, q.tasks * q.gb, q.hours, 'Fargate memory')]; } },
    'ecr': { group: 'Compute and containers', label: 'ECR image storage',
      fields: [F('gb', 'GB stored', 0.5)],
      parts: function (q) { return [M('ecr.storage.gbmonth', q.gb, 'GB', 'ECR storage')]; } },
    // Serverless and integration
    'apigw': { group: 'APIs and integration', label: 'API Gateway',
      fields: [S('api', 'API type', 'http', [['http', 'HTTP API'], ['rest', 'REST API']]), F('requests', 'Requests', 10000, { step: 1 })],
      parts: function (q) { return [U('apigw.' + q.api + '.million', q.requests, 1e6, 'requests', 'API Gateway requests')]; } },
    'sfn': { group: 'APIs and integration', label: 'Step Functions Standard workflows',
      fields: [F('transitions', 'State transitions', 4000, { step: 1 })],
      parts: function (q) { return [U('sfn.standard.1k', q.transitions, 1000, 'transitions', 'Step Functions state transitions')]; } },
    'eventbridge': { group: 'APIs and integration', label: 'EventBridge custom events',
      fields: [F('events', 'Events published', 10000, { step: 1 })],
      parts: function (q) { return [U('eventbridge.events.million', q.events, 1e6, 'events', 'EventBridge events')]; } },
    'sqs': { group: 'APIs and integration', label: 'SQS requests',
      fields: [S('queue', 'Queue type', 'standard', [['standard', 'Standard'], ['fifo', 'FIFO']]), F('requests', 'Requests', 10000, { step: 1 })],
      parts: function (q) { return [U('sqs.' + q.queue + '.million', q.requests, 1e6, 'requests', 'SQS requests')]; } },
    'sns': { group: 'APIs and integration', label: 'SNS publishes',
      fields: [F('requests', 'API requests', 10000, { step: 1 })],
      parts: function (q) { return [U('sns.publish.million', q.requests, 1e6, 'requests', 'SNS requests')]; } },
    // Databases
    'dynamodb': { group: 'Databases', label: 'DynamoDB on-demand table',
      fields: [F('writes', 'Write request units', 10000, { step: 1 }), F('reads', 'Read request units', 10000, { step: 1 }), F('gb', 'Table storage (GB)', 0)],
      parts: function (q) { return [U('ddb.ondemand.wru.million', q.writes, 1e6, 'WRUs', 'DynamoDB writes'), U('ddb.ondemand.rru.million', q.reads, 1e6, 'RRUs', 'DynamoDB reads'), M('ddb.storage.gbmonth', q.gb, 'GB', 'DynamoDB storage')]; } },
    'ddb-global': { group: 'Databases', label: 'DynamoDB global table replica',
      fields: [F('writes', 'Replicated write units', 10000, { step: 1 }), F('gb', 'Replica storage (GB)', 0)],
      parts: function (q) { return [U('ddb.global.rwru.million', q.writes, 1e6, 'rWRUs', 'DynamoDB replicated writes'), M('ddb.storage.gbmonth', q.gb, 'GB', 'DynamoDB replica storage')]; } },
    'rds': { group: 'Databases', label: 'RDS for PostgreSQL db.t4g.micro',
      fields: [B('multiaz', 'Multi-AZ (one standby)', false), F('count', 'Instances', 1, { step: 1 }), HOURS, F('gb', 'gp3 storage per instance (GB)', 20)],
      parts: function (q) {
        return [T(q.multiaz ? 'rds.pg.t4g.micro.multiaz.hour' : 'rds.pg.t4g.micro.hour', q.count, q.hours, 'RDS db.t4g.micro, per hour'),
          M('rds.gp3.gbmonth', q.count * q.gb, 'GB', 'RDS gp3 storage', q.multiaz ? { factor: 2, note: 'Multi-AZ storage is charged at twice the Single-AZ rate (see the price notes).' } : null)];
      } },
    'aurora': { group: 'Databases', label: 'Aurora Serverless v2 (Aurora Standard)',
      fields: [F('acu', 'Average ACUs', 0.5, { step: 0.5 }), HOURS, F('gb', 'Storage used (GB)', 1), F('io', 'I/O requests (millions)', 0)],
      parts: function (q) { return [T('aurora.serverless.acu.hour', q.acu, q.hours, 'Aurora Serverless v2 capacity'), M('aurora.storage.gbmonth', q.gb, 'GB', 'Aurora storage'), U('aurora.io.million', q.io * 1e6, 1e6, 'I/O requests', 'Aurora I/O')]; } },
    'elasticache': { group: 'Databases', label: 'ElastiCache cache.t4g.micro nodes',
      fields: [S('engine', 'Engine', 'valkey', [['valkey', 'Valkey'], ['redis', 'Redis OSS or Memcached']]), F('nodes', 'Nodes', 1, { step: 1 }), HOURS],
      parts: function (q) { return [T(q.engine === 'valkey' ? 'elasticache.t4g.micro.valkey.hour' : 'elasticache.t4g.micro.hour', q.nodes, q.hours, 'ElastiCache node, per hour')]; } },
    // Storage
    's3': { group: 'Storage', label: 'S3 storage and requests', blurb: 'Request prices are those of S3 Standard; other storage classes charge more per request.',
      fields: [S('cls', 'Storage class', 'standard', S3_CLASSES), F('gb', 'GB stored', 1), F('puts', 'PUT, COPY, POST or LIST requests', 1000, { step: 1 }), F('gets', 'GET requests', 10000, { step: 1 })],
      parts: function (q) { return [M('s3.' + q.cls + '.gbmonth', q.gb, 'GB', 'S3 storage'), U('s3.put.1k', q.puts, 1000, 'requests', 'S3 PUT, COPY, POST or LIST requests'), U('s3.get.1k', q.gets, 1000, 'requests', 'S3 GET requests')]; } },
    'efs': { group: 'Storage', label: 'EFS Standard storage',
      fields: [F('gb', 'GB stored', 1)],
      parts: function (q) { return [M('efs.standard.gbmonth', q.gb, 'GB', 'EFS Standard storage')]; } },
    'backup': { group: 'Storage', label: 'AWS Backup warm storage (S3 backups)',
      fields: [F('gb', 'GB of backups', 1)],
      parts: function (q) { return [M('backup.warm.gbmonth', q.gb, 'GB', 'AWS Backup warm storage')]; } },
    // Security and operations
    'kms': { group: 'Security and operations', label: 'KMS customer managed keys',
      fields: [F('keys', 'Keys', 1, { step: 1 }), F('requests', 'API requests', 0, { step: 1 })],
      parts: function (q) { return [M('kms.key.month', q.keys, q.keys === 1 ? 'key' : 'keys', 'KMS key'), U('kms.requests.10k', q.requests, 1e4, 'requests', 'KMS requests')]; } },
    'secrets': { group: 'Security and operations', label: 'Secrets Manager secrets',
      fields: [F('secrets', 'Secrets', 1, { step: 1 }), F('calls', 'API calls', 0, { step: 1 })],
      parts: function (q) { return [M('secrets.secret.month', q.secrets, q.secrets === 1 ? 'secret' : 'secrets', 'Secrets Manager secret'), U('secrets.api.10k', q.calls, 1e4, 'calls', 'Secrets Manager API calls')]; } },
    'logs': { group: 'Security and operations', label: 'CloudWatch Logs',
      fields: [F('ingest', 'GB ingested', 1), F('stored', 'GB stored (compressed)', 1)],
      parts: function (q) { return [U('cloudwatch.logs.ingest.gb', q.ingest, 1, 'GB', 'CloudWatch Logs ingestion'), M('cloudwatch.logs.storage.gbmonth', q.stored, 'GB', 'CloudWatch Logs storage')]; } },
    'cloudwatch': { group: 'Security and operations', label: 'CloudWatch metrics, alarms and dashboards',
      fields: [F('metrics', 'Custom metrics', 0, { step: 1 }), F('alarms', 'Alarms', 0, { step: 1 }), F('dashboards', 'Custom dashboards beyond the free 3', 0, { step: 1 })],
      parts: function (q) { return [M('cloudwatch.metric.month', q.metrics, 'metrics', 'CloudWatch custom metric'), M('cloudwatch.alarm.month', q.alarms, 'alarms', 'CloudWatch alarm'), M('cloudwatch.dashboard.month', q.dashboards, 'dashboards', 'CloudWatch dashboard')]; } },
    // Data transfer
    'interaz': { group: 'Data transfer', label: 'Data transfer between AZs', blurb: 'Each GB is charged out of one AZ and into the other.',
      fields: [F('gb', 'GB crossing AZs (one way)', 1)],
      parts: function (q) { return [U('data.interaz.gb', q.gb, 1, 'GB', 'Data transfer between AZs', { factor: 2, note: 'Charged out of the sending AZ and into the receiving AZ, so each GB counts twice.' })]; } },
    'internet': { group: 'Data transfer', label: 'Data transfer out to the internet',
      fields: [F('gb', 'GB out', 1)],
      parts: function (q) { return [U('data.internet.out.gb', q.gb, 1, 'GB', 'Data transfer out to the internet')]; } },
    'interregion': { group: 'Data transfer', label: 'Data transfer from Mumbai to Hyderabad',
      fields: [F('gb', 'GB transferred', 1)],
      parts: function (q) { return [U('data.interregion.gb', q.gb, 1, 'GB', 'Inter-Region data transfer')]; } }
  };
  var GROUPS = [];
  Object.keys(RESOURCES).forEach(function (id) { if (GROUPS.indexOf(RESOURCES[id].group) < 0) GROUPS.push(RESOURCES[id].group); });

  function defaults(type) {
    var r = RESOURCES[type];
    var q = {};
    if (r) r.fields.forEach(function (f) { q[f.key] = f.def; });
    return q;
  }
  function normalise(type, q) {
    var r = RESOURCES[type];
    var out = defaults(type);
    if (!r) return out;
    r.fields.forEach(function (f) {
      var v = q ? q[f.key] : undefined;
      if (v === undefined || v === null || v === '') return;
      if (f.type === 'number') out[f.key] = num(v, f.def);
      else if (f.type === 'bool') out[f.key] = v === true || v === 'true';
      else if (f.options.some(function (o) { return o[0] === v; })) out[f.key] = v;
    });
    return out;
  }
  function lineParts(line) {
    var r = RESOURCES[line && line.type];
    if (!r) return [];
    // Parts with nothing to count (an idle NAT gateway's GB, a table with no storage) are left out.
    return r.parts(normalise(line.type, line.q)).filter(function (p) { return quantity(p) > 0; });
  }
  var seq = 0;
  function line(type, q, label, extra) { seq += 1; return mk({ id: 'l' + seq, type: type, label: label || (RESOURCES[type] ? RESOURCES[type].label : type), q: normalise(type, q), on: true }, extra); }
  function resourceList() {
    return GROUPS.map(function (g) {
      return { group: g, items: Object.keys(RESOURCES).filter(function (id) { return RESOURCES[id].group === g; }).map(function (id) { return { id: id, label: RESOURCES[id].label }; }) };
    });
  }

  // ------------------------------------------------------------------ estimate
  function estimate(lines, prices, opts) {
    opts = opts || {};
    prices = prices || {};
    var items = [], missing = [];
    var perHour = 0, timeMonthly = 0, usage = 0;
    (lines || []).forEach(function (ln) {
      if (!ln || ln.on === false) return;
      lineParts(ln).forEach(function (p) {
        var pr = prices[p.price];
        var ok = !!pr && typeof pr.usd === 'number' && isFinite(pr.usd);
        var it = { line: ln.id, lineLabel: ln.label || (RESOURCES[ln.type] && RESOURCES[ln.type].label) || ln.type, type: ln.type, priceId: p.price,
          kind: p.kind, part: p, name: ok && pr.label ? pr.label : p.name, qty: quantity(p), qtyText: qtyText(p), missing: !ok, note: p.note || '' };
        if (!ok) {
          it.monthly = 0; it.perHour = 0; it.priceText = MISSING;
          missing.push(it); items.push(it);
          return;
        }
        it.usd = pr.usd; it.unit = pr.unit || ''; it.region = pr.region || ''; it.checked = pr.checked || ''; it.url = pr.url || '';
        it.notes = pr.notes || ''; it.freeTier = FREE_RE.test(it.notes); it.priceText = priceText(pr.usd, pr.unit);
        if (p.kind === 'time') {
          it.monthly = timeCost(p, pr.usd, p.basis === 'hour' ? p.hours : HOURS_MONTH);
          it.perHour = hourlyRate(p, pr.usd);
          perHour += it.perHour; timeMonthly += it.monthly;
        } else {
          it.monthly = usageCost(p, pr.usd);
          it.perHour = 0;
          usage += it.monthly;
        }
        items.push(it);
      });
    });
    var monthlyUsage = opts.usage === 'month';
    function at(hours) {
      var t = 0;
      items.forEach(function (it) { if (!it.missing && it.kind === 'time') t += timeCost(it.part, it.usd, hours); });
      var u = monthlyUsage ? usage * hours / HOURS_MONTH : usage;
      return { hours: hours, time: t, usage: u, total: t + u };
    }
    var periods = PERIODS.map(function (pd) { var r = at(pd.hours); r.id = pd.id; r.label = pd.label; return r; });
    var sh = num(opts.sessionHours, 0);
    var byLine = {};
    items.forEach(function (it) { byLine[it.line] = (byLine[it.line] || 0) + it.monthly; });
    return {
      items: items, missing: missing, byLine: byLine, usageBasis: monthlyUsage ? 'month' : 'once',
      time: items.filter(function (it) { return it.kind === 'time'; }),
      usageItems: items.filter(function (it) { return it.kind === 'usage'; }),
      perHour: perHour,
      monthly: { time: timeMonthly, usage: usage, total: timeMonthly + usage },
      periods: periods,
      session: sh > 0 ? (function () { var r = at(sh); r.id = 'session'; r.label = opts.sessionLabel || 'One lab session (' + fmtNum(sh) + ' h, then clean up)'; return r; })() : null,
      hasTime: items.some(function (it) { return it.kind === 'time' && !it.missing; }),
      hasUsage: items.some(function (it) { return it.kind === 'usage' && !it.missing; })
    };
  }

  // ------------------------------------------------------------------ Free plan credits
  function factValue(v) { return typeof v === 'number' ? v : (v && typeof v.value === 'number' ? v.value : null); }
  function creditFacts(facts) {
    var fp = facts && facts.values && facts.values.freePlan;
    var atSignup = factValue(fp && fp.creditsAtSignup);
    var earnMax = factValue(fp && fp.creditsEarnMax);
    var totalMax = factValue(fp && fp.creditsTotalMax);
    if (totalMax === null && atSignup !== null && earnMax !== null) totalMax = atSignup + earnMax;
    return { atSignup: atSignup === null ? DEFAULT_CREDITS : atSignup, fromFacts: atSignup !== null, earnMax: earnMax, totalMax: totalMax };
  }
  function creditsNote(cf) {
    if (cf.earnMax !== null) {
      return 'New accounts get ' + formatUsd(cf.atSignup) + ' of credits at sign-up and can earn up to ' + formatUsd(cf.earnMax) + ' more' +
        (cf.totalMax !== null ? ' (' + formatUsd(cf.totalMax) + ' in total)' : '') + ' by completing the activities in the Explore AWS widget on Console Home.';
    }
    return 'You can earn more credits by completing the activities in the Explore AWS widget on Console Home, up to the maximum on the AWS Free Tier page.';
  }
  function compareCredits(est, credits) {
    var c = num(credits, DEFAULT_CREDITS);
    function row(r) { return { id: r.id, label: r.label, hours: r.hours, total: r.total, left: c - r.total, pct: c > 0 ? r.total / c * 100 : null, exceeded: r.total > c }; }
    var rows = est.periods.map(row);
    var daysToZero = null;
    if (est.usageBasis === 'month') {
      var perDay = (est.perHour + est.monthly.usage / HOURS_MONTH) * 24;
      if (perDay > 0) daysToZero = Math.max(0, c / perDay);
    } else if (est.perHour > 0) daysToZero = Math.max(0, (c - est.monthly.usage) / (est.perHour * 24));
    return { credits: c, rows: rows, session: est.session ? row(est.session) : null, monthly: { total: est.monthly.total, left: c - est.monthly.total, pct: c > 0 ? est.monthly.total / c * 100 : null }, daysToZero: daysToZero };
  }

  // ------------------------------------------------------------------ export
  function csvCell(v) { var s = v === null || v === undefined ? '' : String(v); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function money(v) { return typeof v === 'number' && isFinite(v) ? String(round(v, 6)) : ''; }
  function ordered(est) { return est.items.filter(function (it) { return it.kind === 'time'; }).concat(est.items.filter(function (it) { return it.kind === 'usage'; })); }
  function toCsv(est, opts) {
    opts = opts || {};
    var rows = [['Section', 'Resource', 'Item', 'Price id', 'Quantity', 'Unit price (USD)', 'Unit', 'Monthly (USD)', 'Region', 'Checked on', 'Source']];
    ordered(est).forEach(function (it) {
      rows.push([KIND_LABEL[it.kind], it.lineLabel, it.name, it.priceId, it.qtyText, it.missing ? MISSING : money(it.usd), it.missing ? '' : it.unit,
        it.missing ? '' : money(it.monthly), it.missing ? '' : it.region, it.missing ? '' : it.checked, it.missing ? '' : it.url]);
    });
    rows.push([]);
    rows.push(['Total', '', 'Monthly (730 h, or the hours set per line)', '', '', '', '', money(est.monthly.total)]);
    rows.push(['Total', '', 'Per hour while it exists', '', '', '', '', money(est.perHour)]);
    if (est.session) rows.push(['Total', '', est.session.label, '', '', '', '', money(est.session.total)]);
    est.periods.forEach(function (p) { rows.push(['If left running', '', p.label + ' (' + p.hours + ' h)', '', '', '', '', money(p.total)]); });
    if (opts.credits !== undefined) {
      var cc = compareCredits(est, opts.credits);
      cc.rows.forEach(function (r) { rows.push(['Free plan credits left', '', 'After ' + r.label + ' (from ' + money(cc.credits) + ')', '', '', '', '', money(r.left)]); });
    }
    if (est.missing.length) rows.push(['Not included', '', est.missing.map(function (m) { return m.priceId; }).join(' '), '', '', MISSING]);
    return rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n';
  }
  function md(s) { return String(s === null || s === undefined ? '' : s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' '); }
  function toMarkdown(est, opts) {
    opts = opts || {};
    var out = [];
    if (opts.title) out.push('**' + md(opts.title) + '**', '');
    out.push('| Item | Charges | Quantity × price | Monthly | Region | Checked on | Source |', '|---|---|---|---|---|---|---|');
    ordered(est).forEach(function (it) {
      var name = it.lineLabel === it.name ? it.name : it.lineLabel + ': ' + it.name;
      if (it.missing) { out.push('| ' + md(name) + ' | ' + (it.kind === 'time' ? 'while it exists' : 'when used') + ' | ' + md(it.qtyText) + ' × ' + MISSING + ' | not included | | | |'); return; }
      out.push('| ' + md(name) + ' | ' + (it.kind === 'time' ? 'while it exists' : 'when used') + ' | ' + md(it.qtyText + ' × ' + it.priceText) + ' | ' + md(formatUsd(it.monthly)) +
        ' | ' + md(it.region) + ' | ' + md(it.checked) + ' | ' + (it.url ? '[pricing](' + it.url + ')' : '') + ' |');
    });
    out.push('| **Monthly total** | | 730 h, or the hours set per line | **' + md(formatUsd(est.monthly.total)) + '** | | | |');
    if (est.session) out.push('| **' + md(est.session.label) + '** | | | **' + md(formatUsd(est.session.total)) + '** | | | |');
    est.periods.forEach(function (p) { out.push('| **If left running ' + md(p.label) + '** | | ' + p.hours + ' h of the hourly items, plus ' + (est.usageBasis === 'month' ? 'the usage for ' + p.hours + ' h' : 'the usage once') + ' | **' + md(formatUsd(p.total)) + '** | | | |'); });
    if (opts.credits !== undefined) {
      var cc = compareCredits(est, opts.credits);
      out.push('', 'Free plan credits: ' + formatUsd(cc.credits) + '. Left after a day: ' + formatUsd(cc.rows[0].left) + '; after a week: ' + formatUsd(cc.rows[1].left) + '; after a month: ' + formatUsd(cc.rows[2].left) + '.');
    }
    if (est.missing.length) out.push('', 'Not included (' + MISSING + '): ' + est.missing.map(function (m) { return '`' + m.priceId + '`'; }).join(', ') + '.');
    out.push('', 'On-demand list prices before free allowances and credits.');
    return out.join('\n') + '\n';
  }

  // ------------------------------------------------------------------ scenario: NAT gateway versus endpoints (lesson 3.4)
  var NAT_FLOWS = [
    { id: 's3', label: 'Amazon S3 (product images, invoices)', gb: 900, gateway: 's3' },
    { id: 'ecr-layers', label: 'ECR image layers (stored in S3)', gb: 40, gateway: 's3' },
    { id: 'dynamodb', label: 'Amazon DynamoDB', gb: 120, gateway: 'dynamodb' },
    { id: 'ecr-api', label: 'ECR API (ecr.api, ecr.dkr)', gb: 1, iface: 'ecr' },
    { id: 'logs', label: 'CloudWatch Logs', gb: 25, iface: 'logs' },
    { id: 'secrets', label: 'Secrets Manager and KMS', gb: 1, iface: 'secrets' },
    { id: 'internet', label: 'Internet (package mirrors, partner APIs)', gb: 16 }
  ];
  var NAT_IFACES = {
    ecr: { label: 'ECR (ecr.api and ecr.dkr)', endpoints: 2 },
    logs: { label: 'CloudWatch Logs (logs)', endpoints: 1 },
    secrets: { label: 'Secrets Manager and KMS (secretsmanager and kms)', endpoints: 2 }
  };
  function natRoute(sc, f) {
    if (f.gateway && sc.gatewayEndpoints) return 'gateway';
    if (f.iface && sc.interfaces && sc.interfaces[f.iface]) return 'interface';
    return 'nat';
  }
  function natLines(sc) {
    var azs = Math.max(1, Math.round(num(sc.azs, 2)));
    var hours = num(sc.hours, HOURS_MONTH);
    var nats = sc.oneNat ? 1 : azs;
    var natGb = 0, gwGb = 0, ifGb = {};
    (sc.flows || NAT_FLOWS).forEach(function (f) {
      var gb = num(f.gb), r = natRoute(sc, f);
      if (r === 'gateway') gwGb += gb;
      else if (r === 'interface') ifGb[f.iface] = (ifGb[f.iface] || 0) + gb;
      else natGb += gb;
    });
    var out = [
      line('nat', { count: nats, hours: hours, gb: natGb }, nats === 1 ? 'One zonal NAT gateway for both AZs' : nats + ' zonal NAT gateways, one per AZ'),
      line('ipv4', { count: nats, hours: hours }, 'Public IPv4 address of each NAT gateway')
    ];
    if (sc.gatewayEndpoints) out.push(line('endpoint-gateway', { count: 2 }, 'Gateway endpoints for S3 and DynamoDB (' + fmtNum(gwGb) + ' GB a month at no charge)'));
    Object.keys(NAT_IFACES).forEach(function (k) {
      if (!sc.interfaces || !sc.interfaces[k]) return;
      out.push(line('endpoint-interface', { count: NAT_IFACES[k].endpoints, azs: azs, hours: hours, gb: ifGb[k] || 0 }, 'Interface endpoints: ' + NAT_IFACES[k].label));
    });
    if (sc.oneNat && azs > 1) out.push(line('interaz', { gb: natGb * (azs - 1) / azs }, 'Traffic from the other AZ to the single NAT gateway'));
    return out;
  }
  function natSummary(sc) {
    var t = { nat: 0, gateway: 0, interface: 0 };
    (sc.flows || NAT_FLOWS).forEach(function (f) { t[natRoute(sc, f)] += num(f.gb); });
    return t;
  }

  // ------------------------------------------------------------------ scenario: cost of 1,000 orders (lesson 13.5)
  var UNIT_FIELDS = [
    F('orders', 'Orders', 1000, { step: 1 }),
    F('apiRequests', 'API requests per order', 2, { hint: 'POST /orders, then GET /orders/{id}' }),
    F('lambdaInvocations', 'Lambda invocations per order', 7, { hint: 'kl-place-order, three saga steps, three queue consumers' }),
    F('lambdaMs', 'Average Lambda duration (ms)', 120, { step: 1 }),
    F('lambdaMemoryMb', 'Lambda memory (MB)', 512, { step: 1 }),
    S('arch', 'Lambda architecture', 'arm', ARCH),
    F('ddbWrites', 'DynamoDB write units per order', 6, { hint: 'order item and its GSI copy, stock updates, idempotency record' }),
    F('ddbReads', 'DynamoDB read units per order', 4, { hint: 'stock checks and GET /orders/{id}' }),
    F('sfnTransitions', 'Step Functions transitions per order', 5, { hint: 'each state kl-order-saga runs counts once' }),
    F('events', 'EventBridge events per order', 1, { hint: 'one OrderPlaced event' }),
    F('sqsRequests', 'SQS requests per order', 9, { hint: 'three queues: send, receive and delete' })
  ];
  function unitDefaults() { var o = {}; UNIT_FIELDS.forEach(function (f) { o[f.key] = f.def; }); return o; }
  function unitScenario(sc) {
    var o = unitDefaults();
    UNIT_FIELDS.forEach(function (f) {
      var v = sc ? sc[f.key] : undefined;
      if (v === undefined || v === null || v === '') return;
      if (f.type === 'number') o[f.key] = num(v, f.def);
      else if (f.options.some(function (op) { return op[0] === v; })) o[f.key] = v;
    });
    return o;
  }
  function unitLines(scIn) {
    var sc = unitScenario(scIn);
    var n = sc.orders;
    return [
      line('apigw', { api: 'http', requests: n * sc.apiRequests }, 'HTTP API kl-orders-api'),
      line('lambda', { requests: n * sc.lambdaInvocations, ms: sc.lambdaMs, memory: sc.lambdaMemoryMb, arch: sc.arch }, 'Lambda functions (order, saga steps, consumers)'),
      line('dynamodb', { writes: n * sc.ddbWrites, reads: n * sc.ddbReads, gb: 0 }, 'DynamoDB table kl-orders'),
      line('sfn', { transitions: n * sc.sfnTransitions }, 'Step Functions kl-order-saga'),
      line('eventbridge', { events: n * sc.events }, 'EventBridge bus kl-orders-bus'),
      line('sqs', { queue: 'standard', requests: n * sc.sqsRequests }, 'SQS queues for inventory, notifications and analytics')
    ];
  }
  function unitCost(est, orders) {
    var n = num(orders, 1000);
    var total = est.monthly.total;
    return { orders: n, total: total, per1000: n > 0 ? total * 1000 / n : 0, perOrder: n > 0 ? total / n : 0 };
  }

  // ------------------------------------------------------------------ presets
  function L(type, q, label) { return { type: type, q: q, label: label }; }
  var PRESETS = {
    'm03-vpc-lab': { title: 'Lab 3: the KiranaLoop VPC', session: 1,
      intro: 'Two interface endpoints for Session Manager in one AZ, one t4g.micro instance and an S3 gateway endpoint. The endpoints are most of the hourly cost.',
      lines: [L('endpoint-interface', { count: 2, azs: 1, gb: 0.01 }, 'Interface endpoints ssm and ssmmessages, one AZ'), L('ec2', { type: 't4g.micro', count: 1 }, 'EC2 t4g.micro instance'),
        L('ebs', { gb: 8 }, 'EBS gp3 root volume, 8 GB'), L('endpoint-gateway', { count: 1 }, 'S3 gateway endpoint'), L('reachability', { analyses: 1 }, 'Reachability Analyzer, one analysis')] },
    'm04-edge-lab': { title: 'Lab 4: edge, load balancing and protection', session: 1,
      intro: 'CloudFront in front of the storefront bucket and the ALB, and a WAF web ACL with one rate-based rule. The load balancer and the web ACL charge while they exist; requests are tiny at lab traffic.',
      lines: [L('cloudfront', { gb: 0.5, requests: 2000 }, 'CloudFront distribution'), L('alb', { count: 1, lcu: 0 }, 'ALB kl-alb'), L('ipv4', { count: 2 }, 'Public IPv4 addresses of the ALB (two AZs)'),
        L('waf', { acls: 1, rules: 1, requests: 2000 }, 'WAF web ACL with one rate-based rule'), L('s3', { cls: 'standard', gb: 0.01, puts: 50, gets: 2000 }, 'Storefront bucket kl-storefront')] },
    'm05-asg-lab': { title: 'Lab 5: an Auto Scaling group behind an ALB', session: 1,
      intro: 'Two t4g.small instances (the load test scales the group to four for a few minutes) behind kl-alb.',
      lines: [L('alb', { count: 1, lcu: 0 }, 'ALB kl-alb'), L('ipv4', { count: 2 }, 'Public IPv4 addresses of the ALB (two AZs)'),
        L('ec2', { type: 't4g.small', count: 2 }, 'Auto Scaling group: two t4g.small instances'), L('ebs', { gb: 16 }, 'EBS gp3 root volumes, 2 × 8 GB')] },
    'm07-data-lab': { title: 'Lab 7: DynamoDB and RDS for PostgreSQL', session: 1,
      intro: 'An on-demand DynamoDB table costs almost nothing at lab traffic; the RDS instance and its storage charge every hour until you delete them.',
      lines: [L('dynamodb', { writes: 10000, reads: 50000, gb: 0.1 }, 'DynamoDB table kl-orders (on-demand)'), L('rds', { multiaz: false, count: 1, gb: 20 }, 'RDS for PostgreSQL db.t4g.micro, Single-AZ')] },
    'm08-orders-api': { title: 'Lab 8: the serverless order API', session: 1,
      intro: 'HTTP API, a Java Lambda function with SnapStart, DynamoDB and the Step Functions saga at lab traffic. Almost everything is usage, so an idle serverless lab costs close to nothing.',
      lines: [L('apigw', { api: 'http', requests: 2000 }, 'HTTP API kl-orders-api'), L('lambda', { requests: 5000, ms: 200, memory: 1024, arch: 'arm' }, 'Lambda kl-place-order and saga steps'),
        L('dynamodb', { writes: 6000, reads: 4000, gb: 0.05 }, 'DynamoDB table kl-orders'), L('sfn', { transitions: 5000 }, 'Step Functions kl-order-saga'), L('logs', { ingest: 0.1, stored: 0.1 }, 'CloudWatch Logs for the functions')] },
    'm10-fargate-lab': { title: 'Lab 10: Fargate tasks behind an ALB', session: 1,
      intro: 'Two arm64 Fargate tasks (0.5 vCPU, 1 GB each) of the catalogue service behind the ALB, in private subnets that reach ECR and CloudWatch Logs through three interface endpoints, the largest hourly line. The lines match the cost table of the M10 lab, apart from the load balancer capacity units (a small fraction of a cent an hour at lab traffic).',
      lines: [L('endpoint-interface', { count: 3, azs: 1, gb: 0.02 }, 'Interface endpoints ecr.api, ecr.dkr and logs, one AZ each'),
        L('fargate', { tasks: 2.5, vcpu: 0.5, gb: 1, arch: 'arm' }, 'ECS service kl-catalogue: two tasks, up to four during each deployment (about 2.5 on average)'),
        L('alb', { count: 1, lcu: 0 }, 'ALB kl-alb'), L('ipv4', { count: 2 }, 'Public IPv4 addresses of the ALB (two AZs)'),
        L('ecr', { gb: 0.16 }, 'ECR repository kl-catalogue: images 1.5.0 and 1.6.0 share about 160 MB of layers'), L('endpoint-gateway', { count: 1 }, 'S3 gateway endpoint (the image layers come through it)'),
        L('logs', { ingest: 0.01, stored: 0 }, 'CloudWatch Logs for the tasks (a few MB)'), L('interaz', { gb: 0.005 }, 'Tasks in ap-south-1b reaching the endpoints in ap-south-1a'),
        L('internet', { gb: 0.01 }, 'Answers to the probe (a few MB)')] },
    'm13-dr-drill': { title: 'Lab 13: the DR drill', session: 1,
      intro: 'The storefront bucket replicated to Hyderabad, a DynamoDB global table replica and CloudFront with an origin group. Small data, so the drill costs little; the replicas still need deleting.',
      lines: [L('s3', { cls: 'standard', gb: 0.1, puts: 400, gets: 5000 }, 'Storefront bucket and its replica (both Regions)'), L('interregion', { gb: 0.05 }, 'S3 replication traffic, Mumbai to Hyderabad'),
        L('dynamodb', { writes: 2000, reads: 4000, gb: 0.02 }, 'DynamoDB table kl-orders in ap-south-1'), L('ddb-global', { writes: 2000, gb: 0.02 }, 'Global table replica in ap-south-2'),
        L('cloudfront', { gb: 0.5, requests: 5000 }, 'CloudFront with an origin group (the curl loop)')] },
    'nat-vs-endpoints': { title: 'NAT gateways or VPC endpoints', kind: 'nat',
      intro: 'Two zonal NAT gateways (one per AZ, each with a public IPv4 address) carry all private traffic. Move S3 and DynamoDB onto gateway endpoints, add interface endpoints, or share one NAT gateway, and watch the monthly bill.',
      scenario: { azs: 2, hours: HOURS_MONTH, gatewayEndpoints: false, interfaces: { ecr: false, logs: false, secrets: false }, oneNat: false } },
    'left-running': { title: 'Left running after a lab',
      intro: 'A NAT gateway, an idle Elastic IP, a load balancer, three interface endpoints, an EC2 instance and an RDS instance that nobody cleaned up. Untick what you did delete.',
      lines: [L('nat', { count: 1, gb: 0 }, 'NAT gateway (zonal), no traffic'), L('ipv4', { count: 1 }, 'Public IPv4 address of the NAT gateway'), L('ipv4', { count: 1 }, 'Elastic IP not attached to anything'),
        L('alb', { count: 1, lcu: 0 }, 'Application Load Balancer, no traffic'), L('ipv4', { count: 2 }, 'Public IPv4 addresses of the ALB (two AZs)'),
        L('endpoint-interface', { count: 3, azs: 2, gb: 0 }, 'Three interface endpoints in two AZs'), L('ec2', { type: 't4g.small', count: 1 }, 'EC2 t4g.small instance'),
        L('ebs', { gb: 8 }, 'Its 8 GB gp3 volume'), L('rds', { multiaz: false, count: 1, gb: 20 }, 'RDS for PostgreSQL db.t4g.micro with 20 GB')] },
    'orders-per-1000': { title: 'Unit economics: 1,000 KiranaLoop orders', kind: 'unit',
      intro: 'The serverless order path: API Gateway, Lambda, DynamoDB, the Step Functions saga, EventBridge and SQS. Change the per-order assumptions to see which service dominates.',
      scenario: unitDefaults() }
  };

  function preset(id) {
    var p = PRESETS[id] || PRESETS['left-running'];
    var m = { id: PRESETS[id] ? id : 'left-running', title: p.title, intro: p.intro, kind: p.kind || 'lines', sessionHours: p.session || 0, usage: p.kind ? 'month' : 'once' };
    if (m.kind === 'nat') m.scenario = clone(p.scenario);
    else if (m.kind === 'unit') m.scenario = unitScenario(p.scenario);
    else m.lines = p.lines.map(function (l) { return line(l.type, l.q, l.label); });
    return m;
  }
  function linesFor(m) {
    if (m.kind === 'nat') return natLines(m.scenario);
    if (m.kind === 'unit') return unitLines(m.scenario);
    return m.lines || [];
  }
  function estimateModel(m, prices) { return estimate(linesFor(m), prices, { sessionHours: m.sessionHours, usage: m.usage }); }

  var api = {
    HOURS_MONTH: HOURS_MONTH, PERIODS: PERIODS, MISSING: MISSING, KIND_LABEL: KIND_LABEL, DEFAULT_CREDITS: DEFAULT_CREDITS,
    RESOURCES: RESOURCES, GROUPS: GROUPS, resourceList: resourceList, defaults: defaults, normalise: normalise, line: line, lineParts: lineParts,
    estimate: estimate, estimateModel: estimateModel, linesFor: linesFor, timeCost: timeCost,
    creditFacts: creditFacts, creditsNote: creditsNote, compareCredits: compareCredits,
    toCsv: toCsv, toMarkdown: toMarkdown,
    NAT_FLOWS: NAT_FLOWS, NAT_IFACES: NAT_IFACES, natLines: natLines, natRoute: natRoute, natSummary: natSummary,
    UNIT_FIELDS: UNIT_FIELDS, unitDefaults: unitDefaults, unitScenario: unitScenario, unitLines: unitLines, unitCost: unitCost,
    PRESETS: PRESETS, presets: Object.keys(PRESETS), preset: preset,
    fmtNum: fmtNum, formatUsd: formatUsd
  };
  root.CostCalc = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
