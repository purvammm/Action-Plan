/* The cli cheat sheet (brief A11 "AWS CLI commands used in the labs"): the CLI habits every KiranaLoop lab relies on,
   on one printable sheet: profiles and aws login, --output and --query (JMESPath), waiters, pagination, --dry-run,
   tags by service, files and binary input, exit codes, script habits and the sweep. The runnable blocks execute
   against AWS Emulator in one group (cheatsheet-cli) and end with a clean sweep; the rest is labelled illustrative.
   Checked against AWS CLI 2.44.7. Task refpages; sources in research/modules/refpages.md. */
COURSE.addCheatsheet({
  id: 'cli',
  module: 'm01',
  title: 'AWS CLI habits: profiles, queries, waiters, pagination, tags and the sweep',
  blocks: [
    `Every lab drives AWS through the AWS CLI v2 in WSL 2, and the same habits recur: know who you are, ask only for the fields you need, wait for the resource instead of sleeping, tag everything and end with the sweep. The CLI commands list on the Reference page gives the lab commands by service; this sheet is how to use any of them. Runnable blocks show real output from AWS Emulator, run from one shell started with \`source labs/tools/emulator-env.sh\`.`,
    { type: 'table', caption: 'Credentials, profiles and Regions', head: ['Task', 'Command', 'Notes'], rows: [
      ['Sign the CLI in (no access keys)', '`aws login --profile kl-dev` (add `--remote` if no browser opens)', 'CLI {{fact:values.awsLoginMinCli}} or later; short-lived credentials refreshed for up to 12 hours; an identity without administrator rights needs the managed policy `SignInLocalDevelopmentAccess` ({{lesson:m01-l5}})'],
      ['End the session', '`aws logout --profile kl-dev` or `aws logout --all`', 'Deletes the cached credentials in `~/.aws/login/cache`'],
      ['Use a profile', '`export AWS_PROFILE=kl-dev`, or `--profile kl-dev` on one command', '`--profile` wins over `AWS_PROFILE`; command-line options beat environment variables, which beat the files'],
      ['Who am I?', '`aws sts get-caller-identity`', 'Run it first whenever something is odd; needs no permission'],
      ['Where does each setting come from?', '`aws configure list` and `aws configure list-profiles`', 'Shows the profile, keys and Region with their source (environment, config file, login session)'],
      ['Set a default Region', '`aws configure set region ap-south-1 --profile kl-dev`', 'Or `AWS_REGION` for one shell, `--region` for one command'],
      ['Assume a role with MFA', 'a profile with `role_arn`, `source_profile` and `mfa_serial` ({{lesson:m02-l3}})', 'The CLI calls `sts:AssumeRole`, caches the session and asks for the MFA code'],
      ['Identity Center (organisations)', '`aws configure sso`, then `aws sso login --profile <name>`', 'The company-account equivalent of `aws login`'],
      ['Credentials for another tool', '`eval "$(aws configure export-credentials --profile kl-dev --format env)"`', 'Exports temporary keys into this shell only ({{lesson:m08-l4}})'],
      ['Rehearse offline', '`source labs/tools/emulator-env.sh` (after starting `aws-emulator`)', 'Account `000000000000` means you reached AWS Emulator; open a new terminal for your real account'],
      ['Services outside ap-south-1', '`--region us-east-1`', 'Billing, Cost Explorer and Free plan APIs, CloudFront certificates in ACM and WAF for CloudFront']
    ] },
    { type: 'code', lang: 'bash', caption: 'Check the CLI, the identity and where each setting comes from', code: `aws --version
aws sts get-caller-identity --query '{Account: Account, Arn: Arn}'
aws configure set region ap-south-1 --profile kl-dev
aws configure get region --profile kl-dev
aws configure list-profiles
aws configure list`,
      run: { id: 'cs-cli-identity', env: 'emulator', transcript: true, normalize: [['Python/[0-9.]+ Linux/\\S+ exe/\\S+', 'Python/<v> Linux/<kernel> exe/<arch>'], ['\\*{16}[A-Za-z0-9]{4}', '****<key>']] } },
    `Read the TYPE column of \`aws configure list\`: here the keys come from the emulator's credentials file and the Region from environment variables. In your account, after \`aws login --profile kl-dev\` and with \`AWS_PROFILE=kl-dev\`, the keys must show the type \`login\`; anything else means older credentials still take precedence (the usual cause of \`ExpiredToken\` after a login). Your \`~/.aws/config\` after Modules 1 and 2 looks like this:`,
    { type: 'code', lang: 'ini', caption: '~/.aws/config after aws login (Module 1) and the role profiles of Module 2', illustrative: 'The shape of your own config file; 111122223333 is the documentation example account and the MFA device name is yours', code: `[profile kl-dev]
login_session = arn:aws:iam::111122223333:user/purvam
region = ap-south-1

[profile kl-developer]
role_arn = arn:aws:iam::111122223333:role/kl-developer
source_profile = kl-dev
mfa_serial = arn:aws:iam::111122223333:mfa/purvam
duration_seconds = 3600
region = ap-south-1` },
    { type: 'table', caption: 'Output formats and --query (JMESPath)', head: ['Want', 'Write', 'Gives'], rows: [
      ['A value for a shell variable', '`--query Vpc.VpcId --output text`', '`vpc-…` with no quotes; `None` if nothing matched'],
      ['A readable list', '`--query \'Subnets[].[SubnetId,CidrBlock]\' --output table`', 'One row per item, columns in your order'],
      ['Named columns', '`--query \'Subnets[].{Id:SubnetId,AZ:AvailabilityZone}\'`', 'Objects with your keys (table output sorts the keys)'],
      ['Filter on a value', '`--query "Subnets[?AvailabilityZone==\'ap-south-1a\'].SubnetId"`', 'Inside a single-quoted query write the value as a JSON literal in backticks: `` [?State==`"available"`] ``'],
      ['The first match only', '`--query \'Subnets[0].SubnetId\'` or `… | [0]`', '`| [0]` stops a projection; with `--output text` the query runs per page, so prefer json for `[0]`'],
      ['Count', '`--query \'length(Subnets)\'`', 'A number'],
      ['Newest or largest', '`--query \'sort_by(Images, &CreationDate)[-1].ImageId\'`', 'Sorting with `&field`; `max_by` and `min_by` exist too'],
      ['A tag value', '`` --query \'Tags[?Key==`"Name"`].Value | [0]\' ``', 'Tags are lists of Key and Value pairs, not maps'],
      ['Names that start with kl-', '`` --query \'Buckets[?starts_with(Name, `"kl-"`)].Name\' ``', '`contains()` and `ends_with()` work the same way'],
      ['Nothing at all', '`--output off`', 'Only the exit code and errors remain: `aws s3api head-bucket --bucket "$B" --output off`'],
      ['Filter before download', '`--filters Name=tag:lab,Values=m03` (EC2 and Auto Scaling; RDS filters on fields such as `engine`)', 'Server-side filters run in AWS; `--query` runs in the CLI after the full response arrives']
    ] },
    { type: 'code', lang: 'bash', caption: 'JMESPath on kl-vpc: four subnets created by a hidden setup step', code: `VPC_ID=$(aws ec2 describe-vpcs --filters Name=tag:Name,Values=kl-vpc --query 'Vpcs[0].VpcId' --output text)
aws ec2 describe-subnets --filters Name=vpc-id,Values="$VPC_ID" \\
  --query 'sort_by(Subnets, &CidrBlock)[].[Tags[?Key==\`"Name"\`].Value | [0], AvailabilityZone, CidrBlock]' --output table
aws ec2 describe-subnets --filters Name=vpc-id,Values="$VPC_ID" \\
  --query "Subnets[?AvailabilityZone=='ap-south-1a'].CidrBlock" --output text
aws ec2 describe-subnets --filters Name=vpc-id,Values="$VPC_ID" --query 'length(Subnets)'
aws ec2 describe-subnets --filters Name=vpc-id,Values="$VPC_ID" \\
  --query 'sort_by(Subnets, &CidrBlock)[-1].{Name: Tags[?Key==\`"Name"\`].Value | [0], Cidr: CidrBlock}'
APP_A=$(aws ec2 describe-subnets --filters Name=tag:Name,Values=kl-app-a --query 'Subnets[0].SubnetId' --output text)
echo "kl-app-a is $APP_A"
aws ec2 describe-subnets --filters Name=tag:Name,Values=kl-nothing --query 'Subnets[0].SubnetId' --output text`,
      run: { id: 'cs-cli-query', env: 'emulator', transcript: true,
        setup: `VPC=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --tag-specifications 'ResourceType=vpc,Tags=[{Key=Name,Value=kl-vpc},{Key=project,Value=kiranaloop},{Key=lab,Value=m01}]' --query Vpc.VpcId --output text)
sub() { aws ec2 create-subnet --vpc-id "$VPC" --cidr-block "$1" --availability-zone "$2" --tag-specifications "ResourceType=subnet,Tags=[{Key=Name,Value=$3},{Key=project,Value=kiranaloop},{Key=lab,Value=m01}]" --query Subnet.SubnetId --output text; }
sub 10.20.0.0/24 ap-south-1a kl-public-a
sub 10.20.1.0/24 ap-south-1b kl-public-b
sub 10.20.10.0/24 ap-south-1a kl-app-a
sub 10.20.11.0/24 ap-south-1b kl-app-b` } },
    `The last command prints \`None\`: with \`--output text\` a query that matches nothing returns \`None\`, not an error, so scripts compare against it (\`[ "$ID" != "None" ]\`) before they use the value.`,
    { type: 'table', caption: 'Waiters: poll until the resource is ready, instead of sleep', head: ['Waiter', 'Polls every', 'Gives up after'], rows: [
      ['`aws lambda wait function-active-v2` / `function-updated-v2`', '1 s', '300 checks (5 min)'],
      ['`aws kinesis wait stream-exists`', '10 s', '18 checks (3 min)'],
      ['`aws ec2 wait instance-running` / `instance-terminated`', '15 s', '40 checks (10 min)'],
      ['`aws elbv2 wait load-balancers-deleted` / `target-in-service`', '15 s', '40 checks (10 min)'],
      ['`aws ecs wait services-stable`', '15 s', '40 checks (10 min)'],
      ['`aws dynamodb wait table-exists`', '20 s', '25 checks (about 8 min)'],
      ['`aws rds wait db-instance-available`', '30 s', '60 checks (30 min)'],
      ['`aws cloudformation wait stack-create-complete` / `stack-delete-complete`', '30 s', '120 checks (60 min)'],
      ['`aws cloudfront wait distribution-deployed`', '60 s', '35 checks (35 min)']
    ] },
    `A waiter returns 0 when the state is reached and 255 when it gives up or meets a failure state, so \`aws … wait … && next-step\` is safe in scripts. When no waiter exists (for example Region opt-in or an ECR scan), loop on the describe call with a deadline, as \`labs/m13-dr-drill/enable-region.sh\` does. List the waiters of a service with \`aws <service> wait help\`.`,
    { type: 'code', lang: 'bash', caption: 'A waiter that succeeds, and one that fails at once', code: `aws dynamodb create-table --table-name kl-cli-demo --attribute-definitions AttributeName=PK,AttributeType=S \\
  --key-schema AttributeName=PK,KeyType=HASH --billing-mode PAY_PER_REQUEST --query TableDescription.TableStatus --output text
aws dynamodb wait table-exists --table-name kl-cli-demo && echo "kl-cli-demo is ACTIVE"
aws lambda wait function-active-v2 --function-name kl-missing; echo "exit status $?"`,
      run: { id: 'cs-cli-wait', env: 'emulator', transcript: true } },
    { type: 'table', caption: 'Pagination: the CLI fetches every page unless you say otherwise', head: ['Option', 'What it does', 'Use it when'], rows: [
      ['(none)', 'Follows every pagination token and prints the whole list', 'Usually: small lists, `length()`, sorting'],
      ['`--max-items N`', 'Prints at most N items and a `NextToken`', 'Reading a long list a page at a time'],
      ['`--starting-token T`', 'Continues after the token printed by `--max-items`', 'The next page; never pass an empty token'],
      ['`--page-size N`', 'Asks the service for N items per call but still prints everything', 'Large lists that time out; same output, more calls'],
      ['`--no-paginate`', 'Makes one call and prints only the first page', 'A quick peek at a huge list'],
      ['`AWS_PAGER=""` or `--no-cli-pager`', 'Turns off `less` for output', 'Always in scripts (the course sets it in `emulator-env.sh`)']
    ] },
    { type: 'code', lang: 'bash', caption: 'Seven invoices, three at a time', code: `aws s3api create-bucket --bucket kl-cli-demo-x7k2 --create-bucket-configuration LocationConstraint=ap-south-1 --query Location --output text
for n in 1 2 3 4 5 6 7; do
  printf 'invoice %s\\n' "$n" | aws s3 cp - "s3://kl-cli-demo-x7k2/invoices/ORD-2026-00018$n.txt" --only-show-errors
done
aws s3api list-objects-v2 --bucket kl-cli-demo-x7k2 --max-items 3 --page-size 3 --query '{Keys: Contents[].Key, Next: NextToken}'
NEXT=$(aws s3api list-objects-v2 --bucket kl-cli-demo-x7k2 --max-items 3 --page-size 3 --output json | jq -r .NextToken)
aws s3api list-objects-v2 --bucket kl-cli-demo-x7k2 --max-items 3 --page-size 3 --starting-token "$NEXT" --query 'Contents[].Key' --output text
aws s3api list-objects-v2 --bucket kl-cli-demo-x7k2 --page-size 2 --query 'length(Contents)'
aws s3api list-objects-v2 --bucket kl-cli-demo-x7k2 --page-size 2 --query 'Contents[0].Key' --output text
aws s3api list-objects-v2 --bucket kl-cli-demo-x7k2 --page-size 2 --query 'Contents[0].Key' --output json`,
      run: { id: 'cs-cli-pages', env: 'emulator', transcript: true, normalize: [['"Next": "[A-Za-z0-9+/=]+"', '"Next": "<token>"']] } },
    `Three things to notice. \`--max-items\` with the same \`--page-size\` (as the CLI guide advises) gives three keys and a \`NextToken\`, and \`--starting-token\` continues from there. \`--page-size 2\` changes only how many calls the CLI makes: \`length(Contents)\` still counts seven. And with \`--output text\` the query runs once per page: \`Contents[0].Key\` prints the first key of each of the four pages, while json prints one; the \`None\` under the continued page is the same rule, printed for a page that contributes nothing. It is also why the token is read with json and \`jq\`: a text query for \`NextToken\` prints a \`None\` line for each page before the token.`,
    { type: 'code', lang: 'bash', caption: 'Ask before you launch: --dry-run on EC2 calls', code: `AMI=$(aws ssm get-parameter --name /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64 --query Parameter.Value --output text)
aws ec2 run-instances --dry-run --image-id "$AMI" --instance-type t4g.micro --query 'Instances[0].InstanceId'; echo "exit status $?"`,
      run: { id: 'cs-cli-dryrun', env: 'emulator', transcript: true, normalize: [['ami-[0-9a-f]+', 'ami-<id>']] } },
    `With \`--dry-run\` EC2 checks your permissions and the parameters and answers \`DryRunOperation\` ("Request would have succeeded") instead of launching; without permission you get \`UnauthorizedOperation\`. Either way nothing is created and nothing is billed. The exit status is 254 even when the dry run passes, so scripts look for \`DryRunOperation\` in the message.`,
    { type: 'table', caption: 'Tags: the same four tags, seven ways to write them', head: ['Services', 'Syntax', 'Example'], rows: [
      ['EC2 and VPC (at creation)', '`--tag-specifications` with a resource type', '`\'ResourceType=vpc,Tags=[{Key=project,Value=kiranaloop},{Key=lab,Value=m03}]\'`'],
      ['IAM, SNS, RDS, DynamoDB, ECR, EventBridge, Secrets Manager, Firehose, CloudWatch alarms; Auto Scaling adds `PropagateAtLaunch=true`', '`--tags Key=…,Value=…` pairs', '`--tags Key=project,Value=kiranaloop Key=lab,Value=m09`'],
      ['KMS', '`--tags TagKey=…,TagValue=…`', '`--tags TagKey=project,TagValue=kiranaloop`'],
      ['ECS, Step Functions', 'lower-case `key=…,value=…` pairs', '`--tags key=project,value=kiranaloop key=lab,value=m10`'],
      ['SQS, Lambda, API Gateway (HTTP APIs), CloudWatch Logs; AWS Backup vaults with `--backup-vault-tags`', 'a map of `name=value`', '`--tags project=kiranaloop,lab=m09,owner=purvam`'],
      ['S3 buckets', 'a separate call with a whole `TagSet`', '`aws s3api put-bucket-tagging --bucket "$B" --tagging \'TagSet=[{Key=project,Value=kiranaloop}]\'`'],
      ['CloudFormation (`deploy`) and the CDK', 'stack tags that propagate to the resources', '`--tags project=kiranaloop lab=m11` or `Tags.of(app).add("project", "kiranaloop")`']
    ] },
    { type: 'code', lang: 'bash', caption: 'Four more tag syntaxes, then one search across services', code: `aws sqs create-queue --queue-name kl-cli-demo-q --tags project=kiranaloop,lab=m01,owner=purvam --query QueueUrl --output text
aws sns create-topic --name kl-cli-demo-topic --tags Key=project,Value=kiranaloop Key=lab,Value=m01 --query TopicArn --output text
KEY=$(aws kms create-key --description "kl cli demo" --tags TagKey=project,TagValue=kiranaloop TagKey=lab,TagValue=m01 --query KeyMetadata.KeyId --output text)
aws kms create-alias --alias-name alias/kl-cli-demo --target-key-id "$KEY"
aws s3api put-bucket-tagging --bucket kl-cli-demo-x7k2 --tagging 'TagSet=[{Key=project,Value=kiranaloop},{Key=lab,Value=m01}]'
aws resourcegroupstaggingapi get-resources --tag-filters Key=project,Values=kiranaloop Key=lab,Values=m01 \\
  --query 'ResourceTagMappingList[].ResourceARN' --output text | tr '\\t' '\\n' | sort`,
      run: { id: 'cs-cli-tags', env: 'emulator', transcript: true } },
    `The search also finds kl-vpc and its subnets, tagged with \`--tag-specifications\` by the setup of the query example. It spans services, but only in one Region at a time and only for resources that carry the tag. That is why the sweep also checks untaggable and untagged billable resources, and why cost allocation tags must be activated in the Billing console (or with \`aws ce update-cost-allocation-tags-status\`) before Cost Explorer can group by them ({{lesson:m01-l4}}).`,
    { type: 'table', caption: 'Input from files', head: ['Write', 'Means', 'Example'], rows: [
      ['`file://name.json`', 'Read the parameter value as text from the file', '`--policy-document file://app-policy.json`'],
      ['`fileb://name.zip`', 'Read the file as binary, unchanged', '`--zip-file fileb://function.zip`'],
      ['`--cli-input-json file://x.json`', 'Take all parameters from one JSON file', '`aws dynamodb create-table --cli-input-json file://table.json`'],
      ['`--generate-cli-skeleton`', 'Print an empty parameter file to fill in', 'see the run below'],
      ['`--cli-binary-format raw-in-base64-out`', 'Pass blobs as plain text instead of base64', '`aws lambda invoke` and `aws kinesis put-record` payloads']
    ] },
    { type: 'code', lang: 'bash', caption: 'A parameter skeleton (no AWS call is made)', code: `aws sqs create-queue --generate-cli-skeleton`, run: { id: 'cs-cli-skeleton', env: 'bash' } },
    { type: 'table', caption: 'Exit codes and the errors you will meet', head: ['Exit code or message', 'Meaning', 'What to do'], rows: [
      ['0', 'Success', 'Carry on'],
      ['1 or 2 (from `aws s3` commands)', 'Some transfers failed (1) or files were skipped (2)', 'Read the lines above; rerun `aws s3 sync`'],
      ['252', 'The CLI could not parse the command: unknown option, bad syntax or bad value', 'Check spelling with `aws <service> <command> help`; nothing reached AWS'],
      ['253', 'Environment or configuration problem, for example "Unable to locate credentials"', '`aws login --profile kl-dev`, or set `AWS_PROFILE`'],
      ['254', 'AWS answered with an error (not found, access denied, validation)', 'Read the error code in the message'],
      ['255', 'Any other failure, including a waiter that gave up', 'Rerun with `--debug` to see each step'],
      ['`ExpiredToken` ("The provided token has expired")', 'The login or role session ended, or old keys in `~/.aws/credentials` win over the login', '`aws configure list` must show the type `login`; remove old keys, then `aws login --profile kl-dev`'],
      ['`AccessDenied`, `UnauthorizedOperation`', 'IAM said no; the message names the action and often the policy type', '{{lesson:m02-l5}}; decode EC2 messages with `aws sts decode-authorization-message`'],
      ['`RequestTimeTooSkewed`, `SignatureDoesNotMatch`', 'The WSL clock drifted after sleep, or a bad secret', '`sudo hwclock -s` in WSL ({{lesson:m01-l3}})'],
      ['"Could not connect to the endpoint URL"', 'A typo in the Region, a Region not enabled, or AWS Emulator not running', 'Check `--region` and `aws account get-region-opt-status`']
    ] },
    { type: 'code', lang: 'bash', caption: 'Exit codes: a wrong option, a missing resource, no credentials, and a quiet check', code: `aws sqs get-queue-url --name kl-cli-demo-q; echo "exit status $?"
aws sqs get-queue-url --queue-name kl-missing-q; echo "exit status $?"
AWS_SHARED_CREDENTIALS_FILE=/dev/null AWS_CONFIG_FILE=/dev/null aws sts get-caller-identity; echo "exit status $?"
aws s3api head-bucket --bucket kl-cli-demo-x7k2 --output off && echo "kl-cli-demo-x7k2 exists"`,
      run: { id: 'cs-cli-exit', env: 'emulator', transcript: true } },
    { type: 'callout', kind: 'tip', title: 'Script habits from every lab', md: `1. Start with \`#!/usr/bin/env bash\`, \`set -euo pipefail\` and \`REGION="\${AWS_REGION:-ap-south-1}"\`; never put account IDs or secrets in the file.
2. Capture values with \`--query … --output text\` and quote every variable (\`"$VPC_ID"\`).
3. Make creates idempotent: describe first (\`… --output off 2>/dev/null || create\`), so a script can run twice.
4. Wait with a waiter, never a fixed \`sleep\`; control-plane changes are eventually consistent ({{lesson:m01-l3}}).
5. Tag at creation with \`project\`, \`lab\`, \`owner\` and \`expires\`.
6. Pass secrets and long JSON through files or variables, not typed on the command line.
7. Clean up newest first in \`cleanup.sh\`, finding resources by name and tag, and end with the sweep.` },
    { type: 'table', caption: 'The sweep: labs/tools/sweep.sh', head: ['Run', 'Checks'], rows: [
      ['`./sweep.sh` (from `labs/tools`) or `../tools/sweep.sh` (from a lab folder)', 'ap-south-1, ap-south-2 and us-east-1, plus global services (Route 53, CloudFront, CloudFront WAF, Global Accelerator, dashboards and buckets named `kl-*`)'],
      ['`REGIONS="ap-south-1" ./sweep.sh`', 'Only the Regions you list'],
      ['`VERBOSE=1 ./sweep.sh`', 'Also prints an `ok` line for every check that found nothing'],
      ['Exit status 0 / 1', '0: nothing billable found; 1: something remains. `FAIL` lines name it, `WARN` lines are checks that could not run and never count as a pass, `SKIP` is a Region not enabled']
    ] },
    `What each line costs and how to delete it is on the [never-leave-running page](#/reference/page/never-leave-running). This sheet cleans up the way every lab does: newest first, found by name, then the sweep.`,
    { type: 'code', lang: 'bash', caption: 'Clean up what this sheet created, then sweep (run from labs/tools)', code: `KEY=$(aws kms describe-key --key-id alias/kl-cli-demo --query KeyMetadata.KeyId --output text)
aws kms delete-alias --alias-name alias/kl-cli-demo
aws kms schedule-key-deletion --key-id "$KEY" --pending-window-in-days 7 --query KeyState --output text
aws sns delete-topic --topic-arn "$(aws sns list-topics --query 'Topics[?ends_with(TopicArn, \`":kl-cli-demo-topic"\`)].TopicArn | [0]' --output text)"
aws sqs delete-queue --queue-url "$(aws sqs get-queue-url --queue-name kl-cli-demo-q --query QueueUrl --output text)"
aws s3 rm s3://kl-cli-demo-x7k2 --recursive --only-show-errors
aws s3api delete-bucket --bucket kl-cli-demo-x7k2
aws dynamodb delete-table --table-name kl-cli-demo --query TableDescription.TableStatus --output text
VPC_ID=$(aws ec2 describe-vpcs --filters Name=tag:Name,Values=kl-vpc --query 'Vpcs[0].VpcId' --output text)
for s in $(aws ec2 describe-subnets --filters Name=vpc-id,Values="$VPC_ID" --query 'Subnets[].SubnetId' --output text); do aws ec2 delete-subnet --subnet-id "$s"; done
aws ec2 delete-vpc --vpc-id "$VPC_ID"
REGIONS="ap-south-1" ./sweep.sh`,
      run: { id: 'cs-cli-sweep', env: 'emulator', transcript: true, cwd: 'labs/tools', timeout: 300, normalize: [['\\b\\d{2}:\\d{2} UTC\\b', '<hh:mm> UTC']] } }
  ]
});
