/* Extra verified prices and values for lessons 8.1–8.3 (task m08a): Lambda ephemeral storage and the two SnapStart
   charges that apply to Python and .NET (not Java). On-demand USD for Asia Pacific (Mumbai), ap-south-1, read on
   26 Dec 2026 from the AWS Price List Bulk API offer file AWSLambda (published 10 Dec 2026), each with its human
   pricing page in "url". Values: Lambda limits and defaults checked the same day in the AWS Lambda Developer Guide. */
(function () {
  var D = '2026-12-26';
  var API = 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSLambda/current/ap-south-1/index.json';
  var LAMBDA = 'https://aws.amazon.com/lambda/pricing/';
  var QUOTAS = 'https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html';
  function p(label, usd, unit, notes) {
    return { label: label, usd: usd, unit: unit, region: 'ap-south-1', checked: D, url: LAMBDA, src: API, notes: notes || '' };
  }
  function f(value, src, notes) {
    var o = { value: value, checked: D, src: src };
    if (notes) o.notes = notes;
    return o;
  }

  COURSE.setFacts({
    prices: {
      'lambda.storage.gbsecond': p('Lambda ephemeral storage above the free 512 MB (x86 and Arm)', 0.0000000352, 'per GB-second',
        'Charged only for the /tmp storage you configure above 512 MB, for the duration of each invocation; the same price on x86_64 and arm64. Price List usage types Lambda-Storage-GB-Second and Lambda-Storage-GB-Second-ARM.'),
      'lambda.snapstart.cache.gbsecond': p('Lambda SnapStart snapshot cache (Python and .NET only)', 0.0000018058, 'per GB-second',
        'Charged for every published SnapStart version while it is active, by the memory and disk assigned to the function, with a minimum of 3 hours. Java functions pay no SnapStart charges. Price List usage type Lambda-SnapStart-Cached-GB-S.'),
      'lambda.snapstart.restore.gb': p('Lambda SnapStart restore (Python and .NET only)', 0.000166559, 'per GB restored',
        'Charged each time Lambda resumes an execution environment from a snapshot, by the memory and disk assigned to the function. Java functions pay no SnapStart charges. Price List usage type Lambda-SnapStart-Restored-GB.')
    },
    values: {
      lambda: {
        memoryRange: f('128 MB to 10,240 MB in 1 MB steps (default 128 MB); 1,769 MB gives the equivalent of one vCPU', QUOTAS),
        timeoutMax: f('1,800 seconds (30 minutes), default 3 seconds; 5,400 seconds for asynchronous and event source mapping invocations on Lambda Managed Instances', 'https://docs.aws.amazon.com/lambda/latest/dg/configuration-timeout.html',
          'Changed from the long-standing 900 seconds. AWS Emulator 1.0.1367 still rejects values above 900.'),
        tmpRange: f('512 MB to 10,240 MB of /tmp in 1 MB steps (default 512 MB)', QUOTAS),
        accountConcurrency: f('1,000 concurrent executions per Region by default, raised on request to tens of thousands; new accounts start with reduced concurrency and memory quotas that AWS raises automatically with usage', QUOTAS),
        scalingRate: f('1,000 new execution environments every 10 seconds for each function (refilled continuously)', 'https://docs.aws.amazon.com/lambda/latest/dg/scaling-behavior.html'),
        asyncRetries: f('2 retries of function errors by default (configurable 0–2), one minute then two minutes apart; events kept up to 6 hours (MaximumEventAgeInSeconds 60–21,600)', 'https://docs.aws.amazon.com/lambda/latest/dg/invocation-async-error-handling.html')
      }
    },
    sources: [
      { id: 'm08a-price-list', title: 'AWS Price List Bulk API, ap-south-1 offer file for AWSLambda', url: API, date: 'published 10 Dec 2026', checked: D,
        used: 'Added lambda.storage.gbsecond and the two SnapStart charges for Python and .NET; re-checked lambda.requests.million, lambda.gbsecond.x86, lambda.gbsecond.arm and both provisioned concurrency prices (unchanged).' },
      { id: 'm08a-lambda-quotas', title: 'Lambda quotas (AWS Lambda Developer Guide)', url: QUOTAS, date: 'n.d.', checked: D,
        used: 'Memory, timeout (now 1,800 seconds), /tmp, payload (6 MB synchronous, 1 MB asynchronous), scaling-rate and default concurrency quotas; reduced quotas for new accounts.' },
      { id: 'm08a-snapstart', title: 'Improving startup performance with Lambda SnapStart (AWS Lambda Developer Guide)', url: 'https://docs.aws.amazon.com/lambda/latest/dg/snapstart.html', date: 'n.d.', checked: D,
        used: 'Java 11 and later, Python 3.12 and later, .NET 8 and later, zip and container images; no provisioned concurrency, EFS, S3 Files or /tmp above 512 MB; all commercial Regions except Asia Pacific (New Zealand) and Asia Pacific (Taipei); no extra charge for Java.' }
    ]
  });
})();
