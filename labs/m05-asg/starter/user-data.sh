#!/bin/bash
# kl-catalogue user data for the launch template kl-catalogue-lt. cloud-init runs it once, as root, at first boot;
# its output goes to /var/log/cloud-init-output.log (read it with Session Manager) and to the console output.
# The instance has no route to the internet: dnf reaches the AL2023 repositories (an S3 bucket in this Region) and
# aws s3 cp reaches the JAR bucket through the S3 gateway endpoint; Parameter Store and Auto Scaling answer
# through the interface endpoints ssm and autoscaling.
set -euo pipefail
APP_VERSION=1.4.0
ASG=kl-catalogue-asg
HOOK=kl-launch-ready

# IMDSv2: get a session token first, then read who and where this instance is
TOKEN=$(curl -sf -X PUT http://169.254.169.254/latest/api/token -H 'X-aws-ec2-metadata-token-ttl-seconds: 300')
imds() { curl -sf -H "X-aws-ec2-metadata-token: $TOKEN" "http://169.254.169.254/latest/meta-data/$1"; }
INSTANCE_ID=$(imds instance-id)
AZ=$(imds placement/availability-zone)
REGION=$(imds placement/region)
export AWS_DEFAULT_REGION="$REGION"

# Tell Auto Scaling how the boot went: CONTINUE puts the instance in service, ABANDON makes the group replace it.
report() {
  aws autoscaling complete-lifecycle-action --auto-scaling-group-name "$ASG" --lifecycle-hook-name "$HOOK" \
    --instance-id "$INSTANCE_ID" --lifecycle-action-result "$1" || echo "could not report $1 for $HOOK" >&2
}
# Any command below that fails: give up at once instead of waiting for the hook's timeout.
trap 'report ABANDON' ERR

# EXERCISE 1: install the headless Amazon Corretto 25 runtime from the AL2023 repositories with one dnf command
#   (lesson 5.1 names the package; -y answers the question dnf would ask). Then set BUCKET to the value of the
#   Parameter Store parameter /kl/catalogue/artifact-bucket with aws ssm get-parameter, printing only the value
#   (--query Parameter.Value --output text). Start both lines at the beginning of the line: build-asg.sh checks them.
BUCKET=""
mkdir -p /opt/kl
aws s3 cp "s3://$BUCKET/kl-catalogue-$APP_VERSION.jar" /opt/kl/kl-catalogue.jar --only-show-errors

cat > /etc/systemd/system/kl-catalogue.service <<EOF
[Unit]
Description=KiranaLoop catalogue service $APP_VERSION
After=network-online.target
Wants=network-online.target
[Service]
DynamicUser=yes
Environment=PORT=8080 APP_VERSION=$APP_VERSION AZ=$AZ
ExecStart=/usr/bin/java -XX:MaxRAMPercentage=75 -jar /opt/kl/kl-catalogue.jar
Restart=on-failure
[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable --now kl-catalogue

# Ready only when the service answers on this instance; give up after two minutes
for attempt in $(seq 1 60); do
  if curl -sf http://localhost:8080/health > /dev/null; then
    trap - ERR
    report CONTINUE
    echo "kl-catalogue $APP_VERSION answered /health after $attempt check(s); reported CONTINUE to $HOOK"
    exit 0
  fi
  sleep 2
done
trap - ERR
echo "kl-catalogue $APP_VERSION did not answer /health within two minutes; reporting ABANDON" >&2
report ABANDON
exit 1
