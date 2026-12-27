/* Module 11 wrap (task m11w): the one-screen summary, module references, the inline cheat sheet (Module 11 has no
   reference cheat sheet), the module quiz over lessons 11.1 to 11.5 and the lab, and the Phase 4 checkpoint: a
   20-question test across Modules 8 to 11 and a practical that adds the low-stock consumer at the extension point of
   KlAsync (files in labs/m11-cdk/checkpoint). The practical's runs apply the model answer to a copy of
   labs/m11-cdk/solution in the group's working directory; nothing in solution/ is changed. */
(function () {
  const TIMES = [['Time elapsed: [0-9.]+ s', 'Time elapsed: <t> s']];
  const CHECK = [['ORD-2026-9\\d{6}', 'ORD-2026-9<hhmmss>'], ['after \\d+ s', 'after <n> s']];

  // Hidden set-up for the practical's runs: ~/kiranaloop-platform stands for the learner's repository after the lab
  // (a copy of solution/), and ~/aws-course/labs points at the course's lab folders.
  const REPO_COPY = String.raw`mkdir -p "$HOME/aws-course" && ln -sfn "$REPO/labs" "$HOME/aws-course/labs"
rm -rf "$HOME/kiranaloop-platform" && mkdir -p "$HOME/kiranaloop-platform"
(cd "$REPO/labs/m11-cdk/solution" && tar --exclude=target --exclude=cdk.out -cf - .) | (cd "$HOME/kiranaloop-platform" && tar xf -)`;
  // What the learner writes in step 2: the model answer's construct, its test and the line at the extension point.
  const MODEL_CODE = String.raw`cd "$HOME/kiranaloop-platform"
M="$REPO/labs/m11-cdk/checkpoint/solution/src"
cp "$M/main/java/com/kiranaloop/cdk/LowStockConsumer.java" src/main/java/com/kiranaloop/cdk/
cp "$M/test/java/com/kiranaloop/cdk/LowStockConsumerTest.java" src/test/java/com/kiranaloop/cdk/
sed -i 's|^\( *\)// EXTENSION POINT: new consumers go here.*$|&\n\1new LowStockConsumer(this, "LowStockStream", props.orders());|' src/main/java/com/kiranaloop/cdk/KlAsyncStack.java
grep -q 'new LowStockConsumer(this, "LowStockStream", props.orders());' src/main/java/com/kiranaloop/cdk/KlAsyncStack.java`;
  // What the learner fixes in step 4: the two lab tests that assumed every queue in KlAsync belongs to a bus consumer.
  const MODEL_TEST_FIX = String.raw`cp "$REPO/labs/m11-cdk/checkpoint/solution/src/test/java/com/kiranaloop/cdk/KlAsyncStackTest.java" "$HOME/kiranaloop-platform/src/test/java/com/kiranaloop/cdk/"`;
  // "main" before the change: the lab's app as the repository's main branch has it.
  const MAIN_COPY = String.raw`rm -rf "$HOME/kiranaloop-main" && mkdir -p "$HOME/kiranaloop-main"
(cd "$REPO/labs/m11-cdk/solution" && tar --exclude=target --exclude=cdk.out -cf - .) | (cd "$HOME/kiranaloop-main" && tar xf -)`;

  COURSE.extendModule('m11', {
    summary: `**CloudFormation does the work.** A {{term:template}} lists resources by {{term:logical ID}}; only \`Resources\` is required. A {{term:stack}} records which physical resource each logical ID made, so it can update or delete exactly those. \`Ref\` and \`Fn::GetAtt\` are also dependencies. Read every {{term:change set}} before you execute it: \`Action\`, \`Replacement\` and \`PolicyAction\`. Replacement means a new, empty resource with a new ID, and a resource with a custom name cannot be replaced without a new name ({{lesson:m11-l1}}).

**Failure and data.** A failed create ends in \`ROLLBACK_COMPLETE\` (delete it); a failed update rolls back to the last template. \`--disable-rollback\` keeps what was made so you can retry; rollback triggers watch alarms. \`DeletionPolicy\` (Delete by default, but Snapshot for RDS DB clusters and stand-alone DB instances; Retain, RetainExceptOnCreate, Snapshot) covers deletes, and \`UpdateReplacePolicy\` covers replacements. {{term:Drift detection}} compares only the properties the template sets; a drift-aware change set puts them back.

**The CDK writes the templates.** Constructs (scope, id, props) form a tree whose paths become logical IDs, so renaming or moving a construct replaces its resource. L1 is one raw resource, L2 adds defaults and \`grant*\` methods, L3 builds patterns. \`cdk synth\` writes the cloud assembly, \`cdk diff\` compares it with what is deployed, \`cdk deploy\` runs change sets, and \`cdk destroy\` leaves retained resources behind. Bootstrap every account and Region once (CDKToolkit), and never delete it. aws-cdk-lib {{fact:versions.cdkLib}} and CLI {{fact:versions.cdkCli}} are released separately, and a CLI works with every library released before it: upgrade the CLI freely and the library in a reviewed commit ({{lesson:m11-l2}}).

**Java that stays safe to change.** Pass constructs in typed props and grant instead of writing IAM. A strong {{term:cross-stack reference}} locks the producer (the deadly embrace). The ways out are the consumer first (\`--exclusively\`), \`exportValue\` for one release, or weak references, which never lock and never update the consumer. Set removal policies per stage and tag everything with aspects; checks run at \`READONLY\` priority ({{lesson:m11-l3}}).

**Test before AWS sees it.** Fine-grained assertions check promises (objects match partially, lists exactly), a {{term:snapshot test}} catches surprises, and {{term:cdk-nag}} fails the synth until each finding is fixed or acknowledged on its construct with a reason. \`cdk diff --fail-on destructive\` stops replacements, and secrets appear in templates only as references ({{lesson:m11-l4}}).

**Deliver from a pipeline.** \`pr.yml\` tests, synthesises and diffs with a read-only role. \`deploy.yml\` builds once, shows the diff, waits for your approval of \`production\`, then deploys that \`cdk.out\` through \`kl-github-deploy\`. That role trusts \`sub\` = \`repo:purvammm@<owner ID>/kiranaloop-platform@<repository ID>:environment:production\` with \`ref\` = \`refs/heads/main\`. \`drift.yml\` checks drift every weekday, and no AWS key is stored anywhere ({{lesson:m11-l5}}). The Phase 4 checkpoint adds the low-stock consumer to the lab's app this way.`,
    references: [
      { title: 'Update CloudFormation stacks using change sets (AWS CloudFormation User Guide)', url: 'https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-cfn-updating-stacks-changesets.html' },
      { title: 'Best practices for developing and deploying cloud infrastructure with the AWS CDK (AWS CDK v2 Developer Guide)', url: 'https://docs.aws.amazon.com/cdk/v2/guide/best-practices.html' },
      { title: 'Testing AWS CDK applications (AWS CDK v2 Developer Guide)', url: 'https://docs.aws.amazon.com/cdk/v2/guide/testing.html' },
      { title: 'Configuring OpenID Connect in Amazon Web Services (GitHub Docs)', url: 'https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws' }
    ],
    cheatsheet: {
      title: 'CloudFormation and CDK: templates, stacks, tests and the pipeline',
      blocks: [
        `### CloudFormation`,
        { type: 'table', caption: 'Template anatomy: only Resources is required', head: ['Section', 'Holds', 'Remember'], rows: [
          ['`AWSTemplateFormatVersion`, `Description`', '`2010-09-09`; a note of up to 1,024 bytes', 'Optional'],
          ['`Parameters`', 'Inputs at create and update time: type, default, allowed values', `Up to {{fact:values.cfn.maxParameters}}; never a secret as a default`],
          ['`Mappings`', 'Fixed lookup tables for `Fn::FindInMap`', `Up to {{fact:values.cfn.maxMappings}}`],
          ['`Conditions`', 'Booleans from parameters, such as `IsProd`', 'Attach to resources, properties (`Fn::If`) and outputs'],
          ['`Resources`', 'Each resource under a logical ID: `Type`, `Properties`, and the attributes `DependsOn`, `Condition`, `DeletionPolicy`, `UpdateReplacePolicy`', `Up to {{fact:values.cfn.maxResources}} per template`],
          ['`Outputs`', 'Values to read after deployment; `Export: Name` shares one with other stacks', `Up to {{fact:values.cfn.maxOutputs}}; an imported export cannot change or go`],
          ['`Rules`, `Metadata`, `Transform`', 'Parameter checks, tool data, macros such as AWS SAM', 'CDK templates use a `Rules` check for the bootstrap version'],
          ['Size', `{{fact:values.cfn.templateBodyBytes}} in the request, {{fact:values.cfn.templateS3Size}} from S3`, 'Split by lifecycle long before the limits']
        ] },
        { type: 'table', caption: 'Intrinsic functions (YAML short form)', head: ['Function', 'Returns', 'Watch for'], rows: [
          ['`!Ref X`', 'A parameter\'s value, or a resource\'s main identifier (a queue\'s URL, a table\'s name)', 'Every `Ref` is also a dependency'],
          ['`!GetAtt X.Arn`', 'Another attribute (`Arn`, `StreamArn`)', 'Also a dependency'],
          ['`!Sub kl-q-${Stage}`', 'A string with parameters and pseudo parameters (`${AWS::Region}`, `${AWS::AccountId}`) filled in', ''],
          ['`!FindInMap [Map, key, name]`', 'A value from `Mappings`', ''],
          ['`!If [IsProd, a, b]`, `AWS::NoValue`', 'One of two values; `AWS::NoValue` removes the property', 'With `!Equals`, `!And`, `!Or`, `!Not` in `Conditions`'],
          ['`!ImportValue name`', 'An output another stack exported', 'Strong: the export is locked while imported'],
          ['`Fn::GetStackOutput`', 'Another stack\'s output with no export, also across accounts and Regions', 'Weak: resolved only when the consumer is created or updated'],
          ['`!Join`, `!Select`, `!Split`, `!GetAZs`, `!Cidr`, `!Base64`', 'String, list and network helpers', '`DependsOn` adds an order no reference expresses']
        ] },
        { type: 'table', caption: 'Change sets and update behaviour', head: ['Field', 'Values', 'Read it as'], rows: [
          ['Change set type', '`CREATE`, `UPDATE` (default), `IMPORT`', 'Executing one change set discards the others for that stack'],
          ['`Action`', '`Add`, `Modify`, `Remove`', 'A `Remove` of a table, bucket or queue deletes its data: stop and check'],
          ['`Replacement`', '`True`, `False`, `Conditional`', 'True: a new physical resource with a new ID, created first, nothing copied; a custom name (`TableName`, `QueueName`) makes the update fail until you rename'],
          ['`PolicyAction`', '`Delete`, `Retain`, `Snapshot`, `ReplaceAndDelete`, `ReplaceAndRetain`, `ReplaceAndSnapshot`', 'What happens to the old physical resource'],
          ['Property update behaviour', 'No interruption · some interruption · replacement', 'Queue visibility timeout · EC2 instance type · queue name or table key schema']
        ] },
        { type: 'table', caption: 'Failures, rollback and drift', head: ['State or option', 'Meaning', 'What you do'], rows: [
          ['`ROLLBACK_COMPLETE`', 'A create failed; the stack holds nothing', 'Delete it, then create it again'],
          ['`UPDATE_ROLLBACK_COMPLETE`', 'An update failed and went back to the previous template', 'Fix the cause, update again'],
          ['`UPDATE_ROLLBACK_FAILED`', 'The rollback failed, often after a manual delete', '`continue-update-rollback`, optionally `--resources-to-skip`'],
          ['`--disable-rollback`, `--on-failure DO_NOTHING`', 'Keep what was created', 'Fix, then retry or update, or `rollback-stack`; not for updates that replace'],
          ['`--on-failure DELETE`', 'Delete a failed new stack', 'Throwaway stacks in CI'],
          ['Rollback triggers', `Up to {{fact:values.cfn.rollbackTriggersMax}} alarms, watched during the operation and up to {{fact:values.cfn.rollbackMonitoringMaxMinutes}} after it`, 'Roll back when the 5xx alarm fires'],
          ['Drift status', '`IN_SYNC`, `MODIFIED`, `DELETED`, `NOT_CHECKED`', 'Only properties the template or a parameter sets are compared'],
          ['Drift-aware change set', '`--deployment-mode REVERT_DRIFT`; in the CDK `cdk deploy --revert-drift`', 'Puts drifted properties back; or move the change into code with a pull request']
        ] },
        { type: 'table', caption: 'Keeping data when stacks change', head: ['Setting', 'Decides', 'Values (default first)'], rows: [
          ['`DeletionPolicy`', 'The stack is deleted, or the resource leaves the template', '`Delete`; `Retain`; `RetainExceptOnCreate` (deleted only if its creating operation rolls back); `Snapshot` (EBS, RDS, Aurora, ElastiCache, Neptune, Redshift, DocumentDB). RDS DB clusters, and DB instances outside a cluster, default to `Snapshot`'],
          ['`UpdateReplacePolicy`', 'An update replaces the resource', '`Delete`; `Retain`; `Snapshot`'],
          ['CDK {{term:removal policy}}', 'Writes both attributes', '`Table` and `Bucket` default to `RETAIN`; `DESTROY` (a bucket also needs `autoDeleteObjects`); `SNAPSHOT`; `RETAIN_ON_UPDATE_OR_DELETE`'],
          ['Locks', 'Stack `terminationProtection`, table `deletionProtection`', 'KlData with `-c stage=prod`; `cleanup.sh` turns both off at the end'],
          ['Retained resources', 'Belong to no stack', 'Keep billing (storage, PITR, hours); an S3 bucket must be empty before deletion']
        ] },
        `Split stacks by lifecycle (network, data, API, async). A {{term:nested stack}} is a reusable part deployed with its parent; {{term:StackSets}} deploy one template to many accounts and Regions (with AWS Organizations, which moves a Free plan account to the Paid plan).

### CDK`,
        { type: 'table', caption: 'Construct levels', head: ['Level', 'Classes', 'You get'], rows: [
          ['{{term:L1 construct}}', '`CfnQueue`, `CfnTable`: generated from the resource specification', 'Exactly one resource, every property, no defaults; new CloudFormation features first'],
          ['{{term:L2 construct}}', '`Queue`, `Table`, `Function`', 'Intent-based props, secure defaults, `grant*` and `metric*` methods'],
          ['{{term:L3 construct}}', 'Patterns that build an architecture', 'Fewest lines, least control'],
          ['Tree rule', 'Logical ID = path in the tree plus an 8-character hash', 'Renaming an id or moving a construct replaces the resource; tokens become `Ref` and `Fn::GetAtt`']
        ] },
        { type: 'table', caption: 'CDK CLI commands', head: ['Command', 'What it does', 'AWS access'], rows: [
          ['`cdk synth` (`cdk ls`)', 'Runs the app command in `cdk.json` and writes the cloud assembly to `cdk.out/`: templates, assets manifest, `manifest.json`, `tree.json`; cdk-nag runs here', 'Only for context lookups'],
          ['`cdk diff`', '`[+]` add, `[-]` remove, `[~]` modify, `(requires replacement)`, IAM and security group tables. `--method auto` (a read-only change set) or `template`; `--template file.json` offline; `--security-only`; `--fail-on destructive` (CLI 2.1145.0 and later) exits 1 for replace, delete or orphan, also `broadening`, `any-change`', 'Read-only'],
          ['`cdk deploy`', 'Synthesises, publishes assets, creates and executes a change set per stack. `--require-approval broadening` (default) asks before wider IAM or security groups; `--exclusively`; `--app cdk.out`; `--revert-drift`', 'Yes'],
          ['`cdk destroy`', 'Deletes the stacks; retained resources stay; `-f` skips the prompt', 'Yes'],
          ['`cdk bootstrap aws://ACCOUNT/REGION`', 'Creates or upgrades the CDKToolkit stack', 'Once per account and Region'],
          ['`cdk drift --fail`', 'Runs drift detection and exits 1 on drift', 'Read-only'],
          ['`cdk context`', 'Shows or clears values cached in `cdk.context.json` (commit it with `cdk.json`)', 'No']
        ] },
        { type: 'table', caption: '{{term:CDK bootstrapping}} and versions', head: ['Item', 'Value'], rows: [
          ['Stack', `\`CDKToolkit\`, template version {{fact:values.cdk.bootstrapVersion}}, qualifier {{fact:values.cdk.bootstrapQualifier}}; SSM parameter \`/cdk-bootstrap/hnb659fds/version\``],
          ['Storage', 'Bucket `cdk-hnb659fds-assets-ACCOUNT-REGION` (retained if the stack goes) and repository `cdk-hnb659fds-container-assets-ACCOUNT-REGION`'],
          ['Roles', '`file-publishing`, `image-publishing`, `lookup` (ReadOnlyAccess, `kms:Decrypt` denied), `deploy`, `cfn-exec` (AdministratorAccess unless `--cloudformation-execution-policies`); also `--trust` and `--termination-protection`'],
          ['Versions', `aws-cdk-lib {{fact:versions.cdkLib}} (Maven) and the CLI {{fact:versions.cdkCli}} (npm \`aws-cdk\`), released separately since February 2025; cloud assembly schema {{fact:values.cdk.cloudAssemblySchema}}. A library works with the CLI of its release and every newer CLI: upgrade the CLI freely, the library in a reviewed commit`]
        ] },
        { type: 'table', caption: '{{term:Cross-stack reference}}s and their traps', head: ['Strength', 'In the templates', 'Protects', 'Trap and way out'], rows: [
          ['`STRONG` (the default)', 'Export in the producer, `Fn::ImportValue` in the consumer, a stack dependency', 'The producer cannot delete what a consumer uses', 'Deadly embrace: remove the last use and `cdk deploy --all` fails with "Cannot delete export … in use". Deploy the consumer first (`--exclusively`), or keep the export one release with `exportValue(…)` (works in a pipeline)'],
          ['`WEAK`', 'A plain output `PublishOutput…` (no export) and `Fn::GetStackOutput`; the dependency stays, so the producer still deploys first', 'Nothing', 'Stale values: replace or delete the producer\'s resource and the consumer keeps the old value until its next update; deploy with `--all`'],
          ['`BOTH`', 'Export kept, consumer already reading weakly', 'A migration step', 'From strong through BOTH to weak takes two deployments'],
          ['Scope', '`cdk.json` default, `CrossStackReferences.of(resource).produce(…)`, `CrossStackReferences.of(scope).consume(…)`', '', 'Cross-account references are always weak; a strong cross-Region one uses CDK custom resources']
        ] },
        { type: 'table', caption: 'Grants and aspects', head: ['Call', 'Effect'], rows: [
          ['`table.grantReadData(fn)`', '`GetItem`, `BatchGetItem`, `Query`, `Scan`, `ConditionCheckItem`, `DescribeTable` and the stream reads, on the table and `…/index/*`'],
          ['`table.grantReadWriteData(fn)`', 'The above plus `PutItem`, `UpdateItem`, `DeleteItem`, `BatchWriteItem`'],
          ['`table.grant(fn, "dynamodb:UpdateItem")`', 'Only the actions named, on the table and its indexes; a table imported with `Table.fromTableArn` has no indexes, so the grant names the table alone'],
          ['`queue.grantSendMessages(fn)`, `bus.grantPutEventsTo(fn)`', '`SendMessage`, `GetQueueAttributes`, `GetQueueUrl`; `events:PutEvents` on that bus'],
          ['Event sources and targets', '`SqsEventSource` and `DynamoEventSource` grant the reads they need; an `SqsQueue` rule target writes a queue policy with `aws:SourceArn`; grants add `kms:` actions for customer managed keys'],
          ['`Tags.of(app).add(k, v)`', 'An aspect that tags every taggable resource during synth, including later ones'],
          ['Aspect priority', '`MUTATING` 200, `DEFAULT` 500, `READONLY` 1000; equal priorities run in the order added, so checks use `READONLY`']
        ] },
        `### Testing infrastructure code`,
        { type: 'table', caption: 'Assertions (JUnit with software.amazon.awscdk.assertions)', head: ['Call or matcher', 'Use'], rows: [
          ['`Template.fromStack(stack)`', 'Synthesises one stack in memory; no `cdk.out`, no AWS'],
          ['`hasResourceProperties`, `hasResource`', 'At least one resource matches the properties, or the whole resource (`DeletionPolicy`)'],
          ['`resourceCountIs`, `resourcePropertiesCountIs`, `allResourcesProperties`', 'How many, how many with these properties, all of them (brittle when a stack grows)'],
          ['`findResources`, `findOutputs`', 'Return the matches for your own JUnit assertions'],
          ['Matching rules', 'Objects match partially at any depth; a literal list must match in length and order'],
          ['`Match.arrayWith`, `objectEquals`, `absent`, `anyValue`, `stringLikeRegexp`, `serializedJson`, `not`; `Capture`', 'Subsets, exact objects, missing keys, patterns, JSON stored in a string (filters, state machines), negation; record a value'],
          ['Snapshot test', 'Whole template as sorted JSON in `src/test/resources/snapshots`; read the change, then `mvn test -Dsnapshot.update=true`, commit the new file in the same pull request']
        ] },
        { type: 'table', caption: 'cdk-nag {{fact:versions.cdkNag}}: rule packs and acknowledgements', head: ['Item', 'How'], rows: [
          ['Packs', '`AwsSolutionsChecks` (the course default), `ServerlessChecks`, `HIPAASecurityChecks`, `NIST80053R4Checks`, `NIST80053R5Checks`, `PCIDSS321Checks`'],
          ['Run', '`Validations.of(app).addPlugins(new AwsSolutionsChecks(app))`: a CDK policy validation plugin'],
          ['Fail', 'An unacknowledged error: "Synthesis finished with errors", `cdk.out/validation-report.json`, exit 1; in a unit test `app.synth()` throws; warnings do not fail'],
          ['Acknowledge', '`Validations.of(construct).acknowledge(Acknowledgment.builder().id(…).reason(…).build())` on the smallest construct. A finding id (`AwsSolutions-IAM5[Resource::*]`) covers exactly one finding; a base id (`AwsSolutions-IAM5`) every finding of the rule on that construct and its children'],
          ['Review', '`jq` over `cdk.out/*.metadata.json` for `aws:cdk:acknowledged-rules` lists every acknowledgement with its reason'],
          ['Overrides', 'Packs do not see `addPropertyOverride`: acknowledge "remediated through property override" and assert the override in a test']
        ] },
        { type: 'code', lang: 'java', illustrative: 'Fragments of KlApp (the lab) and of LowStockConsumer (the Phase 4 checkpoint\'s model answer); both compile and pass cdk-nag in the runs of the lab and of the checkpoint, where the real output is shown.', caption: 'The plugin and one finding-level acknowledgement', code: `Validations.of(app).addPlugins(new AwsSolutionsChecks(app, NagPackProps.builder().verbose(true).build()));

Validations.of(role).acknowledge(Acknowledgment.builder()
        .id("AwsSolutions-IAM5[Resource::*]")
        .reason("The DynamoDB event source grants dynamodb:ListStreams, which supports no resource-level permissions; "
                + "the other stream actions name the kl-orders stream only.")
        .build());` },
        { type: 'table', caption: 'Secrets and templates: anyone who can read the stack can read its template', head: ['In the CDK', 'Verdict'], rows: [
          ['`SecretValue.unsafePlainText("…")`, or a literal in an environment variable', 'Never: the value is in the template'],
          ['A `{{resolve:secretsmanager:…}}` reference in a Lambda environment variable', 'Never: CloudFormation writes the plaintext into the function configuration'],
          ['`secret.secretValueFromJson("password")` for a write-only property such as `MasterUserPassword`', 'Fine: a dynamic reference resolved at deploy time'],
          ['The secret\'s name in an environment variable, `secret.grantRead(fn)`, `GetSecretValue` with caching in code', 'Best for application code']
        ] },
        `### Delivery pipeline (GitHub Actions and OIDC)`,
        { type: 'table', caption: 'The three workflows of kiranaloop-platform', head: ['Workflow', 'Runs on', 'Jobs', 'AWS access'], rows: [
          ['`pr.yml`', 'Every pull request to `main`', '`verify`: unit tests, snapshot, cdk-nag, `cdk synth`. `diff`: `cdk diff --method=template --fail-on destructive` into the run summary; the label `allow-destructive` lets a reviewed replacement through', 'None for `verify`; `kl-github-readonly` for `diff`, skipped for forks'],
          ['`deploy.yml`', 'Every push to `main`, or by hand', '`build`: tests and synth once, upload `cdk.out`. `diff`: what will change. `deploy`: waits for approval in `production`, then `cdk deploy --app cdk.out --all --require-approval never`', '`kl-github-readonly`, then `kl-github-deploy` after approval'],
          ['`drift.yml`', 'Weekdays 06:00 IST (`cron: \'30 0 * * 1-5\'`), or by hand', '`cdk drift --fail`', '`kl-github-readonly`']
        ] },
        { type: 'table', caption: 'OIDC trust conditions (both roles also require aud = sts.amazonaws.com)', head: ['Role', 'Trusted sub (and other claims)', 'May do'], rows: [
          ['`kl-github-deploy` ({{term:OIDC deploy role}})', '`repo:purvammm@<owner ID>/kiranaloop-platform@<repository ID>:environment:production` and `ref` = `refs/heads/main`', '`sts:AssumeRole` on `cdk-hnb659fds-*` only; CloudFormation acts as the cfn-exec role'],
          ['`kl-github-readonly`', '`…:pull_request` or `…:ref:refs/heads/main`', '`sts:AssumeRole` on the CDK lookup role only'],
          ['`sub` formats', 'Environment job: `repo:OWNER/REPO:environment:NAME` (no branch). Pull request without an environment: `…:pull_request`. Branch: `…:ref:refs/heads/BRANCH`. A `:` in a value becomes `%3A`', ''],
          ['Immutable IDs', 'Repositories created after 15 July 2026, and renamed or transferred since, use `OWNER@OWNER-ID/REPO@REPO-ID`; older ones keep the name-only form unless they opt in. `gh api repos/OWNER/REPO --jq \'.owner.id, .id\'`', 'A deleted and recreated repository gets a new ID, so nothing trusts it'],
          ['IAM rules', 'A trust policy for GitHub\'s provider must check `sub` (or `job_workflow_ref`); thumbprints are ignored for GitHub', '']
        ] },
        { type: 'code', lang: 'json', illustrative: 'The deploy role\'s trust policy as labs/m11-cdk/pipeline-roles.sh writes it; the script ran against AWS Emulator in the lab with these example IDs, and in your account it reads your IDs with gh api.', caption: 'kl-github-deploy: the trust policy', code: `{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "GitHubActionsKiranaLoopPlatform",
    "Effect": "Allow",
    "Principal": { "Federated": "arn:aws:iam::<account ID>:oidc-provider/token.actions.githubusercontent.com" },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": { "StringEquals": {
      "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
      "token.actions.githubusercontent.com:sub": "repo:purvammm@91234567/kiranaloop-platform@1123456789:environment:production",
      "token.actions.githubusercontent.com:ref": "refs/heads/main"
    } }
  }]
}` },
        { type: 'table', caption: 'Pipeline rules', head: ['Rule', 'Why'], rows: [
          ['`permissions: id-token: write` only on jobs that need AWS', 'It lets the job ask for a token and grants nothing else'],
          ['Forks get no OIDC token; never `pull_request_target` with a checkout of the pull request', 'Unreviewed code must never run with credentials'],
          ['Pin every `uses:` to a full commit SHA with the version in a comment', 'A tag such as `v7` can be moved to other code'],
          ['Environment `production`: required reviewers (up to six, one approval), deployment branch `main`, no administrator bypass', 'On GitHub Free, required reviewers work only in public repositories'],
          ['`allowed-account-ids`, `concurrency: deploy-production`, deploy the uploaded `cdk.out`', 'Wrong account fails; one deploy at a time; what was tested is what is deployed']
        ] },
        { type: 'table', caption: 'CloudFormation and CDK compared with Terraform', head: ['', 'CloudFormation and CDK', 'Terraform or OpenTofu'], rows: [
          ['State', 'Kept by the service, per stack', 'A state file you store, lock and protect (it can hold secrets)'],
          ['Preview', 'Change sets, `cdk diff`', '`terraform plan`'],
          ['Failed deploy', 'Rolls back', 'Stops where it failed; fix forward'],
          ['Reach', 'AWS resource types and registry extensions', 'Providers for many clouds and SaaS'],
          ['Licence', 'No charge for `AWS::*` types; the CDK is Apache-2.0', 'Terraform 1.6 and later BSL 1.1; OpenTofu MPL 2.0 (CDK for Terraform archived 10 December 2025)']
        ] }
      ]
    },
    quiz: [
      { id: 'm11-q01', type: 'match', difficulty: 1, lesson: 'm11-l1', stem: 'Match each intrinsic function (YAML short form) to what it returns in the template of `kl-inventory-dev`.', pairs: [
        { left: '`!Ref InventoryQueue`', right: 'The queue\'s main identifier, its URL' },
        { left: '`!GetAtt InventoryDlq.Arn`', right: 'Another attribute of a resource: the DLQ\'s ARN' },
        { left: '`!Sub kl-inventory-q-${Stage}`', right: 'A string with a parameter\'s value filled in' },
        { left: '`!FindInMap [StageSettings, !Ref Stage, RetentionSeconds]`', right: 'A value from a lookup table in the template' },
        { left: '`!ImportValue KlData-TableArn`', right: 'An output that another stack exported' }
      ], explain: '`Ref` and `GetAtt` are also dependencies: CloudFormation creates the DLQ before the queue that names it and deletes it last. An imported export is locked while any stack imports it, which is the origin of the deadly embrace in {{lesson:m11-l3}} ({{lesson:m11-l1}}).' },
      { id: 'm11-q02', type: 'single', difficulty: 2, lesson: 'm11-l1', stem: 'A teammate changes the sort key of `kl-orders` in the dev stack\'s template; `TableName` stays `kl-orders`. What happens when the update runs?', options: [
        { text: 'The update fails and rolls back: a new key schema needs a replacement, CloudFormation creates the replacement first, and two tables called `kl-orders` cannot exist. Rename the table and migrate the items, or keep the schema', correct: true, why: 'Replacement means a new physical resource created before the old one is removed, so a custom name blocks it until you give a new one. Nothing would be copied across anyway ({{lesson:m11-l1}}).' },
        { text: 'CloudFormation changes the key schema in place and keeps the items', correct: false, why: 'A table\'s key schema cannot change; the property\'s update behaviour is replacement.' },
        { text: 'CloudFormation deletes the old table first and then creates the new one, so the items are lost', correct: false, why: 'The new resource is always created first; with a custom name that step fails, so nothing is deleted.' },
        { text: 'The change set shows `Replacement: False`, because only the sort key changed', correct: false, why: 'Both keys belong to the key schema, and any change to it replaces the table.' }
      ] },
      { id: 'm11-q03', type: 'multi', difficulty: 2, lesson: 'm11-l1', stem: 'The first `create-stack` of `kl-inventory-dev` failed halfway, and the stack is now `ROLLBACK_COMPLETE`. Which statements are true? Select all that apply.', options: [
        { text: 'The stack holds no resources and can only be deleted; it cannot be updated', correct: true, why: 'A failed create rolls everything back and leaves an empty stack behind.' },
        { text: 'Running `create-stack` again with the same name fails with AlreadyExistsException until you delete it', correct: true, why: 'The empty stack still owns the name.' },
        { text: 'Next time, `--on-failure DO_NOTHING` keeps what was created, so you can fix the cause and retry', correct: true, why: 'Preserving the resources turns a failed create into something you can debug and retry.' },
        { text: '`continue-update-rollback` brings it back into use', correct: false, why: 'That command repairs `UPDATE_ROLLBACK_FAILED`, a failed rollback of an update.' },
        { text: 'A drift-aware change set can repair it', correct: false, why: 'A stack in `ROLLBACK_COMPLETE` takes no change sets: delete it and create it again.' }
      ] },
      { id: 'm11-q04', type: 'single', difficulty: 2, lesson: 'm11-l1', stem: 'The template of `kl-inventory-dev` sets the queue\'s `VisibilityTimeout` but not its `MessageRetentionPeriod`. During an incident someone changes both in the console. What does drift detection report for the queue?', options: [
        { text: '`MODIFIED`, listing only `VisibilityTimeout`', correct: true, why: 'Drift detection compares only properties the template (or a parameter) sets; the retention period was never in the template ({{lesson:m11-l1}}).' },
        { text: '`MODIFIED`, listing both properties', correct: false, why: 'A property the template never set is not compared, whatever its value.' },
        { text: '`IN_SYNC`, because console changes are allowed', correct: false, why: 'A changed property that the template sets is drift.' },
        { text: '`NOT_CHECKED`, because queues do not support drift detection', correct: false, why: 'SQS queues support drift detection; `NOT_CHECKED` is for resource types that do not.' }
      ] },
      { id: 'm11-q05', type: 'short', difficulty: 1, lesson: 'm11-l1', stem: 'Which resource attribute decides what happens to the old physical resource when an update replaces it?', accept: ['UpdateReplacePolicy', 're:^\\s*update\\s*replace\\s*policy\\s*$'], explain: '`UpdateReplacePolicy` (Delete by default, Retain or Snapshot) covers replacement; `DeletionPolicy` covers deleting the stack or removing the resource from the template. A CDK removal policy writes both ({{lesson:m11-l1}}, {{lesson:m11-l3}}).' },
      { id: 'm11-q06', type: 'order', difficulty: 2, lesson: 'm11-l2', stem: 'Put what happens during `cdk deploy KlAsync` in order.', items: [
        'The CLI runs the app command from `cdk.json` (`mvn -e -q compile exec:java`)',
        'The app synthesises the cloud assembly into `cdk.out/`: templates, assets manifest, `manifest.json`',
        'The CLI uploads the assets and the template to the bootstrap bucket through the file-publishing role',
        'The CLI creates a change set for the stack through the deploy role',
        'CloudFormation executes the change set as the cfn-exec role and creates or updates the resources'
      ], explain: 'The CDK itself creates nothing: it writes templates and hands them to CloudFormation through the roles of the CDKToolkit stack. That is why an unbootstrapped Region fails before anything is created, and why the deploy role of Module 2 needs only `sts:AssumeRole` on `cdk-hnb659fds-*` ({{lesson:m11-l2}}).' },
      { id: 'm11-q07', type: 'multi', difficulty: 2, lesson: 'm11-l2', stem: 'Which statements about the CDKToolkit stack that `cdk bootstrap` creates are true? Select all that apply.', options: [
        { text: 'Every account and Region you deploy to needs one, including us-east-1 for certificate stacks and ap-south-2 for the DR work', correct: true, why: 'Bootstrapping prepares one environment: an account and a Region.' },
        { text: 'Its CloudFormation execution role has AdministratorAccess unless you bootstrap with `--cloudformation-execution-policies`', correct: true, why: 'So whoever can assume the deploy role can create anything; narrow it for production accounts.' },
        { text: 'Its assets bucket is retained when the stack is deleted, and then blocks a fresh bootstrap until you empty and delete the bucket', correct: true, why: 'The bucket has `DeletionPolicy: Retain`, which is one reason never to delete CDKToolkit.' },
        { text: '`cdk destroy --all` deletes it together with the app\'s stacks', correct: false, why: 'It belongs to the environment, not to one app; every CDK app there reuses it.' },
        { text: 'It creates a customer managed KMS key for the assets by default', correct: false, why: 'Only with `--bootstrap-customer-key`; by default there is none to pay for.' }
      ] },
      { id: 'm11-q08', type: 'match', difficulty: 1, lesson: 'm11-l3', stem: 'Match each grant to what it adds to the policy of the function\'s role.', pairs: [
        { left: '`orders.grantReadData(fn)`', right: 'GetItem, BatchGetItem, Query, Scan, ConditionCheckItem, DescribeTable and the stream reads' },
        { left: '`orders.grantReadWriteData(fn)`', right: 'The read actions plus PutItem, UpdateItem, DeleteItem and BatchWriteItem' },
        { left: '`queue.grantSendMessages(fn)`', right: 'SendMessage, GetQueueAttributes and GetQueueUrl on that queue' },
        { left: '`bus.grantPutEventsTo(fn)`', right: 'events:PutEvents on that bus' }
      ], explain: 'Grants scope the actions to the resource (a table\'s grants also cover `…/index/*`) and add `kms:` actions when a customer managed key protects it, the line people forget when they write policies by hand ({{lesson:m11-l3}}).' },
      { id: 'm11-q09', type: 'single', difficulty: 2, lesson: 'm11-l3', stem: 'A new aspect, `RequireCostCentreTag`, reports an error on every resource, although `KlApp` adds `Tags.of(app).add("cost-centre", "platform")`. The check was registered with `Aspects.of(app).add(new RequireCostCentreTag())`, above the tag lines. What is wrong?', options: [
        { text: 'It runs at the default priority (500), as the tag aspects do, and equal priorities run in the order they were added, so it checks the tree before the tags are set; register it with `AspectPriority.READONLY`', correct: true, why: 'Checks belong at READONLY (1000), which runs after every aspect that changes the tree, wherever the line sits ({{lesson:m11-l3}}).' },
        { text: '`Tags.of(app)` tags only the stacks, not their resources', correct: false, why: 'The tag aspect sets the tag on every taggable resource in the scope.' },
        { text: 'Aspects visit only the constructs that exist when the line runs', correct: false, why: 'Aspects run during the prepare phase of synth and visit the whole tree, including constructs added later.' },
        { text: 'Only cdk-nag may read tags during synth', correct: false, why: 'Any aspect can read a construct\'s tags; `RequireExpiresTag` in the lab does exactly that.' }
      ] },
      { id: 'm11-q10', type: 'multi', difficulty: 3, lesson: 'm11-l3', stem: 'The lab app was deployed with `-c stage=prod`. At the end of the session `cdk destroy --all` fails on KlData. Which statements are true? Select all that apply.', options: [
        { text: 'KlData has termination protection in prod, so CloudFormation refuses to delete the stack', correct: true, why: '`KlApp` sets `terminationProtection` on the data stack when the stage is prod.' },
        { text: 'Even with the stack deleted, `kl-orders` and `kl-store-users` stay: `RETAIN` writes `DeletionPolicy: Retain`, and their deletion protection must be turned off before anyone can delete them', correct: true, why: 'Retained resources leave CloudFormation\'s care and keep their data and their bill.' },
        { text: 'The lab\'s `cleanup.sh` turns both protections off and deletes the retained resources that carry `lab=m11`', correct: true, why: 'It is the safety net for exactly this case, and it checks the tag first so it never deletes another lab\'s table.' },
        { text: '`cdk destroy --all -f` deletes retained resources too', correct: false, why: '`-f` only skips the prompt; RETAIN means CloudFormation leaves the resource.' },
        { text: 'Nothing bills after the destroy, because a retained table belongs to no stack', correct: false, why: 'A retained table keeps billing its storage and point-in-time recovery.' }
      ] },
      { id: 'm11-q11', type: 'single', difficulty: 3, lesson: 'm11-l4', stem: 'A test asserts `template.hasResourceProperties("AWS::SQS::QueuePolicy", Map.of("PolicyDocument", Map.of("Statement", List.of(Match.objectLike(Map.of("Effect", "Deny"))))))`. Every queue policy in the template has two statements: a TLS-only deny, then an allow for EventBridge. Does the assertion pass?', options: [
        { text: 'No: a literal list must match in length and order, so a one-element list never matches two statements; use `Match.arrayWith(...)` for a subset', correct: true, why: 'Objects match partially at any depth; lists are the exception ({{lesson:m11-l4}}).' },
        { text: 'Yes: patterns match partially at every depth, lists included', correct: false, why: 'Partial matching applies to objects, not to literal lists.' },
        { text: 'Yes, because `Match.objectLike` makes the whole statement list partial', correct: false, why: '`objectLike` applies to the object it wraps, not to the list around it.' },
        { text: 'No, because `hasResourceProperties` needs every property of the queue policy', correct: false, why: 'The pattern may leave out keys such as `Queues`; only the list is compared exactly.' }
      ] },
      { id: 'm11-q12', type: 'short', difficulty: 1, lesson: 'm11-l4', stem: 'When an unacknowledged cdk-nag error fails `cdk synth`, which file does the CLI write in `cdk.out/` with the findings? Give the file name.', accept: ['validation-report.json', 'cdk.out/validation-report.json', 're:^\\s*(cdk\\.out/)?validation-report\\.json\\s*$'], explain: 'The CLI prints "Synthesis finished with errors", writes `cdk.out/validation-report.json` and exits 1. The cdk-nag README calls the file policy-validation-report.json; the CLI in this course writes validation-report.json ({{lesson:m11-l4}}).' },
      { id: 'm11-q13', type: 'multi', difficulty: 2, lesson: 'm11-l5', stem: '`purvammm/kiranaloop-platform` was created in December 2026. Which conditions belong in the trust policy of `kl-github-deploy`, which only the deploy job with `environment: production` uses? Select all that apply.', options: [
        { text: '`token.actions.githubusercontent.com:aud` equals `sts.amazonaws.com`', correct: true, why: 'The audience that `configure-aws-credentials` requests.' },
        { text: '`token.actions.githubusercontent.com:sub` equals `repo:purvammm@<owner ID>/kiranaloop-platform@<repository ID>:environment:production`', correct: true, why: 'A repository created after 15 July 2026 sends immutable IDs, and an environment job\'s `sub` names the environment.' },
        { text: '`token.actions.githubusercontent.com:ref` equals `refs/heads/main`', correct: true, why: 'The environment `sub` does not mention the branch, so the `ref` claim is the second lock next to the environment\'s branch rule.' },
        { text: '`sub` equals `repo:purvammm/kiranaloop-platform:ref:refs/heads/main`', correct: false, why: 'Module 2\'s name-only branch form: this repository never sends it, so every deploy would be denied.' },
        { text: '`sub` like `repo:purvammm/*`, so any repository of the owner can deploy', correct: false, why: 'Far too broad (a new repository could deploy to production), and new repositories do not send the name-only form anyway.' }
      ] },
      { id: 'm11-q14', type: 'order', difficulty: 2, lesson: 'm11-l5', stem: 'Put the stages of `deploy.yml` in order for a merged pull request.', items: [
        'The merge pushes to `main` and starts `deploy.yml`',
        '`build` runs both test suites and `cdk synth` with no AWS access, and uploads `cdk.out`',
        '`diff` assumes `kl-github-readonly` and writes `cdk diff` into the run summary',
        '`deploy` waits until a required reviewer approves the `production` environment',
        '`deploy` gets its OIDC token, assumes `kl-github-deploy` and runs `cdk deploy --app cdk.out --all`'
      ], explain: 'Build once, show the change, wait for a person, then deploy exactly the assembly that was tested and diffed. The deploy job receives no token before the approval, and it needs no Java ({{lesson:m11-l5}}).' },
      { id: 'm11-q15', type: 'single', difficulty: 2, lesson: 'm11-l3', stem: 'In the lab app, KlApi uses the table, the user pool and its client from KlData through strong references, while KlAsync consumes values weakly (`CrossStackReferences.of(this).consume(ReferenceStrength.WEAK)`). Why the difference?', options: [
        { text: 'An API without its table or pool must be impossible, so CloudFormation should refuse to remove what KlApi imports; consumers in KlAsync come and go, and removing one must never lock KlData', correct: true, why: 'Strong where the protection matters, weak where stacks change often, the trade-off of {{lesson:m11-l3}} applied in the lab.' },
        { text: 'Weak references deploy faster, which suits the stack with more resources', correct: false, why: 'Speed is not the reason; the difference is whether CloudFormation locks the producer.' },
        { text: 'Strong references work only within one Region, and KlAsync may move to ap-south-2', correct: false, why: 'Both stacks are in ap-south-1, and strong cross-Region references exist (with CDK custom resources).' },
        { text: 'With weak references KlAsync no longer depends on KlData, so it can deploy first', correct: false, why: 'The CDK still deploys KlData first; a weak reference removes the lock, not the order.' }
      ] }
    ],
    checkpoint: {
      id: 'm11-checkpoint',
      title: 'Phase 4 checkpoint: application services and infrastructure as code',
      minutes: 60,
      test: [
        { id: 'm11-cp-q01', type: 'short', difficulty: 1, lesson: 'm08-l1', stem: 'A store uploads an invoice PDF and S3 invokes `kl-invoice-parse` asynchronously. The function throws on every attempt. By default, how many times does Lambda **retry** the event before it goes to the on-failure destination?', accept: ['2', 'two', 're:^\\s*(2|two)(\\s+(times|retries))?\\s*$'], explain: 'For asynchronous invocation Lambda retries function errors twice, about one minute and then two minutes later, so the event is tried three times in all; throttles and system errors are retried for up to six hours. Then the event goes to the on-failure destination or DLQ, or is dropped if there is neither ({{lesson:m08-l3}}).' },
        { id: 'm11-cp-q02', type: 'single', difficulty: 2, lesson: 'm08-l3', stem: 'A function reads the `kl-orders` stream through an event source mapping with default settings: no bisect, no retry limit, no maximum record age and no on-failure destination. One stock record makes it throw every time. What happens?', options: [
          { text: 'Lambda retries the same batch until the record expires from the stream after 24 hours, and the records behind it on that shard wait; set bisect, a retry limit or a maximum record age, and an on-failure destination', correct: true, why: 'Stream mappings keep order per shard, so a failing batch holds its shard up ({{lesson:m08-l3}}). The checkpoint\'s consumer bisects, retries three times and then sends the batch\'s details to its DLQ.' },
          { text: 'Lambda retries twice and then drops the record', correct: false, why: 'That is asynchronous invocation. A stream mapping is poll-based and retries until the record expires or a limit you set is reached.' },
          { text: 'The record moves to the table\'s dead-letter queue after three receives', correct: false, why: 'A stream has no redrive policy; `maxReceiveCount` belongs to SQS.' },
          { text: 'Lambda skips the failing record and processes the rest of the shard', correct: false, why: 'Without partial batch responses or bisect, Lambda cannot tell which record failed and retries the whole batch.' }
        ] },
        { id: 'm11-cp-q03', type: 'single', difficulty: 2, lesson: 'm08-l4', stem: 'The mock UPI gateway posts payment callbacks to `kl-upi-callback` through a function URL with auth type `NONE`; the function checks the gateway\'s signature itself. Every callback gets 403 Forbidden and the function\'s log stays empty. Its resource policy has one statement: `lambda:InvokeFunctionUrl` for `*` with the condition `lambda:FunctionUrlAuthType = NONE`. What is missing?', options: [
          { text: 'A second statement that allows `lambda:InvokeFunction` with the condition `lambda:InvokedViaFunctionUrl = true`', correct: true, why: 'A public function URL needs both statements; with only the first, every call is refused before any code runs ({{lesson:m08-l4}}).' },
          { text: 'An IAM role for the gateway with `lambda:InvokeFunctionUrl`', correct: false, why: 'With auth type `NONE` callers do not sign requests, so there is no identity to give a role.' },
          { text: 'A JWT authorizer on the function URL', correct: false, why: 'Function URLs support only `AWS_IAM` and `NONE`; authorizers belong to API Gateway.' },
          { text: 'Reserved concurrency above 0', correct: false, why: 'A throttled call answers 429 Too Many Requests, not 403.' }
        ] },
        { id: 'm11-cp-q04', type: 'single', difficulty: 2, lesson: 'm08-l7', stem: 'Why does `kl-place-order` start `kl-order-saga` with the execution name set to the order ID, such as `ORD-2026-000187`?', options: [
          { text: 'So that a retried request cannot start a second saga for the same order: names stay unique per state machine for 90 days, so a second start with the same name returns the running execution or ExecutionAlreadyExists, never a new one', correct: true, why: 'The business key makes starting the workflow idempotent ({{lesson:m08-l7}}).' },
          { text: 'Step Functions requires every execution name to be a business key', correct: false, why: 'The name is optional; without one Step Functions generates a UUID, which makes every retry a new execution.' },
          { text: 'The name makes the execution an Express workflow, which is cheaper per order', correct: false, why: 'The workflow type is a property of the state machine, not of an execution\'s name.' },
          { text: 'The saga reads the order from the name, so it needs no input', correct: false, why: 'The name is only an identifier; the input carries the store, the lines and the payer.' }
        ] },
        { id: 'm11-cp-q05', type: 'single', difficulty: 3, lesson: 'm08-l5', stem: 'The route `POST /orders` of `kl-orders-api` now requires the scope `orders/write` in its JWT authorizer. A new version of the store app sends the user\'s **ID token**, which is valid, unexpired and issued to the store app\'s client. What does the app get back?', options: [
          { text: '403 Forbidden: the token is trusted, but an ID token carries no `scope` claim, so the route\'s scope check fails; the app must send the access token', correct: true, why: 'ID tokens describe the user to the app; access tokens carry `client_id` and `scope` for APIs ({{lesson:m08-l5}}). A 401 would mean a missing, expired or untrusted token.' },
          { text: '401 Unauthorized, because a JWT authorizer never accepts ID tokens', correct: false, why: 'It accepts an ID token whose `aud` is in its audience list; here only the scope check fails.' },
          { text: '201 Created, because the JWT authorizer checks only the signature and expiry', correct: false, why: 'It also checks the issuer, the audience and the route\'s scopes.' },
          { text: '500 Internal Server Error from the Lambda integration', correct: false, why: 'The authorizer answers before any code runs.' }
        ] },
        { id: 'm11-cp-q06', type: 'match', difficulty: 2, lesson: 'm09-l2', stem: 'Match each KiranaLoop need to the service that fits it best.', pairs: [
          { left: 'Each stock reservation request is processed once, by whichever worker is free, at the workers\' own pace', right: 'An Amazon SQS queue' },
          { left: 'Van positions read by three teams, in order per van, and kept seven days for replays', right: 'Amazon Kinesis Data Streams' },
          { left: '`OrderPlaced` routed by its content to several consumers, with an archive to replay from', right: 'An Amazon EventBridge event bus' },
          { left: 'Order events landed in S3 as compressed files every few minutes, with no consumer code', right: 'Amazon Data Firehose' },
          { left: 'One price-change message copied to several SQS queues with attribute filters, at the lowest price', right: 'An Amazon SNS topic' }
        ], explain: 'A queue serves one pool of workers; a stream keeps ordered records per key for many readers and replays; EventBridge routes on content and archives; Firehose delivers to S3 with buffering; SNS fans one message out cheaply ({{lesson:m09-l2}}, {{lesson:m09-l3}}, {{lesson:m09-l4}}).' },
        { id: 'm11-cp-q07', type: 'single', difficulty: 2, lesson: 'm09-l5', stem: 'Which KiranaLoop flow belongs in an orchestration (a Step Functions workflow) rather than in choreography (events on `kl-orders-bus`)?', options: [
          { text: 'Placing an order: reserve the stock, take the UPI payment, then confirm, or release the stock if the payment fails', correct: true, why: 'Steps that must run in order, with compensation, belong in one definition with Retry, Catch and an execution history per order ({{lesson:m09-l5}}).' },
          { text: 'Sending the store owner an SMS after an order is placed', correct: false, why: 'An independent reaction: a consumer of `OrderPlaced` on the bus.' },
          { text: 'Counting orders per city for analytics', correct: false, why: 'Another independent consumer; analytics must never hold the order up.' },
          { text: 'Flagging stock that falls below its reorder level', correct: false, why: 'The low-stock consumer reacts to the table\'s stream on its own; nothing waits for it.' }
        ] },
        { id: 'm11-cp-q08', type: 'multi', difficulty: 2, lesson: 'm09-l4', stem: 'The Firehose stream `kl-orders-parquet` must turn JSON `OrderPlaced` events into Parquet files in S3. What does it need? (Choose three.)', options: [
          { text: 'A schema in an AWS Glue table', correct: true, why: 'Format conversion reads the columns and types from a Glue table.' },
          { text: 'A buffer size of at least 64 MiB', correct: true, why: 'Conversion needs large buffers, so the files are worth querying.' },
          { text: 'Amazon S3 as the destination', correct: true, why: 'Parquet and ORC conversion delivers only to S3.' },
          { text: 'A Lambda function that writes the Parquet files', correct: false, why: 'Firehose converts JSON itself; a Lambda transformation is needed only when the input is not JSON.' },
          { text: 'An Amazon MSK cluster in front of Firehose', correct: false, why: 'Producers or an EventBridge rule send records straight to Firehose; MSK is for teams that need Kafka.' }
        ] },
        { id: 'm11-cp-q09', type: 'single', difficulty: 3, lesson: 'm09-l1', stem: '`kl-inventory-q`, a standard queue, keeps messages 4 days, and its DLQ `kl-inventory-dlq` was also left at 4 days. A message failed for 3 days before its third receive moved it to the DLQ. When does it expire from the DLQ?', options: [
          { text: 'About one day after it arrived there, because in a standard queue a moved message keeps its original enqueue time', correct: true, why: 'The DLQ\'s retention counts from when the message was first sent, so give DLQs the 14-day maximum ({{lesson:m09-l1}}).' },
          { text: 'Four days after it arrived in the DLQ', correct: false, why: 'The retention clock is not reset when a standard queue moves a message.' },
          { text: 'Never, because messages in a DLQ do not expire', correct: false, why: 'A DLQ is an ordinary queue with its own retention period.' },
          { text: 'At once, because it is already older than the DLQ\'s retention', correct: false, why: 'Three days is less than four, so one day remains.' }
        ] },
        { id: 'm11-cp-q10', type: 'short', difficulty: 2, lesson: 'm10-l2', stem: 'The catalogue service runs 8 tasks with the capacity provider strategy `FARGATE` base 2 weight 1 and `FARGATE_SPOT` weight 1. How many tasks run on `FARGATE_SPOT`?', accept: ['3', 'three', 're:^\\s*(3|three)(\\s+tasks?)?\\s*$'], explain: 'The base comes first: 2 tasks on FARGATE. The other 6 are shared by weight, 1 to 1: 3 more on FARGATE and 3 on FARGATE_SPOT. So 5 run on Fargate and 3 on Spot ({{lesson:m10-l2}}).' },
        { id: 'm11-cp-q11', type: 'single', difficulty: 2, lesson: 'm10-l2', stem: 'A two-task ECS service has `minimumHealthyPercent` 100 and `maximumPercent` 100. You update it to a new task definition revision and the deployment makes no progress at all. Why?', options: [
          { text: 'ECS may not stop an old task (the floor is two healthy tasks) or start a new one (the ceiling is two running tasks); allow a maximum of 200% or a lower minimum', correct: true, why: 'With the defaults, 100% and 200%, ECS starts the new tasks first and stops the old ones when the new ones are healthy ({{lesson:m10-l2}}).' },
          { text: 'The deployment circuit breaker is off', correct: false, why: 'The circuit breaker stops a failing deployment; this one cannot start a task that could fail.' },
          { text: 'The new revision must be registered under a new family name', correct: false, why: 'Revisions of one family are exactly what a service rolls between.' },
          { text: 'A two-task service can only use blue/green deployments', correct: false, why: 'A rolling update works with the default 200% maximum.' }
        ] },
        { id: 'm11-cp-q12', type: 'single', difficulty: 2, lesson: 'm10-l1', stem: 'Tasks of the ECS service `kl-orders` must call the catalogue service by a short name, with retries that skip failing tasks and per-service metrics, and without paying for another load balancer. Which option fits?', options: [
          { text: 'ECS Service Connect', correct: true, why: 'ECS adds a proxy to each task that answers `http://catalogue`, retries, skips failing tasks and reports metrics, at no extra charge beyond the CPU and memory the proxy uses ({{lesson:m10-l1}}).' },
          { text: 'An internal Application Load Balancer', correct: false, why: 'It serves any caller in the VPC, but adds load balancer hours and capacity units ({{price:elb.alb.hour}} plus LCUs).' },
          { text: 'Service discovery with AWS Cloud Map', correct: false, why: 'DNS returns task addresses, but the client must retry and cope with DNS caching itself, and there are no per-service metrics.' },
          { text: 'A public Network Load Balancer in front of the catalogue', correct: false, why: 'Public, billed by the hour, and service-to-service calls have no business on the internet.' }
        ] },
        { id: 'm11-cp-q13', type: 'single', difficulty: 2, lesson: 'm10-l3', stem: 'A task definition must run exactly the image bits that passed the release tests, even if someone later pushes a new image under the same tag. Which image reference guarantees that?', options: [
          { text: 'The digest: `kl-catalogue@sha256:…`', correct: true, why: 'A digest is the hash of the image manifest, so it always means the same bits; a tag is a name that can move unless the repository\'s tags are immutable ({{lesson:m10-l3}}).' },
          { text: 'The tag `kl-catalogue:latest`', correct: false, why: 'The most movable reference of all: every push can change it.' },
          { text: 'A version tag such as `kl-catalogue:1.6.0` in a repository with mutable tags', correct: false, why: 'With mutable tags a later push can move 1.6.0 to other bits.' },
          { text: 'The repository URI without a tag', correct: false, why: 'Without a tag the pull uses `latest`.' }
        ] },
        { id: 'm11-cp-q14', type: 'single', difficulty: 2, lesson: 'm11-l1', stem: 'An update of `KlApi` completes, and ten minutes later the 5xx alarm on `kl-orders-api` fires because of that change. Which CloudFormation feature would have rolled the update back on its own?', options: [
          { text: `A rollback trigger on that alarm, with a monitoring period that covers the ten minutes (up to {{fact:values.cfn.rollbackMonitoringMaxMinutes}})`, correct: true, why: `CloudFormation watches up to {{fact:values.cfn.rollbackTriggersMax}} alarms during the operation and for the monitoring period after it, and rolls back if one fires ({{lesson:m11-l1}}).` },
          { text: 'Termination protection on the stack', correct: false, why: 'It only stops the stack from being deleted.' },
          { text: '`--disable-rollback`', correct: false, why: 'It keeps what a failed operation created; it never undoes a successful one.' },
          { text: 'Drift detection', correct: false, why: 'It reports changes made outside CloudFormation; it does not watch alarms.' }
        ] },
        { id: 'm11-cp-q15', type: 'single', difficulty: 3, lesson: 'm11-l3', stem: '`KlAsync` reads the stream ARN of `kl-orders` with `Fn::GetStackOutput`. To start a test with an empty table, a teammate deletes the dev stack KlData (`aws cloudformation delete-stack --stack-name KlData`, which nothing blocks) and deploys only KlData again. The new table has a new stream. What happens to the stream consumer in KlAsync?', options: [
          { text: 'Its event source mapping keeps the old stream\'s ARN, because a weak reference is resolved only when KlAsync is created or updated; it gets no records until KlAsync is deployed again', correct: true, why: 'Weak references never lock and never update the consumer ({{lesson:m11-l3}}). Deploy with `--all`, which updates KlAsync after KlData.' },
          { text: 'CloudFormation refuses to delete KlData while KlAsync uses its outputs', correct: false, why: 'That protection comes from an export and `Fn::ImportValue`, which weak references do not create.' },
          { text: 'CloudFormation updates KlAsync automatically after KlData is deployed', correct: false, why: 'A stack changes only when someone deploys it.' },
          { text: 'Lambda follows the table to its new stream', correct: false, why: 'A mapping is tied to one stream ARN, and a new table has a new stream.' }
        ] },
        { id: 'm11-cp-q16', type: 'short', difficulty: 2, lesson: 'm11-l4', stem: 'Which `Match` method of the CDK assertions library compares a JSON document stored as a string, such as the `Pattern` of a Lambda event filter or a state machine definition, as a parsed object? Give the method name.', accept: ['serializedJson', 'Match.serializedJson', 're:^\\s*(match\\.)?serializedjson(\\(\\))?\\s*$'], explain: '`Match.serializedJson(pattern)` parses the string and matches it like any other pattern, so the order of keys in the string does not matter ({{lesson:m11-l4}}). The checkpoint\'s unit test uses it for the consumer\'s filter.' },
        { id: 'm11-cp-q17', type: 'order', difficulty: 2, lesson: 'm11-l5', stem: 'Put the steps of the deploy job\'s sign-in to AWS in order, from the approval to the deployment.', items: [
          'A reviewer approves the `production` environment, and the deploy job starts',
          'The job, which has `permissions: id-token: write`, asks GitHub for a signed OIDC token',
          '`configure-aws-credentials` sends the token to AWS STS in `AssumeRoleWithWebIdentity` for `kl-github-deploy`',
          'STS checks the trust policy: `aud`, the immutable `sub` ending in `:environment:production`, and `ref`',
          'The job gets credentials for one hour, and `cdk deploy` assumes the CDK bootstrap roles with them'
        ], explain: 'No key is stored anywhere: the token exists only after the approval, and the role\'s trust policy decides which tokens it accepts. The deploy role itself may only assume the bootstrap roles ({{lesson:m11-l5}}).' },
        { id: 'm11-cp-q18', type: 'multi', difficulty: 2, lesson: 'm11-l5', stem: 'Which statements about CloudFormation and the CDK compared with Terraform are true? (Choose two.)', options: [
          { text: 'CloudFormation keeps each stack\'s state in the service; Terraform keeps it in a state file that the team stores, locks and protects, and that can hold secrets', correct: true, why: 'The difference that matters most for a small team ({{lesson:m11-l5}}).' },
          { text: 'A failed CloudFormation update rolls back, while a failed `terraform apply` stops where it failed and you fix forward', correct: true, why: 'Rollback is built into stack operations.' },
          { text: 'CDK for Terraform is the current way to write Terraform in Java', correct: false, why: 'It was archived on 10 December 2025; Terraform configurations are written in HCL.' },
          { text: 'Terraform 1.6 and later is licensed under MPL 2.0', correct: false, why: 'Terraform moved to the Business Source License 1.1; OpenTofu is the MPL 2.0 fork.' }
        ] },
        { id: 'm11-cp-q19', type: 'multi', difficulty: 3, lesson: 'm11-l5', stem: 'Which settings keep code that nobody has approved away from KiranaLoop\'s deploy credentials? Select all that apply.', options: [
          { text: '`kl-github-deploy` trusts only a `sub` ending in `:environment:production` together with `ref` = `refs/heads/main`', correct: true, why: 'A pull request job\'s token says `:pull_request`, so it can never assume the deploy role.' },
          { text: 'Pull request jobs use `kl-github-readonly`, which may assume only the CDK lookup role', correct: true, why: 'The diff a reviewer reads needs read access, nothing more.' },
          { text: 'GitHub gives pull requests from forks no OIDC token, and `pr.yml` skips their diff job', correct: true, why: 'Their `id-token: write` is turned into read.' },
          { text: 'Running the diff of fork pull requests with `pull_request_target` and a checkout of their code, so that it gets credentials', correct: false, why: 'That runs untrusted code with the base repository\'s privileges: never combine the two.' },
          { text: 'Storing the deploy role\'s ARN as a secret instead of a repository variable', correct: false, why: 'A role ARN is an identifier, not a credential; hiding it protects nothing.' }
        ] },
        { id: 'm11-cp-q20', type: 'single', difficulty: 2, lesson: 'm11-l4', stem: 'A pull request renames the log group of `kl-place-order`. All unit tests pass, but `cdk diff --method=template --fail-on destructive` in `pr.yml` exits 1. What does the exit status tell the reviewer?', options: [
          { text: 'The deploy would replace a resource: a log group cannot be renamed in place, so CloudFormation would delete the old group and its records. Merge only if that is intended, with the `allow-destructive` label after reading the diff', correct: true, why: '`--fail-on destructive` exits 1 only for a replace, delete or orphan ({{lesson:m11-l4}}, {{lesson:m11-l5}}).' },
          { text: 'The diff job has no permission to read the deployed stack', correct: false, why: 'A permission problem fails with an error message; exit 1 with this option means a destructive change was found.' },
          { text: 'A cdk-nag rule failed', correct: false, why: 'cdk-nag runs during the synth of the `verify` job, before the diff.' },
          { text: 'The template changed at all', correct: false, why: 'That is `--fail` or `--fail-on any-change`; `destructive` ignores additions and in-place changes.' }
        ] }
      ],
      practical: {
        title: 'Add the low-stock consumer to the CDK app, deliver it, prove it, destroy it',
        brief: `Distributors restock a kirana store from its low-stock list: the sparse index GSI2 of \`kl-orders\`, where a stock item appears only while its \`qty\` is below its \`reorderLevel\` (Module 7). Nothing keeps that list up to date yet. {{lesson:m07-l8}} designed the consumer that should, and the lab left an extension point for it at the top of \`KlAsyncStack.java\`. Your job: add it to KlAsync as code, with a unit test, deliver it through the pipeline, show it working in your account, then destroy the environment.

**Requirements.**

1. Use **way B** of the extension point: a consumer of the \`kl-orders\` stream. Before you write code, write two or three sentences on why the stream fits this signal better than way A (\`OrderPlaced\` on \`kl-orders-bus\`) and better than polling GSI2 on a schedule.
2. The function is ready-made: \`labs/m11-cdk/checkpoint/assets/low-stock\` holds \`low_stock.py\` and its unit tests. It decides from each stock item's new image, sets or removes the GSI2 keys with conditional writes, and reports the first record it could not process. Name it \`kl-low-stock\` and its failure queue \`kl-low-stock-dlq\`, so that \`checkpoint/check.sh\` finds them.
3. Change KlAsync only, below the line \`EXTENSION POINT\`. Permissions come from grants only, and cdk-nag must pass, with every acknowledgement on the construct it concerns and a reason a reviewer can check.
4. Write a JUnit test that proves what the stack promises: which records wake the function, what the function may write, where failures go, and that KlAsync does not lock KlData.
5. Deploy only through the pipeline: a pull request whose checks pass, a merge, and your approval of \`production\`.
6. Show it working with \`./checkpoint/check.sh\` in your account and keep its output. Then \`cdk destroy --all\`, and prove that nothing is left.

Allow about 35 minutes after the test. Nothing here bills by the hour, but destroy the stacks the same day. \`labs/m11-cdk/checkpoint/solution/\` holds the model answer's Java files: open them only after you have written your own. Write your evidence down before you open the model answer.`,
        steps: [
          `### 1. Add the function and run its tests (about 3 minutes)

Start from your repository \`~/kiranaloop-platform\` as the lab left it, with every test green. The handler leaves the old image aside on purpose: it acts on the new image and on whether \`GSI2PK\` is already there, so an item that went low before the consumer existed is put right by its next change. Its own write produces one more stream record, and that record changes nothing. Copy it and run its tests. They need only Python 3.11 or newer and no AWS libraries.`,
          { type: 'code', lang: 'bash', code: `cd ~/kiranaloop-platform
cp -r ~/aws-course/labs/m11-cdk/checkpoint/assets/low-stock assets/
python3 -m unittest discover -s assets/low-stock -v`, run: { id: 'm11-checkpoint-handler', env: 'bash', transcript: true, setup: REPO_COPY, timeout: 300 } },
          `### 2. Write the consumer and its test (about 15 minutes)

Add one construct to KlAsync, below \`// EXTENSION POINT\`, and keep the rest of the app as it is. What the stack must promise:

- **Which records wake the function.** A \`DynamoEventSource\` on \`props.orders()\` from \`LATEST\`, with a filter: sort keys that start with \`STOCK#\` and a new image that has \`qty\`, which leaves out REMOVE records.
- **Where failures go.** Partial batch responses, bisect, three retries, then an \`SqsDlq\` on \`kl-low-stock-dlq\` (14 days, SSE-SQS, TLS only).
- **What the function may write.** \`UpdateItem\` on \`kl-orders\`, from a grant. Use \`Lambdas.logGroup\` and \`Lambdas.role\` as KlApiStack does. Package \`assets/low-stock\` without its tests.
- **What cdk-nag says.** Read every finding before you acknowledge anything.

Then write a JUnit test class for those promises.

Watch for four traps. A DynamoDB mapping filters only on the \`dynamodb\` key of a record. \`FilterCriteria.filter(...)\` turns your Java map into the pattern text in iteration order, and \`Map.of\` with two keys can change that order between runs. The lab's own extension-point test already adds a construct called \`LowStock\` to KlAsync. And \`orders.grant(...)\` also covers \`…/index/*\`.`,
          `### 3. Run the tests: predict what breaks (about 5 minutes)

Before you run \`mvn test\`, predict which existing tests your change breaks, and why. This is what the model answer broke. Your list may differ if your design differs.`,
          { type: 'code', lang: 'bash', code: String.raw`cd ~/kiranaloop-platform
grep -n -A1 'EXTENSION POINT: new consumers' src/main/java/com/kiranaloop/cdk/KlAsyncStack.java
mvn -q -B test 2>&1 | sed -n '/^\[ERROR\] Failures:/,/^\[ERROR\] Tests run:/p' | grep -E '^\[ERROR\]   Kl|^  /Outputs/|^\[ERROR\] Tests run:'`, run: { id: 'm11-checkpoint-break', env: 'bash', transcript: true, setup: MODEL_CODE, timeout: 900, expectExit: 'nonzero', normalize: TIMES } },
          `Three lab tests fail, each for a real reason:

- One counted six queues in KlAsync, and there are now seven.
- One required every queue policy to admit an EventBridge rule. The new DLQ only refuses requests without TLS, because Lambda sends to it with the function's role.
- The KlData snapshot shows three new outputs without \`Export\`: the values that KlAsync now reads weakly.

Scope the first two assertions to the bus consumers instead of deleting them. Then read the snapshot change, and update the snapshot only once you can explain every line of it.`,
          `### 4. Fix the tests, update the snapshot and synthesise (about 5 minutes)

Once the two assertions are scoped, update the snapshot on purpose and run every test again: the model answer ends with 32 tests in six classes. Then synthesise with cdk-nag and read what the CDK wrote for the consumer.`,
          { type: 'code', lang: 'bash', code: `cd ~/kiranaloop-platform
mvn -q -B test -Dsnapshot.update=true 2>&1 | grep 'Snapshot written'
mvn -q -B test
grep -h 'Tests run' target/surefire-reports/*.txt`, run: { id: 'm11-checkpoint-tests', env: 'bash', transcript: true, setup: MODEL_TEST_FIX, timeout: 900, normalize: TIMES } },
          { type: 'code', lang: 'bash', code: String.raw`cd ~/kiranaloop-platform
export AWS_REGION=ap-south-1   # as in the workflows: the CDK CLI passes it to the app as CDK_DEFAULT_REGION
cdk synth --no-notices -q 2>&1 | grep -c -E '^(ERROR|WARNING)'
jq -r 'to_entries[] | .key as $path | .value[] | select(.type == "aws:cdk:acknowledged-rules") | .data | to_entries[] | "\($path)  \(.key)\n  reason: \(.value)"' cdk.out/KlAsync.metadata.json
jq -r '"KlAsync deploys after: \([.artifacts.KlAsync.dependencies[] | select(endswith(".assets") | not)] | join(", "))"' cdk.out/manifest.json
jq -c '.Resources[] | select(.Type == "AWS::Lambda::EventSourceMapping") | .Properties | {EventSourceArn, StartingPosition, FilterCriteria, BisectBatchOnFunctionError, MaximumRetryAttempts}' cdk.out/KlAsync.template.json
jq -c '.Resources[] | select(.Type == "AWS::IAM::Policy" and (.Properties.Roles[0].Ref | startswith("LowStockStreamRole"))) | .Properties.PolicyDocument.Statement[] | {Action, Resource}' cdk.out/KlAsync.template.json`, run: { id: 'm11-checkpoint-synth', env: 'bash', transcript: true, timeout: 900 } },
          `The synth reports no error or warning. Two acknowledgements remain, each on its own construct: \`AwsSolutions-IAM5[Resource::*]\` on the role, for \`dynamodb:ListStreams\`, and \`AwsSolutions-SQS3\` on the failure queue, which cdk-nag does not recognise as a DLQ. KlAsync now deploys after KlData: a weak reference keeps the order but adds no lock. The mapping reads the stream through \`Fn::GetStackOutput\`. The role holds four DynamoDB statements: \`ListStreams\` on \`*\`, three stream reads on the stream, and \`UpdateItem\` on the table only.

### 5. Rehearse in AWS Emulator (optional, about 5 minutes)

The rehearsal plays the pipeline's part on your laptop. \`~/kiranaloop-main\` is your repository as \`main\` has it (create it with \`git worktree add ~/kiranaloop-main main\`); here it was a copy of the lab's \`solution/\`. Deploy it first, then diff and deploy your branch as an update, the way \`pr.yml\` and \`deploy.yml\` will. Start AWS Emulator in another terminal and run \`source ~/aws-course/labs/tools/emulator-env.sh\` in this one. The output below is real output from AWS Emulator.`,
          { type: 'code', lang: 'bash', code: String.raw`cd ~/kiranaloop-main
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
cdk bootstrap "aws://$ACCOUNT/ap-south-1" --no-notices 2>&1 | tail -1
cdk deploy --all --require-approval never --no-notices 2>&1 | grep -E '✅|Total time'`, run: { id: 'm11-checkpoint-main', env: 'emulator', transcript: true, setup: MAIN_COPY, timeout: 1500 } },
          { type: 'code', lang: 'bash', code: String.raw`cd ~/kiranaloop-platform
cdk diff --method=template --fail-on destructive --no-notices > diff.txt 2>&1; status=$?
grep -E '^Stack |^There were no|^IAM Statement Changes|^\[[+~-]\]|requires replacement|Number of stacks' diff.txt
echo "exit status: $status"
cdk deploy --all --require-approval never --no-notices 2>&1 | grep -E '✅|Total time'
cd ~/aws-course/labs/m11-cdk
./checkpoint/check.sh`, run: { id: 'm11-checkpoint-check', env: 'emulator', transcript: true, timeout: 1500, normalize: CHECK } },
          `What to notice:

- **The diff is what a reviewer reads in \`pr.yml\`.** It shows only additions: three outputs in KlData, and in KlAsync seven resources and their IAM statements. Nothing is replaced, so \`--fail-on destructive\` exits 0.
- **The deploy is an update.** KlNetwork and KlApi have no changes.
- **\`check.sh\` checks the setup first.** The function, the mapping and its filter, the failure settings, the DLQ and the role are as the stack promised.
- **Then it places an order through \`kl-order-saga\`.** The saga's \`ReserveStock\` takes poha from 14 to 9 packs, below its reorder level of 12, and the item appears on the store's low-stock list. A delivery takes it off again, and the DLQ stays empty.

AWS Emulator cannot run the Java \`kl-place-order\`, so the script starts the saga directly, as the Module 8 lab rehearsed. In your account the same script runs unchanged.`,
          `### 6. Deliver it through the pipeline (about 10 minutes)

Add the handler's tests to the gate first. They are not part of \`mvn test\`, so put one step into the \`verify\` job of \`pr.yml\` and the \`build\` job of \`deploy.yml\`, after the Maven steps. GitHub's Ubuntu runners have Python 3 installed.`,
          { type: 'code', lang: 'yaml', illustrative: 'A change to the lab\'s workflow files; workflows run only on GitHub, which the build sandbox cannot reach.', code: `      - name: Unit tests of kl-low-stock
        run: python3 -m unittest discover -s assets/low-stock -v` },
          `If you destroyed the lab's stacks, deploy \`main\` as it is first, so that your pull request's diff shows only your change: run \`gh workflow run deploy.yml\`, approve, and wait for the four ✅ lines. Then open the pull request. Read its summary as a reviewer would, merge it, approve \`production\` and watch the deploy.`,
          { type: 'code', lang: 'bash', illustrative: 'Needs your GitHub repository and a real AWS account; the build sandbox has neither.', code: `cd ~/kiranaloop-platform
git switch -c low-stock-consumer
git add assets/low-stock src .github
git commit -m "Low-stock consumer: kl-low-stock reads the kl-orders stream and keeps GSI2 right"
git push -u origin low-stock-consumer
gh pr create --fill --base main
gh pr checks --watch
gh pr merge --squash --delete-branch
gh run watch "$(gh run list --workflow deploy.yml --limit 1 --json databaseId --jq '.[0].databaseId')"` },
          `### 7. Show it working in your account (about 3 minutes)

Run the same check with your \`kl-dev\` credentials and keep its output with the run link of \`deploy.yml\`. The function's own log shows its two decisions.`,
          { type: 'code', lang: 'bash', illustrative: 'Needs the stacks that deploy.yml deployed in your AWS account; the rehearsal in step 5 ran the same script against AWS Emulator.', code: `aws login --profile kl-dev --remote
export AWS_PROFILE=kl-dev
cd ~/aws-course/labs/m11-cdk
./checkpoint/check.sh | tee ~/m11-checkpoint-evidence.txt
aws logs tail /aws/lambda/kl-low-stock --since 15m --format short` },
          `### 8. Destroy it (about 5 minutes)

Destroy from your laptop with your \`kl-dev\` credentials, as at the end of the lab, then prove that nothing is left. \`check.sh --destroyed\` covers the consumer, and \`verify.sh --destroyed\` covers the rest and runs the sweep. The two OIDC roles and the provider stay: they are free, and the P3 capstone deploys through them. \`DELETE_PIPELINE_ROLES=1 ./cleanup.sh\` removes them when you no longer need them. This is the rehearsal's output; in your account the commands are the same.`,
          { type: 'code', lang: 'bash', code: `cd ~/kiranaloop-platform
cdk destroy --all -f --no-notices 2>&1 | grep -E '✅|❌'
cd ~/aws-course/labs/m11-cdk
./verify.sh --destroyed
./checkpoint/check.sh --destroyed`, run: { id: 'm11-checkpoint-destroy', env: 'emulator', transcript: true, timeout: 900, normalize: [['sweep: \\S+ \\d{2}:\\d{2} UTC', 'sweep: <time> UTC']] } },
          { type: 'callout', kind: 'cost', title: 'What the consumer costs', md: `Nothing in the change bills by the hour. Each test run invokes \`kl-low-stock\` a few times, at {{price:lambda.requests.million}} per million requests and {{price:lambda.gbsecond.arm}} per GB-second on arm64, well inside Lambda's always-free allowance. Lambda's reads of a DynamoDB stream are not charged. Each crossing of the reorder level costs one write, at {{price:ddb.ondemand.wru.million}} per million write request units, and an empty DLQ costs nothing. The environment around it is the lab's, so destroy it the same day.` }
        ],
        checklist: [
          'Explains in two or three sentences why the kl-orders stream fits the low-stock signal and why OrderPlaced events (no qty, published before the reservation, nothing for deliveries) and polling GSI2 do not',
          'Added the consumer below the EXTENSION POINT line of KlAsync only: KlData gained three plain outputs and no export, KlAsync contains no Fn::ImportValue, KlNetwork and KlApi are unchanged',
          'The mapping reads only stock records (a filter on the dynamodb key: SK prefix STOCK# and NewImage.qty existing), from LATEST, with partial batch responses, bisect, three retries and kl-low-stock-dlq (14 days, encrypted, TLS only)',
          'Every permission comes from a grant or an event source: stream reads on the stream, UpdateItem on kl-orders and nothing else in DynamoDB, the function\'s own log group, no AWS managed policy',
          'cdk-nag passes; each remaining finding is acknowledged on its construct with a checkable reason (AwsSolutions-IAM5[Resource::*] for ListStreams, AwsSolutions-SQS3 for the on-failure queue), and none that a one-line fix would remove',
          'A new JUnit class asserts the mapping, the function\'s DynamoDB actions, the function and its log group, and the outputs of KlData; the two broken lab tests were scoped, not deleted; the snapshot was updated only after reading its three new lines',
          'The handler\'s Python tests pass and run in both workflows next to the Maven tests',
          'The pull request\'s checks passed and its diff showed only additions; the merge was approved in production and deploy.yml deployed it through kl-github-deploy',
          'check.sh passed in your account: an order through kl-order-saga took PR-POHA-500G below its reorder level, GSI2 listed it within seconds, a delivery took it off, the DLQ stayed empty; the output is kept with the run link',
          'cdk destroy --all ran, and verify.sh --destroyed (with the sweep) and check.sh --destroyed passed'
        ],
        model: `**Why the stream (way B).** The low-stock signal is a change to a stock item, and only \`kl-orders\` sees every change, whoever makes it: the saga's \`ReserveStock\`, a compensating \`ReleaseStock\` and a distributor's delivery. The stream carries the item's new image, with \`qty\` and \`reorderLevel\`, in order per item. An \`OrderPlaced\` event carries neither number. It is published before the stock is reserved (a failed payment gives the stock back), and no event at all comes for a delivery, so a bus consumer could add items to GSI2 but never take them off. Polling GSI2 on a schedule cannot work either: GSI2 is the output, and an item appears there only after something writes its keys.

**The change to KlAsync** is one line below the extension point:

\`\`\`java
        // EXTENSION POINT: new consumers go here (see the comment at the top of this file).
        new LowStockConsumer(this, "LowStockStream", props.orders());
\`\`\`

The id \`LowStock\` is taken: the lab's way A test adds a bus consumer of that name to the same stack.

**The construct** (\`checkpoint/solution/src/main/java/com/kiranaloop/cdk/LowStockConsumer.java\`, imports left out):

\`\`\`java
public class LowStockConsumer extends Construct {
    static final String FUNCTION_NAME = "kl-low-stock";
    private final Function function;
    private final Queue failures;

    public LowStockConsumer(final Construct scope, final String id, final ITable orders) {
        super(scope, id);
        failures = Queue.Builder.create(this, "Failures").queueName("kl-low-stock-dlq")
                .retentionPeriod(Duration.days(14)).encryption(QueueEncryption.SQS_MANAGED).enforceSsl(true).build();
        LogGroup logs = Lambdas.logGroup(this, "Logs", FUNCTION_NAME);
        Role role = Lambdas.role(this, "Role", logs);
        function = Function.Builder.create(this, "Function").functionName(FUNCTION_NAME)
                .runtime(Runtime.PYTHON_3_15).architecture(Architecture.ARM_64).handler("low_stock.handler")
                .code(Code.fromAsset("assets/low-stock", AssetOptions.builder()
                        .exclude(List.of("test_*.py", "__pycache__")).build()))
                .memorySize(128).timeout(Duration.seconds(10))
                .environment(Map.of("TABLE_NAME", orders.getTableName()))
                .role(role).logGroup(logs).build();

        Map<String, Object> stockChange = new LinkedHashMap<>();     // the same pattern text on every synth
        stockChange.put("Keys", Map.of("SK", Map.of("S", FilterRule.beginsWith("STOCK#"))));
        stockChange.put("NewImage", Map.of("qty", Map.of("N", FilterRule.exists())));
        function.addEventSource(DynamoEventSource.Builder.create(orders)
                .startingPosition(StartingPosition.LATEST)
                .filters(List.of(FilterCriteria.filter(Map.of("dynamodb", stockChange))))
                .batchSize(100).reportBatchItemFailures(true).bisectBatchOnError(true).retryAttempts(3)
                .onFailure(new SqsDlq(failures)).build());

        ITable ordersTableOnly = Table.fromTableArn(this, "OrdersTableOnly", orders.getTableArn());
        ordersTableOnly.grant(function, "dynamodb:UpdateItem");     // the table, without .../index/*

        Validations.of(role).acknowledge(Acknowledgment.builder().id("AwsSolutions-IAM5[Resource::*]")
                .reason("The DynamoDB event source grants dynamodb:ListStreams, which supports no resource-level "
                        + "permissions; the other stream actions name the kl-orders stream only, and UpdateItem names the table only.")
                .build());
        Validations.of(failures).acknowledge(Acknowledgment.builder().id("AwsSolutions-SQS3")
                .reason("kl-low-stock-dlq is itself a dead-letter queue: the on-failure destination of the kl-low-stock event "
                        + "source mapping. cdk-nag recognises only queues named in another queue's redrive policy as DLQs.")
                .build());
    }
}
\`\`\`

Four decisions to defend in a review:

- **The filter uses only the \`dynamodb\` key.** The Lambda guide says DynamoDB mappings filter on that key alone, so the pattern tests the sort key prefix and the existence of \`NewImage.qty\`, which REMOVE records lack. It does not test \`eventName\`, as lesson 7.8's sketch did. Order items, idempotency records and reservations never wake the function.
- **The imported view of the table** gives a grant without \`…/index/*\`. \`orders.grant(...)\` with an acknowledgement is acceptable too, but cdk-nag names that finding after the \`Fn::GetStackOutput\` (stack, Region and a hashed output name), so an acknowledgement of exactly that finding breaks when any of them changes.
- **The \`LinkedHashMap\`.** \`FilterCriteria.filter\` writes the map in iteration order, and \`Map.of\` with two keys may change that order between JVM runs, which would update the mapping on every deploy.
- **The DLQ receives a summary, not the records.** For a stream mapping, Lambda sends the shard, the sequence numbers and the error to \`kl-low-stock-dlq\`, and you replay from the stream within its 24 hours. The function's conditional writes make a replay harmless.

**The unit test** (\`LowStockConsumerTest\`, four tests). The first pins what wakes the function and where failures go:

\`\`\`java
async.hasResourceProperties("AWS::Lambda::EventSourceMapping", Map.of(
        "FunctionName", Map.of("Ref", Match.stringLikeRegexp("LowStockStreamFunction.*")),
        "EventSourceArn", Map.of("Fn::GetStackOutput", Match.objectLike(Map.of("StackName", "KlData"))),
        "StartingPosition", "LATEST",
        "FilterCriteria", Map.of("Filters", List.of(Map.of("Pattern", Match.serializedJson(Map.of("dynamodb", Map.of(
                "Keys", Map.of("SK", Map.of("S", List.of(Map.of("prefix", "STOCK#")))),
                "NewImage", Map.of("qty", Map.of("N", List.of(Map.of("exists", true)))))))))),
        "FunctionResponseTypes", List.of("ReportBatchItemFailures"),
        "BisectBatchOnFunctionError", true,
        "MaximumRetryAttempts", 3,
        "DestinationConfig", Map.of("OnFailure", Map.of("Destination",
                Map.of("Fn::GetAtt", List.of(Match.stringLikeRegexp("LowStockStreamFailures.*"), "Arn"))))));
\`\`\`

The other three tests cover the rest:

- The DynamoDB actions of the role are exactly \`DescribeStream\`, \`GetRecords\`, \`GetShardIterator\`, \`ListStreams\` and \`UpdateItem\`, with \`UpdateItem\` on one resource that is not an index.
- The function runs python3.15 on arm64, and its log group keeps logs 7 days.
- KlData gains three \`PublishOutput…\` outputs with no export, and still has the four exports KlApi imports.

In \`KlAsyncStackTest\`, the queue count becomes 7. The policy assertion becomes \`resourcePropertiesCountIs(…, 6)\` for the bus consumers' queues, plus one assertion that \`kl-low-stock-dlq\`'s policy holds only the TLS deny. The snapshot change was the three outputs and nothing else. Next to the handler's 7 Python tests, the app now has 32 JUnit tests in six classes (step 4).

**The pipeline.** In the pull request, \`verify\` runs the Python tests, \`mvn test\` and the synth. \`diff\` shows what the rehearsal in step 5 showed: three new outputs in KlData, and in KlAsync seven new resources and their IAM statements, with no replacement, so it exits 0. After the merge, \`deploy.yml\` builds once, waits for your approval and updates KlData and KlAsync through \`kl-github-deploy\`, while KlNetwork and KlApi show no changes. The build sandbox has no GitHub or AWS account, so this part was not run.

**The evidence.** In your account \`check.sh\` prints the same 12 PASS lines and "All checks passed: the low-stock consumer works" as the real AWS Emulator output in step 5. The order runs through \`kl-order-saga\` (\`SUCCEEDED\`), and \`ReserveStock\` takes 14 packs down to 9, against a reorder level of 12. \`PR-POHA-500G\` is on \`LOWSTOCK#ST-PUN-0042\` in GSI2 within seconds, and a delivery of 20 packs takes it off again. Both decisions are in \`/aws/lambda/kl-low-stock\`, and the DLQ stays empty. Keep that output with the link to the deploy run.

**The destroy.** \`cdk destroy --all\` removes the four stacks. \`verify.sh --destroyed\` passes with a clean sweep, and \`check.sh --destroyed\` finds no function, mapping, log group or queue of the consumer, as in the rehearsal's output in step 8.

**What this proves.** The stream consumer plugged in at the extension point without touching KlData's code. Weak references let KlData publish three outputs and lock nothing, so the consumer can be removed later by reverting the pull request, with no "Cannot delete export". Tests, cdk-nag and the diff caught what a review needs to see before a deploy, and the deploy credentials existed only after a person approved.`
      }
    }
  });
})();
