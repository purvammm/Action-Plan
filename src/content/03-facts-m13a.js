/* Extra verified prices and values for lessons 13.1–13.3 and the dr cheat sheet (task m13a): AWS Backup copy,
   restore and restore-testing charges, S3 Replication Time Control, copied RDS snapshots, Elastic Disaster
   Recovery, Amazon Application Recovery Controller (ARC), and the Organizations, Well-Architected and AWS Backup
   limits the lessons quote. Read on 26 Dec 2026 from the AWS Price List Bulk API offer files in "src" and the
   documentation pages in "src" (values). Hyderabad (ap-south-2) prices for S3, DynamoDB, ELB, Fargate, AWS Backup
   and public IPv4 were also read and are the same as Mumbai's, so lessons reuse the ap-south-1 price ids there. */
(function () {
  var D = '2026-12-26';
  var API = 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/';
  function offer(code, region) { return API + code + '/current/' + (region || 'ap-south-1') + '/index.json'; }
  function p(label, usd, unit, url, src, notes, region) {
    return { label: label, usd: usd, unit: unit, region: region || 'ap-south-1', checked: D, url: url, src: src, notes: notes || '' };
  }
  function f(value, src, extra) {
    var o = { value: value, checked: D, src: src };
    if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
    return o;
  }
  var BACKUP = 'https://aws.amazon.com/backup/pricing/';
  var ARC = 'https://aws.amazon.com/application-recovery-controller/pricing/';
  var ORGQ = 'https://docs.aws.amazon.com/organizations/latest/userguide/orgs_reference_limits.html';
  var WA = 'https://docs.aws.amazon.com/wellarchitected/latest/framework/release-notes.html';
  var WABLOG = 'https://aws.amazon.com/blogs/architecture/announcing-updates-to-the-aws-well-architected-framework-3/';
  var LENS = 'https://docs.aws.amazon.com/wellarchitected/latest/userguide/lenses.html';
  var XREGION = 'https://docs.aws.amazon.com/aws-backup/latest/devguide/cross-region-backup.html';
  var LOCK = 'https://docs.aws.amazon.com/aws-backup/latest/devguide/vault-lock.html';
  var ZONAL = 'https://docs.aws.amazon.com/r53recovery/latest/dg/what-is-route53-recovery.html';

  COURSE.setFacts({
    prices: {
      // AWS Backup (offer AWSBackup, ap-south-1, published 25 Dec 2026)
      'backup.copy.ddb.gb': p('AWS Backup cross-Region copy of DynamoDB backups, Mumbai to Hyderabad', 0.106, 'per GB copied', BACKUP, offer('AWSBackup'),
        'Data transfer for a copy job that sends a DynamoDB recovery point from ap-south-1 to a vault in ap-south-2 (usage type APS3-APS5-CrossRegion-WarmBytes-DynamoDB). The first copy is full; later copies are incremental only where the resource supports incremental backups. Storage of the copy is then billed in ap-south-2 at the warm storage rate (ddb.backup.gbmonth, the same price there).'),
      'backup.copy.s3.gb': p('AWS Backup cross-Region copy of S3 backups, Mumbai to Hyderabad', 0.086, 'per GB copied', BACKUP, offer('AWSBackup'),
        'Usage type APS3-APS5-CrossRegion-WarmBytes-S3; RDS, Aurora and EBS copies to Hyderabad are charged the same 0.086 per GB.'),
      'backup.restore.ddb.gb': p('AWS Backup restore of a DynamoDB backup from warm storage', 0.171, 'per GB restored', BACKUP, offer('AWSBackup'),
        'Usage type APS3-Restore-WarmBytes-DynamoDB; restoring from cold storage costs 0.228 per GB. The restored table is then billed like any table.'),
      'backup.restoretest.each': p('AWS Backup restore testing, fixed fee per recovery point restored in a test', 1.65, 'per restore test', BACKUP, offer('AWSBackup'),
        'Usage type APS3-RT-RecoveryPoint-FixedFee. The restore itself (for example backup.restore.ddb.gb) and the restored resource, until AWS Backup deletes it after the validation window, are charged on top.'),
      // S3 Replication Time Control (offer AmazonS3, ap-south-1)
      's3.rtc.transfer.gb': p('S3 Replication Time Control data transfer, Mumbai to Hyderabad', 0.015, 'per GB replicated', 'https://aws.amazon.com/s3/pricing/', offer('AmazonS3'),
        'Usage type APS3-APS5-S3RTC-Out-Bytes. Charged on top of inter-Region data transfer (data.interregion.gb), the PUT request for each replica and the replica storage; RTC also turns on replication metrics, billed as CloudWatch custom metrics.'),
      // RDS copied snapshots and replicated automated backups (offer AmazonRDS, ap-south-1 and ap-south-2)
      'rds.snapshot.gbmonth': p('RDS snapshot or replicated automated backup stored in another Region', 0.095, 'per GB-month', 'https://aws.amazon.com/rds/postgresql/pricing/', offer('AmazonRDS'),
        'The RDS backup storage rate (RDS:ChargedBackupUsage), the same in ap-south-1 and ap-south-2. The free backup allocation equals the database storage provisioned in a Region, so copies kept in a recovery Region that runs no database are billed in full. The copy traffic is data.interregion.gb.'),
      // AWS Elastic Disaster Recovery (offer AWSElasticDisasterRecovery, ap-south-1, published 17 Dec 2026)
      'drs.server.hour': p('AWS Elastic Disaster Recovery, per replicating source server', 0.028, 'per server-hour', 'https://aws.amazon.com/disaster-recovery/pricing/', offer('AWSElasticDisasterRecovery'),
        'Usage type APS3-DRS-Replication. The staging area (small replication servers, EBS volumes and snapshots) and any drill or recovery instances are billed separately by EC2 and EBS.'),
      // Amazon Application Recovery Controller (offer AWSR53AppRecoveryController, aws-other)
      'arc.cluster.hour': p('ARC routing control cluster', 2.5, 'per cluster-hour', ARC, offer('AWSR53AppRecoveryController', 'aws-other'),
        'A cluster is a set of redundant Regional endpoints that hosts routing controls; at most 2 per account. Billed for every hour it exists, whether or not you fail over: never create one in a learning account. Zonal shift and zonal autoshift have no charge.', 'global'),
      'arc.regionswitch.plan.month': p('ARC Region switch plan', 70, 'per plan per month', ARC, offer('AWSR53AppRecoveryController', 'aws-other'),
        'One plan orchestrates the Regional recovery of one application; prorated for partial months.', 'global')
    },
    values: {
      organizations: {
        maxAccountsDefault: f(10, ORGQ, { display: '10', notes: 'Default maximum number of accounts in an organisation; adjustable through Service Quotas from the management account. New organisations can start below 10.' }),
        ouDepth: f(5, ORGQ, { display: 'five levels', notes: 'OUs can be nested five levels deep under the root.' }),
        maxOus: f(2000, ORGQ, { display: '2,000' }),
        scpMaxChars: f(10240, ORGQ, { display: '10,240 characters', notes: 'Maximum size of one SCP document; RCPs allow 5,120 characters.' }),
        rcpMaxChars: f(5120, ORGQ, { display: '5,120 characters' }),
        scpPerTarget: f(10, ORGQ, { display: '10', notes: 'SCPs directly attached to the root, one OU or one account; at least one (FullAWSAccess by default) must stay attached.' }),
        rcpPerTarget: f(5, ORGQ, { display: '5', notes: 'RCPs directly attached to the root, one OU or one account, including the RCPFullAWSAccess policy that cannot be detached.' })
      },
      wellArchitected: {
        updated: f('16 November 2026', WA, { notes: 'Framework rewrite: Cloud Foundations added, workload guidance consolidated under Cloud Workloads, six pillar whitepapers merged into one document.' }),
        workloadPractices: f(216, WABLOG, { display: '216', notes: 'Best practices in Cloud Workloads, down from 307 (also counted in the framework table of contents: OPS 28, SEC 52, REL 63, PERF 26, COST 33, SUS 14).' }),
        foundationPractices: f(45, WABLOG, { display: '45', notes: 'Best practices in Cloud Foundations, in seven capabilities.' }),
        lensesPerWorkload: f(20, LENS, { display: '20', notes: 'Up to five lenses can be added at a time; 20 in total per workload.' })
      },
      awsBackup: {
        coldMinDays: f(90, XREGION, { display: '90 days', notes: 'Backups moved to cold storage stay there at least 90 days; retention must exceed the cold transition by 90 days. Cold-tier backups cannot be copied across Regions or accounts.' }),
        lockGraceMinDays: f(3, LOCK, { display: '3 days (72 hours)', notes: 'Minimum grace time (ChangeableForDays) before a compliance-mode vault lock becomes immutable.' })
      },
      arc: {
        zonalShiftMaxDays: f(3, ZONAL, { display: 'three days', notes: 'A zonal shift is manual and temporary, with an expiry of up to three days that you can extend.' })
      }
    },
    sources: [
      { id: 'm13a-wa-framework', title: 'AWS Well-Architected Framework: release notes, Cloud Foundations, Cloud Workloads and the pillar design principles', url: WA, date: '16 Nov 2026', checked: D,
        used: 'The 16 November 2026 restructure (Cloud Foundations with seven capabilities and 45 best practices; six pillars under Cloud Workloads with 216) and the current design principle names of every pillar (lesson 13.1).' },
      { id: 'm13a-wa-tool', title: 'AWS Well-Architected Tool user guide: what is AWS Well-Architected, lenses, Lens Catalog, running a WAFR', url: 'https://docs.aws.amazon.com/wellarchitected/latest/userguide/well-architected.html', date: '2 Dec 2026', checked: D,
        used: 'Workloads, lenses (16 in the Lens Catalog, including Serverless Applications), HRIs and MRIs, improvement plans and milestones; Well-Architected optimization needs a Business+ or higher support plan (lesson 13.1).' },
      { id: 'm13a-dr-whitepaper', title: 'Disaster Recovery of Workloads on AWS: Recovery in the Cloud (AWS whitepaper)', url: 'https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html', date: 'n.d.', checked: D,
        used: 'The four strategies and their RPO and RTO scale (hours, tens of minutes, minutes, real time) and the advice to fail over with data plane operations (lesson 13.2, dr cheat sheet).' },
      { id: 'm13a-backup', title: 'AWS Backup Developer Guide: feature availability, advanced DynamoDB backup, cross-Region and cross-account copies, Vault Lock, logically air-gapped vaults, restore testing', url: 'https://docs.aws.amazon.com/aws-backup/latest/devguide/backup-feature-availability.html', date: 'n.d.', checked: D,
        used: 'Plans, rules, copy actions, vaults and locks; DynamoDB cross-Region copies need advanced features (on by default since November 2021); cross-account copies need an organisation (lesson 13.2).' },
      { id: 'm13a-arc', title: 'What is ARC? (Amazon Application Recovery Controller Developer Guide) and ARC pricing', url: ZONAL, date: 'n.d.', checked: D,
        used: 'Zonal shift, zonal autoshift, Region switch, routing control; readiness check closed to new customers; prices (lesson 13.2).' },
      { id: 'm13a-drs', title: 'AWS Elastic Disaster Recovery user guide and FAQs', url: 'https://docs.aws.amazon.com/drs/latest/userguide/what-is-drs.html', date: 'n.d.', checked: D,
        used: 'Block-level server replication into a staging area, drills, point-in-time recovery and failback; RPO of seconds and RTO of minutes (lesson 13.2).' },
      { id: 'm13a-organizations', title: 'AWS Organizations User Guide: quotas, SCPs, RCPs and delegated administrators', url: ORGQ, date: 'n.d.', checked: D,
        used: 'Quotas (10 SCPs of up to 10,240 characters per target, 5 RCPs, OUs five levels deep), what SCPs and RCPs do not affect, the long RCP service list and the delegated administrator model (lesson 13.3).' },
      { id: 'm13a-control-tower', title: 'AWS Control Tower User Guide (what it is, release notes 2025 and 2026) and pricing', url: 'https://docs.aws.amazon.com/controltower/latest/userguide/2025-all.html', date: '17 Nov 2025 (landing zone 4.0)', checked: D,
        used: 'Landing zone 4.0 is current (Controls-Only experience, optional integrations, no required Security OU); preventive, detective and proactive controls; no charge for Control Tower itself (lesson 13.3).' },
      { id: 'm13a-identity-center', title: 'IAM Identity Center User Guide: organization and account instances, multi-Region', url: 'https://docs.aws.amazon.com/singlesignon/latest/userguide/identity-center-instances.html', date: 'n.d.', checked: D,
        used: 'Only an organisation instance gives multi-account permission sets and the AWS account access portal; organisation instances can be replicated to more Regions (lesson 13.3).' }
    ]
  });
})();
