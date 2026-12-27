COURSE.addPage({
  id: 'free-plan',
  title: 'Free plan rules',
  intro: 'What the AWS Free plan gives a new account, what ends it early, and what happens afterwards. Checked on 23 December 2026 against the AWS Billing User Guide, the Free Tier FAQ and the AWS Free Tier Terms; re-check before you rely on a date.',
  blocks: [
    { type: 'table', caption: 'The Free plan at a glance', head: ['Topic', 'Rule (23 Dec 2026)'], rows: [
      ['Credits at sign-up', '{{fact:values.freePlan.creditsAtSignup}} USD for new accounts on either plan'],
      ['Credits you can earn', 'Up to {{fact:values.freePlan.creditsEarnMax}} USD more by completing the Explore AWS activities on Console Home within the first six months'],
      ['How long the plan lasts', '{{fact:values.freePlan.months}} months or until the credits run out, whichever comes first; it cannot be extended'],
      ['Credit expiry', 'Credits expire {{fact:values.freePlan.creditExpiryMonths}} months after the account is opened (the plan itself ends earlier); check the Credits page'],
      ['Credits after an upgrade', 'An ordinary upgrade keeps the remaining credits paying bills until they expire. Joining or creating an AWS organization also moves the account to the Paid plan, but then it can no longer use or earn Free Tier credits'],
      ['What you pay', 'Nothing on your card while the plan lasts: eligible usage is paid from credits'],
      ['What is blocked', '{{fact:values.freePlan.blocked}}'],
      ['Instance types you can launch', '{{fact:values.freePlan.eligibleInstanceTypes}} (paid from credits, not free hours)'],
      ['What moves you to the Paid plan at once', '{{fact:values.freePlan.upgradeTriggers}}'],
      ['After the plan ends', 'The account is closed unless you upgrade; AWS keeps your content for {{fact:values.freePlan.retentionDays}} days, and upgrading in that time restores access'],
      ['How to upgrade', '{{fact:values.freePlan.upgradeSteps}}'],
      ['Checking your balance', '{{fact:values.freePlan.planStateApi}}']
    ] },
    `### Accounts with an Indian address (AWS India)
With a contact and billing address in India the account is with {{fact:values.aispl.seller}}. Invoices are in rupees with GST ({{fact:values.aispl.gst}}). Before services work you complete a verification: {{fact:values.aispl.verification}}. Payment methods: {{fact:values.aispl.paymentMethods}}. The Free plan applies in the same way.`,
    { type: 'callout', kind: 'warn', title: 'Course rule', md: `Stay on the Free plan for the whole course. The only exception is the optional multi-account extension in Module 13, which creates an AWS organization and therefore moves the account to the Paid plan and ends its Free Tier credits. Do it only after the rest of the course, on purpose.` },
    `### Habits that keep the credits for learning
- Run \`cleanup.sh\` and then \`labs/tools/sweep.sh\` at the end of every lab, before you close the laptop.
- Check the balance weekly with \`aws freetier get-account-plan-state\` or the Cost and Usage widget.
- Never leave hourly resources overnight: NAT gateways ({{price:vpc.nat.zonal.hour}}), load balancers ({{price:elb.alb.hour}}), interface endpoints ({{price:vpc.endpoint.interface.hour}} per AZ), public IPv4 addresses ({{price:vpc.ipv4.hour}} each).
- Keep opt-in Regions disabled until the module that needs them.`
  ]
});
