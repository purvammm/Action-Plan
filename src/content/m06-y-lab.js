/* Module 6 lab: the KiranaLoop product-image pipeline. A private, versioned bucket with lifecycle rules, a Java CLI
   that signs presigned PUT and GET URLs, and S3 event notifications to SQS with a dead-letter queue.
   Files in labs/m06-images/. */
COURSE.extendModule('m06', {
  lab: {
    id: 'm06-lab',
    title: 'The KiranaLoop product-image pipeline',
    minutes: 60,
    project: 'P2',
    milestone: 'M6 storage',
    billing: { hourly: false },
    goal: `Build the path a product photo takes at KiranaLoop, from a store owner's phone to the image worker, with nothing public on the way. You create the bucket kl-product-images-<suffix> with Block Public Access, ACLs disabled, versioning, a TLS-only bucket policy and lifecycle rules; the queue kl-image-events-q with its dead-letter queue kl-image-events-dlq; and an event notification that connects them. Then you use kl-images, a small Java CLI on the AWS SDK for Java 2.x, to sign presigned PUT and GET URLs and to consume the S3 events, and you watch an upload succeed, the same URL fail once it has expired, and the event arrive in the queue.`,
    done: `An upload with \`curl\` through a presigned PUT URL signed by kl-images returns HTTP 200; the same URL returns 403 with "Request has expired" once its lifetime has passed; \`aws s3api get-bucket-policy-status\` reports \`IsPublic: false\`; and kl-image-events-q receives the ObjectCreated event for the upload, which \`./kl-images.sh events\` prints and deletes. \`verify.sh\` checks these four live, together with versioning, all four Block Public Access settings, the lifecycle rules, the queue policy and the notification, and after \`cleanup.sh\` the sweep is clean.`,
    ran: `Tested on 26 December 2026 in the build sandbox, which has no AWS account. In the example runner: the Maven build of \`solution/\` (Java 25, AWS SDK for Java 2.x {{fact:versions.sdkJava}}) with its 20 unit tests, which check the key layout, the URL the SDK signs for AWS itself (virtual-hosted host, key, expiry, signed Content-Type) and the parsing of S3 event messages; then, against AWS Emulator 1.0.1367: \`solution/setup-pipeline.sh\`, a presigned PUT with \`curl\` (200, and \`SignatureDoesNotMatch\` for another Content-Type), the same URL after its 15 seconds (403, "Request has expired"), a presigned GET, \`get-bucket-policy-status\`, an anonymous GET (403), a public policy refused by Block Public Access, a restore by copying an old version, the lifecycle expiry header of a tagged photo, the Java consumer reading and deleting the events, \`starter/setup-pipeline.sh\` stopping at EXERCISE 1, \`verify.sh\` (every check passed) and \`cleanup.sh\` with the sweep. The starter was also built by hand: it compiles, the tests of EXERCISE 4 and 5 are skipped until you enable them, and the CLI stops with the message of each exercise. All scripts pass \`bash -n\` and shellcheck 0.12.0. Not run, because they need a real account: the steps in your account, \`aws login\` credentials in the Java CLI (the SDK's \`signin\` module is on its classpath for that), the 15-minute versioning propagation, real delivery times of events, and IAM decisions, which the emulator does not evaluate. The emulator accepts the bucket policy's \`s3:signatureAge\` and \`aws:SecureTransport\` statements but cannot show them working: it ignores the signature-age condition, and it serves HTTPS only, so a plain HTTP request never reaches it.`,
    setup: [
      `You need the Module 1 baseline (the \`kl-dev\` profile and the sweep), Java 25, Maven 3.10, \`jq\` and \`curl\` in WSL 2, and AWS Emulator for the rehearsal. Work in \`labs/m06-images\`. Nothing in this lab is billed by the hour: S3 and SQS charge per request and per GB stored, so the whole lab costs about {{cost:s3.standard.gbmonth * 0.002 + s3.put.1k * 0.1 + s3.get.1k * 0.2 + sqs.standard.million * 0.0003 + data.internet.out.gb * 0.001}}, a month of storage included, so leaving it running changes almost nothing.

**Three terminals.** Terminal 1 talks to your account (\`aws login\`, \`AWS_PROFILE=kl-dev\`). Terminal 2 runs \`aws-emulator\`. Terminal 3 is pointed at the emulator with \`source ../tools/emulator-env.sh\` and is where you rehearse. Keep them apart: emulator-env.sh unsets your real credentials in its own shell only.

**What is ready-made, and what you write.** \`create-bucket.sh\` creates the bucket with its tags, all four {{term:Block Public Access}} settings, {{term:Object Ownership}} set to BucketOwnerEnforced and {{term:versioning}}. \`solution/setup-pipeline.sh\` adds the {{term:bucket policy}}, the {{term:lifecycle rule}}s, both queues, the queue policy and the {{term:S3 event notification}}, from four JSON files next to it. \`kl-images.sh\`, a wrapper around \`java -jar\`, runs the Java CLI. \`starter/\` holds the same files with five EXERCISE gaps: three in the JSON files (lifecycle, queue policy, notification) and two in the Java code (signing the upload URL, turning an event message into records). You rehearse with \`solution/\` first, then write your own and run it.`,
      { type: 'diagram', id: 'm06-lab-d1', title: 'The product-image pipeline you build', desc: 'On the left, outside AWS: kl-images presign-put signs a presigned PUT URL on your laptop with your credentials, without calling AWS, and hands it to the store owner\'s phone (curl in this lab). The phone sends PUT stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg over HTTPS to the bucket kl-product-images-<suffix> in ap-south-1, which has Block Public Access on, ACLs disabled, versioning and lifecycle rules. Its bucket policy refuses plain HTTP and upload signatures older than 15 minutes. Anyone without a signed URL gets 403. For each new original.jpg under stores/, S3 sends an ObjectCreated event to the queue kl-image-events-q, whose queue policy lets only s3.amazonaws.com send, and only for this bucket in this account. The worker, kl-images events, receives messages with long polling and deletes each one it has handled. A message that fails five receives moves to the dead-letter queue kl-image-events-dlq.', w: 4, h: 3,
        groups: [
          { label: 'ap-south-1 · your account', from: [1, 0], to: [3, 2], kind: 'region' }
        ],
        nodes: [
          { id: 'cli', label: 'kl-images presign-put', sub: 'signs locally, no AWS call', icon: 'laptop', at: [0, 0] },
          { id: 'phone', label: 'Store owner\'s phone', sub: 'curl in this lab', icon: 'phone', at: [0, 1] },
          { id: 'anon', label: 'Anyone without a URL', sub: 'no signature', icon: 'internet', at: [0, 2], tone: 'bad' },
          { id: 'bpol', label: 'Bucket policy', sub: 'TLS only · signatures ≤ 15 min', icon: 'shield', at: [1, 0] },
          { id: 'bucket', label: 'kl-product-images-<suffix>', sub: 'BPA on · versioning · lifecycle', icon: 'bucket', at: [1, 1], tone: 'accent' },
          { id: 'qpol', label: 'Queue policy', sub: 's3.amazonaws.com, this bucket only', icon: 'lock', at: [2, 0] },
          { id: 'queue', label: 'kl-image-events-q', sub: 'long polling 20 s · SSE-SQS', icon: 'queue', at: [2, 1] },
          { id: 'dlq', label: 'kl-image-events-dlq', sub: 'after 5 failed receives', icon: 'queue', at: [2, 2], tone: 'muted' },
          { id: 'worker', label: 'kl-images events', sub: 'deletes what it handled', icon: 'server', at: [3, 1] }
        ],
        edges: [
          { from: 'cli', to: 'phone', label: 'presigned PUT URL', style: 'dashed' },
          { from: 'phone', to: 'bucket', label: 'PUT …/original.jpg' },
          { from: 'anon', to: 'bucket', label: '403', style: 'dashed' },
          { from: 'bpol', to: 'bucket', style: 'dotted' },
          { from: 'bucket', to: 'queue', label: 'ObjectCreated' },
          { from: 'qpol', to: 'queue', style: 'dotted' },
          { from: 'queue', to: 'worker', label: 'receive, delete' },
          { from: 'queue', to: 'dlq', label: 'redrive', style: 'dotted' }
        ] },
      { type: 'table', caption: 'Names and key layout used in this lab', head: ['Thing', 'Name or value', 'Why'], rows: [
        ['Bucket', '`kl-product-images-$KL_SUFFIX`', 'Bucket names are global; your suffix from lesson 6.1 makes it yours. In AWS Emulator it defaults to `7f3a`'],
        ['Upload key', '`stores/<storeId>/products/<productId>/original.jpg`', 'Store first, so policies, lifecycle filters and listings can work per store and the request rate spreads over many prefixes (lesson 6.1)'],
        ['Derived images', '`stores/<storeId>/products/<productId>/w320.jpg`', 'Written by the image worker in later modules; the notification\'s suffix filter `/original.jpg` never matches them, so the worker cannot trigger itself'],
        ['IDs in keys', '`ST-PUN-0042`, `PR-ATTA-5KG`, checked against a pattern', 'kl-images builds every key from validated IDs and never accepts a key from the client, so `../` or another store\'s prefix cannot get in'],
        ['Queues', '`kl-image-events-q`, dead-letter queue `kl-image-events-dlq`', 'The naming of the Module 9 queues: `-q` and `-dlq`'],
        ['Notification', '`new-product-photos`: `s3:ObjectCreated:*`, prefix `stores/`, suffix `/original.jpg`', 'Every way an original arrives (PUT, POST, copy, multipart upload) starts the pipeline'],
        ['Lifecycle rules', '`originals-cool-down`, `rejected-photos-expire`, `versions-and-uploads-hygiene`', 'Cheaper classes for old originals, a moderation tag that expires photos, and the clean-up every versioned bucket needs'],
        ['Moderation tag', '`kl-review=rejected`', 'An object tag; a lifecycle rule filters on it']
      ] },
      `**Decisions to notice.**

- **Private bucket, short signed URLs.** The phone never gets AWS credentials and the bucket never becomes public. A {{term:presigned URL}} lends the signer's permission for one request on one key, for minutes. The bucket policy adds a second limit that the signer cannot lift: S3 refuses any upload whose signature is more than 15 minutes old (\`s3:signatureAge\` greater than 900,000 milliseconds), even if someone signs a URL for seven days by mistake.
- **SSE-S3 and SSE-SQS.** Product photos end up on the storefront through CloudFront, so a second key permission would protect nothing; the default {{term:SSE-S3}} stays. The queue uses SSE-SQS, which S3 can send to with no extra setup. An SSE-KMS queue would need a customer managed key whose key policy lets \`s3.amazonaws.com\` call \`kms:GenerateDataKey\` and \`kms:Decrypt\`, because the AWS managed key \`aws/sqs\` cannot be changed.
- **Versioning needs a head start.** After versioning is enabled on a bucket for the first time, it can take up to 15 minutes to reach every part of S3, and AWS recommends waiting that long before the first PUT or DELETE; until then a GET for a new object can return 404. So you create the bucket in your account first and rehearse while the setting spreads.
- **No NewerNoncurrentVersions.** Lesson 6.2's rules kept the newest two old versions of each photo. Here every noncurrent version is deleted 30 days after it was replaced or deleted. Keeping "the newest one" would keep the last version of every *deleted* photo, rejected ones included, for as long as the bucket exists, because a delete marker is not a newer noncurrent version.`
    ],
    steps: [
      { title: 'Build kl-images and see what it can do', md: `kl-images is a small Maven project in the package \`com.kiranaloop.images\`: Java 25 and the AWS SDK for Java 2.x {{fact:versions.sdkJava}}, pinned through the SDK's bill of materials. Build the complete version in \`solution/\`; you rehearse with it, then write your own in \`starter/\`. \`mvn -q -B package\` compiles, runs the unit tests and copies the SDK jars to \`target/lib\`, so that \`java -jar\` finds them; \`./kl-images.sh\` then runs the jar. The tests sign URLs with made-up keys and no network, which works because signing is local arithmetic. Besides \`s3\` and \`sqs\`, the POM pulls in \`s3-event-notifications\` (typed S3 event records) and \`signin\`, which lets the SDK's default credentials chain use a profile created by \`aws login\`. The first build downloads about 17 MB of SDK jars from Maven Central, plus the Maven plugins it does not have yet.`,
        code: { lang: 'bash', code: `(cd solution && mvn -q -B package)
grep -h 'Tests run' solution/target/surefire-reports/*.txt
ls -l solution/target/kl-images.jar | awk '{ print $5 " bytes", $NF }'
ls solution/target/lib | wc -l
./kl-images.sh help`, run: { id: 'm06-lab-build', env: 'bash', transcript: true, cwd: 'labs/m06-images', timeout: 600 } },
        expect: `Three test classes with 20 tests and no failures, a jar of about 18 KB with about 50 jars beside it in \`target/lib\`, and the usage text: \`presign-put\`, \`presign-get\` and \`events\`.` },
      { title: 'Read the code that signs and the code that consumes', md: `Two methods carry the lab. \`UploadLinks.presignPut\` signs one PutObject request with the Content-Type in the signature; \`S3Presigner\` makes no network call and stores nothing, so AWS has no record of the URL until someone uses it. \`ImageEvents.drain\` long-polls the queue, turns each message into records with \`S3EventNotification.fromJson\`, and deletes a message only after handling it. A message it cannot read stays: it reappears after the visibility timeout (60 s), and after five receives SQS moves it to the dead-letter queue. Every record gives an {{term:idempotency key}} (bucket, key and version ID), because {{term:at-least-once delivery}} means a worker sees some events twice.`,
        code: { lang: 'java', code: `// UploadLinks.java: one key, one content type, a deadline
public PresignedPutObjectRequest presignPut(String key, Duration expiry) {
  checkExpiry(expiry);                     // 1 second to 7 days, the SigV4 limits
  return presigner.presignPutObject(r -> r
      .signatureDuration(expiry)
      .putObjectRequest(o -> o.bucket(bucket).key(key).contentType(CONTENT_TYPE)));   // image/jpeg is signed
}

// ImageEvents.java: delete only what was handled
for (Message m : messages) {
  List<ImageEvent> events;
  try {
    events = parse(m.body());              // S3EventNotification.fromJson; the s3:TestEvent has no records
  } catch (IllegalArgumentException e) {
    kept++;                                // not deleted: back after 60 s, in the DLQ after 5 receives
    continue;
  }
  for (ImageEvent e : events) {
    out.printf("%-18s %s  %,d bytes  (rule %s)%n", e.name(), e.key(), e.size(), e.rule());
    out.printf("%-18s %s%n", "  idempotency key", e.idempotencyKey());   // bucket/key#versionId
  }
  sqs.deleteMessage(r -> r.queueUrl(queueUrl).receiptHandle(m.receiptHandle()));
}`, illustrative: 'An excerpt of solution/src/main/java/com/kiranaloop/images/; the Maven build in the previous step compiles and unit-tests these methods, and the steps below run them against AWS Emulator.' },
        expect: `Notice what the CLI never does: it never accepts a key from the caller (\`ImageKeys\` builds it from a validated store and product ID), and it never deletes a message it could not handle.` },
      { title: 'Create the bucket in your account first', md: `In terminal 1, sign in and create the bucket now, because of the 15-minute versioning rule; you rehearse in the emulator while the setting spreads. An empty bucket costs nothing: the first 2,000 general purpose buckets in an account are free to exist. Use your suffix from lesson 6.1 and keep it for every module. If \`create-bucket.sh\` fails with \`BucketAlreadyExists\`, another AWS account owns that name: bucket names are unique across all accounts, so pick another suffix.`,
        code: { lang: 'bash', code: `aws login --profile kl-dev --remote
export AWS_PROFILE=kl-dev
# Your suffix from lesson 6.1. If you never set one, make one and keep it:
#   export KL_SUFFIX=$(od -An -N3 -tx1 /dev/urandom | tr -d ' ')
echo "KL_SUFFIX=$KL_SUFFIX"
./create-bucket.sh`, illustrative: 'Needs a real AWS account, a browser and your MFA device.' },
        expect: `\`created bucket kl-product-images-<your suffix> in ap-south-1\`, the tags, all four Block Public Access settings \`true\`, \`BucketOwnerEnforced\`, "versioning: Enabled now; in your account, allow up to 15 minutes before the first uploads" and \`default encryption: AES256; blocked types: SSE-C\`.` },
      { title: 'Rehearse in AWS Emulator: build the pipeline', md: `Start AWS Emulator in terminal 2 (\`aws-emulator\`) and point terminal 3 at it with \`source ../tools/emulator-env.sh\`. Read \`solution/setup-pipeline.sh\` and its four JSON files, then run it. The order matters: the dead-letter queue exists before the main queue's redrive policy names it, and the notification comes last, because S3 refuses a notification it cannot deliver. When you save one, S3 checks the queue policy and sends an \`s3:TestEvent\` to prove the wiring. A queue policy can take up to a minute to reach every SQS server, so the script retries a refusal for a minute.`,
        code: { lang: 'bash', code: `solution/setup-pipeline.sh`, run: { id: 'm06-lab-setup', env: 'emulator', transcript: true, cwd: 'labs/m06-images', timeout: 240 } },
        expect: `The bucket with its tags, Block Public Access, \`BucketOwnerEnforced\`, versioning and SSE-S3; the two bucket policy statements; the three lifecycle rules, enabled; both queues, with visibility 60 s, long polling 20 s, four days' retention, SSE-SQS and the dead-letter queue after 5 receives; and the notification \`new-product-photos\` for \`stores/\` and \`/original.jpg\`.` },
      { title: 'Rehearse: upload a photo through a presigned URL and read its event', md: `This is the phone's path. \`./kl-images.sh presign-put\` prints the URL alone on standard output, so \`URL=$(…)\` captures it, and describes it on standard error. \`curl\` plays the phone: plain HTTPS, no AWS credentials, and the Content-Type that was signed. The second \`curl\` sends the same URL with another Content-Type, the way an attacker would try to upload an HTML page. Then the worker reads the queue. A random 180,000-byte file stands in for the photo; S3 never looks inside.`,
        code: { lang: 'bash', code: `source ./lab-env.sh
head -c 180000 /dev/urandom > "$WORK/atta-5kg.jpg"
URL=$(./kl-images.sh presign-put --store ST-PUN-0042 --product PR-ATTA-5KG)
curl -s -o /dev/null -w 'PUT as image/jpeg: %{http_code}\\n' \\
  -H 'Content-Type: image/jpeg' --upload-file "$WORK/atta-5kg.jpg" "$URL"
curl -s -H 'Content-Type: text/html' --upload-file "$WORK/atta-5kg.jpg" "$URL" | grep -o '<Code>[^<]*'
./kl-images.sh events`, run: { id: 'm06-lab-upload', env: 'emulator', transcript: true, cwd: 'labs/m06-images', normalize: [['#[A-Za-z0-9._-]{32}\\b', '#<version>']] } },
        expect: `\`PUT as image/jpeg: 200\`, then \`SignatureDoesNotMatch\` for the HTML attempt (the content type is part of the signature). The worker prints the \`s3:TestEvent\` from the previous step and one \`ObjectCreated:Put\` of 180,000 bytes for the rule \`new-product-photos\`, with its idempotency key, and deletes both. An upload through the URL and its event in the queue: two of the four Done criteria.` },
      { title: 'Rehearse: the same URL after it expires, and a preview link', md: `A presigned URL carries its own deadline: \`X-Amz-Date\` plus \`X-Amz-Expires\`, both covered by the signature, so nobody can stretch it. Sign a 15-second URL, upload the new pack photo with it, wait 17 seconds and send exactly the same request again. Then sign a GET for the store owner's preview screen. S3 checks the expiry when a request arrives, so the same URL works any number of times until then.`,
        code: { lang: 'bash', code: `source ./lab-env.sh
head -c 190000 /dev/urandom > "$WORK/atta-5kg-new-pack.jpg"
URL=$(./kl-images.sh presign-put --store ST-PUN-0042 --product PR-ATTA-5KG --expires 15s)
curl -s -o /dev/null -w 'within 15 s: %{http_code}\\n' \\
  -H 'Content-Type: image/jpeg' --upload-file "$WORK/atta-5kg-new-pack.jpg" "$URL"
sleep 17
curl -s -o "$WORK/late.xml" -w 'after 17 s: %{http_code}\\n' \\
  -H 'Content-Type: image/jpeg' --upload-file "$WORK/atta-5kg-new-pack.jpg" "$URL"
grep -o '<Message>[^<]*' "$WORK/late.xml"
PREVIEW=$(./kl-images.sh presign-get --store ST-PUN-0042 --product PR-ATTA-5KG --expires 2m)
curl -s -o "$WORK/preview.jpg" -w 'preview GET: %{http_code}, %{size_download} bytes\\n' "$PREVIEW"
./kl-images.sh events --wait 5`, run: { id: 'm06-lab-expiry', env: 'emulator', transcript: true, cwd: 'labs/m06-images', timeout: 240, normalize: [['#[A-Za-z0-9._-]{32}\\b', '#<version>']] } },
        expect: `\`within 15 s: 200\`, \`after 17 s: 403\` with "Request has expired" (the third Done criterion), the preview with all 190,000 bytes of the new pack, and one more \`ObjectCreated:Put\` for the second version.` },
      { title: 'Rehearse: prove the bucket is private', md: `\`get-bucket-policy-status\` is S3's own verdict on the bucket policy: public or not, judged by the same logic that Block Public Access uses (lesson 6.4). The policy only denies, so it is not public. An anonymous GET for the same photo shows the result from outside. Then the script tries the classic mistake, a policy that lets anyone read, and BlockPublicPolicy refuses it; the last command shows that the real policy is still in place.`,
        code: { lang: 'bash', code: `source ./lab-env.sh
KEY=stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg
aws s3api get-bucket-policy-status --bucket "$BUCKET"
# The same photo without a signature: path style on AWS Emulator, virtual-hosted style on AWS
ANON=\${AWS_ENDPOINT_URL:+$AWS_ENDPOINT_URL/$BUCKET/$KEY}
ANON=\${ANON:-https://$BUCKET.s3.ap-south-1.amazonaws.com/$KEY}
curl -s -o /dev/null -w 'anonymous GET: %{http_code}\\n' "$ANON"
# The classic mistake: a policy that lets anyone read every photo
jq -n --arg r "arn:aws:s3:::$BUCKET/*" '{Version: "2012-10-17",
  Statement: [{Effect: "Allow", Principal: "*", Action: "s3:GetObject", Resource: $r}]}' > "$WORK/public-read.json"
aws s3api put-bucket-policy --bucket "$BUCKET" --policy "file://$WORK/public-read.json"
aws s3api get-bucket-policy --bucket "$BUCKET" --query Policy --output text | jq -c '[.Statement[].Sid]'`, run: { id: 'm06-lab-private', env: 'emulator', transcript: true, cwd: 'labs/m06-images' } },
        expect: `\`"IsPublic": false\` (the fourth Done criterion), \`anonymous GET: 403\`, an AccessDenied that names "the BlockPublicPolicy setting in S3 Block Public Access", and the two original statements still in the policy.` },
      { title: 'Rehearse: replace, restore and reject photos', md: `Versioning in daily use. The atta photo now has two versions; the store owner prefers the old pack. Copying the old version onto the same key restores it as a new current version and keeps every version, which AWS recommends over deleting the newer one (a lifecycle rule could expire the old version in between). The copy is an \`ObjectCreated:Copy\` event, so the worker would rebuild the thumbnails. Then a moderator rejects the photo of PR-DAL-1KG with one tag, and \`head-object\` shows the expiry that the rule \`rejected-photos-expire\` gives it: seven days after the upload, rounded up to midnight UTC. AWS Emulator evaluates the tag filter for this header; in your account the daily lifecycle run applies the rule either way.`,
        code: { lang: 'bash', code: `source ./lab-env.sh
KEY=stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg
aws s3api list-object-versions --bucket "$BUCKET" --prefix "$KEY" --query 'Versions[].[IsLatest, Size]' --output text
OLD=$(aws s3api list-object-versions --bucket "$BUCKET" --prefix "$KEY" \\
  --query 'Versions[?IsLatest==\`false\`] | [0].VersionId' --output text)
aws s3api copy-object --bucket "$BUCKET" --key "$KEY" --copy-source "$BUCKET/$KEY?versionId=$OLD" > /dev/null
aws s3api list-object-versions --bucket "$BUCKET" --prefix "$KEY" --query 'Versions[].[IsLatest, Size]' --output text
DAL=stores/ST-PUN-0042/products/PR-DAL-1KG/original.jpg
head -c 150000 /dev/urandom > "$WORK/dal-1kg.jpg"
URL=$(./kl-images.sh presign-put --store ST-PUN-0042 --product PR-DAL-1KG)
curl -s -o /dev/null -w 'PUT PR-DAL-1KG: %{http_code}\\n' \\
  -H 'Content-Type: image/jpeg' --upload-file "$WORK/dal-1kg.jpg" "$URL"
aws s3api put-object-tagging --bucket "$BUCKET" --key "$DAL" --tagging 'TagSet=[{Key=kl-review,Value=rejected}]' > /dev/null
aws s3api head-object --bucket "$BUCKET" --key "$DAL" --query Expiration --output text
./kl-images.sh events --wait 5`, run: { id: 'm06-lab-versions', env: 'emulator', transcript: true, cwd: 'labs/m06-images', normalize: [['#[A-Za-z0-9._-]{32}\\b', '#<version>'], ['expiry-date="[^"]*"', 'expiry-date="<date>"']] } },
        expect: `Two versions (190,000 bytes current, 180,000 noncurrent), then three, with a 180,000-byte copy on top; the expiry header \`expiry-date="…", rule-id="rejected-photos-expire"\`; and the worker's view: \`ObjectCreated:Copy\` for the restored atta photo and \`ObjectCreated:Put\` for the dal photo.` },
      { title: 'Write your own: the five exercises', md: `Now fill the gaps in \`starter/\`. Each one says what breaks without it:

1. \`lifecycle.json\`: the rule that deletes noncurrent versions after 30 days, aborts incomplete multipart uploads after 7 days and removes expired delete markers ({{lesson:m06-l2}}).
2. \`queue-policy.json\`: the Condition that pins \`s3.amazonaws.com\` to this bucket (\`aws:SourceArn\`) and this account (\`aws:SourceAccount\`); without it, any bucket in any account could fill your queue ({{lesson:m06-l5}}).
3. \`notification.json\`: the queue configuration with the \`stores/\` prefix and the \`/original.jpg\` suffix.
4. \`UploadLinks.presignPut\` in \`src/main/java\`: sign the PUT with the content type.
5. \`ImageEvents.parse\`: turn each record into an \`ImageEvent\`.

\`starter/setup-pipeline.sh\` checks the three JSON files before it creates anything, as it does here; the CLI names EXERCISE 4 or 5 when you call a command that needs it. When the Java code is done, delete the two \`@Disabled\` lines in \`src/test/java\`, build with \`(cd starter && mvn -q -B package)\` so that the tests check your work, run \`export KL_IMAGES_JAR="$PWD/starter/target/kl-images.jar"\` so that \`./kl-images.sh\` and \`verify.sh\` use your build, and repeat the rehearsal steps with \`starter/setup-pipeline.sh\` against the emulator.`,
        code: { lang: 'bash', code: `starter/setup-pipeline.sh`, run: { id: 'm06-lab-starter', env: 'emulator', transcript: true, cwd: 'labs/m06-images', expectExit: 'nonzero' } },
        expect: `It stops at the first gap: "lifecycle.json: EXERCISE 1 is not done: …", and creates nothing. After the five exercises, the same command ends with "pipeline ready", and \`./verify.sh\` against the emulator prints only PASS lines.` },
      { title: 'Build the pipeline in your account', md: `Back in terminal 1, at least 15 minutes after \`create-bucket.sh\`. Build your starter, point the wrapper at it, and run your setup script. The bucket exists already, so \`create-bucket.sh\` only applies its settings again, and versioning, already on, does not start a new wait.`,
        code: { lang: 'bash', code: `(cd starter && mvn -q -B package)
export KL_IMAGES_JAR="$PWD/starter/target/kl-images.jar"
starter/setup-pipeline.sh`, illustrative: 'Needs a real AWS account.' },
        expect: `The same summary as in the rehearsal, starting with "bucket kl-product-images-<your suffix>: already exists in this account; applying its settings again" and "versioning: Enabled", with your account ID in the queue policy.` },
      { title: 'Prove Done in your account', md: `The rehearsal again, now against AWS. The URL is virtual-hosted (\`https://kl-product-images-<suffix>.s3.ap-south-1.amazonaws.com/stores/…\`) and signed with your \`aws login\` session, whose credentials last 15 minutes: a URL never outlives the credentials that signed it, so 60 seconds is safe and seven days would not be. The event usually arrives within seconds, sometimes later; \`events\` waits up to 20 seconds.`,
        code: { lang: 'bash', code: `source ./lab-env.sh
head -c 180000 /dev/urandom > "$WORK/atta-5kg.jpg"
URL=$(./kl-images.sh presign-put --store ST-PUN-0042 --product PR-ATTA-5KG --expires 60s)
curl -s -o /dev/null -w 'PUT: %{http_code}\\n' \\
  -H 'Content-Type: image/jpeg' --upload-file "$WORK/atta-5kg.jpg" "$URL"
./kl-images.sh events
sleep 62
curl -s -o "$WORK/late.xml" -w 'after expiry: %{http_code}\\n' \\
  -H 'Content-Type: image/jpeg' --upload-file "$WORK/atta-5kg.jpg" "$URL"
grep -o '<Message>[^<]*' "$WORK/late.xml"
aws s3api get-bucket-policy-status --bucket "$BUCKET"`, illustrative: 'Needs a real AWS account; the emulator steps above show the same commands with real output from AWS Emulator.' },
        expect: `\`PUT: 200\`; the \`s3:TestEvent\` from your setup and one \`ObjectCreated:Put\`; \`after expiry: 403\` with "Request has expired"; and \`"IsPublic": false\`. Then run \`./verify.sh\` in the same terminal.` }
    ],
    verify: {
      md: `\`verify.sh\` checks the bucket (tags, all four Block Public Access settings, \`BucketOwnerEnforced\`, versioning, default encryption), each lifecycle rule, the TLS deny in the bucket policy and \`get-bucket-policy-status\`, then the queue (long polling, the dead-letter queue after 5 receives), the queue policy (only \`s3.amazonaws.com\`, pinned to this bucket and account) and the notification. Then it proves Done live: it signs a 20-second PUT URL with \`./kl-images.sh\` (your build if \`KL_IMAGES_JAR\` names it), uploads a test photo to \`stores/ST-PUN-0042/products/PR-VERIFY/original.jpg\` with \`curl\`, waits until the URL has expired and sends the same upload again, and looks in kl-image-events-q for the event of the first upload, matched by its version ID. Messages that are not its own go back to the queue at once. At the end it deletes the test photo's version and its message. It takes about half a minute, most of it waiting for the URL to expire. Here it ran against AWS Emulator after the rehearsal.`,
      code: { lang: 'bash', code: `./verify.sh`, run: { id: 'm06-lab-verify', env: 'emulator', cwd: 'labs/m06-images', timeout: 300, normalize: [['version [A-Za-z0-9._-]{8}…', 'version <version>…']] } }
    },
    failures: [
      { symptom: 'The first upload through a fresh URL fails: 403 `SignatureDoesNotMatch`, 403 "Request has expired" although the URL is seconds old, or `ExpiredToken`.', cause: '`SignatureDoesNotMatch`: the request differs from what was signed. Usually `curl` sent no `Content-Type: image/jpeg` header (or another type), or the URL lost its query string because `$URL` was not in double quotes and the shell treated `&` as a command separator. "Request has expired" on a new URL: the clock in WSL 2 has drifted (it can after the laptop sleeps), so the signing time written into the URL is wrong; a clock that runs behind makes a new URL look old to S3. `ExpiredToken`: the temporary credentials that signed the URL had already expired, for example an `aws login` session older than its 12 hours.', fix: 'Quote the URL ("$URL") and send exactly `-H \'Content-Type: image/jpeg\'`. Compare `date -u` with the real time; if WSL 2 has drifted, run `wsl --shutdown` in PowerShell and open the terminal again. For expired credentials, run `aws login --profile kl-dev --remote` again and sign a new URL.' },
      { symptom: '`setup-pipeline.sh` fails at the notification with "Unable to validate the following destination configurations", even after its retries.', cause: 'S3 tested the queue policy and may not send to the queue: the `aws:SourceArn` in `queue-policy.json` names another bucket (a typo, or the suffix of another shell), `ACCOUNT_ID` was not replaced, or the queue was switched to SSE-KMS with a key whose key policy does not let `s3.amazonaws.com` use it.', fix: 'Read the policy the queue really has: `aws sqs get-queue-attributes --queue-url "$QUEUE_URL" --attribute-names Policy --query Attributes.Policy --output text | jq .`, and compare its condition with `arn:aws:s3:::$BUCKET` and your account ID. Keep SSE-SQS (`SqsManagedSseEnabled=true`), or give a customer managed key the two KMS actions for S3. Run the script again; it applies every setting again.' },
      { symptom: 'The upload returned 200, but `./kl-images.sh events` waits 20 seconds and reports `0 event(s) handled`.', cause: 'The notification does not match the key (a filter matches the key exactly, letter case included, so `Original.JPG` or a key outside `stores/` is ignored), a later `put-bucket-notification-configuration` replaced the configuration without the queue (the call replaces the whole configuration), or another consumer, such as `verify.sh` or a second terminal, received the message first, which hides it for the 60-second visibility timeout.', fix: 'Check `aws s3api get-bucket-notification-configuration --bucket "$BUCKET"` for `new-product-photos` with the prefix and suffix. Look at `ApproximateNumberOfMessagesNotVisible` with `aws sqs get-queue-attributes --queue-url "$QUEUE_URL" --attribute-names All`: a message in flight comes back after the visibility timeout. Upload once more and read again.' }
    ],
    cleanup: {
      md: `\`cleanup.sh\` removes the event notification first, so that nothing is sent while the queues go, then deletes both queues with any messages in them. Then it empties the bucket: every version and every delete marker, in batches, and any incomplete multipart upload. \`aws s3 rb --force\` is not enough for a versioned bucket: it deletes current objects only, which adds delete markers and leaves every version, so the bucket never becomes empty. Then it deletes the bucket and the scratch folder \`work/\`, and ends with the sweep. After a queue is deleted, SQS needs 60 seconds before a queue with the same name can be created again, so wait a minute before you run a setup script again. Here it ran against the emulator after \`verify.sh\`.`,
      code: { lang: 'bash', code: `./cleanup.sh`, run: { id: 'm06-lab-cleanup', env: 'emulator', cwd: 'labs/m06-images', timeout: 300, normalize: [['sweep: \\S+ \\d{2}:\\d{2} UTC', 'sweep: <time> UTC']] } }
    },
    cost: {
      items: [
        { label: 'S3 Standard storage: about 2 MB of photos and their versions, counted as a whole month', price: 's3.standard.gbmonth', qty: 0.002, per: 'lab' },
        { label: 'S3 PUT, COPY, POST and LIST requests: bucket settings, uploads, copies and listings (about 100)', price: 's3.put.1k', qty: 0.1, per: 'lab' },
        { label: 'S3 GET and other requests: downloads, HEAD and configuration reads by the scripts and verify.sh (about 200)', price: 's3.get.1k', qty: 0.2, per: 'lab' },
        { label: 'SQS requests: queue setup, the events S3 sends, long polls and deletes (about 300); the first million a month are free', price: 'sqs.standard.million', qty: 0.0003, per: 'lab' },
        { label: 'Data transfer out to the internet: the preview downloads (under 1 MB; the first 100 GB a month are free)', price: 'data.internet.out.gb', qty: 0.001, per: 'lab' },
        { label: 'The bucket, versioning, Block Public Access, bucket and queue policies, lifecycle configuration, event notifications, SSE-S3, SSE-SQS, the queues themselves, DELETE requests', usdOnce: 0, note: 'No charge while they exist; the first 2,000 general purpose buckets in an account are free.' }
      ],
      sessionHours: 1,
      notes: `Nothing here is billed by the hour, so forgetting the lab costs almost nothing: left for a month, the photos cost about {{cost:s3.standard.gbmonth * 0.002}} in storage and the idle queues nothing. Still run \`cleanup.sh\`: the sweep reports buckets named kl-* and anything tagged project=kiranaloop, and later labs expect a clean account. The costs that matter at KiranaLoop's scale come from the same items. 20,000 stores replacing 50 photos each is a million PUTs, {{cost:s3.put.1k * 1000}}, and a million events cost {{cost:sqs.standard.million * 1}} beyond the free tier. A worker that long-polls one queue all month makes about 130,000 empty receives (one every 20 seconds), {{cost:sqs.standard.million * 0.13}}, while a loop without long polling can make millions. Every version is billed as a full object, which is why the hygiene rule expires noncurrent versions after 30 days.`
    },
    reflection: `Your upload URLs last 10 minutes, and the bucket policy refuses upload signatures older than 15. A store owner in a village outside Pune, on a weak mobile connection, keeps retrying a 4 MB photo for 25 minutes. What happens to each retry, and how would you change the design (who asks for a fresh URL and when, a presigned URL per part of a multipart upload, or a presigned POST) so that the photo arrives without weakening either limit?`,
    folder: 'labs/m06-images'
  }
});
