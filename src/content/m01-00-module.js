/* Module 1 registration. Lessons are in m01-l1.js … m01-l5.js; the lab in m01-y-lab.js;
   quiz, summary, cheat sheet and references in m01-z-wrap.js. */
COURSE.addModule({
  id: 'm01',
  num: 1,
  phase: 1,
  title: 'Cloud foundations and safe account setup',
  sessions: 6,
  intro: `Before you create anything on AWS, you need three things: a clear picture of what AWS is responsible for and what you are, a deliberate choice of Region, and an account that cannot surprise you with a bill. This module gives you all three.

You will treat AWS as what it really is (a very large set of APIs that you call with signed requests), set up the account the way a careful platform team would (root locked away, day-to-day access through short-lived credentials, budgets and anomaly alerts, an audit trail), and write the clean-up sweep that every later lab ends with. KiranaLoop's store owners trust it with their orders and payments, so the habits you build here are the ones the rest of the course depends on.`,
  objectives: [
    'Explain the shared responsibility model for EC2, RDS, Lambda and S3, and say when the cloud is the wrong choice.',
    'Choose a Region for a workload using latency, data residency, service availability and price, and explain why KiranaLoop uses ap-south-1 with ap-south-2 for recovery.',
    'Describe any AWS action as a signed API call: read an ARN, name the endpoint, explain SigV4, quotas, throttling and retries.',
    'Choose the right sign-up path and plan, and set up budgets, Cost Anomaly Detection, tags and a clean-up sweep before spending anything.',
    'Protect the root user, use short-lived CLI credentials instead of access keys, and turn on an audit trail.',
    'Run AWS CLI v2 against AWS Emulator on your own machine before touching a real account.'
  ],
  lessons: []
});
