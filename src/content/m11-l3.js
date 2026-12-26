/* Lesson 11.3: Writing CDK in Java (the Maven project layout behind every base-cdk/ folder, builders and typed
   props, grant* methods instead of hand-written IAM, cross-stack references and their traps, removal policies,
   tagging with Aspects). Two stacks of the KiranaLoop app, KlData and KlAsync, are synthesised locally and then
   deployed, broken and repaired against AWS Emulator 1.0.1367 with CDK CLI 2.1152.0 and aws-cdk-lib 2.279.0. */
COURSE.addLessons('m11', [{
  id: 'm11-l3',
  num: '11.3',
  title: 'Writing CDK in Java',
  minutes: 60,
  label: 'Core',
  prereqs: ['m11-l2', 'm09-l2', 'm07-l7'],
  exam: ['1.1', '2.1', '2.2'],
  simple: `A CDK app in Java is an ordinary Maven project: a main class creates the app, each stack is a class, and every resource is configured with a builder. Stacks are connected by passing Java objects, not names, and permissions come from methods such as \`grantReadWriteData\` instead of hand-written IAM policies. Two things need care: references between stacks, which CloudFormation can lock in place, and what happens to data when a stack is deleted.`,
  analogy: {
    text: `Two shops in a market share a wall. Once the second shop fixes its shelves to the wall, the first shop cannot knock the wall down, however much it wants to rebuild: the second shop has to take its shelves down first. A strong cross-stack reference is that shared wall: the stack that exports a value (the first shop) is locked as long as another stack imports it.`,
    limit: `Shopkeepers can agree to move at the same moment; CloudFormation updates one stack at a time, so the order in which you deploy decides whether the change works.`
  },
  how: [
    `### The project you have been deploying since Module 4
Every \`base-cdk/\` folder is a copy of \`labs/tools/cdk-java-template\`. Read it once:

| File | What it does |
| --- | --- |
| \`pom.xml\` | Pins \`aws-cdk-lib\` {{fact:versions.cdkLib}}, \`constructs\`, cdk-nag {{fact:versions.cdkNag}} and JUnit to exact versions; Java release 25; \`exec-maven-plugin\` runs \`com.kiranaloop.cdk.KlApp\`. |
| \`cdk.json\` | \`"app": "mvn -e -q compile exec:java"\`, the command every \`cdk\` command runs first; two feature flags and the \`lab\` context key. |
| \`src/main/java/com/kiranaloop/cdk/KlApp.java\` | \`main\`: creates the \`App\`, the stacks with an \`Environment\` from \`CDK_DEFAULT_ACCOUNT\` and \`CDK_DEFAULT_REGION\`, the course tags with \`Tags.of(app)\`, the \`expires\` tag from \`-c expires=…\`, and the cdk-nag AWS Solutions checks; then \`app.synth()\`. |
| \`…/TemplateStack.java\` (in labs: \`EdgeBaseStack\`, \`AsgBaseStack\`, \`DataBaseStack\`) | One class per stack, extending \`Stack\`; resources built in the constructor, with getters for what other code needs. |
| \`src/test/java/…\` | JUnit tests that synthesise the stack and assert on the template ({{lesson:m11-l4}}). |
| \`target/\`, \`cdk.out/\` | Build output and the cloud assembly; never committed. |

### Builders and typed props
Every L2 construct has a builder: \`Queue.Builder.create(this, "InventoryQueue").queueName("kl-inventory-q").visibilityTimeout(Duration.seconds(60)).build()\`. The compiler checks every property name and type, so a typo fails \`mvn compile\` instead of a deployment. Durations, sizes and enums (\`Duration.days(14)\`, \`BillingMode.PAY_PER_REQUEST\`) replace raw numbers and strings.

Your own stacks get typed props too. \`KlAsync\` needs the orders table, so it receives an \`ITable\` (the interface every table construct implements) inside a small Java record, \`KlAsyncProps\`, rather than the string \`"kl-orders"\`. Passing the object gives CDK three things a string cannot: the dependency between the stacks (KlData deploys first), the real ARN for IAM, and a compile error if someone forgets it. For a value the CDK cannot know at synth time, it hands you a token (lesson {{lesson:m11-l2}}).

### Permissions with grant methods
Resources that can be accessed have \`grant…\` methods that take any principal with a role (an \`IGrantable\`): a Lambda function, an ECS task, a role. \`orders.grantReadWriteData(consumer)\` adds a policy to the function's generated role with exactly the twelve DynamoDB data actions, on the table and its indexes, and nothing else. Other constructs grant on your behalf: an \`SqsEventSource\` gives the function the five SQS actions needed to poll, and an EventBridge rule with an \`SqsQueue\` target adds a statement to the queue's resource policy that lets only that rule send messages (with an \`aws:SourceArn\` condition, the confused-deputy guard from Module 2). The current guide prefers the same methods on \`Grants\` classes (\`orders.getGrants().readWriteData(consumer)\`, or \`TableGrants.fromTable(t)\` for an L1 \`CfnTable\` too); both forms produce the same policy.

| Method | Actions granted |
| --- | --- |
| \`table.grantReadData(fn)\` | \`GetItem\`, \`BatchGetItem\`, \`Query\`, \`Scan\`, \`ConditionCheckItem\`, \`DescribeTable\` and the stream reads |
| \`table.grantReadWriteData(fn)\` | the above plus \`PutItem\`, \`UpdateItem\`, \`DeleteItem\`, \`BatchWriteItem\` |
| \`queue.grantSendMessages(fn)\` | \`SendMessage\`, \`GetQueueAttributes\`, \`GetQueueUrl\` |
| \`bus.grantPutEventsTo(fn)\` | \`events:PutEvents\` on that bus |

Each grant also adds \`kms:Decrypt\` or \`kms:Encrypt\` when the resource uses a customer managed key, which is the line people forget when they write policies by hand.`,
    { type: 'diagram', id: 'm11-l3-d1', title: 'Two KiranaLoop stacks and the reference between them', desc: 'Two stacks. KlData holds the table kl-orders and exports its ARN and name as CloudFormation outputs. KlAsync holds the event bus kl-orders-bus, a rule that sends OrderPlaced events to the queue kl-inventory-q, the dead-letter queue kl-inventory-q-dlq that receives messages after five failed receives, the log group /aws/lambda/kl-inventory-consumer with a retention of seven days, and the Lambda function kl-inventory-consumer, which polls the queue through an SQS event source, writes to that log group, and reads and writes kl-orders. The function reaches the table through a strong cross-stack reference: its IAM policy and environment use Fn::ImportValue of the KlData exports, so KlData cannot remove those exports while KlAsync imports them.', w: 4, h: 2,
      groups: [
        { label: 'Stack KlData', from: [0, 0], to: [0, 1], kind: 'boundary' },
        { label: 'Stack KlAsync', from: [1, 0], to: [3, 1], kind: 'boundary' }
      ],
      nodes: [
        { id: 'table', label: 'kl-orders', sub: 'exports ARN and name', icon: 'table', at: [0, 0], tone: 'accent' },
        { id: 'fn', label: 'kl-inventory-consumer', sub: 'role from grants', icon: 'function', at: [1, 0] },
        { id: 'q', label: 'kl-inventory-q', sub: 'visibility 60 s', icon: 'queue', at: [2, 0] },
        { id: 'rule', label: 'Rule OrderPlaced', sub: 'source kl.orders', icon: 'workflow', at: [3, 0] },
        { id: 'logs', label: 'Log group', sub: 'retention 7 days', icon: 'log', at: [1, 1] },
        { id: 'dlq', label: 'kl-inventory-q-dlq', sub: 'after 5 receives', icon: 'queue', at: [2, 1] },
        { id: 'bus', label: 'kl-orders-bus', sub: 'event bus', icon: 'bus', at: [3, 1] }
      ],
      edges: [
        { from: 'bus', to: 'rule' },
        { from: 'rule', to: 'q', label: 'SendMessage' },
        { from: 'q', to: 'fn', label: 'event source' },
        { from: 'q', to: 'dlq', style: 'dashed' },
        { from: 'fn', to: 'logs', style: 'dotted' },
        { from: 'fn', to: 'table', label: 'Fn::ImportValue', style: 'dashed' }
      ] },
    `### Cross-stack references and their traps
When a construct in one stack uses an object from another stack in the same account and Region (a {{term:cross-stack reference}}), the CDK writes a CloudFormation **export** in the producer (\`KlData:ExportsOutputFnGetAttOrders…Arn…\`), an \`Fn::ImportValue\` in the consumer, and a dependency so that the producer deploys first. That is a **strong** reference, and it is still the default in aws-cdk-lib {{fact:versions.cdkLib}}. It protects you: CloudFormation will not let KlData delete a table that KlAsync still uses. It also produces the trap called the **deadly embrace**. Remove the last use of the table from KlAsync and run \`cdk deploy --all\`: there is no longer a dependency, KlData goes first, tries to drop its exports, and fails with "Cannot delete export … as it is in use by KlAsync", the error you met in {{lesson:m11-l1}}. Three ways out:

1. **Deploy the consumer first, once:** \`cdk deploy KlAsync --exclusively\`, then \`cdk deploy KlData\`.
2. **Keep the export for one release:** add \`exportValue(orders.getTableArn())\` in KlData, which writes the same export without a consumer; deploy; remove the line in the next release. This is the fix that works in a pipeline, which always deploys everything.
3. **Use weak references** where stacks change often: they read the producer's outputs with \`Fn::GetStackOutput\` and create no exports, so nothing locks. The price is that nothing protects the consumer either: delete the table and KlAsync keeps a stale name until its next deploy, which then fails. Set the default in \`cdk.json\` (\`"@aws-cdk/core:defaultCrossStackReferences": "weak"\`), or per resource with \`CrossStackReferences.of(orders).produce(ReferenceStrength.WEAK)\`. Stacks already deployed with strong references move through \`BOTH\` (export kept, consumer switched) before \`WEAK\`.

aws-cdk-lib {{fact:versions.cdkLib}} warns at every synth until you choose a strength explicitly. Cross-account references are always weak; a strong cross-Region reference uses a pair of CDK custom resources instead of an export.

### Removal policies
Every stateful L2 has a {{term:removal policy}} (\`removalPolicy\`), which the CDK writes as both \`DeletionPolicy\` and \`UpdateReplacePolicy\`. For tables and buckets the default is \`RETAIN\`: \`cdk destroy\` leaves them behind, and the next deploy of the same app fails because \`kl-orders\` already exists. \`DESTROY\` deletes them with the stack (S3 buckets also need \`autoDeleteObjects\`); \`SNAPSHOT\` keeps a snapshot where the resource type supports one; \`RETAIN_ON_UPDATE_OR_DELETE\` keeps the resource except when its creation rolls back. KiranaLoop decides per stage: \`-c stage=prod\` gives \`RETAIN\` plus DynamoDB deletion protection, everything else \`DESTROY\`, so a lab ends with \`cdk destroy --all\` and a clean sweep.

### Tags, and other aspects
\`Tags.of(app).add("project", "kiranaloop")\` does not tag anything when the line runs. It registers an {{term:aspect}}: an object whose \`visit\` method the CDK calls for every construct in the scope during the prepare phase of synth, including constructs added later. The tag aspect sets the tag on every taggable resource in every stack, including the roles and log groups that L2 constructs create for you. Your own aspects can check rules across the app. \`RequireExpiresTag\` below implements \`IAspect\`, looks at every L1 resource that can carry tags, and adds an error annotation when \`expires\` is missing, so a synth without \`-c expires=…\` fails before anything reaches AWS. Aspects run in priority order, lowest number first (\`AspectPriority.MUTATING\` 200, \`DEFAULT\` 500, \`READONLY\` 1000), and in the order they were added when priorities are equal. \`Tags.of(…)\` adds its aspects at the default priority, so \`KlApp\` gives the check \`READONLY\`: it then runs after the tags, wherever the line sits.`
  ],
  examples: [
    {
      title: 'KlData and KlAsync: typed props, grants, an aspect, and what CDK wrote',
      intro: `Two of the four stacks of the KiranaLoop app, in a copy of the template project (its \`TemplateStack\` removed). The consumer function is a short Python handler written inline, so that this example needs no build step; the lab uses the Java handlers from Module 8 as assets. Everything here is synthesised locally, with no AWS calls; the next example deploys it to AWS Emulator.`,
      tabs: [
        { label: 'KlApp.java', lang: 'java', file: 'kl-cdk/src/main/java/com/kiranaloop/cdk/KlApp.java', code: `package com.kiranaloop.cdk;

import io.github.cdklabs.cdknag.AwsSolutionsChecks;
import software.amazon.awscdk.App;
import software.amazon.awscdk.AspectOptions;
import software.amazon.awscdk.AspectPriority;
import software.amazon.awscdk.Aspects;
import software.amazon.awscdk.Environment;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.Tags;
import software.amazon.awscdk.Validations;

/**
 * KiranaLoop CDK app with two of the four stacks: KlData and KlAsync.
 * Context: -c expires=YYYY-MM-DD (required), -c stage=prod (keeps data when a stack is deleted).
 */
public final class KlApp {
    public static void main(final String[] args) {
        App app = new App();
        boolean prod = "prod".equals(app.getNode().tryGetContext("stage"));
        String expires = (String) app.getNode().tryGetContext("expires");

        Environment env = Environment.builder()
                .account(System.getenv("CDK_DEFAULT_ACCOUNT"))
                .region(System.getenv().getOrDefault("CDK_DEFAULT_REGION", "ap-south-1"))
                .build();
        StackProps props = StackProps.builder().env(env).build();

        KlDataStack data = new KlDataStack(app, "KlData", props, prod);
        new KlAsyncStack(app, "KlAsync", new KlAsyncProps(props, data.getOrders()));

        Tags.of(app).add("project", "kiranaloop");
        Tags.of(app).add("owner", "purvam");
        Tags.of(app).add("lab", "m11");
        if (expires != null) {
            Tags.of(app).add("expires", expires);
        }
        // A check: READONLY priority runs it after every aspect that changes the tree, tags included.
        Aspects.of(app).add(new RequireExpiresTag(), AspectOptions.builder().priority(AspectPriority.READONLY).build());
        Validations.of(app).addPlugins(new AwsSolutionsChecks(app));
        app.synth();
    }

    private KlApp() { }
}` },
        { label: 'KlDataStack.java', lang: 'java', file: 'kl-cdk/src/main/java/com/kiranaloop/cdk/KlDataStack.java', code: `package com.kiranaloop.cdk;

import software.amazon.awscdk.RemovalPolicy;
import software.amazon.awscdk.Stack;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.services.dynamodb.Attribute;
import software.amazon.awscdk.services.dynamodb.AttributeType;
import software.amazon.awscdk.services.dynamodb.BillingMode;
import software.amazon.awscdk.services.dynamodb.GlobalSecondaryIndexProps;
import software.amazon.awscdk.services.dynamodb.ITable;
import software.amazon.awscdk.services.dynamodb.PointInTimeRecoverySpecification;
import software.amazon.awscdk.services.dynamodb.Table;
import software.constructs.Construct;

/** KlData: the single table kl-orders from Module 7 (PK and SK, GSI1 finds an order by its ID). */
public class KlDataStack extends Stack {
    private final Table orders;

    public KlDataStack(final Construct scope, final String id, final StackProps props, final boolean keepData) {
        super(scope, id, props);

        orders = Table.Builder.create(this, "Orders")
                .tableName("kl-orders")
                .partitionKey(Attribute.builder().name("PK").type(AttributeType.STRING).build())
                .sortKey(Attribute.builder().name("SK").type(AttributeType.STRING).build())
                .billingMode(BillingMode.PAY_PER_REQUEST)
                .pointInTimeRecoverySpecification(PointInTimeRecoverySpecification.builder()
                        .pointInTimeRecoveryEnabled(true).build())
                .removalPolicy(keepData ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY)
                .deletionProtection(keepData)
                .build();
        orders.addGlobalSecondaryIndex(GlobalSecondaryIndexProps.builder()
                .indexName("GSI1")
                .partitionKey(Attribute.builder().name("GSI1PK").type(AttributeType.STRING).build())
                .sortKey(Attribute.builder().name("GSI1SK").type(AttributeType.STRING).build())
                .build());
    }

    public ITable getOrders() {
        return orders;
    }
}` },
        { label: 'KlAsyncProps.java', lang: 'java', file: 'kl-cdk/src/main/java/com/kiranaloop/cdk/KlAsyncProps.java', code: `package com.kiranaloop.cdk;

import java.util.Objects;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.services.dynamodb.ITable;

/** Typed props: KlAsync receives the table itself, not a name typed by hand. */
public record KlAsyncProps(StackProps stack, ITable orders) {
    public KlAsyncProps {
        Objects.requireNonNull(stack, "stack");
        Objects.requireNonNull(orders, "orders");
    }
}` },
        { label: 'KlAsyncStack.java', lang: 'java', file: 'kl-cdk/src/main/java/com/kiranaloop/cdk/KlAsyncStack.java', code: `package com.kiranaloop.cdk;

import java.util.List;
import java.util.Map;
import software.amazon.awscdk.Acknowledgment;
import software.amazon.awscdk.Duration;
import software.amazon.awscdk.RemovalPolicy;
import software.amazon.awscdk.Stack;
import software.amazon.awscdk.Validations;
import software.amazon.awscdk.services.events.EventBus;
import software.amazon.awscdk.services.events.EventPattern;
import software.amazon.awscdk.services.events.Rule;
import software.amazon.awscdk.services.events.targets.SqsQueue;
import software.amazon.awscdk.services.lambda.Code;
import software.amazon.awscdk.services.lambda.Function;
import software.amazon.awscdk.services.lambda.Runtime;
import software.amazon.awscdk.services.lambda.eventsources.SqsEventSource;
import software.amazon.awscdk.services.logs.LogGroup;
import software.amazon.awscdk.services.logs.RetentionDays;
import software.amazon.awscdk.services.sqs.DeadLetterQueue;
import software.amazon.awscdk.services.sqs.Queue;
import software.constructs.Construct;

/** KlAsync: kl-orders-bus, the inventory queue and its DLQ (Module 9), and a consumer that reads kl-orders. */
public class KlAsyncStack extends Stack {
    private static final String HANDLER = String.join("\\n",
            "import json, os",
            "def handler(event, context):",
            "    for record in event['Records']:",
            "        order = json.loads(record['body'])['detail']",
            "        print('reserve stock for', order['orderId'], 'in', os.environ['TABLE_NAME'])",
            "    return {'batchItemFailures': []}");

    public KlAsyncStack(final Construct scope, final String id, final KlAsyncProps props) {
        super(scope, id, props.stack());

        EventBus bus = EventBus.Builder.create(this, "OrdersBus").eventBusName("kl-orders-bus").build();
        Queue dlq = Queue.Builder.create(this, "InventoryDlq")
                .queueName("kl-inventory-q-dlq")
                .retentionPeriod(Duration.days(14))
                .enforceSsl(true)
                .build();
        Queue queue = Queue.Builder.create(this, "InventoryQueue")
                .queueName("kl-inventory-q")
                .visibilityTimeout(Duration.seconds(60))
                .enforceSsl(true)
                .deadLetterQueue(DeadLetterQueue.builder().queue(dlq).maxReceiveCount(5).build())
                .build();
        Rule.Builder.create(this, "OrderPlacedToInventory")
                .eventBus(bus)
                .eventPattern(EventPattern.builder().source(List.of("kl.orders")).detailType(List.of("OrderPlaced")).build())
                .targets(List.of(new SqsQueue(queue)))
                .build();

        // Created here, not by Lambda on first use, so that it is tagged, expires and is deleted with the stack.
        LogGroup logs = LogGroup.Builder.create(this, "InventoryConsumerLogs")
                .logGroupName("/aws/lambda/kl-inventory-consumer")
                .retention(RetentionDays.ONE_WEEK)
                .removalPolicy(RemovalPolicy.DESTROY)
                .build();
        Function consumer = Function.Builder.create(this, "InventoryConsumer")
                .functionName("kl-inventory-consumer")
                .runtime(Runtime.PYTHON_3_15)
                .handler("index.handler")
                .code(Code.fromInline(HANDLER))
                .timeout(Duration.seconds(20))
                .logGroup(logs)
                .environment(Map.of("TABLE_NAME", props.orders().getTableName()))   // uses KlData
                .build();
        consumer.addEventSource(SqsEventSource.Builder.create(queue).batchSize(10).reportBatchItemFailures(true).build());
        props.orders().grantReadWriteData(consumer);                                  // uses KlData

        // cdk-nag findings on the role that CDK generated for the function, each with a written reason (lesson 11.4).
        Validations.of(consumer).acknowledge(
                Acknowledgment.builder()
                        .id("AwsSolutions-IAM4[Policy::arn:<AWS::Partition>:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole]")
                        .reason("The AWS managed basic execution policy only lets the function write its own logs.")
                        .build(),
                Acknowledgment.builder()
                        .id("AwsSolutions-IAM5")
                        .reason("grantReadWriteData adds <table ARN>/index/* so that the function can query the GSIs of kl-orders; nothing else is wildcarded.")
                        .build());
    }
}` },
        { label: 'RequireExpiresTag.java', lang: 'java', file: 'kl-cdk/src/main/java/com/kiranaloop/cdk/RequireExpiresTag.java', code: `package com.kiranaloop.cdk;

import software.amazon.awscdk.Annotations;
import software.amazon.awscdk.CfnResource;
import software.amazon.awscdk.IAspect;
import software.amazon.awscdk.TagManager;
import software.constructs.IConstruct;

/** Course rule (A7): every taggable resource carries an expires tag, so the sweep can find forgotten ones. */
public final class RequireExpiresTag implements IAspect {
    @Override
    public void visit(final IConstruct node) {
        TagManager tags = TagManager.of(node);
        if (node instanceof CfnResource && tags != null && !tags.tagValues().containsKey("expires")) {
            Annotations.of(node).addError("No expires tag: synthesise with -c expires=YYYY-MM-DD");
        }
    }
}` },
        { label: 'cdk CLI', lang: 'bash', code: `cd kl-cdk
export AWS_REGION=ap-south-1
# 1. Without -c expires the aspect fails the synth: one error per taggable resource
cdk synth --no-notices -q 2>&1 | grep -c 'No expires tag'
# 2. With it: a warning about reference strength, and the templates
cdk synth --no-notices -q -c expires=2026-12-28 2>&1 | grep -A1 '^WARNING'
jq -c '.Resources[] | select(.Type == "AWS::IAM::Policy") | .Properties.PolicyDocument.Statement[] | {Action, Resource}' cdk.out/KlAsync.template.json
jq -c '.Resources[] | select(.Type == "AWS::SQS::QueuePolicy") | .Properties.PolicyDocument.Statement[] | select(.Effect == "Allow") | {Principal, Action, Condition}' cdk.out/KlAsync.template.json
jq -r '.Outputs[].Export.Name' cdk.out/KlData.template.json
jq -r '.artifacts.KlAsync.dependencies[]' cdk.out/manifest.json
jq -c '.Resources[] | select(.Type == "AWS::DynamoDB::Table") | {DeletionPolicy, UpdateReplacePolicy, tags: [.Properties.Tags[].Key]}' cdk.out/KlData.template.json
# 3. The same code for prod keeps the table
cdk synth --no-notices -q -c expires=2026-12-28 -c stage=prod > /dev/null 2>&1
jq -c '.Resources[] | select(.Type == "AWS::DynamoDB::Table") | {DeletionPolicy, UpdateReplacePolicy, DeletionProtectionEnabled: .Properties.DeletionProtectionEnabled}' cdk.out/KlData.template.json
# 4. Weak references: plain outputs in KlData, Fn::GetStackOutput in KlAsync
cdk synth --no-notices -q -c expires=2026-12-28 -c @aws-cdk/core:defaultCrossStackReferences=weak > /dev/null 2>&1
jq -c '.Outputs | to_entries[] | {output: .key, export: .value.Export}' cdk.out/KlData.template.json
jq -c '[.. | objects | select(has("Fn::GetStackOutput")) | .["Fn::GetStackOutput"].OutputName] | unique' cdk.out/KlAsync.template.json`, run: { id: 'm11-l3-synth', env: 'bash', transcript: true, timeout: 600, setup: 'mkdir -p kl-cdk && cp -rn "$REPO/labs/tools/cdk-java-template/." kl-cdk/ && rm -f kl-cdk/src/main/java/com/kiranaloop/cdk/TemplateStack.java kl-cdk/src/test/java/com/kiranaloop/cdk/TemplateStackTest.java' } }
      ],
      after: `What to notice:

- Nine resources lacked \`expires\`, so the synth failed before anything reached AWS. The count includes the role and the event source mapping that the CDK created for you: the tag aspect reaches them too, and so does the check.
- One line of Java, \`grantReadWriteData\`, became twelve DynamoDB actions on the table ARN and \`<ARN>/index/*\`, both read through \`Fn::ImportValue\` from KlData. The event source added the five SQS actions on the queue alone. The rule target wrote the queue policy: only \`events.amazonaws.com\`, only for this rule's ARN.
- KlData exports two values (the table's ARN and name), and the manifest records that KlAsync depends on KlData. That dependency is what decides the deployment order, and the next example shows what happens when it disappears.
- The dev table has \`Delete\` for both policies, and every course tag. With \`-c stage=prod\` the same code gives \`Retain\` twice and deletion protection.
- With weak references, KlData's outputs have no \`Export\`, and KlAsync reads them with \`Fn::GetStackOutput\`: nothing can lock, and nothing protects.`
    },
    {
      title: 'The deadly embrace in AWS Emulator, and the way out',
      intro: `Real output from AWS Emulator, which deploys both stacks from the CDK CLI (the environment was bootstrapped in a hidden setup step, as in {{lesson:m11-l2}}). After the first deployment, KlAsync stops using the table: the two lines marked \`// uses KlData\` are deleted. Then the usual \`cdk deploy --all\`, and the fix.`,
      tabs: [
        { label: 'cdk CLI', lang: 'bash', code: `cd kl-cdk
cdk deploy --all -c expires=2026-12-28 --require-approval never --no-notices 2>&1 | grep -E '✅|❌'
aws cloudformation list-exports --query "Exports[?starts_with(Name, 'KlData')].Name" --output text | tr '\\t' '\\n'
aws cloudformation list-imports --export-name "$(aws cloudformation list-exports --query "Exports[?starts_with(Name, 'KlData:ExportsOutputRef')].Name" --output text)" --output text
# KlAsync stops using the table: delete the two lines marked "uses KlData"
sed -i '/uses KlData/d' src/main/java/com/kiranaloop/cdk/KlAsyncStack.java
cdk deploy --all -c expires=2026-12-28 --require-approval never --no-notices 2>&1 | grep -E '✅|❌|DeploymentError'
# The way out: deploy the consumer on its own, then the producer
cdk deploy KlAsync --exclusively -c expires=2026-12-28 --require-approval never --no-notices 2>&1 | grep -E '✅|❌'
cdk deploy KlData -c expires=2026-12-28 --require-approval never --no-notices 2>&1 | grep -E '✅|❌'
aws cloudformation list-exports --query "length(Exports[?starts_with(Name, 'KlData')])"
cdk destroy --all -f -c expires=2026-12-28 --no-notices 2>&1 | grep -E '✅|❌'
aws dynamodb list-tables --query 'length(TableNames)'`, run: { id: 'm11-l3-embrace', env: 'emulator', transcript: true, timeout: 900, setup: 'cd kl-cdk && cdk bootstrap aws://000000000000/ap-south-1 --no-notices' } }
      ],
      after: `What to notice:

- The first deployment created both stacks in dependency order, and \`list-imports\` confirms that KlAsync imports KlData's exports.
- After the two lines were deleted, KlAsync no longer needs the table, so the CDK no longer orders the stacks: KlData went first, tried to drop its exports and rolled back with "Cannot delete export … as it is in use by KlAsync". Nothing was damaged, but nothing moved either.
- Deploying KlAsync on its own removed the imports; \`--exclusively\` makes sure only the named stack is deployed. KlData could then drop its exports. In a pipeline that always deploys everything, use \`exportValue\` for one release instead, or weak references from the start.
- \`cdk destroy --all\` deleted both stacks, and the table with them, because this is the dev stage (\`DESTROY\`). With \`-c stage=prod\` the table would have stayed, protected from deletion.`
    }
  ],
  tryIt: [
    { type: 'command', prompt: 'In `KlAsyncStack`, the function `consumer` must read and write the orders table passed in `props`. Write the one Java statement that grants exactly that.', accept: ['props.orders().grantReadWriteData(consumer);', 're:^props\\.orders\\(\\)\\.grantReadWriteData\\(\\s*consumer\\s*\\);?$', 're:^props\\.orders\\(\\)\\.getGrants\\(\\)\\.readWriteData\\(\\s*consumer\\s*\\);?$'], model: 'props.orders().grantReadWriteData(consumer);', explain: 'The grant adds a policy to the function\'s generated role with the DynamoDB data actions on the table and its indexes, and creates the cross-stack reference that orders the deployment. `props.orders().getGrants().readWriteData(consumer)` is the newer equivalent.' },
    { type: 'predict', prompt: 'The app sets `"@aws-cdk/core:defaultCrossStackReferences": "weak"` in `cdk.json` and is deployed. Later someone deletes the KlData stack (the dev table goes with it). What happens to KlAsync?', options: [
      { text: 'Nothing at first: KlAsync stays deployed with the old table name in its environment and policy, so the consumer fails at run time; the next deploy of KlAsync fails because the KlData output no longer exists.', correct: true, why: 'A weak reference is resolved only when the consumer stack is created or updated. Nothing stopped the producer from being deleted, and nothing updates the consumer.' },
      { text: 'CloudFormation refuses to delete KlData because KlAsync uses its outputs.', correct: false, why: 'That protection comes from exports and Fn::ImportValue, which weak references do not create.' },
      { text: 'CloudFormation deletes KlAsync too.', correct: false, why: 'Stacks are never deleted because another stack was deleted; there is no cascade.' },
      { text: 'KlAsync switches to a strong reference automatically.', correct: false, why: 'The reference strength comes from your code and cdk.json; CloudFormation knows nothing about it.' }
    ] },
    { type: 'open', prompt: 'The lab app will have four stacks: KlNetwork (`kl-vpc` and security groups), KlData (`kl-orders`), KlApi (`kl-orders-api`, `kl-place-order`, `kl-order-saga`) and KlAsync (`kl-orders-bus`, the queues and consumers). Sketch which values cross between the stacks, in which direction, which references you would make strong or weak, and the removal policy of every stateful resource in dev and in prod.', checklist: [
      'References flow one way, from the stacks that change least (KlNetwork, KlData) to the ones that change most (KlApi, KlAsync), with no cycles.',
      'Values that cross are passed as typed objects (IVpc, ISecurityGroup, ITable, IEventBus), not as strings.',
      'Strong references where the protection matters (the table used by the API); weak or no references where stacks are restructured often, with the trade-off stated.',
      'kl-orders: RETAIN plus deletion protection in prod, DESTROY in dev; queues and log groups DESTROY; buckets DESTROY with autoDeleteObjects only in dev.',
      'Every stack gets the course tags through Tags.of(app), and a check such as RequireExpiresTag stops a synth without expires.'
    ], model: `KlNetwork passes \`kl-vpc\` and its security groups to KlApi (if its functions run in the VPC); they change rarely, so strong references are safe and stop anyone deleting a VPC in use. KlData passes \`kl-orders\` to KlApi (strong: an API without its table must be impossible) and to KlAsync (weak, because consumers come and go; or strong, with "deploy the consumer first" in the runbook). KlApi publishes to \`kl-orders-bus\`, so the bus must sit where KlApi can reference it without a cycle: in KlAsync deployed before KlApi, or in a small stack of its own. Removal policies: \`kl-orders\` RETAIN with deletion protection in prod and DESTROY in dev; queues, DLQs, log groups, the bus and the functions DESTROY everywhere (drain the prod DLQs first); buckets RETAIN in prod, DESTROY with \`autoDeleteObjects\` in dev.` }
  ],
  mistakes: [
    { mistake: `Passing table and queue names between stacks as strings, and writing IAM policies for them by hand.`, fix: `Pass the construct (\`ITable\`, \`IQueue\`) in typed props and use \`grant…\` methods. The CDK then orders the deployment, uses the real ARNs, adds KMS permissions when keys are involved, and the compiler catches a missing value.` },
    { mistake: `Removing the last use of a shared resource and running \`cdk deploy --all\`, which fails with "Cannot delete export … as it is in use".`, fix: `Deploy the consumer first (\`cdk deploy KlAsync --exclusively\`), or keep the export one more release with \`exportValue(…)\`, or use weak references for stacks that change often. Decide the strength explicitly so the synth warning goes away.` },
    { mistake: `Expecting \`cdk destroy\` to delete the table, then seeing the next deploy fail because \`kl-orders\` already exists.`, fix: `A Table's default removal policy is \`RETAIN\`. Choose the policy per stage (DESTROY in dev, RETAIN with deletion protection in prod), and delete retained resources deliberately before redeploying.` },
    { mistake: `Letting Lambda create its own log group on the first invocation.`, fix: `That log group is untagged, never expires and survives \`cdk destroy\`, so the sweep finds it and it slowly bills for storage. Create the log group in the stack with a retention period and pass it to the function, as \`KlAsyncStack\` does.` },
    { mistake: `Adding a checking aspect before the \`Tags.of(…)\` lines at the default priority, so it runs before the tags and reports every resource as untagged.`, fix: `Tags use the default priority (500), and equal priorities run in the order they were added. Register checks with \`AspectOptions.builder().priority(AspectPriority.READONLY).build()\`, so they always see the finished tree.` }
  ],
  production: `### Stack boundaries follow lifecycle and ownership
KiranaLoop's four stacks reflect how often things change and who owns them: the network almost never, the data rarely and carefully, the API and consumers daily. References run one way, from stable to changing stacks, so that daily deployments never have to touch the stack that holds the data. A team that owns a service owns its stack.

### Names and stages
Physical names (\`kl-orders\`, \`kl-inventory-q\`) make scripts and dashboards readable, and Modules 7 to 9 rely on them, but they block replacement and stop two copies of the app from living in one account. Production apps either let CloudFormation generate names or put the stage in every name (\`kl-orders-prod\`), and pass names to code through environment variables, never hard-coded.

### Least privilege by construction
Grants give each function exactly the actions it needs on exactly the resources it uses; cdk-nag still flags the \`index/*\` wildcard, which deserves a one-line reason ({{lesson:m11-l4}}). \`cdk diff\` shows every IAM change in a table before deployment, which is the review a security engineer wants to see.

### Cost and clean-up
Create log groups in the stack with retention, tag everything with \`Tags.of(app)\` and activate the tags as cost allocation tags, and use DESTROY in short-lived stages so that \`cdk destroy --all\` leaves the sweep clean. Remember what stays on purpose: retained tables in prod, the CDKToolkit stack, and the DLQs you decided to keep.`,
  deeper: `### How the CDK builds a reference
At synth time \`orders.getTableArn()\` is a token. When a token from stack A is used in stack B, the CDK adds an output with an export to A (\`ExportsOutputFnGetAttOrdersA9B65338Arn17F87B9C\`, from the attribute and a hash), replaces the token in B with \`Fn::ImportValue\`, and calls \`B.addDependency(A)\`. With weak references the output is named \`PublishOutput…\` and has no export. \`exportValue\` creates exactly the export the automatic mechanism would, which is why it can hold an export in place for one release.

### Reference strength in detail
The three strengths are \`STRONG\` (export plus \`Fn::ImportValue\`), \`WEAK\` (\`Fn::GetStackOutput\` only) and \`BOTH\` (export kept, consumer switched to \`Fn::GetStackOutput\`). Scopes: app-wide in \`cdk.json\`, per producer with \`CrossStackReferences.of(resource).produce(…)\`, per consuming subtree with \`CrossStackReferences.of(scope).consume(…)\`, and per use with \`Stack.consumeReference(value, strength)\`. Moving a deployed app from strong to weak takes two deployments: \`BOTH\` everywhere, then \`WEAK\`.

### Java idioms that help
Records make immutable props cheap to write. \`List.of\` and \`Map.of\` (up to ten entries; \`Map.ofEntries\` beyond) replace JavaScript literals. Import each class by name. With a wildcard such as \`import software.amazon.awscdk.services.lambda.*;\`, the simple name \`Runtime\` clashes with \`java.lang.Runtime\` and the code stops compiling ("reference to Runtime is ambiguous"); \`Function\` clashes the same way with \`java.util.function.*\`. A single-type import such as \`import software.amazon.awscdk.services.lambda.Runtime;\` wins over \`java.lang\`. Missing optional props are \`null\`, so check context values before use. Keep stacks thin and move groups of resources into your own \`Construct\` subclasses (for example a \`QueueWithDlq\` used by all three consumers); that is how L3 patterns are written.`,
  interview: {
    answer: `I structure a CDK app by lifecycle: network, data, API and async stacks, with references flowing one way from stable to changing stacks. Stacks receive typed constructs, not strings, so the CDK computes dependencies and least-privilege IAM through grant methods. Stateful resources get explicit removal policies per stage, with retention and deletion protection in production, and aspects enforce rules such as tags across the app. The trap is cross-stack references: by default they are exports with Fn::ImportValue, which lock the producer, so removing a shared resource fails until the consumer is deployed first, or the export is kept one more release. For stacks that change often I use weak references through Fn::GetStackOutput, accepting that nothing then protects the consumer.`,
    followups: [
      { q: 'What is the deadly embrace?', a: 'A producer stack cannot remove an export while a consumer still imports it, and once the code no longer references it, the CDK no longer deploys the consumer first. Fix it by deploying the consumer first, keeping the export with exportValue for one release, or using weak references.' },
      { q: 'Why use grant methods instead of writing IAM policies?', a: 'They produce exactly the actions for the intent (read, write, send), on the real ARNs including indexes, add KMS permissions when a key is used, and keep policies in step with the resources when the code changes. Hand-written policies drift and are usually broader.' }
    ]
  },
  recall: {
    line: 'Maven project: pom.xml (pinned), cdk.json (app command, context), KlApp (App, env, Tags, cdk-nag), one class per stack. Pass constructs in typed props; grant instead of IAM. Strong references lock the producer: consumer first, exportValue, or weak. Removal policy per stage. Tags are aspects.',
    cards: [
      { front: 'What does table.grantReadWriteData(fn) generate?', back: 'A policy on the function\'s role with the DynamoDB data actions (Get, BatchGet, Query, Scan, ConditionCheck, DescribeTable, stream reads, Put, Update, Delete, BatchWrite) on the table ARN and ARN/index/*, plus KMS permissions if the table uses a customer managed key.' },
      { front: 'The deadly embrace: what and how out?', back: 'A strong reference makes the producer export a value that the consumer imports; when the consumer stops using it, the producer cannot remove the export while it is imported. Out: deploy the consumer first (--exclusively), keep the export with exportValue for one release, or use weak references (Fn::GetStackOutput).' },
      { front: 'Default removal policy of a Table or Bucket, and how it maps to CloudFormation?', back: 'RETAIN, written as both DeletionPolicy and UpdateReplacePolicy. DESTROY deletes with the stack (buckets also need autoDeleteObjects), SNAPSHOT where supported, RETAIN_ON_UPDATE_OR_DELETE keeps it except when its creation rolls back.' },
      { front: 'How do Tags.of(app).add(...) and custom aspects work?', back: 'They register aspects; during the prepare phase of synth the CDK calls visit() on every construct in the scope, including ones added later. Tags are mutating aspects; checks should run at default or READONLY priority and fail synth with Annotations.addError.' }
    ]
  },
  quick: [
    { id: 'm11-l3-q1', type: 'single', stem: 'A `Table` construct is created without a `removalPolicy`. What happens to the table and its items on `cdk destroy`?', options: [
      { text: 'The table stays, with its data, and no stack owns it any more.', correct: true, why: 'Stateful L2 constructs default to RETAIN, which is written as DeletionPolicy Retain. The next deploy of the same app then fails on the existing name.' },
      { text: 'The table is deleted with the stack.', correct: false, why: 'Only an explicit RemovalPolicy.DESTROY does that.' },
      { text: 'CloudFormation takes a snapshot and deletes the table.', correct: false, why: 'That is SNAPSHOT, which is not the default.' },
      { text: 'cdk destroy fails until the table is empty.', correct: false, why: 'That is the S3 rule for non-empty buckets with DESTROY; it does not apply to retained tables.' }
    ] },
    { id: 'm11-l3-q2', type: 'multi', stem: 'KlAsync stops using `kl-orders`, and `cdk deploy --all` fails with "Cannot delete export KlData:… as it is in use by KlAsync". Which actions get the change deployed? (Choose two.)', options: [
      { text: 'Run cdk deploy KlAsync --exclusively, then cdk deploy KlData.', correct: true, why: 'The consumer stops importing first; then the producer can drop the export.' },
      { text: 'Add exportValue(orders.getTableArn()) (and the name) to KlData for one release, deploy, then remove it.', correct: true, why: 'KlData keeps the export while KlAsync stops importing, so both deploy; the next release removes the now unused export.' },
      { text: 'Delete the KlData stack and deploy again.', correct: false, why: 'CloudFormation refuses to delete a stack whose exports are imported, and in prod it would mean losing the table.' },
      { text: 'Add DeletionPolicy Retain to the export.', correct: false, why: 'Outputs and exports have no deletion policy; the lock comes from the import.' }
    ] },
    { id: 'm11-l3-q3', type: 'short', stem: 'Which method of a DynamoDB `Table` construct gives a Lambda function permission to read and write its items?', accept: ['grantReadWriteData', 'grantReadWriteData()', 'table.grantReadWriteData', 're:^(table\\.|orders\\.)?grantReadWriteData(\\(.*\\))?;?$'], explain: 'grantReadWriteData(fn). grantReadData and grantWriteData give half of it; grantFullAccess also allows table management actions, which a consumer does not need.' }
  ],
  refs: [
    { title: 'Working with the AWS CDK in Java', url: 'https://docs.aws.amazon.com/cdk/v2/guide/work-with-cdk-java.html' },
    { title: 'Permissions and the AWS CDK (grants)', url: 'https://docs.aws.amazon.com/cdk/v2/guide/permissions.html' },
    { title: 'Resources and the AWS CDK: references between stacks and removal policies', url: 'https://docs.aws.amazon.com/cdk/v2/guide/resources.html' }
  ]
}]);
