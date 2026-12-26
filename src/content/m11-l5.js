/* Lesson 11.5: delivery pipelines with GitHub Actions and OIDC. Three workflows (pull request checks,
   deploy on merge behind an environment approval, a scheduled drift check), two OIDC roles that build on
   kl-github-deploy from Module 2 (environment sub, ref claim, immutable sub format), actionlint, a trust-policy
   evaluation in Python, a cdk drift rehearsal in AWS Emulator, and a short comparison with Terraform.
   The workflow files are lesson content only: they are written to the run's working directory, never to .github/ here. */
COURSE.addLessons('m11', [{
  id: 'm11-l5',
  num: '11.5',
  title: 'Delivery pipelines with GitHub Actions and OIDC',
  minutes: 60,
  label: 'High priority',
  prereqs: ['m11-l4', 'm02-l4'],
  exam: ['2.2', '1.1'],
  simple: `A delivery pipeline is a set of automatic jobs that test every proposed change and deploy the approved ones, so nobody deploys from a laptop. GitHub Actions runs the jobs; instead of stored AWS keys, each job shows a short-lived token from GitHub and receives temporary credentials for one role, chosen by who it is. The production deploy waits until a named person approves it, and a daily job checks that nobody changed the stacks by hand.`,
  analogy: {
    text: `A KiranaLoop distributor's dispatch desk works the same way. Any clerk may draft a delivery plan, and the desk checks it against the rules (pull request checks). A plan becomes a dispatch only when the shift manager signs it at the gate (the environment approval), and the gate guard hands the truck keys only to a driver who carries that signed plan from that depot (the role's trust policy). Every morning someone walks the yard and compares the trucks with the register (the drift check).`,
    limit: `A guard can be talked round; a trust policy cannot. It compares exact claims in a signed token, so one wrong digit in a repository ID locks out your own pipeline as firmly as a stranger.`
  },
  how: [
    `### Three workflows
{{lesson:m11-l4}} built the checks; a pipeline decides when each runs and with which credentials. KiranaLoop uses three {{term:GitHub Actions}} workflows in \`purvammm/kiranaloop-platform\`:`,
    { type: 'table', caption: 'The KiranaLoop delivery pipeline', head: ['Workflow', 'Runs on', 'Jobs', 'AWS access'], rows: [
      ['`pr.yml`', 'every pull request to `main`', '`verify`: unit tests, snapshot and cdk-nag, `cdk synth`; `diff`: `cdk diff --method=template --fail-on destructive` into the run summary', 'none for `verify`; the read-only role for `diff` (never for forks)'],
      ['`deploy.yml`', 'every push to `main` (a merged pull request)', '`build`: test and synthesise once, upload `cdk.out`; `diff`: show what will change; `deploy`: waits for approval in the `production` environment, then deploys that same `cdk.out`', 'read-only role, then the deploy role after approval'],
      ['`drift.yml`', 'weekdays at 06:00 IST, or by hand', '`cdk drift --fail`', 'the read-only role']
    ] },
    `### Two roles, chosen by the token's claims
{{lesson:m02-l4}} showed the mechanism: a job with \`permissions: id-token: write\` asks GitHub for a signed {{term:OIDC}} token, and \`aws-actions/configure-aws-credentials\` exchanges it with {{term:AWS STS}} (\`AssumeRoleWithWebIdentity\`) for credentials that last an hour. The role's {{term:trust policy}} decides which tokens it accepts. Module 2's \`kl-github-deploy\` trusted the \`sub\` claim \`repo:purvammm/kiranaloop-platform:ref:refs/heads/main\`. Three things change now.

1. **Environment jobs carry a different \`sub\`.** When a job names \`environment: production\`, its \`sub\` ends in \`:environment:production\` and no longer mentions the branch. So the deploy role trusts the environment and also checks the token's \`ref\` claim (\`refs/heads/main\`), a condition key STS has accepted for GitHub since February 2026.
2. **New repositories use immutable IDs.** For repositories created after 15 July 2026, which includes \`kiranaloop-platform\`, GitHub writes \`repo:purvammm@<owner ID>/kiranaloop-platform@<repository ID>:…\`. A trust policy in the old name-only form, like Module 2's, then fails with \`Not authorized to perform sts:AssumeRoleWithWebIdentity\`. The numbers never change, so nobody can inherit your role by recreating a deleted repository under the same name. \`gh api repos/purvammm/kiranaloop-platform --jq '.owner.id, .id'\` prints them.
3. **A second, read-only role** serves pull requests, the merge-time diff and the drift check, so code that nobody has approved never holds deploy credentials.

IAM itself now refuses to create or update a trust policy for GitHub's provider unless it checks \`sub\` (or \`job_workflow_ref\`) with a value that is more than a wildcard. The thumbprint you were once asked for is ignored: AWS verifies GitHub's certificate with its own trusted root authorities.`,
    { type: 'table', caption: 'The two OIDC roles (both also require aud = sts.amazonaws.com)', head: ['Role', 'Trusted token claims', 'Permission policy', 'Used by'], rows: [
      ['`kl-github-readonly` (new)', '`sub` is `…:pull_request` or `…:ref:refs/heads/main`', '`sts:AssumeRole` on `cdk-hnb659fds-lookup-role-<account>-ap-south-1` only. That {{term:CDK bootstrapping}} role has ReadOnlyAccess with `kms:Decrypt` denied', 'pull request diff, merge-time diff, drift check'],
      ['`kl-github-deploy` (the {{term:OIDC deploy role}} from Module 2)', '`sub` is `…:environment:production` and `ref` is `refs/heads/main`', 'unchanged: `sts:AssumeRole` on `cdk-hnb659fds-*`, the CDK bootstrap roles, and nothing else', 'the deploy job, after approval']
    ] },
    { type: 'diagram', id: 'm11-l5-d1', title: 'Which job reaches which role', desc: 'On the left, three kinds of GitHub Actions job in purvammm/kiranaloop-platform: the pull request diff job, whose token subject ends in pull_request; the merge-time diff and the scheduled drift check, whose subject ends in ref:refs/heads/main; and the deploy job, whose subject ends in environment:production after a reviewer approves. Each sends its OIDC token to AWS STS. STS issues credentials for kl-github-readonly only when the subject is pull_request or main, and for kl-github-deploy only when the subject is the production environment and the ref claim is refs/heads/main. The read-only role can only assume the CDK lookup role, which reads deployed templates and detects drift in the KiranaLoop stacks. The deploy role can only assume the CDK bootstrap roles; the CDK deploy role creates and executes change sets, and CloudFormation creates the resources through its execution role.', w: 5, h: 3,
      groups: [
        { label: 'GitHub: purvammm/kiranaloop-platform', from: [0, 0], to: [0, 2], kind: 'boundary' },
        { label: 'AWS account · ap-south-1', from: [1, 0], to: [4, 2], kind: 'account' }
      ],
      nodes: [
        { id: 'pr', label: 'Pull request diff', sub: 'sub …:pull_request', icon: 'pipeline', at: [0, 0] },
        { id: 'main', label: 'Merge diff, drift check', sub: 'sub …:ref:refs/heads/main', icon: 'pipeline', at: [0, 1] },
        { id: 'dep', label: 'Deploy job', sub: 'environment production, approved', icon: 'pipeline', at: [0, 2], tone: 'accent' },
        { id: 'sts', label: 'AWS STS', sub: 'AssumeRoleWithWebIdentity', icon: 'key', at: [1, 1] },
        { id: 'ro', label: 'kl-github-readonly', sub: 'trusts pull_request or main', icon: 'lock', at: [2, 0] },
        { id: 'dr', label: 'kl-github-deploy', sub: 'trusts production on main', icon: 'lock', at: [2, 2], tone: 'accent' },
        { id: 'look', label: 'CDK lookup role', sub: 'ReadOnlyAccess, no kms:Decrypt', icon: 'key', at: [3, 0] },
        { id: 'cdkdep', label: 'CDK deploy role', sub: 'creates change sets', icon: 'key', at: [3, 2] },
        { id: 'stacks', label: 'KiranaLoop stacks', sub: 'KlNetwork, KlData, KlApi, KlAsync', icon: 'box', at: [4, 1] },
        { id: 'cfn', label: 'CloudFormation', sub: 'execution role creates resources', icon: 'workflow', at: [4, 2] }
      ],
      edges: [
        { from: 'pr', to: 'sts', label: 'token' }, { from: 'main', to: 'sts', label: 'token' }, { from: 'dep', to: 'sts', label: 'token' },
        { from: 'sts', to: 'ro', style: 'dashed' }, { from: 'sts', to: 'dr', style: 'dashed' },
        { from: 'ro', to: 'look', label: 'AssumeRole' }, { from: 'dr', to: 'cdkdep', label: 'AssumeRole' },
        { from: 'look', to: 'stacks', label: 'read, detect drift', style: 'dotted' },
        { from: 'cdkdep', to: 'cfn', label: 'change set' }, { from: 'cfn', to: 'stacks', label: 'create, update' }
      ] },
    `The deploy role itself cannot create anything: the CDK CLI uses it only to assume the bootstrap roles, and CloudFormation creates resources through the execution role. Bootstrapping with \`--cloudformation-execution-policies\` set to a policy narrower than AdministratorAccess limits what any deploy can create ({{lesson:m11-l2}}).

### The production environment and its approval
A **GitHub environment** named \`production\` (repository Settings, Environments) holds the deployment protection rules:

- **Required reviewers**: up to six people or teams, and one approval releases the job. Purvam adds himself. Leave "Prevent self-review" off in a one-person project, or nobody could approve; turn it on in a team.
- **Deployment branches and tags**: selected branches, \`main\` only. This and the role's \`ref\` condition are two independent locks.
- Optional: a wait timer, and no administrator bypass.

A job that references the environment does not start, and so receives no token, until a reviewer approves it. The reviewer reads the \`diff\` job's summary first; that is why \`deploy.yml\` runs a diff job before the deploy job. On GitHub Free, Pro and Team, required reviewers and wait timers work only in **public** repositories. \`kiranaloop-platform\` is a portfolio project and holds no secrets, because OIDC needs none, so make it public.

### Pull requests: test, synth and diff every change
Pull requests from forks get no OIDC token: GitHub turns their write permissions, including \`id-token: write\`, into read. \`pr.yml\` therefore skips the diff job for forks instead of failing. Never combine \`pull_request_target\`, which runs with the base repository's privileges, with a checkout of the pull request's code. The diff job fails on destructive changes; for a deliberate replacement the author adds the label \`allow-destructive\`, which re-runs the check with \`--fail-on never\`.

Each \`uses:\` is pinned to a full commit SHA with the version in a comment, because a tag such as \`v7\` can be moved to different code. Every SHA in this lesson was read from the action's own repository on 26 December 2026.

### Deploy on merge
\`deploy.yml\` synthesises once in \`build\`, uploads \`cdk.out\` as an artifact, and the deploy job runs \`cdk deploy --app cdk.out --all --require-approval never\` on exactly that assembly: what was tested and diffed is what is deployed, and the deploy job needs no Java. \`--require-approval never\` is safe here only because the person approved at the environment gate. \`allowed-account-ids\` makes \`configure-aws-credentials\` fail if the role belongs to another account, and \`concurrency: deploy-production\` lets only one deploy run at a time. If a deploy fails, CloudFormation rolls the stack back; you fix forward with a new pull request.

### Drift checks
Drift means someone changed a resource outside CloudFormation ({{term:drift detection}}, {{lesson:m11-l1}}). \`drift.yml\` runs \`cdk drift --fail\` on a schedule with the read-only role, because ReadOnlyAccess includes the \`cloudformation:Detect*\` actions and the reads that drift detection needs. When it fails, find the change in CloudTrail, then either put it into code with a pull request or let the next deploy put the template value back (\`cdk deploy --revert-drift\` uses a drift-aware {{term:change set}}). Drift detection compares only properties the template sets explicitly.

### CloudFormation and CDK compared with Terraform
Many teams, and many interviewers, use Terraform. The difference that matters most is where the state lives.`,
    { type: 'table', caption: 'A short comparison (Terraform depth belongs to the DevOps course in this series)', head: ['', 'CloudFormation and CDK', 'Terraform or OpenTofu'], rows: [
      ['State', 'kept by the CloudFormation service, per stack', 'a state file you store, lock and protect (for example in S3 with `use_lockfile`); it can contain secrets'],
      ['Preview', 'change sets and `cdk diff`', '`terraform plan`'],
      ['Reach', 'AWS resource types, plus registry extensions', 'providers for AWS, Azure, Google Cloud, GitHub and hundreds more'],
      ['Failed deploy', 'the stack rolls back automatically', 'stops where it failed; you fix forward'],
      ['Licence and cost', 'no extra charge for `AWS::*` resource types; the CDK is Apache-2.0', 'Terraform 1.6 and later: Business Source License 1.1 (IBM); OpenTofu: the MPL 2.0 fork, a CNCF Sandbox project']
    ] },
    `The CDK's idea of code-defined infrastructure exists for Terraform too, but CDK for Terraform was archived on 10 December 2025, so Terraform configurations are written in HCL. For KiranaLoop, an AWS-only platform built by Java developers, the CDK keeps state management out of the team's hands; a multi-cloud estate is where Terraform's providers win.`
  ],
  examples: [
    {
      title: 'The three workflows, checked with actionlint',
      intro: `These files belong in \`.github/workflows/\` of \`kiranaloop-platform\`. Create the \`production\` environment, and the repository variables \`KL_READONLY_ROLE_ARN\`, \`KL_DEPLOY_ROLE_ARN\` and \`KL_ACCOUNT_ID\` (role ARNs are not secrets), before the first run. GitHub Actions cannot run in the build sandbox, so the files were checked with **actionlint**, an open-source linter for workflow files that also runs shellcheck on every \`run:\` script when shellcheck is installed. Running it is optional; it catches mistakes before GitHub does.`,
      tabs: [
        { label: 'pr.yml', lang: 'yaml', file: '.github/workflows/pr.yml', code: `# Every pull request to main: unit tests, cdk-nag (during synth) and a read-only cdk diff.
name: pr-checks
on:
  pull_request:
    branches: [main]
    types: [opened, synchronize, reopened, labeled, unlabeled]
permissions:
  contents: read
concurrency:
  group: pr-\${{ github.event.pull_request.number }}
  cancel-in-progress: true
env:
  AWS_REGION: ap-south-1
  CDK_CLI_VERSION: 2.1152.0
jobs:
  verify:
    name: Unit tests, cdk-nag and synth
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: actions/setup-java@d1374f8ac74474200d16ef8ecee22c7ae7a51880 # v6.3.0
        with:
          distribution: corretto
          java-version: '25'
          cache: maven
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: '26'
      - run: npm install --global "aws-cdk@\${CDK_CLI_VERSION}"
      - name: Unit tests (assertions, snapshot, cdk-nag)
        run: mvn -B -q test
      - name: Synthesise every stack (cdk-nag runs here too)
        run: cdk synth --all -q
  diff:
    name: cdk diff against the deployed stacks
    needs: verify
    # Forks get no OIDC token, so skip the job for them instead of failing.
    if: github.event.pull_request.head.repo.full_name == github.repository
    runs-on: ubuntu-latest
    timeout-minutes: 15
    permissions:
      contents: read
      id-token: write
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: actions/setup-java@d1374f8ac74474200d16ef8ecee22c7ae7a51880 # v6.3.0
        with:
          distribution: corretto
          java-version: '25'
          cache: maven
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: '26'
      - run: npm install --global "aws-cdk@\${CDK_CLI_VERSION}"
      - uses: aws-actions/configure-aws-credentials@789683517d297d8e6dae7a179e3ab5483a61a739 # v6.3.3
        with:
          role-to-assume: \${{ vars.KL_READONLY_ROLE_ARN }}
          aws-region: \${{ env.AWS_REGION }}
          role-session-name: pr-\${{ github.event.pull_request.number }}-diff
      - name: cdk diff (template method, lookup role only)
        shell: bash
        env:
          FAIL_ON: \${{ contains(github.event.pull_request.labels.*.name, 'allow-destructive') && 'never' || 'destructive' }}
        run: |
          set +e
          cdk diff --all --method=template --fail-on "$FAIL_ON" > diff.txt 2>&1
          status=$?
          set -e
          { echo "### cdk diff (fail-on $FAIL_ON, exit $status)"; echo '\`\`\`text'; cat diff.txt; echo '\`\`\`'; } >> "$GITHUB_STEP_SUMMARY"
          exit "$status"
      - uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2
        if: always()
        with:
          name: cdk-diff
          path: diff.txt
          retention-days: 14` },
        { label: 'deploy.yml', lang: 'yaml', file: '.github/workflows/deploy.yml', code: `# Every push to main: test and synthesise once, show the diff, wait for approval, deploy that assembly.
name: deploy
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
concurrency:
  group: deploy-production
  cancel-in-progress: false
env:
  AWS_REGION: ap-south-1
  CDK_CLI_VERSION: 2.1152.0
jobs:
  build:
    name: Test and synthesise once
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: actions/setup-java@d1374f8ac74474200d16ef8ecee22c7ae7a51880 # v6.3.0
        with:
          distribution: corretto
          java-version: '25'
          cache: maven
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: '26'
      - run: npm install --global "aws-cdk@\${CDK_CLI_VERSION}"
      - run: mvn -B -q test
      - run: cdk synth --all -q
      - uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2
        with:
          name: cloud-assembly
          path: cdk.out
          retention-days: 14
  diff:
    name: What this deploy will change
    needs: build
    runs-on: ubuntu-latest
    timeout-minutes: 10
    permissions:
      contents: read
      id-token: write
    steps:
      - uses: actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333 # v8.0.2
        with:
          name: cloud-assembly
          path: cdk.out
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: '26'
      - run: npm install --global "aws-cdk@\${CDK_CLI_VERSION}"
      - uses: aws-actions/configure-aws-credentials@789683517d297d8e6dae7a179e3ab5483a61a739 # v6.3.3
        with:
          role-to-assume: \${{ vars.KL_READONLY_ROLE_ARN }}
          aws-region: \${{ env.AWS_REGION }}
      - name: Write the diff to the run summary for the reviewer
        shell: bash
        run: |
          cdk diff --app cdk.out --all --method=template > diff.txt 2>&1
          { echo '### Changes waiting for approval'; echo '\`\`\`text'; cat diff.txt; echo '\`\`\`'; } >> "$GITHUB_STEP_SUMMARY"
  deploy:
    name: Deploy to production
    needs: diff
    runs-on: ubuntu-latest
    timeout-minutes: 45
    environment: production
    permissions:
      contents: read
      id-token: write
    steps:
      - uses: actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333 # v8.0.2
        with:
          name: cloud-assembly
          path: cdk.out
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: '26'
      - run: npm install --global "aws-cdk@\${CDK_CLI_VERSION}"
      - uses: aws-actions/configure-aws-credentials@789683517d297d8e6dae7a179e3ab5483a61a739 # v6.3.3
        with:
          role-to-assume: \${{ vars.KL_DEPLOY_ROLE_ARN }}
          aws-region: \${{ env.AWS_REGION }}
          allowed-account-ids: \${{ vars.KL_ACCOUNT_ID }}
          role-session-name: deploy-\${{ github.run_id }}
      - name: Deploy the cloud assembly that was tested and reviewed
        run: cdk deploy --app cdk.out --all --require-approval never --progress events` },
        { label: 'drift.yml', lang: 'yaml', file: '.github/workflows/drift.yml', code: `# Weekdays at 06:00 IST (00:30 UTC): fail if anything was changed outside CloudFormation.
name: drift-check
on:
  schedule:
    - cron: '30 0 * * 1-5'
  workflow_dispatch:
permissions:
  contents: read
  id-token: write
env:
  AWS_REGION: ap-south-1
  CDK_CLI_VERSION: 2.1152.0
jobs:
  drift:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: actions/setup-java@d1374f8ac74474200d16ef8ecee22c7ae7a51880 # v6.3.0
        with:
          distribution: corretto
          java-version: '25'
          cache: maven
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: '26'
      - run: npm install --global "aws-cdk@\${CDK_CLI_VERSION}"
      - uses: aws-actions/configure-aws-credentials@789683517d297d8e6dae7a179e3ab5483a61a739 # v6.3.3
        with:
          role-to-assume: \${{ vars.KL_READONLY_ROLE_ARN }}
          aws-region: \${{ env.AWS_REGION }}
      - name: Detect drift in every KiranaLoop stack
        run: cdk drift --fail` },
        { label: 'Optional check: actionlint', lang: 'bash', code: `# Download actionlint from its official releases and verify the checksum before running it
V=1.7.12
curl -sSLO "https://github.com/rhysd/actionlint/releases/download/v$V/actionlint_\${V}_linux_amd64.tar.gz"
curl -sSLO "https://github.com/rhysd/actionlint/releases/download/v$V/actionlint_\${V}_checksums.txt"
grep linux_amd64.tar.gz "actionlint_\${V}_checksums.txt" | sha256sum -c -
tar xzf "actionlint_\${V}_linux_amd64.tar.gz" actionlint
./actionlint -version | head -1
./actionlint -no-color .github/workflows/pr.yml .github/workflows/deploy.yml .github/workflows/drift.yml && echo "actionlint: no problems in 3 workflows"
# A classic mistake: id-token: read instead of write
sed 's/  id-token: write/  id-token: read/' .github/workflows/drift.yml > broken.yml
./actionlint -no-color broken.yml`, run: { id: 'm11-l5-actionlint', env: 'bash', transcript: true, expectExit: 'nonzero', timeout: 300 } }
      ],
      after: `What to notice:

- The download was checked against the release's published SHA-256 checksum before it ran; do the same for any binary you fetch in a pipeline.
- All three workflows passed, including shellcheck's pass over every \`run:\` script (shellcheck is installed in the build sandbox; without it actionlint skips that part). The last command exits 1 on purpose: \`id-token\` accepts only \`write\` or \`none\`, and with \`read\` the job could never request a token.
- Only the \`diff\` and \`deploy\` jobs ask for \`id-token: write\`; \`verify\` and \`build\` run without any AWS access.
- actionlint checks syntax, expressions and shell scripts. It cannot know whether \`vars.KL_DEPLOY_ROLE_ARN\` exists or whether the trust policy matches; the next example looks at the trust policies.`
    },
    {
      title: 'Which job can assume which role?',
      intro: `The two trust policies from the table, with example IDs for the repository (print yours with \`gh api\`). The Python program is a small model of how IAM evaluates \`StringEquals\` conditions on token claims, not IAM itself: it checks six jobs against both roles and against Module 2's trust conditions. Confirm real cases with the IAM policy simulator or the policy evaluator widget in the try-it below.`,
      tabs: [
        { label: 'trust-readonly.json', lang: 'json', file: 'trust-readonly.json', code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PullRequestsAndMainReadOnly",
      "Effect": "Allow",
      "Principal": { "Federated": "arn:aws:iam::111122223333:oidc-provider/token.actions.githubusercontent.com" },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          "token.actions.githubusercontent.com:sub": [
            "repo:purvammm@91234567/kiranaloop-platform@1123456789:pull_request",
            "repo:purvammm@91234567/kiranaloop-platform@1123456789:ref:refs/heads/main"
          ]
        }
      }
    }
  ]
}` },
        { label: 'trust-deploy.json', lang: 'json', file: 'trust-deploy.json', code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ProductionEnvironmentOnMainOnly",
      "Effect": "Allow",
      "Principal": { "Federated": "arn:aws:iam::111122223333:oidc-provider/token.actions.githubusercontent.com" },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          "token.actions.githubusercontent.com:sub": "repo:purvammm@91234567/kiranaloop-platform@1123456789:environment:production",
          "token.actions.githubusercontent.com:ref": "refs/heads/main"
        }
      }
    }
  ]
}` },
        { label: 'Python', lang: 'python', code: `"""Which GitHub Actions job can assume which role? A model of IAM StringEquals checks on OIDC claims."""
import json

PREFIX = "repo:purvammm@91234567/kiranaloop-platform@1123456789"   # example owner and repository IDs


def token(sub, ref):
    return {"aud": "sts.amazonaws.com", "sub": sub, "ref": ref}


JOBS = [
    ("pr.yml diff, pull request #12", token(f"{PREFIX}:pull_request", "refs/pull/12/merge")),
    ("deploy.yml diff, push to main", token(f"{PREFIX}:ref:refs/heads/main", "refs/heads/main")),
    ("drift.yml, schedule on main", token(f"{PREFIX}:ref:refs/heads/main", "refs/heads/main")),
    ("deploy.yml deploy, approved", token(f"{PREFIX}:environment:production", "refs/heads/main")),
    ("feature branch, env production", token(f"{PREFIX}:environment:production", "refs/heads/feature/upi-retry")),
    ("same name, recreated repository", token("repo:purvammm@91234567/kiranaloop-platform@1209876543:environment:production", "refs/heads/main")),
]

MODULE_2 = {"Statement": [{"Effect": "Allow", "Action": "sts:AssumeRoleWithWebIdentity", "Condition": {"StringEquals": {
    "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
    "token.actions.githubusercontent.com:sub": "repo:purvammm/kiranaloop-platform:ref:refs/heads/main"}}}]}
POLICIES = {"Module 2 trust": MODULE_2}
for role in ("readonly", "deploy"):
    with open(f"trust-{role}.json") as f:
        POLICIES[f"kl-github-{role}"] = json.load(f)


def decide(policy, claims):
    """ALLOW if every StringEquals key of one statement matches; otherwise name the first claim that failed."""
    failed = "no statement"
    for st in policy["Statement"]:
        if st["Effect"] != "Allow" or st["Action"] != "sts:AssumeRoleWithWebIdentity":
            continue
        for key, wanted in st["Condition"]["StringEquals"].items():
            claim = key.split(":", 1)[1]
            if claims.get(claim) not in (wanted if isinstance(wanted, list) else [wanted]):
                failed = claim
                break
        else:
            return "ALLOW"
    return f"deny ({failed})"


print(f"{'job':<34}" + "".join(f"{name:<20}" for name in POLICIES))
for job, claims in JOBS:
    print(f"{job:<34}" + "".join(f"{decide(p, claims):<20}" for p in POLICIES.values()))
print("A pull request from a fork gets no token at all: GitHub reduces id-token: write to read for it.")`, run: { id: 'm11-l5-trust', env: 'python' } }
      ],
      after: `What to notice:

- **Module 2's trust policy denies every job.** Its name-only \`sub\` cannot match the immutable form a new repository emits, and it trusted a branch, while the deploy job's \`sub\` names the environment. Update it before the first deploy.
- Each job reaches exactly one role: pull requests and main-branch jobs get read-only credentials, and only the approved production job gets \`kl-github-deploy\`.
- The feature-branch row shows the second lock. If someone loosened the environment's branch rule, the \`ref\` condition would still refuse the token.
- The recreated repository has the same name but a new ID, so nothing trusts it.`
    },
    {
      title: 'Rehearse the drift check in AWS Emulator',
      intro: `Before these commands ran, the two KlAsync queues from lesson 11.4 were synthesised and their template deployed into AWS Emulator, as in that lesson. Then someone changes a queue by hand, the way a tired engineer might during an incident, and the drift check runs before and after.`,
      tabs: [
        { label: 'AWS CLI and CDK CLI', lang: 'bash', code: String.raw`cd kl-cdk
aws cloudformation describe-stacks --stack-name KlAsync --query 'Stacks[0].StackStatus' --output text
cdk drift KlAsync --fail; echo "exit status: $?"
# During an incident someone raises the visibility timeout in the console
aws sqs set-queue-attributes --queue-url "$(aws sqs get-queue-url --queue-name kl-inventory-q --query QueueUrl --output text)" --attributes VisibilityTimeout=120
cdk drift KlAsync --fail; echo "exit status: $?"`, run: { id: 'm11-l5-drift', env: 'emulator', transcript: true, timeout: 600,
          setup: String.raw`T="$REPO/labs/tools/cdk-java-template"
cp -r "$T" kl-cdk
rm kl-cdk/src/main/java/com/kiranaloop/cdk/TemplateStack.java kl-cdk/src/test/java/com/kiranaloop/cdk/TemplateStackTest.java
cat > kl-cdk/src/main/java/com/kiranaloop/cdk/KlApp.java <<'EOF'
package com.kiranaloop.cdk;

import software.amazon.awscdk.App;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.Tags;

public final class KlApp {
    public static void main(final String[] args) {
        App app = new App();
        new KlAsyncStack(app, "KlAsync", StackProps.builder().build());
        Tags.of(app).add("project", "kiranaloop");
        Tags.of(app).add("owner", "purvam");
        Tags.of(app).add("lab", "m11");
        app.synth();
    }

    private KlApp() { }
}
EOF
cat > kl-cdk/src/main/java/com/kiranaloop/cdk/KlAsyncStack.java <<'EOF'
package com.kiranaloop.cdk;

import software.amazon.awscdk.Duration;
import software.amazon.awscdk.Stack;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.services.sqs.DeadLetterQueue;
import software.amazon.awscdk.services.sqs.Queue;
import software.constructs.Construct;

public class KlAsyncStack extends Stack {
    public KlAsyncStack(final Construct scope, final String id, final StackProps props) {
        super(scope, id, props);
        Queue dlq = Queue.Builder.create(this, "InventoryDlq").queueName("kl-inventory-q-dlq")
                .retentionPeriod(Duration.days(14)).enforceSsl(true).build();
        Queue.Builder.create(this, "InventoryQueue").queueName("kl-inventory-q")
                .visibilityTimeout(Duration.seconds(60)).enforceSsl(true)
                .deadLetterQueue(DeadLetterQueue.builder().queue(dlq).maxReceiveCount(5).build()).build();
    }
}
EOF
cd kl-cdk
cdk synth --no-notices -q
aws ssm put-parameter --name /cdk-bootstrap/hnb659fds/version --type String --value 34
aws cloudformation deploy --template-file cdk.out/KlAsync.template.json --stack-name KlAsync` } }
      ],
      after: `What to notice:

- The first check found no drift and exited 0. After the change by hand it named the property (\`/VisibilityTimeout\`, 60 expected, 120 found) and exited 1, which fails the scheduled job and notifies the repository's watchers.
- The lookup-role messages are the emulator again (no bootstrap stack). In the account, \`kl-github-readonly\` assumes that role and the messages disappear.
- The fix is a decision, not a reflex: if 120 seconds is right, change \`visibilityTimeout\` in the code through a pull request; if not, let the next deploy restore 60.`
    }
  ],
  tryIt: [
    { type: 'widget', widget: 'iam-eval', preset: 'oidc-trust', prompt: `The preset holds Module 2's trust policy. Edit it into the 11.5 deploy role: \`sub\` = \`repo:purvammm@91234567/kiranaloop-platform@1123456789:environment:production\` and a third StringEquals key \`token.actions.githubusercontent.com:ref\` = \`refs/heads/main\`. Then evaluate three requests by editing the context keys: (1) that environment \`sub\` with \`ref\` \`refs/heads/main\`; (2) the same \`sub\` with \`ref\` \`refs/heads/feature/upi-retry\`; (3) the \`sub\` \`repo:purvammm/kiranaloop-platform:ref:refs/heads/main\`. Predict each result before you press evaluate.`, model: `(1) Allow: all three StringEquals keys match. (2) Denied: the ref key does not match, so the statement does not apply and the request is implicitly denied, even though the sub names the production environment. (3) Denied: the legacy name-only branch sub matches neither the immutable format nor the environment. The evaluator walks the same documented logic as the Python model in the example; the IAM policy simulator is the real tool for final checks.` },
    { type: 'command', prompt: `The deploy job has downloaded the reviewed cloud assembly into \`cdk.out\`. Write the CDK CLI command that deploys every stack from that assembly without stopping for a prompt (the approval already happened in the environment).`, accept: [
      'cdk deploy --app cdk.out --all --require-approval never',
      're:^(npx )?cdk deploy( --app[ =]cdk\\.out| --all| --require-approval[ =]never| --progress[ =]events){3,4}$'
    ], model: 'cdk deploy --app cdk.out --all --require-approval never', explain: `\`--app cdk.out\` deploys a cloud assembly that already exists instead of running the Java app again, \`--all\` takes every stack in it (dependencies in order), and \`--require-approval never\` stops the CLI from waiting for a prompt that nobody could answer in a CI job. Leave \`--require-approval\` at its default \`broadening\` on your laptop.` },
    { type: 'open', prompt: `Tuesday 06:00 IST: \`drift-check\` failed. \`cdk drift\` reports \`/VisibilityTimeout\` on \`kl-inventory-q\`: 60 in the template, 120 in AWS. Nobody mentioned a change. Write down what you do, in order.`, checklist: [
      'I find who changed it and when in CloudTrail (SetQueueAttributes on kl-inventory-q) and ask why.',
      'I decide whether 120 s is right, for example because the consumer now takes longer than 60 s per message.',
      'If it is right, I change visibilityTimeout in KlAsyncStack and merge it through the normal pull request, so code and AWS agree again.',
      'If it is not right, I let the next deploy restore 60 (cdk deploy --revert-drift if no code change is pending) and check that drift-check passes.',
      'I reduce the chance of a repeat: hand changes only with a written incident note, and console write access only for the roles that need it.'
    ], model: `1. **Find the change.** CloudTrail shows a \`SetQueueAttributes\` call on \`kl-inventory-q\`, who made it and when. Ask that person why.
2. **Decide which value is right.** If the inventory consumer now needs more than 60 seconds per message, 120 may be correct; if it was a guess during an incident, it is not.
3. **Make code and AWS agree.** Right value: change \`visibilityTimeout(Duration.seconds(120))\` in \`KlAsyncStack\` and merge it through a pull request (tests, cdk-nag, diff, approval). Wrong value: the next deploy restores 60; with no code change pending, \`cdk deploy --revert-drift\` creates a drift-aware change set that does it. Then re-run \`drift-check\`.
4. **Prevent the next one.** Agree that hand changes during incidents are written down and codified within a day, and keep console write access to queues limited to the roles that need it.` }
  ],
  mistakes: [
    { mistake: `Adding \`environment: production\` to the deploy job but keeping Module 2's trust policy, which expects \`…:ref:refs/heads/main\`.`, fix: `A job that references an environment gets \`…:environment:production\` as its \`sub\`, so the old policy denies it. Trust the environment \`sub\` and add a \`ref\` = \`refs/heads/main\` condition.` },
    { mistake: `Writing the trust policy in the name-only format (\`repo:purvammm/kiranaloop-platform:…\`) for a repository created after 15 July 2026.`, fix: `Use the immutable form with the owner and repository IDs (\`gh api repos/purvammm/kiranaloop-platform --jq '.owner.id, .id'\`). The README of configure-aws-credentials shows the same failure: \`Not authorized to perform sts:AssumeRoleWithWebIdentity\`.` },
    { mistake: `Giving pull request jobs the deploy role, or using \`pull_request_target\` and checking out the pull request's code so that it can reach credentials.`, fix: `Pull requests get a read-only role that can only assume the CDK lookup role. Code that no reviewer has approved never runs with deploy credentials, and \`pull_request_target\` never runs untrusted code.` },
    { mistake: `Pinning actions to moving references (\`@v7\`, \`@main\`) or copying a commit SHA from a blog post or a fork.`, fix: `Pin to a full SHA read from the action's own repository, keep the version in a comment, and let Dependabot propose updates as reviewed pull requests.` },
    { mistake: `Keeping \`kiranaloop-platform\` private on GitHub Free and assuming the \`production\` environment still asks for approval.`, fix: `On Free, Pro and Team, required reviewers and wait timers work only in public repositories. Make the repository public (it holds no secrets) or use a plan that supports protection rules for private repositories.` }
  ],
  production: `### Accounts and blast radius
Companies give each stage its own AWS account (development, staging, production) in AWS Organizations, each bootstrapped with its own CDK roles and its own GitHub environment and deploy role. A mistake in a staging deploy then cannot touch production. In this course one Free plan account plays every part, because joining an organisation moves the account to the Paid plan (lesson 13.3).

### Limit what a deploy can do
The CDK execution role is the real power: by default it has AdministratorAccess. Teams bootstrap with \`--cloudformation-execution-policies\` set to a policy that allows only the services the app uses, and add a permissions boundary to the roles the app creates, so even an approved but wrong change cannot create an IAM user with keys.

### Make every deploy traceable
\`role-session-name: deploy-\${{ github.run_id }}\` puts the workflow run number into CloudTrail, so each CloudFormation call leads back to one run, one commit and one approver. Keep the diff artifacts for as long as your audit needs, and send failed drift checks and failed deploys to the team channel.

### Cost
Standard GitHub-hosted runners are free in public repositories, so the pipeline costs nothing on the GitHub side. On the AWS side, CloudFormation has no extra charge for \`AWS::*\` resource types; you pay for what the stacks create, and \`cdk destroy\` at the end of each lab session keeps that close to zero.`,
  deeper: `### Credentials that outlive the job
\`configure-aws-credentials\` asks for one hour by default (\`role-duration-seconds\`, 900 to 43,200). The CDK CLI then assumes the bootstrap roles from those credentials, which is role chaining, capped at one hour per session ({{lesson:m02-l3}}). If a deploy can run longer, for example one that creates a CloudFront distribution, raise \`role-duration-seconds\` and the role's maximum session duration together; the CLI refreshes the chained sessions while the base credentials are valid.

### Reusable deploy workflows
Large organisations put the deploy logic in one reusable workflow and make every repository call it. GitHub can include \`job_workflow_ref\` in the token, and IAM accepts \`token.actions.githubusercontent.com:job_workflow_ref\` as a condition key, so a role can trust "the central deploy workflow at a tagged version" instead of each repository. The IDs of the immutable \`sub\` format stay in the claim even when you customise it.

### Queues and pins
With the default concurrency settings a group holds one running and one pending run; a newer merge replaces the pending one, so a burst of merges deploys the newest commit. GitHub has since added \`queue: max\` for up to 100 waiting runs; actionlint 1.7.12 does not know that key yet. GitHub's secure-use guide now ranks a workflow dependency lockfile (\`.github/workflows/actions.lock\`, written by the \`gh actions-lock\` extension) above SHA pinning, because it also pins the actions that your actions use.

### What OIDC does not solve
OIDC removes stored keys, not risk. Anyone who can push to \`main\` and approve the environment can deploy. Branch protection with required reviews on \`main\`, CODEOWNERS on \`.github/workflows/\` and an approver other than the author are what stop a bad change.`,
  interview: {
    answer: `My pipeline stores no AWS keys. Each GitHub Actions job gets a short-lived OIDC token, and STS exchanges it for role credentials only when the trust policy's conditions match: audience sts.amazonaws.com and a subject pinned to my repository by its immutable IDs. Pull requests and the drift check use a read-only role that can only assume the CDK lookup role. The deploy job references a GitHub environment with a required reviewer, and the deploy role trusts only that environment on main, so it is reachable only after a person has read the diff and approved. Every pull request runs the unit tests, cdk-nag and a diff that fails on destructive changes, and a scheduled cdk drift catches changes made by hand.`,
    followups: [
      { q: 'Why are access keys in GitHub secrets worse than OIDC?', a: 'They never expire, they are copied into logs, forks and laptops, rotation is manual, and AWS cannot check which repository, branch or environment uses them. OIDC credentials expire within an hour, are issued only to jobs whose claims match the trust policy, and every session appears in CloudTrail under the role with the run number.' },
      { q: 'The drift check fails. What do you do?', a: 'Find the change in CloudTrail and ask why it was made. If the new value is right, codify it in a pull request; if not, let the next deploy restore the template value, with a drift-aware change set if no code change is pending. Then reduce hand changes: incident notes and limited console write access.' }
    ]
  },
  recall: {
    line: 'Two roles chosen by token claims (read-only for pull requests, main and drift; deploy only for the approved production environment on main), immutable sub IDs, SHA-pinned actions, build once and deploy cdk.out, cdk drift --fail on a schedule.',
    cards: [
      { front: 'The sub claim of a job with environment: production in a repository created after 15 July 2026', back: 'repo:OWNER@OWNER-ID/REPO@REPO-ID:environment:production. It does not contain the branch, so add a ref condition (refs/heads/main) to the trust policy.' },
      { front: 'Which jobs cannot get an OIDC token?', back: 'Jobs without permissions id-token: write, and pull requests from forks: GitHub reduces their write permissions, including id-token, to read.' },
      { front: 'Why build once and deploy the uploaded cdk.out?', back: 'The deploy job deploys exactly the assembly that was tested and diffed (cdk deploy --app cdk.out), and it needs no Java build.' },
      { front: 'Required reviewers on GitHub Free', back: 'Only in public repositories. Up to six reviewers; one approval releases the job, and the job, with its token, waits until then.' }
    ]
  },
  quick: [
    { id: 'm11-l5-q1', type: 'single', stem: '`purvammm/kiranaloop-platform` was created in December 2026. Which `sub` claim does the OIDC token of its job with `environment: production` carry?', options: [
      { text: '`repo:purvammm@<owner ID>/kiranaloop-platform@<repository ID>:environment:production`', correct: true, why: 'Repositories created after 15 July 2026 use the immutable format, and a job that references an environment gets the environment form of the claim.' },
      { text: '`repo:purvammm/kiranaloop-platform:environment:production`', correct: false, why: 'That is the legacy name-only format, used only by older repositories that have not opted in.' },
      { text: '`repo:purvammm@<owner ID>/kiranaloop-platform@<repository ID>:ref:refs/heads/main`', correct: false, why: 'The branch form is used only when the job references no environment and is not a pull request.' },
      { text: '`repo:purvammm/kiranaloop-platform:pull_request`', correct: false, why: 'That is the form for pull request jobs without an environment, and in the legacy format.' }
    ] },
    { id: 'm11-l5-q2', type: 'multi', stem: 'Which settings together ensure the production deploy credentials exist only after a person approves? (Choose two.)', options: [
      { text: 'Required reviewers on the `production` environment that the deploy job references', correct: true, why: 'The job does not start, and so requests no token, until a reviewer approves.' },
      { text: 'A trust policy on `kl-github-deploy` that accepts only `…:environment:production` (and `ref` = `refs/heads/main`)', correct: true, why: 'Only tokens from jobs that reference the protected environment can assume the role.' },
      { text: 'Storing the deploy role ARN as an encrypted repository secret', correct: false, why: 'An ARN is not a credential; hiding it does not stop any job from trying to assume the role.' },
      { text: '`concurrency: deploy-production` with `cancel-in-progress: false`', correct: false, why: 'It serialises deploys; it does not ask anyone for approval.' }
    ] },
    { id: 'm11-l5-q3', type: 'short', stem: 'On GitHub Free, required reviewers on an environment work only in repositories with which visibility?', accept: ['public', 'public repositories', 'public repository', 're:^public( repos?(itor(y|ies))?)?$'], explain: 'On GitHub Free, Pro and Team, required reviewers, wait timers and administrator bypass rules are available only for public repositories; private repositories need a plan that supports them.' }
  ],
  refs: [
    { title: 'Configuring OpenID Connect in Amazon Web Services (GitHub Docs)', url: 'https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws' },
    { title: 'Deployments and environments: protection rules reference (GitHub Docs)', url: 'https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments' },
    { title: 'Configure AWS Credentials for GitHub Actions (aws-actions on GitHub)', url: 'https://github.com/aws-actions/configure-aws-credentials' }
  ]
}]);
