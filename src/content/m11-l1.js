/* Lesson 11.1: CloudFormation essentials (template anatomy, parameters, mappings, conditions, outputs, intrinsic
   functions, change sets, drift detection, rollback behaviour, DeletionPolicy and UpdateReplacePolicy, nested stacks
   and StackSets awareness). Runs against AWS Emulator 1.0.1367, whose CloudFormation was checked call by call. */
COURSE.addLessons('m11', [{
  id: 'm11-l1',
  num: '11.1',
  title: 'CloudFormation essentials',
  minutes: 60,
  label: 'Core',
  prereqs: ['m01-l3', 'm09-l1'],
  exam: ['2.2', '2.1'],
  simple: `CloudFormation reads a text file, the template, that lists the AWS resources you want and how each one is configured, and creates them together as one unit called a stack. To change something you change the file: CloudFormation works out what to add, modify, replace or delete, and can show you that plan before it touches anything. If a step fails, it puts the stack back the way it was, and it remembers every resource so that it can delete them all again.`,
  analogy: {
    text: `Think of a building contractor who works only from drawings. The drawing is the template, and the site register that lists every wall and pipe the contractor put in is the stack. Before any change, the contractor sends a revision note ("move this wall, rebuild that room"), which is the change set, and you sign it or not. An inspector who walks the site and compares it with the drawings is drift detection, and a note on the drawing that says "keep the strongroom if the building is demolished" is a DeletionPolicy.`,
    limit: `A real contractor would never knock down a room because you renamed it on the drawing; CloudFormation replaces some resources when certain properties change, and the replacement starts empty unless you planned for the data.`
  },
  how: [
    `### Templates and stacks
A {{term:template}} is a JSON or YAML file. Only the \`Resources\` section is required; the others make one template reusable across stages and Regions:

| Section | What it holds | KiranaLoop example |
| --- | --- | --- |
| \`AWSTemplateFormatVersion\`, \`Description\` | Format version (always \`2010-09-09\`) and a note (up to 1,024 bytes) | "KiranaLoop inventory queue" |
| \`Parameters\` | Inputs given at create or update time, with type, default and allowed values | \`Stage\`: \`dev\` or \`prod\` |
| \`Mappings\` | Fixed lookup tables read with \`Fn::FindInMap\` | message retention per stage |
| \`Conditions\` | Booleans built from parameters; a resource, property or output can depend on one | \`IsProd\` |
| \`Resources\` | Each resource: a logical ID, a \`Type\` such as \`AWS::SQS::Queue\`, \`Properties\` and optional attributes (\`DependsOn\`, \`Condition\`, \`DeletionPolicy\`, \`UpdateReplacePolicy\`) | \`InventoryQueue\` |
| \`Outputs\` | Values to read after deployment, optionally exported for other stacks | the queue URL |
| \`Rules\`, \`Metadata\`, \`Transform\` | Parameter checks before deployment, tool metadata, macros such as AWS SAM | rarely needed here |

A template can declare up to {{fact:values.cfn.maxResources}} resources, {{fact:values.cfn.maxParameters}} parameters, {{fact:values.cfn.maxOutputs}} outputs and {{fact:values.cfn.maxMappings}} mappings. A template body sent in the request can be {{fact:values.cfn.templateBodyBytes}}; read from S3 it can be {{fact:values.cfn.templateS3Size}}.

A {{term:stack}} is one deployed copy of a template. CloudFormation records, for every {{term:logical ID}} in the template (\`InventoryQueue\`), the **physical ID** of the real resource it made (the queue URL). That record is what lets it update or delete exactly what it created, and nothing else.

### Intrinsic functions and the dependency graph
{{term:Intrinsic function}}s compute values at deployment time. The ones you will use every week:

| Function (YAML short form) | Returns |
| --- | --- |
| \`!Ref Stage\` / \`!Ref InventoryQueue\` | a parameter's value, or a resource's main identifier (for a queue, its URL) |
| \`!GetAtt InventoryDlq.Arn\` | another attribute of a resource |
| \`!Sub kl-inventory-q-\${Stage}\` | a string with \`\${…}\` filled in, including pseudo parameters such as \`\${AWS::Region}\` and \`\${AWS::AccountId}\` |
| \`!FindInMap [StageSettings, !Ref Stage, RetentionSeconds]\` | a value from a mapping |
| \`!Equals\`, \`!If\`, \`!And\`, \`!Or\`, \`!Not\` | conditions; \`!If [IsProd, 5, 3]\` picks a value, \`AWS::NoValue\` removes a property |
| \`!ImportValue name\` | an output another stack exported |
| \`!Join\`, \`!Select\`, \`!Split\`, \`!GetAZs\`, \`!Cidr\`, \`!Base64\` | string, list and network helpers |

Every \`Ref\` or \`GetAtt\` is also a dependency: \`InventoryQueue\` needs the DLQ's ARN, so CloudFormation creates the DLQ first and deletes it last. Resources with no path between them are created in parallel. \`DependsOn\` adds an order that no reference expresses.`,
    { type: 'diagram', id: 'm11-l1-d1', title: 'From template to stack, and what drift detection compares', desc: 'The template file kl-inventory.yaml is the desired state. create-change-set turns it into a change set that lists what will be added, modified or removed and whether anything is replaced. Executing the change set updates the stack kl-inventory-dev, which creates and tracks two resources: the queue kl-inventory-q-dev and its dead-letter queue kl-inventory-q-dlq-dev, which has DeletionPolicy Retain. Below the queue, a manual edit in the console or CLI changes the queue outside CloudFormation. Drift detection, below the stack, reads the values the stack expects and the actual values of the queue, and reports any difference.', w: 4, h: 2,
      nodes: [
        { id: 'tpl', label: 'kl-inventory.yaml', sub: 'template: desired state', icon: 'file', at: [0, 0] },
        { id: 'cs', label: 'Change set', sub: 'add, modify, remove, replace?', icon: 'workflow', at: [1, 0] },
        { id: 'stack', label: 'Stack', sub: 'kl-inventory-dev', icon: 'box', at: [2, 0], tone: 'accent' },
        { id: 'q', label: 'kl-inventory-q-dev', sub: 'queue', icon: 'queue', at: [3, 0] },
        { id: 'dlq', label: 'kl-inventory-q-dlq-dev', sub: 'DeletionPolicy: Retain', icon: 'queue', at: [1, 1] },
        { id: 'drift', label: 'Drift detection', sub: 'expected vs actual', icon: 'monitor', at: [2, 1] },
        { id: 'user', label: 'Manual edit', sub: 'console or CLI: drift', icon: 'user', at: [3, 1], tone: 'bad' }
      ],
      edges: [
        { from: 'tpl', to: 'cs', label: 'create' },
        { from: 'cs', to: 'stack', label: 'execute' },
        { from: 'stack', to: 'q', label: 'creates, updates' },
        { from: 'stack', to: 'dlq' },
        { from: 'user', to: 'q', style: 'dashed' },
        { from: 'drift', to: 'stack', style: 'dotted' },
        { from: 'drift', to: 'q', style: 'dotted' }
      ] },
    `### Updates: change sets and replacement
Each property of each resource type has an update behaviour, listed in its reference page: **no interruption** (the visibility timeout of a queue), **some interruption** (the instance type of an EC2 instance, which is stopped and started), or **replacement** (the name of a queue, the key schema of a DynamoDB table). Replacement means a new resource with a new physical ID: CloudFormation creates the new one first, points every reference at it, and deletes the old one at the end of the update. Nothing is copied across, so a replaced table starts empty. Because the new resource is created first, CloudFormation refuses to replace a resource that has a custom name (\`QueueName\`, \`TableName\`) unless you also give it a new name.

A {{term:change set}} is the plan for an update, computed before anything happens. Its type is \`CREATE\` (new stack), \`UPDATE\` (the default) or \`IMPORT\` (bring existing resources under the stack). For each resource it shows the \`Action\` (Add, Modify, Remove), \`Replacement\` (\`True\`, \`False\` or \`Conditional\`, when it depends on a value known only during the update) and the \`PolicyAction\` that will hit the old physical resource (\`Delete\`, \`Retain\`, \`Snapshot\`, \`ReplaceAndDelete\`, \`ReplaceAndRetain\`, \`ReplaceAndSnapshot\`). Change set creation also runs pre-deployment validation (property syntax, name conflicts, quotas), but a clean change set can still fail at run time. Executing one change set discards the others for that stack.

### When an operation fails: rollback
By default any failure rolls the whole operation back. A failed create ends in \`ROLLBACK_COMPLETE\`: the stack is empty and can only be deleted, not updated. A failed update ends in \`UPDATE_ROLLBACK_COMPLETE\`, back on the previous template. The options:

- \`--disable-rollback\` (or \`--on-failure DO_NOTHING\` on create) preserves what was created, so you fix the cause and **retry** or update, or call \`rollback-stack\` when you give up. It cannot be used for updates that replace resources. \`--on-failure DELETE\` deletes a failed new stack, which suits throwaway stacks in CI.
- **Rollback triggers** watch up to {{fact:values.cfn.rollbackTriggersMax}} CloudWatch alarms during the operation and for up to {{fact:values.cfn.rollbackMonitoringMaxMinutes}} afterwards, and roll back if one fires.
- If a rollback itself fails (\`UPDATE_ROLLBACK_FAILED\`, often because something was deleted by hand), \`continue-update-rollback\` retries it, optionally skipping named resources.

### Drift
{{term:Drift detection}} compares what the stack expects with what really exists. A resource is \`MODIFIED\` or \`DELETED\` when a property set in the template (or by a parameter) has a different value or the resource is gone; \`IN_SYNC\` otherwise; \`NOT_CHECKED\` if its type does not support drift. Properties the template never set are not compared, even if someone changes them. A **drift-aware change set** (\`--deployment-mode REVERT_DRIFT\`) goes further: it compares the actual state, the last deployment and your new template, and puts drifted properties back.

### Keeping data: DeletionPolicy and UpdateReplacePolicy
Two resource attributes decide what happens to the old physical resource:

| Event | Attribute that decides | Values |
| --- | --- | --- |
| Stack deleted, or the resource removed from the template | \`DeletionPolicy\` | \`Delete\` (default), \`Retain\`, \`RetainExceptOnCreate\` (deleted only if the operation that created it rolls back), \`Snapshot\` (EBS volumes, RDS, Aurora, ElastiCache, Neptune, Redshift, DocumentDB) |
| Update replaces the resource | \`UpdateReplacePolicy\` | \`Delete\` (default), \`Retain\`, \`Snapshot\` |

The default is \`Snapshot\` for an RDS DB cluster and for an RDS DB instance that is not part of a cluster. A retained resource leaves CloudFormation's care: it keeps its data and whatever its type bills (storage for a table or bucket, hours for an instance, requests for a queue), and only you can delete it. An S3 bucket must be empty before CloudFormation can delete it.

### More than one stack
Split stacks by lifecycle: the network changes rarely, the data must be protected, the APIs change daily. Stacks share values through **exports**: an output with \`Export: Name\` that another stack reads with \`Fn::ImportValue\`. CloudFormation then refuses to change or remove the export while any stack imports it, which protects consumers and also blocks the producer. \`Fn::GetStackOutput\` (new in May 2026) reads another stack's output without an export, even across accounts and Regions, but it is a weak reference: nothing stops the producer from deleting it. A {{term:nested stack}} is a stack created by an \`AWS::CloudFormation::Stack\` resource in a parent template, for reusable pieces that are deployed and updated together. {{term:StackSets}} deploy one template to many accounts and Regions from an administrator account, for example a baseline of budgets and AWS Config rules. With AWS Organizations they also deploy into new accounts automatically, but joining an organisation moves a Free plan account to the Paid plan ({{lesson:m01-l4}}).`
  ],
  examples: [
    {
      title: 'Create a stack, then read a change set that replaces the DLQ',
      intro: `Real output from AWS Emulator, whose CloudFormation implements change sets, retention policies and drift detection (each was checked before use). The template is the inventory queue from Module 9 with its DLQ, a mapping for the two stages and a topic that only prod gets. \`aws cloudformation deploy\` creates or updates a stack through a change set and waits; \`--tags\` puts the course tags on the stack, and CloudFormation copies stack tags to every resource that supports them. Then the change set for version 2: a new DLQ name and a longer visibility timeout.`,
      tabs: [
        { label: 'kl-inventory.yaml', lang: 'yaml', file: 'kl-inventory.yaml', code: `AWSTemplateFormatVersion: '2010-09-09'
Description: KiranaLoop inventory queue with its dead-letter queue (lesson 11.1)

Parameters:
  Stage:
    Type: String
    AllowedValues: [dev, prod]
    Default: dev
    Description: dev keeps messages for 1 day, prod for 14 days

Mappings:
  StageSettings:
    dev:
      RetentionSeconds: 86400
      MaxReceiveCount: 3
    prod:
      RetentionSeconds: 1209600
      MaxReceiveCount: 5

Conditions:
  IsProd: !Equals [!Ref Stage, prod]

Resources:
  InventoryDlq:
    Type: AWS::SQS::Queue
    DeletionPolicy: Retain           # keep failed messages if the stack is deleted
    UpdateReplacePolicy: Retain      # ... and if an update replaces the queue
    Properties:
      QueueName: !Sub kl-inventory-q-dlq-\${Stage}
      MessageRetentionPeriod: 1209600

  InventoryQueue:
    Type: AWS::SQS::Queue
    Properties:
      QueueName: !Sub kl-inventory-q-\${Stage}
      VisibilityTimeout: 60
      MessageRetentionPeriod: !FindInMap [StageSettings, !Ref Stage, RetentionSeconds]
      RedrivePolicy:
        deadLetterTargetArn: !GetAtt InventoryDlq.Arn
        maxReceiveCount: !FindInMap [StageSettings, !Ref Stage, MaxReceiveCount]

  DlqAlarmTopic:
    Type: AWS::SNS::Topic
    Condition: IsProd                # only prod pages someone about failed messages
    Properties:
      TopicName: !Sub kl-inventory-alarms-\${Stage}

Outputs:
  QueueUrl:
    Description: URL of the inventory queue
    Value: !Ref InventoryQueue
    Export:
      Name: !Sub \${AWS::StackName}-queue-url
  DlqArn:
    Value: !GetAtt InventoryDlq.Arn
  AlarmTopicArn:
    Condition: IsProd
    Value: !Ref DlqAlarmTopic` },
        { label: 'AWS CLI', lang: 'bash', code: `aws cloudformation validate-template --template-body file://kl-inventory.yaml \\
  --query 'Parameters[].[ParameterKey,DefaultValue]' --output text
aws cloudformation deploy --stack-name kl-inventory-dev --template-file kl-inventory.yaml \\
  --parameter-overrides Stage=dev --tags project=kiranaloop lab=m11 owner=purvam expires=2026-12-28
# The topic's condition is false for dev, so the stack has two resources
aws cloudformation describe-stack-resources --stack-name kl-inventory-dev \\
  --query 'StackResources[].[LogicalResourceId,ResourceType,ResourceStatus]' --output text
aws cloudformation describe-stacks --stack-name kl-inventory-dev \\
  --query 'Stacks[0].Outputs[].[OutputKey,ExportName]' --output text
QUEUE_URL=$(aws sqs get-queue-url --queue-name kl-inventory-q-dev --query QueueUrl --output text)
aws sqs get-queue-attributes --queue-url "$QUEUE_URL" --attribute-names MessageRetentionPeriod RedrivePolicy --query Attributes
# Version 2: rename the DLQ and double the visibility timeout (edit the file, or use sed)
sed -e 's/kl-inventory-q-dlq-/kl-inventory-dlq-/' -e 's/VisibilityTimeout: 60/VisibilityTimeout: 120/' kl-inventory.yaml > kl-inventory-v2.yaml
aws cloudformation create-change-set --stack-name kl-inventory-dev --change-set-name v2 \\
  --template-body file://kl-inventory-v2.yaml --parameters ParameterKey=Stage,UsePreviousValue=true --query Id --output text
aws cloudformation wait change-set-create-complete --stack-name kl-inventory-dev --change-set-name v2
aws cloudformation describe-change-set --stack-name kl-inventory-dev --change-set-name v2 \\
  --query 'Changes[].ResourceChange.[Action,LogicalResourceId,Replacement,PolicyAction]' --output text
aws cloudformation execute-change-set --stack-name kl-inventory-dev --change-set-name v2
aws cloudformation wait stack-update-complete --stack-name kl-inventory-dev
aws cloudformation describe-stack-events --stack-name kl-inventory-dev \\
  --query 'StackEvents[0:7].[LogicalResourceId,ResourceStatus,ResourceStatusReason]' --output text
aws sqs list-queues --queue-name-prefix kl-inventory --query QueueUrls --output text`, run: { id: 'm11-l1-changeset', env: 'emulator', transcript: true, timeout: 600 } }
      ],
      after: `What to notice:

- \`validate-template\` checks syntax and lists the parameters without creating anything. It does not check that property values are valid; the deployment does.
- The dev stack has two resources: the condition kept the topic out, and the \`AlarmTopicArn\` output disappeared with it. The mapping chose the dev values (86,400 seconds, three receives), and the DLQ ARN reached the redrive policy through \`!GetAtt\`.
- The change set says what will happen before anything does: \`InventoryDlq\` will be **replaced** (a new name means a new queue) with \`ReplaceAndRetain\`, because of \`UpdateReplacePolicy: Retain\`; \`InventoryQueue\` is modified in place (\`Replacement False\`), both for the timeout and because its redrive policy points at the new DLQ's ARN.
- The events read newest first: the new DLQ was created, the queue updated, and in the clean-up phase the old DLQ got \`DELETE_SKIPPED\`. It still exists, with any messages in it, but no stack owns it any more: three queues are listed, and the old DLQ is now yours to delete.`
    },
    {
      title: 'Drift, a drift-aware change set, and an export that cannot be removed',
      intro: `The same stack, continued. During a busy evening someone shortens the visibility timeout in the console to get retries faster. Drift detection finds the change and a drift-aware change set shows how it would be reverted. Then a second stack imports the queue URL, and you try to remove the export. At the end both stacks are deleted, and the retained DLQs are deleted by hand.`,
      tabs: [
        { label: 'kl-inventory-consumer.yaml', lang: 'yaml', file: 'kl-inventory-consumer.yaml', code: `AWSTemplateFormatVersion: '2010-09-09'
Description: A consumer stack that reads the exported queue URL (lesson 11.1)
Resources:
  QueueUrlParameter:
    Type: AWS::SSM::Parameter
    Properties:
      Name: /kl/dev/inventory-queue-url
      Type: String
      Value: !ImportValue kl-inventory-dev-queue-url` },
        { label: 'AWS CLI', lang: 'bash', code: `QUEUE_URL=$(aws sqs get-queue-url --queue-name kl-inventory-q-dev --query QueueUrl --output text)
drift() {   # start drift detection, wait for it, print the drift status of the stack
  local id; id=$(aws cloudformation detect-stack-drift --stack-name kl-inventory-dev --query StackDriftDetectionId --output text)
  until [ "$(aws cloudformation describe-stack-drift-detection-status --stack-drift-detection-id "$id" --query DetectionStatus --output text)" != DETECTION_IN_PROGRESS ]; do sleep 2; done
  aws cloudformation describe-stack-drift-detection-status --stack-drift-detection-id "$id" --query '[StackDriftStatus,DriftedStackResourceCount]' --output text
}
# 1. A change made outside CloudFormation, found by drift detection
aws sqs set-queue-attributes --queue-url "$QUEUE_URL" --attributes VisibilityTimeout=10
drift
aws cloudformation describe-stack-resource-drifts --stack-name kl-inventory-dev --stack-resource-drift-status-filters MODIFIED \\
  --query 'StackResourceDrifts[].[LogicalResourceId,PropertyDifferences[0].PropertyPath,PropertyDifferences[0].ExpectedValue,PropertyDifferences[0].ActualValue]' --output text
# 2. A drift-aware change set compares the live value with the template
aws cloudformation create-change-set --stack-name kl-inventory-dev --change-set-name revert-drift --deployment-mode REVERT_DRIFT \\
  --template-body file://kl-inventory-v2.yaml --parameters ParameterKey=Stage,UsePreviousValue=true --query Id --output text
aws cloudformation wait change-set-create-complete --stack-name kl-inventory-dev --change-set-name revert-drift
aws cloudformation describe-change-set --stack-name kl-inventory-dev --change-set-name revert-drift \\
  --query 'Changes[].ResourceChange.Details[].Target.[Name,BeforeValue,BeforeValueFrom,AfterValue]' --output text
# In AWS you would now run: aws cloudformation execute-change-set --stack-name kl-inventory-dev --change-set-name revert-drift
# AWS Emulator cannot execute it (see below), so here the change set is deleted and the value is put back by hand
aws cloudformation delete-change-set --stack-name kl-inventory-dev --change-set-name revert-drift
aws sqs set-queue-attributes --queue-url "$QUEUE_URL" --attributes VisibilityTimeout=120
drift
# 3. Another stack imports the queue URL; then try to remove the export
aws cloudformation deploy --stack-name kl-inventory-consumer-dev --template-file kl-inventory-consumer.yaml
aws cloudformation list-imports --export-name kl-inventory-dev-queue-url --output text
sed '/Export:/,/-queue-url/d' kl-inventory-v2.yaml > kl-inventory-v3.yaml
aws cloudformation deploy --stack-name kl-inventory-dev --template-file kl-inventory-v3.yaml
aws cloudformation describe-stacks --stack-name kl-inventory-dev --query 'Stacks[0].[StackStatus,StackStatusReason]' --output text
# 4. Delete the consumer first, then the producer; the DLQs are retained
aws cloudformation delete-stack --stack-name kl-inventory-consumer-dev
aws cloudformation wait stack-delete-complete --stack-name kl-inventory-consumer-dev
aws cloudformation delete-stack --stack-name kl-inventory-dev
aws cloudformation wait stack-delete-complete --stack-name kl-inventory-dev
aws sqs list-queues --queue-name-prefix kl-inventory --query QueueUrls --output text
for q in $(aws sqs list-queues --queue-name-prefix kl-inventory --query 'QueueUrls[]' --output text); do aws sqs delete-queue --queue-url "$q"; done
aws sqs list-queues --queue-name-prefix kl-inventory --query 'length(QueueUrls || \`[]\`)'`, run: { id: 'm11-l1-drift', env: 'emulator', transcript: true, timeout: 600 } }
      ],
      after: `What to notice:

- Drift detection reported the stack as \`DRIFTED\` with one resource, and named the property, the value the template expects (120) and the actual value (10). It changed nothing.
- The drift-aware change set took its "before" value from the **actual state** (10), not from the last template, and plans to set 120. A plain change set with the same template would report no changes at all, because the template did not change. In AWS, executing it reverts the drift; AWS Emulator 1.0.1367 fails any update of an SQS queue while the queue is drifted (it reports that as its own limitation), so the run took the third way out: put the template's value back by hand. Drift detection then said \`IN_SYNC\`.
- The update that removed the export failed and rolled back to \`UPDATE_ROLLBACK_COMPLETE\`, with the reason "Cannot delete export … as it is in use by kl-inventory-consumer-dev": the producer is locked until every importer stops importing. CDK apps hit the same lock when stacks share resources ({{lesson:m11-l3}}).
- Deleting both stacks left both DLQs behind: \`DeletionPolicy: Retain\` and \`UpdateReplacePolicy: Retain\` did their job. In your account that is also what the sweep would find, so retained resources need a deliberate delete, as in the last loop.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `\`kl-orders\` is defined in a template with \`TableName: kl-orders\`. You change its partition key from \`PK\` to \`StoreId\` and create a change set, then execute it. What happens?`, options: [
      { text: 'The change set shows Modify with Replacement True, and the update fails: CloudFormation would have to create a second table called kl-orders before deleting the first, so it refuses to replace a custom-named resource.', correct: true, why: 'Key schema changes require replacement, and replacement creates the new resource first. With a fixed name that is impossible; you must also give the table a new name, and plan how the data moves.' },
      { text: 'CloudFormation changes the key in place, because DynamoDB allows key changes on empty tables.', correct: false, why: 'DynamoDB never changes the key schema of an existing table, empty or not; the property is marked as requiring replacement.' },
      { text: 'CloudFormation creates a new table, copies the items, then deletes the old one.', correct: false, why: 'CloudFormation never copies data between an old and a new resource. A replaced table starts empty.' },
      { text: 'CloudFormation deletes the old table first and then creates the new one with the same name.', correct: false, why: 'Replacement creates the new resource first and deletes the old one at the end, so that a failure can still roll back to the old one.' }
    ] },
    { type: 'fill', prompt: `To keep the DLQ and its messages when the stack is deleted, set \`DeletionPolicy: ___\`. To keep the old copy when an update replaces it, add \`___: Retain\`. An RDS DB instance with no policy at all gets the default \`DeletionPolicy\` of ___.`, answers: [['Retain'], ['UpdateReplacePolicy'], ['Snapshot']], explain: `DeletionPolicy covers stack deletion and removal of the resource from the template; UpdateReplacePolicy covers replacement during an update. Both default to Delete, except that RDS DB clusters and stand-alone DB instances default to Snapshot on deletion.` },
    { type: 'predict', prompt: `The template for \`kl-inventory-q-dev\` does not set \`DelaySeconds\`. During a sale, someone sets \`DelaySeconds=30\` on the queue in the console. What does drift detection report for \`InventoryQueue\`?`, options: [
      { text: 'IN_SYNC', correct: true, why: 'Drift detection compares only properties that the template or its parameters set explicitly, not service defaults. To have a property checked, set it in the template, even to its default value.' },
      { text: 'MODIFIED, with DelaySeconds expected 0 and actual 30', correct: false, why: 'That is what happens for a property the template sets. DelaySeconds was never set, so there is no expected value to compare.' },
      { text: 'DELETED', correct: false, why: 'DELETED means the resource itself no longer exists.' },
      { text: 'NOT_CHECKED', correct: false, why: 'NOT_CHECKED is for resource types that do not support drift detection. SQS queues do.' }
    ] }
  ],
  mistakes: [
    { mistake: `Running \`deploy\` or \`update-stack\` on a stack that holds data without reading the change set, and finding a new, empty table afterwards.`, fix: `Create the change set and read the \`Replacement\` and \`PolicyAction\` columns for every table, bucket and database. Put \`DeletionPolicy\` and \`UpdateReplacePolicy\` (\`Retain\` or \`Snapshot\`) on stateful resources, and turn on DynamoDB deletion protection in production.` },
    { mistake: `Giving every resource a custom name, then failing to replace it, or failing to deploy a second copy of the stack in the same account and Region.`, fix: `Name only what people or scripts must find by name, put the stage in those names (\`kl-inventory-q-\${Stage}\`), and read generated names from outputs. When a replacement is intended, change the name in the same update.` },
    { mistake: `Fixing a production resource by hand during an incident and leaving it that way; the next deployment silently puts the old value back, or fails.`, fix: `After an incident, run drift detection. Either write the change into the template, or revert it with a drift-aware change set. Restrict console write access to stack-managed resources.` },
    { mistake: `Running \`create-stack\` again after a failed create and getting "already exists", or trying to update a stack in \`ROLLBACK_COMPLETE\`.`, fix: `A stack that failed on create is empty and must be deleted first. While you debug a long create, use \`--disable-rollback\`, fix the cause, then retry or call \`rollback-stack\`; in CI, \`--on-failure DELETE\` removes failed new stacks for you.` },
    { mistake: `Deleting a stack and assuming everything is gone.`, fix: `Resources with \`Retain\` (and old copies kept by \`UpdateReplacePolicy\`) stay, with their data and their charges; their events say \`DELETE_SKIPPED\`. Delete them deliberately and run \`labs/tools/sweep.sh\`.` }
  ],
  production: `### Every change is a reviewed change set
Teams do not edit production by hand. A pull request creates a change set (or, with the CDK, a diff), a reviewer reads it, and the merge executes it ({{lesson:m11-l5}}). The console is read-only for stack-managed resources, and a scheduled drift check catches what slips through.

### Least privilege for the deployment
CloudFormation can act with a **service role** that you pass with \`--role-arn\`, so a deployer needs CloudFormation permissions and \`iam:PassRole\`, not rights to every service. Templates that create IAM roles must be acknowledged with \`--capabilities CAPABILITY_IAM\` (or \`CAPABILITY_NAMED_IAM\` for named roles), which makes IAM changes visible in review.

### Protect what holds data
For KiranaLoop's production stacks: \`DeletionPolicy: Retain\` (or \`Snapshot\` for RDS) and \`UpdateReplacePolicy\` on tables, buckets and databases; DynamoDB deletion protection; stack termination protection; a stack policy that denies \`Update:Replace\` and \`Update:Delete\` on \`kl-orders\`. Keep the data stack separate from stacks that change daily, so that a bad API deployment cannot touch it.

### Cost
CloudFormation charges nothing for \`AWS::*\` resource types: you pay for what it creates, as if you had made it by hand. Registry extensions (third-party resource types and custom hooks) are billed per handler operation. The real cost risk is the opposite of a bill from CloudFormation: retained resources and failed deletes that leave things running, which is why every lab ends with the sweep.

### Size
One stack holds up to {{fact:values.cfn.maxResources}} resources. Long before that, split by lifecycle and owner, because every update of a large stack is slower and riskier.`,
  deeper: `### Stack states worth recognising
\`UPDATE_COMPLETE_CLEANUP_IN_PROGRESS\` means the update succeeded and old, replaced resources are being deleted; for a while both copies exist. \`UPDATE_ROLLBACK_FAILED\` usually means CloudFormation could not restore something that was deleted or changed by hand; \`continue-update-rollback --resources-to-skip\` lets it finish, after which you repair the template. A stack in \`DELETE_FAILED\` (often a non-empty bucket) can be deleted again with \`--retain-resources\` for the blockers.

### Express mode (June 2026)
\`--deployment-config '{"mode": "EXPRESS"}'\` (and \`cdk deploy --express\`) marks resources complete as soon as their configuration is applied, without waiting for them to be ready, and turns rollback off by default. It speeds up development loops, for example a CloudFront distribution that otherwise waits for global propagation. Production deployments keep the default mode, because "complete" should mean "ready to serve".

### Exports or GetStackOutput
\`Fn::ImportValue\` works only in the same account and Region, and it is a strong reference: CloudFormation guarantees that the value exists, at the price of the lock you met in the example. \`Fn::GetStackOutput\` needs no export, works across accounts (with a role that may call \`DescribeStacks\`) and Regions, and is resolved only when the consuming stack is created or updated, so the consumer silently keeps an old value if the producer changes. In this release it cannot be used directly in an \`Outputs\` value, inside \`Fn::Sub\` variable maps or in \`Conditions\`.

### Resources that are not created all at once
\`CreationPolicy\` makes CloudFormation wait for a signal (for example from an EC2 instance's user data), and \`UpdatePolicy\` controls rolling updates of an Auto Scaling group. For Auto Scaling groups, Module 5's instance refresh is the newer way to roll out a change.

### Bringing existing resources in
An \`IMPORT\` change set adopts resources created by hand (you add them to the template with \`DeletionPolicy: Retain\` and name their identifiers), so a manual build like Module 7's \`kl-orders\` can come under a stack without being recreated.`,
  interview: {
    answer: `Drift is when a stack's real resources no longer match what CloudFormation thinks it deployed, usually because someone changed something in the console during an incident. I run drift detection on a schedule and after incidents. It compares every property the template sets with the live value and reports MODIFIED or DELETED resources with the exact differences; properties the template never set are not checked. Then I decide: if the manual change was right, I put it into the template and deploy, so code and reality agree again; if it was wrong, a drift-aware change set reverts it. To prevent drift, the console is read-only for stack-managed resources and every change goes through a reviewed change set.`,
    followups: [
      { q: 'What happens when a stack update fails halfway?', a: 'By default CloudFormation rolls the update back to the last good state and ends in UPDATE_ROLLBACK_COMPLETE. With --disable-rollback it keeps what succeeded so I can fix the cause and retry. If the rollback itself fails, continue-update-rollback can skip the resource that blocks it.' },
      { q: 'How do you stop a template change from deleting a production database?', a: 'Read the change set for Replacement and PolicyAction, set DeletionPolicy and UpdateReplacePolicy to Retain or Snapshot, turn on deletion protection, keep the database in its own stack with termination protection, and add a stack policy that denies replacement and deletion of that resource.' }
    ]
  },
  recall: {
    line: 'Template (Resources required) → change set (Action, Replacement, PolicyAction) → stack. Failure rolls back unless rollback is disabled. Drift compares only properties the template sets. DeletionPolicy for delete, UpdateReplacePolicy for replacement. Exports lock the producer.',
    cards: [
      { front: 'DeletionPolicy values, and the default?', back: 'Delete (default), Retain, RetainExceptOnCreate (deleted only if its creating operation rolls back), Snapshot (EBS, RDS, Aurora, ElastiCache, Neptune, Redshift, DocumentDB). RDS DB clusters and stand-alone DB instances default to Snapshot.' },
      { front: 'What does Replacement: True in a change set mean?', back: 'CloudFormation creates a new physical resource with a new ID, repoints references, then deletes the old one (or keeps it, per UpdateReplacePolicy). No data is copied, and custom-named resources cannot be replaced without a new name.' },
      { front: 'Which properties does drift detection compare?', back: 'Only properties set in the template or by its parameters (plus stack tags). Defaults the template never set are not compared, so a change to them shows IN_SYNC.' },
      { front: 'Why can an update fail with "Cannot delete export … as it is in use"?', back: 'An output exported with Export: Name cannot be changed or removed while any stack imports it with Fn::ImportValue. Update or delete the importing stacks first.' }
    ]
  },
  quick: [
    { id: 'm11-l1-q1', type: 'single', stem: 'Which `DeletionPolicy` deletes a new SQS queue if the stack operation that created it rolls back, but keeps it in every later delete?', options: [
      { text: 'RetainExceptOnCreate', correct: true, why: 'It behaves like Retain except for the operation that created the resource: if that operation rolls back, the new, unused resource is deleted.' },
      { text: 'Retain', correct: false, why: 'Retain keeps the resource even when the creating operation rolls back, leaving an orphan behind.' },
      { text: 'Snapshot', correct: false, why: 'SQS queues do not support snapshots, and Snapshot deletes the resource after taking one.' },
      { text: 'Delete', correct: false, why: 'Delete removes the queue on every stack deletion too.' }
    ] },
    { id: 'm11-l1-q2', type: 'multi', stem: 'You delete the stack `kl-inventory-dev`, whose DLQ has `DeletionPolicy: Retain`. Which statements are true? (Choose two.)', options: [
      { text: 'The stack reaches DELETE_COMPLETE and the DLQ still exists with its messages.', correct: true, why: 'Retain keeps the physical resource; the stack deletion still completes.' },
      { text: 'No stack owns the DLQ any more, so only a deliberate delete removes it.', correct: true, why: 'A retained resource leaves CloudFormation\'s scope. It is billed like a queue you made by hand, and the sweep reports it because it still carries the course tags.' },
      { text: 'The deletion fails because the stack contains a retained resource.', correct: false, why: 'Retain is designed for stack deletion; nothing fails.' },
      { text: 'CloudFormation empties the DLQ but keeps the queue.', correct: false, why: 'Retain keeps the resource and its contents untouched.' }
    ] },
    { id: 'm11-l1-q3', type: 'short', stem: 'Which section is the only one that every CloudFormation template must contain?', accept: ['Resources', 'the Resources section', 're:^resources( section)?$'], explain: 'Resources is required. Parameters, Mappings, Conditions, Outputs, Rules, Metadata, Transform, AWSTemplateFormatVersion and Description are optional.' }
  ],
  refs: [
    { title: 'CloudFormation template sections', url: 'https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/template-anatomy.html' },
    { title: 'DeletionPolicy attribute', url: 'https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-attribute-deletionpolicy.html' },
    { title: 'Detect unmanaged configuration changes with drift detection', url: 'https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-cfn-stack-drift.html' }
  ]
}]);
