/* Extra verified values for lessons 11.1–11.3 (task m11a): CloudFormation template quotas, rollback trigger
   limits and the CDK bootstrap template and cloud assembly versions that the build-time CLI (2.1152.0) and
   aws-cdk-lib (2.279.0) produce. Read on 26 Dec 2026 from the pages in "src"; the bootstrap version and the
   schema version were also read from real runs (cdk bootstrap --show-template, cdk.out/manifest.json). */
(function () {
  var D = '2026-12-26';
  function f(value, src, extra) {
    var o = { value: value, checked: D, src: src };
    if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
    return o;
  }
  var QUOTAS = 'https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/cloudformation-limits.html';
  var TRIGGERS = 'https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-cfn-rollback-triggers.html';
  var BOOT = 'https://docs.aws.amazon.com/cdk/v2/guide/bootstrapping-env.html';
  var COMPAT = 'https://github.com/aws/aws-cdk-cli/blob/main/COMPATIBILITY.md';

  COURSE.setFacts({
    values: {
      cfn: {
        maxResources: f(500, QUOTAS, { display: '500', notes: 'Resources declared in one template.' }),
        maxParameters: f(200, QUOTAS, { display: '200' }),
        maxOutputs: f(200, QUOTAS, { display: '200' }),
        maxMappings: f(200, QUOTAS, { display: '200', notes: 'Each mapping can have up to 200 attributes.' }),
        templateBodyBytes: f(51200, QUOTAS, { display: '51,200 bytes', notes: 'Template body passed directly in CreateStack, UpdateStack or ValidateTemplate.' }),
        templateS3Size: f('1 MB', QUOTAS, { notes: 'Template body read from an S3 object (--template-url).' }),
        nestedResourcesPerOperation: f(2500, QUOTAS, { display: '2,500', notes: 'Resources a nested stack hierarchy can create, update or delete in one operation.' }),
        rollbackTriggersMax: f(5, TRIGGERS, { display: '5', notes: 'CloudWatch alarms or composite alarms per stack operation.' }),
        rollbackMonitoringMaxMinutes: f(180, TRIGGERS, { display: '180 minutes', notes: 'Monitoring period after all resources are deployed; the default is 0.' })
      },
      cdk: {
        bootstrapVersion: f(34, BOOT, { display: '34', notes: 'Template version shipped with CDK CLI 2.1152.0 (cdk bootstrap --show-template, output BootstrapVersion and SSM parameter /cdk-bootstrap/hnb659fds/version). The developer guide history table lists versions up to 32 (CLI 2.1120.0).' }),
        bootstrapQualifier: f('hnb659fds', BOOT, { notes: 'Default qualifier in every bootstrap resource name: cdk-hnb659fds-<description>-<account>-<Region>.' }),
        cloudAssemblySchema: f('55.0.0', COMPAT, { notes: 'Written by aws-cdk-lib 2.279.0 to cdk.out/manifest.json (local synth); a CLI must support this schema version to deploy the app.' })
      }
    },
    sources: [
      { id: 'm11a-cfn-quotas', title: 'Understand CloudFormation quotas (CloudFormation User Guide)', url: QUOTAS, date: 'n.d.', checked: D,
        used: '500 resources, 200 parameters, outputs and mappings per template; 51,200-byte template body in a request and 1 MB from S3; 2,500 resources per nested-stack operation (lesson 11.1).' },
      { id: 'm11a-cfn-rollback-triggers', title: 'Roll back your CloudFormation stack on alarm breach with rollback triggers (CloudFormation User Guide)', url: TRIGGERS, date: 'n.d.', checked: D,
        used: 'Up to 5 alarm-based rollback triggers per operation, monitoring period 0 to 180 minutes (lesson 11.1).' },
      { id: 'm11a-cdk-bootstrap', title: 'Bootstrap your environment for use with the AWS CDK (AWS CDK v2 Developer Guide), and cdk bootstrap --show-template from CLI 2.1152.0', url: BOOT, date: 'n.d.', checked: D,
        used: 'Bootstrap stack CDKToolkit, five roles, qualifier hnb659fds, no customer managed KMS key by default; template version 34 from the CLI itself (lesson 11.2).' },
      { id: 'm11a-cdk-compat', title: 'CDK CLI and AWS Construct Library compatibility table (aws-cdk-cli on GitHub)', url: COMPAT, date: 'n.d.', checked: D,
        used: 'Since CLI 2.1000.0 the CLI and the library are versioned separately; a library version works with the CLI current at its release and every newer CLI, through the cloud assembly schema version (lesson 11.2).' }
    ]
  });
})();
