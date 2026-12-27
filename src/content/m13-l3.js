/* Lesson 13.3: multi-account governance (why many accounts, AWS Organizations, OUs and consolidated billing,
   SCPs and RCPs at organisation scale, delegated administrators, Control Tower landing zones and controls,
   IAM Identity Center across accounts, and why creating or joining an organisation ends the Free plan).
   Examples run against AWS Emulator: an Identity Center account instance, an organisation skeleton, and two
   SCPs tested with the IAM policy simulator. Embeds iam-eval presets rcp-external-deny and scp-region-deny. */
COURSE.addLessons('m13', [{
  id: 'm13-l3',
  num: '13.3',
  title: 'Multi-account governance',
  minutes: 60,
  label: 'Core',
  prereqs: ['m02-l2', 'm01-l5', 'm13-l1'],
  exam: ['1.1', '1.2'],
  simple: `An AWS account is a hard wall: resources, permissions, quotas and bills are separate by default. Companies therefore use many accounts (production, development, security, logs, backups) and run them together with AWS Organizations: one bill, guardrail policies that no account can override, and one sign-in for people through IAM Identity Center. Control Tower builds this set-up with best-practice defaults. On the Free plan, creating or joining an organisation moves the account to the Paid plan for good, so in this course you rehearse it in AWS Emulator.`,
  analogy: {
    text: `Think of a retail chain's head office and its branches. Head office pays every branch's electricity bill from one account and gets a bulk tariff. It sets rules no branch manager can override, such as "no branch outside Maharashtra and Telangana" and "never switch off the CCTV". Staff get one ID card at head office reception, and it opens only the branches and rooms where they work. Each branch still has its own locks, safe and stock register.`,
    limit: `A head office can also grant a branch manager new powers; organisation guardrails never grant anything, they only take permissions away, and they do not bind head office itself (the management account).`
  },
  how: [
    { type: 'callout', kind: 'warn', title: 'Free plan: do not create an organisation in your account', md: `A Free plan account moves to the Paid plan automatically and permanently on any of these: {{fact:values.freePlan.upgradeTriggers}}. Creating an organisation makes your account its management account, which counts as joining. An ordinary upgrade keeps your remaining credits paying bills until they expire, but joining AWS Organizations does not: the AWS Free Tier Terms say the account can then no longer use or earn Free Tier credits, so from that moment every charge goes to your card. Everything in this lesson runs in AWS Emulator; the lab's multi-account extension is optional and marked Paid plan only.` },
    `### Why many accounts
An account is the strongest isolation boundary AWS offers. IAM principals, resource policies, service quotas, VPCs and the bill all belong to one account, so a mistake or a stolen key in \`kl-dev\` cannot touch production data in \`kl-prod\`, a load test in staging cannot use up production's Lambda concurrency, and the cost of each environment is visible without tagging every resource. Compliance scope shrinks too: only the accounts that hold payment data need the strictest controls.

The AWS whitepaper on organising multiple accounts recommends grouping accounts by function into organisational units:

- **Foundational OUs:** *Security* (a log archive account that receives every account's CloudTrail and Config data, and a security tooling account that runs GuardDuty and Security Hub for everyone) and *Infrastructure* (shared networking, DNS and shared services).
- **Workloads OU**, usually split into production and non-production.
- **Sandbox OU** for experiments, with tight cost guardrails.
- **Procedural OUs** such as Policy Staging (to test new guardrails), Suspended (closed or quarantined accounts) and Exceptions; and **Business Continuity** for backup and DR accounts, where KiranaLoop's locked backup vaults from lesson {{lesson:m13-l2}} would move once it has an organisation.`,
    { type: 'diagram', id: 'm13-l3-d1', title: 'KiranaLoop\'s target organisation (Paid plan)', desc: 'The management account sits at the top and holds only billing, AWS Organizations and IAM Identity Center. Below it are five organisational units. Security holds kl-log-archive and kl-security-tooling. Infrastructure holds kl-network for shared networking and DNS. Workloads holds a Prod OU with kl-prod and a NonProd OU with kl-staging and kl-dev. Business Continuity holds kl-backup with locked backup vaults. Sandbox holds kl-sandbox-purvam with a budget and an expiry tag. Two policies are attached at the root and apply to every member account: the SCP kl-protect-audit and the RCP kl-data-perimeter. The SCP kl-region-guardrail is attached to Workloads and Sandbox.', w: 5, h: 3,
      groups: [ { label: 'Organisation · root: kl-protect-audit (SCP), kl-data-perimeter (RCP)', from: [0, 0], to: [4, 2], kind: 'boundary' } ],
      nodes: [
        { id: 'mgmt', label: 'Management account', sub: 'billing, Organizations, Identity Center', icon: 'org', at: [2, 0], tone: 'accent' },
        { id: 'sec', label: 'Security OU', icon: 'building', at: [0, 1] },
        { id: 'inf', label: 'Infrastructure OU', icon: 'building', at: [1, 1] },
        { id: 'wl', label: 'Workloads OU', sub: 'kl-region-guardrail', icon: 'building', at: [2, 1] },
        { id: 'bc', label: 'Business Continuity OU', icon: 'building', at: [3, 1] },
        { id: 'sbx', label: 'Sandbox OU', sub: 'kl-region-guardrail + cost', icon: 'building', at: [4, 1] },
        { id: 'secacc', label: 'kl-log-archive, kl-security-tooling', sub: 'delegated admin for security services', icon: 'account', at: [0, 2] },
        { id: 'net', label: 'kl-network', sub: 'shared VPCs, DNS', icon: 'account', at: [1, 2] },
        { id: 'apps', label: 'kl-prod, kl-staging, kl-dev', sub: 'in Prod and NonProd OUs', icon: 'account', at: [2, 2] },
        { id: 'bak', label: 'kl-backup', sub: 'locked vaults', icon: 'account', at: [3, 2] },
        { id: 'play', label: 'kl-sandbox-purvam', sub: 'budget, expires tag', icon: 'account', at: [4, 2], tone: 'muted' }
      ],
      edges: [
        { from: 'mgmt', to: 'sec' }, { from: 'mgmt', to: 'inf' }, { from: 'mgmt', to: 'wl' }, { from: 'mgmt', to: 'bc' }, { from: 'mgmt', to: 'sbx' },
        { from: 'sec', to: 'secacc' }, { from: 'inf', to: 'net' }, { from: 'wl', to: 'apps' }, { from: 'bc', to: 'bak' }, { from: 'sbx', to: 'play' }
      ] },
    `### AWS Organizations
An organisation has one **management account**, which creates it and pays for everyone, and **member accounts**, which it creates or invites. Accounts sit in a tree: the **root**, then **{{term:organisational unit}}s** (OUs) nested up to {{fact:values.organizations.ouDepth}} deep. By default an organisation can hold {{fact:values.organizations.maxAccountsDefault}} accounts, a quota you raise from the management account.

- **Consolidated billing** gives one bill per seller of record, combines usage for volume price tiers and shares Savings Plans and Reserved Instance discounts across accounts, at no extra fee. For Indian accounts the seller is AWS India and the bill is in rupees; members from another seller get their own bill.
- **All features** (rather than consolidated billing only) is what enables policies: SCPs, RCPs, and others such as backup policies, tag policies and declarative policies. Each policy type is enabled once on the root.
- **Trusted access and delegated administrators.** Services such as GuardDuty, Security Hub, AWS Config, AWS Backup, CloudTrail and IAM Identity Center can work across the organisation, and the management account can register a member account, for example \`kl-security-tooling\`, as the **{{term:delegated administrator}}** that runs them. That keeps the management account almost empty, which matters because SCPs never restrict it.

### Guardrails: SCPs and RCPs at organisation scale
Lesson {{lesson:m02-l2}} placed SCPs and RCPs in the evaluation logic; here is how they behave across an organisation.

- An **SCP** caps what the IAM users and roles *of member accounts* may do, including each account's root user. An **RCP** caps what anyone may do *to resources in member accounts*, whoever calls. Neither ever grants a permission, and neither applies to the management account or to service-linked roles.
- **Inheritance:** an action must be allowed by an SCP at every level from the root down to the account, and a Deny at any level wins. The default \`FullAWSAccess\` SCP allows everything, so most organisations keep it and add Deny statements (a deny list). Replacing it with narrow Allow statements (an allow list) is stricter and harder to maintain.
- **Limits:** up to {{fact:values.organizations.scpPerTarget}} SCPs attached to the root, each OU and each account, each up to {{fact:values.organizations.scpMaxChars}}; up to {{fact:values.organizations.rcpPerTarget}} RCPs per target, each up to {{fact:values.organizations.rcpMaxChars}}. RCPs now cover dozens of services, among them S3, DynamoDB, KMS, SQS, Secrets Manager, STS and AWS Backup; check the current list before you rely on one.

| KiranaLoop guardrail | Type, where | What it stops |
| --- | --- | --- |
| \`kl-region-guardrail\` | SCP on Workloads and Sandbox | Any Regional action outside ap-south-1 and ap-south-2; global services (IAM, Organizations, CloudFront, Route 53, Support, billing) are exempted with NotAction |
| \`kl-protect-audit\` | SCP on the root | Stopping or deleting CloudTrail, AWS Config and GuardDuty, deleting backup vaults and recovery points (except the \`kl-break-glass\` role), and leaving the organisation |
| \`kl-data-perimeter\` | RCP on the root | Any access to S3, KMS, SQS, Secrets Manager and STS resources by principals outside the organisation (\`aws:PrincipalOrgID\`), except AWS services acting for you |
| \`kl-sandbox-cost\` | SCP on Sandbox | Expensive resource types, for example NAT gateways and large instance families |

Test every new guardrail in the Policy Staging OU first and watch CloudTrail for unexpected denies: an SCP error can stop every deployment in the organisation at once.`,
    { type: 'widget', widget: 'iam-eval', preset: 'rcp-external-deny', caption: 'An RCP is the resource side of the perimeter: a distributor\'s role outside the organisation is denied even though the bucket policy names it. Step through both variants.' },
    `### Control Tower and the landing zone
A **{{term:landing zone}}** is a well-architected multi-account environment: the OUs and accounts above, central logging, identity, guardrails and a way to create new accounts consistently. **{{term:AWS Control Tower}}** builds and governs one. It sets up AWS Organizations if needed, IAM Identity Center, organisation-wide CloudTrail and AWS Config, and an **Account Factory** that creates new accounts with the right baseline. Since landing zone version 4.0, the current version, those integrations are optional, a Security OU is no longer required, and a minimal "controls only" setup is possible.

Its **controls** come in three kinds: *preventive* controls stop an action (implemented with SCPs, RCPs or declarative policies), *detective* controls find non-compliant resources after the fact (AWS Config rules), and *proactive* controls check resources before CloudFormation creates them (hooks). Each control is labelled mandatory, strongly recommended or elective. Control Tower itself has no charge, but the services it turns on do, mainly AWS Config at {{price:config.item}} per configuration item recorded, plus CloudTrail and S3 storage. Setting up a landing zone is one of the actions that end the Free plan.

### IAM Identity Center across accounts
With an **organisation instance** of {{term:IAM Identity Center}}, enabled in the management account (or run by a delegated administrator), people sign in once at the access portal. Users and groups come from the Identity Center directory or from a company identity provider such as Microsoft Entra ID or Okta. A **{{term:permission set}}**, such as \`KlDeveloper\` or \`KlReadOnlyAuditor\`, is a template of policies; when you *assign* a group and a permission set to an account, Identity Center creates a matching role (named \`AWSReservedSSO_…\`) in that account, and \`aws configure sso\` gives short-lived credentials for it. Organisation instances can also be replicated to additional Regions, so sign-in keeps working if the primary Region is impaired. An **account instance**, the only kind possible on a standalone Free plan account, manages users for applications but cannot give anyone access to AWS accounts, which is why this course uses the IAM user \`purvam\` with \`aws login\` (lesson {{lesson:m01-l5}}).`
  ],
  examples: [
    {
      title: 'Identity Center on a standalone account',
      intro: `Real output from AWS Emulator, which behaves like a standalone account (no organisation), as your Free plan account is. Predict which call fails before you look.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `# A standalone account can only have an account instance of IAM Identity Center
INSTANCE=$(aws sso-admin list-instances --no-paginate --query 'Instances[0].InstanceArn' --output text)
STORE=$(aws sso-admin list-instances --no-paginate --query 'Instances[0].IdentityStoreId' --output text)
aws sso-admin describe-instance --instance-arn "$INSTANCE" --query '{Name:Name,Owner:OwnerAccountId,Status:Status}'
# Users and groups work in an account instance...
USER_ID=$(aws identitystore create-user --identity-store-id "$STORE" --user-name purvam --display-name "Purvam Prajapati" \\
  --name GivenName=Purvam,FamilyName=Prajapati --emails Value=purvam@example.com,Type=work,Primary=true --query UserId --output text)
GROUP_ID=$(aws identitystore create-group --identity-store-id "$STORE" --display-name kl-developers --description "KiranaLoop developers" --query GroupId --output text)
aws identitystore create-group-membership --identity-store-id "$STORE" --group-id "$GROUP_ID" --member-id UserId="$USER_ID" > /dev/null
aws identitystore list-group-memberships --identity-store-id "$STORE" --group-id "$GROUP_ID" --query 'length(GroupMemberships)'
# ...but a permission set, which grants access to AWS accounts, needs an organisation instance
aws sso-admin create-permission-set --instance-arn "$INSTANCE" --name KlDeveloper --session-duration PT8H`, run: { id: 'm13-l3-identity', env: 'emulator', transcript: true, expectExit: 'nonzero' } }
      ],
      after: `The user and the group were created and the membership counted, but \`create-permission-set\` failed with a ValidationException: the operation is not supported for account instances. That is the Free plan trade-off from lesson 1.5 in one error message. In an organisation, the same call in the management account returns a permission set ARN; you would then attach \`PowerUserAccess\` or your own policies to it and assign it to \`kl-developers\` in \`kl-dev\` and \`kl-staging\`, but not in \`kl-prod\`.`
    },
    {
      title: 'Sketch the KiranaLoop organisation and test its guardrails',
      intro: `Still real output from AWS Emulator, where creating an organisation costs nothing and ends nothing. You create the organisation and its OUs, then test two SCP documents with the IAM policy simulator, because the emulator does not implement CreatePolicy or AttachPolicy. The last tab shows the calls you would make in a real organisation; it was not run.`,
      tabs: [
        { label: 'kl-region-guardrail.json', lang: 'json', file: 'kl-region-guardrail.json', code: `{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "DenyOutsideIndianRegions",
    "Effect": "Deny",
    "NotAction": ["iam:*", "sts:*", "organizations:*", "account:*", "support:*", "budgets:*", "ce:*",
                  "cloudfront:*", "route53:*", "route53domains:*", "health:*", "trustedadvisor:*",
                  "globalaccelerator:*", "shield:*", "waf:*", "wafv2:*"],
    "Resource": "*",
    "Condition": { "StringNotEquals": { "aws:RequestedRegion": ["ap-south-1", "ap-south-2"] } }
  }]
}` },
        { label: 'kl-protect-audit.json', lang: 'json', file: 'kl-protect-audit.json', code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ProtectAuditAndBackups",
      "Effect": "Deny",
      "Action": ["cloudtrail:StopLogging", "cloudtrail:DeleteTrail", "cloudtrail:UpdateTrail",
                 "config:StopConfigurationRecorder", "config:DeleteConfigurationRecorder",
                 "guardduty:DeleteDetector", "backup:DeleteBackupVault", "backup:DeleteRecoveryPoint"],
      "Resource": "*",
      "Condition": { "ArnNotLike": { "aws:PrincipalArn": "arn:aws:iam::*:role/kl-break-glass" } }
    },
    { "Sid": "StayInTheOrganisation", "Effect": "Deny", "Action": "organizations:LeaveOrganization", "Resource": "*" }
  ]
}` },
        { label: 'administrator.json', lang: 'json', file: 'administrator.json', code: `{ "Version": "2012-10-17", "Statement": [{ "Effect": "Allow", "Action": "*", "Resource": "*" }] }` },
        { label: 'AWS CLI', lang: 'bash', code: `# 1. The organisation: this account becomes the management account
aws organizations create-organization --feature-set ALL --query 'Organization.{FeatureSet:FeatureSet,Management:MasterAccountId}'
ROOT=$(aws organizations list-roots --query 'Roots[0].Id' --output text)
aws organizations list-roots --query 'Roots[0].{Name:Name,PolicyTypes:PolicyTypes}'
# 2. The OU tree from the whitepaper, sized for KiranaLoop
mk() { aws organizations create-organizational-unit --parent-id "$1" --name "$2" --tags Key=project,Value=kiranaloop --query OrganizationalUnit.Id --output text; }
for ou in Security Infrastructure Workloads Sandbox BusinessContinuity PolicyStaging Suspended; do mk "$ROOT" "$ou" > /dev/null; done
WORKLOADS=$(aws organizations list-organizational-units-for-parent --parent-id "$ROOT" --query "OrganizationalUnits[?Name=='Workloads'].Id" --output text)
mk "$WORKLOADS" Prod > /dev/null; mk "$WORKLOADS" NonProd > /dev/null
aws organizations list-organizational-units-for-parent --parent-id "$ROOT" --query 'OrganizationalUnits[].Name' --output text
aws organizations list-organizational-units-for-parent --parent-id "$WORKLOADS" --query 'OrganizationalUnits[].Name' --output text
aws organizations list-accounts --query 'Accounts[].{Id:Id,Name:Name,Status:Status}' --output table
# 3. Both SCPs fit easily under the size limit (counted without white space)
for f in kl-region-guardrail.json kl-protect-audit.json; do printf '%s: %s characters\\n' "$f" "$(jq -c . "$f" | wc -c)"; done
# 4. Test the guardrails: a developer with full IAM permissions, calling us-west-2
aws iam simulate-custom-policy \\
  --policy-input-list "$(cat administrator.json)" "$(cat kl-region-guardrail.json)" "$(cat kl-protect-audit.json)" \\
  --action-names ec2:RunInstances iam:CreateRole organizations:LeaveOrganization \\
  --context-entries ContextKeyName=aws:RequestedRegion,ContextKeyValues=us-west-2,ContextKeyType=string \\
  --query 'EvaluationResults[].{Action:EvalActionName,Decision:EvalDecision,DecidedBy:MatchedStatements[0].SourcePolicyId}' --output table
# 5. The same developer in Hyderabad, and then the break-glass role
aws iam simulate-custom-policy \\
  --policy-input-list "$(cat administrator.json)" "$(cat kl-region-guardrail.json)" "$(cat kl-protect-audit.json)" \\
  --action-names ec2:RunInstances cloudtrail:StopLogging \\
  --context-entries ContextKeyName=aws:RequestedRegion,ContextKeyValues=ap-south-2,ContextKeyType=string \\
    ContextKeyName=aws:PrincipalArn,ContextKeyValues=arn:aws:iam::111122223333:role/kl-developer,ContextKeyType=string \\
  --query 'EvaluationResults[].{Action:EvalActionName,Decision:EvalDecision,DecidedBy:MatchedStatements[0].SourcePolicyId}' --output table
aws iam simulate-custom-policy \\
  --policy-input-list "$(cat administrator.json)" "$(cat kl-region-guardrail.json)" "$(cat kl-protect-audit.json)" \\
  --action-names cloudtrail:StopLogging \\
  --context-entries ContextKeyName=aws:RequestedRegion,ContextKeyValues=ap-south-1,ContextKeyType=string \\
    ContextKeyName=aws:PrincipalArn,ContextKeyValues=arn:aws:iam::111122223333:role/kl-break-glass,ContextKeyType=string \\
  --query 'EvaluationResults[].{Action:EvalActionName,Decision:EvalDecision}' --output table`, run: { id: 'm13-l3-org', env: 'emulator', transcript: true } },
        { label: 'In a real organisation', lang: 'bash', code: `# Paid plan only: run these in the management account of a real organisation
ROOT=$(aws organizations list-roots --query 'Roots[0].Id' --output text)
aws organizations enable-policy-type --root-id "$ROOT" --policy-type SERVICE_CONTROL_POLICY
aws organizations enable-policy-type --root-id "$ROOT" --policy-type RESOURCE_CONTROL_POLICY
REGION_SCP=$(aws organizations create-policy --type SERVICE_CONTROL_POLICY --name kl-region-guardrail \\
  --description "Only Mumbai and Hyderabad, global services exempt" --content file://kl-region-guardrail.json \\
  --query Policy.PolicySummary.Id --output text)
AUDIT_SCP=$(aws organizations create-policy --type SERVICE_CONTROL_POLICY --name kl-protect-audit \\
  --description "Protect CloudTrail, Config, GuardDuty and backups; stay in the organisation" --content file://kl-protect-audit.json \\
  --query Policy.PolicySummary.Id --output text)
# Try both on the Policy Staging OU first; after a clean week in CloudTrail, attach kl-protect-audit
# to the root and kl-region-guardrail to the Workloads and Sandbox OUs
STAGING=$(aws organizations list-organizational-units-for-parent --parent-id "$ROOT" --query "OrganizationalUnits[?Name=='PolicyStaging'].Id" --output text)
aws organizations attach-policy --policy-id "$REGION_SCP" --target-id "$STAGING"
aws organizations attach-policy --policy-id "$AUDIT_SCP" --target-id "$STAGING"
# Let the security tooling account (example ID) run GuardDuty for the whole organisation
aws guardduty enable-organization-admin-account --admin-account-id 222233334444`, illustrative: 'needs a real AWS organisation (Paid plan); AWS Emulator returns NotImplemented for EnablePolicyType, CreatePolicy and AttachPolicy' }
      ],
      after: `What to notice:

- **The organisation skeleton costs nothing to plan.** Nine OUs exist and the only account is the management account. Accounts would be created with \`aws organizations create-account\` or Control Tower's Account Factory and moved into their OUs. The emulator shows SCPs as enabled at once; in AWS you enable each policy type on the root first, as in the last tab.
- **The simulator's verdicts match the design.** \`ec2:RunInstances\` in us-west-2 is an explicit deny from the second policy (the Region guardrail), \`iam:CreateRole\` is allowed because IAM is exempt through NotAction, and leaving the organisation is denied by the third policy. In ap-south-2 the same developer can launch instances but cannot stop CloudTrail; the break-glass role can.
- **A simulation, not the real thing.** The policy simulator does not know these documents are SCPs; it treats them as extra identity policies. For deny-list guardrails the verdict is the same, because an explicit deny wins wherever it sits. For an allow-list SCP, or to see an RCP, an SCP and a bucket policy together, use the evaluator below or test in the Policy Staging OU of a real organisation.
- **Delegated administration** in the last tab is how \`kl-security-tooling\` runs GuardDuty for every account (lesson 13.4) while nobody works in the management account.`
    }
  ],
  tryIt: [
    { type: 'widget', widget: 'iam-eval', preset: 'scp-region-deny', prompt: `Predict all three variants before you run them: \`ec2:RunInstances\` in us-west-2, \`iam:CreateRole\`, and \`ec2:RunInstances\` in ap-south-1, each by a developer with AdministratorAccess in a member account. Then remove \`iam:*\` from the SCP's NotAction list and run \`iam:CreateRole\` again. What changes, and why?`, model: `us-west-2 RunInstances: explicit deny, decided by the SCP's Deny with aws:RequestedRegion. iam:CreateRole: allowed, because IAM is global (its requests are reported in us-east-1) and NotAction exempts it from the Deny; the identity policy grants it. ap-south-1 RunInstances: allowed. Without \`iam:*\` in NotAction, iam:CreateRole matches the Deny (us-east-1 is not an approved Region) and becomes an explicit deny even for administrators, which is the classic Region-guardrail outage: nobody can manage IAM any more.` },
    { type: 'command', prompt: `In a real organisation, attach the SCP with ID \`p-9x2kl7rg\` to the Workloads OU, whose ID is \`ou-4kdl-7wk2lprd\`. Write the AWS CLI command.`, accept: ['re:^aws organizations attach-policy (--policy-id p-9x2kl7rg --target-id ou-4kdl-7wk2lprd|--target-id ou-4kdl-7wk2lprd --policy-id p-9x2kl7rg)$'], model: `aws organizations attach-policy --policy-id p-9x2kl7rg --target-id ou-4kdl-7wk2lprd`, explain: `The same command attaches any Organizations policy type to the root, an OU or an account; the policy then applies to every account below the target. Run it from the management account or a delegated administrator, and attach to the Policy Staging OU first.` },
    { type: 'open', prompt: `KiranaLoop raises funding and opens a Paid plan organisation. Propose its first five member accounts, which OU each goes in, which guardrails apply where, and who administers GuardDuty, Security Hub and AWS Backup. Name one thing you would keep out of the management account and why.`, checklist: [
      'The management account holds billing, Organizations and Identity Center only, no workloads, because SCPs never restrict it',
      'Separate accounts for at least production and non-production, and a log archive account that application teams cannot change',
      'A security tooling account registered as delegated administrator for GuardDuty and Security Hub (and a backup account or delegated administrator for AWS Backup)',
      'The Region guardrail on Workloads and Sandbox, audit and backup protection on the root, and a data-perimeter RCP',
      'People sign in through IAM Identity Center permission sets; no IAM users with long-term keys',
      'New guardrails are tested in a Policy Staging OU before they reach production'
    ], model: `**Accounts:** \`kl-log-archive\` and \`kl-security-tooling\` in Security, \`kl-prod\` in Workloads/Prod, \`kl-staging\` (with \`kl-dev\` later) in Workloads/NonProd, and \`kl-backup\` in Business Continuity. \`kl-sandbox-purvam\` can follow in Sandbox.

**Guardrails:** \`kl-protect-audit\` (CloudTrail, Config, GuardDuty, backups, no leaving) and the \`kl-data-perimeter\` RCP on the root; \`kl-region-guardrail\` on Workloads and Sandbox; a cost guardrail on Sandbox. All of them go through the Policy Staging OU first.

**Administration:** \`kl-security-tooling\` is the delegated administrator for GuardDuty and Security Hub, and \`kl-backup\` receives cross-account copies in a locked vault. People use Identity Center: \`KlDeveloper\` in non-production, \`KlReadOnlyAuditor\` everywhere, and a production deploy role used only by the pipeline.

**Keep out of the management account:** any workload or daily login, because SCPs do not apply there and a compromise there controls every account.` }
  ],
  mistakes: [
    { mistake: `Running workloads, or doing daily work, in the management account.`, fix: `SCPs never restrict the management account, and whoever controls it controls every account. Keep only billing, Organizations and Identity Center there, delegate service administration to member accounts, and protect its root user with MFA.` },
    { mistake: `Attaching a new Region-deny SCP to the root with \`"Action": "*"\` and no exemptions.`, fix: `Exempt global services with NotAction (IAM, Organizations, CloudFront, Route 53, Support, billing), attach it to the Policy Staging OU first and watch CloudTrail for denies before you widen it.` },
    { mistake: `Expecting an SCP to grant access, to restrict a role from another organisation, or to limit the management account and service-linked roles.`, fix: `SCPs only limit principals in member accounts. Grants come from identity and resource policies; outsiders are controlled by resource policies and RCPs; the management account is controlled by keeping it empty.` },
    { mistake: `Creating an organisation on a Free plan account "just to try Identity Center or Control Tower".`, fix: `It moves the account to the Paid plan immediately and permanently, and the account can no longer use its Free Tier credits. Rehearse in AWS Emulator and the evaluator; create a real organisation only when you accept card charges and have budgets in place.` },
    { mistake: `Enabling Control Tower without planning its running cost or its effect on existing accounts.`, fix: `Control Tower is free, but AWS Config records configuration items in every governed account and Region. Budget for it, limit governed Regions to the ones you use, and enrol existing accounts one OU at a time.` }
  ],
  production: `### The platform team's job
A small platform team owns the landing zone: OUs, guardrails, logging, identity and account vending. Product teams get accounts from the vending process (Control Tower's Account Factory, Account Factory for Terraform, or the Landing Zone Accelerator) with the baseline already in place, and request exceptions through a reviewed change to the policies, which live in a repository like any other code. A new account in minutes is the payoff; a guardrail typo that blocks every deployment is the risk, so policy changes go through Policy Staging, peer review and a CloudTrail check.

### Break-glass and root
Keep an emergency role (\`kl-break-glass\`) that guardrails exempt, protected by MFA and alarms on every use, for the day Identity Center or the identity provider is down. For member accounts, centralised root access management in Organizations lets the management account remove root credentials and perform the few root-only tasks centrally, so dozens of root passwords do not exist at all.

### Cost and reporting
Organizations and consolidated billing are free, and combined usage reaches cheaper volume tiers sooner. Each account's spend is visible in Cost Explorer without tags, which makes "cost per environment" trivial and "cost per feature" a tagging question (lesson 13.5). Budget for what the foundation turns on: AWS Config recording, the organisation trail's S3 storage, GuardDuty and Security Hub in every account, and log retention in the archive account.`,
  deeper: `### Allow lists and deny lists
With the default \`FullAWSAccess\` SCP everywhere, you write Deny statements (a deny list) and new AWS services work immediately. With an allow list you detach \`FullAWSAccess\` and allow only named services; then a service must be allowed at every level from the root to the account, so an Allow added only on an OU does nothing if the root's policy lacks it. Allow lists suit tightly regulated accounts; most companies use deny lists plus monitoring.

### Other policy types
Backup policies push AWS Backup plans to every account from the organisation (lesson 13.2's plan, applied everywhere), tag policies standardise tag keys and values, AI services opt-out policies control whether AWS may use content for service improvement, and declarative policies fix a service's configuration, for example blocking public internet access to VPC resources or allowing only approved AMIs; the service itself enforces them, even for service-linked roles, and they keep applying when the service adds new APIs.

### How Identity Center reaches an account
Assigning a permission set to an account makes Identity Center create an IAM role named \`AWSReservedSSO_<permission set>_<random>\` there, trusting the Identity Center SAML provider. Do not edit these roles by hand; change the permission set and reprovision. Permission sets can carry AWS managed policies, customer managed policies (by name, created in each account), an inline policy and a permissions boundary, and can use user attributes for attribute-based access control. Delegated administration of Identity Center cannot manage permission sets assigned to the management account itself, which is one more reason to assign nothing there.

### Data perimeters
A complete perimeter combines three checks: trusted identities (RCPs and resource policies with \`aws:PrincipalOrgID\`), trusted resources (SCPs and VPC endpoint policies with \`aws:ResourceOrgID\`, so code cannot write to someone else's bucket) and expected networks (\`aws:SourceVpce\`, \`aws:SourceIp\`). AWS publishes example policies for each; KiranaLoop's \`kl-data-perimeter\` is the first of the three.`,
  interview: {
    answer: `SCPs and RCPs are AWS Organizations policies that set the maximum permissions in member accounts; neither grants anything. An SCP limits what the IAM users and roles of an account can do, including its root user, for example deny every action outside ap-south-1 and ap-south-2, or deny stopping CloudTrail. An RCP limits who can use the account's resources, for example only principals from our organisation may read our S3 buckets or use our KMS keys, whatever a bucket policy says. What they cannot do: grant permissions, restrict the management account, or restrict service-linked roles; SCPs do not affect principals from other organisations, and RCPs only cover the services that support them. So I keep the management account empty and test every new policy on a staging OU first.`,
    followups: [
      { q: 'How would you lay out KiranaLoop\'s accounts?', a: 'A management account with billing, Organizations and Identity Center only; a Security OU with a log archive and a security tooling account that is delegated administrator for GuardDuty and Security Hub; Infrastructure for shared networking; Workloads split into Prod and NonProd; Business Continuity for locked backup copies; Sandbox with cost guardrails.' },
      { q: 'Why use Control Tower instead of building the landing zone yourself?', a: 'It sets up the organisation, central logging, Identity Center, mandatory controls and an Account Factory in under an hour, and it detects drift from that baseline. Build it yourself only for needs it does not cover. It is free, but the services it enables, mainly AWS Config, cost money.' }
    ]
  },
  recall: {
    line: 'Accounts are the isolation boundary; Organizations adds one bill, OUs, SCPs (limit principals in member accounts) and RCPs (limit access to their resources), delegated administrators and Identity Center permission sets. Control Tower builds the landing zone. Creating or joining an organisation ends the Free plan.',
    cards: [
      { front: 'What can an SCP not do?', back: 'Grant permissions, restrict the management account, restrict service-linked roles, or restrict principals from outside the organisation. It only caps what principals in member accounts can do (root users included).' },
      { front: 'SCP or RCP: which limits whom?', back: 'An SCP limits the principals of member accounts, whatever they call. An RCP limits everyone who calls resources in member accounts, for supported services, for example only principals from the organisation (aws:PrincipalOrgID).' },
      { front: 'Which actions move a Free plan account to the Paid plan?', back: 'Creating or joining an organisation in AWS Organizations, setting up a Control Tower landing zone, joining the AWS Partner Network, a Professional Services contract, an Enterprise Agreement, a Skill Builder Team subscription, or a HIPAA or SEC designation. There is no way back.' },
      { front: 'What are the three kinds of Control Tower controls?', back: 'Preventive (stop the action: SCPs, RCPs, declarative policies), detective (find non-compliance: AWS Config rules) and proactive (check before CloudFormation creates a resource: hooks).' }
    ]
  },
  quick: [
    { id: 'm13-l3-q1', type: 'single', stem: 'KiranaLoop wants the kl-security-tooling account, not the management account, to run GuardDuty for every account in the organisation. What does the management account do?', options: [
      { text: 'Register kl-security-tooling as the delegated administrator for GuardDuty', correct: true, why: 'Delegated administration lets a member account manage an organisation-wide service, so nobody needs to work in the management account.' },
      { text: 'Attach an SCP that allows guardduty:* to kl-security-tooling', correct: false, why: 'SCPs never grant permissions, and they cannot make one account administer others.' },
      { text: 'Move kl-security-tooling into the Security OU', correct: false, why: 'Moving an account changes which policies apply to it; it does not give it administration of a service across the organisation.' },
      { text: 'Create an IAM user for the security team in every member account', correct: false, why: 'That spreads long-term credentials across accounts and still gives no organisation-wide view.' }
    ] },
    { id: 'm13-l3-q2', type: 'multi', stem: 'Which of these are NOT restricted by an SCP attached to the organisation root? (Choose two.)', options: [
      { text: 'IAM roles in the management account', correct: true, why: 'SCPs never affect the management account, which is why it should hold no workloads.' },
      { text: 'Service-linked roles in member accounts', correct: true, why: 'Service-linked roles let AWS services act for you and cannot be restricted by SCPs.' },
      { text: 'The root user of a member account', correct: false, why: 'SCPs do restrict member-account root users.' },
      { text: 'An IAM role with AdministratorAccess in kl-prod', correct: false, why: 'An administrator in a member account is still capped by every SCP above the account.' }
    ] },
    { id: 'm13-l3-q3', type: 'short', stem: 'In IAM Identity Center, what do you assign, together with a user or group, to an AWS account to define the permissions people get there?', accept: ['permission set', 'a permission set', 'permission sets', 're:^(a )?permission sets?$'], explain: 'A permission set is a template of policies; assigning it with a group to an account creates a matching AWSReservedSSO role in that account.' }
  ],
  refs: [
    { title: 'Service control policies (SCPs) (AWS Organizations User Guide)', url: 'https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html' },
    { title: 'What Is AWS Control Tower?', url: 'https://docs.aws.amazon.com/controltower/latest/userguide/what-is-control-tower.html' },
    { title: 'Organization and account instances of IAM Identity Center', url: 'https://docs.aws.amazon.com/singlesignon/latest/userguide/identity-center-instances.html' }
  ]
}]);
