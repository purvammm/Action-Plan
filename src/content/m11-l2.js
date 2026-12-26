/* Lesson 11.2: CDK concepts and bootstrapping (apps, stacks, constructs L1–L3, environments, synth, diff, deploy,
   destroy, bootstrapping and the CDKToolkit stack, assets, context, CLI and library versioning). The CDK lifecycle
   runs for real against AWS Emulator 1.0.1367 with CDK CLI 2.1152.0 and aws-cdk-lib 2.279.0; the other examples
   are local Maven and cdk runs. Every run copies labs/tools/cdk-java-template into its own working directory. */
COURSE.addLessons('m11', [{
  id: 'm11-l2',
  num: '11.2',
  title: 'CDK concepts and bootstrapping',
  minutes: 60,
  label: 'Core',
  prereqs: ['m11-l1', 'm02-l4'],
  exam: ['2.2', '1.1'],
  simple: `With the AWS CDK you describe infrastructure in Java instead of YAML. Your program builds a tree of objects called constructs, and \`cdk synth\` runs it to write ordinary CloudFormation templates. \`cdk deploy\` hands those templates to CloudFormation, which does the work you saw in 11.1. Once in each account and Region, \`cdk bootstrap\` creates a small stack with a bucket and some IAM roles that every later deployment uses.`,
  analogy: {
    text: `Think of a drawing office that prints building drawings from a design program. You write the design once, with loops, functions and checks, and the printer (\`cdk synth\`) produces the drawings that the contractor (CloudFormation) works from. Bootstrapping is setting up a site office on each plot before building starts: a store room for materials such as Lambda code (the assets bucket) and passes for the delivery crew (the deployment roles).`,
    limit: `A printer prints the same drawing every time, but the CDK runs your program again on every synth, so anything that changes between runs (a random suffix, a timestamp, a fresh lookup) changes the drawing and can replace real resources.`
  },
  how: [
    `### What the CDK adds, and what it does not
The {{term:AWS CDK}} (Cloud Development Kit) is a library plus a command-line tool. It does not deploy anything itself: everything still becomes a CloudFormation stack, with the change sets, rollback, drift and retention policies from {{lesson:m11-l1}}. What you gain is a programming language around the template: types and auto-completion, loops and methods for repeated parts, defaults written by AWS, computed permissions, and unit tests ({{lesson:m11-l4}}).

### Apps, stacks and constructs
A **construct** is a Java object that stands for one or more AWS resources. Every construct is created with three arguments: a **scope** (its parent), an **id** (unique among its siblings) and **props** (its configuration, built with a builder). The parents form a tree:

- The \`App\` is the root. \`KlApp.main\` in every \`base-cdk/\` folder creates one.
- A \`Stack\` is a construct directly under the app; each one becomes one CloudFormation stack (\`KlTemplate\`, and later \`KlData\`, \`KlAsync\`).
- Constructs inside a stack become resources. One \`Bucket\` construct with \`autoDeleteObjects(true)\` becomes five resources in the template project: the bucket, its policy, and a custom resource with its own Lambda function and role that empties the bucket before deletion.

The path of a construct in the tree (\`KlTemplate/LabBucket/Resource\`) decides the resource's logical ID: \`LabBucket6E1759C5\` is the readable part plus an eight-character hash of the full path. Rename an id or move a construct to another parent and the logical ID changes, so CloudFormation sees one resource removed and a new one added. Values that exist only after deployment (a generated bucket name, an ARN) are **tokens**: placeholders that synth turns into \`Ref\` and \`Fn::GetAtt\`.

### Three levels of construct
{{term:L1 construct}}s (\`CfnQueue\`, \`CfnBucket\`) are generated from the CloudFormation resource specification: exactly the properties of one resource type, no defaults, available within about a week of a new CloudFormation feature. {{term:L2 construct}}s (\`Queue\`, \`Bucket\`, \`Table\`) are written by the CDK team: intent-based props, secure defaults, and helper methods such as \`grantSendMessages\` and \`metricApproximateNumberOfMessagesVisible\`. {{term:L3 construct}}s, also called patterns, build a whole architecture from a few lines. The test below asks each level what it put into a template.`,
    { type: 'example', title: 'What one construct of each level synthesises', intro: `A throwaway JUnit test in the template project (\`labs/tools/cdk-java-template\`, copied into the working directory). \`Template.fromStack\` synthesises one stack in memory, with no AWS calls; the test prints the resources by type. Each level gets its own \`App\`, because a construct tree cannot change after it has been synthesised.`,
      tabs: [
        { label: 'ConstructLevelsTest.java', lang: 'java', file: 'kl-cdk/src/test/java/com/kiranaloop/cdk/ConstructLevelsTest.java', code: `package com.kiranaloop.cdk;

import java.util.Map;
import java.util.TreeMap;
import org.junit.jupiter.api.Test;
import software.amazon.awscdk.App;
import software.amazon.awscdk.Stack;
import software.amazon.awscdk.assertions.Template;
import software.amazon.awscdk.services.ecs.ContainerImage;
import software.amazon.awscdk.services.ecs.patterns.ApplicationLoadBalancedFargateService;
import software.amazon.awscdk.services.ecs.patterns.ApplicationLoadBalancedTaskImageOptions;
import software.amazon.awscdk.services.sqs.CfnQueue;
import software.amazon.awscdk.services.sqs.DeadLetterQueue;
import software.amazon.awscdk.services.sqs.Queue;

/** Prints what one construct of each level adds to a template. */
class ConstructLevelsTest {

    private static void report(String label, Stack stack) {
        @SuppressWarnings("unchecked")
        Map<String, Map<String, Object>> resources =
                (Map<String, Map<String, Object>>) Template.fromStack(stack).toJSON().get("Resources");
        Map<String, Integer> byType = new TreeMap<>();
        resources.values().forEach(r -> byType.merge((String) r.get("Type"), 1, Integer::sum));
        System.out.printf("%s: %d resources %s%n", label, resources.size(), byType);
    }

    @Test
    void oneConstructPerLevel() {
        Stack l1 = new Stack(new App(), "L1");
        CfnQueue.Builder.create(l1, "Notifications").queueName("kl-notifications-q").build();
        report("L1 CfnQueue", l1);

        Stack l2 = new Stack(new App(), "L2");
        Queue dlq = Queue.Builder.create(l2, "NotificationsDlq").queueName("kl-notifications-q-dlq").enforceSsl(true).build();
        Queue.Builder.create(l2, "Notifications").queueName("kl-notifications-q").enforceSsl(true)
                .deadLetterQueue(DeadLetterQueue.builder().queue(dlq).maxReceiveCount(5).build())
                .build();
        report("L2 Queue + DLQ", l2);

        Stack l3 = new Stack(new App(), "L3");
        ApplicationLoadBalancedFargateService.Builder.create(l3, "Catalogue")
                .taskImageOptions(ApplicationLoadBalancedTaskImageOptions.builder()
                        .image(ContainerImage.fromRegistry("public.ecr.aws/docker/library/nginx:stable"))
                        .containerPort(80)
                        .build())
                .build();
        report("L3 ApplicationLoadBalancedFargateService", l3);
    }
}` },
        { label: 'Maven', lang: 'bash', code: `cd kl-cdk
mvn -q -B test -Dtest=ConstructLevelsTest`, run: { id: 'm11-l2-levels', env: 'bash', transcript: true, timeout: 600, setup: 'mkdir -p kl-cdk && cp -rn "$REPO/labs/tools/cdk-java-template/." kl-cdk/' } }
      ],
      after: `The L1 queue is exactly one resource. The L2 queue with a DLQ is four: \`enforceSsl(true)\` added a queue policy that denies requests without TLS to each queue. The L3 pattern made 37 resources from one statement, including a VPC with **two NAT gateways** and an internet-facing load balancer, because that is its default when you give it no VPC. Idle, that is about {{cost:vpc.nat.zonal.hour * 730 * 2 + elb.alb.hour * 730 + vpc.ipv4.hour * 730 * 4}} a month (NAT gateways, load balancer and four public IPv4 addresses) before the first request or the Fargate task. Higher levels save code, not money: read what they create.` },
    `### Environments
An **environment** is an account and a Region. A stack with \`env\` set is environment-specific: the CDK knows the Region's Availability Zones, can look up existing resources (\`Vpc.fromLookup\`), and refuses to deploy to a different account by mistake. A stack without \`env\` is environment-agnostic: the account and Region become the pseudo parameters \`\${AWS::AccountId}\` and \`\${AWS::Region}\`, lookups fail, and a VPC gets only two AZs. The KiranaLoop apps read \`CDK_DEFAULT_ACCOUNT\` and \`CDK_DEFAULT_REGION\`, which the CLI fills in from the profile you run it with, and default the Region to ap-south-1. Production apps write the account ID into the code, so that the wrong profile fails instead of deploying.

### The CLI: from Java to a stack
| Command | What it does | Calls AWS? |
| --- | --- | --- |
| \`cdk init app --language java\` | creates a Maven project like the template | no |
| \`cdk ls\`, \`cdk synth\` | run the app (the \`app\` command in \`cdk.json\`) and write the {{term:cloud assembly}} to \`cdk.out/\`: one template per stack, an assets manifest, \`manifest.json\`, \`tree.json\` | only for context lookups |
| \`cdk diff\` | compares the new templates with the deployed stacks (by default it asks CloudFormation for a change set, to learn about replacements), or with a file given by \`--template\` | read-only |
| \`cdk deploy\` | synthesises, publishes assets, then creates and executes a change set per stack; asks before IAM or security group changes that widen access | yes |
| \`cdk destroy\` | deletes the stacks; resources with a retain policy stay | yes |
| \`cdk bootstrap\` | creates or upgrades the CDKToolkit stack | yes |
| \`cdk context\` | shows or clears values cached in \`cdk.context.json\` | no |`,
    { type: 'diagram', kind: 'sequence', id: 'm11-l2-d1', title: 'What cdk deploy does', desc: 'Four participants: you running the cdk CLI, your Java app run by Maven, the bootstrap assets bucket and CloudFormation. First the CLI runs the app command from cdk.json, mvn compile exec:java, and the app writes cdk.out with the templates, the assets manifest and manifest.json. The CLI then assumes the file-publishing role from the bootstrap stack through AWS STS and uploads each asset and the template to the assets bucket, under a name made from its hash. Next it assumes the deploy role and asks CloudFormation to create and execute a change set, passing the CloudFormation execution role. CloudFormation creates the resources while acting as that execution role, and streams stack events and outputs back to the CLI.',
      actors: ['You: cdk CLI', 'Java app (Maven)', 'Assets bucket', 'CloudFormation'],
      steps: [
        { from: 0, to: 1, label: 'run "app": mvn -e -q compile exec:java' },
        { from: 1, to: 0, label: 'cdk.out: templates, assets, manifest', style: 'dashed' },
        { note: 'assume file-publishing-role (STS)', at: 0 },
        { from: 0, to: 2, label: 'PutObject <hash>.zip and <hash>.json' },
        { note: 'assume deploy-role (STS)', at: 0 },
        { from: 0, to: 3, label: 'CreateChangeSet, ExecuteChangeSet' },
        { note: 'acts as cfn-exec-role', at: 3 },
        { from: 3, to: 0, label: 'stack events, outputs', style: 'dashed' }
      ] },
    `### Bootstrapping and the CDKToolkit stack
{{term:CDK bootstrapping}} prepares one environment. \`cdk bootstrap aws://ACCOUNT/REGION\` deploys a CloudFormation stack called \`CDKToolkit\` from a template that ships with the CLI. CLI {{fact:versions.cdkCli}} ships template version {{fact:values.cdk.bootstrapVersion}}, and every name contains the qualifier \`{{fact:values.cdk.bootstrapQualifier}}\`:

| Resource | Name | Used for |
| --- | --- | --- |
| S3 bucket | \`cdk-hnb659fds-assets-ACCOUNT-REGION\` | file assets and templates; versioned, encrypted, Block Public Access, old versions expire after 30 days; \`DeletionPolicy: Retain\` |
| ECR repository | \`cdk-hnb659fds-container-assets-ACCOUNT-REGION\` | Docker image assets; immutable tags |
| Roles | \`cdk-hnb659fds-file-publishing-role-…\`, \`…-image-publishing-role-…\`, \`…-lookup-role-…\`, \`…-deploy-role-…\`, \`…-cfn-exec-role-…\` | upload assets, read context, start deployments, and the role CloudFormation acts as |
| SSM parameter | \`/cdk-bootstrap/hnb659fds/version\` | the bootstrap version; synthesised templates check it with a \`Rules\` section |

Bootstrap each account and Region once before its first deployment, including us-east-1 for CloudFront certificate stacks and ap-south-2 before Module 13's DR work. Running it again upgrades the stack in place. Never delete it: deployments fail, and the retained bucket blocks a fresh bootstrap until you empty and delete it by hand.

The roles are a security boundary. By default the \`cfn-exec-role\` has AdministratorAccess, so anyone who can assume the deploy role can create anything, IAM included. That is why Module 2's \`kl-github-deploy\` role may do nothing except \`sts:AssumeRole\` on \`cdk-hnb659fds-*\`. \`--cloudformation-execution-policies\` narrows the execution role, \`--trust\` lets a pipeline account deploy here, and \`--termination-protection\` protects the stack. The current template rejects \`AssumeRole\` calls that carry an external ID, and it creates no customer managed KMS key unless you ask for one with \`--bootstrap-customer-key\`.

### Assets and context
An **asset** is a local file or folder that a stack needs: Lambda code, a JAR, a directory of web pages (a file asset, zipped, uploaded to the bucket under its content hash) or a \`Dockerfile\` (an image asset, built with Docker in WSL 2 and pushed to the repository). Changed code means a new hash, so CloudFormation updates the function.

**Context** is key-value input to the app. It comes from \`cdk.json\` (the template keeps two feature flags and the \`lab\` key there), from \`-c key=value\` on the command line (always a string, as in \`-c expires=2026-12-28\`), and from \`cdk.context.json\`, where the CLI caches lookups such as AZs and VPC IDs so that later synths give the same result. Commit both files. **Feature flags** are context keys that switch on newer default behaviour. The CLI's "85 feature flags are not configured" notice means that the template's \`cdk.json\` sets only two of them, so the others keep their original defaults; turning one on can change synthesised templates, so adopt them one at a time, with a diff.

### Two version numbers
The construct library is the Maven artifact \`software.amazon.awscdk:aws-cdk-lib\`, pinned in \`pom.xml\` at {{fact:versions.cdkLib}}. The CLI is the npm package \`aws-cdk\`, here {{fact:versions.cdkCli}}. Since February 2025 they are released separately, and the CLI's numbers start at 2.1000.0. They meet in the cloud assembly: aws-cdk-lib {{fact:versions.cdkLib}} writes schema {{fact:values.cdk.cloudAssemblySchema}}, and a CLI deploys only schemas it knows. The rule: a library version works with the CLI that was current when it was released and with every newer CLI. So upgrade the CLI whenever you like; change the library version deliberately, in a reviewed commit, and read the diff it causes.`
  ],
  examples: [
    {
      title: 'Bootstrap, deploy and destroy KlTemplate in AWS Emulator',
      intro: `Real output from AWS Emulator, which accepts bootstraps and deployments from the unmodified CDK CLI. The working directory holds a copy of \`labs/tools/cdk-java-template\`, the app that every \`base-cdk/\` folder started from. In your account the commands are the same; the account ID comes from \`sts get-caller-identity\`. \`--require-approval never\` is only here because nobody can answer the prompt in an automated run: in your terminal, read the IAM changes and answer.`,
      tabs: [
        { label: 'cdk CLI', lang: 'bash', code: `cd kl-cdk
cdk --version
grep -m1 '<cdk.version>' pom.xml
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
cdk bootstrap "aws://$ACCOUNT/ap-south-1" --no-notices 2>&1 | tail -n 1
aws cloudformation describe-stacks --stack-name CDKToolkit --query 'Stacks[0].Outputs[].[OutputKey,OutputValue]' --output text
aws iam list-roles --query "Roles[?starts_with(RoleName, 'cdk-')].RoleName" --output text | tr '\\t' '\\n'
cdk deploy -c expires=2026-12-28 --require-approval never --no-notices 2>&1 | grep -E '✅|BucketName'
aws s3 ls "s3://cdk-hnb659fds-assets-$ACCOUNT-ap-south-1/"
aws cloudformation describe-stack-resources --stack-name KlTemplate \\
  --query 'StackResources[].[LogicalResourceId,ResourceType]' --output text
cdk destroy -f --no-notices 2>&1 | tail -n 1
aws cloudformation describe-stacks --query 'Stacks[].StackName' --output text`, run: { id: 'm11-l2-lifecycle', env: 'emulator', transcript: true, timeout: 600, setup: 'mkdir -p kl-cdk && cp -rn "$REPO/labs/tools/cdk-java-template/." kl-cdk/', normalize: [['kltemplate-labbucket[0-9a-z]+-[0-9a-z]+', 'kltemplate-labbucket<id>']] } }
      ],
      after: `What to notice:

- Two version numbers: the CLI says 2.1152.0, the library in \`pom.xml\` says 2.279.0, and they work together.
- The bootstrap stack reports \`BootstrapVersion\` 34, the assets bucket and repository names, and \`FileAssetKeyArn\` \`AWS_MANAGED_KEY\`: the bucket is encrypted with the AWS managed key for S3, so there is no customer managed key with a monthly fee. The five \`cdk-hnb659fds-*\` roles are the ones a pipeline assumes.
- \`cdk deploy\` uploaded two objects to the assets bucket before CloudFormation started: the template (\`.json\`) and the zipped code of the custom resource that empties the bucket (\`.zip\`), each named by its hash. The stack then had the five resources from the \`Bucket\` construct plus \`CDKMetadata\`, which reports the construct library version to AWS (\`--no-version-reporting\` leaves it out).
- \`cdk destroy\` deleted KlTemplate, and the bucket went with it, because the template uses \`RemovalPolicy.DESTROY\` with \`autoDeleteObjects\`. CDKToolkit stays, as it should: later labs reuse it.`
    },
    {
      title: 'Read the cloud assembly, then diff a rename before you deploy it',
      intro: `A local run, with no AWS account: \`cdk synth\` needs credentials only for lookups, and the template has none. Without credentials the account is unknown, so the manifest shows \`\${AWS::AccountId}\`; the Region comes from \`AWS_REGION\`, which your \`kl-dev\` profile normally provides. The last step renames one construct id, the kind of tidy-up that looks harmless in a code review, and asks \`cdk diff\` what it would do to a deployed stack, using the template saved before the change.`,
      tabs: [
        { label: 'cdk CLI', lang: 'bash', code: `cd kl-cdk
export AWS_REGION=ap-south-1
cdk synth --no-notices -q
ls cdk.out
jq -r '.Resources | to_entries[] | "\\(.key)  \\(.value.Type)  \\(.value.Metadata["aws:cdk:path"])"' cdk.out/KlTemplate.template.json
jq '.artifacts.KlTemplate.properties | {assumeRoleArn, requiresBootstrapStackVersion}' cdk.out/manifest.json
jq -r '.files[] | "\\(.displayName) -> \\(.destinations[].bucketName)"' cdk.out/KlTemplate.assets.json
cp cdk.out/KlTemplate.template.json deployed.json
sed -i 's/"LabBucket"/"InvoiceBucket"/' src/main/java/com/kiranaloop/cdk/TemplateStack.java
cdk diff --no-notices --template deployed.json KlTemplate 2>&1 | sed -n '/^Resources/,/^Outputs/p'`, run: { id: 'm11-l2-synth-diff', env: 'bash', transcript: true, timeout: 600, setup: 'mkdir -p kl-cdk && cp -rn "$REPO/labs/tools/cdk-java-template/." kl-cdk/' } }
      ],
      after: `What to notice:

- \`cdk.out\` is the cloud assembly: one template per stack, the assets manifest, the zipped asset folder, \`manifest.json\`, \`tree.json\` (the construct tree) and the cdk-nag \`validation-report.json\`.
- Each logical ID is the construct path made readable plus a hash, and each resource carries its path in \`aws:cdk:path\` metadata: that is how you find the Java line behind a resource in a CloudFormation error.
- The manifest names the deploy role from the bootstrap stack and requires bootstrap version 6 or later; the assets manifest sends the code zip and the template to the bootstrap bucket.
- The rename produced **destroy** for the bucket, its policy and its custom resource, and three new resources under new logical IDs. Deployed, that replaces the bucket, and \`autoDeleteObjects\` would delete every object in the old one. A one-word change in Java, a data-loss event in AWS: this is why every deploy starts with \`cdk diff\` ({{lesson:m11-l4}}).`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `\`KlTemplate\` is deployed and its bucket holds files. A colleague renames the construct id from \`LabBucket\` to \`InvoiceBucket\` (nothing else changes) and runs \`cdk deploy\`. What happens?`, options: [
      { text: 'CloudFormation creates a new bucket under a new logical ID and deletes the old bucket and, through autoDeleteObjects, every object in it.', correct: true, why: 'The logical ID comes from the construct path. A new path is a new resource; the old one is removed, and its removal policy (DESTROY with autoDeleteObjects) empties and deletes it.' },
      { text: 'Nothing changes in AWS: ids are only Java names.', correct: false, why: 'Construct ids are part of the path, and the path decides the logical ID that CloudFormation tracks.' },
      { text: 'CloudFormation renames the bucket in place.', correct: false, why: 'Bucket names cannot be changed, and CloudFormation sees two different logical IDs, not a rename.' },
      { text: 'The deploy fails because two buckets cannot exist in one stack.', correct: false, why: 'A stack can hold many buckets; the new one is created before the old one is deleted.' }
    ] },
    { type: 'fill', prompt: `\`cdk ___\` runs your app and writes the templates to \`cdk.out\` without deploying anything. \`cdk ___\` compares them with what is deployed. The stack that bootstrapping creates is called ___ by default.`, answers: [['synth', 'synthesize', 'synthesise'], ['diff'], ['CDKToolkit', 'cdktoolkit']], explain: `synth produces the cloud assembly (templates, assets manifest, manifest.json); diff compares with the deployed stacks or a saved template; cdk bootstrap deploys the CDKToolkit stack with the assets bucket, the ECR repository, the roles and the version parameter.` },
    { type: 'order', prompt: 'Put what `cdk deploy` does in order.', items: [
      'Run the app command from cdk.json, which writes the cloud assembly to cdk.out',
      'Assume the file-publishing role and upload assets and templates to the bootstrap bucket',
      'Assume the deploy role from the bootstrap stack',
      'Create a change set for the stack, passing the CloudFormation execution role',
      'Execute the change set and stream the stack events',
      'Print the stack outputs'
    ], explain: 'Synthesis always comes first. Assets must be in the bucket before CloudFormation creates resources that point at them, and CloudFormation acts as the execution role, not as you.' }
  ],
  mistakes: [
    { mistake: `Raising \`<cdk.version>\` in \`pom.xml\` while keeping an old CLI, then seeing "Cloud assembly schema version mismatch".`, fix: `Upgrade the CLI (\`npm install -g aws-cdk\`); a newer CLI always works with older libraries. Keep the library pinned to an exact version and change it in its own commit with a \`cdk diff\`.` },
    { mistake: `Deploying to a Region that was never bootstrapped (us-east-1 for a certificate stack, ap-south-2 for DR) and getting "SSM parameter /cdk-bootstrap/hnb659fds/version not found".`, fix: `Bootstrap every account and Region the app deploys to: \`cdk bootstrap aws://ACCOUNT/ap-south-2\`. It is cheap, and safe to run again.` },
    { mistake: `Deleting the CDKToolkit stack to tidy up after a lab.`, fix: `Keep it; it costs almost nothing when idle. If it was deleted, the retained \`cdk-hnb659fds-assets-…\` bucket must be emptied and deleted before \`cdk bootstrap\` works again. Turn on \`--termination-protection\`.` },
    { mistake: `Renaming construct ids or moving constructs between parents while refactoring, which replaces the resources behind them.`, fix: `Treat ids of stateful constructs as permanent. Run \`cdk diff\` before every deploy and stop at any unexpected destroy or replacement of a table, bucket or database.` },
    { mistake: `Putting values that change on every run into props: a random suffix, today's date, a "latest" lookup without caching.`, fix: `Keep synth deterministic: pass inputs as context (\`-c expires=…\`), let the CLI cache lookups in \`cdk.context.json\`, and commit \`cdk.json\` and \`cdk.context.json\`.` }
  ],
  production: `### Treat the deploy role as an administrator
Out of the box, whoever can assume \`cdk-hnb659fds-deploy-role\` can deploy anything the execution role allows, which is AdministratorAccess. In shared accounts, bootstrap with \`--cloudformation-execution-policies\` that cover only the services the apps use (or a permissions boundary), let CI assume only the \`cdk-hnb659fds-*\` roles, and keep human access to them for break-glass use. Companies with many accounts bootstrap them all at once with StackSets and use \`--trust\` so one pipeline account can deploy into the others.

### Pin, then upgrade on purpose
Pin \`aws-cdk-lib\`, \`constructs\` and plugins to exact versions; Maven has no lock file. Let a bot propose upgrades; each upgrade is a pull request whose \`cdk diff\` shows what changed in the templates. Upgrade the CLI in CI images freely. New CDK feature flags change synthesised output, so adopt them one at a time.

### Keep synth reproducible and fast
Synth runs your code on every command: keep it free of network calls and randomness. Commit \`cdk.context.json\`. CI caches the Maven repository so that synth takes seconds.

### Cost
The bootstrap stack costs very little: S3 storage for assets (old versions expire after 30 days, and \`cdk gc\` deletes unused assets), no KMS key by default, and an empty ECR repository unless you use image assets. The cost risk is in what L3 constructs create by default: read the resource list, set \`natGateways(0)\` or pass an existing VPC, and price it with {{cost:vpc.nat.zonal.hour * 730}} per NAT gateway-month in mind.

### Review before approval
\`cdk deploy\` asks for approval only for security-widening changes by default (\`--require-approval broadening\`). \`--require-approval destructive\` asks instead before any replacement, deletion or orphaned resource, and \`any-change\` before every change. Pipelines replace the prompt with a reviewed diff and an approval step ({{lesson:m11-l5}}).`,
  deeper: `### The phases of synth
\`app.synth()\` walks the tree in four phases: **construct** (your code runs), **prepare** (aspects run, such as the tagging in every \`KlApp\`; lesson {{lesson:m11-l3}}), **validate** (construct checks and policy validation plugins such as cdk-nag, which can fail the synth), and **synthesize** (writing \`cdk.out\`). Errors that mention a construct path come from these phases, before AWS is involved.

### Tokens in Java
\`bucket.getBucketName()\` returns a string such as \`\${Token[TOKEN.214]}\` at synth time. You can pass it around and concatenate it, but you cannot inspect it: \`substring\` or \`equals\` on a token works on the placeholder, not the real name. Use \`Fn.split\` and \`Fn.select\` to build values that CloudFormation computes.

### Escape hatches
When an L2 lacks a property, reach the L1 beneath it: \`((CfnBucket) bucket.getNode().getDefaultChild()).addPropertyOverride("…", value)\`. \`overrideLogicalId\` pins a logical ID during a refactoring, so that a moved construct keeps its resource.

### Faster development loops
\`cdk deploy --hotswap\` updates Lambda code and some other properties directly through service APIs, bypassing CloudFormation, which causes drift: development only. \`cdk deploy --express\` uses CloudFormation's express mode (June 2026), which reports completion once configuration is applied and disables rollback by default. \`cdk watch\` redeploys on every file save.

### Synthesizers and qualifiers
The default stack synthesizer is what needs the bootstrap roles and bucket. \`CliCredentialsStackSynthesizer\` deploys with your own credentials instead of the roles, and a custom \`--qualifier\` lets two teams keep separate bootstrap stacks in one account; the app must then use the same qualifier.`,
  interview: {
    answer: `I use the CDK because it gives me CloudFormation with a real language around it: typed constructs with secure defaults, generated least-privilege IAM through grant methods, loops instead of copy-paste, and unit tests. The app synthesises plain CloudFormation, so deployments still get change sets, rollback and drift detection, and I always read cdk diff first. Bootstrapping prepares each account and Region once: the CDKToolkit stack holds the assets bucket, an ECR repository and five roles, including the deploy role CI assumes and the execution role CloudFormation acts as. Because that execution role has administrator rights by default, I narrow it in shared accounts and let the pipeline assume only those roles.`,
    followups: [
      { q: 'What is in cdk.out?', a: 'The cloud assembly: one CloudFormation template per stack, an assets manifest saying which files and images go to which bucket or repository, the zipped assets themselves, manifest.json with the deploy role and the required bootstrap version, and tree.json with the construct tree.' },
      { q: 'Why do the CLI and the library have different version numbers?', a: 'Since February 2025 they are released independently; the CLI line starts at 2.1000.0. A library works with the CLI that was current at its release and any newer one, because the CLI reads every older cloud assembly schema. So I upgrade the CLI freely and pin the library.' }
    ]
  },
  recall: {
    line: 'Construct tree (App → Stack → constructs; path → logical ID) → cdk synth → cloud assembly → cdk deploy (assets → bootstrap bucket, change set via deploy role, CloudFormation acts as cfn-exec role). Bootstrap once per account and Region. Upgrade the CLI freely, pin the library.',
    cards: [
      { front: 'L1, L2 and L3 constructs?', back: 'L1: generated Cfn* classes, one CloudFormation resource, no defaults. L2: curated classes with defaults and helpers (grant*, metric*). L3: patterns that build several resources, such as ApplicationLoadBalancedFargateService (37 resources, including two NAT gateways).' },
      { front: 'What does cdk bootstrap create?', back: 'The CDKToolkit stack: assets bucket cdk-hnb659fds-assets-ACCOUNT-REGION, ECR repository, five roles (file-publishing, image-publishing, lookup, deploy, cfn-exec) and the SSM parameter /cdk-bootstrap/hnb659fds/version. Once per account and Region.' },
      { front: 'Where does a CDK logical ID come from?', back: 'From the construct path in the tree plus a hash of it. Renaming an id or moving a construct changes the logical ID, so CloudFormation replaces the resource.' },
      { front: 'CDK CLI and aws-cdk-lib versions: which rule?', back: 'Separate releases since February 2025 (CLI 2.1000.0 onwards). A library version works with the CLI current at its release and any newer CLI, through the cloud assembly schema. Upgrade the CLI any time; pin the library.' }
    ]
  },
  quick: [
    { id: 'm11-l2-q1', type: 'single', stem: 'You are about to deploy a copy of KlData to ap-south-2 (Hyderabad) for the first time, from an account already bootstrapped in ap-south-1. What must happen first?', options: [
      { text: 'Run cdk bootstrap aws://ACCOUNT/ap-south-2.', correct: true, why: 'Bootstrapping is per environment (account and Region). ap-south-2 needs its own CDKToolkit stack, bucket and roles.' },
      { text: 'Nothing: bootstrapping covers the whole account.', correct: false, why: 'Each Region needs its own bootstrap stack; the deploy would fail looking for the version parameter in ap-south-2.' },
      { text: 'Copy the ap-south-1 assets bucket to ap-south-2.', correct: false, why: 'The bucket is created by bootstrapping the new Region; you never copy it by hand.' },
      { text: 'Upgrade the CDK CLI to a version that supports ap-south-2.', correct: false, why: 'The CLI supports all Regions; the missing piece is the environment\'s bootstrap stack.' }
    ] },
    { id: 'm11-l2-q2', type: 'multi', stem: 'Which statements about construct levels are true? (Choose two.)', options: [
      { text: 'L1 constructs map one to one to CloudFormation resource types and are generated from the resource specification.', correct: true, why: 'Cfn* classes expose exactly the properties of their resource type.' },
      { text: 'An L3 pattern can create resources that bill by the hour, such as NAT gateways, without your asking for them.', correct: true, why: 'ApplicationLoadBalancedFargateService creates a VPC with two NAT gateways when you give it no VPC.' },
      { text: 'L2 constructs are deployed directly by the CDK without CloudFormation.', correct: false, why: 'Every level synthesises to CloudFormation; the CDK never deploys resources itself.' },
      { text: 'You must choose one level for a whole app.', correct: false, why: 'Levels mix freely; an L2 sits on an L1 you can reach through getDefaultChild().' }
    ] },
    { id: 'm11-l2-q3', type: 'short', stem: 'What is the default name of the CloudFormation stack that `cdk bootstrap` creates?', accept: ['CDKToolkit', 'cdktoolkit', 'the CDKToolkit stack'], explain: 'CDKToolkit, unless you pass --toolkit-stack-name. It holds the assets bucket, the ECR repository, the roles and the version parameter.' }
  ],
  refs: [
    { title: 'AWS CDK bootstrapping', url: 'https://docs.aws.amazon.com/cdk/v2/guide/bootstrapping.html' },
    { title: 'AWS CDK Constructs', url: 'https://docs.aws.amazon.com/cdk/v2/guide/constructs.html' },
    { title: 'AWS CDK versioning and stability', url: 'https://docs.aws.amazon.com/cdk/v2/guide/versioning.html' }
  ]
}]);
