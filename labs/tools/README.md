# Lab tools

Shared helpers for every KiranaLoop lab. Run them from WSL 2 (Ubuntu) with AWS CLI v2 and `jq` installed.

| File | What it does |
| --- | --- |
| `sweep.sh` | Lists billable or easily forgotten resources in ap-south-1, ap-south-2 and us-east-1 and exits non-zero if anything billable remains. Every lab's `cleanup.sh` ends by running it. |
| `emulator-env.sh` | `source` it to point the current shell at AWS Emulator (https://127.0.0.1:9297) instead of your AWS account. |
| `cdk-java-template/` | The pinned AWS CDK for Java template (aws-cdk-lib 2.279.0, constructs 10.8.1, cdk-nag 3.1.0) that the labs' `base-cdk/` apps start from. |

## sweep.sh

```bash
cd labs/tools
./sweep.sh                         # all three Regions
REGIONS="ap-south-1" ./sweep.sh    # only the Regions you list
VERBOSE=1 ./sweep.sh               # also print the checks that found nothing
```

It checks resources tagged `project=kiranaloop` through the Resource Groups Tagging API, then the things that cost money (or keep running) while they exist even when nobody tagged them: NAT gateways, Elastic IPs and other public IPv4 addresses, EC2 instances, unattached EBS volumes and your snapshots, load balancers, interface endpoints, Route 53 VPC Resolver endpoints, RDS and its manual snapshots, ElastiCache, EKS, transit gateway attachments, VPN connections, Kinesis streams, EventBridge archives, enabled customer managed KMS keys, Secrets Manager secrets, WAF web ACLs, GuardDuty, Inspector, Macie, Security Hub CSPM, the unified Security Hub, AWS Config recorders, rules and conformance packs, ECS clusters, services and running tasks, ECR repositories named `kl-*`, Lambda provisioned concurrency, CloudWatch alarms named `kl-*`, provisioned DynamoDB tables, and once for the account Route 53 hosted zones, CloudFront distributions, CloudWatch dashboards named `kl-*`, Global Accelerator accelerators (through their API in us-west-2) and S3 buckets named `kl-*`. Log groups without a retention period are reported as WARN.

The tag check leaves out what is already deleted or on its way out but can stay visible for a while: terminated instances, KMS keys pending deletion, secrets scheduled for deletion, NAT gateways and VPC endpoints that are deleting or deleted (a deleted NAT gateway stays visible, with its tags, for about an hour), and ECS clusters, services and task definitions that were deleted. The service checks report the live ones.

Lines start with `FAIL` (something billable or forgotten remains), `WARN` (a check could not run, for example AccessDenied, a service not available in that Region, or HTTP 501 from AWS Emulator; never counted as a pass) or `SKIP` (a Region that is not enabled for your account, such as ap-south-2 before you opt in).

Resources you deliberately keep between labs, such as the Module 1 CloudTrail bucket and the `kl-budget-alerts` topic, carry the tag `keep=true` and are not reported by the tag check. They are still reported by the service-specific checks if they cost money by the hour.

The sweep only reports. It never deletes anything: each lab's `cleanup.sh` does that, newest resources first.

## emulator-env.sh

```bash
aws-emulator                          # terminal 1: start AWS Emulator (Ctrl+C stops it and deletes everything in it)
source labs/tools/emulator-env.sh     # terminal 2: point this shell at it
aws sts get-caller-identity           # Account 000000000000 = the emulator
```

The script follows the AWS Emulator User Guide: it sets `AWS_ENDPOINT_URL`, the emulator's credentials, config and CA bundle files from `~/.aws/emulator/9297/`, turns off host prefix injection and instance metadata lookups, and unsets any real credentials in the environment. Open a new terminal to work with your real account again.
