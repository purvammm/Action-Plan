#!/usr/bin/env bash
# shellcheck disable=SC2016  # JMESPath literals in --query use backticks inside single quotes, on purpose
# sweep.sh: find billable or easily forgotten resources left behind by the KiranaLoop labs.
#
#   ./sweep.sh                         checks ap-south-1, ap-south-2 and us-east-1
#   REGIONS="ap-south-1" ./sweep.sh    checks only the Regions you list
#
# What it checks, in every Region: resources tagged project=kiranaloop (except those tagged
# keep=true, such as the Module 1 trail bucket, and those already deleted or on their way out),
# NAT gateways, Elastic IPs, other public IPv4 addresses, EC2 instances, unattached EBS volumes,
# your EBS snapshots, load balancers, interface and Gateway Load Balancer endpoints, Route 53 VPC
# Resolver endpoints, RDS instances, clusters and manual snapshots, ElastiCache clusters and
# serverless caches, EKS clusters, transit gateway attachments, Site-to-Site VPN connections,
# Kinesis data streams, EventBridge archives, enabled customer managed KMS keys, Secrets Manager
# secrets, regional WAF web ACLs, GuardDuty, Inspector, Macie, Security Hub CSPM, the unified
# Security Hub, AWS Config recorders, rules and conformance packs, ECS clusters, services and
# running tasks, ECR repositories named kl-*, Lambda provisioned concurrency, CloudWatch alarms
# named kl-*, DynamoDB tables in provisioned mode, and CloudWatch log groups without a retention
# period (WARN only).
# Once (global): Route 53 hosted zones, CloudFront distributions, CloudFront WAF web ACLs,
# CloudWatch dashboards named kl-*, Global Accelerator accelerators (their API lives in
# us-west-2) and S3 buckets whose names start with kl- (except those tagged keep=true).
#
# Output: one line per finding (FAIL), per clean check (ok) and per check that could not run
# (WARN, for example AccessDenied, "not available in this Region" or HTTP 501 from AWS Emulator).
# A WARN is never counted as a pass: the summary lists how many checks did not run.
# Exit status: 0 when nothing billable was found, 1 when something remains.
set -euo pipefail

REGIONS="${REGIONS:-ap-south-1 ap-south-2 us-east-1}"
VERBOSE="${VERBOSE:-0}"          # VERBOSE=1 also prints the checks that found nothing
found=0
warned=0
checked=0

line() { printf '%-5s %-11s %-30s %s\n' "$1" "$2" "$3" "$4"; }
ok()   { checked=$((checked + 1)); if [ "$VERBOSE" = "1" ]; then line "ok" "$1" "$2" "-"; fi; }
fail() { found=$((found + 1)); line "FAIL" "$1" "$2" "$3"; }
warn() { warned=$((warned + 1)); line "WARN" "$1" "$2" "could not check: $3"; }

# Turn an AWS CLI error into a short reason (the CLI starts its error text with an empty line).
reason() {
  local text=$1
  case "$text" in
    *NotImplemented*|*"501"*) echo "not implemented here (HTTP 501)" ;;
    *AccessDenied*|*UnauthorizedOperation*|*AuthFailure*|*"not authorized"*) echo "access denied" ;;
    *"Could not connect"*|*"not available"*|*"not supported"*|*UnknownEndpoint*) echo "not available in this Region" ;;
    *OptInRequired*|*SubscriptionRequired*) echo "service not enabled for this account" ;;
    *) printf '%s\n' "$text" | sed -e '/^[[:space:]]*$/d' -e 's/^aws: \[ERROR\]: //' | head -n 1 | cut -c1-80 ;;
  esac
}

# check REGION LABEL aws-arguments...   (the --query must return one row per resource)
# REGION "global" calls the API in us-east-1; "global:us-west-2" calls it in us-west-2 and still prints "global".
check() {
  local region=$1 label=$2 api_region=$1 out rc=0
  shift 2
  case "$region" in
    global) api_region=us-east-1 ;;
    global:*) api_region=${region#global:}; region=global ;;
  esac
  out=$(aws --region "$api_region" "$@" --output text 2>&1) || rc=$?
  if [ "$rc" -ne 0 ]; then warn "$region" "$label" "$(reason "$out")"; return 0; fi
  out=$(printf '%s\n' "$out" | sed -e '/^None$/d' -e '/^[[:space:]]*$/d' | tr '\t' ' ')
  if [ -z "$out" ]; then ok "$region" "$label"; return 0; fi
  while IFS= read -r item; do fail "$region" "$label" "$item"; done <<<"$out"
}

region_enabled() {
  local status
  status=$(aws ec2 describe-regions --region us-east-1 --all-regions --region-names "$1" \
    --query 'Regions[0].OptInStatus' --output text 2>/dev/null) || return 0
  [ "$status" != "not-opted-in" ]
}

# Tagged resources, except those tagged keep=true and those already deleted or on their way out:
# terminated instances, KMS keys pending deletion, secrets scheduled for deletion, NAT gateways and
# VPC endpoints that are deleting or deleted (a deleted NAT gateway stays visible, tags and all, for
# about an hour), and ECS clusters, services and task definitions that were deleted (they can stay
# visible as INACTIVE). The service checks below cover the live ones.
tagged() {
  local region=$1 out rc=0 arn n=0 rest cluster
  out=$(aws --region "$region" resourcegroupstaggingapi get-resources --tag-filters Key=project,Values=kiranaloop \
    --query 'ResourceTagMappingList[?length(Tags[?Key==`"keep"` && Value==`"true"`])==`0`].[ResourceARN]' --output text 2>&1) || rc=$?
  if [ "$rc" -ne 0 ]; then warn "$region" "Tagged project=kiranaloop" "$(reason "$out")"; return 0; fi
  for arn in $out; do
    [ "$arn" = "None" ] && continue
    case "$arn" in
      arn:aws:kms:*:key/*)
        [ "$(aws --region "$region" kms describe-key --key-id "$arn" --query KeyMetadata.KeyState --output text 2>/dev/null)" = "PendingDeletion" ] && continue ;;
      arn:aws:ec2:*:instance/*)
        case "$(aws --region "$region" ec2 describe-instances --instance-ids "${arn##*/}" --query 'Reservations[0].Instances[0].State.Name' --output text 2>/dev/null)" in
          terminated|shutting-down|None|"") continue ;;   # gone, or no longer found (the EC2 check covers live ones)
        esac ;;
      arn:aws:ec2:*:natgateway/*)
        case "$(aws --region "$region" ec2 describe-nat-gateways --nat-gateway-ids "${arn##*/}" --query 'NatGateways[0].State' --output text 2>/dev/null)" in
          deleting|deleted|failed|None|"") continue ;;    # the NAT gateway check covers pending and available ones
        esac ;;
      arn:aws:ec2:*:vpc-endpoint/*)
        case "$(aws --region "$region" ec2 describe-vpc-endpoints --vpc-endpoint-ids "${arn##*/}" --query 'VpcEndpoints[0].State' --output text 2>/dev/null | tr '[:upper:]' '[:lower:]')" in
          deleting|deleted|none|"") continue ;;
        esac ;;
      arn:aws:ecs:*:cluster/*)
        case "$(aws --region "$region" ecs describe-clusters --clusters "$arn" --query 'clusters[0].status' --output text 2>/dev/null)" in
          INACTIVE|None|"") continue ;;
        esac ;;
      arn:aws:ecs:*:service/*/*)
        rest=${arn#*:service/}; cluster=${rest%%/*}
        case "$(aws --region "$region" ecs describe-services --cluster "$cluster" --services "$arn" --query 'services[0].status' --output text 2>/dev/null)" in
          DRAINING|INACTIVE|None|"") continue ;;
        esac ;;
      arn:aws:ecs:*:task-definition/*)
        [ "$(aws --region "$region" ecs describe-task-definition --task-definition "$arn" --query taskDefinition.status --output text 2>/dev/null)" = "DELETE_IN_PROGRESS" ] && continue ;;
      arn:aws:secretsmanager:*)
        [ "$(aws --region "$region" secretsmanager describe-secret --secret-id "$arn" --query DeletedDate --output text 2>/dev/null)" != "None" ] && continue ;;
    esac
    fail "$region" "Tagged project=kiranaloop" "$arn"; n=$((n + 1))
  done
  if [ "$n" -eq 0 ]; then ok "$region" "Tagged project=kiranaloop"; fi
}

kms_keys() {
  local region=$1 keys rc=0 key state manager n=0
  keys=$(aws --region "$region" kms list-keys --query 'Keys[].[KeyId]' --output text 2>&1) || rc=$?
  if [ "$rc" -ne 0 ]; then warn "$region" "KMS customer managed keys" "$(reason "$keys")"; return 0; fi
  for key in $keys; do
    read -r manager state < <(aws --region "$region" kms describe-key --key-id "$key" \
      --query 'KeyMetadata.[KeyManager,KeyState]' --output text 2>/dev/null || echo "? ?")
    if [ "$manager" = "CUSTOMER" ] && [ "$state" = "Enabled" ]; then
      fail "$region" "KMS customer managed keys" "$key Enabled"; n=$((n + 1))
    fi
  done
  if [ "$n" -eq 0 ]; then ok "$region" "KMS customer managed keys"; fi
}

# ECS clusters and services, tagged or not: a service keeps starting tasks to reach its desired count,
# and a cluster is easily forgotten. Deleted ones can stay visible as INACTIVE, so only live ones count.
ecs_resources() {
  local region=$1 clusters rc=0 label c status services s row name desired tasks nc=0 ns=0 nt=0 svc_problem=""
  clusters=$(aws --region "$region" ecs list-clusters --query 'clusterArns[].[@]' --output text 2>&1) || rc=$?
  if [ "$rc" -ne 0 ]; then
    for label in "ECS clusters" "ECS services" "ECS running tasks"; do warn "$region" "$label" "$(reason "$clusters")"; done
    return 0
  fi
  for c in $clusters; do
    [ "$c" = "None" ] && continue
    status=$(aws --region "$region" ecs describe-clusters --clusters "$c" --query 'clusters[0].status' --output text 2>/dev/null || echo "?")
    if [ "$status" = "INACTIVE" ]; then continue; fi
    fail "$region" "ECS clusters" "${c##*/}"; nc=$((nc + 1))
    rc=0
    services=$(aws --region "$region" ecs list-services --cluster "$c" --query 'serviceArns[].[@]' --output text 2>&1) || rc=$?
    if [ "$rc" -ne 0 ]; then svc_problem=$(reason "$services"); services=""; fi
    for s in $services; do
      [ "$s" = "None" ] && continue
      row=$(aws --region "$region" ecs describe-services --cluster "$c" --services "$s" \
        --query 'services[?status==`"ACTIVE"`].[serviceName,desiredCount]' --output text 2>/dev/null || true)
      if [ -n "$row" ] && [ "$row" != "None" ]; then
        name=${row%%[[:space:]]*}; desired=${row##*[[:space:]]}
        fail "$region" "ECS services" "${c##*/}/$name desired $desired"; ns=$((ns + 1))
      fi
    done
    tasks=$(aws --region "$region" ecs list-tasks --cluster "$c" --desired-status RUNNING \
      --query 'length(taskArns)' --output text 2>/dev/null || echo 0)
    if [ "${tasks:-0}" != "0" ]; then fail "$region" "ECS running tasks" "${c##*/}: $tasks task(s)"; nt=$((nt + 1)); fi
  done
  if [ "$nc" -eq 0 ]; then ok "$region" "ECS clusters"; fi
  if [ -n "$svc_problem" ]; then warn "$region" "ECS services" "$svc_problem"; elif [ "$ns" -eq 0 ]; then ok "$region" "ECS services"; fi
  if [ "$nt" -eq 0 ]; then ok "$region" "ECS running tasks"; fi
}

# Provisioned concurrency bills for every hour it is configured, used or not. AWS lists it per
# function, so this asks once for each function in the Region.
lambda_provisioned() {
  local region=$1 fns rc=0 fn out arn count n=0 problem=""
  fns=$(aws --region "$region" lambda list-functions --query 'Functions[].[FunctionName]' --output text 2>&1) || rc=$?
  if [ "$rc" -ne 0 ]; then warn "$region" "Lambda provisioned concurrency" "$(reason "$fns")"; return 0; fi
  for fn in $fns; do
    [ "$fn" = "None" ] && continue
    rc=0
    out=$(aws --region "$region" lambda list-provisioned-concurrency-configs --function-name "$fn" \
      --query 'ProvisionedConcurrencyConfigs[].[FunctionArn,RequestedProvisionedConcurrentExecutions]' --output text 2>&1) || rc=$?
    if [ "$rc" -ne 0 ]; then
      case "$out" in *ResourceNotFound*) continue ;; esac   # deleted since the list was read
      problem=$(reason "$out"); continue
    fi
    while read -r arn count; do
      if [ -z "$arn" ] || [ "$arn" = "None" ]; then continue; fi
      fail "$region" "Lambda provisioned concurrency" "${arn##*:function:} $count"; n=$((n + 1))
    done <<<"$out"
  done
  if [ -n "$problem" ]; then warn "$region" "Lambda provisioned concurrency" "$problem"; elif [ "$n" -eq 0 ]; then ok "$region" "Lambda provisioned concurrency"; fi
}

dynamodb_provisioned() {
  local region=$1 tables rc=0 t mode n=0
  tables=$(aws --region "$region" dynamodb list-tables --query 'TableNames[].[@]' --output text 2>&1) || rc=$?
  if [ "$rc" -ne 0 ]; then warn "$region" "DynamoDB provisioned tables" "$(reason "$tables")"; return 0; fi
  for t in $tables; do
    [ "$t" = "None" ] && continue
    mode=$(aws --region "$region" dynamodb describe-table --table-name "$t" \
      --query 'Table.BillingModeSummary.BillingMode' --output text 2>/dev/null || echo "?")
    if [ "$mode" = "PROVISIONED" ] || [ "$mode" = "None" ]; then
      fail "$region" "DynamoDB provisioned tables" "$t"; n=$((n + 1))
    fi
  done
  if [ "$n" -eq 0 ]; then ok "$region" "DynamoDB provisioned tables"; fi
}

# A service that reports "not enabled" with an error counts as clean.
enabled_service() {
  local region=$1 label=$2 notenabled=$3 out rc=0
  shift 3
  out=$(aws --region "$region" "$@" --output text 2>&1) || rc=$?
  if [ "$rc" -ne 0 ]; then
    if grep -qiE "$notenabled" <<< "$out"; then ok "$region" "$label"; else warn "$region" "$label" "$(reason "$out")"; fi
    return 0
  fi
  out=$(printf '%s\n' "$out" | sed -e '/^None$/d' -e '/^[[:space:]]*$/d' -e '/^DISABLED$/d' -e '/^PAUSED$/d')
  if [ -z "$out" ]; then ok "$region" "$label"; else fail "$region" "$label" "$(printf '%s' "$out" | head -n 1)"; fi
}

log_groups_without_retention() {
  local region=$1 out rc=0
  out=$(aws --region "$region" logs describe-log-groups \
    --query 'logGroups[?retentionInDays==null].[logGroupName]' --output text 2>&1) || rc=$?
  if [ "$rc" -ne 0 ]; then warn "$region" "Log groups without retention" "$(reason "$out")"; return 0; fi
  out=$(printf '%s\n' "$out" | sed -e '/^None$/d' -e '/^[[:space:]]*$/d')
  if [ -z "$out" ]; then ok "$region" "Log groups without retention"; return 0; fi
  while IFS= read -r g; do
    warned=$((warned + 1)); line "WARN" "$region" "Log groups without retention" "$g (set a retention period or delete it)"
  done <<<"$out"
}

sweep_region() {
  local r=$1
  tagged "$r"
  check "$r" "NAT gateways" ec2 describe-nat-gateways --filter Name=state,Values=pending,available \
    --query 'NatGateways[].[NatGatewayId,State]'
  check "$r" "Elastic IP addresses" ec2 describe-addresses --query 'Addresses[].[PublicIp,AllocationId]'
  check "$r" "Other public IPv4 addresses" ec2 describe-network-interfaces \
    --query 'NetworkInterfaces[?Association.PublicIp!=null && Association.AllocationId==null].[NetworkInterfaceId,Association.PublicIp]'
  check "$r" "EC2 instances" ec2 describe-instances --filters Name=instance-state-name,Values=pending,running,stopping,stopped \
    --query 'Reservations[].Instances[].[InstanceId,State.Name,InstanceType]'
  check "$r" "Unattached EBS volumes" ec2 describe-volumes --filters Name=status,Values=available --query 'Volumes[].[VolumeId,Size]'
  check "$r" "EBS snapshots (yours)" ec2 describe-snapshots --owner-ids self --query 'Snapshots[].[SnapshotId,VolumeSize]'
  check "$r" "Load balancers" elbv2 describe-load-balancers --query 'LoadBalancers[].[LoadBalancerName,Type]'
  check "$r" "Interface and GWLB endpoints" ec2 describe-vpc-endpoints \
    --filters Name=vpc-endpoint-type,Values=Interface,GatewayLoadBalancer \
    --query 'VpcEndpoints[?State!=`deleted` && State!=`deleting`].[VpcEndpointId,ServiceName]'
  # Each inbound or outbound endpoint bills per IP address (network interface) per hour.
  check "$r" "Route 53 VPC Resolver endpoints" route53resolver list-resolver-endpoints \
    --query 'ResolverEndpoints[?Status!=`"DELETING"`].[Id,Direction,Status]'
  check "$r" "RDS DB instances" rds describe-db-instances --query 'DBInstances[].[DBInstanceIdentifier,DBInstanceStatus]'
  check "$r" "RDS and Aurora clusters" rds describe-db-clusters --query 'DBClusters[].[DBClusterIdentifier,Status]'
  # Manual snapshots outlive their database and bill per GB-month until you delete them.
  check "$r" "RDS manual snapshots" rds describe-db-snapshots --snapshot-type manual --query 'DBSnapshots[].[DBSnapshotIdentifier,AllocatedStorage]'
  check "$r" "Aurora manual cluster snapshots" rds describe-db-cluster-snapshots --snapshot-type manual --query 'DBClusterSnapshots[].[DBClusterSnapshotIdentifier,AllocatedStorage]'
  check "$r" "ElastiCache clusters" elasticache describe-cache-clusters --query 'CacheClusters[].[CacheClusterId,CacheNodeType]'
  check "$r" "ElastiCache serverless caches" elasticache describe-serverless-caches --query 'ServerlessCaches[].[ServerlessCacheName,Status]'
  check "$r" "EKS clusters" eks list-clusters --query 'clusters[].[@]'
  check "$r" "Transit gateway attachments" ec2 describe-transit-gateway-attachments \
    --filters Name=state,Values=pendingAcceptance,pending,available,modifying \
    --query 'TransitGatewayAttachments[].[TransitGatewayAttachmentId,ResourceType]'
  check "$r" "Site-to-Site VPN connections" ec2 describe-vpn-connections --filters Name=state,Values=pending,available \
    --query 'VpnConnections[].[VpnConnectionId,State]'
  check "$r" "Kinesis data streams" kinesis list-streams --query 'StreamNames[].[@]'
  # Archives cannot be tagged, so the tag search never finds them; they bill for the events they keep.
  check "$r" "EventBridge archives" events list-archives --query 'Archives[].[ArchiveName,State]'
  kms_keys "$r"
  check "$r" "Secrets Manager secrets" secretsmanager list-secrets --query 'SecretList[].[Name]'
  check "$r" "WAF web ACLs (regional)" wafv2 list-web-acls --scope REGIONAL --query 'WebACLs[].[Name]'
  check "$r" "GuardDuty detectors" guardduty list-detectors --query 'DetectorIds[].[@]'
  enabled_service "$r" "Inspector" "not enabled|ResourceNotFound" inspector2 batch-get-account-status --query 'accounts[0].state.status'
  enabled_service "$r" "Macie" "not enabled|Macie is not enabled|AccessDenied.*Macie" macie2 get-macie-session --query 'status'
  enabled_service "$r" "Security Hub CSPM" "not subscribed|InvalidAccessException" securityhub describe-hub --query 'HubArn'
  # The unified Security Hub is a separate service with its own API (DescribeSecurityHubV2).
  enabled_service "$r" "Security Hub" "not subscribed|ResourceNotFound" securityhub describe-security-hub-v2 --query 'HubV2Arn'
  check "$r" "AWS Config recorders" configservice describe-configuration-recorder-status \
    --query 'ConfigurationRecordersStatus[?recording].[name]'
  # Config bills each rule evaluation and each conformance pack evaluation, recorder or not.
  check "$r" "AWS Config rules" configservice describe-config-rules \
    --query 'ConfigRules[?ConfigRuleState!=`"DELETING"` && ConfigRuleState!=`"DELETING_RESULTS"`].[ConfigRuleName,ConfigRuleState]'
  check "$r" "AWS Config conformance packs" configservice describe-conformance-packs --query 'ConformancePackDetails[].[ConformancePackName]'
  ecs_resources "$r"
  # Repositories bill for the images they store; the tag search does not always find them.
  check "$r" "ECR repositories named kl-*" ecr describe-repositories --query 'repositories[?starts_with(repositoryName, `"kl-"`)].[repositoryName]'
  lambda_provisioned "$r"
  # Alarms bill for every hour they exist (metric and composite alarms).
  check "$r" "CloudWatch alarms named kl-*" cloudwatch describe-alarms --alarm-name-prefix kl- --alarm-types MetricAlarm CompositeAlarm \
    --query '[MetricAlarms, CompositeAlarms][].[AlarmName]'
  dynamodb_provisioned "$r"
  log_groups_without_retention "$r"
}

kl_buckets() {
  local out rc=0 b keep n=0
  out=$(aws --region us-east-1 s3api list-buckets --query 'Buckets[?starts_with(Name, `"kl-"`)].[Name]' --output text 2>&1) || rc=$?
  if [ "$rc" -ne 0 ]; then warn "global" "S3 buckets named kl-*" "$(reason "$out")"; return 0; fi
  for b in $out; do
    [ "$b" = "None" ] && continue
    keep=$(aws --region us-east-1 s3api get-bucket-tagging --bucket "$b" \
      --query 'TagSet[?Key==`"keep"`].Value | [0]' --output text 2>/dev/null || echo None)
    if [ "$keep" = "true" ]; then continue; fi
    fail "global" "S3 buckets named kl-*" "$b"; n=$((n + 1))
  done
  if [ "$n" -eq 0 ]; then ok "global" "S3 buckets named kl-*"; fi
}

sweep_global() {
  check "global" "Route 53 hosted zones" route53 list-hosted-zones --query 'HostedZones[].[Name,Config.PrivateZone]'
  check "global" "CloudFront distributions" cloudfront list-distributions --query 'DistributionList.Items[].[Id,DomainName]'
  check "global" "WAF web ACLs (CloudFront)" wafv2 list-web-acls --scope CLOUDFRONT --query 'WebACLs[].[Name]'
  # Dashboards are global (one list in every Region); each beyond the free three bills by the hour.
  check "global" "CloudWatch dashboards named kl-*" cloudwatch list-dashboards --dashboard-name-prefix kl- --query 'DashboardEntries[].[DashboardName]'
  # An accelerator bills by the hour until it is deleted, even when disabled.
  check "global:us-west-2" "Global Accelerator accelerators" globalaccelerator list-accelerators --query 'Accelerators[].[Name,Status]'
  kl_buckets
}

printf 'KiranaLoop sweep: %s, Regions: %s\n' "$(date -u '+%Y-%m-%d %H:%M UTC')" "$REGIONS"
line "STATE" "REGION" "CHECK" "RESOURCE"
skipped=""
for region in $REGIONS; do
  if region_enabled "$region"; then sweep_region "$region"; else skipped="$skipped $region"; line "SKIP" "$region" "Region not enabled" "-"; fi
done
sweep_global

echo
if [ -n "$skipped" ]; then echo "Skipped (not enabled):$skipped"; fi
if [ "$found" -gt 0 ]; then
  echo "FAIL: $found billable or forgotten resource(s) remain. Delete them (or run the lab's cleanup.sh) and sweep again."
  exit 1
fi
if [ "$warned" -gt 0 ]; then
  echo "PASS with $warned WARN line(s): nothing billable found in $checked checks; the WARN lines were not checked or need a decision."
else
  echo "PASS: nothing billable found in $checked checks."
fi
