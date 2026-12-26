/* Module 11 registration. Lessons in m11-l1.js … m11-l5.js; lab in m11-y-lab.js; quiz, summary, inline cheat sheet,
   references and the Phase 4 checkpoint in m11-z-wrap.js. */
COURSE.addModule({
  id: 'm11',
  num: 11,
  phase: 4,
  title: 'Infrastructure as code with CloudFormation and CDK',
  sessions: 7,
  intro: `Since Module 3 you have built KiranaLoop one command at a time: the VPC \`kl-vpc\`, the table \`kl-orders\`, the order API \`kl-orders-api\`, the bus \`kl-orders-bus\` and its queues. Each lab ended with \`cleanup.sh\` because nothing remembered what had been created. The labs also handed you small CDK apps in \`base-cdk/\` for the parts that were not the topic, and you deployed them without reading them. This module turns that around: everything becomes tested code that can create, change and delete a whole environment on demand.

You start with CloudFormation, the AWS service that does the real work underneath the CDK: templates, stacks, change sets, rollback, drift and the policies that keep data safe when a stack is deleted. Then you write the CDK in Java, the same Maven projects as \`base-cdk/\`, with typed props, \`grant*\` methods instead of hand-written IAM and cross-stack references that do not lock you in. You test it with JUnit and cdk-nag, review \`cdk diff\` before every deploy, and deliver it from GitHub Actions through the OIDC role from Module 2, with no stored keys. The lab rebuilds KiranaLoop as one app with the stacks \`KlNetwork\`, \`KlData\`, \`KlApi\` and \`KlAsync\`, and the Phase 4 checkpoint asks you to add a new event consumer to it. Terraform gets a short comparison here; its depth belongs to the DevOps course.`,
  objectives: [
    'Write CloudFormation templates with parameters, mappings, conditions, outputs and intrinsic functions, and read a change set (actions, replacement, policy action) before you execute it.',
    'Protect data and recover from failed or drifted stacks with DeletionPolicy, UpdateReplacePolicy, rollback options, drift detection and drift-aware change sets, and know when nested stacks or StackSets fit.',
    'Explain how a CDK app becomes CloudFormation (constructs at levels L1 to L3, environments, synth, diff, deploy, destroy, assets and context), bootstrap an account and Region, and say why the CLI and the construct library have different version numbers.',
    'Build a multi-stack CDK app in Java with builders, typed props, grant methods, removal policies and tagging aspects, and get out of the cross-stack reference trap when a shared resource changes.',
    'Test infrastructure code with fine-grained assertions, snapshot tests and cdk-nag rule packs with justified suppressions, review cdk diff before every deploy, and keep secrets out of templates.',
    'Deliver infrastructure from GitHub Actions through an OIDC deploy role, with synth and tests on every pull request, approvals, deploy on merge and drift checks, and compare this with Terraform.'
  ],
  lessons: []
});
