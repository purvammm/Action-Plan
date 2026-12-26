#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR disable=SC2016  # the jq programs in single quotes use their own $variables
# verify.sh: checks the Module 6 lab. One PASS or FAIL line per check (INFO lines only explain); exits 1 on any FAIL.
#   the bucket: tags, all four Block Public Access settings, ACLs disabled, versioning, default encryption,
#   the lifecycle rules, the TLS-only bucket policy, and get-bucket-policy-status (Done: not public);
#   the queues and the wiring: long polling, the dead-letter queue, the queue policy, the event notification;
#   Done, live: it signs a 20-second PUT URL with ./kl-images.sh, uploads a test photo through it with curl (it must
#   succeed), waits until the URL has expired and sends the same upload again (it must fail), and finds the S3
#   event for the first upload in kl-image-events-q. Then it deletes the test photo's version and that message.
# It signs with solution/target/kl-images.jar unless KL_IMAGES_JAR names your build in starter/.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
fails=0
pass() { printf 'PASS  %s\n' "$1"; }
fail() { printf 'FAIL  %s\n' "$1"; fails=$((fails + 1)); }
info() { printf 'INFO  %s\n' "$1"; }
finish() { if [ "$fails" -eq 0 ]; then echo "All checks passed."; exit 0; else echo "$fails check(s) failed."; exit 1; fi; }
check() { if [ "$1" = "1" ]; then pass "$2"; else fail "$3"; fi; }
jtrue() { if [ "$(jq -r "$1" <<<"$2")" = "true" ]; then echo 1; fi; }
WHERE=""
if [ "$ON_EMULATOR" = "1" ]; then WHERE=" (AWS Emulator)"; fi
info "account $ACCOUNT$WHERE, bucket $BUCKET, Region $REGION"

# The bucket
if ! aws s3api head-bucket --bucket "$BUCKET" > /dev/null 2>&1; then
  fail "bucket $BUCKET does not exist in this account (run your setup-pipeline.sh; is KL_SUFFIX right?)"; finish
fi
TAGS=$(aws s3api get-bucket-tagging --bucket "$BUCKET" --output json 2>/dev/null || echo '{"TagSet":[]}')
check "$(jtrue '[.TagSet[] | "\(.Key)=\(.Value)"] as $t | (["project=kiranaloop", "lab=m06", "owner=purvam"] - $t | length == 0) and any(.TagSet[]; .Key == "expires")' "$TAGS")" \
  "bucket $BUCKET with the tags project, lab=m06, owner and expires=$(jq -r '.TagSet[] | select(.Key == "expires") | .Value' <<<"$TAGS")" \
  "bucket $BUCKET lacks the lab tags (project=kiranaloop, lab=m06, owner=purvam, expires)"
BPA=$(aws s3api get-public-access-block --bucket "$BUCKET" --output json 2>/dev/null || echo '{}')
check "$(jtrue '.PublicAccessBlockConfiguration | [.BlockPublicAcls, .IgnorePublicAcls, .BlockPublicPolicy, .RestrictPublicBuckets] | all' "$BPA")" \
  "Block Public Access: all four settings on" \
  "Block Public Access is not fully on: $(jq -c '.PublicAccessBlockConfiguration // "not set"' <<<"$BPA")"
OWNER=$(aws s3api get-bucket-ownership-controls --bucket "$BUCKET" --query 'OwnershipControls.Rules[0].ObjectOwnership' --output text 2>/dev/null || echo "not set")
check "$([ "$OWNER" = BucketOwnerEnforced ] && echo 1)" "Object Ownership: BucketOwnerEnforced, so ACLs are disabled" \
  "Object Ownership is $OWNER; set BucketOwnerEnforced so that no ACL can grant access"
VERSIONING=$(aws s3api get-bucket-versioning --bucket "$BUCKET" --query Status --output text)
check "$([ "$VERSIONING" = Enabled ] && echo 1)" "versioning: Enabled" "versioning is $VERSIONING; it must be Enabled"
ENC=$(aws s3api get-bucket-encryption --bucket "$BUCKET" --output json | jq -r '.ServerSideEncryptionConfiguration.Rules[0].ApplyServerSideEncryptionByDefault.SSEAlgorithm')
case "$ENC" in
  AES256) pass "default encryption: SSE-S3 (AES256)" ;;
  aws:kms|aws:kms:dsse) pass "default encryption: $ENC" ;;
  *) fail "default encryption is $ENC" ;;
esac

# Lifecycle rules
LC=$(aws s3api get-bucket-lifecycle-configuration --bucket "$BUCKET" --output json 2>/dev/null || echo '{"Rules":[]}')
on() { jq -c '[.Rules[] | select(.Status == "Enabled")]' <<<"$LC"; }
ENABLED=$(on)
check "$(jtrue 'any(.[]; ((.Filter.And.Prefix // .Filter.Prefix // "") == "stores/") and ([.Transitions[]?.StorageClass] | index("STANDARD_IA") != null))' "$ENABLED")" \
  "lifecycle: originals under stores/ move to $(jq -r '[.[] | select((.Filter.And.Prefix // .Filter.Prefix // "") == "stores/") | .Transitions[]? | "\(.StorageClass) at day \(.Days)"] | join(", ")' <<<"$ENABLED")" \
  "lifecycle: no enabled rule moves objects under stores/ to STANDARD_IA"
check "$(jtrue 'any(.[]; .NoncurrentVersionExpiration.NoncurrentDays != null)' "$ENABLED")" \
  "lifecycle: replaced and deleted versions are removed $(jq -r '[.[].NoncurrentVersionExpiration.NoncurrentDays // empty] | first' <<<"$ENABLED") days after they become noncurrent" \
  "lifecycle: no NoncurrentVersionExpiration, so every replaced photo is kept, and billed, for ever"
check "$(jtrue 'any(.[]; .AbortIncompleteMultipartUpload.DaysAfterInitiation != null) and any(.[]; .Expiration.ExpiredObjectDeleteMarker == true)' "$ENABLED")" \
  "lifecycle: incomplete multipart uploads are aborted after $(jq -r '[.[].AbortIncompleteMultipartUpload.DaysAfterInitiation // empty] | first' <<<"$ENABLED") days and expired delete markers removed" \
  "lifecycle: AbortIncompleteMultipartUpload or ExpiredObjectDeleteMarker is missing"
check "$(jtrue 'any(.[]; .Filter.Tag.Key == "kl-review" and .Filter.Tag.Value == "rejected" and .Expiration.Days != null)' "$ENABLED")" \
  "lifecycle: photos tagged kl-review=rejected expire $(jq -r '[.[] | select(.Filter.Tag.Key == "kl-review") | .Expiration.Days] | first' <<<"$ENABLED") days after upload" \
  "lifecycle: no rule expires photos tagged kl-review=rejected"

# Bucket policy (Done: not public)
POLICY=$(aws s3api get-bucket-policy --bucket "$BUCKET" --query Policy --output text 2>/dev/null || echo '{"Statement":[]}')
check "$(jtrue 'any(.Statement[]; .Effect == "Deny" and (.Condition.Bool["aws:SecureTransport"] // "") == "false")' "$POLICY")" \
  "bucket policy denies every request without TLS (aws:SecureTransport false)" \
  "bucket policy has no Deny for aws:SecureTransport false (or there is no bucket policy)"
PUBLIC=$(aws s3api get-bucket-policy-status --bucket "$BUCKET" --query PolicyStatus.IsPublic --output text 2>&1 || true)
check "$([ "$PUBLIC" = False ] && echo 1)" "get-bucket-policy-status: IsPublic false" \
  "get-bucket-policy-status: $PUBLIC; the bucket policy must not be public"

# Queues and wiring
if [ "$QUEUE_URL" = "None" ] || [ "$DLQ_URL" = "None" ]; then
  fail "queue $QUEUE or $DLQ does not exist (run your setup-pipeline.sh)"; finish
fi
QATTR=$(aws sqs get-queue-attributes --queue-url "$QUEUE_URL" --attribute-names All --output json | jq '.Attributes')
check "$(jtrue '(.RedrivePolicy // "{}" | fromjson | (.deadLetterTargetArn // "" | endswith(":kl-image-events-dlq")) and .maxReceiveCount == 5) and .ReceiveMessageWaitTimeSeconds == "20"' "$QATTR")" \
  "$QUEUE: long polling 20 s, dead-letter queue $DLQ after 5 receives, SSE-SQS $(jq -r '.SqsManagedSseEnabled // "false"' <<<"$QATTR")" \
  "$QUEUE: needs ReceiveMessageWaitTimeSeconds 20 and a RedrivePolicy to $DLQ with maxReceiveCount 5"
QPOLICY=$(jq -r '.Policy // "{\"Statement\":[]}"' <<<"$QATTR")
check "$(jq -r --arg b "arn:aws:s3:::$BUCKET" --arg a "$ACCOUNT" 'if any(.Statement[]; .Effect == "Allow" and .Principal.Service == "s3.amazonaws.com"
    and ((.Condition.ArnLike["aws:SourceArn"] // .Condition.ArnEquals["aws:SourceArn"] // "") == $b)
    and ((.Condition.StringEquals["aws:SourceAccount"] // "") == $a)) then 1 else 0 end' <<<"$QPOLICY")" \
  "queue policy: only s3.amazonaws.com may send, for arn:aws:s3:::$BUCKET in account $ACCOUNT" \
  "queue policy: needs an Allow for s3.amazonaws.com pinned with aws:SourceArn arn:aws:s3:::$BUCKET and aws:SourceAccount $ACCOUNT"
NOTE=$(aws s3api get-bucket-notification-configuration --bucket "$BUCKET" --output json)
check "$(jq -r --arg q "$QUEUE_ARN" 'if any(.QueueConfigurations[]?; .QueueArn == $q and (.Events | index("s3:ObjectCreated:*") != null)
    and ([.Filter.Key.FilterRules[]? | "\(.Name | ascii_downcase)=\(.Value)"] | (index("prefix=stores/") != null)
    and any(.[]; startswith("suffix=") and endswith("original.jpg")))) then 1 else 0 end' <<<"$NOTE")" \
  "notification: s3:ObjectCreated:* for stores/…/original.jpg goes to $QUEUE" \
  "notification: needs s3:ObjectCreated:* with prefix stores/ and suffix /original.jpg to $QUEUE"

# Done, live: upload through a presigned URL, the same URL after expiry, and the S3 event in the queue
KEY=stores/ST-PUN-0042/products/PR-VERIFY/original.jpg
JAR="${KL_IMAGES_JAR:-$HERE/solution/target/kl-images.jar}"
info "signing with ${JAR#"$HERE/"}"
if ! URL=$("$HERE/kl-images.sh" presign-put --store ST-PUN-0042 --product PR-VERIFY --expires 20s 2>"$WORK/sign.err"); then
  fail "kl-images could not sign a PUT URL: $(tail -n 1 "$WORK/sign.err")"; finish
fi
head -c 20000 /dev/urandom > "$WORK/verify.jpg"
put() { curl -sS -o "$WORK/put-$1.xml" -D "$WORK/put-$1.headers" -w '%{http_code}' -H 'Content-Type: image/jpeg' --upload-file "$WORK/verify.jpg" "$URL" || echo 000; }
CODE=$(put 1)
VERSION=$(tr -d '\r' < "$WORK/put-1.headers" | awk 'tolower($1) == "x-amz-version-id:" { print $2 }')
check "$([ "$CODE" = 200 ] && echo 1)" "upload through the presigned PUT URL: HTTP 200 for $KEY" \
  "upload through the presigned PUT URL: HTTP $CODE $(grep -o '<Code>[^<]*' "$WORK/put-1.xml" | head -n 1 | cut -c7-); expected 200"
SIGNED_AT=$(sed -E 's/.*X-Amz-Date=([0-9]{8})T([0-9]{2})([0-9]{2})([0-9]{2})Z.*/\1 \2:\3:\4 UTC/' <<<"$URL")
LIFETIME=$(sed -E 's/.*X-Amz-Expires=([0-9]+).*/\1/' <<<"$URL")
WAIT=$(( $(date -u -d "$SIGNED_AT" +%s) + LIFETIME + 2 - $(date -u +%s) ))
if [ "$WAIT" -gt 0 ]; then info "waiting $WAIT s until the URL has expired"; sleep "$WAIT"; fi
CODE=$(put 2)
check "$([ "$CODE" = 403 ] && grep -q 'Request has expired' "$WORK/put-2.xml" && echo 1)" \
  "the same URL after it expired: HTTP 403, \"Request has expired\"" \
  "the same URL after it expired: HTTP $CODE $(grep -o '<Message>[^<]*' "$WORK/put-2.xml" | head -n 1 | cut -c10-); expected 403 Request has expired"
FOUND=""
for _ in 1 2 3; do
  MSGS=$(aws sqs receive-message --queue-url "$QUEUE_URL" --wait-time-seconds 10 --max-number-of-messages 10 --output json)
  while IFS=$'\t' read -r handle match; do
    [ -z "$handle" ] && continue
    if [ "$match" = "1" ]; then
      FOUND=1
      aws sqs delete-message --queue-url "$QUEUE_URL" --receipt-handle "$handle"
    else
      # Not ours: make it visible again at once for the worker (./kl-images.sh events)
      aws sqs change-message-visibility --queue-url "$QUEUE_URL" --receipt-handle "$handle" --visibility-timeout 0
    fi
  done < <(jq -r --arg k "$KEY" --arg v "$VERSION" '.Messages[]? | [.ReceiptHandle,
      (try (.Body | fromjson | if any(.Records[]?; .s3.object.key == $k and .s3.object.versionId == $v) then "1" else "0" end) catch "0")] | @tsv' <<<"$MSGS")
  if [ -n "$FOUND" ]; then break; fi
done
check "$([ -n "$FOUND" ] && echo 1)" "$QUEUE received the ObjectCreated event for that upload (version ${VERSION:0:8}…)" \
  "no event for the test upload reached $QUEUE within 30 s: check the notification filter and the queue policy"
if [ -n "$VERSION" ]; then
  aws s3api delete-object --bucket "$BUCKET" --key "$KEY" --version-id "$VERSION" > /dev/null
  info "deleted the test photo's version; the bucket holds no trace of the check"
fi
finish
