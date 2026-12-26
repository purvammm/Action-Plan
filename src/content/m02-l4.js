COURSE.addLessons('m02', [{
  id: 'm02-l4',
  num: '2.4',
  title: 'Federation and workload identity',
  minutes: 60,
  label: 'High priority',
  prereqs: ['m02-l3'],
  exam: ['1.1', '1.2'],
  simple: `Federation means trusting an identity that someone else issued: a company's sign-in system for people, or GitHub for a deployment pipeline. Instead of creating AWS users with keys, you let those identities exchange a signed token for temporary role credentials. Workloads running inside AWS (EC2, Lambda, ECS, EKS) get role credentials automatically, so code never holds access keys.`,
  analogy: {
    text: `A KiranaLoop warehouse accepts a delivery partner's own company badge instead of issuing its own card to every rider: the gate checks that the badge is genuine and from an approved company, then hands over a day pass. A forklift parked inside the warehouse does not need a badge at all; its key lives in its ignition and works only inside the building.`,
    limit: `A badge check at a gate is visual; federation checks a cryptographic signature and specific claims (which repository, which branch), so the trust rules must be written precisely or they trust far more than you meant.`
  },
  how: [
    `### Federation for people: SAML and OIDC
Two standards dominate:

- **SAML 2.0**: XML assertions from an enterprise identity provider (Microsoft Entra ID, Okta, ADFS). Common for workforce sign-in. AWS STS exchanges an assertion through \`AssumeRoleWithSAML\`.
- **OpenID Connect (OIDC)**: signed JSON Web Tokens (JWTs) built on OAuth 2.0. Used by modern providers and by CI/CD systems. STS exchanges a token through \`AssumeRoleWithWebIdentity\`.

In company accounts you rarely wire SAML into IAM by hand: **IAM Identity Center** connects to the corporate provider once and maps groups to permission sets in every account. In a single Free plan account, the course uses an IAM user with MFA instead (lesson 1.5).

### GitHub Actions to AWS without access keys
A pipeline that deploys KiranaLoop must not hold access keys in GitHub secrets: they never expire and leak easily. With OIDC:

1. In the AWS account, create an **IAM OIDC identity provider** for \`https://token.actions.githubusercontent.com\` with audience \`sts.amazonaws.com\`. (AWS now validates GitHub's certificates itself, so the thumbprint you are asked for is no longer used for this provider.)
2. Create the role \`kl-github-deploy\` whose **trust policy** trusts that provider and checks the token's claims: \`aud\` must be \`sts.amazonaws.com\` and \`sub\` must name the exact repository and branch.
3. In the workflow, grant \`permissions: id-token: write\` and use \`aws-actions/configure-aws-credentials\` with \`role-to-assume\`. The action requests a token from GitHub, calls \`AssumeRoleWithWebIdentity\`, and exports short-lived credentials for the job.

The **\`sub\` claim** is where security lives. For a push to main it is \`repo:purvammm/kiranaloop-platform:ref:refs/heads/main\`; for a job that uses a GitHub *environment* it is \`repo:purvammm/kiranaloop-platform:environment:production\`; for pull requests it is \`repo:purvammm/kiranaloop-platform:pull_request\`. Using \`StringLike\` with \`repo:purvammm/*\` would trust every repository of the owner, and a missing \`sub\` condition would trust **every GitHub repository in the world**. Because that mistake was common, IAM now refuses it: creating or updating a trust policy for GitHub's provider without a condition on \`token.actions.githubusercontent.com:sub\` (or \`:job_workflow_ref\`) fails with \`MalformedPolicyDocument\`. Only old, unchanged policies can still lack it.

**Check the format your repository uses.** These examples use GitHub's classic format, \`repo:OWNER/REPO:…\`. Repositories created after 15 July 2026, and repositories renamed or transferred since then, get an immutable format that adds the owner and repository IDs: \`repo:purvammm@<owner ID>/kiranaloop-platform@<repository ID>:ref:refs/heads/main\`. The IDs stop a deleted and re-created repository with the same name from inheriting your role. If you create \`kiranaloop-platform\` now, it uses the immutable format: read the IDs from \`gh api repos/purvammm/kiranaloop-platform --jq '.owner.id, .id'\` and put them in the \`sub\` value. {{lesson:m11-l5}} builds the full pipeline on this.`,
    { type: 'diagram', kind: 'sequence', id: 'm02-l4-d1', title: 'GitHub Actions OIDC to AWS',
      desc: 'A GitHub Actions job requests an OIDC token from GitHub\'s token service; the token is a signed JWT whose sub claim names the repository and branch and whose aud claim is sts.amazonaws.com. The job calls AWS STS AssumeRoleWithWebIdentity with the role ARN kl-github-deploy and the token. STS validates the token signature against the registered OIDC provider and checks the trust policy conditions on aud and sub. If they match, STS returns temporary credentials for up to an hour, and the job deploys with them.',
      actors: ['GitHub Actions job', 'GitHub OIDC token service', 'AWS STS', 'Role kl-github-deploy', 'AWS APIs'],
      steps: [
        { from: 0, to: 1, label: 'request token (id-token: write)' },
        { from: 1, to: 0, label: 'JWT: iss, aud=sts.amazonaws.com, sub=repo:…:ref:refs/heads/main', style: 'dashed' },
        { from: 0, to: 2, label: 'AssumeRoleWithWebIdentity(role ARN, token)' },
        { from: 2, to: 3, label: 'verify signature; trust policy checks aud and sub' },
        { from: 2, to: 0, label: 'temporary credentials', style: 'dashed' },
        { from: 0, to: 4, label: 'cdk deploy, aws s3 sync …' }
      ] },
    `### Workload identity inside AWS
Code running on AWS gets role credentials from the platform, rotated automatically:

| Where the code runs | How it gets credentials | Trusted service principal |
|---|---|---|
| EC2 instance | An **instance profile** wraps a role; the SDK reads credentials from the instance metadata service (IMDSv2) | \`ec2.amazonaws.com\` |
| Lambda function | The **execution role**; credentials arrive as environment variables in the execution environment | \`lambda.amazonaws.com\` |
| ECS task | The **task role** for your code (and a separate *task execution role* for ECS to pull images and write logs) | \`ecs-tasks.amazonaws.com\` |
| EKS pod | **EKS Pod Identity** associates a role with a Kubernetes service account (IRSA with OIDC is the older option) | \`pods.eks.amazonaws.com\` |
| On-premises server | **IAM Roles Anywhere** exchanges an X.509 certificate from your certificate authority for role credentials | \`rolesanywhere.amazonaws.com\` |

The AWS SDK for Java 2.x finds these automatically through its **default credentials provider chain** (environment variables, system properties, web identity token file, shared config and SSO, container credentials, instance metadata). Your code calls \`DynamoDbClient.create()\` and never mentions a key.`,
    { type: 'code', lang: 'json', caption: 'Trust policy for kl-github-deploy (one repository, main branch only)', code: `{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Federated": "arn:aws:iam::111122223333:oidc-provider/token.actions.githubusercontent.com" },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": {
        "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
        "token.actions.githubusercontent.com:sub": "repo:purvammm/kiranaloop-platform:ref:refs/heads/main"
      }
    }
  }]
}`, illustrative: 'Shown for reading; it is checked for the dangerous patterns in the worked example below and created for real in the Module 2 lab.' }
  ],
  examples: [
    {
      title: 'Check OIDC trust policies for dangerous conditions',
      intro: `A small reviewer script reads trust policies and flags the three classic mistakes: no \`sub\` condition, a wildcard repository, and a missing audience check. It runs on three sample policies, including the one above.`,
      tabs: [
        { label: 'Python', lang: 'python', code: `import json

GOOD = {"StringEquals": {"token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
                         "token.actions.githubusercontent.com:sub": "repo:purvammm/kiranaloop-platform:ref:refs/heads/main"}}
WILDCARD = {"StringEquals": {"token.actions.githubusercontent.com:aud": "sts.amazonaws.com"},
            "StringLike": {"token.actions.githubusercontent.com:sub": "repo:purvammm/*"}}
NO_SUB = {"StringEquals": {"token.actions.githubusercontent.com:aud": "sts.amazonaws.com"}}

def review(name, condition):
    keys = {op: block for op, block in condition.items()}
    sub = [(op, v) for op, block in keys.items() for k, v in block.items() if k.endswith(":sub")]
    aud = [v for block in keys.values() for k, v in block.items() if k.endswith(":aud")]
    issues = []
    if not aud:
        issues.append("no aud check")
    if not sub:
        issues.append("no sub condition: ANY GitHub repository can assume this role")
    for op, v in sub:
        vals = v if isinstance(v, list) else [v]
        if any("*" in x for x in vals):
            issues.append(f"wildcard sub ({op} {vals}): trusts more than one repo or branch")
    print(f"{name:<9} {'OK' if not issues else 'RISK: ' + '; '.join(issues)}")

for name, cond in [("good", GOOD), ("wildcard", WILDCARD), ("no-sub", NO_SUB)]:
    review(name, cond)`, run: { id: 'm02-l4-oidc-review', env: 'python' } }
      ],
      after: `Do not rely on anyone else to catch these patterns: review trust policies in pull requests like any other code, and run IAM Access Analyzer (lesson 2.5), which reports roles that can be assumed from outside your account or organisation.`
    },
    {
      title: 'Register the OIDC provider and the deploy role',
      intro: `These are the two control-plane calls you make once per account. Against AWS Emulator they show the ARNs you will reference in the workflow.`,
      tabs: [
        { label: 'github-trust.json', lang: 'json', file: 'github-trust.json', code: `{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Federated": "arn:aws:iam::000000000000:oidc-provider/token.actions.githubusercontent.com" },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": { "StringEquals": {
      "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
      "token.actions.githubusercontent.com:sub": "repo:purvammm/kiranaloop-platform:ref:refs/heads/main" } }
  }]
}` },
        { label: 'AWS CLI', lang: 'bash', code: `aws iam create-open-id-connect-provider \\
  --url https://token.actions.githubusercontent.com \\
  --client-id-list sts.amazonaws.com --query OpenIDConnectProviderArn --output text
aws iam create-role --role-name kl-github-deploy \\
  --assume-role-policy-document file://github-trust.json \\
  --max-session-duration 3600 --query Role.Arn --output text
aws iam get-role --role-name kl-github-deploy \\
  --query 'Role.AssumeRolePolicyDocument.Statement[0].Condition'`, run: { id: 'm02-l4-provider', env: 'emulator', transcript: true } }
      ],
      after: `In the workflow you reference only the role ARN; no secret is stored in GitHub. Module 11 adds environments and approvals so that the production deploy role trusts \`environment:production\` instead of a branch.`
    },
    {
      title: 'The workflow side',
      intro: `This is the job configuration that requests the token and assumes the role. It runs only on GitHub.`,
      tabs: [
        { label: '.github/workflows/deploy.yml', lang: 'yaml', code: `name: deploy
on:
  push:
    branches: [main]
permissions:
  id-token: write   # allow the job to request an OIDC token
  contents: read
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: aws-actions/configure-aws-credentials@v6
        with:
          role-to-assume: arn:aws:iam::111122223333:role/kl-github-deploy
          aws-region: ap-south-1
      - run: aws sts get-caller-identity`, illustrative: 'Runs only inside GitHub Actions; the build sandbox cannot run GitHub workflows. Check the latest major versions of the two actions before you copy it.' }
      ],
      after: `The \`get-caller-identity\` step prints an assumed-role ARN for kl-github-deploy, which also appears in CloudTrail with the session name GitHub chose, so every deploy is traceable to a workflow run.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `An old trust policy for a GitHub deploy role, created before IAM began checking these policies and never changed since, checks only \`aud = sts.amazonaws.com\`. Who can assume the role?`, options: [
      { text: 'Any GitHub Actions workflow in any repository, because every GitHub token has that audience', correct: true, why: 'The audience proves the token was minted for AWS STS, not which repository asked. The sub condition is what limits the repository and branch.' },
      { text: 'Only workflows in Purvam\'s repositories', correct: false, why: 'Nothing in the policy mentions the owner or repository.' },
      { text: 'Nobody, because the policy is incomplete', correct: false, why: 'The old policy still works, and it is dangerously broad. IAM would reject it today if you created or changed it (MalformedPolicyDocument), but it does not fix policies that already exist: find and fix them yourself.' }
    ] },
    { type: 'fill', prompt: `Write the sub claim value that allows only pushes to the main branch of purvammm/kiranaloop-platform: repo:___:ref:refs/heads/___`, answers: [['purvammm/kiranaloop-platform'], ['main']], explain: 'The full value is repo:purvammm/kiranaloop-platform:ref:refs/heads/main; use StringEquals, not StringLike.' },
    { type: 'widget', widget: 'iam-eval', preset: 'oidc-trust', prompt: `Run the preset for a token from the main branch and then for a token from a feature branch. Which condition decides?`, model: 'The StringEquals condition on token.actions.githubusercontent.com:sub matches only refs/heads/main; the feature-branch token does not match, so AssumeRoleWithWebIdentity is denied.' },
    { type: 'mcq', prompt: `KiranaLoop's catalogue service on EC2 needs to read from S3. What is the right way to give it credentials?`, options: [
      { text: 'Attach an instance profile with a role that allows the needed S3 actions; the SDK reads credentials from IMDSv2', correct: true, why: 'Instance profiles deliver rotating role credentials with no keys on disk.' },
      { text: 'Create an IAM user and put its access keys in an environment variable on the instance', correct: false, why: 'Long-term keys on servers leak and never expire.' },
      { text: 'Store the root user\'s keys in Parameter Store', correct: false, why: 'Root keys should never exist.' }
    ] }
  ],
  mistakes: [
    { mistake: `Storing AWS access keys as GitHub repository secrets for deployments.`, fix: `Use GitHub OIDC with a role whose trust policy pins aud and sub; delete the keys.` },
    { mistake: `Using StringLike with repo:owner/* or omitting the sub condition.`, fix: `Pin the exact repository and branch (or environment) with StringEquals; add one statement per allowed sub value if you need several.` },
    { mistake: `Giving the ECS task execution role the permissions the application needs.`, fix: `The execution role is for ECS (pull images, write logs, read secrets for injection). Application permissions go in the task role.` },
    { mistake: `Leaving IMDSv1 enabled on instances.`, fix: `Require IMDSv2 (session tokens) so server-side request forgery cannot easily read instance role credentials (Module 5).` },
    { mistake: `Hard-coding credentials in Java code "just for testing".`, fix: `Use the SDK's default credentials provider chain; locally, \`aws login\` gives the SDK temporary credentials too.` }
  ],
  production: [
    `In product companies, every pipeline uses OIDC federation (GitHub Actions, GitLab CI, Bitbucket and others support it), usually with separate roles per environment: a plan or diff role that pull requests can assume with read-only permissions, and a deploy role that only the protected main branch or the production environment can assume. Role permissions are scoped to what the pipeline deploys, often the CDK bootstrap roles only.

Security teams also watch for credential exposure: AWS monitors public GitHub for leaked keys, but internal tools such as secret scanning in pull requests catch them earlier. For workloads, the rule is simple and auditable: no access keys anywhere in application configuration. If a third-party tool truly needs keys, they live in Secrets Manager with rotation, and the user is limited by a permissions boundary.`
  ],
  deeper: [
    `### What is inside the GitHub token
The JWT includes \`iss\` (https://token.actions.githubusercontent.com), \`aud\`, \`sub\`, and many more claims such as \`repository\`, \`ref\`, \`workflow\`, \`environment\` and \`job_workflow_ref\`. IAM can condition on \`aud\`, \`sub\`, and a few others mapped as condition keys. GitHub also lets an organisation customise the \`sub\` claim format (for example to include the workflow file), which makes very precise trust policies possible.

### Pod Identity vs IRSA
IRSA (IAM roles for service accounts) uses an OIDC provider per EKS cluster and annotations on service accounts. EKS Pod Identity is the newer approach: an EKS add-on and an association API, no per-cluster OIDC provider in IAM, and roles that can be reused across clusters. New clusters should prefer Pod Identity; you will meet it again in Module 10.

### The credentials provider chain order
The Java SDK v2 default chain checks, in order: Java system properties, environment variables, the web identity token file (used by EKS and other OIDC setups), the shared credentials and config files (including SSO and login sessions), the ECS container credentials endpoint, and the EC2 instance metadata service. If code picks up the wrong identity, \`aws sts get-caller-identity\` (or the SDK equivalent) in the same environment shows which link of the chain won.`
  ],
  interview: {
    answer: `CI pipelines should use OIDC federation, not access keys. GitHub issues each job a signed token; the workflow exchanges it with STS AssumeRoleWithWebIdentity for a role whose trust policy checks the audience and pins the sub claim to one repository and branch or environment. The credentials expire within an hour, nothing secret is stored in GitHub, and CloudTrail shows each deploy as a session of that role. Keys, by contrast, never expire, leak through logs and forks, and need manual rotation. The same principle applies inside AWS: EC2 instance profiles, Lambda execution roles, ECS task roles and EKS Pod Identity give workloads rotating credentials, so code never holds keys.`,
    followups: [
      { q: 'What is the most dangerous mistake in a GitHub OIDC trust policy?', a: 'Missing or wildcard sub conditions: the role can then be assumed by other repositories, potentially any repository on GitHub.' },
      { q: 'How does an ECS task get credentials, and which role is which?', a: 'The task role gives the application its permissions through the container credentials endpoint; the task execution role is used by ECS itself to pull images, write logs and fetch injected secrets.' }
    ]
  },
  recall: {
    line: 'People federate through SAML or OIDC (Identity Center in organisations); pipelines use OIDC with pinned sub; workloads use roles from the platform.',
    cards: [
      { front: 'Which STS API do SAML and OIDC use?', back: 'AssumeRoleWithSAML for SAML assertions; AssumeRoleWithWebIdentity for OIDC tokens (such as GitHub Actions).' },
      { front: 'Two conditions every GitHub OIDC trust policy needs', back: 'token.actions.githubusercontent.com:aud = sts.amazonaws.com and :sub pinned to the repository and branch or environment (StringEquals).' },
      { front: 'Task role vs task execution role (ECS)', back: 'Task role: the application\'s permissions. Execution role: ECS pulling images, writing logs, fetching secrets.' },
      { front: 'How does code on EC2 get credentials?', back: 'From an instance profile role through the instance metadata service (IMDSv2); the SDK\'s default chain finds them.' }
    ]
  },
  quick: [
    { id: 'm02-l4-q1', type: 'single', stem: 'Which GitHub workflow permission is required for OIDC to AWS?', options: [
      { text: 'id-token: write', correct: true, why: 'It allows the job to request an OIDC token from GitHub.' },
      { text: 'secrets: read', correct: false, why: 'OIDC needs no stored secrets.' },
      { text: 'actions: write', correct: false, why: 'That controls workflow management, not identity tokens.' }
    ] },
    { id: 'm02-l4-q2', type: 'multi', stem: 'Which give a workload temporary, automatically rotated AWS credentials? Choose three.', options: [
      { text: 'An EC2 instance profile', correct: true, why: 'Role credentials through IMDS.' },
      { text: 'A Lambda execution role', correct: true, why: 'Role credentials in the execution environment.' },
      { text: 'EKS Pod Identity', correct: true, why: 'Role credentials for pods through the Pod Identity agent.' },
      { text: 'An IAM user\'s access keys in an environment variable', correct: false, why: 'Long-term keys do not rotate on their own.' }
    ] },
    { id: 'm02-l4-q3', type: 'short', stem: 'Which AWS service lets an on-premises server exchange an X.509 certificate for IAM role credentials?', accept: ['IAM Roles Anywhere', 'Roles Anywhere', 'AWS IAM Roles Anywhere'], explain: 'IAM Roles Anywhere trusts your certificate authority and issues temporary role credentials to workloads outside AWS.' }
  ],
  refs: [
    { title: 'Create an OpenID Connect (OIDC) identity provider in IAM', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_create_oidc.html' },
    { title: 'Configuring OpenID Connect in Amazon Web Services (GitHub Docs)', url: 'https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws' },
    { title: 'Using an IAM role to grant permissions to applications running on EC2 instances', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_switch-role-ec2.html' }
  ]
}]);
