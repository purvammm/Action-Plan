/* Lesson 11.4: testing infrastructure code. Fine-grained assertions with Capture and a snapshot test in
   JUnit, cdk-nag v3 rule packs with a fix and a justified acknowledgement, reviewing cdk diff against a
   stack deployed in AWS Emulator, and keeping secrets out of templates. Every run copies
   labs/tools/cdk-java-template into the group's working directory (kl-cdk/), so nothing changes in the repo. */
COURSE.addLessons('m11', [{
  id: 'm11-l4',
  num: '11.4',
  title: 'Testing infrastructure code',
  minutes: 60,
  label: 'High priority',
  prereqs: ['m11-l3'],
  exam: ['2.2', '1.2'],
  simple: `A CDK app turns into plain CloudFormation templates on your laptop, so you can test it before anything reaches AWS. Unit tests check that the templates keep the promises that matter, such as the table keys and deletion protection; a snapshot test flags any change at all; cdk-nag checks every resource against published security rules. Before each deploy you read \`cdk diff\`, which lists what will be added, changed, replaced or deleted.`,
  analogy: {
    text: `Think of the drawings for a new KiranaLoop warehouse. The architect's own checklist confirms what the client asked for: a loading bay on each side and fire exits on every floor (unit tests). A copy of last month's approved drawings shows at a glance that someone moved a wall (the snapshot). The city's building code applies rules nobody in the team wrote (cdk-nag). On the day work starts, the site manager compares the drawings with the building already standing (\`cdk diff\`).`,
    limit: `Approved drawings stay approved, but CDK versions and rule packs change underneath you: an upgrade can alter the template, so a snapshot difference is a question to answer, not proof of a mistake.`
  },
  how: [
    `### Four checks, three of them offline
A CDK app is a program whose output is a set of CloudFormation templates, and every check in this lesson reads that output. **Fine-grained assertions** ask whether the template keeps the promises you made; a **{{term:snapshot test}}** asks whether anything changed at all; **{{term:cdk-nag}}** asks whether every resource follows published rules; **{{term:cdk diff}}** asks what a deploy would add, change, replace or delete. The first three run inside \`mvn test\` and \`cdk synth\` with no AWS access; only the diff reads the deployed stack.`,
    { type: 'diagram', id: 'm11-l4-d1', title: 'Where each check runs', desc: 'Left to right: the KiranaLoop CDK app in Java is synthesised by cdk synth into CloudFormation templates in cdk.out. JUnit tests build each stack in memory with Template.fromStack and run fine-grained assertions and a snapshot comparison, without writing cdk.out. During synthesis the cdk-nag rule packs run as policy validation plugins and fail the synth on any unacknowledged error. All of this happens on the laptop or in a pull request with no AWS access. Only cdk diff reaches into the AWS account: it reads the template of the deployed stack and compares it with the new one, and cdk deploy follows only after a person has read that diff.', w: 5, h: 2,
      groups: [
        { label: 'Laptop or pull request: no AWS access needed', from: [0, 0], to: [2, 1], kind: 'plain' },
        { label: 'AWS account (ap-south-1)', from: [3, 1], to: [4, 1], kind: 'account' }
      ],
      nodes: [
        { id: 'app', label: 'KiranaLoop CDK app', sub: 'KlApp, KlData, KlAsync', icon: 'file', at: [0, 0] },
        { id: 'synth', label: 'cdk synth', sub: 'runs the Java app', icon: 'workflow', at: [1, 0] },
        { id: 'tpl', label: 'Templates', sub: 'cdk.out/*.template.json', icon: 'file', at: [2, 0] },
        { id: 'diff', label: 'cdk diff', sub: 'new template vs deployed', icon: 'log', at: [3, 0], tone: 'accent' },
        { id: 'deploy', label: 'cdk deploy', sub: 'after a person reads the diff', icon: 'pipeline', at: [4, 0] },
        { id: 'junit', label: 'JUnit tests', sub: 'assertions and snapshot', icon: 'box', at: [0, 1] },
        { id: 'nag', label: 'cdk-nag rule packs', sub: 'errors fail the synth', icon: 'shield', at: [1, 1] },
        { id: 'stacks', label: 'Deployed stacks', sub: 'KlData, KlAsync', icon: 'account', at: [3, 1] }
      ],
      edges: [
        { from: 'app', to: 'synth' }, { from: 'synth', to: 'tpl' }, { from: 'tpl', to: 'diff' }, { from: 'diff', to: 'deploy' },
        { from: 'app', to: 'junit', label: 'Template.fromStack', style: 'dashed' },
        { from: 'synth', to: 'nag', label: 'validation plugin', style: 'dashed' },
        { from: 'diff', to: 'stacks', style: 'dotted' },
        { from: 'deploy', to: 'stacks', label: 'change set' }
      ] },
    `### Fine-grained assertions
\`Template.fromStack(stack)\` synthesises one stack in memory and returns a \`Template\` you can query. The methods you use most:

- \`hasResourceProperties(type, pattern)\`: at least one resource of that type has properties that match the pattern.
- \`hasResource(type, pattern)\`: the same, but the pattern covers the whole resource, so it can also check \`DeletionPolicy\` and \`UpdateReplacePolicy\`.
- \`resourceCountIs(type, n)\`, \`findResources(type)\`, \`hasOutput(id, pattern)\`.

Patterns match deeply but partially: an object in the pattern may leave out keys the template has, at any depth. Lists are the exception. A literal \`List.of(...)\` must match in length and order, although the objects inside it are still matched partially. \`Match\` changes the rule where you need it: \`Match.arrayWith\` for a subset of a list, \`Match.objectEquals\` for an exact object, \`Match.absent()\` for a key that must not exist, \`Match.stringLikeRegexp\`, \`Match.serializedJson\` for JSON stored in a string (a state machine definition) and \`Match.not\`. A \`Capture\` in place of a value records what was there, so ordinary JUnit assertions can examine it.

Assert the promises a stack makes to the rest of the system: the key names the order API queries, retention and deletion protection, encryption, least-privilege grants. Do not assert generated logical IDs or every property; that is the snapshot's job.

### Snapshot tests
A snapshot test keeps the whole synthesised template in the repository and fails when it changes. It catches changes nobody meant to make, such as a refactor that moves a construct or a default that changed in a CDK upgrade. It cannot say whether a change is right, and the CDK guide warns that upgrades and context changes also change templates. Java has no built-in snapshot matcher (Jest has \`toMatchSnapshot\`), so the worked example uses a small helper that stores sorted JSON under \`src/test/resources/snapshots/\` and lists the changed paths. Update it on purpose, after reading the change, and commit the new snapshot in the same pull request.

### cdk-nag rule packs and acknowledgements
cdk-nag ({{fact:versions.cdkNag}} in the course template) checks every resource in the app against rule packs:`,
    { type: 'table', caption: 'cdk-nag rule packs (Java class names)', head: ['Pack', 'Based on', 'When KiranaLoop would use it'], rows: [
      ['AWS Solutions (`AwsSolutionsChecks`)', 'checks the AWS Solutions Library uses to vet solutions', 'every app: the course default'],
      ['Serverless (`ServerlessChecks`)', 'the open serverless-rules project', 'apps with Lambda, API Gateway, SQS, SNS or EventBridge'],
      ['HIPAA Security (`HIPAASecurityChecks`)', 'the AWS Config conformance pack for HIPAA', 'health data (not KiranaLoop)'],
      ['NIST 800-53 rev 4 and rev 5 (`NIST80053R4Checks`, `NIST80053R5Checks`)', 'US federal security controls', 'customers who require NIST alignment'],
      ['PCI DSS 3.2.1 (`PCIDSS321Checks`)', 'the card industry standard', 'card data; KiranaLoop mocks UPI and stores no cards']
    ] },
    `Since version 3, packs run as CDK policy validation plugins: \`Validations.of(app).addPlugins(new AwsSolutionsChecks(app))\`. During \`cdk synth\` every rule runs. An error-level finding that is not acknowledged makes the CLI print \`Synthesis finished with errors\`, write \`cdk.out/validation-report.json\` and exit 1; warnings, such as AwsSolutions-DDB3 for a table without point-in-time recovery, are reported but do not fail. In a unit test, \`app.synth()\` throws instead, which is how the base apps of Modules 5 and 7 test it (their tests named \`cdkNagPassesWithJustifiedAcknowledgements…\`).

When a rule really does not fit, acknowledge it on the smallest construct it applies to, with a reason: \`Validations.of(dlq).acknowledge(Acknowledgment.builder().id("Serverless-SQSRedrivePolicy").reason("…").build())\`. A base rule id covers every finding of that rule on the construct and its children; a finding id such as \`AwsSolutions-IAM5[Action::s3:*]\` covers exactly one. An acknowledgement on a whole stack also covers constructs someone adds next year. Good reasons are specific and checkable: why the rule does not apply, or which risk is accepted, by whom and until when.

The base apps of Modules 5 and 7 show both kinds. AwsSolutions-VPC7 (no flow logs) and AwsSolutions-ELB2 (no load balancer access logs) are accepted risks for one-session labs: the reasons say that nothing reads those logs and that they cost money, and both controls belong on in production. AwsSolutions-IAM4 for \`AmazonSSMManagedInstanceCore\` (the policy Session Manager documents) and AwsSolutions-EC29 (no termination protection on a tunnel instance that \`cleanup.sh\` must delete) are cases where the rule does not fit.`,
    `### Read \`cdk diff\` before every deploy
\`cdk diff\` compares the synthesised template with the template of the deployed stack and marks each change \`[+]\` (add), \`[-]\` (remove) or \`[~]\` (modify). Look for three things. **Replacement**: a property marked \`(requires replacement)\` and a resource line ending in \`replace\` mean CloudFormation creates a new resource and removes the old one; for a table or a queue that means new, empty storage under a new name. Moving a construct in the tree changes its logical ID, which shows as one delete and one add. **Security changes**: IAM statements and security group rules appear in their own tables, and \`--security-only\` shows only changes that broaden access. **Deletions** of anything that holds data.

\`--method auto\` (the default) asks CloudFormation for a read-only change set through the CDK deploy role and falls back to a template comparison; \`--method template\` compares templates through the read-only lookup role, faster but it can report a cosmetic change as a replacement. \`--template file.json\` compares with a saved template and needs no account at all. To gate on the result, \`--fail\` exits 1 on any difference, and since CLI 2.1145.0 \`--fail-on destructive\` exits 1 only when a resource would be replaced, deleted or orphaned (\`broadening\` and \`any-change\` also exist). \`cdk deploy --require-approval broadening\`, the default, asks before deploying changes that broaden IAM or security groups.

### Keep secrets out of templates
Anyone who can read the stack can read its template: the CloudFormation console, \`cloudformation:GetTemplate\`, the \`cdk.out\` artifact of a pipeline and your Git history all hold it.`,
    { type: 'table', caption: 'Where a secret ends up', head: ['Approach in CDK', 'What the template holds', 'Verdict'], rows: [
      ['`SecretValue.unsafePlainText("…")`, or a literal in an environment variable', 'the secret itself', 'never'],
      ['`secret.secretValueFromJson("password")` passed to a write-only property such as `MasterUserPassword`', 'a dynamic reference `{{resolve:secretsmanager:arn:…:secret:kl/orders/db:SecretString:password::}}` (CDK builds the ARN), resolved by CloudFormation at deploy time', 'fine'],
      ['the same reference in a Lambda environment variable', 'the reference, which CloudFormation turns into plaintext in the function configuration', 'never'],
      ['`StringParameter.valueForStringParameter(this, "/kl/orders/api-base-url")`', 'a parameter of type `AWS::SSM::Parameter::Value<String>`: the name only', 'fine for configuration'],
      ['`SecretValue.ssmSecure("/kl/orders/db-password")` for a property that supports it, such as `MasterUserPassword`', 'a dynamic reference `{{resolve:ssm-secure:/kl/orders/db-password}}`; CloudFormation never returns the value', 'fine, but only in the properties CloudFormation lists'],
      ['the secret name in an environment variable plus `secret.grantRead(fn)`; code calls `GetSecretValue` with the caching client from {{lesson:m02-l7}}', 'the name only', 'best for application code']
    ] },
    `Secrets Manager can also generate the value at deploy time (\`generateSecretString\`, or \`Credentials.fromGeneratedSecret\` for RDS), so no person or pipeline ever sees it. With the feature flag \`@aws-cdk/core:checkSecretUsage\` set to \`true\` in \`cdk.json\` (\`cdk init\` sets it; the course template does not yet), a \`SecretValue\` refuses to become an ordinary string unless you call \`unsafeUnwrap()\`. cdk-nag adds checks such as AwsSolutions-SMG4 (no rotation) and AwsSolutions-ECS2 (plaintext environment variables in an ECS task definition). A secret that reached Git is compromised: rotate it; deleting the line does not remove it from history.`
  ],
  examples: [
    {
      title: 'Fine-grained assertions, a Capture and a snapshot for KlData',
      intro: `Copy the course template to \`~/aws-course/kl-cdk\` and delete \`TemplateStack.java\` and its test. KlData defines the \`kl-orders\` table from Module 7. The tests check its keys, that it survives stack deletion and replacement, and that the sparse low-stock index projects only what the reorder list shows. The run then simulates a teammate's pull request with \`sed\`.`,
      tabs: [
        { label: 'KlDataStack.java', lang: 'java', file: 'kl-cdk/src/main/java/com/kiranaloop/cdk/KlDataStack.java', code: `package com.kiranaloop.cdk;

import java.util.List;
import software.amazon.awscdk.RemovalPolicy;
import software.amazon.awscdk.Stack;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.services.dynamodb.Attribute;
import software.amazon.awscdk.services.dynamodb.AttributeType;
import software.amazon.awscdk.services.dynamodb.BillingMode;
import software.amazon.awscdk.services.dynamodb.GlobalSecondaryIndexProps;
import software.amazon.awscdk.services.dynamodb.PointInTimeRecoverySpecification;
import software.amazon.awscdk.services.dynamodb.ProjectionType;
import software.amazon.awscdk.services.dynamodb.Table;
import software.constructs.Construct;

/** KlData: the kl-orders single table from Module 7. */
public class KlDataStack extends Stack {
    private final Table orders;

    public KlDataStack(final Construct scope, final String id, final StackProps props) {
        super(scope, id, props);
        orders = Table.Builder.create(this, "Orders")
                .tableName("kl-orders")
                .partitionKey(Attribute.builder().name("PK").type(AttributeType.STRING).build())
                .sortKey(Attribute.builder().name("SK").type(AttributeType.STRING).build())
                .billingMode(BillingMode.PAY_PER_REQUEST)
                .pointInTimeRecoverySpecification(PointInTimeRecoverySpecification.builder()
                        .pointInTimeRecoveryEnabled(true).build())
                .deletionProtection(true)
                .removalPolicy(RemovalPolicy.RETAIN)       // DeletionPolicy and UpdateReplacePolicy: Retain
                .build();
        // GSI1: one order by its ID. GSI2: sparse low-stock index (only items below reorderLevel carry GSI2PK).
        orders.addGlobalSecondaryIndex(GlobalSecondaryIndexProps.builder().indexName("GSI1")
                .partitionKey(Attribute.builder().name("GSI1PK").type(AttributeType.STRING).build())
                .sortKey(Attribute.builder().name("GSI1SK").type(AttributeType.STRING).build())
                .projectionType(ProjectionType.ALL).build());
        orders.addGlobalSecondaryIndex(GlobalSecondaryIndexProps.builder().indexName("GSI2")
                .partitionKey(Attribute.builder().name("GSI2PK").type(AttributeType.STRING).build())
                .sortKey(Attribute.builder().name("GSI2SK").type(AttributeType.STRING).build())
                .projectionType(ProjectionType.INCLUDE)
                .nonKeyAttributes(List.of("productName", "qty", "reorderLevel")).build());
    }

    public Table getOrders() {
        return orders;
    }
}` },
        { label: 'KlDataStackTest.java', lang: 'java', file: 'kl-cdk/src/test/java/com/kiranaloop/cdk/KlDataStackTest.java', code: `package com.kiranaloop.cdk;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import software.amazon.awscdk.App;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.assertions.Capture;
import software.amazon.awscdk.assertions.Match;
import software.amazon.awscdk.assertions.Template;

class KlDataStackTest {
    // Synthesised in memory: no AWS account, no cdk.out.
    private final Template template = Template.fromStack(
            new KlDataStack(new App(), "KlData", StackProps.builder().build()));

    @Test
    void ordersTableHasTheModule7KeysAndOnDemandBilling() {
        template.resourceCountIs("AWS::DynamoDB::Table", 1);
        template.hasResourceProperties("AWS::DynamoDB::Table", Map.of(
                "TableName", "kl-orders",
                "BillingMode", "PAY_PER_REQUEST",
                "KeySchema", List.of(                    // a literal list must match in length and order
                        Map.of("AttributeName", "PK", "KeyType", "HASH"),
                        Map.of("AttributeName", "SK", "KeyType", "RANGE"))));
    }

    @Test
    void ordersSurviveStackDeletionAndReplacement() {
        // hasResource sees the whole resource, so it can check DeletionPolicy next to Properties.
        template.hasResource("AWS::DynamoDB::Table", Map.of(
                "DeletionPolicy", "Retain",
                "UpdateReplacePolicy", "Retain",
                "Properties", Match.objectLike(Map.of(
                        "DeletionProtectionEnabled", true,
                        "PointInTimeRecoverySpecification", Map.of("PointInTimeRecoveryEnabled", true)))));
    }

    @Test
    void indexesServeTheAccessPatterns() {
        Capture indexes = new Capture();
        template.hasResourceProperties("AWS::DynamoDB::Table", Map.of("GlobalSecondaryIndexes", indexes));
        List<String> names = indexes.asArray().stream().map(i -> (String) ((Map<?, ?>) i).get("IndexName")).toList();
        assertEquals(List.of("GSI1", "GSI2"), names);
        // The sparse low-stock index carries only what the reorder list shows.
        template.hasResourceProperties("AWS::DynamoDB::Table", Map.of(
                "GlobalSecondaryIndexes", Match.arrayWith(List.of(Match.objectLike(Map.of(
                        "IndexName", "GSI2",
                        "Projection", Map.of(
                                "ProjectionType", "INCLUDE",
                                "NonKeyAttributes", List.of("productName", "qty", "reorderLevel"))))))));
    }

    @Test
    void templateMatchesTheReviewedSnapshot() throws Exception {
        Snapshots.assertMatches("KlData", template);
    }
}` },
        { label: 'Snapshots.java', lang: 'java', file: 'kl-cdk/src/test/java/com/kiranaloop/cdk/Snapshots.java', code: String.raw`package com.kiranaloop.cdk;

import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.TreeSet;
import software.amazon.awscdk.assertions.Template;

/** Compares a template with a reviewed copy in src/test/resources/snapshots. Jackson comes with aws-cdk-lib. */
final class Snapshots {
    private static final ObjectMapper JSON = new ObjectMapper()
            .enable(SerializationFeature.INDENT_OUTPUT).enable(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS);

    static void assertMatches(String name, Template template) throws Exception {
        Path file = Path.of("src/test/resources/snapshots", name + ".json");
        String actual = JSON.writeValueAsString(template.toJSON());
        if (Boolean.getBoolean("snapshot.update") || !Files.exists(file)) {
            Files.createDirectories(file.getParent());
            Files.writeString(file, actual + "\n");
            System.out.println("Snapshot written: " + file + " (review it and commit it)");
            return;
        }
        List<String> changes = new ArrayList<>();
        compare("", JSON.readTree(file.toFile()), JSON.readTree(actual), changes);
        assertTrue(changes.isEmpty(), "The template no longer matches " + file + ":\n  " + String.join("\n  ", changes)
                + "\nIf the change is intended, run mvn test -Dsnapshot.update=true and commit the new snapshot.");
    }

    private static void compare(String path, JsonNode before, JsonNode after, List<String> out) {
        if (before.equals(after)) {
            return;
        }
        if (before.isObject() && after.isObject()) {
            TreeSet<String> keys = new TreeSet<>();
            before.fieldNames().forEachRemaining(keys::add);
            after.fieldNames().forEachRemaining(keys::add);
            keys.forEach(k -> compare(path + "/" + k, before.path(k), after.path(k), out));
        } else {
            out.add(path + ": " + (before.isMissingNode() ? "(absent)" : before) + " -> " + (after.isMissingNode() ? "(absent)" : after));
        }
    }

    private Snapshots() { }
}` },
        { label: 'Run the tests', lang: 'bash', code: String.raw`cd kl-cdk
mvn -q -B test
grep -h "Tests run" target/surefire-reports/*.txt
# A teammate's pull request: deletion protection off, and a TTL attribute on kl-orders
sed -i 's/\.deletionProtection(true)/.deletionProtection(false).timeToLiveAttribute("expiresAt")/' src/main/java/com/kiranaloop/cdk/KlDataStack.java
mvn -q -B test > test.log; grep -E "Tests run:|<<<|!!|/Resources/" test.log | awk '!seen[$0]++'
# The reviewer rejects the change: put the line back
sed -i 's/\.deletionProtection(false).timeToLiveAttribute("expiresAt")/.deletionProtection(true)/' src/main/java/com/kiranaloop/cdk/KlDataStack.java
mvn -q -B test && grep -h "Tests run" target/surefire-reports/*.txt`, run: { id: 'm11-l4-assertions', env: 'bash', transcript: true, timeout: 600,
          setup: String.raw`T="$REPO/labs/tools/cdk-java-template"
mkdir -p kl-cdk
(cd "$T" && find . -type f) | while read -r f; do [ -e "kl-cdk/$f" ] || { mkdir -p "kl-cdk/$(dirname "$f")"; cp "$T/$f" "kl-cdk/$f"; }; done
rm -f kl-cdk/src/main/java/com/kiranaloop/cdk/TemplateStack.java kl-cdk/src/test/java/com/kiranaloop/cdk/TemplateStackTest.java
cat > kl-cdk/src/main/java/com/kiranaloop/cdk/KlApp.java <<'EOF'
package com.kiranaloop.cdk;

import software.amazon.awscdk.App;
import software.amazon.awscdk.StackProps;

public final class KlApp {
    public static void main(final String[] args) {
        App app = new App();
        new KlDataStack(app, "KlData", StackProps.builder().build());
        app.synth();
    }

    private KlApp() { }
}
EOF` } }
      ],
      after: `What to notice:

- The first run found no snapshot and wrote one; from then on that file is the reviewed baseline, committed with the code.
- The teammate's change broke two tests for different reasons. The fine-grained test names the property (\`!! Expected true but received false\`). The snapshot lists both changed paths, including \`TimeToLiveSpecification\`, which no test asked about: a TTL on \`kl-orders\` lets DynamoDB delete every order whose \`expiresAt\` is in the past.
- A failed CDK assertion reaches JUnit as a \`RuntimeException\` from the jsii runtime, so Maven counts it under **Errors**; the snapshot's \`assertTrue\` is a **Failure**. Both fail the build.`
    },
    {
      title: 'cdk-nag fails the synth, then passes with a fix and one justified acknowledgement',
      intro: `KlAsync is the first part of the Module 9 event flow: the bus \`kl-orders-bus\`, a rule for \`OrderPlaced\` and the queue \`kl-inventory-q\` with its DLQ. \`KlApp\` (the template's, with the course tags) now creates both stacks and registers two packs: \`Validations.of(app).addPlugins(new AwsSolutionsChecks(app, NagPackProps.builder().verbose(true).build()), new ServerlessChecks(app))\`. Predict the findings for the first version before you read the output.`,
      tabs: [
        { label: 'KlAsyncStack.java (first version)', lang: 'java', file: 'kl-cdk/src/main/java/com/kiranaloop/cdk/KlAsyncStack.java', code: `package com.kiranaloop.cdk;

import java.util.List;
import software.amazon.awscdk.Duration;
import software.amazon.awscdk.Stack;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.services.events.EventBus;
import software.amazon.awscdk.services.events.EventPattern;
import software.amazon.awscdk.services.events.Rule;
import software.amazon.awscdk.services.events.targets.SqsQueue;
import software.amazon.awscdk.services.sqs.DeadLetterQueue;
import software.amazon.awscdk.services.sqs.Queue;
import software.constructs.Construct;

/** KlAsync, first version: OrderPlaced events from kl-orders-bus to kl-inventory-q. */
public class KlAsyncStack extends Stack {
    public KlAsyncStack(final Construct scope, final String id, final StackProps props) {
        super(scope, id, props);
        EventBus bus = EventBus.Builder.create(this, "OrdersBus").eventBusName("kl-orders-bus").build();
        Queue dlq = Queue.Builder.create(this, "InventoryDlq")
                .queueName("kl-inventory-q-dlq")
                .retentionPeriod(Duration.days(14))
                .build();
        Queue queue = Queue.Builder.create(this, "InventoryQueue")
                .queueName("kl-inventory-q")
                .visibilityTimeout(Duration.seconds(60))
                .deadLetterQueue(DeadLetterQueue.builder().queue(dlq).maxReceiveCount(5).build())
                .build();
        Rule.Builder.create(this, "OrderPlacedToInventory")
                .eventBus(bus)
                .eventPattern(EventPattern.builder().source(List.of("kl.orders")).detailType(List.of("OrderPlaced")).build())
                .targets(List.of(new SqsQueue(queue)))
                .build();
    }
}` },
        { label: 'KlAsyncStack.java (reviewed)', lang: 'java', file: 'kl-cdk/review/KlAsyncStack.java', code: `package com.kiranaloop.cdk;

import java.util.List;
import software.amazon.awscdk.Acknowledgment;
import software.amazon.awscdk.Duration;
import software.amazon.awscdk.Stack;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.Validations;
import software.amazon.awscdk.services.events.EventBus;
import software.amazon.awscdk.services.events.EventPattern;
import software.amazon.awscdk.services.events.Rule;
import software.amazon.awscdk.services.events.targets.SqsQueue;
import software.amazon.awscdk.services.events.targets.SqsQueueProps;
import software.amazon.awscdk.services.sqs.DeadLetterQueue;
import software.amazon.awscdk.services.sqs.Queue;
import software.constructs.Construct;

/** KlAsync, reviewed: TLS-only queues, a DLQ for the rule target, one acknowledgement with a reason. */
public class KlAsyncStack extends Stack {
    public KlAsyncStack(final Construct scope, final String id, final StackProps props) {
        super(scope, id, props);
        EventBus bus = EventBus.Builder.create(this, "OrdersBus").eventBusName("kl-orders-bus").build();
        Queue dlq = Queue.Builder.create(this, "InventoryDlq")
                .queueName("kl-inventory-q-dlq")
                .retentionPeriod(Duration.days(14))
                .enforceSsl(true)                                  // fixes AwsSolutions-SQS4
                .build();
        Validations.of(dlq).acknowledge(Acknowledgment.builder()
                .id("Serverless-SQSRedrivePolicy")
                .reason("kl-inventory-q-dlq is the dead-letter queue of kl-inventory-q and of the OrderPlaced rule target. "
                        + "A redrive policy here would only move failed messages one queue further; they stay 14 days for inspection and redrive.")
                .build());
        Queue queue = Queue.Builder.create(this, "InventoryQueue")
                .queueName("kl-inventory-q")
                .visibilityTimeout(Duration.seconds(60))
                .enforceSsl(true)                                  // fixes AwsSolutions-SQS4
                .deadLetterQueue(DeadLetterQueue.builder().queue(dlq).maxReceiveCount(5).build())
                .build();
        Rule.Builder.create(this, "OrderPlacedToInventory")
                .eventBus(bus)
                .eventPattern(EventPattern.builder().source(List.of("kl.orders")).detailType(List.of("OrderPlaced")).build())
                // Events EventBridge cannot deliver go to the same DLQ (fixes Serverless-EventBusDLQ).
                .targets(List.of(new SqsQueue(queue, SqsQueueProps.builder().deadLetterQueue(dlq).build())))
                .build();
    }
}` },
        { label: 'Synthesise twice', lang: 'bash', code: String.raw`cd kl-cdk
cdk synth --no-notices -q; echo "cdk synth exit status: $?"
cp review/KlAsyncStack.java src/main/java/com/kiranaloop/cdk/KlAsyncStack.java
cdk synth --no-notices -q && ls cdk.out/*.template.json
# Every acknowledgement and its reason, as recorded in the cloud assembly
jq -r 'to_entries[] | .key as $path | .value[] | select(.type == "aws:cdk:acknowledged-rules") | .data | to_entries[] | "\($path)  \(.key)\n  reason: \(.value)"' cdk.out/KlAsync.metadata.json`, run: { id: 'm11-l4-nag', env: 'bash', transcript: true, timeout: 600, setup: String.raw`cat > kl-cdk/src/main/java/com/kiranaloop/cdk/KlApp.java <<'EOF'
package com.kiranaloop.cdk;

import io.github.cdklabs.cdknag.AwsSolutionsChecks;
import io.github.cdklabs.cdknag.NagPackProps;
import io.github.cdklabs.cdknag.ServerlessChecks;
import software.amazon.awscdk.App;
import software.amazon.awscdk.Environment;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.Tags;
import software.amazon.awscdk.Validations;

public final class KlApp {
    public static void main(final String[] args) {
        App app = new App();
        Environment env = Environment.builder()
                .account(System.getenv("CDK_DEFAULT_ACCOUNT"))
                .region(System.getenv().getOrDefault("CDK_DEFAULT_REGION", "ap-south-1"))
                .build();
        new KlDataStack(app, "KlData", StackProps.builder().env(env).build());
        new KlAsyncStack(app, "KlAsync", StackProps.builder().env(env).build());
        Tags.of(app).add("project", "kiranaloop");
        Tags.of(app).add("owner", "purvam");
        Tags.of(app).add("lab", "m11");
        Validations.of(app).addPlugins(
                new AwsSolutionsChecks(app, NagPackProps.builder().verbose(true).build()),
                new ServerlessChecks(app));
        app.synth();
    }

    private KlApp() { }
}
EOF` } }
      ],
      after: `What to notice:

- The first synth stopped with four errors from two packs and exit status 1, so a pipeline would stop here. Each finding names the construct path (\`KlAsync/InventoryDlq/Resource\`) and the id to acknowledge.
- Three findings had a real fix: \`enforceSsl(true)\` adds a queue policy that denies requests without TLS (\`aws:SecureTransport\`), and the rule target got a DLQ for events EventBridge cannot deliver.
- One finding did not fit: Serverless-SQSRedrivePolicy asks every queue for a redrive policy, including the DLQ itself. That is the one acknowledgement, on that one queue, with a reason a reviewer can check.
- The acknowledgement is recorded with its reason in \`cdk.out/KlAsync.metadata.json\` (type \`aws:cdk:acknowledged-rules\`), and the \`jq\` line lists every one. Run it when you review a pull request. AwsSolutions-SQS3 did not fire for the DLQ, because cdk-nag sees that another queue uses it as a dead-letter queue.`
    },
    {
      title: 'Read the diff a pull request would deploy',
      intro: `This runs against AWS Emulator, which has no CDK bootstrap stack, so the rehearsal deploys the synthesised KlAsync template with \`aws cloudformation deploy\` (after creating the SSM parameter that CDK templates read their bootstrap version from). Then a pull request renames the queue and lowers \`maxReceiveCount\`.`,
      tabs: [
        { label: 'AWS CLI and CDK CLI', lang: 'bash', code: String.raw`cd kl-cdk
aws ssm put-parameter --name /cdk-bootstrap/hnb659fds/version --type String --value 34 --query Version
aws cloudformation deploy --template-file cdk.out/KlAsync.template.json --stack-name KlAsync
# A pull request: rename the queue and lower maxReceiveCount
sed -i 's/"kl-inventory-q"/"kl-inventory-queue"/; s/maxReceiveCount(5)/maxReceiveCount(3)/' src/main/java/com/kiranaloop/cdk/KlAsyncStack.java
cdk diff KlAsync --method=template
cdk diff KlAsync --method=template --fail-on destructive > gate.txt 2>&1; status=$?; tail -3 gate.txt; echo "exit status: $status"`, run: { id: 'm11-l4-diff', env: 'emulator', transcript: true, timeout: 600 } }
      ],
      after: `What to notice:

- The CLI could not assume the CDK lookup role (the emulator has no bootstrap stack) and used the default credentials. In a real account the pipeline's read-only role may assume that role; this message is the first thing to check when a diff job fails.
- \`QueueName (requires replacement)\` and the word \`replace\` on the resource line: CloudFormation would create \`kl-inventory-queue\` and delete \`kl-inventory-q\` with any messages in it. The \`maxReceiveCount\` change on its own would be an update in place.
- Plain \`cdk diff\` exited 0 even with differences. With \`--fail-on destructive\` it named the replacement and exited 1, which is how a pull request check blocks it.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `This assertion runs against the KlData template from the first example. What happens?`, lang: 'java', code: `template.hasResourceProperties("AWS::DynamoDB::Table", Map.of(
        "KeySchema", List.of(Map.of("AttributeName", "PK"))));`, options: [
      { text: 'It fails: a literal list must match in length and order, and the table has two key schema entries.', correct: true, why: 'Lists are the exception to partial matching. `Match.arrayWith(List.of(Map.of("AttributeName", "PK")))` would pass.' },
      { text: 'It passes: patterns are partial, so one matching list element is enough.', correct: false, why: 'Partial matching applies to objects. A subset of a list needs `Match.arrayWith`.' },
      { text: 'It fails because the object in the list leaves out `KeyType`.', correct: false, why: 'Objects inside a literal list are still matched partially; leaving out `KeyType` is fine. The length of the list is what fails.' },
      { text: 'It passes, because `hasResourceProperties` ignores `KeySchema`.', correct: false, why: 'It checks any property you put in the pattern.' }
    ] },
    { type: 'command', prompt: `Your pull request check has no AWS access. It saved main's template as \`main/KlData.template.json\`. Write the \`cdk diff\` command that compares the KlData stack with that file and exits 1 only if a resource would be replaced, deleted or orphaned.`, accept: [
      'cdk diff KlData --template main/KlData.template.json --fail-on destructive',
      're:^(npx )?cdk diff KlData (--template[ =]main/KlData\\.template\\.json --fail-on[ =]destructive|--fail-on[ =]destructive --template[ =]main/KlData\\.template\\.json)$',
      're:^(npx )?cdk diff (--template[ =]main/KlData\\.template\\.json --fail-on[ =]destructive|--fail-on[ =]destructive --template[ =]main/KlData\\.template\\.json) KlData$'
    ], model: 'cdk diff KlData --template main/KlData.template.json --fail-on destructive', explain: `\`--template\` compares with a saved file and implies \`--method=template\`, so no credentials are needed. \`--fail-on destructive\` (CDK CLI 2.1145.0 or later) fails only on replacements, deletions and orphaned resources; \`--fail\` would fail on any difference. The stack name is required because the app has more than one stack.` },
    { type: 'open', prompt: `A teammate asks you to approve this pull request. The output is from a real \`cdk diff\` run in the build sandbox, and the change also adds \`Validations.of(reporting).acknowledge(...)\` for AwsSolutions-IAM5 with the reason "Reporting needs DynamoDB access." What do you reply?`, lang: 'text', code: `Stack KlData
IAM Statement Changes
┌───┬──────────────────────┬────────┬────────────────┬──────────────────────────────┬───────────┬────────────────────────────────────┐
│   │ Resource             │ Effect │ Action         │ Principal                    │ Condition │ Defined in                         │
├───┼──────────────────────┼────────┼────────────────┼──────────────────────────────┼───────────┼────────────────────────────────────┤
│ + │ \${ReportingRole.Arn} │ Allow  │ sts:AssumeRole │ Service:lambda.amazonaws.com │           │ KlData/ReportingRole               │
├───┼──────────────────────┼────────┼────────────────┼──────────────────────────────┼───────────┼────────────────────────────────────┤
│ + │ *                    │ Allow  │ dynamodb:*     │ AWS:\${ReportingRole}         │           │ KlData/ReportingRole/DefaultPolicy │
└───┴──────────────────────┴────────┴────────────────┴──────────────────────────────┴───────────┴────────────────────────────────────┘
Resources
[+] AWS::IAM::Role KlData/ReportingRole ReportingRole34EAE4A8
[+] AWS::IAM::Policy KlData/ReportingRole/DefaultPolicy ReportingRoleDefaultPolicy29DCBB53
[~] AWS::DynamoDB::Table KlData/Orders OrdersA9B65338 replace
 └─ [~] TableName (requires replacement)
     ├─ [-] kl-orders
     └─ [+] kl-orders-v2`, checklist: [
      'I block the merge and say why in one sentence per problem.',
      'I spot that renaming the table replaces it: a new, empty kl-orders-v2 while the orders stay in the retained old table, which the application no longer uses.',
      'I spot that dynamodb:* on * lets the reporting function delete tables and read every table in the account.',
      'I reject the acknowledgement because its reason does not explain why the wildcard is needed, and I suggest orders.grantReadData(reporting) instead.'
    ], model: `Request changes. Two problems:

1. **The table would be replaced.** \`TableName\` requires replacement, so CloudFormation creates an empty \`kl-orders-v2\` and, because of \`UpdateReplacePolicy: Retain\`, keeps the old \`kl-orders\` with all orders, but nothing uses it any more. Keep the name. If a new table is truly needed, plan a migration (export to S3 or a copy job, switch the code, then retire the old table) in separate pull requests.
2. **The grant is far too wide.** \`dynamodb:*\` on \`*\` lets a reporting function delete tables and read every table in the account, and "Reporting needs DynamoDB access" does not justify a wildcard. Use \`orders.grantReadData(reporting)\`, which grants only read actions on \`kl-orders\` and its indexes; then cdk-nag has nothing to acknowledge.

A \`--fail-on destructive\` check would have caught the first problem; the IAM table exists for the second.` }
  ],
  mistakes: [
    { mistake: `Asserting generated logical IDs (\`OrdersA9B65338\`) or copying the whole template into fine-grained tests.`, fix: `Assert by resource type and meaningful properties (\`TableName\`, keys, policies). Logical IDs change when constructs move, and the full template is the snapshot's job.` },
    { mistake: `Running \`mvn test -Dsnapshot.update=true\` as soon as the snapshot test fails, without reading the change.`, fix: `Read the listed paths first. If the change is intended, update the snapshot in the same pull request so the reviewer sees the code and the template change together; if not, fix the code.` },
    { mistake: `Acknowledging a cdk-nag finding that has a one-line fix, or acknowledging on the stack or app with a reason like "not needed".`, fix: `Fix what can be fixed (\`enforceSsl(true)\`, a DLQ, a scoped grant). Acknowledge only on the construct concerned, with a finding id where the rule has several, and a reason that explains why the rule does not apply or who accepted the risk until when.` },
    { mistake: `Deploying without reading \`cdk diff\`, and missing a \`replace\` on a table or queue after a rename or after moving a construct to another place in the tree.`, fix: `Read the diff before every deploy; gate pull requests with \`--fail-on destructive\`; keep physical names and construct IDs of stateful resources stable, and protect tables with deletion protection and \`RemovalPolicy.RETAIN\`.` },
    { mistake: `Putting a password into a Lambda environment variable with a dynamic reference or \`SecretValue.unsafePlainText\`.`, fix: `Pass the secret name, grant read access with \`secret.grantRead(fn)\` and read the value at run time with a caching client. Dynamic references belong only in write-only properties such as \`MasterUserPassword\`.` }
  ],
  production: `### How teams run these checks
Unit tests, the snapshot and cdk-nag run in every pull request and need no AWS access, so they take a minute or two and cost nothing. The diff runs with read-only credentials, and a person reads it before the deploy is approved (lesson 11.5 builds that pipeline). Some teams add integration tests that deploy a throwaway copy of a stack and call it; the CDK project ships \`integ-runner\` for this. They catch what templates cannot show, such as a wrong event pattern, but they cost real resources and minutes.

### Acknowledgements are code
Treat every \`acknowledge\` call as a security decision. Many teams make the security owner a required reviewer for files that contain acknowledgements (GitHub CODEOWNERS can do this), list them with the \`jq\` line from the second example during reviews, and give accepted risks an end date or a ticket. A quarterly review removes acknowledgements whose reason no longer holds, for example a lab VPC that became permanent and now needs flow logs.

### Rules beyond one app
cdk-nag sees only what the CDK app synthesises. Organisations enforce shared rules at deploy time with CloudFormation Hooks or AWS CloudFormation Guard rules, and check IAM with IAM Access Analyzer policy validation ({{lesson:m02-l5}}).

### Cost of skipping it
A test that fails in a pull request costs a minute. A deploy that replaces \`kl-orders\` during a festival sale costs an incident, a data recovery from point-in-time backups and lost orders in ₹.`,
  deeper: `### How validation plugins work
A rule pack implements CDK's \`IPolicyValidationPlugin\`. After synthesis the CLI hands the templates to each plugin, collects the violations into \`cdk.out/validation-report.json\` (the cdk-nag README calls the file policy-validation-report.json; the CLI version in this course writes validation-report.json) and fails the synth if any error is not acknowledged. Acknowledgements live in construct metadata (\`aws:cdk:acknowledged-rules\`), not in the template, unless you set \`writeSuppressionsToCloudFormation(true)\` in \`NagPackProps\`, which copies them into each resource's \`Metadata\` in the cdk-nag v2 format for existing compliance tools. cdk-nag v2 used an Aspect and \`NagSuppressions\`; tests that looked for cdk-nag errors in \`Annotations\` do not apply to v3.

### Escape hatches
When an L2 construct has no option for a fix, you can set the raw CloudFormation property with \`addPropertyOverride\`. Rule packs do not see such overrides: in the build sandbox, a bucket whose \`LoggingConfiguration\` was set this way still failed AwsSolutions-S1 although the template contained the setting. So acknowledge the rule with the reason "remediated through property override", as the cdk-nag README advises, and write a fine-grained test, which is then the only proof that the override is there.

### Keeping snapshots stable
Asset hashes (the S3 key of a Lambda bundle) change whenever the code changes, so snapshot only stacks without assets or replace those values before comparing. Commit \`cdk.context.json\`, so lookups return the same values on every machine, and pin the CDK version in \`pom.xml\` as the course template does; a version upgrade then shows up as one reviewed snapshot update.

### Fail first in CI
The helper in the example writes a missing snapshot and passes. In CI that would hide a deleted snapshot file, so a stricter version fails when the file is missing and the \`CI\` environment variable is set (GitHub Actions sets \`CI=true\`).`,
  interview: {
    answer: `I test infrastructure code in layers, mostly before anything is deployed. Unit tests synthesise each stack in memory with the CDK assertions library and check the promises that matter: table keys, deletion protection and point-in-time recovery, encryption and least-privilege grants. A snapshot test catches any change nobody intended, such as a CDK upgrade altering a default. cdk-nag runs the AWS Solutions and Serverless rule packs during synth, so a broken rule fails the build unless someone acknowledges it on that construct with a reason reviewers can challenge. Before every deploy, the pipeline shows cdk diff, and I look for replaced stateful resources and broadened IAM. Secrets never appear in templates; code reads them at run time.`,
    followups: [
      { q: 'Why not rely on snapshot tests alone?', a: 'They fail on every change, including harmless ones from CDK upgrades, so people learn to update them without reading, and they say nothing about intent. Fine-grained assertions document what must stay true and survive refactors; the snapshot is a net for changes nobody meant to make.' },
      { q: 'When is suppressing a cdk-nag rule acceptable?', a: 'When the rule does not apply, such as a redrive policy on a queue that is itself a DLQ, or when a risk is accepted on purpose by an owner with an end date. Scope it to one construct and one finding, write the reason in the code and have it reviewed. Never acknowledge at app level to unblock a release.' }
    ]
  },
  recall: {
    line: 'Assertions for promises, snapshot for surprises, cdk-nag for rules (fix first, acknowledge one construct with a reason), cdk diff before every deploy, secrets only as references.',
    cards: [
      { front: 'How does hasResourceProperties match objects and lists?', back: 'Objects deeply and partially (extra keys allowed, at any depth). A literal list must match exactly in length and order; use Match.arrayWith for a subset and Match.objectEquals for an exact object.' },
      { front: 'cdk-nag v3: run a pack and accept one finding', back: 'Validations.of(app).addPlugins(new AwsSolutionsChecks(app)); Validations.of(construct).acknowledge(Acknowledgment with id and reason). An unacknowledged error makes cdk synth exit 1.' },
      { front: 'Three things to look for in a cdk diff', back: 'Resources marked replace or (requires replacement), especially stateful ones; deletions; and the IAM statement and security group tables that show broadened access.' },
      { front: 'Where may a secret appear in a CloudFormation template?', back: 'Never as a value. A write-only property may take a {{resolve:secretsmanager:…}} dynamic reference; application code gets the secret name and reads the value at run time.' }
    ]
  },
  quick: [
    { id: 'm11-l4-q1', type: 'single', stem: 'With cdk-nag v3, which call accepts only the `AwsSolutions-IAM5` finding for the action `s3:*` on the role construct `appRole`?', options: [
      { text: '`Validations.of(appRole).acknowledge(Acknowledgment.builder().id("AwsSolutions-IAM5[Action::s3:*]").reason("…").build())`', correct: true, why: 'A finding id in square brackets acknowledges exactly that finding on that construct; other IAM5 findings, such as `Resource::*`, still fail.' },
      { text: '`NagSuppressions.addResourceSuppressions(appRole, …)`', correct: false, why: 'That is the cdk-nag v2 API, removed in v3.' },
      { text: '`Validations.of(app).acknowledge(Acknowledgment.builder().id("AwsSolutions-IAM5").reason("…").build())`', correct: false, why: 'It acknowledges every IAM5 finding on every construct in the app, including future ones.' },
      { text: 'Fix it with `addPropertyOverride` on the policy and add nothing else.', correct: false, why: 'Rule packs do not see raw overrides, so the finding would stay; the cdk-nag README advises an acknowledgement with the reason "remediated through property override".' }
    ] },
    { id: 'm11-l4-q2', type: 'multi', stem: 'A Lambda function in KlApi needs the password in the secret `kl/orders/db`. Which designs keep the password out of the template **and** out of the function configuration? (Choose two.)', options: [
      { text: 'Put the secret name in an environment variable, call `secret.grantRead(fn)` and read the value at run time with a caching client.', correct: true, why: 'The template and the function configuration hold only the name; the value travels only inside `GetSecretValue` responses.' },
      { text: 'Let Secrets Manager generate the password at deploy time (`generateSecretString`) and read it at run time.', correct: true, why: 'Nobody types or sees the value, and the template holds only the generation rules.' },
      { text: 'Pass `secret.secretValueFromJson("password")` as an environment variable.', correct: false, why: 'The template holds only a dynamic reference, but CloudFormation resolves it into plaintext in the function configuration, readable by anyone with `lambda:GetFunctionConfiguration`.' },
      { text: 'Use `SecretValue.unsafePlainText` and restrict who can read the stack.', correct: false, why: 'The password is then in the template, in `cdk.out` and in Git history.' }
    ] },
    { id: 'm11-l4-q3', type: 'short', stem: 'Which `cdk diff` option (with its value) exits with code 1 only when a resource would be replaced, deleted or orphaned?', accept: ['--fail-on destructive', '--fail-on=destructive', 're:^--fail-on[ =]destructive$'], explain: '`--fail-on destructive` arrived in CDK CLI 2.1145.0. `--fail` (the same as `--fail-on any-change`) fails on every difference, `broadening` only on widened security permissions.' }
  ],
  refs: [
    { title: 'Testing AWS CDK applications (AWS CDK Developer Guide)', url: 'https://docs.aws.amazon.com/cdk/v2/guide/testing.html' },
    { title: 'cdk-nag: rule packs and acknowledging rules (cdklabs on GitHub)', url: 'https://github.com/cdklabs/cdk-nag' },
    { title: 'cdk diff command reference (AWS CDK Developer Guide)', url: 'https://docs.aws.amazon.com/cdk/v2/guide/ref-cli-cmd-diff.html' }
  ]
}]);
