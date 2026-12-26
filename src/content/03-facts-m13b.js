/* Extra verified prices and values for lessons 13.4–13.7 and the cost-traps cheat sheet (task m13b): GuardDuty,
   Inspector, Macie, Security Hub CSPM and the Security Hub Essentials plan, AWS Config rule evaluations, the Cost
   Explorer API, Compute Optimizer enhanced metrics, Budgets actions, the Pricing Calculator, AWS Transform MGN,
   DMS Serverless, Amazon Bedrock (tokens, Guardrails, managed knowledge bases) and Bedrock AgentCore Runtime.
   Read on 26 Dec 2026 from the AWS Price List Bulk API offer files in "src" (ap-south-1 unless the Region says
   otherwise) and the official pages in "url". Sources are listed in research/modules/m13-b.md. */
(function () {
  var D = '2026-12-26';
  var API = 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/';
  function offer(code, region) { return API + code + '/current/' + (region ? region + '/' : '') + 'index.json'; }
  function mum(code) { return offer(code, 'ap-south-1'); }
  function p(label, usd, unit, url, src, notes, region) {
    return { label: label, usd: usd, unit: unit, region: region || 'ap-south-1', checked: D, url: url, src: src, notes: notes || '' };
  }
  function f(value, src, extra) {
    var o = { value: value, checked: D, src: src };
    if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
    return o;
  }
  var GD = 'https://aws.amazon.com/guardduty/pricing/';
  var INSP = 'https://aws.amazon.com/inspector/pricing/';
  var MACIE = 'https://aws.amazon.com/macie/pricing/';
  var SH = 'https://aws.amazon.com/security-hub/pricing/';
  var CONFIG = 'https://aws.amazon.com/config/pricing/';
  var BEDROCK = 'https://aws.amazon.com/bedrock/pricing/';
  var AGENTCORE = 'https://aws.amazon.com/bedrock/agentcore/pricing/';
  var FREESEC = 'https://aws.amazon.com/free/security/';

  COURSE.setFacts({
    prices: {
      // Amazon GuardDuty (offer AmazonGuardDuty, ap-south-1, published 16 Dec 2026)
      'guardduty.cloudtrail.million': p('GuardDuty analysis of CloudTrail management events', 4.4, 'per million events', GD, mum('AmazonGuardDuty'),
        'Usage type APS3-PaidEventsAnalyzed (0.0000044 per event). Part of foundational threat detection; 30-day free trial per account for most protection plans.'),
      'guardduty.logs.gb': p('GuardDuty analysis of VPC Flow Logs and DNS query logs (first 500 GB a month)', 1.1, 'per GB analysed', GD, mum('AmazonGuardDuty'),
        'Usage type APS3-PaidEventsAnalyzed-Bytes; 0.55 per GB from 500 GB, 0.28 from 2,500 GB and 0.17 above 10,000 GB a month. GuardDuty reads its own copy of these logs: you do not have to enable Flow Logs.'),
      'guardduty.s3events.million': p('GuardDuty S3 Protection: S3 data events analysed (first 500 million a month)', 1, 'per million events', GD, mum('AmazonGuardDuty'),
        'Usage type APS3-PaidS3DataEventsAnalyzed (0.000001 per event); cheaper above 500 million.'),
      'guardduty.runtime.vcpu.month': p('GuardDuty Runtime Monitoring for EC2 (first 500 vCPUs)', 1.81, 'per vCPU-month', GD, mum('AmazonGuardDuty'),
        'Usage type APS3-PaidEC2vCPUMonitored; 0.91 from 500 vCPUs, 0.30 above 5,000. Instances whose agent reports are no longer billed for VPC Flow Log analysis.'),
      'guardduty.malware.ebs.gb': p('GuardDuty Malware Protection for EC2: EBS data scanned', 0.04, 'per GB scanned', GD, mum('AmazonGuardDuty'),
        'Usage type APS3-PaidMalwareProtectionEBSDataScanned. GuardDuty-initiated scans are in the 30-day trial when Foundational Threat Detection is on; the scan snapshots are billed too while they exist.'),
      'guardduty.malware.s3.gb': p('GuardDuty Malware Protection for S3: data scanned (after the first GB a month)', 0.1125, 'per GB scanned', GD, mum('AmazonGuardDuty'),
        'Usage type APS3-MalwareProtectionS3DataScanned, plus 0.000271 per object scanned after the first 1,000 a month. Not in the GuardDuty trial, and it keeps billing after GuardDuty is suspended or disabled until you remove the protection from each bucket.'),
      // Amazon Inspector (offer AmazonInspectorV2, ap-south-1, published 10 Dec 2026)
      'inspector.ec2.hour': p('Amazon Inspector EC2 scanning (agent-based, through the SSM Agent)', 0.0021, 'per instance-hour', INSP, mum('AmazonInspectorV2'),
        'Usage type APS3-EC2-Scanning; agentless scanning 0.00289 per instance-hour. 15-day free trial for accounts new to Inspector.'),
      'inspector.lambda.hour': p('Amazon Inspector Lambda standard scanning', 0.0005, 'per function-hour', INSP, mum('AmazonInspectorV2'),
        'Usage type APS3-Lambda-Standard-Scanning, about 0.37 per function per month. ECR image scans are inspector.ecr.scan and inspector.ecr.rescan.'),
      // Amazon Macie (offer AmazonMacie, ap-south-1, published 11 Sep 2026)
      'macie.bucket.day': p('Amazon Macie bucket inventory and evaluation (preventative control monitoring)', 0.003288, 'per bucket-day', MACIE, mum('AmazonMacie'),
        'Usage type APS3-PaidDataInventoryEvaluation, about 0.10 per bucket per month. In the 30-day trial per Region.'),
      'macie.discovery.gb': p('Amazon Macie sensitive data discovery (after the free 1 GB a month)', 1.25, 'per GB inspected', MACIE, mum('AmazonMacie'),
        'Usage type APS3-SensitiveDataDiscovery; 0.63 per GB from 50 TB and 0.31 above 500 TB. Automated discovery also bills object monitoring per object-day.'),
      // AWS Security Hub CSPM and the Security Hub Essentials plan (offer AWSSecurityHub, ap-south-1, published 10 Dec 2026)
      'securityhub.cspm.check': p('Security Hub CSPM security check (first 100,000 a month per account and Region)', 0.001, 'per security check', SH, mum('AWSSecurityHub'),
        'Usage type APS3-PaidComplianceCheck; 0.0008 per check from 100,000 and 0.0005 above 500,000. 30-day trial per account and Region. The controls run as AWS Config rules, so Config configuration items are billed as well.'),
      'securityhub.cspm.ingest': p('Security Hub CSPM finding ingestion from other services (beyond 10,000 a month)', 0.00003, 'per finding ingested', SH, mum('AWSSecurityHub'),
        'Usage type APS3-OtherProduct:PaidFindingsIngestion. The first 10,000 a month per account and Region are free; findings from CSPM\'s own checks are always free.'),
      'securityhub.essentials.ec2.hour': p('Security Hub Essentials plan: EC2 instance monitored', 0.0056944, 'per instance-hour', SH, mum('AWSSecurityHub'),
        'Usage type APS3-MonitoredEC2; also 0.0004745 per Lambda function-hour and 0.0003164 per container image-hour. Optional plan with a 30-day trial. Security Hub without the Essentials plan has no charge since 16 December 2026.'),
      // AWS Config (offer AWSConfig, ap-south-1, published 10 Dec 2026)
      'config.rule.evaluation': p('AWS Config rule evaluation (first 100,000 a month)', 0.001, 'per rule evaluation', CONFIG, mum('AWSConfig'),
        'Usage type APS3-ConfigRuleEvaluations; 0.0008 from 100,000 and 0.0005 above 500,000. Conformance pack evaluations and proactive evaluations are priced the same. Config has no free trial.'),
      'config.item.daily': p('AWS Config configuration item, daily recording', 0.012, 'per configuration item', CONFIG, mum('AWSConfig'),
        'Usage type APS3-ConfigurationItemRecordedDaily. Continuous recording is config.item.'),
      // Cost management
      'ce.api.request': p('Cost Explorer API request', 0.01, 'per paginated request', 'https://aws.amazon.com/aws-cost-management/aws-cost-explorer/pricing/', offer('AWSCostExplorer'),
        'Usage type USE1-APIRequest. The Cost Explorer console is free; every paginated API call (GetCostAndUsage, GetCostForecast and others) is billed.', 'global'),
      'computeoptimizer.eim.hour': p('Compute Optimizer enhanced infrastructure metrics', 0.0003360215, 'per resource-hour', 'https://aws.amazon.com/compute-optimizer/pricing/', mum('AWSComputeOptimizer'),
        'Usage type APS3-EnhancedInfrastructureMetrics, about 0.25 per resource per month. Paid option that extends the lookback to 93 days; the default recommendations are free.'),
      'budgets.action.day': p('AWS Budgets action-enabled budget (beyond the first two)', 0.1, 'per budget per day', 'https://aws.amazon.com/aws-cost-management/aws-budgets/pricing/', 'https://aws.amazon.com/aws-cost-management/aws-budgets/pricing/',
        'Budget monitoring and notifications are free; the first two action-enabled budgets are free each month.', 'global'),
      'calculator.bill.estimate': p('AWS Pricing Calculator bill estimate in the console (beyond five a month)', 2, 'per bill estimate', 'https://docs.aws.amazon.com/cost-management/latest/userguide/pricing-calculator.html', 'https://docs.aws.amazon.com/cost-management/latest/userguide/pricing-calculator.html',
        'Workload estimates and the public calculator at calculator.aws are free.', 'global'),
      // Migration
      'mgn.server.hour': p('AWS Transform MGN (formerly AWS Application Migration Service), after the free hours', 0.042, 'per source server replication-hour', 'https://aws.amazon.com/application-migration-service/pricing/', mum('AWSApplicationMigrationSvc'),
        'Usage type APS3-MGN-Replication. Each source server replicates free for 2,160 hours (90 days of continuous replication); the replication servers, staging EBS volumes and launched instances are billed by EC2 and EBS.'),
      'dms.serverless.dcu.hour': p('AWS DMS Serverless replication capacity', 0.113289353, 'per DCU-hour', 'https://aws.amazon.com/dms/pricing/', mum('AWSDatabaseMigrationSvc'),
        'Usage type APS3-DMSServerlessRepCapacityUsg:1 (priced per DCU-hour at every capacity size). Replication instances are the provisioned alternative.'),
      // Amazon Bedrock (offers AmazonBedrock, published 23 Dec 2026, and AmazonBedrockFoundationModels, published 22 Dec 2026)
      'bedrock.haiku45.in.input.million': p('Amazon Bedrock: Claude Haiku 4.5 input tokens, India geographic profile (in.)', 1.1, 'per million input tokens', BEDROCK, mum('AmazonBedrockFoundationModels'),
        'AWS Marketplace offer, "Regional" rate in ap-south-1 (in-Region and geographic profiles). The global profile costs 1.00. On-demand Standard tier; batch inference is cheaper for supported models.'),
      'bedrock.haiku45.in.output.million': p('Amazon Bedrock: Claude Haiku 4.5 output tokens, India geographic profile (in.)', 5.5, 'per million output tokens', BEDROCK, mum('AmazonBedrockFoundationModels'),
        'AWS Marketplace offer, "Regional" rate in ap-south-1; the global profile costs 5.00.'),
      'bedrock.titan.embed.v2.million': p('Amazon Bedrock: Titan Text Embeddings V2 (in-Region in ap-south-1)', 0.024, 'per million input tokens', BEDROCK, mum('AmazonBedrock'),
        'Usage type APS3-TitanEmbeddingV2-Text-input-tokens (0.000024 per 1,000 tokens).'),
      'bedrock.guardrail.content.1k': p('Amazon Bedrock Guardrails: content filters', 0.15, 'per 1,000 text units', BEDROCK, mum('AmazonBedrock'),
        'Usage type APS3-Guardrail-ContentPolicyUnitsConsumed. A text unit holds up to 1,000 characters; each enabled filter is charged separately, on input and on output.'),
      'bedrock.guardrail.topic.1k': p('Amazon Bedrock Guardrails: denied topics', 0.15, 'per 1,000 text units', BEDROCK, mum('AmazonBedrock'),
        'Usage type APS3-Guardrail-TopicPolicyUnitsConsumed. Word filters are free.'),
      'bedrock.guardrail.pii.1k': p('Amazon Bedrock Guardrails: sensitive information filters (PII detection)', 0.1, 'per 1,000 text units', BEDROCK, mum('AmazonBedrock'),
        'Usage type APS3-Guardrail-SensitiveInformationPolicyPaidUnitsConsumed; filters that use only your own regular expressions are free. Contextual grounding checks also cost 0.10 per 1,000 text units.'),
      'bedrock.kb.managed.gbmonth': p('Amazon Bedrock Managed Knowledge Base: index storage', 5, 'per GB of raw data per month', BEDROCK, BEDROCK,
        'Parsing, embeddings and reranking with the managed models are included. Read from the pricing page, which shows no Region for this price.', 'as shown on the Bedrock pricing page'),
      'bedrock.kb.managed.retrieve.1k': p('Amazon Bedrock Managed Knowledge Base: standard retrieval (Retrieve API)', 1, 'per 1,000 Retrieve calls', BEDROCK, BEDROCK,
        'Agentic retrieval costs 4.00 per 1,000 calls plus the underlying Retrieve calls.', 'as shown on the Bedrock pricing page'),
      // Amazon Bedrock AgentCore (offer AmazonBedrockAgentCore, ap-south-1, published 23 Dec 2026)
      'agentcore.runtime.vcpu.hour': p('Amazon Bedrock AgentCore Runtime, consumption-based CPU', 0.0895, 'per vCPU-hour', AGENTCORE, mum('AmazonBedrockAgentCore'),
        'Usage type APS3-Runtime:Consumption-based:vCPU. Gateway costs 0.000005 per tool invocation; Memory, Identity and Observability have their own consumption prices.'),
      'agentcore.runtime.gb.hour': p('Amazon Bedrock AgentCore Runtime, consumption-based memory', 0.00945, 'per GB-hour', AGENTCORE, mum('AmazonBedrockAgentCore'),
        'Usage type APS3-Runtime:Consumption-based:Memory.')
    },
    values: {
      security: {
        guarddutyTrial: f('30 days', 'https://docs.aws.amazon.com/guardduty/latest/ug/monitoring_costs.html', { display: '30 days per account', notes: 'For most protection plans (foundational threat detection, S3, EKS, Runtime Monitoring, RDS, Lambda, AI Protection and GuardDuty-initiated malware scans of EC2). AWS lists the trial under the Paid plan.' }),
        inspectorTrial: f('15 days', FREESEC, { display: '15 days for accounts new to Inspector', notes: 'EC2, Lambda and ECR scanning; listed under the Paid plan.' }),
        macieTrial: f('30 days', 'https://docs.aws.amazon.com/macie/latest/user/account-mgmt-free-trial.html', { display: '30 days per Region', notes: 'Bucket monitoring and automated sensitive data discovery (paused at 150 GB analysed); sensitive data discovery jobs are not in the trial (1 GB a month free).' }),
        cspmTrial: f('30 days', FREESEC, { display: '30 days per account and Region' }),
        securityHubTrial: f('30 days', FREESEC, { display: '30 days per account and Region, including the Essentials plan', notes: 'Available even after earlier Security Hub CSPM or Inspector trials.' }),
        configTrial: f('none', 'https://aws.amazon.com/config/pricing/', { display: 'no free trial' }),
        securityHubCoreNoCharge: f('16 December 2026', 'https://aws.amazon.com/about-aws/whats-new/2026/12/security-hub-core-capabilities-no-cost/', { notes: 'Security Hub without the Essentials plan is available at no extra charge; the services that produce findings still bill.' }),
        guarddutyFindingRetention: f('90 days', 'https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_findings_eventbridge.html', { display: '90 days' })
      },
      costMgmt: {
        tagActivation: f('up to 24 hours', 'https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/activating-tags.html', { display: 'up to 24 hours for a new tag key to appear for activation, and up to 24 hours more before reports use it' }),
        tagBackfill: f('12 months', 'https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-allocation-backfill.html', { display: 'the current month and up to 12 previous months' }),
        ceHistory: f('13 months', 'https://docs.aws.amazon.com/cost-management/latest/userguide/ce-what-is.html', { display: '13 months of history and an 18-month forecast, refreshed at least every 24 hours' }),
        computeOptimizerLookback: f('14 days', 'https://docs.aws.amazon.com/compute-optimizer/latest/ug/enhanced-infrastructure-metrics.html', { display: '14 days by default, 32 days at no charge, 93 days with enhanced infrastructure metrics' }),
        savingsPlansTypes: f('Compute, EC2 Instance, Database, SageMaker AI', 'https://docs.aws.amazon.com/savingsplans/latest/userguide/plan-types.html', { display: 'Compute (up to 66% off), EC2 Instance (up to 72%), Database (up to 35%) and SageMaker AI (up to 64%), each for 1 or 3 years' })
      },
      migration: {
        mgnFreeHours: f(2160, 'https://docs.aws.amazon.com/mgn/latest/ug/quick-start-guide-gs.html', { display: '2,160 hours (90 days of continuous replication) per source server' }),
        mgnRename: f('8 June 2026', 'https://aws.amazon.com/about-aws/whats-new/2026/06/aws-transform-mgn-rebrand/', { display: 'AWS Transform MGN (formerly AWS Application Migration Service) since 8 June 2026; the APIs did not change' }),
        migrationHubStatus: f('closed to new customers on 7 November 2025', 'https://docs.aws.amazon.com/migrationhub/latest/ug/migrationhub-availability-change.html', { display: 'closed to new customers on 7 November 2025 and retiring in early 2027, replaced by AWS Transform' })
      },
      bedrock: {
        agentsClassic: f('30 July 2026', 'https://docs.aws.amazon.com/bedrock/latest/userguide/doc-history.html', { display: 'Amazon Bedrock Agents is now Agents Classic and closed to new customers since 30 July 2026; AgentCore is the path for new agents' }),
        agentCoreGa: f('October 2025', 'https://aws.amazon.com/about-aws/whats-new/2025/10/amazon-bedrock-agentcore-available/', { display: 'generally available since October 2025, in Mumbai from the start' }),
        managedKbSince: f('2 March 2026', 'https://docs.aws.amazon.com/bedrock/latest/userguide/doc-history.html', { display: 'fully managed knowledge bases since 2 March 2026, available in ap-south-1' })
      }
    },
    sources: [
      { id: 'm13b-security-pricing', title: 'Price List Bulk API offers for GuardDuty, Inspector, Macie, Security Hub and AWS Config (ap-south-1)', url: mum('AWSSecurityHub'), date: '10 Dec 2026 to 16 Dec 2026 (publication dates)', checked: D,
        used: 'GuardDuty, Inspector, Macie, Security Hub CSPM, Essentials plan and Config prices used in lesson 13.4 and the cost-traps cheat sheet.' },
      { id: 'm13b-security-trials', title: 'Free Cloud Security (AWS Free Tier) and the trial pages of GuardDuty and Macie', url: FREESEC, date: 'n.d.', checked: D,
        used: 'Trial lengths (GuardDuty 30 days, Inspector 15 days, Macie 30 days per Region, Security Hub CSPM and Security Hub 30 days, Config none) and that AWS lists the GuardDuty and Inspector trials under the Paid plan (lesson 13.4).' },
      { id: 'm13b-securityhub', title: 'AWS Security Hub User Guide: introduction, disabling Security Hub, Security Hub CSPM standards, and the What\'s New post of 16 Dec 2026', url: 'https://docs.aws.amazon.com/securityhub/latest/userguide/what-is-securityhub-v2.html', date: '16 Dec 2026 (announcement)', checked: D,
        used: 'Security Hub (unified) versus Security Hub CSPM, their standards, no charge for core Security Hub since 16 December 2026, and how to switch each off (lesson 13.4).' },
      { id: 'm13b-cost-tools', title: 'AWS Cost Management User Guide (Cost Explorer, Cost Optimization Hub, Pricing Calculator), Data Exports, Savings Plans and Compute Optimizer guides', url: 'https://docs.aws.amazon.com/cost-management/latest/userguide/ce-what-is.html', date: 'n.d.', checked: D,
        used: 'Cost Explorer history and API price, tag activation delay, CUR 2.0 and FOCUS exports, Cost Optimization Hub, Compute Optimizer lookbacks and the four Savings Plans types (lesson 13.5).' },
      { id: 'm13b-migration', title: 'AWS Prescriptive Guidance migration strategies, AWS Transform MGN, AWS DMS and the Migration Hub availability change', url: 'https://docs.aws.amazon.com/prescriptive-guidance/latest/large-migration-guide/migration-strategies.html', date: '8 Jun 2026 (MGN rename)', checked: D,
        used: 'The 7 Rs, AWS Transform MGN (formerly Application Migration Service) and its free hours, DMS and DMS Serverless, and Migration Hub closing to new customers (lesson 13.6).' },
      { id: 'm13b-multicloud', title: 'Azure for AWS professionals (Microsoft Learn, updated 23 Dec 2026) and Compare AWS and Azure services to Google Cloud (Google Cloud, updated 8 Dec 2026)', url: 'https://learn.microsoft.com/en-us/azure/architecture/aws-professional/', date: '23 Dec 2026; 8 Dec 2026', checked: D,
        used: 'The service mapping and the real differences in identity, networking and managed Kubernetes (lesson 13.6).' },
      { id: 'm13b-bedrock', title: 'Amazon Bedrock User Guide (model access, Regional availability, knowledge bases, Guardrails, document history) and Amazon Bedrock pricing', url: 'https://docs.aws.amazon.com/bedrock/latest/userguide/model-access.html', date: 'n.d.; history entries 2 Mar 2026 and 30 Jul 2026', checked: D,
        used: 'Model access on first use, inference profiles (India geography), managed and customer-managed knowledge bases, Guardrails filters and prices, Agents Classic closing to new customers (lesson 13.7).' },
      { id: 'm13b-agentcore', title: 'Amazon Bedrock AgentCore: GA announcement (Oct 2025), Supported AWS Regions and the AmazonBedrockAgentCore offer', url: 'https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/agentcore-regions.html', date: 'Oct 2025; offer 23 Dec 2026', checked: D,
        used: 'AgentCore is generally available, its Mumbai features, and consumption pricing for Runtime and Gateway (lesson 13.7).' }
    ]
  });
})();
