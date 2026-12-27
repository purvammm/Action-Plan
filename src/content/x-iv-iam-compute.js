/* Interview bank, part 1 (task xiv1): 30 questions on IAM, KMS and secrets (iv-iam-01 to iv-iam-30)
   and 15 on compute: EC2, Auto Scaling and purchase options (iv-compute-01 to iv-compute-15).
   Grounded in Modules 1, 2, 5 and 13.3 (and 11.5 for GitHub OIDC); facts and sources in
   research/modules/xiv1.md. Must-include questions from brief A10: 2, 3, 4, 5, 6, 7, 35 (iam), 17, 18 (compute). */
COURSE.addInterview([
  {
    id: 'iv-iam-01', cat: 'iam', module: 'm02', type: 'concept', difficulty: 1, freq: 'very common',
    q: `What is the difference between an IAM user, a group and a role, and why do teams avoid long-term access keys?`,
    answer: `A user is a long-lived identity for one person or one program, with a console password, access keys or both. A group is only a way to attach policies to many users at once: it cannot sign in, and it cannot be named as the principal of a resource policy. A role has permissions but no password or keys of its own. A person, an AWS service or another account assumes it through AWS STS and gets temporary credentials that expire, after one hour by default.

Teams avoid long-term access keys because they never expire, work from any network, and leak through Git history, laptops, screenshots and CI logs. A stolen session token stops working when its session ends, and CloudTrail records which role session did what.

At KiranaLoop the only IAM user is \`purvam\`, with MFA and no access keys. The CLI signs in with \`aws login\`, and daily work happens through the roles \`kl-developer\` and \`kl-readonly-auditor\`, which require MFA. Applications use roles too, such as \`kl-app-role\` through an instance profile on EC2. In a company with AWS Organizations I would replace IAM users with IAM Identity Center. In an account review I read the IAM credential report for access keys and their last use, and I check that the root user has MFA and no keys.`,
    followups: [
      { q: `When are long-term access keys still acceptable?`,
        a: `When the caller cannot use a role: some third-party tools, or software outside AWS that cannot use IAM Roles Anywhere. Then I scope that user tightly, give it a permissions boundary, keep the keys in Secrets Manager, rotate them and watch the last-used date.` },
      { q: `Can a bucket policy name a group as its principal?`,
        a: `No. Groups are not principals. Name the role, the user or the account, or use a condition such as \`aws:PrincipalTag/team\` or \`aws:PrincipalOrgID\`.` }
    ],
    why: `It defines each identity by how it authenticates and how long its credentials live, which is the distinction interviewers probe. It names the concrete risks of access keys and their replacement (roles, temporary credentials, Identity Center) instead of stopping at "keys are bad".`
  },
  {
    id: 'iv-iam-02', cat: 'iam', module: 'm02', type: 'concept', difficulty: 1, freq: 'very common',
    q: `What is the difference between an identity-based policy and a resource-based policy, and when do you need a resource-based one?`,
    answer: `An identity-based policy is attached to a user, group or role and says what that identity may do. It has no Principal element, because the principal is whoever carries it. A resource-based policy is attached to the resource itself, such as an S3 bucket, an SQS queue, a KMS key, a secret or a role's trust policy, and its Principal element names who may act on that resource.

You need a resource-based policy in three situations. First, cross-account access without assuming a role: the bucket policy in account B names account A's role, and A's identity policy must allow the same call. Second, AWS services acting for you, such as CloudTrail writing to a bucket, which you scope with \`aws:SourceArn\` and \`aws:SourceAccount\`. Third, KMS, where the key policy is the primary control and no IAM policy works unless the key policy allows the account.

Within one account the two form a union: either can grant, and an explicit Deny in either wins. At KiranaLoop, \`kl-app-role\` gets its DynamoDB access from its identity policy, while the bucket policy on \`kl-invoices-<suffix>\` adds a Deny for any request without TLS. When access behaves unexpectedly I read both, plus any SCP, before I change anything.`,
    followups: [
      { q: `Which resources always have a resource-based policy?`,
        a: `IAM roles, whose trust policy is a resource-based policy, and KMS keys, which always have a key policy. For S3 buckets, SQS queues, SNS topics, Lambda functions and secrets it is optional.` },
      { q: `In the same account, can a bucket policy grant access on its own?`,
        a: `Yes. If it names the principal, the identity policy does not need to allow the action. Across accounts it cannot: the caller's own account must also allow the call.` }
    ],
    why: `It explains the Principal element and then the cases where a resource policy is required, including the same-account union versus the cross-account rule that both sides must allow. Interviewers listen for that rule because it explains most cross-account failures.`
  },
  {
    id: 'iv-iam-03', cat: 'iam', module: 'm02', type: 'concept', difficulty: 1, freq: 'very common',
    q: `Walk me through the parts of an IAM policy statement. How are several conditions combined?`,
    answer: `A policy is a JSON document with \`"Version": "2012-10-17"\` and a list of statements. Each statement has an Effect, Allow or Deny; an Action list such as \`dynamodb:PutItem\`, where wildcards are allowed; a Resource list of ARNs; and an optional Condition block. Resource-based policies add a Principal. NotAction and NotResource invert the match, which is useful in a Deny and risky in an Allow.

Conditions carry the precision. Within one Condition block, different operators and different keys are combined with AND, and several values for one key are combined with OR. So \`StringEquals\` on \`aws:RequestedRegion\` with \`ap-south-1\` and \`ap-south-2\`, plus \`Bool\` on \`aws:SecureTransport\` set to \`true\`, means "either Region, and over TLS". Policy variables such as \`\${aws:PrincipalTag/team}\` let one policy adapt to the caller.

For KiranaLoop, \`kl-app-role\` has one statement that allows \`s3:GetObject\` and \`s3:PutObject\` on \`arn:aws:s3:::kl-invoices-<suffix>/invoices/*\`, and a separate statement for \`s3:ListBucket\` on the bucket ARN with an \`s3:prefix\` condition, because list and object actions use different ARNs. I always keep the Version line, because without it policy variables are not substituted, and I validate every policy with IAM Access Analyzer before it is merged.`,
    followups: [
      { q: `Why is an Allow with \`"NotAction": "iam:*"\` dangerous?`,
        a: `It allows every action of every other service, including services AWS launches later. Use NotAction in Deny statements, or list the actions you mean to allow.` },
      { q: `What does StringLike do that StringEquals does not?`,
        a: `StringLike treats \`*\` and \`?\` as wildcards. StringEquals compares literally, so a \`*\` in its value matches only a literal asterisk.` }
    ],
    why: `The answer goes past naming the elements: it explains the AND and OR rule for conditions and the bucket-versus-object ARN trap, the two details that most often break real policies.`
  },
  {
    id: 'iv-iam-04', cat: 'iam', module: 'm02', type: 'concept', difficulty: 2, freq: 'common', must: 2,
    q: `How does AWS evaluate a request when an identity policy allows it, a permissions boundary does not mention it and an SCP allows it?`,
    answer: `The request is denied, and it is an implicit deny. A permissions boundary is a ceiling, not a grant, and an action the ceiling does not mention is outside it.

AWS starts from deny. It first looks for an explicit Deny in every policy that applies, and there is none here. Then every limiting policy that applies must allow the action: the SCPs at each level from the organisation root down to the account, an RCP on the resource if there is one, the permissions boundary and any session policy. Finally something must grant it: an identity policy or, in the same account, a resource policy. The effective permissions are the intersection of the identity policy, the boundary and the SCPs, so one silent limit is enough to stop the request.

At KiranaLoop, developers may create roles for their services only if each role carries \`kl-dev-boundary\`, which allows DynamoDB reads. If someone attaches \`dynamodb:PutItem\` to such a role, the call fails with \`because no permissions boundary allows the dynamodb:PutItem action\`. The fix is a reviewed change to the boundary, not a broader identity policy.

To confirm, I read the error message, which names the policy type, and run the policy simulator with the boundary. One nuance: in the same account, a resource policy that names an IAM user or a specific role session is not limited by the boundary, while one that names the role is.`,
    followups: [
      { q: `Would the answer change if the boundary contained an explicit Deny for the action?`,
        a: `Only the label. It becomes an explicit deny, and the message says \`with an explicit deny in a permissions boundary\`, often with the policy ARN. The outcome is the same, but the fix is to find and narrow that Deny statement.` },
      { q: `Does an SCP apply to a member account's root user, and to the management account?`,
        a: `It applies to the root user of every member account. It never applies to the management account or to service-linked roles, which is one reason the management account should run nothing.` }
    ],
    why: `It gives the verdict first and names it correctly as an implicit deny, then explains the intersection rule that produces it. The boundary example with the exact error text shows hands-on debugging, and the same-account nuance shows depth without derailing the answer.`
  },
  {
    id: 'iv-iam-05', cat: 'iam', module: 'm02', type: 'concept', difficulty: 1, freq: 'very common', must: 3,
    q: `What is the difference between a role's trust policy and its permission policy?`,
    answer: `The trust policy decides who may become the role; the permission policies decide what the role may do once someone has become it.

The trust policy is a resource-based policy attached to the role. Its Principal names who may call \`sts:AssumeRole\`, \`AssumeRoleWithWebIdentity\` or \`AssumeRoleWithSAML\`: an AWS service such as \`lambda.amazonaws.com\`, an account, a specific role, or a federated identity provider such as GitHub, usually with conditions such as an external ID, MFA or the token's \`sub\` claim. The permission policies are ordinary identity-based policies. They apply to every session of the role, limited by any permissions boundary and session policy.

Both must line up. If the trust policy does not trust you, you never get credentials; if the permission policies leave an action out, the session cannot do it. Across accounts there is a third check: the caller's own account must allow \`sts:AssumeRole\` on that role's ARN.

KiranaLoop's \`kl-github-deploy\` shows the split. Its trust policy accepts GitHub's OIDC tokens only when the audience is \`sts.amazonaws.com\` and the \`sub\` names the production environment of \`purvammm/kiranaloop-platform\`. Its permission policy only allows assuming the CDK bootstrap roles. When a pipeline fails, the error tells me which half to read: \`Not authorized to perform sts:AssumeRoleWithWebIdentity\` points at the trust policy, while an AccessDenied on a later call points at the permissions.`,
    followups: [
      { q: `A Lambda function will not deploy because "the role defined for the function cannot be assumed by Lambda". Which policy do you fix?`,
        a: `The trust policy. It must allow \`lambda.amazonaws.com\` to call \`sts:AssumeRole\`; the permission policies do not matter until Lambda can assume the role.` },
      { q: `Can a trust policy contain a Deny?`,
        a: `Yes. For example, a Deny on principals outside your organisation (\`aws:PrincipalOrgID\`) stops those callers even if an Allow in the same trust policy would match them.` }
    ],
    why: `It opens with a one-sentence distinction and then shows how each half fails differently, which is what interviewers want from someone who has debugged roles. The cross-account \`sts:AssumeRole\` check and the concrete deploy role make the answer practical.`
  },
  {
    id: 'iv-iam-06', cat: 'iam', module: 'm02', type: 'concept', difficulty: 2, freq: 'common',
    q: `What does AWS STS give you when you assume a role, and what limits how long the session lasts?`,
    answer: `STS returns temporary credentials: an access key ID that starts with \`ASIA\`, a secret access key and a session token, plus an expiry time. Every request is signed with them, and AWS rejects them after the expiry, so a session that ends normally needs no clean-up.

The session length is what the caller requests, from 15 minutes up to the role's maximum session duration, which you set between 1 and 12 hours; the default is one hour. Role chaining, where a role session assumes another role, is capped at one hour whatever the maximum says. Credentials that EC2 delivers through an instance profile are not limited by the role's maximum and are refreshed automatically, and the SDKs refresh assumed-role credentials before they expire.

A session can also be narrowed. A session policy passed with AssumeRole intersects with the role's permissions, session tags feed attribute-based rules, and a source identity follows the original person through role chains, so CloudTrail still shows who started an action.

At KiranaLoop, \`purvam\` assumes \`kl-developer\` with MFA for an hour at a time, and the CLI profile refreshes the session after one MFA prompt. A batch job that needs more than an hour should assume its target role directly from its own credentials, not through a chain of roles, and should ask for a longer duration only if the role allows it.`,
    followups: [
      { q: `How do you cut off sessions that were already issued for a role?`,
        a: `Choose "Revoke active sessions" on the role. IAM attaches the inline policy \`AWSRevokeOlderSessions\`, which denies every session issued before that moment using \`aws:TokenIssueTime\`. Then fix the cause, because the caller can assume the role again if the trust policy still allows it.` },
      { q: `How can you tell temporary credentials from long-term ones in a log?`,
        a: `Access key IDs that start with \`ASIA\` are temporary; \`AKIA\` keys belong to IAM users or the root user. CloudTrail also shows the identity type \`AssumedRole\` for role sessions.` }
    ],
    why: `It is precise about the three parts of the credentials, the exact duration limits and the role-chaining cap, which are what follow-up questions target. Revocation, session policies and source identity show operational experience beyond the definition.`
  },
  {
    id: 'iv-iam-07', cat: 'iam', module: 'm02', type: 'scenario', difficulty: 2, freq: 'common',
    q: `A job in account A must read data in account B. When would you use role assumption, and when a resource-based policy?`,
    answer: `Both work; the choice depends on whose permissions the job should hold while it works. With role assumption, A's workload calls \`sts:AssumeRole\` on a role in B and then acts as a principal of account B, with only that role's permissions. With a resource-based policy, B's bucket, queue, key or secret names A's role, and A's workload keeps its own identity and all of its own permissions.

That gives a rule. If the job reads from B and writes into A in the same session, such as KiranaLoop's nightly copy of invoice PDFs from the data account into the app account, use a bucket policy in B, because a session of a B role could not write into A's bucket. If B wants to own and audit exactly what outsiders may do, or the service has no resource-based policies, use a role in B whose trust policy names A's role, plus an external ID when the caller is a third party.

Either way, both sides must agree. With a resource policy, A's identity policy must allow the action on B's ARN and B's policy must allow A's principal. With a role, A must allow \`sts:AssumeRole\` on the role and B's trust policy must trust A. I narrow B's side to the exact role ARN or to \`aws:PrincipalOrgID\`, and when something fails I read the CloudTrail events in both accounts.`,
    followups: [
      { q: `How do you know whether a service supports resource-based policies?`,
        a: `The IAM documentation's table of AWS services that work with IAM has a column for resource-based policies. S3, SQS, SNS, KMS, Lambda, Secrets Manager and ECR support them; for services that do not, use role assumption.` },
      { q: `What does the job lose by assuming a role in B?`,
        a: `Its own permissions in A. A role session carries only that role's permissions, so moving data between the accounts would need two sets of credentials in the same job.` }
    ],
    why: `It frames the choice around whose identity holds the session, which is the real trade-off, and turns it into a rule with a concrete KiranaLoop job. It also restates that both accounts must allow, which is the usual next question.`
  },
  {
    id: 'iv-iam-08', cat: 'iam', module: 'm02', type: 'concept', difficulty: 3, freq: 'occasional', must: 4,
    q: `What is the confused-deputy problem, and how do external IDs and \`aws:SourceArn\` prevent it?`,
    answer: `A confused deputy is a trusted party that is tricked into using its access for someone who should not have it. AWS has two forms of it, and each has its own control.

Cross-account: a monitoring vendor assumes a role in each customer's account. Role ARNs are not secret, so another of the vendor's customers could register KiranaLoop's role ARN as their own and read KiranaLoop's data through the vendor. The fix is an external ID. The vendor generates a unique value for each customer and always sends that customer's value with \`AssumeRole\`, and KiranaLoop's trust policy requires it with \`"StringEquals": {"sts:ExternalId": "kl-7f3a9c"}\`. The vendor can then never use our role while it serves someone else. The value comes from the vendor; the customer does not choose it.

Cross-service: an AWS service principal such as \`cloudtrail.amazonaws.com\` acts for many customers. A bucket policy that trusts that principal alone would accept log files from any trail whose owner knows the bucket name. The fix is to add \`aws:SourceArn\` for our specific trail or \`aws:SourceAccount\` for our account, which is what KiranaLoop's trail bucket policy does. \`aws:SourceOrgID\` covers a whole organisation, and an RCP can enforce the same check centrally.

I look for these conditions in every trust policy for a third party and every resource policy that names a service principal, and IAM Access Analyzer reports roles and buckets that are reachable from outside the account.`,
    followups: [
      { q: `Is the external ID a secret?`,
        a: `No. It is a unique identifier that the vendor controls. The protection comes from the vendor always sending the ID of the customer it is acting for, not from secrecy.` },
      { q: `What would you do with a vendor that does not support external IDs?`,
        a: `Not give it cross-account role access. The alternatives are a narrowly scoped resource policy, a separate account that holds only the data the vendor needs, or a different vendor.` }
    ],
    why: `It separates the cross-account and cross-service forms and gives the matching control for each, which is the distinction this question tests. Saying that the vendor issues the external ID, and that it is not a secret, shows real understanding rather than a memorised fix.`
  },
  {
    id: 'iv-iam-09', cat: 'iam', module: 'm02', type: 'troubleshooting', difficulty: 2, freq: 'very common', must: 5,
    q: `A user gets \`AccessDenied\` on \`s3:GetObject\`. Walk through your debugging steps.`,
    answer: `I follow a fixed order instead of guessing, and I change one layer at a time.

1. **Read the whole message.** For requests within the same account or organisation, S3 names the principal, the action, the resource, explicit or implicit, and the policy type, with the policy ARN for most explicit denies. A cross-account caller outside the organisation gets a generic "Access Denied", which tells me to check both accounts.
2. **Confirm the identity** with \`aws sts get-caller-identity\` in the same shell, container or function. A wrong profile or an unexpected role explains many cases.
3. **Check the request.** Without \`s3:ListBucket\`, a key that does not exist returns 403 instead of 404, and a request for a specific version needs \`s3:GetObjectVersion\`.
4. **Walk the policies.** Explicit denies first: the bucket policy (TLS or VPC endpoint conditions), SCPs and RCPs, the VPC endpoint policy, a boundary or session policy. Then the Allow in the identity policy, on \`arn:aws:s3:::bucket/*\`.
5. **Check encryption.** An SSE-KMS object also needs \`kms:Decrypt\`, allowed by the key policy and by IAM.
6. **Prove it** with CloudTrail, where object-level events appear only if a trail records S3 data events, and with the policy simulator.

At KiranaLoop the usual causes are the invoices bucket's Deny for requests without TLS and a missing \`kms:Decrypt\` on \`alias/kl-app\`. After a fix I wait a few seconds for the change to propagate before I retest.`,
    followups: [
      { q: `The message ends \`because no identity-based policy allows the s3:GetObject action\`. Where do you look?`,
        a: `At the caller's identity policies. The Allow is missing, or it names the bucket ARN instead of \`bucket/*\`. It is an implicit deny, so there is nothing to remove, only a grant to add.` },
      { q: `Why might the policy simulator say "allowed" while the real call fails?`,
        a: `The simulator does not support RCPs, uses resource policies only when you supply them, and can differ for VPC endpoint policies. It also tests only the action you name, while S3 makes a separate \`kms:Decrypt\` call for an encrypted object.` }
    ],
    why: `It shows a repeatable routine that starts from evidence, the message and the identity, before touching any policy, and it covers the S3-specific traps: the 403 for a missing key, VPC endpoint policies and SSE-KMS. Interviewers listen for that order, and for a candidate who never reaches for AdministratorAccess to "see if it helps".`
  },
  {
    id: 'iv-iam-10', cat: 'iam', module: 'm02', type: 'troubleshooting', difficulty: 2, freq: 'common',
    q: `A deployment script fails with \`is not authorized to perform: sts:AssumeRole\`. What do you check?`,
    answer: `That message means STS refused to issue credentials, so the role's permission policies are not involved yet. Three things decide an AssumeRole call, and I check them in this order.

1. **The trust policy of the target role.** Does its Principal name the caller, as the exact role ARN or its account? Do the conditions match what the caller sends, such as \`sts:ExternalId\`, \`aws:MultiFactorAuthPresent\` or \`aws:PrincipalOrgID\`? A message ending \`because no role trust policy allows the sts:AssumeRole action\` points straight here.
2. **The caller's own permissions.** Across accounts, the caller's identity policy must allow \`sts:AssumeRole\` on the target role's ARN, and its permissions boundary, session policy and SCPs must not block it.
3. **The request itself.** A trust policy that requires MFA needs \`--serial-number\` and \`--token-code\`, and one that requires an external ID needs \`--external-id\`. A \`DurationSeconds\` above the role's maximum, or above one hour in a role chain, also fails, but with a validation error rather than AccessDenied.

At KiranaLoop, a script that assumes \`kl-developer\` without the MFA parameters fails in exactly this way. If the target role was deleted and re-created with the same name, a trust policy elsewhere that named it still holds the old role's unique ID, so I save that policy again. CloudTrail in the caller's account records the denied AssumeRole with the caller's ARN and the error, which usually says which side to fix; the target role's account logs nothing for a denied cross-account assumption.`,
    followups: [
      { q: `How do you require MFA for assuming \`kl-developer\`?`,
        a: `Add \`"Bool": {"aws:MultiFactorAuthPresent": "true"}\` to the trust policy, and optionally a maximum MFA age with \`aws:MultiFactorAuthAge\`. The CLI profile then needs \`mfa_serial\`, so it asks for a code and caches the session.` },
      { q: `The same role works from the console but not from a CI job. What differs?`,
        a: `The principal. The console session is a person's role or user; the CI job has its own role or federated identity, which the trust policy may not name, or whose token claims do not match the conditions.` }
    ],
    why: `It places the failure correctly, at STS before any permission policy applies, and then checks both sides of the trust plus the request parameters that commonly break it. Interviewers listen for the cross-account requirement and for evidence from CloudTrail instead of trial and error.`
  },
  {
    id: 'iv-iam-11', cat: 'iam', module: 'm02', type: 'design', difficulty: 2, freq: 'very common',
    q: `How do you apply least privilege in practice when a new service needs AWS permissions?`,
    answer: `I start from what the service does, not from a managed policy. Least privilege means the exact actions, on the exact resource ARNs, under conditions that describe the expected context, and nothing added because it is convenient.

For KiranaLoop's order service I list its calls: \`dynamodb:PutItem\`, \`GetItem\` and \`Query\` on \`kl-orders\` and its indexes, \`secretsmanager:GetSecretValue\` on \`kl/orders/db\`, \`kms:Decrypt\` on the key behind \`alias/kl-app\` when a service such as Secrets Manager calls it, and \`events:PutEvents\` on \`kl-orders-bus\`. Each becomes a statement with full ARNs, plus conditions where they add something, such as \`kms:ViaService\`. The role gets that customer managed policy and no \`*\` resources.

Then I prove and tighten it. IAM Access Analyzer validates the policy as I write it and flags broad statements. The policy simulator tests the calls I expect to be allowed and a few I expect to be denied. After a week in a test environment, Access Analyzer's policy generation reads CloudTrail and shows what the role really used, and last-accessed data shows permissions nobody exercised.

The trade-off is effort: a policy this narrow breaks when the service gains a feature, so it lives in the same repository as the code and changes in the same pull request. Where teams create many roles, I add a permissions boundary as a ceiling, and an SCP for the few rules nobody may break.`,
    followups: [
      { q: `Where do AWS managed policies fit?`,
        a: `As a starting point while you explore, or for job functions such as a read-only auditor. They are written for every customer, so they are rarely least privilege for one service; replace them with customer managed policies once you know the calls.` },
      { q: `How do you find permissions that a role no longer uses?`,
        a: `IAM last-accessed information shows when each service, and many individual actions, were last used. IAM Access Analyzer's unused access findings report unused roles, access keys and permissions across the account or organisation, and that feature is charged separately.` }
    ],
    why: `It turns "least privilege" into a procedure: list the calls, scope them by ARN and condition, then verify with Access Analyzer, the simulator and CloudTrail. Naming the maintenance cost and the guardrails around it shows experience of running this in a team.`
  },
  {
    id: 'iv-iam-12', cat: 'iam', module: 'm02', type: 'design', difficulty: 3, freq: 'occasional',
    q: `Developers want to create IAM roles for their own Lambda functions without asking the platform team each time. How do you allow that safely?`,
    answer: `I let them create roles, but only roles that carry a permissions boundary, and I make sure they can neither remove nor edit that boundary. The boundary caps what any of those roles can do, so delegation cannot turn into privilege escalation.

The design has three parts. First, a managed policy \`kl-dev-boundary\` that defines the ceiling: for example DynamoDB, SQS, S3 and CloudWatch Logs on \`kl-*\` resources, and nothing in IAM, Organizations or KMS key administration. Second, the developers' own policy allows \`iam:CreateRole\`, \`iam:PutRolePolicy\` and \`iam:AttachRolePolicy\` only with the condition \`iam:PermissionsBoundary\` equal to that boundary's ARN, and only for role names that start with \`kl-svc-\`. Third, explicit denies stop them from deleting or replacing the boundary on any role and from creating a new version of the boundary policy itself.

They also need \`iam:PassRole\`, scoped to \`kl-svc-*\` roles with \`iam:PassedToService\` equal to \`lambda.amazonaws.com\`, so those roles can be attached to functions and nothing else.

The trade-off is that the boundary becomes a shared contract the platform team maintains, and a team that needs a new service asks for a reviewed change to it. I test the set-up by trying to break it as a developer: creating a role without the boundary must be refused, and a role that has AdministratorAccess attached must still be unable to do anything outside the boundary.`,
    followups: [
      { q: `Why is the condition on \`iam:PermissionsBoundary\` essential?`,
        a: `Without it a developer could create a role with no boundary, attach AdministratorAccess and pass it to a function they control, which is a classic escalation path.` },
      { q: `Does the boundary also limit what a resource policy grants to those roles?`,
        a: `It limits grants that name the role's ARN. A same-account resource policy that names a specific role session is not limited by the boundary's implicit deny, so resource policies must stay narrow too.` }
    ],
    why: `It recognises the problem as privilege escalation and solves it with the documented boundary pattern, including the conditions and denies that stop people removing the boundary. Testing the controls by trying to break them is what experienced interviewers hope to hear.`
  },
  {
    id: 'iv-iam-13', cat: 'iam', module: 'm02', type: 'scenario', difficulty: 2, freq: 'occasional',
    q: `A developer can call \`ec2:RunInstances\`, but launching with the instance profile \`kl-app-role\` fails with an error about \`iam:PassRole\`. What is PassRole, and how would you grant it?`,
    answer: `\`iam:PassRole\` is the permission to hand a role to an AWS service so that the service can assume it later: EC2 for an instance profile, Lambda for an execution role, ECS for a task role, CloudFormation for a stack's service role. It exists because passing a role is a way to act with that role's permissions. If Alice may not read S3 but may pass a role that can, she can launch an instance that reads S3 for her.

So the fix is not \`iam:PassRole\` on \`*\`. I grant it on the exact role ARN the developer should use, here \`arn:aws:iam::<account>:role/kl-app-role\`, with the condition \`iam:PassedToService\` equal to \`ec2.amazonaws.com\`. The developer can then launch catalogue instances with that profile, but cannot pass \`kl-github-deploy\` to EC2 or pass \`kl-app-role\` to Lambda. The role's own trust policy must also trust \`ec2.amazonaws.com\`, or the instance gets no credentials.

PassRole is checked when the role is handed over, at \`RunInstances\` or \`CreateFunction\` for example. Later changes to the role's permissions take effect without anyone passing it again, which is why I review who may pass a powerful role as carefully as who may assume it. AWS advises against controlling PassRole through tags on the role, because the results are not reliable, so I list ARNs.`,
    followups: [
      { q: `Which other services commonly need PassRole?`,
        a: `Lambda for execution roles, ECS for task and execution roles, CloudFormation for stack service roles, and Step Functions, CodeBuild and Glue: any service that runs work as a role you choose.` },
      { q: `How would an attacker abuse a broad PassRole?`,
        a: `By passing an administrator role to something they control, such as a new Lambda function or an EC2 instance, and then running code with that role's permissions. Scoping PassRole by ARN and by \`iam:PassedToService\` closes that path.` }
    ],
    why: `It explains why PassRole exists, as protection against privilege escalation, before giving the fix, and the fix is scoped by role ARN and by service. Security-minded interviewers listen for the escalation path.`
  },
  {
    id: 'iv-iam-14', cat: 'iam', module: 'm02', type: 'concept', difficulty: 1, freq: 'very common',
    q: `How does an application running on EC2, Lambda or ECS get AWS credentials without access keys?`,
    answer: `Each compute service hands the code temporary credentials for a role you choose, refreshes them before they expire, and the AWS SDK finds them without any code. The application never holds a key.

On EC2 the role is wrapped in an instance profile. The SDK reads its credentials from the instance metadata service, and with IMDSv2 required it must first obtain a session token, which blocks most server-side request forgery. On Lambda the execution role's credentials are placed in the function's environment. On ECS the task role serves the application's credentials through a container endpoint, while a separate task execution role lets ECS itself pull images, write logs and fetch injected secrets. On EKS, Pod Identity associates a role with a Kubernetes service account. Outside AWS, IAM Roles Anywhere exchanges an X.509 certificate for role credentials.

The AWS SDK for Java 2.x default credentials provider chain checks system properties, environment variables, a web identity token file, the shared config and SSO files, the container endpoint and finally the instance metadata, so \`DynamoDbClient.create()\` needs nothing in code.

At KiranaLoop the catalogue fleet runs with the instance profile \`kl-app-role\`, and each order Lambda function has its own execution role. When code picks up the wrong identity, I run \`aws sts get-caller-identity\`, or the SDK equivalent, in the same environment to see which link of the chain won.`,
    followups: [
      { q: `What is the difference between an ECS task role and a task execution role?`,
        a: `The task role is the application's identity, for its DynamoDB, S3 and other calls. The execution role is for ECS: pulling the image from ECR, writing to CloudWatch Logs and reading secrets to inject. Mixing them gives the application permissions it does not need.` },
      { q: `Why does IMDSv2 matter for these credentials?`,
        a: `With IMDSv1 a plain GET to 169.254.169.254 returns the role's keys, so an SSRF bug in the application leaks them. IMDSv2 first needs a PUT for a session token, which an SSRF bug rarely can send.` }
    ],
    why: `It covers each compute service with the mechanism that delivers credentials, and the role split interviewers like to test, task role versus execution role. Mentioning the SDK chain and how to see which identity won shows practical debugging.`
  },
  {
    id: 'iv-iam-15', cat: 'iam', module: 'm02', type: 'design', difficulty: 2, freq: 'common', must: 7,
    q: `Why should CI pipelines use OIDC roles instead of access keys?`,
    answer: `Because then the pipeline stores no secret at all. Each job proves who it is with a short-lived signed token, and AWS returns credentials that expire after an hour by default. Access keys kept as CI secrets never expire, get copied into forks and logs, must be rotated by hand, and cannot tell you which workflow used them.

The mechanism: the job has \`permissions: id-token: write\` and asks GitHub for a JWT. \`aws-actions/configure-aws-credentials\` sends it to STS with \`AssumeRoleWithWebIdentity\`. STS checks the signature against the IAM OIDC provider for \`token.actions.githubusercontent.com\`, then the role's trust policy: \`aud\` must be \`sts.amazonaws.com\`, and \`sub\` must name the repository and the branch or environment, compared with StringEquals.

The \`sub\` format matters. Repositories created after 15 July 2026 use GitHub's immutable form, which adds the owner and repository IDs, such as \`repo:purvammm@<owner ID>/kiranaloop-platform@<repository ID>:environment:production\`. A deleted and re-created repository with the same name cannot inherit the role, and a name-only condition no longer matches. IAM also refuses to create or update a trust policy for GitHub's provider whose \`sub\` (or \`job_workflow_ref\`) condition is missing or only a wildcard (\`MalformedPolicyDocument\`); only old, untouched policies can still lack one, so I audit those.

At KiranaLoop, \`kl-github-deploy\` trusts only the production environment with \`ref\` equal to \`refs/heads/main\`, behind a required reviewer, and pull requests get a separate read-only role. Every deploy appears in CloudTrail as a session of that role.`,
    followups: [
      { q: `What is the most dangerous mistake in a GitHub trust policy?`,
        a: `A wildcard \`sub\`, such as \`repo:purvammm/*\`, or an old policy with only the \`aud\` check. Every GitHub token has that audience, so without a precise \`sub\` other repositories, possibly anyone's, can assume the role.` },
      { q: `Why does a job that uses a GitHub environment need a different \`sub\` value?`,
        a: `When a job references an environment, its \`sub\` ends in \`:environment:production\` and no longer names the branch, so a branch condition stops matching. Add a condition on the \`ref\` claim if you also want to pin the branch.` }
    ],
    why: `It answers the "why" with concrete risks, then shows the exact checks STS makes, including the immutable \`sub\` format and IAM's refusal to save a GitHub trust policy without a \`sub\` condition. Knowing those 2026 changes and the environment \`sub\` trap marks a candidate who has built this, not read about it.`
  },
  {
    id: 'iv-iam-16', cat: 'iam', module: 'm02', type: 'scenario', difficulty: 2, freq: 'common',
    q: `A developer pushed an IAM user's access key to a public GitHub repository an hour ago. What do you do?`,
    answer: `I treat it as an active incident: contain, investigate, recover, then remove the reason the key existed.

1. **Contain.** Deactivate the key at once. If AWS has already detected the leak, the user carries the \`AWSCompromisedKeyQuarantineV3\` policy and there is a support case; I leave that policy in place and follow the case.
2. **Investigate.** In CloudTrail I search for every event made with that access key ID since the push: which Regions and which APIs, and especially new IAM users, access keys, roles and policy changes, \`RunInstances\` in unused Regions, and changes to logging. Anything the attacker created is a way back in, so it must be found. GuardDuty findings and the bill help confirm the scope.
3. **Recover.** Delete the key and everything the attacker created, rotate any secrets that user could read, and check the budget alerts for unexpected spend.
4. **Fix the cause.** Ask why a long-term key existed. KiranaLoop deploys through GitHub OIDC with \`kl-github-deploy\`, and people use \`aws login\`, so the right end state is a user with no keys at all. I would turn on secret scanning for the repository and add the AWS Config rule \`access-keys-rotated\` to catch old keys elsewhere.

Rewriting Git history does not undo the exposure, because copies of a public commit already exist. Deactivating the key is what protects the account.`,
    followups: [
      { q: `Why deactivate first instead of deleting?`,
        a: `Deactivation stops the key at once and can be reversed if a legitimate system turns out to depend on it; deletion cannot. Delete it once the investigation is complete.` },
      { q: `What if the leaked credential had been a role session instead?`,
        a: `It expires on its own, but possibly not soon enough. Revoke active sessions on the role, which denies every session issued before that moment, then investigate the same way and find out how the session leaked.` }
    ],
    why: `It follows a real incident order and hunts for persistence such as new users and keys, which is where weak answers stop. Tying the end state to OIDC and short-lived credentials shows the candidate prevents the next leak, not only this one.`
  },
  {
    id: 'iv-iam-17', cat: 'iam', module: 'm06', type: 'scenario', difficulty: 2, freq: 'common',
    q: `The invoices bucket must accept requests only over TLS, only from principals in your organisation and, for the application, only through your VPC endpoint. How would you write that?`,
    answer: `With explicit Deny statements in the bucket policy, because a Deny with a condition holds whatever any Allow says, while the grants stay in the identity policies.

1. **TLS.** Deny \`s3:*\` for every principal when \`aws:SecureTransport\` is \`false\`, and optionally when \`s3:TlsVersion\` is below 1.2.
2. **Organisation.** Deny \`s3:*\` when \`aws:PrincipalOrgID\` is not KiranaLoop's organisation ID. Add \`"aws:PrincipalIsAWSService": "false"\` to that statement so that AWS services acting for us, which carry no organisation ID, are not locked out.
3. **Network.** Deny \`s3:GetObject\` and \`s3:PutObject\` for \`kl-app-role\` when \`aws:SourceVpce\` is not our gateway endpoint's ID. \`aws:SourceIp\` cannot do this job, because a request through a VPC endpoint carries a private address, not a public one.

Conditions within one statement are combined with AND, so each rule gets its own statement; that keeps the logic readable and the denials specific. I scope the network rule to the application role, because people who open invoices in the console arrive over the internet, and a blanket rule would lock out administrators too. If a policy does lock everyone out, the account's root user can still remove it.

At organisation scale I would move rule 2 into an RCP, so every bucket in every member account gets it without editing each policy. I check the result with IAM Access Analyzer, which should report no external access, and with a plain HTTP request, which must fail.`,
    followups: [
      { q: `Why is \`aws:SourceIp\` the wrong key for traffic through a gateway endpoint?`,
        a: `Requests through a VPC endpoint carry the instance's private address, so a condition on public IP ranges never matches them. Use \`aws:SourceVpce\` or \`aws:SourceVpc\` instead.` },
      { q: `How would you also stop KiranaLoop's own code from writing data into a bucket outside the organisation?`,
        a: `Deny S3 actions when \`aws:ResourceOrgID\` is not ours, in an SCP and in the gateway endpoint's policy, with exceptions for the AWS-owned buckets that agents and package repositories use. With the RCP on the resource side, that forms a data perimeter.` }
    ],
    why: `It uses explicit denies on purpose and explains the AND rule that keeps each control in its own statement. The details about service principals, \`aws:SourceIp\` through endpoints and the lock-out risk are exactly the traps a reviewer looks for.`
  },
  {
    id: 'iv-iam-18', cat: 'iam', module: 'm13', type: 'design', difficulty: 2, freq: 'common',
    q: `KiranaLoop grows to eight AWS accounts and fifteen engineers. How should people sign in and get their permissions?`,
    answer: `Through IAM Identity Center connected to the company's identity provider, not through IAM users in each account. People sign in once, MFA is enforced in one place, and every account hands out short-lived role credentials.

In the management account, or a delegated administrator, I enable Identity Center and connect it to the identity provider, for example Microsoft Entra ID or Okta with SCIM provisioning, so joiners and leavers flow from HR. Permissions are defined once as permission sets: \`KlDeveloper\`, \`KlReadOnlyAuditor\` and a tightly held administrator set. Assigning a group and a permission set to an account makes Identity Center create a matching \`AWSReservedSSO_\` role there. Developers get \`KlDeveloper\` in the development and staging accounts and \`KlReadOnlyAuditor\` in production, and changes reach production through the pipeline's OIDC role rather than through people.

On the command line, \`aws configure sso\` creates profiles that refresh short-lived credentials after a browser sign-in. An access review becomes a question of which groups are assigned to which accounts, and a leaver loses access everywhere when the identity provider disables them.

Two guardrails complete it. Nothing is assigned in the management account, and a break-glass role, \`kl-break-glass\`, protected by MFA and alarmed on every use, covers the day the identity provider is down. One cost note: creating the organisation moves a Free plan account to the Paid plan, which is why the course uses an IAM user with \`aws login\` until then.`,
    followups: [
      { q: `What is the difference between a permission set and an IAM role?`,
        a: `A permission set is a template in Identity Center. When you assign it to an account, Identity Center creates and maintains an IAM role from it there; you change the permission set, never that role directly.` },
      { q: `How would you give an engineer temporary production access during an incident?`,
        a: `Through an approval workflow that adds the assignment for a limited time and removes it afterwards, with CloudTrail and an alarm recording the session. Standing write access to production for people is what the design avoids.` }
    ],
    why: `It replaces per-account users with one identity source and explains how permission sets become roles, which is what multi-account interviews probe. The break-glass role, the management-account rule and the Free plan note show an architect thinking about failure and cost.`
  },
  {
    id: 'iv-iam-19', cat: 'iam', module: 'm13', type: 'concept', difficulty: 2, freq: 'common', must: 35,
    q: `What do SCPs and RCPs do, and what can they not do?`,
    answer: `Both are AWS Organizations policies that set the maximum permissions in member accounts, and neither ever grants anything. An SCP limits what the IAM users and roles of an account may do, including that account's root user, whatever they call. An RCP limits what anyone may do to the account's resources, whoever calls, for the services that support RCPs.

Typical KiranaLoop guardrails: an SCP that denies Regional actions outside ap-south-1 and ap-south-2, with global services exempted; an SCP that stops anyone disabling CloudTrail or GuardDuty, deleting backup vaults or leaving the organisation; and the RCP \`kl-data-perimeter\`, which denies access to our S3, KMS, SQS, Secrets Manager and STS resources by principals outside our organisation, whatever a bucket or key policy says.

What they cannot do: grant permissions, so identity or resource policies must still allow. Restrict the management account. Restrict service-linked roles. An SCP does not affect principals from other organisations, even when they use our buckets; that is the RCP's job. An RCP does not cover services outside its supported list, AWS managed KMS keys or the management account's resources. Both are evaluated at every level from the root to the account, so an action needs an Allow at each level, and a Deny anywhere wins.

Because one mistake can stop every deployment, I write deny lists on top of FullAWSAccess and try each new policy on a policy-staging OU first, watching CloudTrail for unexpected denies. Each root, OU or account takes up to {{fact:values.organizations.scpPerTarget}} SCPs and {{fact:values.organizations.rcpPerTarget}} RCPs.`,
    followups: [
      { q: `An SCP allows everything, but a new role still cannot call DynamoDB. Why?`,
        a: `SCPs never grant. The role needs an identity policy, or a resource policy, that allows the call; an SCP that allows \`*\` only means the organisation does not block it.` },
      { q: `Which control stops a partner's account from reading our buckets?`,
        a: `An RCP, or the bucket policies themselves. An SCP limits only our own principals, so it cannot stop a principal that belongs to another organisation.` }
    ],
    why: `It defines both by whom they limit, principals versus resources, and then lists the limits precisely, which is exactly what the "cannot do" half tests. The rollout through a staging OU shows production judgement.`
  },
  {
    id: 'iv-iam-20', cat: 'iam', module: 'm13', type: 'troubleshooting', difficulty: 3, freq: 'occasional',
    q: `After you attach a Region-deny SCP to the workloads OU, developers cannot create IAM roles and the billing pages fail. What went wrong, and how do you fix it?`,
    answer: `The SCP denies every action whose requested Region is not ap-south-1 or ap-south-2, and global services do not live in those Regions. IAM, Organizations, Route 53, CloudFront, AWS Support and the billing consoles are served from us-east-1, so their requests carry \`aws:RequestedRegion\` us-east-1 and match the Deny. Administrators are blocked too, because an SCP caps every principal in the account.

The fix is to rewrite the statement with NotAction, so the Deny covers everything except global services, exempting for example \`iam:*\`, \`organizations:*\`, \`route53:*\`, \`cloudfront:*\`, \`support:*\`, \`sts:*\` and \`budgets:*\`, with \`StringNotEquals\` on \`aws:RequestedRegion\` for the two approved Regions. AWS publishes an example Region-deny SCP with a maintained list of exemptions, and I start from that rather than from memory. If one platform role must work everywhere, for example to run the clean-up sweep in us-east-1, I add \`ArnNotLike\` on \`aws:PrincipalARN\` for that role.

Then I fix the process that let this through. New SCPs go to a policy-staging OU with one test account first, and I search CloudTrail for AccessDenied errors whose message mentions an explicit deny in a service control policy; the message often includes the SCP's ARN, which points straight at the statement. At KiranaLoop this guardrail is \`kl-region-guardrail\`, and its test is a script that, from the test account, creates and deletes a role and reads a budget.`,
    followups: [
      { q: `Why not use an allow-list SCP instead?`,
        a: `An allow list replaces FullAWSAccess with Allow statements for named services, which must then be allowed at every level from the root down. It is stricter, but every new service needs a policy change, so most organisations use deny lists.` },
      { q: `Does the SCP also block AWS services that act for you, such as CloudTrail delivering logs?`,
        a: `No. SCPs limit the IAM users and roles of member accounts; they do not restrict AWS service principals acting for you or service-linked roles.` }
    ],
    why: `It explains the mechanism, global services served from us-east-1 meeting a Regional condition, and fixes it with the documented NotAction pattern and a principal exemption. The answer ends with the rollout process that prevents a repeat, which is what an interviewer wants from someone trusted with organisation-wide policies.`
  },
  {
    id: 'iv-iam-21', cat: 'iam', module: 'm01', type: 'concept', difficulty: 1, freq: 'very common',
    q: `How do you protect the root user of a new AWS account, and when do you still use it?`,
    answer: `I protect it once, carefully, and then keep it out of daily work, because the root user has every permission in the account and no IAM policy can restrict it.

On day one: MFA on the root user, ideally a passkey or a security key, which resist phishing because they work only on the real sign-in page; a long, unique password in a password manager; a root email address that a small team controls; no root access keys, and if any exist, delete them; and alternate contacts for billing, operations and security, so AWS reaches the right people. Then I create the identity for daily work: at KiranaLoop the IAM user \`purvam\` with MFA and \`aws login\`, or IAM Identity Center once there is an organisation.

Root is still needed for a short list of tasks: changing the root email or password of a standalone account, closing or reopening the account, restoring access when a policy has locked every administrator out, some billing settings, and removing a bucket or queue policy that denies everyone. For each, I sign in, do the task and sign out.

I also watch for it. The trail records every root sign-in, and an EventBridge rule or a CloudTrail metric filter raises an alarm on any root activity, because nobody should be using it. In an organisation, centralised root access management lets the management account delete the member accounts' root credentials and perform those privileged tasks centrally, so no member account needs a root password at all.`,
    followups: [
      { q: `Why are root access keys especially dangerous?`,
        a: `They carry every permission in the account, no IAM policy can narrow them, and they never expire. In a member account an SCP can still limit the root user, but a standalone account has nothing above it.` },
      { q: `How would you find out whether anyone used the root user last month?`,
        a: `Search CloudTrail for events whose \`userIdentity.type\` is \`Root\`, including \`ConsoleLogin\`. The IAM credential report also shows when the root password was last used and whether root access keys exist.` }
    ],
    why: `It covers protection, the short list of genuine root tasks and detection, in that order, which shows a complete model rather than "turn on MFA". Centralised root access for member accounts adds the organisation-scale answer interviewers increasingly expect.`
  },
  {
    id: 'iv-iam-22', cat: 'iam', module: 'm02', type: 'concept', difficulty: 1, freq: 'common',
    q: `What are the three kinds of KMS keys, and when do you need a customer managed key?`,
    answer: `AWS owned keys are used inside some services by default; you never see them and pay nothing for them. AWS managed keys, such as \`aws/s3\` or \`aws/rds\`, appear in your account when a service first needs one, but AWS writes their key policy, you cannot change it, and they rotate every year. Customer managed keys are yours: you write the key policy, add grants, choose the rotation period, disable them and schedule their deletion.

I choose a customer managed key in four situations: when another account must decrypt the data, because AWS managed keys cannot be shared across accounts; when access to the key should be a control separate from access to the data, for separation of duties; when compliance asks for a specific rotation period, a record of every use, or the ability to cut off access by disabling the key; and when I need multi-Region keys for disaster recovery.

The cost is {{price:kms.key.month}}, prorated, plus {{price:kms.requests.10k}} beyond the free monthly allowance of requests, so KiranaLoop uses one key, \`alias/kl-app\`, for application data rather than one per table. Shared reports and secrets that another account reads use customer managed keys; logs that stay in one account can use SSE-S3. Before removing a key I disable it, watch CloudTrail for attempted use, and only then schedule deletion with a waiting period of 7 to 30 days.`,
    followups: [
      { q: `What happens to the data if a customer managed key is deleted?`,
        a: `It can never be decrypted again. That is why deletion has a 7 to 30 day waiting period in which you can cancel, and why you disable the key first and alarm on any attempt to use it.` },
      { q: `What is a multi-Region key?`,
        a: `A set of related keys in several Regions that share key material and key ID, so data encrypted in ap-south-1 can be decrypted in ap-south-2 without a cross-Region call. Each replica keeps its own key policy.` }
    ],
    why: `It distinguishes the three kinds by who controls the key policy, which is the property that matters, and then gives concrete triggers for a customer managed key. The cost per key and the safe deletion routine show practical ownership.`
  },
  {
    id: 'iv-iam-23', cat: 'iam', module: 'm02', type: 'concept', difficulty: 2, freq: 'common',
    q: `Explain envelope encryption. Why does AWS use it instead of sending your data to KMS?`,
    answer: `Envelope encryption means the data is encrypted with a data key, and only the data key is encrypted with the KMS key. The KMS key never leaves KMS's hardware security modules, and the bulky data never travels to KMS.

The flow: the application calls \`GenerateDataKey\` for the KMS key. KMS returns a 256-bit data key twice, once in plaintext and once encrypted under the KMS key. The application encrypts the data locally, for example with AES-256-GCM, erases the plaintext key from memory, and stores the encrypted data key next to the ciphertext. To read, it sends the encrypted data key to \`Decrypt\`. KMS checks the key policy, IAM and the encryption context, logs the call in CloudTrail and returns the plaintext key, and the application decrypts locally.

There are three reasons for the design. \`Encrypt\` accepts at most 4 KB of plaintext, so large objects cannot go to KMS directly. Local encryption is fast, while a network call for every megabyte would be slow and costly. And each object gets its own data key, so one exposed data key reveals one object, not everything.

S3, EBS, RDS, DynamoDB and Secrets Manager all do this when you choose a KMS key. In KiranaLoop's own code I add an encryption context such as \`store=ST-PUN-0042\`, so a ciphertext copied into another store's record fails to decrypt. The cost is one KMS call per decryption, which I control with caching in the AWS Encryption SDK or with S3 Bucket Keys.`,
    followups: [
      { q: `What is an encryption context?`,
        a: `Non-secret key-value pairs bound to the ciphertext: decryption succeeds only with exactly the same pairs. They appear in CloudTrail, and key policies can require them, which helps both auditing and tenant isolation.` },
      { q: `Does rotating the KMS key re-encrypt existing data?`,
        a: `No. KMS keeps the old key material and uses it to decrypt old data keys; only new data keys are protected with the new material. Re-encrypting data is a separate job if a rule demands it.` }
    ],
    why: `It explains the mechanism step by step, including who holds which key at each moment, and then justifies the design with the 4 KB limit, performance and blast radius. The encryption context example shows the candidate has used KMS in code, not only through service settings.`
  },
  {
    id: 'iv-iam-24', cat: 'iam', module: 'm02', type: 'troubleshooting', difficulty: 2, freq: 'common',
    q: `A user with AdministratorAccess gets AccessDenied on \`kms:Decrypt\` for a customer managed key in the same account. How is that possible?`,
    answer: `Because for KMS the key policy, not IAM, is the primary gate. No principal can use a KMS key unless its key policy allows it, either directly or by delegating to IAM, so AdministratorAccess counts only if the key policy lets IAM policies count.

The default key policy has a statement that allows the account principal, \`arn:aws:iam::111122223333:root\`, to perform \`kms:*\`. That does not mean "only the root user": it means "IAM policies in this account may grant use of this key". If someone replaced the key policy with one that names only certain roles, for example only \`kl-app-role\`, every other principal is denied, administrators included, whatever their IAM policies say.

So I check, in order: the key policy, for the account statement or a statement naming the caller; any explicit Deny in it, for example on \`kms:ViaService\` or on an encryption context; the key's grants, with \`list-grants\`; then the caller's IAM policies and the usual limits such as SCPs. The error message and the CloudTrail event, which records the key ARN, the caller and the encryption context, narrow it down quickly.

The fix is a reviewed change to the key policy, made by a principal the policy still allows. If no remaining principal is allowed, the key cannot be managed from inside the account and only AWS Support can help, which is why KiranaLoop keeps the account statement in the policy of \`alias/kl-app\` and lets IAM decide who uses the key.`,
    followups: [
      { q: `What are grants for?`,
        a: `Narrow, temporary permissions on a key, usually created by AWS services for you; for example, EBS creates a grant so that EC2 can decrypt a volume while it is attached. They are retired or revoked when no longer needed.` },
      { q: `Why is a key policy statement naming another account not enough on its own?`,
        a: `It only says that account may use the key. IAM policies in that account must still grant their own principals \`kms:Decrypt\` on the key's ARN.` }
    ],
    why: `It names the root cause, the key policy as the primary control, and explains what the account statement really means, which many candidates misread as "only root". The check order and the lock-out consequence show operational awareness.`
  },
  {
    id: 'iv-iam-25', cat: 'iam', module: 'm02', type: 'scenario', difficulty: 3, freq: 'common', must: 6,
    q: `How would you let an application in account A read a KMS-encrypted object in account B?`,
    answer: `Three policies must agree, after one precondition: the object must be encrypted with a customer managed key, because objects encrypted with the AWS managed key \`aws/s3\` cannot be shared across accounts.

Take KiranaLoop's role \`kl-analytics\` in account A (111122223333) reading report files in \`kl-reports-x7k2\` in account B (444455556666), encrypted with B's key \`alias/kl-reports\`.

1. **Bucket policy in B** allows \`arn:aws:iam::111122223333:role/kl-analytics\` to call \`s3:GetObject\` on \`arn:aws:s3:::kl-reports-x7k2/*\`, plus \`s3:ListBucket\` on the bucket if the job lists.
2. **Key policy in B** allows the same role \`kms:Decrypt\`, narrowed with \`kms:ViaService\` equal to \`s3.ap-south-1.amazonaws.com\`, so the role can use the key only through S3.
3. **Identity policy in A** allows \`s3:GetObject\` on B's objects and \`kms:Decrypt\` on the key's full key ARN in B; a policy that names the alias covers only the alias, not the key.

S3 calls KMS on the caller's behalf, so if either KMS statement is missing the read fails with an AccessDenied that names \`kms:Decrypt\`; the bucket policy alone was never enough. If the bucket uses S3 Bucket Keys, any encryption context condition must use the bucket ARN, and SCPs or RCPs in either organisation can still deny.

The alternative is a role in B that the job assumes, so only B's policies apply, at the price of the job's own permissions in A. To debug, I read the error, which names the action and key, and A's CloudTrail, because KMS logs a denied cross-account Decrypt only in the caller's account.`,
    followups: [
      { q: `Why use \`kms:ViaService\` in the key policy statement?`,
        a: `It limits the external role to using the key through S3 in ap-south-1. Without it the role could call Decrypt directly on any ciphertext under that key, which is more than the use case needs.` },
      { q: `Where would you see the failed decrypt?`,
        a: `In CloudTrail in account A, the caller's account, with the caller, the key ARN and the encryption context. KMS logs successful cross-account operations in both accounts, but requests denied for lack of access only in the caller's account, so B's trail shows nothing.` }
    ],
    why: `It states the precondition and then names all three policies with their exact principals, actions and conditions, which is what this question checks. The details about aliases, Bucket Keys and which account's CloudTrail shows the denial show someone who has debugged it rather than recited "add a bucket policy".`
  },
  {
    id: 'iv-iam-26', cat: 'iam', module: 'm02', type: 'concept', difficulty: 2, freq: 'common',
    q: `How does KMS key rotation work, and what does it not do?`,
    answer: `Rotation replaces the key material behind a KMS key while the key itself, with its ID, ARN, aliases and policies, stays the same, so applications change nothing.

For a customer managed key, automatic rotation is off by default. When I enable it, KMS creates new material on a schedule: every 365 days unless I set a rotation period between 90 and 2,560 days. On-demand rotation is also available, for example after a suspected exposure, and it works for imported key material too. KMS keeps every older version of the material, so it can still decrypt anything encrypted before a rotation, and it picks the right version itself. AWS managed keys rotate every year and you cannot change that.

What rotation does not do matters as much. It does not re-encrypt existing data or replace the data keys that already protect it, so it does not help if a data key leaked. Automatic rotation does not cover asymmetric keys, HMAC keys or keys in custom key stores; those you rotate manually by creating a new key and moving the alias. And the first two rotations each add a monthly charge on top of {{price:kms.key.month}}; later rotations add nothing.

For KiranaLoop I enable yearly rotation on \`alias/kl-app\` and keep the \`RotateKey\` events in CloudTrail as evidence for audits. Multi-Region keys rotate from the primary key, and the replicas receive the new material.`,
    followups: [
      { q: `What is manual rotation?`,
        a: `Creating a new KMS key and pointing the alias at it. Data encrypted under the old key still needs the old key, so you keep it until everything has been re-encrypted.` },
      { q: `Should you rotate keys more often to be safer?`,
        a: `Only if a rule requires it. KMS keys mostly wrap data keys, so wearing out the key is not a practical risk, and more frequent rotation adds cost while changing nothing for data already encrypted.` }
    ],
    why: `It is precise about defaults, ranges and what stays the same, and the "what it does not do" half shows real understanding rather than a definition. The audit evidence and the cost note make it production-ready.`
  },
  {
    id: 'iv-iam-27', cat: 'iam', module: 'm02', type: 'troubleshooting', difficulty: 3, freq: 'occasional',
    q: `During a festival sale, uploads to an SSE-KMS bucket start failing with throttling errors, and the KMS bill has jumped. What is happening, and what do you change?`,
    answer: `Every SSE-KMS upload makes S3 call \`GenerateDataKey\`, and every download makes it call \`Decrypt\`, on your behalf. Those calls count against the account's shared quota for symmetric cryptographic operations in the Region, by default 10,000 requests per second in ap-south-1, and they are billed at {{price:kms.requests.10k}}. A sale that multiplies invoice uploads multiplies KMS calls, so S3 starts failing requests because KMS throttles them, and other KMS users in the account, such as Secrets Manager and DynamoDB, can be throttled at the same time.

The first fix is S3 Bucket Keys. S3 then gets a bucket-level key from KMS for a limited period and derives the object data keys itself, which AWS says cuts KMS request costs by up to 99%. Two side effects to plan for: the encryption context becomes the bucket ARN, so key or IAM policy conditions on the object ARN must change, and CloudTrail shows far fewer KMS events. It applies to new objects only.

For application code that calls KMS directly, I cache data keys with the AWS Encryption SDK within sensible limits, and I let the SDK retry throttled calls with backoff and jitter. If the demand is genuinely higher, I request a quota increase through Service Quotas and alarm on the request rate. At KiranaLoop the invoices bucket runs with Bucket Keys on, and the sale's load test watches the KMS request rate.`,
    followups: [
      { q: `Whose quota is used when account A decrypts with a key owned by account B?`,
        a: `Account A's. KMS throttles the account that makes the request, not the account that owns the key.` },
      { q: `Why not switch the bucket to SSE-S3 and avoid KMS entirely?`,
        a: `You can, if you do not need what a KMS key adds: a key policy as a second access control, a CloudTrail record of every key use, cross-account sharing and the ability to cut access by disabling the key. For invoices KiranaLoop keeps KMS and uses Bucket Keys.` }
    ],
    why: `It traces the symptom to its mechanism, S3 calling KMS for each object against a shared Regional quota, and gives the documented fix with its side effects. The quota number, the encryption context change and who pays for cross-account calls show depth.`
  },
  {
    id: 'iv-iam-28', cat: 'iam', module: 'm02', type: 'concept', difficulty: 1, freq: 'very common',
    q: `When do you use Secrets Manager, and when Systems Manager Parameter Store?`,
    answer: `Secrets Manager is for secrets that need a life cycle: database credentials, API keys and tokens that should rotate, be shared across accounts or be audited closely. Parameter Store is for configuration, and for secrets that never rotate, at a lower cost.

Secrets Manager stores each secret encrypted with KMS, keeps versions with the staging labels \`AWSCURRENT\`, \`AWSPREVIOUS\` and \`AWSPENDING\`, rotates on a schedule as often as every four hours through a Lambda function or managed rotation, and supports a resource policy for cross-account access. It costs {{price:secrets.secret.month}}, prorated, plus {{price:secrets.api.10k}}.

Parameter Store holds hierarchical names such as \`/kiranaloop/prod/orders/max-batch\` as String, StringList or SecureString, the last encrypted with KMS. Standard parameters, up to 4 KB and 10,000 per account and Region, have no storage charge; advanced parameters, up to 8 KB, cost per parameter, support policies such as expiry and can be shared with other accounts. Neither tier rotates anything.

At KiranaLoop the orders database password lives in Secrets Manager as \`kl/orders/db\`, with rotation and a customer managed key, while feature flags, batch sizes and endpoint URLs are Parameter Store String parameters, and the catalogue instances read \`/kl/catalogue/prod/*\` at boot. Either way the application reads the value at run time with its role, caches it, and never writes it into code, templates or logs.`,
    followups: [
      { q: `Can an application read a Secrets Manager secret through Parameter Store?`,
        a: `Yes. \`GetParameter\` on a name of the form \`/aws/reference/secretsmanager/<secret name>\` returns the secret, and the secret's own permissions still apply, so code that already uses Parameter Store needs no second client.` },
      { q: `Why cache secrets in the application?`,
        a: `Each GetSecretValue call costs money and adds latency, and a burst of calls can hit API limits. A client-side cache with a refresh interval, plus a refresh after an authentication failure, keeps calls rare and still picks up rotations.` }
    ],
    why: `It separates the two by need, life cycle versus configuration, before listing features, and it backs the choice with exact limits and prices through tokens. The KiranaLoop split and the caching habit show how the decision plays out in a real service.`
  },
  {
    id: 'iv-iam-29', cat: 'iam', module: 'm02', type: 'design', difficulty: 2, freq: 'common',
    q: `How would you rotate the orders database password every 30 days without breaking the running service?`,
    answer: `With Secrets Manager rotation and an application that re-reads its credentials, because rotation works only when both halves cooperate.

On the Secrets Manager side, the secret \`kl/orders/db\` gets a 30-day rotation schedule. For RDS or Aurora I would let RDS manage the master user's secret, or use the AWS rotation function template for the application user. The function runs four steps: \`createSecret\` stores a new password as \`AWSPENDING\`, \`setSecret\` changes it in the database, \`testSecret\` logs in with it, and \`finishSecret\` moves \`AWSCURRENT\` to the new version and leaves the old one as \`AWSPREVIOUS\`.

The strategy decides how risky the switch is. With a single user, open connections survive, but for a short time the database may refuse the old password while some clients still hold it, so clients must retry. With alternating users, the function keeps two database users, \`kl_app\` and \`kl_app_clone\`, and changes only the one not currently in use, so a valid pair always exists; it needs a superuser secret to create the clone, and both users need the same grants.

On the application side, the order service caches the secret with a refresh interval, and after an authentication failure it fetches \`AWSCURRENT\` again and rebuilds its connection pool once before giving up. RDS Proxy can also hold the database credentials, with the application connecting to the proxy through IAM authentication.

I test rotation in staging with \`rotate-secret\` while a load test runs, and an EventBridge rule alarms on the \`RotationFailed\` event.`,
    followups: [
      { q: `What happens if \`testSecret\` fails?`,
        a: `Rotation stops before \`finishSecret\`, so \`AWSCURRENT\` still points at the old version and \`AWSPENDING\` stays on the new one. Investigate quickly: with a single user, \`setSecret\` may already have changed the database password, so check that the label and the database agree.` },
      { q: `How does the application learn about the new password?`,
        a: `Not through a notification: it re-reads the secret when its cache entry expires, or straight after an authentication failure. Rotation without that refresh logic is the most common cause of rotation outages.` }
    ],
    why: `It covers both halves, the rotation steps with their staging labels and the application's refresh logic, and compares the two documented strategies by their failure window. Testing under load and alarming on failures show the candidate plans for rotation going wrong.`
  },
  {
    id: 'iv-iam-30', cat: 'iam', module: 'm02', type: 'scenario', difficulty: 2, freq: 'common',
    q: `A teammate puts the payment gateway's API key in a Lambda environment variable and in the CloudFormation template. What is wrong, and what do you recommend?`,
    answer: `Both places expose the secret to far more people and systems than need it. A literal in a template, or a parameter default, sits in plain text in the template, often in Git, and can appear in stack events and outputs. A Lambda environment variable is encrypted at rest, but anyone who can read the function's configuration sees the value in the console or through \`GetFunctionConfiguration\`, and it tends to end up in debug logs and crash dumps.

My recommendation: store the key in Secrets Manager, for example as \`kl/payments/gateway\`, encrypted with the customer managed key \`alias/kl-app\`. Give only the payment function's execution role \`secretsmanager:GetSecretValue\` on that secret's ARN, and \`kms:Decrypt\` through Secrets Manager. The function reads the secret at start-up and caches it, through the AWS Parameters and Secrets Lambda Extension or a small cache in Java, and never logs it. The template holds only the secret's name or ARN, or a dynamic reference such as \`{{resolve:secretsmanager:kl/payments/gateway}}\` where a resource property genuinely needs the value; CloudFormation resolves it at deploy time and does not persist the value in its logs.

Then I clean up. The exposed key already lives in Git history and stack events, so it must be rotated with the payment provider, and pull requests get secret scanning. The trade-off is a small cost per secret and a few milliseconds at cold start, which is cheap next to a leaked payment credential.`,
    followups: [
      { q: `Is an environment variable ever acceptable for configuration?`,
        a: `Yes, for values that are not secret, such as table names, queue URLs or feature flags. The rule is about secrets, and about everyone who can read the function's configuration.` },
      { q: `Can a dynamic reference still leak the value?`,
        a: `Yes, through the resource that receives it. If the resolved value is written into a Lambda environment variable, it is visible there; pass the secret's name to code that reads it at run time wherever you can.` }
    ],
    why: `It explains precisely why each location leaks, then gives a complete alternative: storage, least-privilege access, caching and template references. Rotating the already-exposed key shows the candidate deals with the past exposure, not only the future design.`
  }
]);
COURSE.addInterview([
  {
    id: 'iv-compute-01', cat: 'compute', module: 'm05', type: 'design', difficulty: 1, freq: 'very common',
    q: `How do you choose an EC2 instance type for a new Java service?`,
    answer: `I start from the workload's shape, pick a family and a size that fit it, and then let measurements correct me.

The name tells you what you are buying. In \`m8g.large\`, \`m\` is the general-purpose family, \`8\` the generation, \`g\` a Graviton (Arm) processor and \`large\` the size, which is 2 vCPUs and 8 GiB on an m type. Other letters add features: \`i\` for Intel, \`a\` for AMD, \`d\` for local instance store, \`n\` for more network bandwidth. Families differ in memory per vCPU: about 2 GiB on c (compute optimised), 4 on m and 8 on r (memory optimised).

A Java service that answers HTTP requests with a moderate heap usually starts on a current general-purpose type. For KiranaLoop's catalogue service that is \`m8g.large\` at {{price:ec2.m8g.large.hour}}, against {{price:ec2.m7i.large.hour}} for the same size on Intel, once a benchmark of our own JAR confirms that Graviton keeps up. If profiling shows the CPU is the limit and the heap is small, I move to \`c8g\`; if the heap grows, to \`r8g\`. Burstable \`t4g\` types suit development, or services that idle most of the day.

Then I size from evidence: a load test to find the request rate one instance sustains at our latency target, headroom for losing an AZ, and later Compute Optimizer's findings. I prefer several smaller instances to one large one, so the Auto Scaling group can spread across AZs and replace one without an outage.`,
    followups: [
      { q: `Why not pick the cheapest instance that runs the JAR?`,
        a: `Because cost per request matters, not cost per hour. A burstable instance that runs out of CPU credits, or a heap so small that garbage collection never stops, can cost more per order and break the latency target.` },
      { q: `What does Compute Optimizer need before it gives advice?`,
        a: `The account must opt in, and each instance or group needs at least 30 hours of CloudWatch metrics within the last 14 days. It sees memory only if the CloudWatch agent publishes it.` }
    ],
    why: `It reads an instance name precisely, maps families to workload shapes, and then insists on measurement and AZ-aware sizing, which is how experienced engineers choose. Real course prices through tokens keep the cost discussion concrete.`
  },
  {
    id: 'iv-compute-02', cat: 'compute', module: 'm05', type: 'scenario', difficulty: 2, freq: 'common',
    q: `Your team wants to move the catalogue service from m7i to Graviton. What do you check, and how do you prove it is worth it?`,
    answer: `I check that everything native in the stack has an Arm64 build, then run a fair benchmark that compares cost per request, not CPU percentages.

Java bytecode runs unchanged on Graviton; what must change is everything native. That means an arm64 AMI such as \`al2023-ami-kernel-default-arm64\`, an aarch64 JDK such as Amazon Corretto 25, and every JAR with native code, such as Netty's native transports, compression codecs or an embedded database. AWS's Porting Advisor for Graviton scans a Maven project for them. Container images must be built for linux/arm64, and in an Auto Scaling group every instance type must match the AMI's architecture.

The benchmark runs the same JAR, JDK and flags on the same size, \`m7i.large\` against \`m8g.large\`, both 2 vCPUs and 8 GiB, with a fixed heap (\`-Xms\` equal to \`-Xmx\`). It warms up the JIT, repeats each run and reports the median request rate at our p99 latency target. On Graviton each vCPU is a physical core, while on m7i a vCPU is one hyperthread of a core, so I compare near the load where latency breaks, not at 20% CPU. Then I divide by the hourly prices, {{price:ec2.m8g.large.hour}} against {{price:ec2.m7i.large.hour}}.

If the numbers hold, I roll it out through a new launch template version and an instance refresh with automatic rollback, and only afterwards change any EC2 Instance Savings Plan, because that commitment is tied to one instance family.`,
    followups: [
      { q: `What is the quickest way back if Graviton misbehaves in production?`,
        a: `Keep the previous launch template version with the x86 AMI and instance type, and run an instance refresh back to it, or let the refresh's auto rollback do it when the 5xx alarm fires.` },
      { q: `Does Graviton change the Savings Plan decision?`,
        a: `Yes, if you hold an EC2 Instance Savings Plan for m7i: it stops matching m8g. A Compute Savings Plan applies to any family, which is why it suits a fleet that is still changing.` }
    ],
    why: `It separates what changes, native code, images and AMIs, from what does not, bytecode, and describes a benchmark a sceptical reviewer would accept. Linking the rollout to launch templates and commitment types shows the candidate sees the whole system.`
  },
  {
    id: 'iv-compute-03', cat: 'compute', module: 'm05', type: 'troubleshooting', difficulty: 2, freq: 'common',
    q: `The catalogue service runs on t4g.small instances. They were cheap at first, but now the bill shows charges for surplus CPU credits. What is happening?`,
    answer: `The instances are burstable, they run in unlimited mode, and the service's average CPU sits above the baseline, so AWS bills the surplus. T instances are priced on the assumption that they mostly idle.

A \`t4g.small\` has 2 vCPUs and a baseline of 20% of each. It earns 24 CPU credits an hour, one credit being one vCPU at full speed for one minute, and banks up to 576. Below the baseline it saves credits; above it, it spends them. When the bank is empty, standard mode holds the instance at its baseline, which is slow but costs nothing extra, while unlimited mode keeps full speed and charges surplus credits per vCPU-hour if the 24-hour average stays above the baseline. T4g and T3 instances launch in unlimited mode by default.

A Java service makes this likely: JIT compilation at start-up, a busy garbage collector on a small heap, or one runaway thread can hold the average above 20% for weeks. The \`CPUSurplusCreditsCharged\` metric shows it, and so does a steady \`CPUUtilization\` above 20%.

The fix depends on the profile. If the service really needs more than the baseline, a fixed-performance type such as \`m8g.large\` or \`c8g.large\` is cheaper per request and gives steady latency. If it is spiky but low on average, I keep \`t4g\`, alarm on surplus credits and on the credit balance, and check that the heap is sized sensibly. At KiranaLoop, \`t4g.small\` stays for development and production runs on \`m8g.large\`.`,
    followups: [
      { q: `Would switching to standard mode fix the bill?`,
        a: `It removes the surplus charge but caps the instance at its baseline when the credits run out, so latency suffers at exactly the busy moments. It hides the mismatch instead of fixing it.` },
      { q: `Why is t4g.small still a reasonable choice for the course labs?`,
        a: `It is one of the instance types the Free plan allows, it costs {{price:ec2.t4g.small.hour}}, and a lab's load is short and spiky, which suits a credit bank.` }
    ],
    why: `It explains the credit mechanism with the right numbers and names the default that causes the surprise, unlimited mode. Choosing the fix from the workload's profile rather than a rule of thumb is what a cost-aware interviewer wants.`
  },
  {
    id: 'iv-compute-04', cat: 'compute', module: 'm05', type: 'scenario', difficulty: 2, freq: 'common',
    q: `A penetration test finds a server-side request forgery bug in the catalogue service, which runs on EC2. What could an attacker get, and how does IMDSv2 help?`,
    answer: `With IMDSv1, the worst case is the instance role's credentials. The instance metadata service at \`169.254.169.254\` answers any local HTTP GET, so if the service fetches a URL that a user supplies, an attacker supplies the metadata path and reads the temporary keys of \`kl-app-role\`, which then work from anywhere until they expire.

IMDSv2 requires a session. A client first sends a PUT to \`/latest/api/token\` with a header that sets the token's lifetime, up to six hours, and then sends the token in the \`X-aws-ec2-metadata-token\` header with every GET; requests without a valid token get 401. A typical SSRF bug cannot choose the method or add headers, IMDS refuses token requests that carry \`X-Forwarded-For\`, and the token response has a hop limit, 1 by default, so it cannot leave the instance through a proxy. The AWS SDK for Java 2.x and the CLI use IMDSv2 automatically.

So I fix the bug first, then make IMDSv2 mandatory at every level: \`HttpTokens=required\` in the launch template \`kl-catalogue-lt\`, AMIs registered with \`ImdsSupport: v2.0\` such as Amazon Linux 2023, an account default in each Region with \`modify-instance-metadata-defaults\`, or an organisation policy. Before enforcing it on an older fleet, the \`MetadataNoToken\` metric shows which instances still make IMDSv1 calls.

Defence in depth still applies: the role holds least privilege, so stolen credentials can do little, and GuardDuty alerts when instance credentials are used from outside AWS.`,
    followups: [
      { q: `Why would you set the hop limit to 2?`,
        a: `When containers on the instance use bridge networking, the extra network hop needs a limit of 2 for them to reach IMDS. Images registered with \`ImdsSupport: v2.0\` default to 2; for plain instances, 1 is the tightest.` },
      { q: `Does IMDSv2 protect against an attacker who can run commands on the instance?`,
        a: `No. Anyone with a shell can make the PUT and the GET themselves. IMDSv2 defends against request forgery, not against a compromised host.` }
    ],
    why: `It explains the real attack path and then exactly why each IMDSv2 mechanism breaks it, and it enforces the setting at several levels, including how to find old clients first. Naming the limits of the control shows judgement.`
  },
  {
    id: 'iv-compute-05', cat: 'compute', module: 'm05', type: 'design', difficulty: 2, freq: 'common',
    q: `How do you operate production EC2 instances without SSH keys or an open port 22?`,
    answer: `With AWS Systems Manager. An agent on each instance connects outwards to Systems Manager, so nothing connects inwards, IAM decides who may do what, and CloudTrail records it.

An instance becomes a managed instance when three things are true. The SSM Agent runs; Amazon Linux 2023 includes it. It can reach the \`ssm\` and \`ssmmessages\` endpoints on port 443, through interface VPC endpoints or a NAT gateway. And it has credentials, from an instance profile with the managed policy \`AmazonSSMManagedInstanceCore\` or from Default Host Management Configuration. Then Session Manager gives a shell or port forwarding with no inbound rule and no key, Run Command runs a script across the fleet by tag, Patch Manager scans or installs patches on a schedule, and Parameter Store holds configuration.

At KiranaLoop the catalogue instances sit in private subnets, accept only port 8080 from \`kl-alb-sg\`, and have no key pair and no public IP. Engineers use \`aws ssm start-session\` with an IAM policy that allows sessions only on instances tagged \`app=catalogue\`, and sessions are logged to CloudWatch Logs. For the rare job that needs real SSH, such as copying a heap dump with \`scp\`, EC2 Instance Connect pushes a public key valid for 60 seconds, through an EC2 Instance Connect Endpoint, so no public IP is needed.

The cost is the interface endpoints: \`ssm\` and \`ssmmessages\` in two AZs come to about {{cost:vpc.endpoint.interface.hour * 4 * 730}} a month, in exchange for no keys to manage and no internet-facing port.`,
    followups: [
      { q: `An instance never appears in Systems Manager. What do you check?`,
        a: `The three conditions: whether the agent runs (its log, or the instance's console output); whether the subnet reaches the \`ssm\` and \`ssmmessages\` endpoints on 443, including the endpoints' security group and private DNS; and whether the instance profile carries \`AmazonSSMManagedInstanceCore\`. Adding a public IP is not the fix.` },
      { q: `How do you patch instances that belong to an Auto Scaling group?`,
        a: `By replacing them rather than patching in place: bake a patched AMI, create a new launch template version and run an instance refresh. Patch Manager scans then provide the compliance evidence.` }
    ],
    why: `It explains the outbound-only model and the three conditions for a managed instance, which is where real set-ups fail. Scoping sessions by tag, logging them, keeping Instance Connect for the rare exception and pricing the endpoints show a complete operating model.`
  },
  {
    id: 'iv-compute-06', cat: 'compute', module: 'm05', type: 'concept', difficulty: 2, freq: 'very common', must: 18,
    q: `How does an Auto Scaling group replace an unhealthy instance, and what decides "unhealthy"?`,
    answer: `Health checks decide, and only the types the group uses. EC2 status checks are always on: an instance that leaves the running state is unhealthy at once, one whose status checks are impaired is marked unhealthy after a few minutes' grace, and a scheduled retirement event counts too. Elastic Load Balancing, VPC Lattice and EBS health checks are opt-in. With the type \`ELB\`, a target the ALB reports unhealthy is marked unhealthy at the next periodic check; code can also call \`set-instance-health\`.

New instances get a grace period before those results count: 300 seconds by default in the console, 0 from the CLI and SDKs. A launch lifecycle hook that completes only when \`/health\` answers is the cleaner way to hold back a slow JVM.

Once an instance is unhealthy, the group terminates it, after the load balancer's deregistration delay, and launches a replacement from the current launch template. By default termination and launch happen together, in batches of at most 10% of the desired capacity; an instance maintenance policy with a minimum healthy percentage of 100% makes the group launch and warm up the replacement first. If every target fails at once, Auto Scaling marks fewer unhealthy at a time, so a broken health check does not empty the group.

For KiranaLoop's \`kl-catalogue-asg\` behind \`kl-alb\` the type is \`ELB\`, so a hung JVM is replaced. With the default \`EC2\` type the ALB would stop routing to it, but the group would keep it and run one instance short.`,
    followups: [
      { q: `How do you investigate an instance without the group replacing it?`,
        a: `Move it to Standby, which takes it out of the load balancer and stops health checks for it, or suspend the \`ReplaceUnhealthy\` process for the group while you look.` },
      { q: `Why keep the ALB health check shallow?`,
        a: `A \`/health\` that also checks the database fails on every instance during a database failover, and the group starts replacing healthy instances. Check that the process can serve, and report dependency health in metrics instead.` }
    ],
    why: `It names every source of "unhealthy", the grace period defaults and the real replacement sequence, including the maintenance policy and the throttling safeguard. The EC2-versus-ELB example with a hung JVM is the practical point most interviewers are fishing for.`
  },
  {
    id: 'iv-compute-07', cat: 'compute', module: 'm05', type: 'concept', difficulty: 2, freq: 'very common',
    q: `Compare target tracking, step, scheduled and predictive scaling. Which would you use for KiranaLoop's catalogue service?`,
    answer: `All four only change the group's desired capacity; the group then launches or terminates instances to match. They differ in how they decide.

Target tracking keeps a metric near a target, such as average CPU at 50% or \`ALBRequestCountPerTarget\` at a measured value. The group creates and manages the CloudWatch alarms itself, adds capacity roughly in proportion to the overshoot and scales in more cautiously. It needs a metric that falls as instances are added, which is why average CPU and requests per target work, and total ALB requests or latency do not. Step scaling uses alarms you create and adds or removes a set number of instances for each band of breach. Scheduled actions change the minimum, maximum or desired capacity at fixed times. Predictive scaling learns daily and weekly patterns from at least a day of history, forecasts the next 48 hours and launches ahead of the forecast, but never scales in.

For the catalogue service I combine two. A scheduled action raises the minimum to three at 17:30 IST, before the evening rush, and lowers it again at 22:30. Target tracking, the policy \`kl-cpu-50\`, handles whatever the schedule did not predict; when several policies apply, the group follows the one that asks for the most capacity. I set the default instance warmup longer than the JVM's start-up plus JIT warm-up, so a cold instance does not distort the average, and I would run predictive scaling in forecast-only mode for two weeks before trusting it.`,
    followups: [
      { q: `Why does scale-in happen more slowly than scale-out?`,
        a: `Target tracking is deliberately cautious when removing capacity, and scale-in waits for warming instances and for every policy to agree, which avoids flapping when load dips briefly.` },
      { q: `When would step scaling beat target tracking?`,
        a: `When the response should not be proportional, for example adding four instances at once when a queue's backlog crosses a threshold, or when the metric does not fall as instances are added.` }
    ],
    why: `It explains each policy by how it decides, adds the metric rule that trips people up, and then designs a concrete combination for the evening rush with a warm-up setting. That moves the answer from definitions to an operating plan.`
  },
  {
    id: 'iv-compute-08', cat: 'compute', module: 'm05', type: 'design', difficulty: 2, freq: 'common',
    q: `How do you roll out a new AMI to an Auto Scaling group behind an ALB with no failed requests?`,
    answer: `With a new launch template version and an instance refresh that launches before it terminates, guarded by an alarm that rolls it back.

First the image. I bake an AMI with the new catalogue JAR and the latest patches, and create version 2 of \`kl-catalogue-lt\` with that literal AMI ID. The group points at a version number, not \`$Latest\`, so nothing reaches the fleet by accident, and automatic rollback needs a pinned version anyway.

Then the refresh. With a minimum healthy percentage of 100% and a maximum of 150% on a two-instance group, each step launches a new instance first. Its launch lifecycle hook waits until user data has started the JAR and \`/health\` answers; the group registers it with the target group, the ALB health check passes and the instance warmup runs. Only then does one old instance deregister, and the ALB's deregistration delay lets in-flight requests finish before it is terminated. Skip matching leaves instances already on version 2 alone, and a checkpoint can pause the refresh halfway for a look at the dashboards.

The safety net is an ALB 5xx alarm attached to the refresh with auto rollback enabled: if the alarm fires, the refresh fails and the group returns to version 1. I keep version 1 until version 2 has survived a full evening rush. In the KiranaLoop lab, a probe sends requests throughout the refresh and must see only 200 responses.`,
    followups: [
      { q: `What happens with the default refresh settings?`,
        a: `Minimum healthy 90% and maximum 100%. The group may not grow above its desired capacity, so it terminates before it launches, and a two-instance group serves from one instance during each replacement.` },
      { q: `Why not update the instances in place with Run Command?`,
        a: `The fleet would drift from its image, instances launched by scaling would still come from the old AMI, and there would be no clean rollback. Replacing instances keeps each one identical to its template version.` }
    ],
    why: `It covers the whole chain: a pinned template version, launch-before-terminate settings, lifecycle hooks, warm-up, connection draining and an alarm-driven rollback. Interviewers look for that chain because a gap in any link produces errors during deploys.`
  },
  {
    id: 'iv-compute-09', cat: 'compute', module: 'm05', type: 'troubleshooting', difficulty: 2, freq: 'common',
    q: `New instances in an Auto Scaling group are terminated a minute or two after launch, again and again. How do you find the cause?`,
    answer: `The activity history gives the first answer. Each termination records its cause, usually that an ELB health check failed, so I know whether it is a health check loop, a failed launch or something else.

For a health check loop I follow the health check's own path. Is the grace period shorter than the JVM needs to start? From the CLI it defaults to 0, so an instance that needs a minute before it can serve is killed before it ever passes. Does the target group check the right path and port, \`/health\` on 8080? Can the ALB reach the instance at all? The classic cause is a security group: \`kl-app-sg\` must allow TCP 8080 from \`kl-alb-sg\`, and without that rule every check times out. Then the instance itself: through Session Manager I read \`/var/log/cloud-init-output.log\` for user data errors and curl \`localhost:8080/health\`. A launch lifecycle hook that times out with \`ABANDON\` also terminates the instance.

If the activity history shows failed launches instead, the message usually names the reason: an encrypted EBS volume whose KMS key policy does not let the Auto Scaling service-linked role use the key (\`Client.InternalError\`), a deleted security group, an instance type whose architecture does not match the AMI, or no capacity in an AZ.

While I investigate, I suspend the \`ReplaceUnhealthy\` process or move one instance to Standby so it stays alive, and I resume once it is fixed. A longer grace period only slows the loop down; it does not open a blocked port.`,
    followups: [
      { q: `How would you catch this loop early in production?`,
        a: `Alarm on the target group's \`UnHealthyHostCount\` and on \`GroupInServiceInstances\` staying below the minimum, and send Auto Scaling launch and terminate events to EventBridge so that frequent replacements raise a notification.` },
      { q: `The service answers \`localhost:8080/health\` on the instance but fails the ALB check. What does that suggest?`,
        a: `A network path problem rather than an application one: a security group, the subnet's network ACL, or the service listening only on localhost instead of on all interfaces.` }
    ],
    why: `It starts from evidence, the activity history, then walks the health check path hop by hop and ends with the security group rule behind most real loops. Knowing how to pause replacement while investigating shows operational experience.`
  },
  {
    id: 'iv-compute-10', cat: 'compute', module: 'm05', type: 'scenario', difficulty: 3, freq: 'common',
    q: `One Availability Zone in ap-south-1 becomes impaired during the evening rush. What happens to KiranaLoop's catalogue fleet, and how should it have been sized?`,
    answer: `If the fleet was designed for it, customers notice little: the ALB stops sending requests to targets in the impaired AZ, and the Auto Scaling group launches replacements in the healthy one.

The sequence: the ALB's health checks fail for targets in the bad AZ, and it routes only to the healthy ones. The group marks those instances unhealthy, or sees them stop, and launches replacements in its other subnet; with the default balanced best effort distribution it uses whichever AZ can take the launch. During that gap the surviving instances carry all the traffic. With two AZs and a 50% CPU target they jump to about 100% until the replacements are warm, which for a Java service takes several minutes.

So the sizing rule is to plan for losing an AZ, not for the average. Either keep enough headroom that half the fleet can carry the peak, for example a lower CPU target during the rush, or spread across three AZs, so losing one removes a third of the capacity instead of half. Scheduled or predictive scaling before the rush helps, because launching during an incident competes with everyone else's launches. The data layer must survive the same loss: DynamoDB does by design, and RDS needs Multi-AZ.

ARC zonal shift can move the load balancer's traffic away from an AZ that is degraded but still passing health checks, at no charge. When the AZ recovers, the group's rebalancing launches instances there before it terminates the extras elsewhere.`,
    followups: [
      { q: `Why might you choose the "balanced only" distribution instead?`,
        a: `For systems that need equal numbers per AZ, such as a quorum. The group then keeps retrying the impaired AZ instead of moving capacity, which is usually wrong for a stateless web tier.` },
      { q: `How does cross-zone load balancing affect the picture?`,
        a: `It spreads requests evenly across all healthy targets in every AZ, so the remaining instances share the load evenly. ALBs have cross-zone load balancing on by default.` }
    ],
    why: `It walks through the failure as a timeline, quantifies the capacity gap and turns it into a sizing rule with options. Mentioning the data layer, zonal shift and rebalancing after recovery shows thinking beyond the compute layer.`
  },
  {
    id: 'iv-compute-11', cat: 'compute', module: 'm05', type: 'design', difficulty: 2, freq: 'occasional',
    q: `Should instances be configured at boot with user data, or should everything be baked into the AMI?`,
    answer: `Mostly bake, and keep user data for the few things that differ per environment. The more an instance installs at boot, the slower it scales out and the more ways a launch can fail at the moment you need capacity.

User data runs as a cloud-init script on the first boot. It suits small, environment-specific steps: reading configuration from Parameter Store, setting \`APP_VERSION\` and \`AZ\`, starting the service and completing the lifecycle hook. It is a poor place to install a JDK from the internet, because a private instance may have no route out, a package mirror can be slow, and the result can differ from one launch to the next. It is never a place for secrets, because anyone who can describe the instance's attributes can read its user data.

A baked AMI, built by a pipeline such as EC2 Image Builder from the latest Amazon Linux 2023 image, contains the patched OS, Corretto 25 and the catalogue JAR. Every instance from it is identical, starts quickly and was tested before release. Each new image becomes a new launch template version with its literal AMI ID, rolled out by instance refresh, and the previous version is the rollback.

The trade-off is a build pipeline and image housekeeping: old AMIs and their snapshots cost storage until you deregister them. The KiranaLoop lab installs Corretto and copies the JAR from S3 in user data, through the gateway endpoint, to keep each step visible; production would bake both in.`,
    followups: [
      { q: `Why pin a literal AMI ID instead of \`resolve:ssm:\` in the launch template?`,
        a: `With the SSM parameter, a new public image reaches the fleet at the next scale-out without any review, and automatic rollback refuses templates that resolve the image at launch. Pinning makes each image change a deliberate, reversible version.` },
      { q: `How do you keep baked images patched?`,
        a: `Rebuild them on a schedule and whenever a critical patch appears, then roll them out with an instance refresh. A maximum instance lifetime on the group forces old instances out even if nobody deploys.` }
    ],
    why: `It gives a clear default with reasons, start-up speed, reliability and reproducibility, and keeps user data for what genuinely varies. The points about secrets, pinned AMI IDs and rollback show production awareness.`
  },
  {
    id: 'iv-compute-12', cat: 'compute', module: 'm05', type: 'concept', difficulty: 2, freq: 'very common', must: 17,
    q: `How do you choose between On-Demand, Savings Plans, Reserved Instances and Spot?`,
    answer: `By how predictable each part of the usage is. I split the usage into an always-on floor, a predictable daily peak and the unpredictable rest, and pay for each differently.

On-Demand needs no commitment, and Linux instances bill per second with a one-minute minimum: right for new workloads and for peaks. Savings Plans commit to a USD amount per hour for one or three years: up to 66% off with a Compute Savings Plan, which covers any family, size, Region and operating system, plus Fargate and Lambda, or up to 72% with an EC2 Instance Savings Plan for one family in one Region. Reserved Instances commit to one configuration for similar discounts, and AWS now recommends Savings Plans instead; only a zonal RI also reserves capacity. Spot uses spare capacity at up to 90% off, but EC2 can reclaim it with a two-minute warning, so it suits stateless work spread across many instance types.

Commitments bill every hour whether used or not, so commit only to the floor. If the plan rate is 0.7 of On-Demand, each instance's worth of commitment pays off only if that instance runs in more than 70% of the hours. KiranaLoop's catalogue fleet runs two \`m8g.large\` instances around the clock, about {{cost:ec2.m8g.large.hour * 730 * 2}} a month at On-Demand rates, and up to six in the evening rush. So I rightsize first, buy a Compute Savings Plan for the two, keep the rush On-Demand and send batch work to Spot.`,
    followups: [
      { q: `What if you need guaranteed capacity in one AZ for a sale, without a long commitment?`,
        a: `An On-Demand Capacity Reservation. It reserves capacity in an AZ and bills at the On-Demand rate whether used or not, Savings Plans and regional RIs still discount it, and you cancel it after the sale.` },
      { q: `Can you buy Savings Plans on a Free plan account?`,
        a: `No. The Free plan excludes Savings Plans and Reserved Instances, so on the course account you model the options and buy only after upgrading to the Paid plan.` }
    ],
    why: `It turns four products into one decision rule, commit to the floor and buy the rest flexibly, with official discount figures and a break-even calculation. Applying it to the KiranaLoop fleet with a priced example is the "cost optimisation with numbers" interviewers ask for.`
  },
  {
    id: 'iv-compute-13', cat: 'compute', module: 'm05', type: 'scenario', difficulty: 3, freq: 'common',
    q: `The finance team wants a Savings Plan that covers the catalogue fleet's peak of six instances. What do you advise?`,
    answer: `I advise against it, because a commitment bills every hour whether it is used or not, and the peak lasts only a few hours a day.

The fleet's daily profile is two \`m8g.large\` instances through the night, three in the daytime and six during the five-hour evening rush. A commitment equal to six instances would be fully used for those five hours and largely wasted for the other nineteen. The break-even rule makes this precise: if the plan rate is 0.7 of On-Demand, each instance's worth of commitment pays off only if that instance runs in more than 70% of the hours. Two instances run 100% of the day, the third about 71% and the rush instances about 21%. So the commitment should cover two instances, perhaps three. The course's planning model agrees: at that rate the cheapest commitment is three instances by a narrow margin, and committing to the peak of six costs more than having no plan at all.

In money, the two always-on instances cost about {{cost:ec2.m8g.large.hour * 730 * 2}} a month at On-Demand rates; the plan discounts that floor, while the rush stays On-Demand or moves partly to Spot.

I would also sequence the purchase: rightsize first, settle the Graviton decision, then buy a Compute Savings Plan, because it survives a change of instance family or a move to Fargate. I buy in steps and review utilisation and coverage every quarter: a plan bought for today's oversized fleet locks the waste in for years.`,
    followups: [
      { q: `Where do you see whether an existing plan is well sized?`,
        a: `In the Savings Plans utilisation and coverage reports in Cost Explorer. Low utilisation means you committed too much; low coverage of steady usage means there is room to commit more.` },
      { q: `All Upfront or No Upfront?`,
        a: `All Upfront gives the biggest discount and No Upfront the smallest. Choose by cash position and confidence in the forecast; the commitment is the same either way, and it cannot be cancelled.` }
    ],
    why: `It answers the business request with a clear recommendation and backs it with the break-even rule and the fleet's real usage profile, using the course's model rather than intuition. Sequencing the purchase after rightsizing and the Graviton decision shows architectural maturity.`
  },
  {
    id: 'iv-compute-14', cat: 'compute', module: 'm05', type: 'design', difficulty: 3, freq: 'common',
    q: `Could KiranaLoop run part of its customer-facing catalogue fleet on Spot Instances? How would you design it?`,
    answer: `Yes, for the capacity above a stable On-Demand base, because the catalogue service is stateless and sits behind a load balancer. Spot is not for the part of the fleet that must always exist.

I would use a mixed-instances Auto Scaling group like the course's \`kl-catalogue-mixed\`. Its On-Demand base is two instances, one per AZ, covered by the Savings Plan; above the base, 25% On-Demand and 75% Spot. The overrides list several Graviton types of the same size, such as \`m8g.large\`, \`m7g.large\`, \`c8g.large\` and \`r8g.large\`, all arm64 to match the AMI, so across two AZs the group can draw on eight Spot pools. The allocation strategy is \`price-capacity-optimized\`, which picks the pools least likely to be interrupted and then the cheapest of those; \`lowest-price\` would concentrate the fleet in the most contested pools.

Interruptions must be uneventful. EC2 sends a two-minute warning, as an EventBridge event and in the instance metadata, and a rebalance recommendation can arrive earlier; with Capacity Rebalancing on, the group launches a replacement as soon as the risk rises. The instance then stops taking new requests, the ALB drains it within its deregistration delay, and the termination lifecycle hook ships the last logs. The service keeps no local state, so nothing is lost.

The limits to accept: warm pools do not work with Spot, every instance type must match the AMI's architecture, and Spot capacity can shrink across a whole Region, so the On-Demand base plus scaling headroom must be able to carry the peak alone.`,
    followups: [
      { q: `Why list several instance types rather than the cheapest one?`,
        a: `Each type in each AZ is a separate Spot pool. One type in one AZ means a single capacity squeeze interrupts the whole Spot fleet at once; many pools spread the risk.` },
      { q: `How long should the deregistration delay be for Spot instances?`,
        a: `Well inside the two-minute warning, for example 30 to 60 seconds for short requests. The default of 300 seconds is longer than the warning, so in-flight requests could be cut off.` }
    ],
    why: `It draws the line between the always-on base and the flexible part, then designs the interruption path end to end with the documented allocation strategy. Stating the limits, warm pools, architecture matching and regional capacity, shows the candidate is not overselling Spot.`
  },
  {
    id: 'iv-compute-15', cat: 'compute', module: 'm05', type: 'concept', difficulty: 1, freq: 'occasional',
    q: `What are cluster, partition and spread placement groups, and does a typical web tier need one?`,
    answer: `Placement groups tell EC2 how to place instances relative to each other on its hardware. There are three strategies, and each trades one property for another.

A cluster placement group packs instances close together in one AZ for the lowest latency and highest throughput between them, which suits tightly coupled high-performance computing. The price is a shared failure domain and a higher chance of insufficient-capacity errors, so you launch all the instances, of one type, in one request. A partition placement group divides instances into up to seven partitions per AZ, each on its own racks with separate network and power, so a rack failure hits one partition; distributed systems such as Kafka, Cassandra or HDFS use the partition information to place replicas apart. A spread placement group puts each instance on distinct hardware, with at most seven running instances per AZ per group, for a handful of critical instances that must not fail together.

A typical web tier such as KiranaLoop's catalogue fleet needs none of them. Its resilience comes from spreading across AZs behind a load balancer, and its instances do not talk to each other. A cluster group would concentrate risk, and a spread group's limit of seven per AZ would cap scaling.

I would consider one only with a measured reason: a latency-sensitive cluster that benchmarks better in a cluster group, or a self-managed replicated datastore that needs rack awareness.`,
    followups: [
      { q: `Can a spread placement group span Availability Zones?`,
        a: `Yes. A rack-level spread group can span the AZs of a Region, with at most seven running instances in each AZ.` },
      { q: `What does a cluster placement group not protect against?`,
        a: `Hardware or AZ failures: all its instances share one AZ and sit close together, so one event can affect many of them. Pair it with a design that tolerates losing the whole group.` }
    ],
    why: `It defines each strategy by what it optimises and what it costs, with the documented limits, and then gives a reasoned "no" for a web tier. Knowing when not to use a feature is a strong signal in an architecture interview.`
  }
]);
