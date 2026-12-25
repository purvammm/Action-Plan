#!/usr/bin/env bash
# verify.sh: checks the Module 3 VPC. One PASS, FAIL or SKIP line per check; exits 1 on any FAIL.
#   SKIP_INSTANCE_CHECKS=1  skip the checks that need a booted instance (Session Manager, S3 listing)
#   SKIP_REACHABILITY=1     skip Reachability Analyzer (each analysis is billed)
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
BUCKET="kl-m03-$ACCOUNT_ID"
fails=0
pass() { printf 'PASS  %s\n' "$1"; }
fail() { printf 'FAIL  %s\n' "$1"; fails=$((fails + 1)); }
skip() { printf 'SKIP  %s\n' "$1"; }
q() { aws ec2 "$@" --output text; }

VPC_ID=$(q describe-vpcs --filters Name=tag:Name,Values=kl-vpc Name=tag:lab,Values=m03 --query 'Vpcs[0].VpcId')
if [ "$VPC_ID" = "None" ]; then fail "kl-vpc not found (run solution/build-vpc.sh)"; echo "1 check(s) failed."; exit 1; fi
[ "$(q describe-vpcs --vpc-ids "$VPC_ID" --query 'Vpcs[0].CidrBlock')" = "10.20.0.0/16" ] && pass "kl-vpc is 10.20.0.0/16" || fail "kl-vpc CIDR is not 10.20.0.0/16"
[ "$(q describe-vpc-attribute --vpc-id "$VPC_ID" --attribute enableDnsHostnames --query 'EnableDnsHostnames.Value')" = "True" ] \
  && pass "DNS hostnames enabled (needed for private DNS on interface endpoints)" || fail "DNS hostnames are off"
SUBNETS=$(q describe-subnets --filters "Name=vpc-id,Values=$VPC_ID" --query 'sort_by(Subnets,&CidrBlock)[].[CidrBlock,AvailabilityZone]' | tr '\t\n' ' ')
EXPECTED="10.20.0.0/24 ap-south-1a 10.20.1.0/24 ap-south-1b 10.20.10.0/24 ap-south-1a 10.20.11.0/24 ap-south-1b 10.20.20.0/24 ap-south-1a 10.20.21.0/24 ap-south-1b "
[ "$SUBNETS" = "$EXPECTED" ] && pass "six subnets: public, private and isolated in two AZs" || fail "subnets differ from the plan: $SUBNETS"

rtb() { q describe-route-tables --filters "Name=vpc-id,Values=$VPC_ID" "Name=tag:Name,Values=$1" --query 'RouteTables[0].RouteTableId'; }
RTB_PUB=$(rtb kl-rtb-public); RTB_APP=$(rtb kl-rtb-private); RTB_DATA=$(rtb kl-rtb-isolated)
[ "$(q describe-route-tables --route-table-ids "$RTB_PUB" --query 'RouteTables[0].Routes[?DestinationCidrBlock==`0.0.0.0/0`].GatewayId | [0]')" != "None" ] \
  && pass "public route table sends 0.0.0.0/0 to the internet gateway" || fail "public route table has no default route"
S3_PL=$(q describe-prefix-lists --filters "Name=prefix-list-name,Values=com.amazonaws.$REGION.s3" --query 'PrefixLists[0].PrefixListId')
APP_ROUTES=$(q describe-route-tables --route-table-ids "$RTB_APP" --query 'RouteTables[0].Routes[].[DestinationCidrBlock || DestinationPrefixListId, GatewayId || NatGatewayId]' | tr '\t\n' ' ')
case "$APP_ROUTES" in *"$S3_PL vpce-"*) pass "private route table: $S3_PL (S3) -> gateway endpoint" ;; *) fail "private route table has no S3 endpoint route: $APP_ROUTES" ;; esac
case "$APP_ROUTES" in *"0.0.0.0/0"*) fail "private route table has a default route: $APP_ROUTES" ;; *) pass "private route table has no internet route" ;; esac
[ "$(q describe-route-tables --route-table-ids "$RTB_DATA" --query 'length(RouteTables[0].Routes)')" = "1" ] \
  && pass "isolated route table has only the local route" || fail "isolated route table has more than the local route"
[ "$(q describe-nat-gateways --filter "Name=vpc-id,Values=$VPC_ID" Name=state,Values=pending,available --query 'length(NatGateways)')" = "0" ] \
  && pass "no NAT gateway in kl-vpc" || fail "a NAT gateway exists in kl-vpc"

sgid() { q describe-security-groups --filters "Name=vpc-id,Values=$VPC_ID" "Name=group-name,Values=$1" --query 'SecurityGroups[0].GroupId'; }
ALB_SG=$(sgid kl-alb-sg); APP_SG=$(sgid kl-app-sg)
APP_IN=$(q describe-security-group-rules --filters "Name=group-id,Values=$APP_SG" --query 'SecurityGroupRules[?IsEgress==`false`].[FromPort,ReferencedGroupInfo.GroupId || CidrIpv4]' | tr '\t\n' ' ')
[ "$APP_IN" = "8080 $ALB_SG " ] && pass "kl-app-sg accepts only 8080 from kl-alb-sg" || fail "kl-app-sg inbound rules: $APP_IN"
for svc in ssm ssmmessages; do
  read -r state dns <<<"$(q describe-vpc-endpoints --filters "Name=vpc-id,Values=$VPC_ID" "Name=service-name,Values=com.amazonaws.$REGION.$svc" \
    --query 'VpcEndpoints[0].[State,PrivateDnsEnabled]')"
  [ "$state" = "available" ] && [ "$dns" = "True" ] && pass "interface endpoint $svc is available with private DNS" || fail "interface endpoint $svc: state $state, private DNS $dns"
done

read -r INSTANCE_ID PUBLIC_IP SUBNET ENI <<<"$(q describe-instances --filters Name=tag:Name,Values=kl-m03-app Name=instance-state-name,Values=running \
  --query 'Reservations[0].Instances[0].[InstanceId,PublicIpAddress,SubnetId,NetworkInterfaces[0].NetworkInterfaceId]')"
APP_A=$(q describe-subnets --filters "Name=vpc-id,Values=$VPC_ID" Name=tag:Name,Values=kl-private-1a --query 'Subnets[0].SubnetId')
if [ "$INSTANCE_ID" = "None" ]; then fail "instance kl-m03-app is not running"
else
  [ "$PUBLIC_IP" = "None" ] && pass "instance $INSTANCE_ID has no public IP" || fail "instance has a public IP $PUBLIC_IP"
  [ "$SUBNET" = "$APP_A" ] && pass "instance is in the private subnet kl-private-1a" || fail "instance is in $SUBNET, not kl-private-1a"
fi

if [ "${SKIP_INSTANCE_CHECKS:-0}" = "1" ] || [ "$INSTANCE_ID" = "None" ]; then
  skip "Session Manager registration and the S3 listing from the instance"
else
  PING=$(aws ssm describe-instance-information --filters "Key=InstanceIds,Values=$INSTANCE_ID" --query 'InstanceInformationList[0].PingStatus' --output text)
  [ "$PING" = "Online" ] && pass "Session Manager sees the instance (Online) through the interface endpoints" || fail "Session Manager status: $PING (wait a few minutes after boot)"
  CMD=$(aws ssm send-command --instance-ids "$INSTANCE_ID" --document-name AWS-RunShellScript \
    --parameters "commands=[\"aws s3 ls s3://$BUCKET/ --region $REGION\"]" --query Command.CommandId --output text)
  aws ssm wait command-executed --command-id "$CMD" --instance-id "$INSTANCE_ID" 2>/dev/null || true
  OUT=$(aws ssm get-command-invocation --command-id "$CMD" --instance-id "$INSTANCE_ID" --query StandardOutputContent --output text)
  case "$OUT" in *hello.txt*) pass "the instance lists s3://$BUCKET through the gateway endpoint: $(echo "$OUT" | tr -s ' ' | head -n 1)" ;;
    *) fail "the instance could not list the bucket: $(echo "$OUT" | head -n 1)" ;; esac
fi

if [ "${SKIP_REACHABILITY:-0}" = "1" ] || [ "$INSTANCE_ID" = "None" ]; then
  skip "Reachability Analyzer (internet gateway -> instance:8080)"
else
  IGW_ID=$(q describe-internet-gateways --filters "Name=attachment.vpc-id,Values=$VPC_ID" --query 'InternetGateways[0].InternetGatewayId')
  PATH_ID=$(q describe-network-insights-paths --query "NetworkInsightsPaths[?length(Tags[?Key=='lab' && Value=='m03'] || \`[]\`) > \`0\`] | [0].NetworkInsightsPathId")
  if [ "$PATH_ID" = "None" ]; then
    PATH_ID=$(q create-network-insights-path --source "$IGW_ID" --destination "$ENI" --protocol tcp --destination-port 8080 \
      --tag-specifications 'ResourceType=network-insights-path,Tags=[{Key=project,Value=kiranaloop},{Key=lab,Value=m03}]' --query NetworkInsightsPath.NetworkInsightsPathId)
  fi
  AN=$(q start-network-insights-analysis --network-insights-path-id "$PATH_ID" --query NetworkInsightsAnalysis.NetworkInsightsAnalysisId)
  while [ "$(q describe-network-insights-analyses --network-insights-analysis-ids "$AN" --query 'NetworkInsightsAnalyses[0].Status')" = "running" ]; do sleep 3; done
  read -r FOUND CODE <<<"$(q describe-network-insights-analyses --network-insights-analysis-ids "$AN" \
    --query 'NetworkInsightsAnalyses[0].[NetworkPathFound,Explanations[0].ExplanationCode]')"
  [ "$FOUND" = "False" ] && pass "Reachability Analyzer: no path from the internet to port 8080 ($CODE)" || fail "Reachability Analyzer found a path from the internet to port 8080"
fi

if [ "$fails" -eq 0 ]; then echo "All checks passed."; else echo "$fails check(s) failed."; exit 1; fi
