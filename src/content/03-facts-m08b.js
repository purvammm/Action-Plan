/* Extra verified prices for lessons 8.4–8.7 (task m08b): Lambda Web Functions (requests, active vCPU and
   memory), Step Functions Express duration, and the Cognito Lite and Plus feature plans. On-demand USD for
   Asia Pacific (Mumbai), ap-south-1, read on 26 Dec 2026 from the AWS Price List Bulk API offer files named in
   "src" (AWSLambda published 10 Dec 2026, AmazonStates 10 Dec 2026, AmazonCognito 19 Nov 2026), each with its
   human pricing page in "url". */
(function () {
  var D = '2026-12-26';
  var API = 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/';
  function p(label, usd, unit, url, offer, notes) {
    return { label: label, usd: usd, unit: unit, region: 'ap-south-1', checked: D, url: url,
      src: API + offer + '/current/ap-south-1/index.json', notes: notes || '' };
  }
  var LAMBDA = 'https://aws.amazon.com/lambda/pricing/';
  var SFN = 'https://aws.amazon.com/step-functions/pricing/';
  var COGNITO = 'https://aws.amazon.com/cognito/pricing/';

  COURSE.setFacts({
    prices: {
      'lambda.web.request.million': p('Lambda Web Functions requests (Arm)', 0.3, 'per million requests', LAMBDA, 'AWSLambda',
        'Web Functions run on Arm (Graviton) only. At launch on 12 Oct 2026 they were available in five Regions that do not include Mumbai; the Mumbai price list already lists these rates, so check the AWS Capabilities by Region page before you plan on them. Price List usage type APS3-Lambda-Web-Request-ARM.'),
      'lambda.web.vcpu.second': p('Lambda Web Functions active vCPU (Arm)', 0.0000276944, 'per vCPU-second of active CPU time', LAMBDA, 'AWSLambda',
        'Billed for the CPU time your server actively uses, at 1 ms granularity; time spent waiting on a database or another service uses little CPU. Price List usage type APS3-Lambda-Web-vCPU-Second-ARM.'),
      'lambda.web.memory.gbsecond': p('Lambda Web Functions memory (Arm)', 0.0000036667, 'per GB-second of memory held', LAMBDA, 'AWSLambda',
        'Billed for the memory each execution environment consumes for as long as it exists, including idle time between requests; one environment serves many concurrent requests. Price List usage type APS3-Lambda-Web-Memory-GB-Second-ARM.'),
      'sfn.express.gbsecond': p('Step Functions Express workflow duration (first 1,000 GB-hours a month)', 0.00001667, 'per GB-second', SFN, 'AmazonStates',
        'Duration is rounded up to the next 100 ms and memory is billed in 64 MB chunks (about 50 MB plus the definition and payload sizes). Lower tiers apply beyond 3,600,000 GB-seconds (0.00000833) and beyond 18,000,000 GB-seconds (0.00000456) a month. Price List usage type APS3-StepFunctions-GB-Second.'),
      'cognito.plus.mau': p('Cognito user pools, Plus feature plan', 0.02, 'per monthly active user', COGNITO, 'AmazonCognito',
        'No free tier: every monthly active user of a Plus user pool is billed. Plus adds threat protection (compromised-credential and risky sign-in detection) to the Essentials features. Users who sign in through SAML or OIDC federation are priced separately. Price List usage type APS3-CognitoPlusMAU.'),
      'cognito.lite.mau': p('Cognito user pools, Lite feature plan (first tier above the free users)', 0.0055, 'per monthly active user', COGNITO, 'AmazonCognito',
        'Above the 10,000 monthly active users that are free each month, the next 90,000 cost this rate and larger volumes less (0.0046, 0.00325, 0.0025). Lite has sign-up, sign-in, federation and the classic hosted UI, but not managed login, passkeys or email MFA. Price List usage type APS3-CognitoLiteMAU.')
    },
    sources: [
      { id: 'm08b-price-list', title: 'AWS Price List Bulk API, ap-south-1 offer files for AWSLambda, AmazonStates, AmazonApiGateway and AmazonCognito', url: 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSLambda/current/ap-south-1/index.json', date: 'published 10 Dec 2026 (Lambda, Step Functions, API Gateway), 19 Nov 2026 (Cognito)', checked: D, used: 'The six prices added for lessons 8.4–8.7, and a cross-check of lambda.*, sfn.*, apigw.* and cognito.essentials.mau in 02-facts.js (all matched). Global free usage in the Lambda file: 1,000,000 requests and 400,000 GB-seconds a month; 4,000 Standard state transitions; 10,000 Cognito MAUs.' },
      { id: 'm08b-lambda-pricing', title: 'AWS Lambda pricing', url: 'https://aws.amazon.com/lambda/pricing/', date: 'n.d.', checked: D, used: 'Event Functions are priced per request and GB-second with a free tier of 1 million requests and 400,000 GB-seconds a month; Web Functions per request, active CPU and memory held; MicroVMs per instance-second; Lambda Managed Instances at EC2 prices plus a management fee; Java SnapStart has no extra charge.' },
      { id: 'm08b-sfn-pricing', title: 'AWS Step Functions pricing', url: 'https://aws.amazon.com/step-functions/pricing/', date: 'n.d.', checked: D, used: 'Standard: per state transition, retries included, 4,000 free a month that never expire. Express: per request plus duration rounded to 100 ms in 64 MB memory chunks.' },
      { id: 'm08b-cognito-pricing', title: 'Amazon Cognito pricing', url: 'https://aws.amazon.com/cognito/pricing/', date: 'n.d.', checked: D, used: 'Lite, Essentials and Plus feature plans; Essentials is the default for new user pools; 10,000 free MAUs for Lite and Essentials, none for Plus; 50 free MAUs for SAML or OIDC federation.' }
    ]
  });
})();
