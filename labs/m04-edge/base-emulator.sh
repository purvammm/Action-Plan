#!/usr/bin/env bash
# base-emulator.sh: creates in AWS Emulator what base-cdk deploys in your account, so that you can rehearse
# the lab before anything is billed:
#   kl-vpc 10.20.0.0/16 with public subnets in two AZs, an internet gateway and no NAT gateway;
#   kl-catalogue-fn (Python, arm64) from base-cdk/lambda/catalogue.py;
#   kl-alb: HTTP 80, 403 by default, rule 10 forwards /api/* to kl-catalogue-tg only with the X-KL-Origin-Verify value;
#   the private bucket kl-storefront-<random> with base-cdk/site/index.html.
# It refuses to run against a real account: there, deploy base-cdk instead.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
WORK="$HERE/work"
EXPIRES=$(date -u -d '+2 days' +%F 2>/dev/null || date -u +%F)
TAGS="{Key=project,Value=kiranaloop},{Key=lab,Value=m04},{Key=owner,Value=purvam},{Key=expires,Value=$EXPIRES}"
KV=(Key=project,Value=kiranaloop Key=lab,Value=m04 Key=owner,Value=purvam "Key=expires,Value=$EXPIRES")
say() { printf '== %s\n' "$*"; }

if [ "$(aws sts get-caller-identity --query Account --output text)" != "000000000000" ]; then
  echo "This script is only for AWS Emulator (account 000000000000). In your account: cd base-cdk && cdk deploy." >&2
  exit 1
fi
if [ "$(aws elbv2 describe-load-balancers --query "length(LoadBalancers[?LoadBalancerName=='kl-alb'])" --output text)" != "0" ]; then
  echo "kl-alb already exists in AWS Emulator: nothing to do."; exit 0
fi
mkdir -p "$WORK"

say "kl-vpc: two public subnets, internet gateway, no NAT gateway"
VPC_ID=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --tag-specifications "ResourceType=vpc,Tags=[{Key=Name,Value=kl-vpc},$TAGS]" \
  --query Vpc.VpcId --output text)
IGW_ID=$(aws ec2 create-internet-gateway --tag-specifications "ResourceType=internet-gateway,Tags=[{Key=Name,Value=kl-igw},$TAGS]" \
  --query InternetGateway.InternetGatewayId --output text)
aws ec2 attach-internet-gateway --vpc-id "$VPC_ID" --internet-gateway-id "$IGW_ID"
RTB_ID=$(aws ec2 create-route-table --vpc-id "$VPC_ID" --tag-specifications "ResourceType=route-table,Tags=[{Key=Name,Value=kl-rtb-public},$TAGS]" \
  --query RouteTable.RouteTableId --output text)
aws ec2 create-route --route-table-id "$RTB_ID" --destination-cidr-block 0.0.0.0/0 --gateway-id "$IGW_ID" >/dev/null
SUBNETS=()
for pair in a:10.20.0.0/24 b:10.20.1.0/24; do
  az=${pair%%:*}; cidr=${pair#*:}
  id=$(aws ec2 create-subnet --vpc-id "$VPC_ID" --cidr-block "$cidr" --availability-zone "$REGION$az" \
    --tag-specifications "ResourceType=subnet,Tags=[{Key=Name,Value=kl-public-1$az},$TAGS]" --query Subnet.SubnetId --output text)
  aws ec2 associate-route-table --route-table-id "$RTB_ID" --subnet-id "$id" >/dev/null
  SUBNETS+=("$id")
done
SG_ID=$(aws ec2 create-security-group --group-name kl-alb-sg --description "kl-alb: HTTP 80 from CloudFront edge locations" \
  --vpc-id "$VPC_ID" --tag-specifications "ResourceType=security-group,Tags=[$TAGS]" --query GroupId --output text)
aws ec2 authorize-security-group-ingress --group-id "$SG_ID" --protocol tcp --port 80 --cidr 0.0.0.0/0 >/dev/null
echo "$VPC_ID, subnets ${SUBNETS[*]}, security group kl-alb-sg $SG_ID"

say "kl-catalogue-fn from base-cdk/lambda/catalogue.py"
cp "$HERE/base-cdk/lambda/catalogue.py" "$WORK/index.py"
(cd "$WORK" && python3 -c "import zipfile; z = zipfile.ZipFile('catalogue.zip', 'w'); z.write('index.py'); z.close()")
ROLE_ARN=$(aws iam create-role --role-name kl-catalogue-fn-role --tags "${KV[@]}" --query Role.Arn --output text \
  --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}')
FN_ARN=$(aws lambda create-function --function-name kl-catalogue-fn --runtime python3.15 --architectures arm64 \
  --handler index.handler --role "$ROLE_ARN" --zip-file "fileb://$WORK/catalogue.zip" --timeout 5 \
  --tags "project=kiranaloop,lab=m04,owner=purvam,expires=$EXPIRES" --query FunctionArn --output text)
aws lambda wait function-active-v2 --function-name kl-catalogue-fn
echo "$FN_ARN"

say "kl-alb: HTTP 80, 403 by default, /api/* to kl-catalogue-tg only with the X-KL-Origin-Verify value"
ORIGIN_VALUE=$(python3 -c 'import secrets; print(secrets.token_hex(16))')   # in your account: cdk deploy --parameters
LB_ARN=$(aws elbv2 create-load-balancer --name kl-alb --type application --scheme internet-facing --subnets "${SUBNETS[@]}" \
  --security-groups "$SG_ID" --tags "${KV[@]}" --query 'LoadBalancers[0].LoadBalancerArn' --output text)
TG_ARN=$(aws elbv2 create-target-group --name kl-catalogue-tg --target-type lambda --tags "${KV[@]}" \
  --query 'TargetGroups[0].TargetGroupArn' --output text)
aws lambda add-permission --function-name kl-catalogue-fn --statement-id kl-alb-invoke --action lambda:InvokeFunction \
  --principal elasticloadbalancing.amazonaws.com --source-arn "$TG_ARN" >/dev/null
aws elbv2 register-targets --target-group-arn "$TG_ARN" --targets Id="$FN_ARN"
LISTENER=$(aws elbv2 create-listener --load-balancer-arn "$LB_ARN" --protocol HTTP --port 80 --query 'Listeners[0].ListenerArn' --output text \
  --default-actions '[{"Type":"fixed-response","FixedResponseConfig":{"StatusCode":"403","ContentType":"application/json","MessageBody":"{\"error\":\"Use the CloudFront address.\"}"}}]')
aws elbv2 create-rule --listener-arn "$LISTENER" --priority 10 --actions Type=forward,TargetGroupArn="$TG_ARN" >/dev/null --conditions \
  "[{\"Field\":\"path-pattern\",\"PathPatternConfig\":{\"Values\":[\"/api/*\"]}},{\"Field\":\"http-header\",\"HttpHeaderConfig\":{\"HttpHeaderName\":\"X-KL-Origin-Verify\",\"Values\":[\"$ORIGIN_VALUE\"]}}]"
aws elbv2 describe-load-balancers --load-balancer-arns "$LB_ARN" --query 'LoadBalancers[0].[LoadBalancerName,Scheme,State.Code,DNSName]' --output text

say "Private storefront bucket with base-cdk/site/index.html"
BUCKET="kl-storefront-$(python3 -c 'import secrets; print(secrets.token_hex(4))')"
aws s3api create-bucket --bucket "$BUCKET" --create-bucket-configuration LocationConstraint="$REGION" >/dev/null
aws s3api put-public-access-block --bucket "$BUCKET" \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-tagging --bucket "$BUCKET" --tagging "TagSet=[$TAGS]"
aws s3 cp "$HERE/base-cdk/site/index.html" "s3://$BUCKET/index.html" --content-type text/html --cache-control max-age=300 --only-show-errors
echo "$BUCKET: Block Public Access on, no bucket policy yet"
