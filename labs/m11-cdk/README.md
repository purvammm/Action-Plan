# Lab 11: KiranaLoop as one CDK app: tested, checked by cdk-nag, deployed through OIDC

> Generated from the course content by `tools/build.mjs`. Edit `src/content/`, not this file.

**Module:** 11 · Infrastructure as code with CloudFormation and CDK  
**Time:** about 60 minutes  
**Portfolio project:** P3 (M11 infrastructure as code)

## Goal

Rebuild what Modules 3 and 7 to 9 built by hand as one CDK app in Java, and deliver it the way lesson 11.5 (Delivery pipelines with GitHub Actions and OIDC) designed: from GitHub Actions, through an OIDC deploy role, after a person has read the diff. The app has four stacks in the package `com.kiranaloop.cdk`. **KlNetwork** holds `kl-vpc` with the Module 3 subnets and two free gateway endpoints. **KlData** holds `kl-orders` with GSI1 and the sparse GSI2 of Module 7, and the user pool `kl-store-users`. **KlApi** holds the order path of the Module 8 lab: `kl-orders-api` with its JWT authorizer, `kl-place-order` (Java 25, SnapStart) and `kl-order-saga`. **KlAsync** holds the fan-out of the Module 9 lab: `kl-orders-bus`, its archive and three queues with dead-letter queues. Every permission comes from a grant, every resource gets the course tags through aspects, and unit tests, a snapshot test and cdk-nag check the app before anything reaches AWS. You rehearse the whole life cycle in AWS Emulator, then push to the repository `purvammm/kiranaloop-platform`, approve the deploy and destroy everything again.

## Done when

`cdk synth` passes the cdk-nag AWS Solutions checks with four acknowledgements, each with a written reason on the construct it concerns. The unit tests pass: 28 for the app (fine-grained assertions on every stack, one snapshot, cdk-nag, tags and removal policies) and 12 for `kl-place-order`. A run of `deploy.yml` in `purvammm/kiranaloop-platform` deploys all four stacks through `kl-github-deploy` after you approve the `production` environment, with no AWS keys stored anywhere. `verify.sh` then passes: the four stacks are `CREATE_COMPLETE` or `UPDATE_COMPLETE`, the table has both GSIs and point-in-time recovery, the API requires its authorizer, the saga, bus, archive, queues and DLQs are there, a test event reaches all three queues, and the deploy role trusts the repository by its immutable IDs. Finally `cdk destroy --all` deletes the four stacks, and `./verify.sh --destroyed` finds no stack, no named resource and a clean sweep.

## How this lab was tested

Tested on 26 December 2026 in the build sandbox, which has no AWS account and no GitHub Actions. In the example runner: the Maven builds and unit tests of `solution/` (28 tests in five classes, aws-cdk-lib 2.279.0, cdk-nag 3.1.0, JUnit 6.1.3) and of its function `assets/place-order` (12 tests, copied from the Module 8 lab); `cdk synth` with CDK CLI 2.1152.0, which built the function with Maven and ran cdk-nag; `starter/`, which compiles while six of its 28 tests and the synth fail on the five exercises. `tools/cdk-check.sh labs/m11-cdk/solution` passed (unit tests, and synth with cdk-nag: four templates). Against AWS Emulator 1.0.1367 with the unmodified CDK CLI: `cdk bootstrap`, `cdk deploy --all` (all four stacks `CREATE_COMPLETE` in under a minute), `pipeline-roles.sh` with example repository IDs, `cdk diff --fail-on destructive` on a copy of the app with a renamed log group (exit status 1), `verify.sh`, `cdk destroy --all`, `verify.sh --destroyed` with the sweep, and `cleanup.sh`. The outputs on this page come from those runs. AWS Emulator creates the java25 function with SnapStart, its version and the alias but cannot run Java, so nothing on this page invokes `kl-place-order`. It also applies the queues' TLS-only deny statement to EventBridge's own deliveries, so a published event reaches no queue there (a probe without that statement delivered it); `verify.sh` skips its live fan-out check in the emulator for that reason. The two workflows passed actionlint 1.7.12 (downloaded from its GitHub releases and checked against the published checksum), with shellcheck 0.12.0 on every `run:` script; their action pins were compared with the actions' own tags through the GitHub API. All scripts pass `bash -n` and shellcheck 0.12.0. Not run, because they need GitHub or a real AWS account: the workflow runs, the OIDC exchange with STS, the environment approval, `cdk deploy` and `cdk destroy` in an account, the SnapStart snapshot, IAM evaluation of the generated roles, and the live fan-out check.

## Setup

You need the Module 1 baseline (the `kl-dev` profile and the sweep), Java 25, Maven 3.10, `jq`, Node.js with the AWS CDK CLI (`npm install -g aws-cdk`, then `cdk --version`), AWS Emulator, a GitHub account and the GitHub CLI signed in (`gh auth login`). No Docker: the app builds its Java function with your Maven. Work in `labs/m11-cdk`. Nothing in this lab bills by the hour, so there is no timer; still destroy everything at the end: the table, the log groups and the user pool are what people forget.

**What is in the folder.** `solution/` is the complete app and, at the same time, the root of the repository you create: `pom.xml` and `cdk.json` (copied from `labs/tools/cdk-java-template`, same pinned versions), the stacks in `src/main/java/com/kiranaloop/cdk`, the tests in `src/test/java` with the reviewed snapshot in `src/test/resources/snapshots`, the code the stacks deploy in `assets/` (the Module 8 handler as its own Maven project, the mock UPI gateway and the saga definition), and the two workflows in `.github/workflows`. `starter/` is the same app with five EXERCISE gaps: it compiles, but some tests and the synth fail until you fill them. Next to them: `pipeline-roles.sh` (the two OIDC roles), `verify.sh`, `cleanup.sh`, `lab-env.sh` and a test event in `events/`.

*Diagram (shown in the course app): The four stacks of the KiranaLoop app.* One AWS account in ap-south-1 (or AWS Emulator) with four CloudFormation stacks side by side. KlNetwork holds kl-vpc (10.20.0.0/16 in two AZs, no NAT gateway), its S3 and DynamoDB gateway endpoints, which cost nothing, and a flow log of rejected traffic kept seven days. KlData holds the table kl-orders, with GSI1, the sparse GSI2, point-in-time recovery and a stream, and the user pool kl-store-users with its app client. KlApi holds the HTTP API kl-orders-api, whose JWT authorizer trusts kl-store-users; the API calls the alias live of the Java 25 function kl-place-order, a published version with SnapStart. kl-place-order reads and writes kl-orders through a grant and starts the Standard workflow kl-order-saga, which updates kl-orders through another grant and invokes the Python function kl-mock-upi-payment, also in KlApi. KlApi uses the table, the pool and the client from KlData through strong cross-stack references, so KlData is deployed first and cannot drop them while KlApi uses them. KlAsync holds the bus kl-orders-bus with its archive kept 30 days, and three rules that each send matching events to one queue, kl-inventory-q, kl-notifications-q and kl-analytics-q, each with a dead-letter queue kept 14 days. KlAsync also marks the extension point where a new consumer, such as the low-stock consumer of the Phase 4 checkpoint, is added; it would read KlData through a weak reference.

*What each stack holds, and what happens to it on cdk destroy*

| Stack | Holds | Uses from other stacks | Dev (the default) | With -c stage=prod |
|---|---|---|---|---|
| KlNetwork | `kl-vpc` with the subnets of Module 3 (`kl-public-1a` 10.20.0.0/24 to `kl-isolated-1b` 10.20.21.0/24), the S3 and DynamoDB gateway endpoints on the private route tables, a flow log | nothing | deleted | deleted: nothing in it holds data |
| KlData | `kl-orders` (PK and SK, GSI1, sparse GSI2, point-in-time recovery, TTL on `expiresAt`, a stream), `kl-store-users` and its app client `kl-store-app` | nothing | deleted (`RemovalPolicy.DESTROY`) | table and pool retained with deletion protection; the stack has termination protection |
| KlApi | `kl-orders-api` (stage `$default`, throttling, access logs), its JWT authorizer, `kl-place-order` with the alias `live`, `kl-mock-upi-payment`, `kl-order-saga`, four log groups with 7 days of retention | the table, the pool and the app client (strong references) | deleted | deleted |
| KlAsync | `kl-orders-bus`, `kl-orders-archive`, the rules `kl-<consumer>-orders`, the queues `kl-<consumer>-q` and `kl-<consumer>-dlq` | nothing yet; a new consumer reads KlData through weak references | deleted | archive retained |

**Decisions to notice.**

- **References run one way.** KlData changes least and is deployed first. KlApi uses the table, the pool and the app client as typed objects through strong references (exports and `Fn::ImportValue`), so CloudFormation refuses to delete what the API still uses. KlAsync consumes values from other stacks weakly (`CrossStackReferences.of(this).consume(ReferenceStrength.WEAK)`, which writes `Fn::GetStackOutput`), because consumers come and go and removing one must never lock KlData (lesson 11.3 (Writing CDK in Java)). `cdk.json` sets the default strength to `strong` explicitly, which also silences the synth warning about it.
- **Grants only, and no AWS managed policy.** Each function gets its own role from `Lambdas.role`, which may write to that function's log group and nothing else; the CDK's default role would carry AWSLambdaBasicExecutionRole, an AWS managed policy that may write to every log group in the account. Then grants add exactly what the code calls: `kl-place-order` gets four DynamoDB actions and `states:StartExecution`, the saga three DynamoDB actions and `lambda:InvokeFunction`, and the API Gateway permission names this API and each route. The Module 8 lab wrote nearly the same policies by hand; the grant is one step wider, `Query` on every index of the table instead of GSI1 alone, and its acknowledgement says so.
- **Java without Docker.** `MavenBundling` runs `mvn package` in `assets/place-order` during `cdk synth` and lays the result out as Lambda expects, classes at the root and jars in `lib/`. The asset hash comes from the sources (`target` excluded), so `cdk diff` shows a code change only when the code changed. The unit tests skip bundling, so `mvn test` needs no nested build.
- **The saga definition is the Module 8 file**, with the table name and the payment function's ARN filled in by CloudFormation (`DefinitionSubstitutions`). It sits in the template itself, not in an S3 asset, so a reviewer sees every change to it in `cdk diff`.
- **No account in the environment.** `KlApp` pins the Region and leaves the account to your credentials at deploy time, so the build job, which has no AWS access, and your laptop synthesise the same templates, and no context lookup is needed.
- **`expires` lives in `cdk.json`.** Change it with a commit when an environment should live longer; `-c expires=YYYY-MM-DD` overrides it for one command. A date computed during synth would change the tags of every resource on every run (lesson 11.2 (CDK concepts and bootstrapping)). `RequireExpiresTag` still fails the synth when the value is missing.
- **No customer managed KMS key.** One customer managed key costs USD 1.00 per key per month (ap-south-1, checked 2026-12-23, https://aws.amazon.com/kms/pricing/) plus requests, and it would protect nothing that the AWS owned keys of DynamoDB and SQS do not already protect here. It earns its price when you need a key policy, a record of every use in CloudTrail or access from another account.
- **No NAT gateway and no function in the VPC.** The functions call only AWS APIs. Inside `kl-vpc` they would need a NAT gateway (USD 0.056 per hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/vpc/pricing/) per hour) or an interface endpoint for Step Functions (USD 0.013 per hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/privatelink/pricing/) per hour and AZ). The VPC is ready for the services that will need it.
- **What you would not use in production.** `RemovalPolicy.DESTROY` and no deletion protection on `kl-orders`, `kl-store-users` and the archive (`-c stage=prod` switches to `RETAIN` with deletion protection), a user pool without MFA, an `expires` tag, and one account for every stage.

## Steps

### 1. Run every unit test

Start with the tests: they need no AWS account and no network. The function's tests are the Module 8 ones. The app's tests synthesise each stack in memory with `Template.fromStack` and check what each stack promises the rest of the system (lesson 11.4 (Testing infrastructure code)):

- `KlNetworkStackTest`: the Module 3 address plan, no NAT gateway, Elastic IP or public addresses on launch, routes to the internet only from the public subnets, the gateway endpoints on the two private route tables, the flow log.
- `KlDataStackTest`: the keys, both indexes and the GSI2 projection, point-in-time recovery, TTL and the stream; `Delete` in dev and `Retain` with deletion protection in prod; an admin-only pool with an immutable `storeId`; and the snapshot of the whole KlData template.
- `KlApiStackTest`: the JWT authorizer on both routes, SnapStart behind the alias, the exact actions of the two roles, no AWS managed policy, logs and traces for the saga, throttling and access logs on the stage.
- `KlAsyncStackTest`: the archive, a rule, a queue and a DLQ for each consumer, queue policies that admit only their rule and only over TLS, and two tests of the extension point.
- `KlAppTest`: cdk-nag on the whole app, the expires check, nothing retained in dev, and the course tags and log retention everywhere.

```bash
(cd assets/place-order && mvn -q -B test)
grep -h 'Tests run' assets/place-order/target/surefire-reports/*.txt
mvn -q -B test
grep -h 'Tests run' target/surefire-reports/*.txt
```

Output (real, ran 2026-12-27 locally):

```text
$ (cd assets/place-order && mvn -q -B test)
$ grep -h 'Tests run' assets/place-order/target/surefire-reports/*.txt
Tests run: 1, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.090 s -- in com.kiranaloop.orders.DynamoOrderStoreTest
Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.205 s -- in com.kiranaloop.orders.OrderRequestTest
Tests run: 7, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.137 s -- in com.kiranaloop.orders.PlaceOrderServiceTest
$ mvn -q -B test
$ grep -h 'Tests run' target/surefire-reports/*.txt
Tests run: 7, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 5.174 s -- in com.kiranaloop.cdk.KlApiStackTest
Tests run: 5, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 1.568 s -- in com.kiranaloop.cdk.KlAppTest
Tests run: 5, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 1.438 s -- in com.kiranaloop.cdk.KlAsyncStackTest
Tests run: 7, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 1.389 s -- in com.kiranaloop.cdk.KlDataStackTest
Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.643 s -- in com.kiranaloop.cdk.KlNetworkStackTest
```

**Expected:** Three test classes with 12 tests for the function, then five classes with 28 tests for the app, all without failures or errors. The snapshot test compared the KlData template with `src/test/resources/snapshots/KlData.json`, which is committed with the code.

### 2. Synthesise, and read every acknowledgement

`cdk synth` runs the app (`mvn compile exec:java`, from `cdk.json`). During synthesis `MavenBundling` builds `kl-place-order`, the aspects tag every resource and check the `expires` tag, and cdk-nag runs the AWS Solutions rules on all four stacks. Most findings had a real fix: TLS-only queue policies, SSE-SQS, dead-letter queues, access logs on the API stage, logging and tracing for the saga, a flow log, and function roles without an AWS managed policy. Four remain, and each is acknowledged on the construct it concerns, with its reason in the code. Read them the way a reviewer would.

```bash
cdk synth --no-notices -q 2>&1 | grep -c -E '^(ERROR|WARNING)'   # errors and warnings from cdk-nag and the CDK
for s in KlNetwork KlData KlApi KlAsync; do echo "$s: $(jq '.Resources | length' "cdk.out/$s.template.json") resources"; done
for d in $(jq -r '.files[] | select(.source.packaging == "zip") | .source.path' cdk.out/KlApi.assets.json); do
  if [ -d "cdk.out/$d/lib" ]; then echo "kl-place-order package: $(find "cdk.out/$d" -name '*.class' | wc -l) classes, $(ls "cdk.out/$d/lib" | wc -l) jars in lib/"; fi
done
jq -r 'to_entries[] | .key as $path | .value[] | select(.type == "aws:cdk:acknowledged-rules") | .data | to_entries[] | "\($path)  \(.key)\n  reason: \(.value)"' cdk.out/KlData.metadata.json cdk.out/KlApi.metadata.json
```

Output (real, ran 2026-12-27 locally):

```text
$ cdk synth --no-notices -q 2>&1 | grep -c -E '^(ERROR|WARNING)'   # errors and warnings from cdk-nag and the CDK
0
$ for s in KlNetwork KlData KlApi KlAsync; do echo "$s: $(jq '.Resources | length' "cdk.out/$s.template.json") resources"; done
KlNetwork: 30 resources
KlData: 4 resources
KlApi: 24 resources
KlAsync: 18 resources
$ for d in $(jq -r '.files[] | select(.source.packaging == "zip") | .source.path' cdk.out/KlApi.assets.json); do
  if [ -d "cdk.out/$d/lib" ]; then echo "kl-place-order package: $(find "cdk.out/$d" -name '*.class' | wc -l) classes, $(ls "cdk.out/$d/lib" | wc -l) jars in lib/"; fi
done
kl-place-order package: 14 classes, 38 jars in lib/
$ jq -r 'to_entries[] | .key as $path | .value[] | select(.type == "aws:cdk:acknowledged-rules") | .data | to_entries[] | "\($path)  \(.key)\n  reason: \(.value)"' cdk.out/KlData.metadata.json cdk.out/KlApi.metadata.json
/KlData/StoreUsers  Annotation::AwsSolutions-COG2
  reason: The lab pool holds one test user whose random password is reset for each sign-in from a terminal; store owners in production sign in through managed login with MFA (lesson 8.5).
/KlData/StoreUsers  Annotation::AwsSolutions-COG8
  reason: Threat protection needs the Plus feature plan, billed per monthly active user with no free tier; a lab pool with one user that lives for one session gains nothing from it.
/KlApi/OrderSaga  Annotation::AwsSolutions-IAM5
  reason: Three kinds of wildcard, all from the CDK: <kl-orders ARN>/index/* from orders.grant(...); <kl-mock-upi-payment ARN>:* from grantInvoke, which covers the function's versions; and Resource * for X-Ray and for CloudWatch Logs log delivery, whose actions support no resource-level permissions.
/KlApi/PlaceOrderRole  Annotation::AwsSolutions-IAM5
  reason: orders.grant(...) adds <kl-orders ARN>/index/* so that GET /orders/{id} can query GSI1; the actions are the four the handler calls, on kl-orders and its indexes only.
```

**Expected:** 0: no cdk-nag error and no warning. Then the size of the four templates. The package holds the Module 8 classes and 38 jars. Four acknowledgements: COG2 (no MFA) and COG8 (no Plus feature plan) on the user pool, and AwsSolutions-IAM5 on the two roles whose grants include wildcards that the CDK writes on purpose: `<table ARN>/index/*` for GSI1, `<function ARN>:*` for the function's versions, and `*` for X-Ray and log delivery, whose actions take no resource ARN.

### 3. Read what the CDK wrote: order, references and one grant

Three questions a reviewer asks of any multi-stack app. In which order will CloudFormation deploy the stacks? What does each stack export, and so lock? And what did one line of Java, `orders.grant(placeOrder, …)`, become? The manifest answers the first, the KlData template the second, and the KlApi template the third.

```bash
jq -r '.artifacts | to_entries[] | select(.value.type == "aws:cloudformation:stack") | "\(.key) deploys after: \([.value.dependencies[]? | select(endswith(".assets") | not)] | if length == 0 then "nothing" else join(", ") end)"' cdk.out/manifest.json
jq -r '.Outputs | to_entries[] | select(.value.Export) | .value.Export.Name' cdk.out/KlData.template.json
jq -c '.Resources[] | select(.Type == "AWS::IAM::Policy" and (.Properties.Roles[0].Ref | startswith("PlaceOrderRole"))) | .Properties.PolicyDocument.Statement[] | {Action, Resource}' cdk.out/KlApi.template.json
jq -c '[.Resources[] | select(.Type == "AWS::SQS::QueuePolicy")][0].Properties.PolicyDocument.Statement[] | {Effect, Principal, Condition}' cdk.out/KlAsync.template.json
```

Output (real, ran 2026-12-27 locally):

```text
$ jq -r '.artifacts | to_entries[] | select(.value.type == "aws:cloudformation:stack") | "\(.key) deploys after: \([.value.dependencies[]? | select(endswith(".assets") | not)] | if length == 0 then "nothing" else join(", ") end)"' cdk.out/manifest.json
KlNetwork deploys after: nothing
KlData deploys after: nothing
KlApi deploys after: KlData
KlAsync deploys after: nothing
$ jq -r '.Outputs | to_entries[] | select(.value.Export) | .value.Export.Name' cdk.out/KlData.template.json
KlData:ExportsOutputFnGetAttOrdersA9B65338Arn17F87B9C
KlData:ExportsOutputRefOrdersA9B6533847015BBC
KlData:ExportsOutputRefStoreUsersStoreAppEC4DBA1593BEFD7B
KlData:ExportsOutputRefStoreUsers3F8A70C29143F708
$ jq -c '.Resources[] | select(.Type == "AWS::IAM::Policy" and (.Properties.Roles[0].Ref | startswith("PlaceOrderRole"))) | .Properties.PolicyDocument.Statement[] | {Action, Resource}' cdk.out/KlApi.template.json
{"Action":["logs:CreateLogStream","logs:PutLogEvents"],"Resource":{"Fn::GetAtt":["PlaceOrderLogs998180D9","Arn"]}}
{"Action":["dynamodb:BatchGetItem","dynamodb:GetItem","dynamodb:PutItem","dynamodb:Query"],"Resource":[{"Fn::ImportValue":"KlData:ExportsOutputFnGetAttOrdersA9B65338Arn17F87B9C"},{"Fn::Join":["",[{"Fn::ImportValue":"KlData:ExportsOutputFnGetAttOrdersA9B65338Arn17F87B9C"},"/index/*"]]}]}
{"Action":["states:DescribeStateMachine","states:StartExecution"],"Resource":{"Ref":"OrderSagaF61556E2"}}
$ jq -c '[.Resources[] | select(.Type == "AWS::SQS::QueuePolicy")][0].Properties.PolicyDocument.Statement[] | {Effect, Principal, Condition}' cdk.out/KlAsync.template.json
{"Effect":"Deny","Principal":{"AWS":"*"},"Condition":{"Bool":{"aws:SecureTransport":"false"}}}
{"Effect":"Allow","Principal":{"Service":"events.amazonaws.com"},"Condition":{"ArnEquals":{"aws:SourceArn":{"Fn::GetAtt":["InventoryRule79E5F8A5","Arn"]}}}}
```

**Expected:** KlApi deploys after KlData; the other three depend on nothing. KlData exports the table's ARN and name, the pool and its app client, because KlApi imports all four: delete the authorizer from KlApi and the next deploy hits the "Cannot delete export" lock of lesson 11.3 (Writing CDK in Java). The grant became exactly the four DynamoDB actions on the table and `<ARN>/index/*`, next to the log and Step Functions statements. The first queue policy denies every request without TLS and allows `events.amazonaws.com` only for its own rule's ARN.

### 4. Rehearse in AWS Emulator: bootstrap, then deploy all four stacks

Start AWS Emulator in a second terminal (`aws-emulator`), then point this one at it with `source ../../tools/emulator-env.sh` (you are in `solution/`). CDK bootstrapping creates the CDKToolkit stack in the emulator, as Module 5 did in your account. `--require-approval never` is here only because nobody can answer a prompt in a recorded run: in your account, read the IAM changes the CLI lists and answer yourself. Predict the order in which the four ✅ lines appear.

```bash
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
cdk bootstrap "aws://$ACCOUNT/ap-south-1" --no-notices 2>&1 | tail -1
cdk deploy --all --require-approval never --no-notices 2>&1 | grep -E '✅|^Kl[A-Za-z]+\.[A-Za-z]+ = |Total time'
aws cloudformation describe-stacks --query 'Stacks[].[StackName, StackStatus]' --output text | sort
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
$ ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
$ cdk bootstrap "aws://$ACCOUNT/ap-south-1" --no-notices 2>&1 | tail -1
✅  Environment aws://000000000000/ap-south-1 bootstrapped.
$ cdk deploy --all --require-approval never --no-notices 2>&1 | grep -E '✅|^Kl[A-Za-z]+\.[A-Za-z]+ = |Total time'
✅  KlNetwork
KlNetwork.VpcId = vpc-0000000000000009f
✅  KlData
KlData.AppClientId = 21e243890c6b4602b2bde92c1b
KlData.TableName = kl-orders
KlData.UserPoolId = ap-south-1_4a4e01738
✅  KlAsync
KlAsync.BusArn = arn:aws:events:ap-south-1:000000000000:event-bus/kl-orders-bus
✅  KlApi
KlApi.ApiUrl = https://127.0.0.1:39823
KlApi.SagaArn = arn:aws:states:ap-south-1:000000000000:stateMachine:kl-order-saga
✨  Total time: 43.93s
$ aws cloudformation describe-stacks --query 'Stacks[].[StackName, StackStatus]' --output text | sort
CDKToolkit	CREATE_COMPLETE
KlApi	CREATE_COMPLETE
KlAsync	CREATE_COMPLETE
KlData	CREATE_COMPLETE
KlNetwork	CREATE_COMPLETE
```

**Expected:** "Environment … bootstrapped", then the four ✅ lines, one stack at a time and KlApi after KlData, the only order the dependencies force. The outputs show the table, the pool and app client IDs, the VPC, the bus ARN, the saga ARN and the API URL (a local port in the emulator; in AWS it looks like `https://a1b2c3d4e5.execute-api.ap-south-1.amazonaws.com`). Five stacks are `CREATE_COMPLETE`: the four of the app and CDKToolkit. The emulator created `kl-place-order` with SnapStart and published version 1 behind `live`, but it cannot run Java; in your account that version is where Lambda takes the SnapStart snapshot, which adds a minute or two to the first deploy.

### 5. Rehearse: the two OIDC roles, with example repository IDs

The deploy role `kl-github-deploy` comes from Module 2, and its trust policy no longer fits. It trusted `repo:purvammm/kiranaloop-platform:ref:refs/heads/main`. Your new repository was created after 15 July 2026, so GitHub puts the immutable IDs of the owner and the repository into the `sub` claim, `repo:purvammm@<owner ID>/kiranaloop-platform@<repository ID>:…`. The deploy job also names the `production` environment, so its `sub` ends in `:environment:production` and no longer mentions the branch (lesson 11.5 (Delivery pipelines with GitHub Actions and OIDC)). Module 2's policy would deny every job. Module 2's `cleanup.sh` also deleted the role and the OIDC provider. `pipeline-roles.sh` creates what is missing and writes both trust policies again: the deploy role trusts the production environment, with a second condition on the `ref` claim (`refs/heads/main`); the new `kl-github-readonly` trusts pull requests and `main` and may assume only the CDK lookup role, for `cdk diff`. In your account the script reads the two IDs with `gh api`; here it gets the example IDs of lesson 11.5.

```bash
KL_GITHUB_OWNER_ID=91234567 KL_GITHUB_REPO_ID=1123456789 ./pipeline-roles.sh
aws iam get-role --role-name kl-github-deploy --query 'Role.AssumeRolePolicyDocument.Statement[0].Condition' --output json
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
$ KL_GITHUB_OWNER_ID=91234567 KL_GITHUB_REPO_ID=1123456789 ./pipeline-roles.sh
IDs from the environment: owner 91234567, repository 1123456789
OIDC provider token.actions.githubusercontent.com: created
kl-github-deploy: created
kl-github-readonly: created
trusted sub for deploys: repo:purvammm@91234567/kiranaloop-platform@1123456789:environment:production (and ref refs/heads/main)
trusted sub for reads:   repo:purvammm@91234567/kiranaloop-platform@1123456789:pull_request, repo:purvammm@91234567/kiranaloop-platform@1123456789:ref:refs/heads/main
Set the repository variables once:
  gh variable set KL_DEPLOY_ROLE_ARN --repo purvammm/kiranaloop-platform --body arn:aws:iam::000000000000:role/kl-github-deploy
  gh variable set KL_READONLY_ROLE_ARN --repo purvammm/kiranaloop-platform --body arn:aws:iam::000000000000:role/kl-github-readonly
  gh variable set KL_ACCOUNT_ID --repo purvammm/kiranaloop-platform --body 000000000000
$ aws iam get-role --role-name kl-github-deploy --query 'Role.AssumeRolePolicyDocument.Statement[0].Condition' --output json
{
    "StringEquals": {
        "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
        "token.actions.githubusercontent.com:sub": "repo:purvammm@91234567/kiranaloop-platform@1123456789:environment:production",
        "token.actions.githubusercontent.com:ref": "refs/heads/main"
    }
}
```

**Expected:** The provider and both roles created, the two trusted subjects, and the three `gh variable set` commands to run later. The trust condition has three keys: `aud` = `sts.amazonaws.com`, `sub` = `repo:purvammm@91234567/kiranaloop-platform@1123456789:environment:production` and `ref` = `refs/heads/main`. A repository deleted and created again under the same name gets a new ID, and nothing trusts it.

### 6. Rehearse the pull request gate: a change the tests miss

A teammate's tidy-up moves the flow log group from `/kl/vpc/kl-vpc/flow-logs` to `/kl/network/flow-logs`. No unit test names that log group, so `mvn test` passes. `cdk diff` compares the new template with the deployed one, here in the emulator, and `--fail-on destructive` turns a replacement into exit status 1, which is how `pr.yml` blocks the merge. The commands run in `kiranaloop-platform`, a copy of `solution/` that stands for your repository. Predict which resources the diff marks before you read it.

```bash
cd kiranaloop-platform
sed -i 's#"/kl/vpc/kl-vpc/flow-logs"#"/kl/network/flow-logs"#' src/main/java/com/kiranaloop/cdk/KlNetworkStack.java
mvn -q -B test && echo "unit tests: all pass"
cdk diff KlNetwork --method=template --fail-on destructive --no-notices > diff.txt 2>&1; status=$?
grep -E '^\[[~+-]\]|requires replacement' diff.txt
echo "exit status: $status"
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
$ cd kiranaloop-platform
$ sed -i 's#"/kl/vpc/kl-vpc/flow-logs"#"/kl/network/flow-logs"#' src/main/java/com/kiranaloop/cdk/KlNetworkStack.java
$ mvn -q -B test && echo "unit tests: all pass"
unit tests: all pass
$ cdk diff KlNetwork --method=template --fail-on destructive --no-notices > diff.txt 2>&1; status=$?
$ grep -E '^\[[~+-]\]|requires replacement' diff.txt
[~] AWS::EC2::FlowLog KlNetwork/KlVpc/RejectedTraffic/FlowLog KlVpcRejectedTrafficFlowLog85CFD691 replace
 └─ [~] LogGroupName (requires replacement)
[~] AWS::Logs::LogGroup KlNetwork/FlowLogs FlowLogs16C1943A replace
 └─ [~] LogGroupName (requires replacement)
$ echo "exit status: $status"
exit status: 1
```

**Expected:** All unit tests pass, so a pull request with only tests would merge. The diff marks the log group and the flow log `replace`: a log group name cannot change in place, so CloudFormation would create the new group and delete the old one with every record in it. The exit status is 1. In `pr.yml` that status fails the `diff` job; a reviewer who wants the change on purpose adds the label `allow-destructive`.

### 7. Write your own: the five exercises

Now work in `starter/`. Each gap says what breaks without it, and a test or cdk-nag tells you when it is done:

1. `KlDataStack`: GSI2, the sparse low-stock index (`GSI2PK`, `GSI2SK`, projecting `productName`, `qty`, `reorderLevel`). Checked by `KlDataStackTest` and the snapshot.
2. `KlApiStack`: one grant that lets the saga invoke `kl-mock-upi-payment`. Checked by `theSagaMayDoExactlyWhatItsStatesDo`; without it every order would fail at MockUpiPayment.
3. `KlApiStack`: the authorizer as the default for every route of the API. Checked by `bothRoutesRequireTheJwtAuthorizerOfTheStoreUsers` and by cdk-nag (AwsSolutions-APIG4).
4. `KlDataStack`: the decision on AwsSolutions-COG8. Fix it with the Plus feature plan, or acknowledge it on the pool with a reason a reviewer can check. Checked by the synth and `cdkNagPassesWithJustifiedAcknowledgements`.
5. `KlAsyncStackTest`: write the assertion that every queue policy denies requests without TLS and admits EventBridge only for its own rule.

Before you start, run the tests and the synth once and read how each gap shows up. The snapshot test also reports two exports missing from KlData: without EXERCISE 3, KlApi no longer uses the pool, so the CDK stops exporting it. On a deployed app, that same change would hit the "Cannot delete export" lock.

```bash
mvn -q -B test 2>&1 | grep -E '^\[ERROR\]   Kl[A-Za-z]+Test\.|Tests run: [0-9]+, Failures: [0-9]+, Errors: [0-9]+, Skipped: [0-9]+$' | cut -c1-120
cdk synth --no-notices -q 2>&1 | grep -E '^ERROR|Acknowledge with|Synthesis finished'
```

Output (real, ran 2026-12-27 locally):

```text
$ mvn -q -B test 2>&1 | grep -E '^\[ERROR\]   Kl[A-Za-z]+Test\.|Tests run: [0-9]+, Failures: [0-9]+, Errors: [0-9]+, Skipped: [0-9]+$' | cut -c1-120
[ERROR]   KlApiStackTest.theSagaMayDoExactlyWhatItsStatesDo:67 expected: <true> but was: <false>
[ERROR]   KlAppTest.cdkNagPassesWithJustifiedAcknowledgements:26 Unexpected exception thrown: java.lang.RuntimeException
[ERROR]   KlAsyncStackTest.queuePoliciesAdmitOnlyTheirRuleAndOnlyOverTls:61 EXERCISE 5 is not done: assert the queue pol
[ERROR]   KlDataStackTest.indexesServeTheAccessPatterns:32 expected: <[GSI1, GSI2]> but was: <[GSI1]>
[ERROR]   KlDataStackTest.templateMatchesTheReviewedSnapshot:85 The template no longer matches src/test/resources/snapsh
[ERROR]   KlApiStackTest.bothRoutesRequireTheJwtAuthorizerOfTheStoreUsers:20 » Runtime AssertionError: Template has 0 re
[ERROR] Tests run: 28, Failures: 5, Errors: 1, Skipped: 0
$ cdk synth --no-notices -q 2>&1 | grep -E '^ERROR|Acknowledge with|Synthesis finished'
ERROR The Cognito user pool is not on the plus tier / feature plan. Plus tier enables advanced security features such as detecting and acting upon malicious sign-in attempts and protecting against unsafe passwords. (AwsSolutions)
   Acknowledge with 'AwsSolutions::AwsSolutions-COG8'
ERROR The API does not implement authorization. In most cases an API needs to have an authentication and authorization implementation strategy. This includes using such approaches as IAM, Cognito User Pools, Custom authorizer, etc. (AwsSolutions)
   Acknowledge with 'AwsSolutions::AwsSolutions-APIG4'
ERROR The API does not implement authorization. In most cases an API needs to have an authentication and authorization implementation strategy. This includes using such approaches as IAM, Cognito User Pools, Custom authorizer, etc. (AwsSolutions)
   Acknowledge with 'AwsSolutions::AwsSolutions-APIG4'
Synthesis finished with errors
```

**Expected:** Six of the 28 tests fail: the GSI2 test and the snapshot (EXERCISE 1), the saga's actions (2), the routes' authorizer (3), cdk-nag on the whole app (3 and 4) and the queue policies (5). The synth stops with COG8 on the pool and APIG4 once for each route. When all five are done, `mvn -q -B test` passes and `cdk synth --no-notices -q` prints no error. Your starter is now the repository.

### 8. Create kiranaloop-platform on GitHub

Create the repository empty first, so that nothing runs before the roles and the environment exist. Make it **public**: on GitHub Free, required reviewers and deployment branch rules on an environment work only in public repositories, so a private repository would deploy without asking anyone (lesson 11.5 (Delivery pipelines with GitHub Actions and OIDC)). The repository holds no secrets: OIDC needs none, and role ARNs and account IDs are identifiers, not credentials. Copy your finished starter (or `solution/`), set `expires` in `cdk.json` to two days from today, and commit. `.gitignore` keeps `target/` and `cdk.out/` out of Git.

```bash
cp -r ~/aws-course/labs/m11-cdk/starter ~/kiranaloop-platform
cd ~/kiranaloop-platform
sed -i "s/\"expires\": \"[0-9-]*\"/\"expires\": \"$(date -u -d '+2 days' +%F)\"/" cdk.json
git init -b main && git add . && git commit -q -m "KiranaLoop platform: four CDK stacks, tests, pipeline"
gh repo create purvammm/kiranaloop-platform --public --description "KiranaLoop on AWS: CDK app (Java), tests, GitHub Actions with OIDC"
gh api repos/purvammm/kiranaloop-platform --jq '"owner ID \(.owner.id), repository ID \(.id), created \(.created_at)"'
```

*Illustrative (not run): Needs your GitHub account; the build sandbox has no access to it.*

**Expected:** A new public repository and its two IDs, for example `owner ID 91234567, repository ID 1123456789, created 2026-12-27T…`. Yours are different; they never change while the repository exists.

### 9. Point the roles at the repository, then add the variables and the environment

Sign in to your account, bootstrap `ap-south-1` if no earlier lab did (Module 5 did), and run `pipeline-roles.sh`: this time it reads the IDs with `gh api`. Then store the three values the workflows read as repository variables; role ARNs are not secrets. Last, create the environment `production` with you as the required reviewer and `main` as the only branch that may deploy. These are two independent locks: the environment's branch rule and the deploy role's `ref` condition. In the repository's settings, also clear "Allow administrators to bypass configured protection rules", or your own admin rights could skip the approval.

```bash
cd ~/aws-course/labs/m11-cdk
aws login --profile kl-dev --remote
export AWS_PROFILE=kl-dev
./pipeline-roles.sh
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
gh variable set KL_DEPLOY_ROLE_ARN --repo purvammm/kiranaloop-platform --body "arn:aws:iam::$ACCOUNT:role/kl-github-deploy"
gh variable set KL_READONLY_ROLE_ARN --repo purvammm/kiranaloop-platform --body "arn:aws:iam::$ACCOUNT:role/kl-github-readonly"
gh variable set KL_ACCOUNT_ID --repo purvammm/kiranaloop-platform --body "$ACCOUNT"
jq -n --argjson me "$(gh api user --jq .id)" '{reviewers: [{type: "User", id: $me}], prevent_self_review: false,
  deployment_branch_policy: {protected_branches: false, custom_branch_policies: true}}' |
  gh api -X PUT repos/purvammm/kiranaloop-platform/environments/production --input - --jq '.protection_rules[].type'
gh api -X POST repos/purvammm/kiranaloop-platform/environments/production/deployment-branch-policies -f name=main -f type=branch --jq .name
```

*Illustrative (not run): Needs your GitHub account and a real AWS account.*

**Expected:** `IDs from gh api repos/purvammm/kiranaloop-platform: owner …, repository …`, the roles updated or created, three variables, the protection rules `required_reviewers` and `branch_policy`, and the branch policy `main`. "Prevent self-review" stays off: in a one-person project nobody else could approve. Turn it on when a second engineer joins.

### 10. Push to main, approve, and watch the deploy

The push starts `deploy.yml`. Its `build` job runs both test suites and `cdk synth` without any AWS access and uploads `cdk.out`. The `diff` job takes read-only credentials and writes `cdk diff` into the run summary. The `deploy` job waits for you: open the run, read the summary, then approve. Only then does the job request its token, assume `kl-github-deploy` and deploy exactly the uploaded assembly. The first deploy takes longest, because Lambda takes the SnapStart snapshot of version 1; P3's acceptance criterion is under 30 minutes for all four stacks. Time it.

```bash
cd ~/kiranaloop-platform
git remote add origin https://github.com/purvammm/kiranaloop-platform.git
git push -u origin main
gh run watch "$(gh run list --workflow deploy.yml --limit 1 --json databaseId --jq '.[0].databaseId')"
# after you have approved "Deploy to production" in the browser:
gh run view --log --job "$(gh run view "$(gh run list --workflow deploy.yml --limit 1 --json databaseId --jq '.[0].databaseId')" --json jobs --jq '.jobs[] | select(.name == "Deploy to production") | .databaseId')" | grep -E '✅|Total time'
```

*Illustrative (not run): Needs GitHub Actions and a real AWS account.*

**Expected:** `Test and synthesise once` and `What this deploy will change` succeed; `Deploy to production` shows "Waiting for review" until you approve. After that, four ✅ lines as in the rehearsal, KlApi last. In CloudTrail the `AssumeRoleWithWebIdentity` event names `kl-github-deploy` and the session `deploy-<run ID>`, which leads back to the run, the commit and the approval.

### 11. Open a pull request and read its checks

Every later change arrives this way. Make two commits on a branch: a harmless one (a new tag on every resource) and the destructive one you rehearsed (a new name for the flow log group). `pr.yml` runs the tests and the synth without AWS access, then `cdk diff --fail-on destructive` with `kl-github-readonly`. Predict which commit fails the check, then revert the rename and merge: `deploy.yml` deploys the tag after your approval.

```bash
git switch -c tag-cost-centre
sed -i 's/Tags.of(app).add("lab", "m11");/Tags.of(app).add("lab", "m11");\n        Tags.of(app).add("cost-centre", "platform");/' src/main/java/com/kiranaloop/cdk/KlApp.java
git commit -qam "Tag every resource with cost-centre=platform" && git push -u origin tag-cost-centre
gh pr create --fill --base main
sed -i 's#"/kl/vpc/kl-vpc/flow-logs"#"/kl/network/flow-logs"#' src/main/java/com/kiranaloop/cdk/KlNetworkStack.java
git commit -qam "Group the VPC logs under /kl/network" && git push
gh pr checks --watch
git revert --no-edit HEAD && git push && gh pr checks --watch && gh pr merge --squash --delete-branch
```

*Illustrative (not run): Needs GitHub Actions and a real AWS account.*

**Expected:** The first run passes; its summary shows a tag change on every resource and no replacement. After the rename the unit tests still pass, and `cdk diff against the deployed stacks` fails, as in the rehearsal: the summary shows the log group and the flow log replaced, and `--fail-on destructive` exits 1. After the revert the check passes again, and the merge starts `deploy.yml`.

## Verify

`verify.sh` reads the account the CLI points at. It checks the four stacks and CDKToolkit; `kl-vpc` with the Module 3 subnets, no NAT gateway, no interface endpoints and both gateway endpoints on the private route tables; `kl-orders` with its keys, GSI1, the sparse GSI2, point-in-time recovery, TTL, the stream and the course tags; the user pool and its client; the API's JWT authorizer on both routes, its integration on `kl-place-order:live` and a 401 for a request without a token; the function on java25 and arm64 behind a published SnapStart version; the saga's definition with its compensation; the bus, the archive, and per consumer the rule's pattern, its target and DLQ, the redrive policy and a queue policy for that rule only over TLS. Then it publishes one test `OrderPlaced` and must find it in all three queues within 30 seconds, and deletes it there. Last, the two OIDC roles: the repository pinned by owner and repository ID, the production environment and `main` for deploys, pull requests and `main` for the read-only role. Here it ran against AWS Emulator after the rehearsal, which is why the live check is skipped; in your account, run it after the deploy.

```bash
./verify.sh
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
PASS stack KlNetwork CREATE_COMPLETE
PASS stack KlData CREATE_COMPLETE
PASS stack KlApi CREATE_COMPLETE
PASS stack KlAsync CREATE_COMPLETE
PASS CDKToolkit (the bootstrap stack) exists
PASS kl-vpc is 10.20.0.0/16
PASS six subnets with the Module 3 names, ranges and AZs
PASS no NAT gateway in kl-vpc
PASS no interface endpoints in kl-vpc (they bill by the hour)
PASS s3 gateway endpoint on the route tables of kl-private-1a and kl-private-1b
PASS dynamodb gateway endpoint on the route tables of kl-private-1a and kl-private-1b
PASS kl-orders: PK and SK, on-demand
PASS kl-orders: GSI1 on GSI1PK and GSI1SK, all attributes
PASS kl-orders: sparse GSI2 on GSI2PK and GSI2SK with productName, qty, reorderLevel
PASS kl-orders: point-in-time recovery ENABLED
PASS kl-orders: TTL on expiresAt
PASS kl-orders: stream with new and old images
PASS kl-orders carries the four course tags
PASS user pool kl-store-users with the app client kl-store-app
PASS kl-orders-api: the JWT authorizer trusts kl-store-users and only its app client
PASS kl-orders-api: both routes require the JWT authorizer
PASS kl-orders-api: integration on kl-place-order:live, payload 2.0, 12 s
PASS POST /orders without a token: 401 from the authorizer, before any code runs
PASS kl-place-order: java25 on arm64
PASS kl-place-order:live is published version 1, SnapStart on published versions
PASS /aws/lambda/kl-place-order keeps its logs 7 days
PASS kl-order-saga: Standard workflow, logging ALL
PASS kl-order-saga: table and payment function filled in, a failed payment goes to ReleaseStock
PASS bus kl-orders-bus
PASS archive kl-orders-archive: every kl.orders event for 30 days
PASS kl-inventory-orders matches a sample OrderPlaced
PASS kl-inventory-orders: one target, kl-inventory-q, and kl-inventory-dlq for events it cannot deliver
PASS kl-inventory-q: moves a message to kl-inventory-dlq after 3 receives
PASS kl-inventory-q: its policy admits only kl-inventory-orders, and only over TLS
PASS kl-inventory-dlq keeps messages 14 days
PASS kl-notifications-orders matches a sample OrderPlaced
PASS kl-notifications-orders: one target, kl-notifications-q, and kl-notifications-dlq for events it cannot deliver
PASS kl-notifications-q: moves a message to kl-notifications-dlq after 3 receives
PASS kl-notifications-q: its policy admits only kl-notifications-orders, and only over TLS
PASS kl-notifications-dlq keeps messages 14 days
PASS kl-analytics-orders matches a sample OrderPlaced
PASS kl-analytics-orders: one target, kl-analytics-q, and kl-analytics-dlq for events it cannot deliver
PASS kl-analytics-q: moves a message to kl-analytics-dlq after 3 receives
PASS kl-analytics-q: its policy admits only kl-analytics-orders, and only over TLS
PASS kl-analytics-dlq keeps messages 14 days
SKIP live fan-out test: AWS Emulator 1.0.1367 applies the queues' TLS-only Deny to EventBridge's own deliveries, so nothing arrives; run verify.sh in your account
PASS kl-github-deploy trusts only the production environment of purvammm/kiranaloop-platform on main, by owner and repository ID
PASS kl-github-readonly trusts pull requests and main of purvammm/kiranaloop-platform, by owner and repository ID
PASS kl-github-readonly may assume the CDK lookup role and nothing else

All checks passed.
```

## If something goes wrong

- **The `deploy` job (or the `diff` job) fails at the step `configure-aws-credentials` with `Could not assume role with OIDC: Not authorized to perform sts:AssumeRoleWithWebIdentity`.** Cause: The trust policy does not match the token. Usually it is still the Module 2 policy in the name-only format, or it holds IDs from an example or from a repository that was deleted and created again. Less often the job ran without `environment: production` or from another branch (the `ref` condition), or the job lacks `permissions: id-token: write`. Fix: Compare `gh api repos/purvammm/kiranaloop-platform --jq '.owner.id, .id'` with `aws iam get-role --role-name kl-github-deploy --query Role.AssumeRolePolicyDocument`, run `./pipeline-roles.sh` again, then "Re-run failed jobs" in GitHub. In the workflow, check `environment: production` and `id-token: write` on the deploy job. `./verify.sh` prints the trust check last.
- **The first deploy stops in KlData or KlApi with `CREATE_FAILED` and a message such as `kl-orders already exists`, `Resource of type 'AWS::Logs::LogGroup' with identifier '/aws/lambda/kl-place-order' already exists` or `kl-order-saga already exists`, and the stack rolls back.** Cause: An earlier lab left a resource with the same physical name: the table of Modules 7 to 9, the log groups, function and state machine of the Module 8 lab, or a table retained by an earlier deploy with `-c stage=prod`. Physical names make scripts readable, but two resources cannot share one. Fix: Run `./sweep.sh` in `labs/tools` to see what is left, then that lab's own `cleanup.sh` (Module 8: `labs/m08-orders-api/cleanup.sh`; Module 9: `labs/m09-events/cleanup.sh`). This lab's `cleanup.sh` deletes leftovers tagged `lab=m11` and the log groups by name. Then delete the rolled-back stack (`aws cloudformation delete-stack --stack-name KlData`) and deploy again.
- **After you remove something from KlApi (for example the authorizer, or a use of the table), `cdk deploy --all` or the pipeline fails in KlData with `Export KlData:ExportsOutput… cannot be deleted as it is in use by KlApi`.** Cause: The strong reference: KlApi still imports the value in its deployed template, and KlData, deployed first, may not remove an export while it is imported. The snapshot test showed the same change as an export that disappeared. Fix: Locally: `cdk deploy KlApi --exclusively`, then `cdk deploy --all`. In the pipeline, which always deploys everything: keep the export for one release with `exportValue(…)` in KlDataStack (for the pool, `exportValue(storeUsers.getUserPoolId())`), merge, then remove that line in the next pull request (lesson 11.3 (Writing CDK in Java)).

## Clean up

At the end of the session, destroy the stacks from your laptop with your `kl-dev` credentials, not from the pipeline: `cdk destroy --all` in your repository asks once for all four stacks, and deletes KlApi before KlData, the only order the dependencies force. In the dev stage every resource goes with its stack. `./verify.sh --destroyed` then checks that no stack or named resource is left and runs the sweep. `cleanup.sh` is the safety net: it deletes any stack that is still there through CloudFormation (also when the app no longer synthesises), turns off termination and deletion protection after a `-c stage=prod` deploy and deletes the retained table, pool and archive if they carry `lab=m11`, removes stray log groups, and ends with the sweep. It keeps CDKToolkit, which every CDK app reuses, and the two OIDC roles and the provider, which are free and which the Phase 4 checkpoint deploys through (`DELETE_PIPELINE_ROLES=1 ./cleanup.sh` deletes them). Here it ran against the emulator after `verify.sh`, with `-f` because nobody can answer the prompt.

```bash
(cd solution && cdk destroy --all -f --no-notices 2>&1 | grep -E '✅|❌')
./verify.sh --destroyed
./cleanup.sh
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
✅  KlNetwork: destroyed
✅  KlApi: destroyed
✅  KlAsync: destroyed
✅  KlData: destroyed
PASS stack KlNetwork is gone
PASS stack KlData is gone
PASS stack KlApi is gone
PASS stack KlAsync is gone
PASS table kl-orders is gone
PASS bus kl-orders-bus is gone
PASS archive kl-orders-archive is gone
PASS no kl- queues left
PASS API kl-orders-api is gone
PASS no /aws/lambda/kl-* log groups left
PASS sweep: PASS: nothing billable found in 86 checks.

All checks passed: the environment is gone.
stack KlApi: already gone
stack KlAsync: already gone
stack KlData: already gone
stack KlNetwork: already gone
kept: kl-github-deploy, kl-github-readonly and the GitHub OIDC provider (free; DELETE_PIPELINE_ROLES=1 deletes them)
kept: the CDKToolkit stack and its assets bucket, which every CDK app in this account and Region reuses
KiranaLoop sweep: 2026-12-27 09:01 UTC, Regions: ap-south-1 ap-south-2 us-east-1
STATE REGION      CHECK                          RESOURCE
SKIP  ap-south-2  Region not enabled             -

Skipped (not enabled): ap-south-2
PASS: nothing billable found in 86 checks.
```

## Reflection

Your pipeline deploys every merge to the one environment you have, in one account. A second engineer joins KiranaLoop and wants an environment for each pull request. Which physical names in this app (`kl-orders`, `kl-orders-bus`, `kl-inventory-q`, `kl-place-order`…) would stop a second copy from deploying into the same account, and what would you change: a stage in every name, names generated by CloudFormation and passed to code through environment variables, or a second AWS account with its own bootstrap and its own deploy role? Say what each choice costs and what it does to the scripts of Modules 7 to 9 that expect the fixed names.

## Files

- `starter/`: what you begin with
- `solution/`: a finished version to compare with
- `verify.sh`: prints PASS or FAIL per check
- `cleanup.sh`: deletes everything this lab created
- `cost.md`: what the lab costs, and what it costs if left running
