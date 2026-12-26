/* Extra verified prices for lessons 12.1–12.4 (task m12a): high-resolution and composite alarms, the second custom
   metric tier, the Essentials log class (formerly Infrequent Access), CloudWatch API requests, Synthetics canary runs,
   Application Signals, X-Ray trace retrieval and Systems Manager Automation. On-demand USD for Asia Pacific (Mumbai),
   ap-south-1, read on 26 Dec 2026 from the AWS Price List Bulk API offer files named in "src" (AmazonCloudWatch
   published 17 Dec 2026, AWSXRay 10 Dec 2026), each with its human pricing page in "url". Automation has no line in
   the Mumbai offer file, so those two ids cite the August 2025 What's New post that states the price for every
   commercial Region. cloudwatch.metric.month, cloudwatch.alarm.month, cloudwatch.dashboard.month, cloudwatch.logs.*
   and xray.traces.million are in 02-facts.js. */
(function () {
  var D = '2026-12-26';
  var API = 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/';
  var CW = 'https://aws.amazon.com/cloudwatch/pricing/';
  function p(label, usd, unit, url, src, notes, region) {
    return { label: label, usd: usd, unit: unit, region: region || 'ap-south-1', checked: D, url: url,
      src: src, notes: notes || '' };
  }
  function offer(code) { return API + code + '/current/ap-south-1/index.json'; }
  var SSM_NEWS = 'https://aws.amazon.com/about-aws/whats-new/2025/08/aws-systems-manager-automation-enhances-runbook/';

  COURSE.setFacts({
    prices: {
      'cloudwatch.metric.month.next240k': p('CloudWatch custom metric, next 240,000 metrics (10,001 to 250,000)', 0.1, 'per metric-month', CW, offer('AmazonCloudWatch'),
        'Second volume tier of custom metrics in an account and Region. Later tiers: 0.05 for the next 750,000 and 0.02 above 1,000,000 metrics. Each unique combination of namespace, metric name and dimension values is one metric, prorated by the hour. Price List usage type APS3-CW:MetricMonitorUsage.'),
      'cloudwatch.alarm.highres.month': p('CloudWatch alarm, high resolution (period of 10, 20 or 30 seconds)', 0.3, 'per alarm metric-month', CW, offer('AmazonCloudWatch'),
        'Three times the standard-resolution alarm (cloudwatch.alarm.month). Like every alarm it is prorated by the hour and charged for each metric in its expression. Price List usage type APS3-CW:HighResAlarmMonitorUsage.'),
      'cloudwatch.alarm.composite.month': p('CloudWatch composite alarm', 0.5, 'per composite alarm-month', CW, offer('AmazonCloudWatch'),
        'One price whatever number of alarms the rule combines; the child metric alarms are charged as usual. Price List usage type APS3-CW:CompositeAlarmMonitorUsage.'),
      'cloudwatch.logs.ingest.essentials.gb': p('CloudWatch Logs ingestion, Essentials log class (formerly Infrequent Access)', 0.335, 'per GB ingested', CW, offer('AmazonCloudWatch'),
        'Half the Standard class price (cloudwatch.logs.ingest.gb). Storage and Logs Insights scans cost the same in both classes. Essentials has no metric filters, subscription filters, Embedded Metric Format extraction or Live Tail. Price List usage type APS3-DataProcessingIA-Bytes.'),
      'cloudwatch.requests.1k': p('CloudWatch API requests (PutMetricData, DescribeAlarms and others)', 0.01, 'per 1,000 requests', CW, offer('AmazonCloudWatch'),
        'The first 1,000,000 requests a month are free. GetMetricData, GetInsightRuleReport and GetMetricWidgetImage are charged per metric requested instead (0.01 per 1,000 metrics for GetMetricData). Price List usage type APS3-CW:Requests.'),
      'cloudwatch.synthetics.run': p('CloudWatch Synthetics canary run', 0.0017, 'per canary run', CW, offer('AmazonCloudWatch'),
        'The first 100 runs a month are free across Regions. A canary is a Lambda function in your account, so Lambda, S3 (artifacts) and CloudWatch Logs charges come on top. Price List usage type APS3-CW:Canary-runs.'),
      'cloudwatch.appsignals.million': p('CloudWatch Application Signals, first 100 million signals', 1.5, 'per million signals', CW, offer('AmazonCloudWatch'),
        'Each inbound request to a service and each outbound call to a dependency is one signal; each SLO adds two signals per SLI period. Next 900 million 0.75, above 1 billion 0.30 per million. With Transaction Search turned on, billing is per GB of spans ingested instead (0.35 per GB for the first 10 TB). New accounts get three months of free usage. Price List usage type APS3-Application-Signals.'),
      'xray.traces.retrieved.million': p('X-Ray traces retrieved or scanned (beyond the free tier)', 0.5, 'per million traces', 'https://aws.amazon.com/xray/pricing/', offer('AWSXRay'),
        'The first 1,000,000 traces retrieved or scanned each month are free; recording costs xray.traces.million. Price List usage types APS3-XRay-TracesAccessed (Traces Retrieved and Traces Scanned).'),
      'ssm.automation.step': p('Systems Manager Automation, step executed', 0.002, 'per step', 'https://aws.amazon.com/systems-manager/pricing/', SSM_NEWS,
        'Price AWS states for every commercial Region (not listed in the Mumbai Price List file). The former free tier of 100,000 steps a month is not offered to customers new since 14 August 2025 and ended for everyone on 31 December 2025. Script time is charged separately (ssm.automation.script.second); API calls a step makes are billed by those services.', 'all commercial Regions'),
      'ssm.automation.script.second': p('Systems Manager Automation, script run time (aws:executeScript)', 0.00003, 'per second', 'https://aws.amazon.com/systems-manager/pricing/', SSM_NEWS,
        'Charged for the seconds an aws:executeScript step runs, on top of the step price. Same free-tier change as ssm.automation.step.', 'all commercial Regions')
    },
    sources: [
      { id: 'm12a-price-list-cloudwatch', title: 'AWS Price List Bulk API, AmazonCloudWatch offer for ap-south-1', url: 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonCloudWatch/current/ap-south-1/index.json', date: 'published 17 Dec 2026', checked: D, used: 'Confirmed the CloudWatch prices in 02-facts.js (Standard logs ingestion 0.67, storage 0.03, Logs Insights 0.0067, first metric tier 0.30, standard alarm 0.10) and added the second metric tier, high-resolution and composite alarms, Essentials ingestion, API requests, canary runs and Application Signals; free tier lines (10 metrics, 10 alarms, 1 million requests, 5 GB logs, 100 canary runs).' },
      { id: 'm12a-price-list-xray', title: 'AWS Price List Bulk API, AWSXRay offer for ap-south-1', url: 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSXRay/current/ap-south-1/index.json', date: 'published 10 Dec 2026', checked: D, used: 'Traces recorded 5.00 per million (matches xray.traces.million) and retrieved or scanned 0.50 per million; 100,000 and 1,000,000 free each month.' },
      { id: 'm12a-cloudwatch-pricing', title: 'Amazon CloudWatch pricing', url: 'https://aws.amazon.com/cloudwatch/pricing/', date: 'n.d.', checked: D, used: 'Alarm billing rules (each metric in an alarm expression, anomaly detection alarm = three alarm metrics, composite alarm flat), Application Signals billing per signal or per GB with Transaction Search, free tiers, dashboard and alarm proration.' },
      { id: 'm12a-ssm-automation-news', title: 'AWS Systems Manager Automation enhances runbook execution control and updates free tier (What\'s New)', url: SSM_NEWS, date: '14 Aug 2025', checked: D, used: 'Automation prices (0.002 per step, 0.00003 per script second) and the end of the Automation free tier.' }
    ]
  });
})();
