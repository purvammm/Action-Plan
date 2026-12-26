/* Lesson 13.4: threat detection and security posture (GuardDuty, Inspector and Macie; Security Hub, the unified
   service, versus Security Hub CSPM, the former Security Hub, and their standards; AWS Config rules and conformance
   packs; automated responses with EventBridge; trial periods, the Free plan, and switching everything off).
   Examples run against AWS Emulator: GuardDuty sample findings with an EventBridge rule to SNS, a remediation
   handler tested locally with boto3, Config rules and a conformance pack for the M1 and M6 guardrails, Security Hub
   CSPM standards, and the full switch-off. Task m13b; sources in research/modules/m13-b.md. */
COURSE.addLessons('m13', [{
  id: 'm13-l4',
  num: '13.4',
  title: 'Threat detection and security posture',
  minutes: 60,
  label: 'Core',
  prereqs: ['m13-l3', 'm09-l2', 'm06-l4', 'm01-l5'],
  exam: ['1.2', '1.3'],
  simple: `A security team asks two questions: is someone attacking us right now, and is everything set up the way we agreed? GuardDuty answers the first by reading your account's activity and network logs; AWS Config, Security Hub CSPM, Inspector and Macie answer the second by checking settings, software and data. Security Hub collects all their findings in one list, and EventBridge reacts to the serious ones automatically. These services bill while they are on, so you switch each one off after trying it.`,
  analogy: {
    text: `Think of a KiranaLoop distributor's warehouse. The night guard watching the CCTV is GuardDuty: he notices a stranger at the loading bay at 3 a.m. The weekly inspector with a clipboard is Config and Security Hub CSPM: extinguishers present, doors locked, every pallet labelled. The pest-control visit is Inspector, and Macie is the clerk who checks that no customer's bank details lie on an open desk. The manager's notice board, with every report pinned in order of urgency, is Security Hub; the alarm that phones the owner is EventBridge with SNS.`,
    limit: `A guard watches the whole site at once; each of these services watches one AWS Region of one account, so a guard you did not post in Hyderabad sees nothing that happens there.`
  },
  how: [
    `### Detection and posture are different jobs
**Threat detection** looks at behaviour: API calls from an unusual country, an instance talking to a known crypto-mining pool, credentials used outside AWS. **Posture management** looks at configuration: a bucket without Block Public Access, a role that is too broad, software with known vulnerabilities, personal data in the wrong place. Detection finds an attacker who got in; posture removes the doors they would use. You need both, and each service below answers one narrow question. Each produces **findings**: structured records of one problem on one resource, with a severity and a recommended action.`,
    { type: 'table', caption: 'The security services of this lesson (each one per account and per Region)', head: ['Service', 'Question it answers', 'What it reads', 'Price basis (ap-south-1)', 'Trial'], rows: [
      ['{{term:Amazon GuardDuty}}', 'Is something behaving like an attacker?', 'CloudTrail management events, VPC Flow Logs and Route 53 Resolver DNS logs, read from its own copies (you enable nothing); optional plans for S3 data events, EKS, RDS logins, Lambda network activity, runtime agents and malware scans', '{{price:guardduty.cloudtrail.million}}, {{price:guardduty.logs.gb}}; each optional plan has its own price', '{{fact:values.security.guarddutyTrial}}'],
      ['{{term:Amazon Inspector}}', 'Which workloads run software with known vulnerabilities?', 'EC2 instances (through the SSM Agent, or agentless), ECR images, Lambda functions', '{{price:inspector.ec2.hour}}, {{price:inspector.lambda.hour}}, {{price:inspector.ecr.scan}}', '{{fact:values.security.inspectorTrial}}'],
      ['{{term:Amazon Macie}}', 'Where is sensitive data, and which buckets are exposed?', 'S3 bucket settings, then object contents (phone numbers, bank details, credentials)', '{{price:macie.bucket.day}}, {{price:macie.discovery.gb}}', '{{fact:values.security.macieTrial}}'],
      ['{{term:AWS Config}}', 'What does each resource look like, what changed, and does it follow our rules?', 'Configuration items for the resource types you record', '{{price:config.item}}, {{price:config.rule.evaluation}}', '{{fact:values.security.configTrial}}'],
      ['{{term:AWS Security Hub CSPM}}', 'Do we meet a security standard?', 'Runs controls (as service-linked Config rules) against your resources', '{{price:securityhub.cspm.check}}', '{{fact:values.security.cspmTrial}}'],
      ['{{term:AWS Security Hub}}', 'What should we fix first, across all of it?', 'Findings from GuardDuty, Inspector, CSPM, Macie and IAM Access Analyzer', 'Core: no extra charge since {{fact:values.security.securityHubCoreNoCharge}}; Essentials plan from {{price:securityhub.essentials.ec2.hour}}', '{{fact:values.security.securityHubTrial}}']
    ] },
    `### GuardDuty: findings and severity
GuardDuty compares what it reads with threat intelligence and learned behaviour for your account. A finding type names the threat, for example \`CryptoCurrency:EC2/BitcoinTool.B!DNS\` (an instance resolving a mining-pool domain) or \`UnauthorizedAccess:IAMUser/InstanceCredentialExfiltration.OutsideAWS\` (an instance role's credentials used from outside AWS). Severity is a number: **Low** 1.0–3.9, **Medium** 4.0–6.9, **High** 7.0–8.9, and **Critical** 9.0–10.0 for attack sequences, which Extended Threat Detection builds at no extra cost by linking several signals into one story. Findings stay for {{fact:values.security.guarddutyFindingRetention}}. AWS recommends enabling GuardDuty in every Region you have, because an attacker with stolen keys likes the Regions nobody watches.

### Security Hub and Security Hub CSPM: two services, one family name
The service that used to be called Security Hub is now **Security Hub CSPM** (cloud security posture management). It runs **controls** grouped into **standards**: AWS Foundational Security Best Practices (FSBP), CIS AWS Foundations Benchmark, NIST SP 800-53 and 800-171, PCI DSS, the AWS Resource Tagging Standard and others. Each control is a check such as S3.8 ("S3 general purpose buckets should block public access", backed by the same managed rule as KiranaLoop's \`kl-s3-bpa\` below), and most run as service-linked Config rules, so CSPM needs AWS Config recording in each Region where it runs.

The new, unified **Security Hub** sits above it. It takes findings from GuardDuty, Inspector, CSPM, Macie and IAM Access Analyzer in one schema (OCSF, the Open Cybersecurity Schema Framework), aggregates accounts and Regions, correlates related findings and opens Jira Cloud or ServiceNow tickets. Since {{fact:values.security.securityHubCoreNoCharge}} that core costs nothing extra; the services that produce the findings still bill. The optional **Essentials plan** adds exposure findings, attack-path graphs and resource inventory, billed per monitored resource-hour. In the CLI the new service's operations end in \`V2\` (\`enable-security-hub-v2\`).

### AWS Config: recorder, rules, conformance packs
The **configuration recorder** (one per account and Region) writes a **configuration item** each time a recorded resource changes; the delivery channel stores the history in S3. A **rule** marks each resource \`COMPLIANT\`, \`NON_COMPLIANT\`, \`NOT_APPLICABLE\` or \`INSUFFICIENT_DATA\`, when a resource changes or on a schedule. AWS offers hundreds of managed rules; custom rules use Lambda or CloudFormation Guard. A **remediation action** runs a Systems Manager Automation runbook, on request or automatically. A {{term:conformance pack}} deploys a set of rules and remediations from one YAML template as a single unit, which is how teams roll the same guardrails out to every account. Config detects; it does not prevent. Prevention stays with SCPs ({{lesson:m13-l3}}), Block Public Access and pipeline checks ({{lesson:m11-l4}}).`,
    { type: 'diagram', id: 'm13-l4-d1', title: 'KiranaLoop detection and response in ap-south-1', desc: 'Three columns of sources and detectors feed one response path, all inside one Region, ap-south-1. CloudTrail management events and the VPC Flow Logs and DNS query logs are read by GuardDuty through its own copies. KiranaLoop resources such as S3 buckets, Lambda functions and ECR images are scanned by Inspector and Macie and recorded by AWS Config, whose rules kl-required-tags, kl-s3-versioning and kl-s3-bpa evaluate them. Security Hub CSPM runs the FSBP and Resource Tagging standards. GuardDuty, Inspector, Macie and CSPM all send findings to Security Hub, which prioritises them. GuardDuty findings and Config compliance changes also go to the default EventBridge event bus. The rule kl-guardduty-high sends findings of severity 7 or more to the SNS topic kl-security-alerts, which emails Purvam. The rule kl-guardduty-s3-bpa sends Block Public Access findings to the Lambda function kl-bpa-remediate, which turns Block Public Access back on.', w: 5, h: 3,
      groups: [ { label: 'Account · ap-south-1 (repeat per Region)', from: [0, 0], to: [4, 2], kind: 'region' } ],
      nodes: [
        { id: 'ct', label: 'CloudTrail events', sub: 'management API calls', icon: 'log', at: [0, 0] },
        { id: 'fl', label: 'Flow Logs and DNS logs', sub: 'independent copies', icon: 'log', at: [0, 1] },
        { id: 'res', label: 'KiranaLoop resources', sub: 'S3, Lambda, ECR, EC2', icon: 'bucket', at: [0, 2] },
        { id: 'gd', label: 'GuardDuty', sub: 'threat findings', icon: 'shield', at: [1, 0], tone: 'accent' },
        { id: 'im', label: 'Inspector and Macie', sub: 'vulnerabilities, sensitive data', icon: 'shield', at: [1, 1] },
        { id: 'cfg', label: 'AWS Config', sub: 'recorder, kl-* rules', icon: 'monitor', at: [1, 2] },
        { id: 'sh', label: 'Security Hub', sub: 'one prioritised list', icon: 'monitor', at: [2, 1], tone: 'accent' },
        { id: 'cspm', label: 'Security Hub CSPM', sub: 'FSBP, tagging standard', icon: 'monitor', at: [2, 2] },
        { id: 'bus', label: 'EventBridge default bus', sub: 'rules match findings', icon: 'bus', at: [3, 0] },
        { id: 'sns', label: 'SNS kl-security-alerts', sub: 'email to Purvam', icon: 'topic', at: [4, 0] },
        { id: 'fn', label: 'Lambda kl-bpa-remediate', sub: 'Block Public Access back on', icon: 'function', at: [4, 1] }
      ],
      edges: [
        { from: 'ct', to: 'gd' }, { from: 'fl', to: 'gd' },
        { from: 'res', to: 'im', style: 'dashed', label: 'scan' }, { from: 'res', to: 'cfg', style: 'dashed', label: 'record' },
        { from: 'gd', to: 'sh', label: 'findings' }, { from: 'im', to: 'sh' }, { from: 'cspm', to: 'sh' },
        { from: 'gd', to: 'bus', label: 'GuardDuty Finding' }, { from: 'cfg', to: 'bus', label: 'compliance change', style: 'dashed' },
        { from: 'bus', to: 'sns', label: 'severity >= 7' }, { from: 'bus', to: 'fn', label: 'BPA disabled' }
      ] },
    `### Automated responses with EventBridge
GuardDuty puts every new finding on the account's **default event bus** within minutes, with source \`aws.guardduty\` and detail-type \`GuardDuty Finding\`; later occurrences of the same finding are sent as updates every 6 hours by default (15 minutes or 1 hour if you choose). AWS Config sends \`Config Rules Compliance Change\` events from \`aws.config\`. An {{term:EventBridge rule}} with an {{term:event pattern}} picks the events, and numeric matching keeps the pattern short: \`"severity": [{ "numeric": [">=", 7] }]\` selects High and Critical findings. Targets do the work: SNS to tell a person, Lambda, Step Functions or Systems Manager Automation to act. An SNS target needs a topic policy that lets \`events.amazonaws.com\` publish, limited to the rule's ARN.

Automate only what is safe to repeat and quick to undo: turning Block Public Access back on, attaching an isolation security group to an instance, taking an EBS snapshot for the investigation. Leave destructive steps (terminating, deleting keys) to a person with the evidence in front of them. Nobody outside AWS can publish \`aws.*\` events, so you test rules with GuardDuty's sample findings or with \`test-event-pattern\`.

### Trials, the Free plan and switching everything off
The trials in the table are per account (Macie, CSPM and Security Hub per Region as well). AWS lists the GuardDuty and Inspector trials under the {{term:Paid plan}}; on the {{term:Free plan}} assume every hour comes out of your credits ({{lesson:m01-l4}}). The rule for this course: rehearse in AWS Emulator, and if you try a service in your account, do it in one Region and one session, then switch it off with the commands below and run the sweep.`,
    { type: 'table', caption: 'Switching each service off completely (repeat in every Region where you turned it on)', head: ['Service', 'Stop charges, keep data', 'Remove completely', 'Watch out'], rows: [
      ['GuardDuty', '`update-detector --no-enable` (suspend: no monitoring, no charges, findings kept)', '`delete-detector` (findings and settings deleted)', 'Malware Protection for S3 keeps billing until you remove it from each protected bucket'],
      ['Inspector', 'none', '`inspector2 disable --resource-types EC2 ECR LAMBDA LAMBDA_CODE CODE_REPOSITORY` (every scan type off deactivates it and deletes findings)', 'Each scan type is billed on its own; check `batch-get-account-status`'],
      ['Macie', '`macie2 update-macie-session --status PAUSED` (findings kept up to 90 days, jobs cancelled)', '`macie2 disable-macie` (findings, jobs and custom identifiers deleted)', 'Suspending cancels discovery jobs; they do not come back when you re-enable Macie'],
      ['Security Hub CSPM', 'none', '`securityhub disable-security-hub`', 'A Config recorder you created for it stays and keeps billing'],
      ['Security Hub', 'Turn off the Essentials plan (core has no charge)', '`securityhub disable-security-hub-v2`', 'Does **not** disable GuardDuty, Inspector or CSPM'],
      ['AWS Config', '`stop-configuration-recorder`', 'Delete conformance packs and rules, the delivery channel, then the recorder', 'Rule evaluations bill without changes when rules are periodic; service-linked recorders go with their service']
    ] }
  ],
  examples: [
    {
      title: 'Detect and alert: GuardDuty findings to SNS through EventBridge, and one automated fix',
      intro: `This turns on GuardDuty, builds the alert path from the diagram (rule \`kl-guardduty-high\` to the topic \`kl-security-alerts\`), generates sample findings, tests the pattern and switches GuardDuty off again. The second tab is a remediation handler for Block Public Access findings, tested on your laptop. Everything is real output from AWS Emulator. Predict first: how many of the five sample findings will the rule match?`,
      tabs: [
        { label: 'high-findings.json', lang: 'json', file: 'high-findings.json', code: `{
  "source": ["aws.guardduty"],
  "detail-type": ["GuardDuty Finding"],
  "detail": { "severity": [ { "numeric": [">=", 7] } ] }
}` },
        { label: 'event-high.json', lang: 'json', file: 'event-high.json', code: `{
  "id": "6f1c7a9e-2d4b-4c1e-9a77-0c5d2e8b1a01",
  "detail-type": "GuardDuty Finding",
  "source": "aws.guardduty",
  "account": "000000000000",
  "time": "2026-12-26T10:00:00Z",
  "region": "ap-south-1",
  "resources": [],
  "detail": { "severity": 8, "type": "CryptoCurrency:EC2/BitcoinTool.B!DNS" }
}` },
        { label: 'AWS CLI', lang: 'bash', code: `# 1. One detector per account and Region; send updates every 15 minutes instead of 6 hours
DET=$(aws guardduty create-detector --enable --finding-publishing-frequency FIFTEEN_MINUTES \\
  --tags project=kiranaloop,lab=m13,owner=purvam,expires=2027-01-31 --query DetectorId --output text)
aws guardduty get-detector --detector-id "$DET" --query '[Status,FindingPublishingFrequency]' --output text

# 2. The alert path: topic, email subscription, rule, topic policy, target
TOPIC=$(aws sns create-topic --name kl-security-alerts --tags Key=project,Value=kiranaloop --query TopicArn --output text)
aws sns subscribe --topic-arn "$TOPIC" --protocol email --notification-endpoint purvam@example.com --query SubscriptionArn --output text
RULE=$(aws events put-rule --name kl-guardduty-high --event-pattern file://high-findings.json --query RuleArn --output text)
jq -n --arg t "$TOPIC" --arg r "$RULE" '{Version:"2012-10-17",Statement:[{Sid:"EventBridgePublish",Effect:"Allow",
  Principal:{Service:"events.amazonaws.com"},Action:"sns:Publish",Resource:$t,Condition:{ArnEquals:{"aws:SourceArn":$r}}}]}' > topic-policy.json
aws sns set-topic-attributes --topic-arn "$TOPIC" --attribute-name Policy --attribute-value file://topic-policy.json
aws events put-targets --rule kl-guardduty-high --targets "Id=alerts,Arn=$TOPIC" --query FailedEntryCount

# 3. Five sample findings (titles start with [SAMPLE] in the console)
for t in 'CryptoCurrency:EC2/BitcoinTool.B!DNS' 'UnauthorizedAccess:IAMUser/InstanceCredentialExfiltration.OutsideAWS' \\
         'Recon:EC2/PortProbeUnprotectedPort' 'Policy:S3/BucketBlockPublicAccessDisabled' 'Backdoor:EC2/C&CActivity.B'; do
  aws guardduty create-sample-findings --detector-id "$DET" --finding-types "$t"
done
aws guardduty get-findings --detector-id "$DET" \\
  --finding-ids $(aws guardduty list-findings --detector-id "$DET" --query FindingIds --output text) \\
  --query 'sort_by(Findings,&Severity)[].[Severity,Type,Resource.ResourceType]' --output text
aws guardduty list-findings --detector-id "$DET" --finding-criteria '{"Criterion":{"severity":{"Gte":7}}}' --query 'length(FindingIds)'

# 4. Does the rule match a High and a Medium finding?
jq '.detail.severity = 5 | .detail.type = "Recon:EC2/PortProbeUnprotectedPort"' event-high.json > event-medium.json
aws events test-event-pattern --event-pattern file://high-findings.json --event file://event-high.json --query Result
aws events test-event-pattern --event-pattern file://high-findings.json --event file://event-medium.json --query Result

# 5. Nobody but AWS may publish aws.* events, so a forged finding is refused
aws events put-events --entries '[{"Source":"aws.guardduty","DetailType":"GuardDuty Finding","Detail":"{\\"severity\\":8}"}]' \\
  --query 'Entries[0].ErrorCode' --output text

# 6. Switch it off: suspend keeps the findings; delete-detector removes everything in this Region
aws guardduty update-detector --detector-id "$DET" --no-enable
aws guardduty get-detector --detector-id "$DET" --query Status --output text
aws guardduty delete-detector --detector-id "$DET"
aws guardduty list-detectors --query 'length(DetectorIds)'`, run: { id: 'm13-l4-guardduty', env: 'emulator', transcript: true } },
        { label: 'remediate_bpa.py', lang: 'python', code: `"""A Lambda handler that turns S3 Block Public Access back on when GuardDuty reports
Policy:S3/BucketBlockPublicAccessDisabled. The block at the bottom tests it on your laptop."""
import json
import boto3

s3 = boto3.client("s3", region_name="ap-south-1")
ALL_ON = {"BlockPublicAcls": True, "IgnorePublicAcls": True, "BlockPublicPolicy": True, "RestrictPublicBuckets": True}


def handler(event, context):
    finding = event["detail"]
    if finding["type"] != "Policy:S3/BucketBlockPublicAccessDisabled":
        return {"remediated": [], "ignored": finding["type"]}
    names = [b["name"] for b in finding["resource"].get("s3BucketDetails", [])]
    for name in names:
        s3.put_public_access_block(Bucket=name, PublicAccessBlockConfiguration=ALL_ON)  # safe to repeat
        print(f"re-applied Block Public Access on {name} (finding {finding['id']})")
    return {"remediated": names}


def bpa(bucket):
    try:
        return s3.get_public_access_block(Bucket=bucket)["PublicAccessBlockConfiguration"]
    except s3.exceptions.ClientError as e:
        return e.response["Error"]["Code"]


if __name__ == "__main__":
    bucket = "kl-storefront-demo"
    s3.create_bucket(Bucket=bucket, CreateBucketConfiguration={"LocationConstraint": "ap-south-1"})
    s3.delete_public_access_block(Bucket=bucket)  # someone switches the guardrail off
    print("before:", bpa(bucket))
    event = {  # the parts of a GuardDuty Finding event that the handler reads
        "source": "aws.guardduty", "detail-type": "GuardDuty Finding",
        "detail": {"id": "sample-0001", "type": "Policy:S3/BucketBlockPublicAccessDisabled", "severity": 2,
                   "resource": {"resourceType": "S3Bucket", "s3BucketDetails": [{"name": bucket}]}}}
    print("result:", json.dumps(handler(event, None)))
    print("after: ", bpa(bucket))
    other = {"detail": {"id": "sample-0002", "type": "Recon:EC2/PortProbeUnprotectedPort", "severity": 2, "resource": {}}}
    print("other: ", json.dumps(handler(other, None)))`, run: { id: 'm13-l4-remediate', env: 'python', emulator: true, filename: 'remediate_bpa.py' } }
      ],
      after: `What to notice:

- **Three of five.** The three findings of severity 8.0 match \`kl-guardduty-high\`; the two Low ones (2.0) do not, and \`test-event-pattern\` shows the same split for a High and a Medium event. Low and Medium findings belong in a daily review, not in Purvam's inbox at night.
- **Delivery is the one step the emulator skips.** In AWS, sample findings reach EventBridge like real ones, so the email subscription (here \`pending confirmation\`) would receive the three High findings. AWS Emulator does not send GuardDuty findings to EventBridge, so the run tests the pattern instead.
- **\`NotAuthorizedForSourceException\`.** Your own code cannot publish \`aws.*\` events, so only GuardDuty can trigger this rule.
- **Suspend, then delete.** \`DISABLED\` means suspended: no monitoring, no charges, findings kept. \`delete-detector\` removed the detector and its findings; \`list-detectors\` returning 0 is the check the sweep runs in each Region.
- **The fix is narrow and safe to repeat.** The handler acts on one finding type, and applying Block Public Access twice changes nothing. It ran locally with boto3 against AWS Emulator, whose Lambda runtime does not offer \`PutPublicAccessBlock\`. In your account it becomes \`kl-bpa-remediate\` behind a second rule matching \`"type": ["Policy:S3/BucketBlockPublicAccessDisabled"]\`, with a role allowed only \`s3:PutBucketPublicAccessBlock\` on \`kl-*\` buckets.`
    },
    {
      title: 'Measure posture with Config rules, a conformance pack and Security Hub CSPM, then switch everything off',
      intro: `This records S3 buckets with AWS Config, checks two buckets against three KiranaLoop guardrails (the tags from Module 1, versioning and Block Public Access from Module 6), deploys two of the rules as a conformance pack, subscribes Security Hub CSPM to two standards, turns on Inspector, Macie and Security Hub, and then switches every one of them off with a check after each. Real output from AWS Emulator.`,
      tabs: [
        { label: 'rules.json', lang: 'json', file: 'rules.json', code: `[
  { "ConfigRuleName": "kl-required-tags",
    "Source": { "Owner": "AWS", "SourceIdentifier": "REQUIRED_TAGS" },
    "InputParameters": "{\\"tag1Key\\":\\"project\\",\\"tag1Value\\":\\"kiranaloop\\",\\"tag2Key\\":\\"owner\\",\\"tag3Key\\":\\"expires\\"}",
    "Scope": { "ComplianceResourceTypes": ["AWS::S3::Bucket"] } },
  { "ConfigRuleName": "kl-s3-versioning",
    "Source": { "Owner": "AWS", "SourceIdentifier": "S3_BUCKET_VERSIONING_ENABLED" },
    "Scope": { "ComplianceResourceTypes": ["AWS::S3::Bucket"] } },
  { "ConfigRuleName": "kl-s3-bpa",
    "Source": { "Owner": "AWS", "SourceIdentifier": "S3_BUCKET_LEVEL_PUBLIC_ACCESS_PROHIBITED" },
    "Scope": { "ComplianceResourceTypes": ["AWS::S3::Bucket"] } }
]` },
        { label: 'kl-guardrails-pack.yaml', lang: 'yaml', file: 'kl-guardrails-pack.yaml', code: `# A conformance pack: Config rules (and optional remediations) deployed and reported as one unit
Resources:
  KlPackRequiredTags:
    Type: AWS::Config::ConfigRule
    Properties:
      ConfigRuleName: kl-pack-required-tags
      InputParameters: { tag1Key: project, tag1Value: kiranaloop, tag2Key: owner, tag3Key: expires }
      Scope: { ComplianceResourceTypes: [ "AWS::S3::Bucket" ] }
      Source: { Owner: AWS, SourceIdentifier: REQUIRED_TAGS }
  KlPackS3Versioning:
    Type: AWS::Config::ConfigRule
    Properties:
      ConfigRuleName: kl-pack-s3-versioning
      Scope: { ComplianceResourceTypes: [ "AWS::S3::Bucket" ] }
      Source: { Owner: AWS, SourceIdentifier: S3_BUCKET_VERSIONING_ENABLED }` },
        { label: 'AWS CLI', lang: 'bash', code: `ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
# 1. Config: a role, a history bucket that Config may write to, a recorder for S3 buckets only
aws iam create-role --role-name kl-config-role --query Role.RoleName --output text --assume-role-policy-document \\
  '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"config.amazonaws.com"},"Action":"sts:AssumeRole"}]}'
aws iam attach-role-policy --role-name kl-config-role --policy-arn arn:aws:iam::aws:policy/service-role/AWS_ConfigRole
LOGS=kl-config-history-$ACCOUNT
aws s3api create-bucket --bucket "$LOGS" --create-bucket-configuration LocationConstraint=ap-south-1 --query Location --output text
jq -n --arg b "$LOGS" --arg a "$ACCOUNT" '{Version:"2012-10-17",Statement:[
  {Sid:"ConfigCheckAcl",Effect:"Allow",Principal:{Service:"config.amazonaws.com"},Action:["s3:GetBucketAcl","s3:ListBucket"],
   Resource:"arn:aws:s3:::\\($b)",Condition:{StringEquals:{"AWS:SourceAccount":$a}}},
  {Sid:"ConfigWrite",Effect:"Allow",Principal:{Service:"config.amazonaws.com"},Action:"s3:PutObject",
   Resource:"arn:aws:s3:::\\($b)/AWSLogs/\\($a)/Config/*",
   Condition:{StringEquals:{"s3:x-amz-acl":"bucket-owner-full-control","AWS:SourceAccount":$a}}}]}' > config-bucket-policy.json
aws s3api put-bucket-policy --bucket "$LOGS" --policy file://config-bucket-policy.json
aws configservice put-configuration-recorder \\
  --configuration-recorder "name=default,roleARN=arn:aws:iam::$ACCOUNT:role/kl-config-role" \\
  --recording-group 'allSupported=false,includeGlobalResourceTypes=false,resourceTypes=AWS::S3::Bucket'
aws configservice put-delivery-channel --delivery-channel "name=default,s3BucketName=$LOGS"
aws configservice start-configuration-recorder --configuration-recorder-name default

# 2. An invoices bucket that follows the guardrails and a scratch bucket that does not
aws s3api create-bucket --bucket kl-invoices-demo --create-bucket-configuration LocationConstraint=ap-south-1 --query Location --output text
aws s3api put-bucket-tagging --bucket kl-invoices-demo \\
  --tagging 'TagSet=[{Key=project,Value=kiranaloop},{Key=lab,Value=m13},{Key=owner,Value=purvam},{Key=expires,Value=2027-01-31}]'
aws s3api put-bucket-versioning --bucket kl-invoices-demo --versioning-configuration Status=Enabled
aws s3api create-bucket --bucket kl-scratch-demo --create-bucket-configuration LocationConstraint=ap-south-1 --query Location --output text

# 3. Three managed rules, evaluated now instead of waiting for the next change
for i in 0 1 2; do aws configservice put-config-rule --config-rule "$(jq -c ".[$i]" rules.json)"; done
aws configservice start-config-rules-evaluation --config-rule-names kl-required-tags kl-s3-versioning kl-s3-bpa
sleep 5
aws configservice describe-compliance-by-config-rule --query 'ComplianceByConfigRules[].[ConfigRuleName,Compliance.ComplianceType]' --output text
aws configservice get-compliance-details-by-config-rule --config-rule-name kl-required-tags \\
  --query 'EvaluationResults[].[EvaluationResultIdentifier.EvaluationResultQualifier.ResourceId,ComplianceType]' --output text

# 4. The same guardrails as one conformance pack
aws configservice put-conformance-pack --conformance-pack-name kl-guardrails --template-body file://kl-guardrails-pack.yaml \\
  --query ConformancePackArn --output text | cut -d/ -f2
sleep 5
aws configservice describe-conformance-pack-compliance --conformance-pack-name kl-guardrails \\
  --query 'ConformancePackRuleComplianceList[].[ConfigRuleName,ComplianceType]' --output text

# 5. Security Hub CSPM with two standards instead of the defaults, then the unified Security Hub
aws securityhub enable-security-hub --no-enable-default-standards --tags project=kiranaloop
STD=arn:aws:securityhub:ap-south-1::standards
aws securityhub batch-enable-standards --standards-subscription-requests \\
  StandardsArn=$STD/aws-foundational-security-best-practices/v/1.0.0 StandardsArn=$STD/aws-resource-tagging-standard/v/1.0.0 \\
  --query 'StandardsSubscriptions[].StandardsStatus' --output text
sleep 2
aws securityhub get-enabled-standards --query 'StandardsSubscriptions[].[StandardsArn,StandardsStatus]' --output text | cut -d/ -f2-
aws securityhub enable-security-hub-v2 --tags project=kiranaloop --query HubV2Arn --output text
aws inspector2 enable --resource-types EC2 ECR LAMBDA --query 'accounts[0].status' --output text
aws macie2 enable-macie

# 6. Switch everything off, checking each one the way the sweep does
aws inspector2 disable --resource-types EC2 ECR LAMBDA --query 'accounts[0].status' --output text
aws inspector2 batch-get-account-status --query 'accounts[0].state.status' --output text
aws macie2 disable-macie
aws macie2 get-macie-session --query status --output text
aws securityhub disable-security-hub-v2
aws securityhub describe-security-hub-v2 --query HubV2Arn --output text
aws securityhub disable-security-hub
aws securityhub describe-hub --query HubArn --output text
aws configservice delete-conformance-pack --conformance-pack-name kl-guardrails
for r in kl-required-tags kl-s3-versioning kl-s3-bpa; do aws configservice delete-config-rule --config-rule-name "$r"; done
aws configservice stop-configuration-recorder --configuration-recorder-name default
aws configservice delete-delivery-channel --delivery-channel-name default
aws configservice delete-configuration-recorder --configuration-recorder-name default
aws configservice describe-configuration-recorders --query 'length(ConfigurationRecorders)'`, run: { id: 'm13-l4-posture', env: 'emulator', transcript: true, timeout: 240, normalize: [['conformance-pack-[a-z0-9]+', 'conformance-pack-<id>']] } }
      ],
      after: `What to notice:

- **The scratch bucket fails, and so does the history bucket.** \`kl-required-tags\` marks \`kl-scratch-demo\`, the storefront bucket from the first example and the untagged \`kl-config-history-…\` bucket \`NON_COMPLIANT\`: a rule judges every resource in scope, including the ones you created for the tooling itself. Tag them, or narrow the rule's scope.
- **\`INSUFFICIENT_DATA\` is not a pass.** AWS Emulator evaluates \`REQUIRED_TAGS\` and \`S3_BUCKET_VERSIONING_ENABLED\` but not every managed rule, so \`kl-s3-bpa\` waits there; in your account it reports each bucket. A dashboard that shows only \`NON_COMPLIANT\` hides rules that never ran.
- **The pack's rules get a suffix** (\`kl-pack-…-conformance-pack-<id>\`) and are reported together, which is how a security team rolls one pack out to fifty accounts and reads one score.
- **CSPM standards are a choice.** \`--no-enable-default-standards\` stopped the defaults; you picked FSBP and the tagging standard (\`PENDING\`, then \`READY\`). Every control in them is a billed check.
- **Switch-off is one service at a time.** Disabling Security Hub did not touch Inspector, Macie or Config. Each check now reports disabled, not enabled, not subscribed or zero recorders: the errors in this part are the expected answers.`
    }
  ],
  tryIt: [
    { type: 'command', prompt: `A teammate tried GuardDuty in **ap-south-2** last week and the trial is ending. You want to stop monitoring and charges there but keep the findings for the review on Friday. The detector ID is in \`$DET\`. Write the command.`, accept: [
      're:^aws\\s+guardduty\\s+update-detector\\s+(?=.*--detector-id\\s+\\S+)(?=.*--no-enable)(?=.*--region\\s+ap-south-2).*$'
    ], model: `aws guardduty update-detector --region ap-south-2 --detector-id "$DET" --no-enable`, explain: `\`update-detector --no-enable\` suspends GuardDuty: no monitoring, no charges, findings kept. \`delete-detector\` would delete the findings too. GuardDuty is per Region, so \`--region ap-south-2\` matters: your shell's default is ap-south-1. After the review, delete the detector and check \`list-detectors\` in every Region.` },
    { type: 'predict', prompt: `Purvam's trials end tomorrow. He opens the Security Hub console in ap-south-1 and chooses **Disable** for Security Hub. GuardDuty, Inspector and Security Hub CSPM were also on. What is still billing the next day?`, options: [
      { text: 'GuardDuty, Inspector and Security Hub CSPM (and the Config recorder CSPM uses): each must be switched off in its own console or CLI.', correct: true, why: 'Disabling Security Hub, or only its Essentials plan, leaves the services that produce findings running at their own prices. The switch-off table lists one command per service.' },
      { text: 'Nothing: disabling Security Hub disables the services that feed it.', correct: false, why: 'Security Hub only aggregates findings. GuardDuty, Inspector and CSPM keep running after it is gone.' },
      { text: 'Only Security Hub CSPM, because GuardDuty and Inspector stop when their trials end.', correct: false, why: 'A trial ending does not switch a service off: billing starts. That is exactly the trap.' },
      { text: 'Only Security Hub itself, because disabling takes 90 days to complete.', correct: false, why: 'Security Hub billing (the Essentials plan) stops within the hour, and core Security Hub has no charge anyway. The 90 days apply to how long CSPM keeps data after it is disabled.' }
    ] },
    { type: 'open', prompt: `KiranaLoop gets three findings in one evening: (1) \`UnauthorizedAccess:IAMUser/InstanceCredentialExfiltration.OutsideAWS\` (High) for the role of a catalogue service task, (2) \`Policy:S3/BucketBlockPublicAccessDisabled\` (Low) on \`kl-product-images-<suffix>\`, (3) a Config \`NON_COMPLIANT\` result for \`kl-required-tags\` on a new bucket. For each, say what is automated, who is told and how fast, and what a person must do.`, checklist: [
      'Finding 1 pages a person at once (severity 7 or more goes to SNS) and is not fully automated',
      'For finding 1: revoke the role\'s active sessions or deny its old sessions, rotate what it could reach, check CloudTrail for what the credentials did',
      'Finding 2 is fixed automatically (Block Public Access back on) and logged, then someone asks who switched it off and why',
      'Finding 3 goes to a daily review or a ticket for the bucket owner, not a page',
      'Mentions keeping evidence (CloudTrail, snapshots) before destructive steps'
    ], model: `**1. Credential exfiltration (High).** EventBridge sends it to \`kl-security-alerts\` within minutes and Purvam is paged. Automation may revoke the role's active sessions (a deny for sessions issued before now), which is reversible and stops the stolen credentials. A person reads CloudTrail for what they did, redeploys the task from a clean image and rotates any secret the role could read.

**2. Block Public Access disabled (Low).** \`kl-bpa-remediate\` turns it back on within a minute and logs the finding ID. No page; the daily review asks who made the change and whether an SCP should forbid it.

**3. Missing tags.** No automation, no page: a ticket for the bucket's creator. If it keeps happening, add a pipeline check so untagged buckets never deploy.` }
  ],
  mistakes: [
    { mistake: `Enabling every security service in every Region "to see what they do" in a learning account, and finding the charges a month later.`, fix: `Rehearse in AWS Emulator first. In your account, use one Region and one session, note what you enabled, and switch each service off with its own command. The sweep checks GuardDuty, Inspector, Macie, Security Hub CSPM and Config recorders in ap-south-1, ap-south-2 and us-east-1; check the unified Security Hub with \`describe-security-hub-v2\` yourself.` },
    { mistake: `Disabling Security Hub and assuming GuardDuty, Inspector and CSPM went with it.`, fix: `Security Hub aggregates; it does not own the detectors. Disable each one, and remember CSPM's Config recorder and rules, which bill on their own.` },
    { mistake: `Emailing every finding to the team, including Low and Medium ones, until nobody reads the alerts.`, fix: `Route by severity: High and Critical to SNS and a pager, Medium to a ticket, Low to a daily review. Archive known, accepted findings with GuardDuty suppression rules or Security Hub automation rules rather than ignoring the inbox.` },
    { mistake: `Treating a Config rule as a guardrail that stops bad changes.`, fix: `Config reports after the change has happened. Stop the change with SCPs, Block Public Access at account level, IAM conditions and pipeline checks such as cdk-nag; keep Config to prove it stayed stopped.` },
    { mistake: `Auto-remediating a compromised instance by terminating it.`, fix: `The evidence goes with it. Automate the reversible steps (isolation security group, EBS snapshot, tag the instance), then let a person investigate and decide.` }
  ],
  production: `### One security account runs it for everyone
In a company these services are switched on organisation-wide from a delegated administrator, KiranaLoop's \`kl-security-tooling\` account from {{lesson:m13-l3}}: auto-enable for every new account and Region, findings aggregated into ap-south-1, and an SCP that stops member accounts from disabling them. Security Hub then gives one prioritised list instead of fifty consoles.

### What it costs, and how to keep it sensible
Estimate before the trial ends: GuardDuty's usage metrics (in its console and under \`AWS/GuardDuty\` in CloudWatch) show what the account processes per data source, and the Pricing Calculator turns those numbers into a monthly cost. For a KiranaLoop production account with, say, 3 million management events (KMS and STS calls count) and 30 GB of flow and DNS logs a month, foundational GuardDuty is about {{cost:guardduty.cloudtrail.million * 3 + guardduty.logs.gb * 30}} a month. Config grows with what you record: 5,000 configuration items and 20,000 rule evaluations a month is {{cost:config.item * 5000 + config.rule.evaluation * 20000}}, so record the resource types your rules need, not all of them, and consider daily recording ({{price:config.item.daily}}) for types that change many times a day. CSPM bills per check: 15,000 checks a month is {{cost:securityhub.cspm.check * 15000}}. Turn on the standards you will act on, disable controls that do not apply, and use consolidated control findings so one control produces one finding.

### Runbooks, not heroics
Every finding type you alert on gets a short runbook (who, first five minutes, evidence to keep, how to close). Review the suppressions every quarter: a rule that archived "expected" findings two years ago may hide an attacker who learnt the pattern.`,
  deeper: `### Reading a finding type
GuardDuty types follow \`ThreatPurpose:ResourceTypeAffected/ThreatFamilyName.DetectionMechanism!Artifact\`. In \`CryptoCurrency:EC2/BitcoinTool.B!DNS\` the purpose is cryptocurrency mining, the resource an EC2 instance, the family BitcoinTool, variant B, and the evidence came from DNS. The same family with \`!DNS\` missing was detected from network traffic instead. Knowing the grammar lets you write EventBridge patterns by family (\`"type": [{ "prefix": "UnauthorizedAccess:IAMUser/" }]\`) instead of listing types.

### Suppression, trusted lists and long-term storage
Suppression rules are saved filters whose matches are archived automatically; the findings still exist, so an audit can see them. Trusted IP lists stop findings for your own addresses, and threat lists add indicators your team knows about. Findings stay 90 days; to keep them longer, set a publishing destination (an S3 bucket with a KMS key) or export from Security Hub.

### Config beyond rules
An **aggregator** collects configuration and compliance data from several accounts and Regions into one view. **Advanced queries** answer inventory questions in SQL (\`SELECT resourceId WHERE resourceType = 'AWS::S3::Bucket'\`). **Proactive evaluation** checks a resource definition before CloudFormation creates it, which moves part of Config from detection to prevention.

### Inspector and Macie in practice
Inspector rescans when a new CVE is published or a package changes, and its score lowers the CVSS base score when, for example, an instance has no network path from the internet. Macie's automated discovery samples objects across all buckets, which keeps the cost proportional; run a full discovery job only where customer data is expected, such as \`kl-invoices-<suffix>\`.`,
  interview: {
    answer: `I separate detection from posture. For detection, GuardDuty in every Region of every account, run from a delegated security account, because it needs no agents and reads CloudTrail, flow and DNS logs on its own. For posture, AWS Config recording what our rules need, Security Hub CSPM with FSBP and the standards the business must meet, Inspector for vulnerable packages and images, and Macie on the buckets that hold customer data. Security Hub collects all of it into one prioritised list. EventBridge routes High and Critical findings to a pager and runs only reversible automations, such as re-applying Block Public Access. Then I check cost and noise: record fewer resource types, disable irrelevant controls, and suppress findings we have accepted.`,
    followups: [
      { q: 'What is the difference between Security Hub and Security Hub CSPM?', a: 'CSPM is the original service, renamed: it runs controls from standards such as FSBP and CIS against your resources. Security Hub is the newer unified service that aggregates and correlates findings from CSPM, GuardDuty, Inspector, Macie and Access Analyzer; its core has no extra charge, with an optional paid Essentials plan.' },
      { q: 'GuardDuty reports instance credentials used outside AWS. What do you do in the first ten minutes?', a: 'Contain without destroying evidence: revoke the role\'s active sessions, attach an isolation security group, snapshot the volumes. Then read CloudTrail for what those credentials called, find how they leaked (often SSRF or IMDSv1), and fix that before redeploying from a clean image.' }
    ]
  },
  recall: {
    line: 'GuardDuty detects behaviour; Config, CSPM, Inspector and Macie measure posture; Security Hub aggregates (core free since 16 Dec 2026); EventBridge severity >= 7 to SNS; switch each service off per Region, one by one.',
    cards: [
      { front: 'Security Hub versus Security Hub CSPM?', back: 'CSPM (the former Security Hub) runs controls from standards (FSBP, CIS, NIST, PCI DSS, tagging) as Config rules. Security Hub (unified) aggregates and correlates findings from CSPM, GuardDuty, Inspector, Macie and Access Analyzer; core at no extra charge, Essentials plan paid.' },
      { front: 'GuardDuty severity bands?', back: 'Low 1.0–3.9, Medium 4.0–6.9, High 7.0–8.9, Critical 9.0–10.0 (attack sequences). Pattern for High and above: "severity": [{"numeric": [">=", 7]}].' },
      { front: 'Suspend or disable GuardDuty?', back: 'Suspend (update-detector --no-enable): no monitoring or charges, findings kept. Disable (delete-detector): findings and settings deleted. Both per Region; Malware Protection for S3 must be removed from each bucket separately.' },
      { front: 'What does a conformance pack do?', back: 'Deploys a set of AWS Config rules and remediation actions from one template as a single unit, reported together, in one account or across an organisation.' }
    ]
  },
  quick: [
    { id: 'm13-l4-q1', type: 'single', stem: 'An EC2 instance in a KiranaLoop test account starts resolving domains that belong to a cryptocurrency mining pool. Which service reports this without any agent or log configuration?', options: [
      { text: 'Amazon GuardDuty', correct: true, why: 'GuardDuty reads DNS query logs, flow logs and CloudTrail events from its own copies and raises CryptoCurrency findings.' },
      { text: 'Amazon Inspector', correct: false, why: 'Inspector finds vulnerable software and network reachability; it does not watch what an instance does.' },
      { text: 'AWS Config', correct: false, why: 'Config records configuration changes; DNS queries are not configuration.' },
      { text: 'Amazon Macie', correct: false, why: 'Macie looks for sensitive data and exposure in S3, not instance behaviour.' }
    ] },
    { id: 'm13-l4-q2', type: 'multi', stem: 'Which two actions stop GuardDuty charges in ap-south-1? (Choose two.)', options: [
      { text: '`aws guardduty update-detector --detector-id $DET --no-enable` in ap-south-1', correct: true, why: 'Suspending stops monitoring and charges and keeps the findings.' },
      { text: '`aws guardduty delete-detector --detector-id $DET` in ap-south-1', correct: true, why: 'Disabling deletes the detector, its findings and its settings in that Region.' },
      { text: 'Deleting the account\'s VPC Flow Logs and the CloudTrail trail', correct: false, why: 'GuardDuty reads its own independent copies of these streams, so your logging settings do not change what it analyses or bills.' },
      { text: 'Disabling Security Hub', correct: false, why: 'Security Hub only aggregates GuardDuty findings; GuardDuty keeps running and billing.' }
    ] },
    { id: 'm13-l4-q3', type: 'short', stem: 'What is the lowest severity value of a GuardDuty finding in the High band?', accept: ['7', '7.0', 're:^7(\\.0)?$'], explain: 'High is 7.0–8.9, Medium 4.0–6.9, Low 1.0–3.9 and Critical (attack sequences) 9.0–10.0, so `"numeric": [">=", 7]` matches High and Critical.' }
  ],
  refs: [
    { title: 'Processing GuardDuty findings with Amazon EventBridge (GuardDuty User Guide)', url: 'https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_findings_eventbridge.html' },
    { title: 'Introduction to AWS Security Hub (Security Hub User Guide)', url: 'https://docs.aws.amazon.com/securityhub/latest/userguide/what-is-securityhub-v2.html' },
    { title: 'Conformance packs for AWS Config (AWS Config Developer Guide)', url: 'https://docs.aws.amazon.com/config/latest/developerguide/conformance-packs.html' }
  ]
}]);
