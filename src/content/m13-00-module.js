/* Module 13 registration. Lessons in m13-l1.js … m13-l7.js; cheat sheets in m13-x-dr.js (dr, the module's cheat
   sheet) and m13-x-cost-traps.js (cost-traps, an extra reference sheet); lab (the KiranaLoop DR drill) in
   m13-y-lab.js; quiz, summary, references and the Phase 5 and course final checkpoint in m13-z-wrap.js. */
COURSE.addModule({
  id: 'm13',
  num: 13,
  phase: 5,
  title: 'Architecture: resilience, governance, cost and migration',
  sessions: 8,
  intro: `Up to now you built KiranaLoop one service at a time: a network, an edge, compute, storage, a data layer, an order API, events, containers, infrastructure as code and observability. This module asks the questions a solutions architect asks about the whole system. Is it well designed, and how would you prove it in a review? What happens when Mumbai has a bad day, how much data could you lose, how long would stores wait, and have you ever tried it? How do you run ten or fifty AWS accounts without losing control of who can do what? How do you notice an attacker, and what does the platform cost per 1,000 orders?

The lessons follow that order. You run a Well-Architected review and turn its answers into a risk register; you choose a disaster recovery strategy from RPO and RTO targets and price the standby in Hyderabad; you design KiranaLoop's organisation of accounts with guardrails; then you add threat detection and security posture, cost management and FinOps, migration strategies with a short multi-cloud comparison, and an optional look at generative AI with Amazon Bedrock. The lab is a real DR drill between ap-south-1 and ap-south-2 that measures RTO and RPO instead of guessing them. The course ends with a full practice exam and a design review mock interview. One warning runs through the module: creating or joining an AWS organisation, or setting up Control Tower, moves a Free plan account to the Paid plan for good, so everything multi-account is rehearsed in AWS Emulator and the widgets, and the one real multi-account step is an optional, clearly marked extension.`,
  objectives: [
    'Run a Well-Architected review of a workload: explain how the November 2026 framework separates Cloud Foundations from the six pillars of Cloud Workloads, use the Well-Architected Tool with a lens such as the Serverless lens, and turn high and medium risks into an improvement plan with milestones.',
    'Set RPO and RTO with the business, choose between backup and restore, pilot light, warm standby and multi-site active/active, estimate the standby cost of each, and build cross-Region protection with AWS Backup plans, vaults and copies, knowing where Elastic Disaster Recovery and Amazon Application Recovery Controller (ARC) fit.',
    'Design a multi-account organisation with OUs, consolidated billing, SCPs and RCPs, delegated administrators, a Control Tower landing zone and IAM Identity Center permission sets, and explain why creating or joining an organisation moves a Free plan account to the Paid plan.',
    'Detect threats and measure security posture with GuardDuty, Inspector, Macie, Security Hub and AWS Config, respond automatically through EventBridge, and switch every trial off afterwards.',
    'Manage cost as an architect: estimate with the Pricing Calculator, explain a bill with Cost Explorer, data exports and cost allocation tags, act on Cost Optimization Hub, Compute Optimizer and Savings Plans recommendations, find data transfer charges and express cost per 1,000 orders.',
    'Choose a migration strategy with the 7 Rs for each component of an application, plan migration waves with Application Migration Service and DMS, map KiranaLoop to Azure and Google Cloud, and describe at awareness level how Amazon Bedrock adds generative AI with data and cost controls.',
    'Prove a recovery plan in a drill: replicate KiranaLoop to ap-south-2, fail over, measure the real RTO and RPO, fail back and delete every replica.'
  ],
  lessons: []
});
