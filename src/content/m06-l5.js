/* Lesson 6.5: encryption at rest (SSE-S3 default, SSE-KMS with bucket keys, DSSE-KMS, SSE-C blocked, client-side),
   presigned GET, PUT and POST and whose permissions they carry, and event notifications to SQS, Lambda and EventBridge. */
COURSE.addLessons('m06', [{
  id: 'm06-l5',
  num: '6.5',
  title: 'Encryption, presigned URLs and event notifications',
  minutes: 60,
  label: 'Core',
  prereqs: ['m06-l4', 'm02-l6'],
  exam: ['1.3', '1.2', '2.1'],
  simple: `S3 encrypts every new object automatically (SSE-S3); you choose SSE-KMS when reading should need a second permission and leave an audit trail, and you turn on a bucket key so the KMS calls stay cheap. A presigned URL lets someone without AWS credentials make one specific request, such as uploading one photo, for a limited time, using the permissions of whoever signed it. Event notifications tell SQS, Lambda or EventBridge that an object has arrived, so processing starts without anyone polling the bucket.`,
  analogy: {
    text: `A presigned URL works like the gate pass a resident of a Baner housing society writes for a delivery person: it names the flat, the purpose and the time it is valid, and it is signed by the resident. The guard checks the signature and the time, then lets the courier in on the resident's authority. Event notifications are the intercom call to the resident the moment the parcel is left at the door.`,
    limit: `A resident can tear up a gate pass; you cannot revoke one presigned URL. It stops working only when it expires, or when the signer loses the permission or the credentials that signed it.`
  },
  how: [
    `### Encryption at rest: who holds the key
Since 5 January 2023 S3 encrypts every new object at rest, so the question is no longer *whether* to encrypt but *who controls the key*, and who must approve each read:`,
    { type: 'table', caption: 'Server-side encryption options for S3 objects', head: ['Option', 'Key held by', 'Use it for', 'Watch out for'], rows: [
      ['**{{term:SSE-S3}}**, the default (\`AES256\`)', 'S3', 'Most data: product images, logs, exports.', 'Anyone allowed \`s3:GetObject\` can read; there is no second permission.'],
      ['**{{term:SSE-KMS}}** (\`aws:kms\`)', 'KMS: the AWS managed key \`aws/s3\` or your customer managed key', 'Data that needs a second permission and an audit trail: invoices, KYC documents.', 'Readers also need \`kms:Decrypt\`; KMS request charges and quotas; cross-account reads need a customer managed key.'],
      ['**DSSE-KMS** (\`aws:kms:dsse\`)', 'KMS, plus a second independent layer applied by S3', 'Rules that explicitly demand two layers of encryption.', 'No bucket keys, so more KMS requests; higher cost and slightly more latency.'],
      ['**SSE-C**', 'You, sent with every request', 'Rarely needed.', 'Disabled by default on new buckets since April 2026; lose the key and the data is gone.']
    ] },
    `**Client-side encryption** is the other route: you encrypt before uploading, for example with the Amazon S3 Encryption Client or the AWS Encryption SDK, so S3 only ever stores ciphertext. Choose it when nobody outside your application may see plaintext, and accept that key management, and every feature that reads object content, become your problem.

### SSE-KMS and bucket keys
SSE-KMS is envelope encryption ({{lesson:m02-l6}}): each object has a data key, stored encrypted under your KMS key. The benefit is separation of duties. A role with \`s3:GetObject\` but no \`kms:Decrypt\` on the key is refused, every use of the key is logged in CloudTrail, and an anonymous request can never read an SSE-KMS object, even through a public policy.

Without a {{term:bucket key}}, S3 calls KMS for every object it writes (\`GenerateDataKey\`) and reads (\`Decrypt\`). At KiranaLoop's volumes that is millions of requests a month at {{price:kms.requests.10k}}, all counted against per-second KMS request quotas that every application in the account and Region shares. With \`BucketKeyEnabled\`, S3 obtains a short-lived bucket-level key from KMS and derives object keys from it, which cuts KMS requests by up to 99 percent. Three side effects to know: CloudTrail then shows the bucket ARN, not the object ARN, as the encryption context, so key-policy conditions on \`kms:EncryptionContext:aws:s3:arn\` must use the bucket ARN; objects written earlier keep their old setting until copied; and while S3 uses a cached bucket key it does not call KMS, so the key policy is not checked for those requests.

### Presigned URLs: your permission, lent for a while
A {{term:presigned URL}} is a normal S3 request (method, bucket, key, chosen headers and an expiry) signed with SigV4 in advance by someone allowed to make it. Whoever holds the URL can make that request, as often as they like, until it expires, with no AWS credentials of their own. KiranaLoop uses this so that a store owner's phone uploads a product photo straight to S3 instead of streaming it through the API servers:`,
    { type: 'diagram', kind: 'sequence', id: 'm06-l5-d1', title: 'A presigned upload from a store owner\'s phone', desc: 'The store owner\'s phone sends POST /uploads with the user\'s JWT to the KiranaLoop API, asking to upload a photo for product PR-ATTA-5KG. The API, running with the role kl-catalogue-api, checks that the user owns store ST-PUN-0042, then signs a PUT request for one key with a 10-minute expiry, locally and without calling AWS, and returns the presigned URL. The phone sends the photo with a PUT to stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg directly to Amazon S3. S3 verifies the signature and the expiry and evaluates the signer\'s permissions at that moment, then answers 200 OK. S3 sends an ObjectCreated:Put event to the SQS queue kl-image-events. The image worker receives the message with long polling, reads the original from S3 and writes thumbnails under a different prefix.', actors: ['Store owner\'s phone', 'KiranaLoop API (kl-catalogue-api)', 'Amazon S3', 'SQS kl-image-events', 'Image worker'], steps: [
      { from: 0, to: 1, label: 'POST /uploads (JWT): photo for PR-ATTA-5KG' },
      { note: 'Checks the user owns ST-PUN-0042, then signs one PUT for 10 minutes, locally', at: 1 },
      { from: 1, to: 0, label: 'presigned URL', style: 'dashed' },
      { from: 0, to: 2, label: 'PUT stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg' },
      { note: 'Verifies signature and expiry, then evaluates the signer\'s permissions now', at: 2 },
      { from: 2, to: 0, label: '200 OK', style: 'dashed' },
      { from: 2, to: 3, label: 'ObjectCreated:Put event' },
      { from: 4, to: 3, label: 'ReceiveMessage (long polling)' },
      { from: 4, to: 2, label: 'GET original, PUT thumbnails/…' }
    ] },
    `Four rules follow from "it is the signer's request":
- **Permissions are checked at use, not at signing.** Signing is local arithmetic: no AWS call is made and nothing is recorded. When the URL is used, S3 evaluates the signer's identity policy, the bucket policy, BPA and the KMS key policy. If the role loses \`s3:PutObject\`, every URL it signed stops working, which is the only way to revoke URLs in bulk.
- **Two clocks limit the expiry.** SigV4 allows at most 7 days (604,800 seconds), and the console 1 minute to 12 hours. A URL also dies with the credentials that signed it: a role session (1 hour by default with AssumeRole, about 6 hours for EC2 instance-profile credentials) caps it, whatever expiry you asked for.
- **Only what you signed is fixed.** Sign the Content-Type and the client must send exactly that; change one character of the key and S3 answers \`SignatureDoesNotMatch\`. A presigned PUT cannot say "at most 5 MB" or "any key under this prefix". A **presigned POST** can: its signed policy lists conditions such as \`content-length-range\`, \`starts-with\` on the key and the content type, and S3 rejects uploads that break them.
- **It is a bearer token.** It leaks through chat groups, browser history and logs. Keep upload URLs to minutes; a bucket policy condition on \`s3:signatureAge\` can cap the age of any signature S3 accepts.

### Event notifications: let S3 start the work
An {{term:S3 event notification}} tells another service that something happened to an object: created, deleted, restored, replicated, or transitioned or expired by lifecycle. You choose event types, optional prefix and suffix filters, and a destination:`,
    { type: 'table', caption: 'Event notification destinations', head: ['Destination', 'Permission it needs', 'Good for'], rows: [
      ['SQS standard queue', 'Queue policy allowing \`s3.amazonaws.com\`, pinned with \`aws:SourceArn\` and \`aws:SourceAccount\`', 'Buffering work for a worker fleet, with retries and a DLQ'],
      ['SNS topic', 'Topic policy with the same conditions', 'Fan-out to several queues or to email'],
      ['Lambda function', 'Function resource policy (\`lambda add-permission\`), same conditions', 'Small, quick work on each object'],
      ['EventBridge', 'One switch per bucket; rules then pick events on the default bus', 'Filters on any field, many targets, archive and replay, SQS FIFO targets']
    ] },
    `S3 checks the destination's policy when you save the configuration, refuses with "Unable to validate the following destination configurations" if it may not deliver, and then sends an \`s3:TestEvent\`. Delivery is at least once, usually within seconds but sometimes a minute or more, and not strictly ordered, so consumers must be idempotent; the \`sequencer\` field orders events for one key. FIFO queues are not supported as direct destinations. Never let a function write into the prefix that triggers it: trigger on \`stores/…/original.jpg\` and write to \`thumbnails/\`, or use two buckets.`
  ],
  examples: [
    {
      title: 'Encrypt invoices with SSE-KMS and a bucket key, then share one for five minutes',
      intro: `Runs against AWS Emulator. It creates a KMS key and kl-invoices-7f3a, makes SSE-KMS with a bucket key the default, tries SSE-C and DSSE-KMS, then presigns a GET and breaks it three different ways.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `export CURL_CA_BUNDLE=$AWS_CA_BUNDLE   # AWS Emulator only: trust its local certificate
BUCKET=kl-invoices-7f3a
OBJ=invoices/ST-PUN-0042/INV-2026-000187.pdf
KEY_ARN=$(aws kms create-key --description "kl-invoices objects" --query KeyMetadata.Arn --output text)
aws kms create-alias --alias-name alias/kl-invoices --target-key-id "$KEY_ARN"
aws s3api create-bucket --bucket $BUCKET --create-bucket-configuration LocationConstraint=ap-south-1 --query Location --output text

# 1. A new bucket: SSE-S3 by default, and SSE-C blocked
aws s3api get-bucket-encryption --bucket $BUCKET --query 'ServerSideEncryptionConfiguration.Rules[0]'

# 2. Make SSE-KMS with a bucket key the default, and keep SSE-C blocked
aws s3api put-bucket-encryption --bucket $BUCKET --server-side-encryption-configuration '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"aws:kms","KMSMasterKeyID":"'"$KEY_ARN"'"},"BucketKeyEnabled":true,"BlockedEncryptionTypes":{"EncryptionType":["SSE-C"]}}]}'
printf '%%PDF-1.7 GST invoice INV-2026-000187\\n' > invoice.pdf
aws s3api put-object --bucket $BUCKET --key $OBJ --body invoice.pdf --content-type application/pdf --query '[ServerSideEncryption,BucketKeyEnabled]' --output text
aws s3api head-object --bucket $BUCKET --key $OBJ --query SSEKMSKeyId --output text

# 3. SSE-C is refused; DSSE-KMS is accepted when a rule demands two layers
aws s3api put-object --bucket $BUCKET --key invoices/ssec-test.pdf --body invoice.pdf --sse-customer-algorithm AES256 --sse-customer-key 0123456789abcdef0123456789abcdef
aws s3api put-object --bucket $BUCKET --key invoices/dsse-test.pdf --body invoice.pdf --server-side-encryption aws:kms:dsse --ssekms-key-id "$KEY_ARN" --query '[ServerSideEncryption,BucketKeyEnabled]' --output text

# 4. Share one invoice for five minutes
URL=$(aws s3 presign s3://$BUCKET/$OBJ --expires-in 300)
echo "$URL" | tr '?&' '\\n\\n' | grep -E '^X-Amz-(Algorithm|Expires|SignedHeaders)='
curl -s -o /dev/null -w 'within 5 minutes: %{http_code}\\n' "$URL"

# 5. Three ways a link fails: expired, longer than 7 days, tampered with
SHORT=$(aws s3 presign s3://$BUCKET/$OBJ --expires-in 2); sleep 4
curl -s "$SHORT" | grep -o '<Message>[^<]*'
EIGHT_DAYS=$(aws s3 presign s3://$BUCKET/$OBJ --expires-in 691200)
curl -s "$EIGHT_DAYS" | grep -o '<Message>[^<]*'
curl -s "\${URL/INV-2026-000187/INV-2026-000188}" | grep -o '<Code>[^<]*'`, run: { id: 'm06-l5-kms-presign', env: 'emulator', transcript: true } }
      ],
      after: `What to notice:
- **A new bucket already encrypts** (\`SSEAlgorithm: AES256\`) and already blocks SSE-C (\`BlockedEncryptionTypes\`). The new default kept that block because the configuration lists it; include \`BlockedEncryptionTypes\` whenever you rewrite the encryption configuration, so the block stays explicit.
- **\`aws:kms\` with the bucket key on** for the upload, and the key ARN in \`head-object\`. The DSSE-KMS upload shows \`None\` for the bucket key: DSSE-KMS never uses one.
- **SSE-C was refused** with a message that names the block, which is how you will meet the April 2026 change in older code.
- **The URL carries its own limits.** \`X-Amz-Expires=300\` and \`X-Amz-SignedHeaders=host\` are part of what was signed, and nothing about the URL is stored anywhere in AWS.
- **Three failures, three errors.** The expired URL got "Request has expired". The 8-day URL was signed without complaint by the CLI, but S3 refused it. The tampered key got \`SignatureDoesNotMatch\`, because the key is part of the signature.`
    },
    {
      title: 'A store owner\'s phone uploads a photo, and the image worker is told',
      intro: `The upload path from the sequence diagram, in four steps against AWS Emulator; run them in order. Step 1 wires kl-product-images-7f3a to the queue kl-image-events. Step 2 is the Java code for a presigned PUT and GET (the API signs, the "phone" uploads with plain HTTPS). Step 3 does the same upload as a presigned POST with limits, in Python. Step 4 reads the events and adds an EventBridge rule.`,
      tabs: [
        { label: 'queue-policy.json', lang: 'json', file: 'queue-policy.json', code: `{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "AllowS3FromKlProductImagesOnly",
    "Effect": "Allow",
    "Principal": { "Service": "s3.amazonaws.com" },
    "Action": "sqs:SendMessage",
    "Resource": "QUEUE_ARN",
    "Condition": {
      "ArnLike": { "aws:SourceArn": "arn:aws:s3:::kl-product-images-7f3a" },
      "StringEquals": { "aws:SourceAccount": "ACCOUNT_ID" }
    }
  }]
}` },
        { label: 'notification.json', lang: 'json', file: 'notification.json', code: `{
  "QueueConfigurations": [{
    "Id": "new-product-photos",
    "QueueArn": "QUEUE_ARN",
    "Events": ["s3:ObjectCreated:*"],
    "Filter": { "Key": { "FilterRules": [
      { "Name": "prefix", "Value": "stores/" },
      { "Name": "suffix", "Value": ".jpg" }
    ] } }
  }]
}` },
        { label: '1 · Queue and notification', lang: 'bash', code: `BUCKET=kl-product-images-7f3a
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
aws s3api create-bucket --bucket $BUCKET --create-bucket-configuration LocationConstraint=ap-south-1 --query Location --output text
QUEUE_URL=$(aws sqs create-queue --queue-name kl-image-events --query QueueUrl --output text)
QUEUE_ARN=$(aws sqs get-queue-attributes --queue-url $QUEUE_URL --attribute-names QueueArn --query Attributes.QueueArn --output text)
sed "s/QUEUE_ARN/$QUEUE_ARN/" notification.json > notification-final.json

# 1. Without a queue policy, S3 refuses to save the configuration
aws s3api put-bucket-notification-configuration --bucket $BUCKET --notification-configuration file://notification-final.json

# 2. Let S3 send, but only for this bucket in this account
sed -e "s/QUEUE_ARN/$QUEUE_ARN/" -e "s/ACCOUNT_ID/$ACCOUNT/" queue-policy.json > queue-policy-final.json
jq -n --rawfile p queue-policy-final.json '{Policy: $p}' > queue-attributes.json
aws sqs set-queue-attributes --queue-url $QUEUE_URL --attributes file://queue-attributes.json
aws s3api put-bucket-notification-configuration --bucket $BUCKET --notification-configuration file://notification-final.json

# 3. S3 proves the wiring with a test event: read it, then delete it
MSG=$(aws sqs receive-message --queue-url $QUEUE_URL --wait-time-seconds 5)
echo "$MSG" | jq -c '.Messages[0].Body | fromjson | {Event, Bucket}'
aws sqs delete-message --queue-url $QUEUE_URL --receipt-handle "$(echo "$MSG" | jq -r '.Messages[0].ReceiptHandle')"`, run: { id: 'm06-l5-notify', env: 'emulator', transcript: true } },
        { label: '2 · Presigned PUT and GET (Java)', lang: 'java', code: `import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;

public class PhotoUpload {
  static final String BUCKET = "kl-product-images-7f3a";
  static final String KEY = "stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg";

  public static void main(String[] args) throws Exception {
    HttpClient http = HttpClient.newHttpClient();
    try (S3Presigner presigner = S3Presigner.create()) {
      // API side: the user is authenticated and owns ST-PUN-0042, so sign one PUT for 10 minutes.
      var put = presigner.presignPutObject(r -> r
          .signatureDuration(Duration.ofMinutes(10))
          .putObjectRequest(o -> o.bucket(BUCKET).key(KEY).contentType("image/jpeg")));
      System.out.println("signed headers: " + put.signedHeaders().keySet());

      // Phone side: a plain HTTPS PUT, with no AWS credentials and no SDK.
      byte[] photo = new byte[48_000];   // stands in for a 48 KB JPEG
      System.out.println("PUT as image/jpeg: " + send(http, put.url().toURI(), "image/jpeg", photo));
      System.out.println("PUT as text/html:  " + send(http, put.url().toURI(), "text/html", photo));

      // A short GET link for the store owner's preview screen.
      var get = presigner.presignGetObject(r -> r
          .signatureDuration(Duration.ofMinutes(5))
          .getObjectRequest(o -> o.bucket(BUCKET).key(KEY)));
      var resp = http.send(HttpRequest.newBuilder(get.url().toURI()).build(), HttpResponse.BodyHandlers.ofByteArray());
      System.out.println("GET: " + resp.statusCode() + ", " + resp.body().length + " bytes");

      // The SDK refuses an expiry beyond the SigV4 limit before anything is sent.
      try {
        presigner.presignGetObject(r -> r.signatureDuration(Duration.ofDays(8))
            .getObjectRequest(o -> o.bucket(BUCKET).key(KEY)));
      } catch (IllegalArgumentException e) {
        System.out.println("8 days: " + e.getMessage());
      }
    }
  }

  static int send(HttpClient http, URI url, String contentType, byte[] body) throws Exception {
    var request = HttpRequest.newBuilder(url).header("Content-Type", contentType)
        .PUT(HttpRequest.BodyPublishers.ofByteArray(body)).build();
    return http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
  }
}`, run: { id: 'm06-l5-java-presign', env: 'java', emulator: true, timeout: 240 } },
        { label: '3 · Presigned POST with limits (Python)', lang: 'python', code: `"""Presigned POST: the signed policy limits the key, the content type and the size of an upload."""
import os

import boto3
import urllib3

s3 = boto3.client('s3')
post = s3.generate_presigned_post(
    Bucket='kl-product-images-7f3a',
    Key='stores/ST-PUN-0042/products/PR-DAL-1KG/original.jpg',
    Conditions=[
        ['starts-with', '$Content-Type', 'image/'],
        ['content-length-range', 1, 5 * 1024 * 1024],   # 1 byte to 5 MiB
    ],
    ExpiresIn=600,
)
print('form fields the phone must send:', ', '.join(sorted(post['fields'])))

# AWS_CA_BUNDLE is set only for AWS Emulator; in AWS the default trust store is used.
http = urllib3.PoolManager(ca_certs=os.environ.get('AWS_CA_BUNDLE'))


def upload(filename, content_type, size):
    fields = dict(post['fields'])
    fields['Content-Type'] = content_type
    fields['file'] = (filename, bytes(size), content_type)   # the file must be the last field
    resp = http.request('POST', post['url'], fields=fields)
    body = resp.data.decode()
    error = body.split('<Code>')[1].split('<')[0] if '<Code>' in body else ''
    print(f'{filename:<11} {content_type:<10} {size:>9,} bytes -> {resp.status} {error}')


upload('front.jpg', 'image/jpeg', 180_000)
upload('front.jpg', 'image/jpeg', 6_000_000)
upload('front.html', 'text/html', 2_000)`, run: { id: 'm06-l5-post', env: 'python', emulator: true } },
        { label: '4 · Events and EventBridge', lang: 'bash', code: `BUCKET=kl-product-images-7f3a
QUEUE_URL=$(aws sqs get-queue-url --queue-name kl-image-events --query QueueUrl --output text)

# 1. The worker's view: one message per new object, with the key and the size
for i in 1 2; do
  aws sqs receive-message --queue-url $QUEUE_URL --wait-time-seconds 3 --max-number-of-messages 10 --query 'Messages[].Body' --output json |
    jq -r '.[]? | fromjson | .Records[0] | [.eventName, .s3.object.key, .s3.object.size] | @tsv'
done

# 2. Turn EventBridge on. The call replaces the whole configuration, so send both parts
jq '. + {EventBridgeConfiguration: {}}' notification-final.json > notification-with-eb.json
aws s3api put-bucket-notification-configuration --bucket $BUCKET --notification-configuration file://notification-with-eb.json
aws s3api get-bucket-notification-configuration --bucket $BUCKET --query '{queues: length(QueueConfigurations), eventBridge: EventBridgeConfiguration}' --output json

# 3. A rule S3's own filters cannot express: any photo larger than 1 MiB goes to a review queue
REVIEW_URL=$(aws sqs create-queue --queue-name kl-large-photo-review --query QueueUrl --output text)
REVIEW_ARN=$(aws sqs get-queue-attributes --queue-url $REVIEW_URL --attribute-names QueueArn --query Attributes.QueueArn --output text)
RULE_ARN=$(aws events put-rule --name kl-large-photos --event-pattern '{"source":["aws.s3"],"detail-type":["Object Created"],"detail":{"bucket":{"name":["kl-product-images-7f3a"]},"object":{"size":[{"numeric":[">",1048576]}]}}}' --query RuleArn --output text)
jq -n --arg q "$REVIEW_ARN" --arg r "$RULE_ARN" '{Policy: ({Version: "2012-10-17", Statement: [{Effect: "Allow", Principal: {Service: "events.amazonaws.com"}, Action: "sqs:SendMessage", Resource: $q, Condition: {ArnEquals: {"aws:SourceArn": $r}}}]} | tostring)}' > review-attributes.json
aws sqs set-queue-attributes --queue-url $REVIEW_URL --attributes file://review-attributes.json
aws events put-targets --rule kl-large-photos --targets Id=review,Arn=$REVIEW_ARN --query FailedEntryCount
head -c 2500000 /dev/urandom > shelf.jpg
aws s3 cp shelf.jpg s3://$BUCKET/stores/ST-HYD-0007/products/PR-RICE-10KG/original.jpg --quiet
aws sqs receive-message --queue-url $REVIEW_URL --wait-time-seconds 10 --query 'Messages[0].Body' --output text | jq -c '{type: ."detail-type", key: .detail.object.key, size: .detail.object.size}'`, run: { id: 'm06-l5-events', env: 'emulator', transcript: true } }
      ],
      after: `What to notice:
- **S3 refused the notification until the queue policy allowed it**, then proved the wiring with \`s3:TestEvent\`. The \`aws:SourceArn\` and \`aws:SourceAccount\` conditions mean no other bucket, and no other account, can use S3 to write into this queue: the confused-deputy protection from {{lesson:m02-l3}}.
- **The PUT URL fixed the content type.** The same URL sent as \`text/html\` got 403, because \`content-type\` was a signed header. The SDK refused an 8-day expiry before sending anything.
- **The POST policy enforced size and type**: 180 KB accepted (204), 6 MB rejected (\`EntityTooLarge\`), HTML rejected (\`AccessDenied\`, a policy condition failed). A presigned PUT cannot express those limits.
- **Two events, not five uploads.** Only the successful uploads created objects, so only they produced \`ObjectCreated:Put\` and \`ObjectCreated:Post\`. Each event carries the key and the size, so the worker never lists the bucket.
- **EventBridge filtered on size**, which S3's prefix and suffix filters cannot do, and the queue configuration survived because the whole configuration was written back with both parts.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `The catalogue API runs on ECS. At 10:00 it signs a GET URL for a product photo with an expiry of 604,800 seconds (7 days), using its task role's temporary credentials, which expire at 11:00. A store owner opens the link at 18:00 the same day. What happens?`, options: [
      { text: 'S3 refuses it: the URL stopped working when the credentials that signed it expired at 11:00.', correct: true, why: 'A presigned URL is valid until its expiry or until the signing credentials expire, whichever comes first. Seven days is only possible with long-term IAM user keys.' },
      { text: 'The photo downloads, because the URL is valid for 7 days.', correct: false, why: 'The expiry you ask for is a maximum, not a promise. The temporary credentials ended at 11:00 and took the URL with them.' },
      { text: 'S3 refuses it with "X-Amz-Expires must be less than a week".', correct: false, why: '604,800 seconds is exactly the SigV4 maximum and is accepted; 604,801 would be refused.' },
      { text: 'The photo downloads, because ECS refreshes the task role credentials automatically.', correct: false, why: 'The task receives new credentials, but the URL was signed with the old ones and still refers to them.' }
    ] },
    { type: 'mcq', prompt: `A store owner's phone must upload one product photo: at most 5 MB, an image type only, and only under its own store's prefix. Which request should the API sign?`, options: [
      { text: 'A presigned POST whose policy has content-length-range, a starts-with condition on Content-Type and a condition on the key', correct: true, why: 'Only a POST policy can express a size range and prefix or type rules, and S3 rejects any upload that breaks a condition.' },
      { text: 'A presigned PUT with Content-Type signed', correct: false, why: 'It fixes the key and the type, but cannot say "at most 5 MB": signing Content-Length pins one exact size, not a range.' },
      { text: 'A presigned GET for the store\'s prefix', correct: false, why: 'GET downloads, and a presigned URL is always for one key, never a whole prefix.' },
      { text: 'Temporary credentials from AssumeRole, handed to the phone', correct: false, why: 'That gives the phone everything the role may do for the whole session, not one upload, and still cannot limit the size.' }
    ] },
    { type: 'fill', prompt: `S3 event notifications cannot deliver directly to an SQS ___ queue. To reach one, turn on ___ for the bucket and add a rule with that queue as the target.`, answers: [['FIFO', 'fifo'], ['EventBridge', 'Amazon EventBridge', 'eventbridge']], explain: `Direct destinations are SQS standard queues, SNS topics, Lambda functions and EventBridge. EventBridge rules can target FIFO queues, filter on any field of the event and fan out to many targets.` }
  ],
  mistakes: [
    { mistake: `Switching a bucket to SSE-KMS with a customer managed key and forgetting the readers.`, fix: `Their GETs now fail with AccessDenied that looks like an S3 problem. Give readers \`kms:Decrypt\` (and writers \`kms:GenerateDataKey\`) on the key, in the key policy or their identity policies, and look for the denied KMS call in CloudTrail.` },
    { mistake: `Generating 7-day presigned URLs from an IAM user's access keys "because role URLs expire too soon".`, fix: `Long-term keys are the larger risk. Sign short URLs on demand from a role (minutes for uploads), and let the app ask for a fresh URL when one expires.` },
    { mistake: `Posting a presigned URL in a WhatsApp group, a log line or an analytics tag.`, fix: `Anyone holding it can use it until it expires, as often as they like. Keep expiries short, strip query strings from logs, and cap signature age with \`s3:signatureAge\` in the bucket policy.` },
    { mistake: `A Lambda function triggered by ObjectCreated writes its thumbnail into the same prefix.`, fix: `It triggers itself in a loop and you pay for every turn. Trigger on the upload prefix (or a suffix such as original.jpg) and write to thumbnails/, or use a second bucket.` },
    { mistake: `Running put-bucket-notification-configuration with only the new destination.`, fix: `The call replaces the whole configuration and silently removes the existing queues, topics, functions or EventBridge setting. Read the current configuration, merge, and write it back, or manage it in CloudFormation or CDK.` }
  ],
  production: `### Encryption, links and events in production
- **Choose encryption by who must be able to read.** Product images: SSE-S3, since CloudFront serves them anyway. Invoices and KYC documents: SSE-KMS with a customer managed key (alias/kl-invoices) and a bucket key. The key costs {{price:kms.key.month}}; with a bucket key the request charges ({{price:kms.requests.10k}}) stay small and you stay far below KMS request quotas.
- **Make the policy enforce the choice.** Default encryption applies when a request names no encryption. A bucket policy that denies \`s3:PutObject\` unless \`s3:x-amz-server-side-encryption-aws-kms-key-id\` is your key stops uploads that name another key.
- **Issue links per user, and record them.** The API authorises the user, then signs one URL for one object with a short expiry. Signing makes no AWS call, so log each issuance yourself (user, key, expiry, signing session); CloudTrail data events show the signer when the URL is used. For downloads at scale, CloudFront signed URLs ({{lesson:m04-l3}}) cache at the edge and keep the bucket private behind OAC.
- **Treat events as a stream that can repeat and arrive late.** Send them to SQS with a DLQ, make the worker idempotent (bucket, key, version ID or sequencer), and alarm on \`ApproximateAgeOfOldestMessage\`. Use EventBridge when several consumers need different filters, or when you want archive and replay; it adds a hop and has its own pricing.`,
  deeper: `### Client-side encryption in Java
The Amazon S3 Encryption Client for Java wraps the normal S3 client. It asks KMS for a data key, encrypts the object locally with AES-GCM, stores the encrypted data key with the object's metadata, and reverses the steps on download: the envelope pattern from {{lesson:m02-l6}}, run inside your process. S3 holds only ciphertext, so server-side features that read object content cannot help you, and losing the KMS key loses the data.

### Why SSE-C is now blocked by default
With SSE-C the caller sends an AES-256 key with every request and S3 discards it after use. Attackers with stolen credentials have used this to re-encrypt objects with keys only they hold, then demand payment. Since April 2026, new buckets, and existing buckets in accounts that held no SSE-C objects, reject SSE-C writes. \`BlockedEncryptionTypes\` in the bucket's default encryption controls it; set it to \`NONE\` only for a workload that truly needs SSE-C.

### What a POST policy contains
The \`policy\` form field is base64-encoded JSON with an \`expiration\` time and a list of \`conditions\`: exact matches such as \`{"bucket": "kl-product-images-7f3a"}\`, prefix rules such as \`["starts-with", "$key", "stores/ST-PUN-0042/"]\`, and \`["content-length-range", 1, 5242880]\`. The signature covers the policy, not the file, so the phone chooses the bytes but cannot break the rules.

### Ordering events for one key
Events can arrive late and out of order. For two events about the same key, the one with the greater \`sequencer\` value happened later, so a worker that keeps an index stores the sequencer with each key and ignores older events. Sequencers are not comparable across different keys.`,
  interview: {
    answer: `I keep the bucket private and let the phone upload directly with a presigned request. The API authenticates the store owner, checks they own the store and product, then signs a request for one key under that store's prefix with an expiry of a few minutes. I prefer presigned POST, because its policy can cap the size and require an image content type. Objects are encrypted with SSE-S3 for images, or SSE-KMS with a bucket key for documents. An event notification puts a message on SQS, and an idempotent worker writes thumbnails to a separate prefix, with a DLQ for failures. Downloads go through CloudFront with origin access control, or short presigned GETs.`,
    followups: [
      { q: 'Why might a presigned URL fail before its expiry time?', a: 'It runs with the signer\'s permissions at the moment of use. It fails if the signing credentials have expired (role sessions cap it), the signer lost the permission, a bucket policy or SCP now denies, the KMS key policy denies, or the request differs from what was signed, such as another key, method or header. A badly wrong clock on the signing machine can also break it.' },
      { q: 'SSE-S3 or SSE-KMS for GST invoices, and what does the choice cost?', a: 'SSE-KMS with a customer managed key. Reading then needs kms:Decrypt as well as s3:GetObject, so only the billing roles can read, every use is logged, and an auditor account can be granted access through the key policy. It costs the key\'s monthly fee plus KMS requests, which a bucket key cuts by up to 99 percent.' }
    ]
  },
  recall: {
    line: 'SSE-S3 by default; SSE-KMS plus a bucket key when a second permission and an audit trail matter; a presigned URL is the signer\'s permission, at most 7 days and never longer than the signing credentials; events arrive at least once in SQS, SNS, Lambda or EventBridge.',
    cards: [
      { front: 'What limits how long a presigned URL works?', back: 'The expiry you set (SigV4: at most 7 days; console: up to 12 hours) and the life of the credentials that signed it, whichever ends first. Removing the signer\'s permission also stops it.' },
      { front: 'What does a bucket key change?', back: 'S3 derives object data keys from a short-lived bucket-level key, cutting KMS requests by up to 99 percent. CloudTrail shows the bucket ARN as the encryption context. Not available with DSSE-KMS.' },
      { front: 'put-bucket-notification-configuration fails with "Unable to validate the following destination configurations". Why?', back: 'The destination\'s resource policy does not let s3.amazonaws.com deliver. Add a queue, topic or function policy pinned with aws:SourceArn and aws:SourceAccount.' }
    ]
  },
  quick: [
    { id: 'm06-l5-q1', type: 'single', stem: 'Which statement about presigned URLs is true?', options: [
      { text: 'They carry the permissions of the principal that signed them, checked when the URL is used.', correct: true, why: 'Signing is local; S3 evaluates the signer\'s identity policy, the bucket policy and any KMS key policy at request time.' },
      { text: 'S3 records each URL when it is created, so you can revoke a single URL.', correct: false, why: 'No AWS call is made when signing, so there is nothing to revoke. You can only remove the signer\'s permission or credentials.' },
      { text: 'A URL signed with a role session can stay valid for 7 days.', correct: false, why: 'It ends when the session\'s credentials expire, however long an expiry you asked for.' },
      { text: 'Each URL can be used only once.', correct: false, why: 'It can be used any number of times until it expires.' }
    ] },
    { id: 'm06-l5-q2', type: 'multi', stem: 'Which of these can an S3 event notification target directly? Select all that apply.', options: [
      { text: 'An SQS standard queue', correct: true, why: 'With a queue policy that lets s3.amazonaws.com send messages.' },
      { text: 'A Lambda function', correct: true, why: 'With a function resource policy that lets S3 invoke it.' },
      { text: 'An SNS topic', correct: true, why: 'With a topic policy that lets S3 publish.' },
      { text: 'Amazon EventBridge', correct: true, why: 'One switch per bucket sends every event to the default event bus, where rules choose them.' },
      { text: 'An SQS FIFO queue', correct: false, why: 'Not supported as a direct destination; route through EventBridge.' },
      { text: 'A Kinesis data stream', correct: false, why: 'Not a direct destination; EventBridge or Lambda can forward events to Kinesis.' }
    ] },
    { id: 'm06-l5-q3', type: 'short', stem: 'What is the longest expiry, in seconds, that a SigV4 presigned URL can have?', accept: ['604800', '604,800', '604 800', 're:^\\s*604[ ,]?800(\\s*s(econds)?)?\\s*$'], explain: 'Seven days: 7 × 24 × 3,600 = 604,800 seconds. S3 rejects anything longer, and URLs signed with temporary credentials end sooner, when those credentials expire.' }
  ],
  refs: [
    { title: 'Download and upload objects with presigned URLs (Amazon S3 User Guide)', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html' },
    { title: 'Reducing the cost of SSE-KMS with Amazon S3 Bucket Keys (Amazon S3 User Guide)', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/bucket-key.html' },
    { title: 'Amazon S3 Event Notifications (Amazon S3 User Guide)', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/EventNotifications.html' }
  ]
}]);
