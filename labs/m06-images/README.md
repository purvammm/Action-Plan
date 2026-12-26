# Lab 6: The KiranaLoop product-image pipeline

> Generated from the course content by `tools/build.mjs`. Edit `src/content/`, not this file.

**Module:** 6 · S3 and storage choices  
**Time:** about 60 minutes  
**Portfolio project:** P2 (M6 storage)

## Goal

Build the path a product photo takes at KiranaLoop, from a store owner's phone to the image worker, with nothing public on the way. You create the bucket kl-product-images-<suffix> with Block Public Access, ACLs disabled, versioning, a TLS-only bucket policy and lifecycle rules; the queue kl-image-events-q with its dead-letter queue kl-image-events-dlq; and an event notification that connects them. Then you use kl-images, a small Java CLI on the AWS SDK for Java 2.x, to sign presigned PUT and GET URLs and to consume the S3 events, and you watch an upload succeed, the same URL fail once it has expired, and the event arrive in the queue.

## Done when

An upload with `curl` through a presigned PUT URL signed by kl-images returns HTTP 200; the same URL returns 403 with "Request has expired" once its lifetime has passed; `aws s3api get-bucket-policy-status` reports `IsPublic: false`; and kl-image-events-q receives the ObjectCreated event for the upload, which `./kl-images.sh events` prints and deletes. `verify.sh` checks these four live, together with versioning, all four Block Public Access settings, the lifecycle rules, the queue policy and the notification, and after `cleanup.sh` the sweep is clean.

## How this lab was tested

Tested on 26 December 2026 in the build sandbox, which has no AWS account. In the example runner: the Maven build of `solution/` (Java 25, AWS SDK for Java 2.x 2.61.6) with its 20 unit tests, which check the key layout, the URL the SDK signs for AWS itself (virtual-hosted host, key, expiry, signed Content-Type) and the parsing of S3 event messages; then, against AWS Emulator 1.0.1367: `solution/setup-pipeline.sh`, a presigned PUT with `curl` (200, and `SignatureDoesNotMatch` for another Content-Type), the same URL after its 15 seconds (403, "Request has expired"), a presigned GET, `get-bucket-policy-status`, an anonymous GET (403), a public policy refused by Block Public Access, a restore by copying an old version, the lifecycle expiry header of a tagged photo, the Java consumer reading and deleting the events, `starter/setup-pipeline.sh` stopping at EXERCISE 1, `verify.sh` (every check passed) and `cleanup.sh` with the sweep. The starter was also built by hand: it compiles, the tests of EXERCISE 4 and 5 are skipped until you enable them, and the CLI stops with the message of each exercise. All scripts pass `bash -n` and shellcheck 0.12.0. Not run, because they need a real account: the steps in your account, `aws login` credentials in the Java CLI (the SDK's `signin` module is on its classpath for that), the 15-minute versioning propagation, real delivery times of events, and IAM decisions, which the emulator does not evaluate. The emulator accepts the bucket policy's `s3:signatureAge` and `aws:SecureTransport` statements but cannot show them working: it ignores the signature-age condition, and it serves HTTPS only, so a plain HTTP request never reaches it.

## Setup

You need the Module 1 baseline (the `kl-dev` profile and the sweep), Java 25, Maven 3.10, `jq` and `curl` in WSL 2, and AWS Emulator for the rehearsal. Work in `labs/m06-images`. Nothing in this lab is billed by the hour: S3 and SQS charge per request and per GB stored, so the whole lab costs about USD 0.00086 (ap-south-1 prices checked 2026-12-23), a month of storage included, so leaving it running changes almost nothing.

**Three terminals.** Terminal 1 talks to your account (`aws login`, `AWS_PROFILE=kl-dev`). Terminal 2 runs `aws-emulator`. Terminal 3 is pointed at the emulator with `source ../tools/emulator-env.sh` and is where you rehearse. Keep them apart: emulator-env.sh unsets your real credentials in its own shell only.

**What is ready-made, and what you write.** `create-bucket.sh` creates the bucket with its tags, all four Block Public Access settings, Object Ownership set to BucketOwnerEnforced and versioning. `solution/setup-pipeline.sh` adds the bucket policy, the lifecycle rules, both queues, the queue policy and the S3 event notification, from four JSON files next to it. `kl-images.sh`, a wrapper around `java -jar`, runs the Java CLI. `starter/` holds the same files with five EXERCISE gaps: three in the JSON files (lifecycle, queue policy, notification) and two in the Java code (signing the upload URL, turning an event message into records). You rehearse with `solution/` first, then write your own and run it.

*Diagram (shown in the course app): The product-image pipeline you build.* On the left, outside AWS: kl-images presign-put signs a presigned PUT URL on your laptop with your credentials, without calling AWS, and hands it to the store owner's phone (curl in this lab). The phone sends PUT stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg over HTTPS to the bucket kl-product-images-<suffix> in ap-south-1, which has Block Public Access on, ACLs disabled, versioning and lifecycle rules. Its bucket policy refuses plain HTTP and upload signatures older than 15 minutes. Anyone without a signed URL gets 403. For each new original.jpg under stores/, S3 sends an ObjectCreated event to the queue kl-image-events-q, whose queue policy lets only s3.amazonaws.com send, and only for this bucket in this account. The worker, kl-images events, receives messages with long polling and deletes each one it has handled. A message that fails five receives moves to the dead-letter queue kl-image-events-dlq.

*Names and key layout used in this lab*

| Thing | Name or value | Why |
|---|---|---|
| Bucket | `kl-product-images-$KL_SUFFIX` | Bucket names are global; your suffix from lesson 6.1 makes it yours. In AWS Emulator it defaults to `7f3a` |
| Upload key | `stores/<storeId>/products/<productId>/original.jpg` | Store first, so policies, lifecycle filters and listings can work per store and the request rate spreads over many prefixes (lesson 6.1) |
| Derived images | `stores/<storeId>/products/<productId>/w320.jpg` | Written by the image worker in later modules; the notification's suffix filter `/original.jpg` never matches them, so the worker cannot trigger itself |
| IDs in keys | `ST-PUN-0042`, `PR-ATTA-5KG`, checked against a pattern | kl-images builds every key from validated IDs and never accepts a key from the client, so `../` or another store's prefix cannot get in |
| Queues | `kl-image-events-q`, dead-letter queue `kl-image-events-dlq` | The naming of the Module 9 queues: `-q` and `-dlq` |
| Notification | `new-product-photos`: `s3:ObjectCreated:*`, prefix `stores/`, suffix `/original.jpg` | Every way an original arrives (PUT, POST, copy, multipart upload) starts the pipeline |
| Lifecycle rules | `originals-cool-down`, `rejected-photos-expire`, `versions-and-uploads-hygiene` | Cheaper classes for old originals, a moderation tag that expires photos, and the clean-up every versioned bucket needs |
| Moderation tag | `kl-review=rejected` | An object tag; a lifecycle rule filters on it |

**Decisions to notice.**

- **Private bucket, short signed URLs.** The phone never gets AWS credentials and the bucket never becomes public. A presigned URL lends the signer's permission for one request on one key, for minutes. The bucket policy adds a second limit that the signer cannot lift: S3 refuses any upload whose signature is more than 15 minutes old (`s3:signatureAge` greater than 900,000 milliseconds), even if someone signs a URL for seven days by mistake.
- **SSE-S3 and SSE-SQS.** Product photos end up on the storefront through CloudFront, so a second key permission would protect nothing; the default SSE-S3 stays. The queue uses SSE-SQS, which S3 can send to with no extra setup. An SSE-KMS queue would need a customer managed key whose key policy lets `s3.amazonaws.com` call `kms:GenerateDataKey` and `kms:Decrypt`, because the AWS managed key `aws/sqs` cannot be changed.
- **Versioning needs a head start.** After versioning is enabled on a bucket for the first time, it can take up to 15 minutes to reach every part of S3, and AWS recommends waiting that long before the first PUT or DELETE; until then a GET for a new object can return 404. So you create the bucket in your account first and rehearse while the setting spreads.
- **No NewerNoncurrentVersions.** Lesson 6.2's rules kept the newest two old versions of each photo. Here every noncurrent version is deleted 30 days after it was replaced or deleted. Keeping "the newest one" would keep the last version of every *deleted* photo, rejected ones included, for as long as the bucket exists, because a delete marker is not a newer noncurrent version.

## Steps

### 1. Build kl-images and see what it can do

kl-images is a small Maven project in the package `com.kiranaloop.images`: Java 25 and the AWS SDK for Java 2.x 2.61.6, pinned through the SDK's bill of materials. Build the complete version in `solution/`; you rehearse with it, then write your own in `starter/`. `mvn -q -B package` compiles, runs the unit tests and copies the SDK jars to `target/lib`, so that `java -jar` finds them; `./kl-images.sh` then runs the jar. The tests sign URLs with made-up keys and no network, which works because signing is local arithmetic. Besides `s3` and `sqs`, the POM pulls in `s3-event-notifications` (typed S3 event records) and `signin`, which lets the SDK's default credentials chain use a profile created by `aws login`. The first build downloads about 17 MB of SDK jars from Maven Central, plus the Maven plugins it does not have yet.

```bash
(cd solution && mvn -q -B package)
grep -h 'Tests run' solution/target/surefire-reports/*.txt
ls -l solution/target/kl-images.jar | awk '{ print $5 " bytes", $NF }'
ls solution/target/lib | wc -l
./kl-images.sh help
```

Output (real, ran 2026-12-26 locally):

```text
$ (cd solution && mvn -q -B package)
$ grep -h 'Tests run' solution/target/surefire-reports/*.txt
Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.131 s -- in com.kiranaloop.images.ImageEventsTest
Tests run: 12, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.081 s -- in com.kiranaloop.images.ImageKeysTest
Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.173 s -- in com.kiranaloop.images.UploadLinksTest
$ ls -l solution/target/kl-images.jar | awk '{ print $5 " bytes", $NF }'
18407 bytes solution/target/kl-images.jar
$ ls solution/target/lib | wc -l
51
$ ./kl-images.sh help
kl-images: presigned URLs and S3 events for KiranaLoop product photos

  kl-images presign-put --store ST-PUN-0042 --product PR-ATTA-5KG [--expires 10m]
      a URL that uploads one JPEG to stores/<store>/products/<product>/original.jpg
  kl-images presign-get --store ST-PUN-0042 --product PR-ATTA-5KG [--expires 5m]
      a URL that downloads that photo, for the store owner's preview
  kl-images events [--wait 20]
      reads the S3 events in kl-image-events-q and deletes each one it has handled

Bucket kl-product-images-$KL_SUFFIX (or --bucket name), Region $AWS_REGION (default ap-south-1).
Expiry: 1s to 7d, and never longer than the credentials that sign the URL.
```

**Expected:** Three test classes with 20 tests and no failures, a jar of about 18 KB with about 50 jars beside it in `target/lib`, and the usage text: `presign-put`, `presign-get` and `events`.

### 2. Read the code that signs and the code that consumes

Two methods carry the lab. `UploadLinks.presignPut` signs one PutObject request with the Content-Type in the signature; `S3Presigner` makes no network call and stores nothing, so AWS has no record of the URL until someone uses it. `ImageEvents.drain` long-polls the queue, turns each message into records with `S3EventNotification.fromJson`, and deletes a message only after handling it. A message it cannot read stays: it reappears after the visibility timeout (60 s), and after five receives SQS moves it to the dead-letter queue. Every record gives an idempotency key (bucket, key and version ID), because at-least-once delivery means a worker sees some events twice.

```java
// UploadLinks.java: one key, one content type, a deadline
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
}
```

*Illustrative (not run): An excerpt of solution/src/main/java/com/kiranaloop/images/; the Maven build in the previous step compiles and unit-tests these methods, and the steps below run them against AWS Emulator.*

**Expected:** Notice what the CLI never does: it never accepts a key from the caller (`ImageKeys` builds it from a validated store and product ID), and it never deletes a message it could not handle.

### 3. Create the bucket in your account first

In terminal 1, sign in and create the bucket now, because of the 15-minute versioning rule; you rehearse in the emulator while the setting spreads. An empty bucket costs nothing: the first 2,000 general purpose buckets in an account are free to exist. Use your suffix from lesson 6.1 and keep it for every module. If `create-bucket.sh` fails with `BucketAlreadyExists`, another AWS account owns that name: bucket names are unique across all accounts, so pick another suffix.

```bash
aws login --profile kl-dev --remote
export AWS_PROFILE=kl-dev
# Your suffix from lesson 6.1. If you never set one, make one and keep it:
#   export KL_SUFFIX=$(od -An -N3 -tx1 /dev/urandom | tr -d ' ')
echo "KL_SUFFIX=$KL_SUFFIX"
./create-bucket.sh
```

*Illustrative (not run): Needs a real AWS account, a browser and your MFA device.*

**Expected:** `created bucket kl-product-images-<your suffix> in ap-south-1`, the tags, all four Block Public Access settings `true`, `BucketOwnerEnforced`, "versioning: Enabled now; in your account, allow up to 15 minutes before the first uploads" and `default encryption: AES256; blocked types: SSE-C`.

### 4. Rehearse in AWS Emulator: build the pipeline

Start AWS Emulator in terminal 2 (`aws-emulator`) and point terminal 3 at it with `source ../tools/emulator-env.sh`. Read `solution/setup-pipeline.sh` and its four JSON files, then run it. The order matters: the dead-letter queue exists before the main queue's redrive policy names it, and the notification comes last, because S3 refuses a notification it cannot deliver. When you save one, S3 checks the queue policy and sends an `s3:TestEvent` to prove the wiring. A queue policy can take up to a minute to reach every SQS server, so the script retries a refusal for a minute.

```bash
solution/setup-pipeline.sh
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ solution/setup-pipeline.sh
created bucket kl-product-images-7f3a in ap-south-1
tags: project=kiranaloop lab=m06 owner=purvam expires=2026-12-28
Block Public Access: BlockPublicAcls=true IgnorePublicAcls=true BlockPublicPolicy=true RestrictPublicBuckets=true
Object Ownership: BucketOwnerEnforced (ACLs disabled)
versioning: Enabled now; in your account, allow up to 15 minutes before the first uploads
default encryption: AES256; blocked types: SSE-C
bucket policy: DenyInsecureTransport, DenyUploadSignaturesOlderThan15Minutes
lifecycle rules: originals-cool-down (Enabled), rejected-photos-expire (Enabled), versions-and-uploads-hygiene (Enabled)
created queue kl-image-events-dlq
created queue kl-image-events-q
queue kl-image-events-q: visibility 60 s, long polling 20 s, kept 4 days, SSE-SQS true, dead-letter queue kl-image-events-dlq after 5 receives
notification new-product-photos: s3:ObjectCreated:* for keys prefix stores/ and suffix /original.jpg -> kl-image-events-q
pipeline ready: sign an upload with ./kl-images.sh presign-put, then read the event with ./kl-images.sh events
```

**Expected:** The bucket with its tags, Block Public Access, `BucketOwnerEnforced`, versioning and SSE-S3; the two bucket policy statements; the three lifecycle rules, enabled; both queues, with visibility 60 s, long polling 20 s, four days' retention, SSE-SQS and the dead-letter queue after 5 receives; and the notification `new-product-photos` for `stores/` and `/original.jpg`.

### 5. Rehearse: upload a photo through a presigned URL and read its event

This is the phone's path. `./kl-images.sh presign-put` prints the URL alone on standard output, so `URL=$(…)` captures it, and describes it on standard error. `curl` plays the phone: plain HTTPS, no AWS credentials, and the Content-Type that was signed. The second `curl` sends the same URL with another Content-Type, the way an attacker would try to upload an HTML page. Then the worker reads the queue. A random 180,000-byte file stands in for the photo; S3 never looks inside.

```bash
source ./lab-env.sh
head -c 180000 /dev/urandom > "$WORK/atta-5kg.jpg"
URL=$(./kl-images.sh presign-put --store ST-PUN-0042 --product PR-ATTA-5KG)
curl -s -o /dev/null -w 'PUT as image/jpeg: %{http_code}\n' \
  -H 'Content-Type: image/jpeg' --upload-file "$WORK/atta-5kg.jpg" "$URL"
curl -s -H 'Content-Type: text/html' --upload-file "$WORK/atta-5kg.jpg" "$URL" | grep -o '<Code>[^<]*'
./kl-images.sh events
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ source ./lab-env.sh
account 000000000000 (AWS Emulator), bucket kl-product-images-7f3a, queues kl-image-events-q and kl-image-events-dlq
$ head -c 180000 /dev/urandom > "$WORK/atta-5kg.jpg"
$ URL=$(./kl-images.sh presign-put --store ST-PUN-0042 --product PR-ATTA-5KG)
signed PUT s3://kl-product-images-7f3a/stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg as image/jpeg, valid 10 min until 2026-12-26T17:19:44Z (signed headers: host, content-type)
$ curl -s -o /dev/null -w 'PUT as image/jpeg: %{http_code}\n' \
  -H 'Content-Type: image/jpeg' --upload-file "$WORK/atta-5kg.jpg" "$URL"
PUT as image/jpeg: 200
$ curl -s -H 'Content-Type: text/html' --upload-file "$WORK/atta-5kg.jpg" "$URL" | grep -o '<Code>[^<]*'
<Code>SignatureDoesNotMatch
$ ./kl-images.sh events
waiting up to 20 s for messages on kl-image-events-q
s3:TestEvent  S3 checked that it may send to this queue when the configuration was saved
ObjectCreated:Put  stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg  180,000 bytes  (rule new-product-photos)
  idempotency key  kl-product-images-7f3a/stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg#NtU8jvdZWX1pAxtqd11dDrdBZyRiM5Qo
1 event(s) handled, 1 test event(s), 0 message(s) kept for a retry
```

**Expected:** `PUT as image/jpeg: 200`, then `SignatureDoesNotMatch` for the HTML attempt (the content type is part of the signature). The worker prints the `s3:TestEvent` from the previous step and one `ObjectCreated:Put` of 180,000 bytes for the rule `new-product-photos`, with its idempotency key, and deletes both. An upload through the URL and its event in the queue: two of the four Done criteria.

### 6. Rehearse: the same URL after it expires, and a preview link

A presigned URL carries its own deadline: `X-Amz-Date` plus `X-Amz-Expires`, both covered by the signature, so nobody can stretch it. Sign a 15-second URL, upload the new pack photo with it, wait 17 seconds and send exactly the same request again. Then sign a GET for the store owner's preview screen. S3 checks the expiry when a request arrives, so the same URL works any number of times until then.

```bash
source ./lab-env.sh
head -c 190000 /dev/urandom > "$WORK/atta-5kg-new-pack.jpg"
URL=$(./kl-images.sh presign-put --store ST-PUN-0042 --product PR-ATTA-5KG --expires 15s)
curl -s -o /dev/null -w 'within 15 s: %{http_code}\n' \
  -H 'Content-Type: image/jpeg' --upload-file "$WORK/atta-5kg-new-pack.jpg" "$URL"
sleep 17
curl -s -o "$WORK/late.xml" -w 'after 17 s: %{http_code}\n' \
  -H 'Content-Type: image/jpeg' --upload-file "$WORK/atta-5kg-new-pack.jpg" "$URL"
grep -o '<Message>[^<]*' "$WORK/late.xml"
PREVIEW=$(./kl-images.sh presign-get --store ST-PUN-0042 --product PR-ATTA-5KG --expires 2m)
curl -s -o "$WORK/preview.jpg" -w 'preview GET: %{http_code}, %{size_download} bytes\n' "$PREVIEW"
./kl-images.sh events --wait 5
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ source ./lab-env.sh
account 000000000000 (AWS Emulator), bucket kl-product-images-7f3a, queues kl-image-events-q and kl-image-events-dlq
$ head -c 190000 /dev/urandom > "$WORK/atta-5kg-new-pack.jpg"
$ URL=$(./kl-images.sh presign-put --store ST-PUN-0042 --product PR-ATTA-5KG --expires 15s)
signed PUT s3://kl-product-images-7f3a/stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg as image/jpeg, valid 15 s until 2026-12-26T17:10:03Z (signed headers: host, content-type)
$ curl -s -o /dev/null -w 'within 15 s: %{http_code}\n' \
  -H 'Content-Type: image/jpeg' --upload-file "$WORK/atta-5kg-new-pack.jpg" "$URL"
within 15 s: 200
$ sleep 17
$ curl -s -o "$WORK/late.xml" -w 'after 17 s: %{http_code}\n' \
  -H 'Content-Type: image/jpeg' --upload-file "$WORK/atta-5kg-new-pack.jpg" "$URL"
after 17 s: 403
$ grep -o '<Message>[^<]*' "$WORK/late.xml"
<Message>Request has expired
$ PREVIEW=$(./kl-images.sh presign-get --store ST-PUN-0042 --product PR-ATTA-5KG --expires 2m)
signed GET s3://kl-product-images-7f3a/stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg, valid 2 min until 2026-12-26T17:12:05Z (signed headers: host)
$ curl -s -o "$WORK/preview.jpg" -w 'preview GET: %{http_code}, %{size_download} bytes\n' "$PREVIEW"
preview GET: 200, 190000 bytes
$ ./kl-images.sh events --wait 5
waiting up to 5 s for messages on kl-image-events-q
ObjectCreated:Put  stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg  190,000 bytes  (rule new-product-photos)
  idempotency key  kl-product-images-7f3a/stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg#Ug0BuFFnRszSpEn7hgsCA0S1btxtrT4T
1 event(s) handled, 0 test event(s), 0 message(s) kept for a retry
```

**Expected:** `within 15 s: 200`, `after 17 s: 403` with "Request has expired" (the third Done criterion), the preview with all 190,000 bytes of the new pack, and one more `ObjectCreated:Put` for the second version.

### 7. Rehearse: prove the bucket is private

`get-bucket-policy-status` is S3's own verdict on the bucket policy: public or not, judged by the same logic that Block Public Access uses (lesson 6.4). The policy only denies, so it is not public. An anonymous GET for the same photo shows the result from outside. Then the script tries the classic mistake, a policy that lets anyone read, and BlockPublicPolicy refuses it; the last command shows that the real policy is still in place.

```bash
source ./lab-env.sh
KEY=stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg
aws s3api get-bucket-policy-status --bucket "$BUCKET"
# The same photo without a signature: path style on AWS Emulator, virtual-hosted style on AWS
ANON=${AWS_ENDPOINT_URL:+$AWS_ENDPOINT_URL/$BUCKET/$KEY}
ANON=${ANON:-https://$BUCKET.s3.ap-south-1.amazonaws.com/$KEY}
curl -s -o /dev/null -w 'anonymous GET: %{http_code}\n' "$ANON"
# The classic mistake: a policy that lets anyone read every photo
jq -n --arg r "arn:aws:s3:::$BUCKET/*" '{Version: "2012-10-17",
  Statement: [{Effect: "Allow", Principal: "*", Action: "s3:GetObject", Resource: $r}]}' > "$WORK/public-read.json"
aws s3api put-bucket-policy --bucket "$BUCKET" --policy "file://$WORK/public-read.json"
aws s3api get-bucket-policy --bucket "$BUCKET" --query Policy --output text | jq -c '[.Statement[].Sid]'
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ source ./lab-env.sh
account 000000000000 (AWS Emulator), bucket kl-product-images-7f3a, queues kl-image-events-q and kl-image-events-dlq
$ KEY=stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg
$ aws s3api get-bucket-policy-status --bucket "$BUCKET"
{
    "PolicyStatus": {
        "IsPublic": false
    }
}
$ ANON=${AWS_ENDPOINT_URL:+$AWS_ENDPOINT_URL/$BUCKET/$KEY}
$ ANON=${ANON:-https://$BUCKET.s3.ap-south-1.amazonaws.com/$KEY}
$ curl -s -o /dev/null -w 'anonymous GET: %{http_code}\n' "$ANON"
anonymous GET: 403
$ jq -n --arg r "arn:aws:s3:::$BUCKET/*" '{Version: "2012-10-17",
  Statement: [{Effect: "Allow", Principal: "*", Action: "s3:GetObject", Resource: $r}]}' > "$WORK/public-read.json"
$ aws s3api put-bucket-policy --bucket "$BUCKET" --policy "file://$WORK/public-read.json"

aws: [ERROR]: An error occurred (AccessDenied) when calling the PutBucketPolicy operation: User: arn:aws:iam::000000000000:user/emulator is not authorized to perform: s3:PutBucketPolicy on resource: "arn:aws:s3:::kl-product-images-7f3a" because public policies are prevented by the BlockPublicPolicy setting in S3 Block Public Access.
$ aws s3api get-bucket-policy --bucket "$BUCKET" --query Policy --output text | jq -c '[.Statement[].Sid]'
["DenyInsecureTransport","DenyUploadSignaturesOlderThan15Minutes"]
```

**Expected:** `"IsPublic": false` (the fourth Done criterion), `anonymous GET: 403`, an AccessDenied that names "the BlockPublicPolicy setting in S3 Block Public Access", and the two original statements still in the policy.

### 8. Rehearse: replace, restore and reject photos

Versioning in daily use. The atta photo now has two versions; the store owner prefers the old pack. Copying the old version onto the same key restores it as a new current version and keeps every version, which AWS recommends over deleting the newer one (a lifecycle rule could expire the old version in between). The copy is an `ObjectCreated:Copy` event, so the worker would rebuild the thumbnails. Then a moderator rejects the photo of PR-DAL-1KG with one tag, and `head-object` shows the expiry that the rule `rejected-photos-expire` gives it: seven days after the upload, rounded up to midnight UTC. AWS Emulator evaluates the tag filter for this header; in your account the daily lifecycle run applies the rule either way.

```bash
source ./lab-env.sh
KEY=stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg
aws s3api list-object-versions --bucket "$BUCKET" --prefix "$KEY" --query 'Versions[].[IsLatest, Size]' --output text
OLD=$(aws s3api list-object-versions --bucket "$BUCKET" --prefix "$KEY" \
  --query 'Versions[?IsLatest==`false`] | [0].VersionId' --output text)
aws s3api copy-object --bucket "$BUCKET" --key "$KEY" --copy-source "$BUCKET/$KEY?versionId=$OLD" > /dev/null
aws s3api list-object-versions --bucket "$BUCKET" --prefix "$KEY" --query 'Versions[].[IsLatest, Size]' --output text
DAL=stores/ST-PUN-0042/products/PR-DAL-1KG/original.jpg
head -c 150000 /dev/urandom > "$WORK/dal-1kg.jpg"
URL=$(./kl-images.sh presign-put --store ST-PUN-0042 --product PR-DAL-1KG)
curl -s -o /dev/null -w 'PUT PR-DAL-1KG: %{http_code}\n' \
  -H 'Content-Type: image/jpeg' --upload-file "$WORK/dal-1kg.jpg" "$URL"
aws s3api put-object-tagging --bucket "$BUCKET" --key "$DAL" --tagging 'TagSet=[{Key=kl-review,Value=rejected}]' > /dev/null
aws s3api head-object --bucket "$BUCKET" --key "$DAL" --query Expiration --output text
./kl-images.sh events --wait 5
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ source ./lab-env.sh
account 000000000000 (AWS Emulator), bucket kl-product-images-7f3a, queues kl-image-events-q and kl-image-events-dlq
$ KEY=stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg
$ aws s3api list-object-versions --bucket "$BUCKET" --prefix "$KEY" --query 'Versions[].[IsLatest, Size]' --output text
True	190000
False	180000
$ OLD=$(aws s3api list-object-versions --bucket "$BUCKET" --prefix "$KEY" \
  --query 'Versions[?IsLatest==`false`] | [0].VersionId' --output text)
$ aws s3api copy-object --bucket "$BUCKET" --key "$KEY" --copy-source "$BUCKET/$KEY?versionId=$OLD" > /dev/null
$ aws s3api list-object-versions --bucket "$BUCKET" --prefix "$KEY" --query 'Versions[].[IsLatest, Size]' --output text
True	180000
False	190000
False	180000
$ DAL=stores/ST-PUN-0042/products/PR-DAL-1KG/original.jpg
$ head -c 150000 /dev/urandom > "$WORK/dal-1kg.jpg"
$ URL=$(./kl-images.sh presign-put --store ST-PUN-0042 --product PR-DAL-1KG)
signed PUT s3://kl-product-images-7f3a/stores/ST-PUN-0042/products/PR-DAL-1KG/original.jpg as image/jpeg, valid 10 min until 2026-12-26T17:20:15Z (signed headers: host, content-type)
$ curl -s -o /dev/null -w 'PUT PR-DAL-1KG: %{http_code}\n' \
  -H 'Content-Type: image/jpeg' --upload-file "$WORK/dal-1kg.jpg" "$URL"
PUT PR-DAL-1KG: 200
$ aws s3api put-object-tagging --bucket "$BUCKET" --key "$DAL" --tagging 'TagSet=[{Key=kl-review,Value=rejected}]' > /dev/null
$ aws s3api head-object --bucket "$BUCKET" --key "$DAL" --query Expiration --output text
expiry-date="Sun, 03 Jan 2027 00:00:00 GMT", rule-id="rejected-photos-expire"
$ ./kl-images.sh events --wait 5
waiting up to 5 s for messages on kl-image-events-q
ObjectCreated:Copy stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg  180,000 bytes  (rule new-product-photos)
  idempotency key  kl-product-images-7f3a/stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg#YinHiS59yoYSR0T8G7KYZtfoby7xTPL0
ObjectCreated:Put  stores/ST-PUN-0042/products/PR-DAL-1KG/original.jpg  150,000 bytes  (rule new-product-photos)
  idempotency key  kl-product-images-7f3a/stores/ST-PUN-0042/products/PR-DAL-1KG/original.jpg#RzzjX48MMg1J5ec3E8yLWDpEzGAlHoGc
2 event(s) handled, 0 test event(s), 0 message(s) kept for a retry
```

**Expected:** Two versions (190,000 bytes current, 180,000 noncurrent), then three, with a 180,000-byte copy on top; the expiry header `expiry-date="…", rule-id="rejected-photos-expire"`; and the worker's view: `ObjectCreated:Copy` for the restored atta photo and `ObjectCreated:Put` for the dal photo.

### 9. Write your own: the five exercises

Now fill the gaps in `starter/`. Each one says what breaks without it:

1. `lifecycle.json`: the rule that deletes noncurrent versions after 30 days, aborts incomplete multipart uploads after 7 days and removes expired delete markers (lesson 6.2 (Storage classes and lifecycle rules)).
2. `queue-policy.json`: the Condition that pins `s3.amazonaws.com` to this bucket (`aws:SourceArn`) and this account (`aws:SourceAccount`); without it, any bucket in any account could fill your queue (lesson 6.5 (Encryption, presigned URLs and event notifications)).
3. `notification.json`: the queue configuration with the `stores/` prefix and the `/original.jpg` suffix.
4. `UploadLinks.presignPut` in `src/main/java`: sign the PUT with the content type.
5. `ImageEvents.parse`: turn each record into an `ImageEvent`.

`starter/setup-pipeline.sh` checks the three JSON files before it creates anything, as it does here; the CLI names EXERCISE 4 or 5 when you call a command that needs it. When the Java code is done, delete the two `@Disabled` lines in `src/test/java`, build with `(cd starter && mvn -q -B package)` so that the tests check your work, run `export KL_IMAGES_JAR="$PWD/starter/target/kl-images.jar"` so that `./kl-images.sh` and `verify.sh` use your build, and repeat the rehearsal steps with `starter/setup-pipeline.sh` against the emulator.

```bash
starter/setup-pipeline.sh
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ starter/setup-pipeline.sh
lifecycle.json: EXERCISE 1 is not done: no enabled rule expires noncurrent versions, aborts incomplete uploads and removes expired delete markers.
```

**Expected:** It stops at the first gap: "lifecycle.json: EXERCISE 1 is not done: …", and creates nothing. After the five exercises, the same command ends with "pipeline ready", and `./verify.sh` against the emulator prints only PASS lines.

### 10. Build the pipeline in your account

Back in terminal 1, at least 15 minutes after `create-bucket.sh`. Build your starter, point the wrapper at it, and run your setup script. The bucket exists already, so `create-bucket.sh` only applies its settings again, and versioning, already on, does not start a new wait.

```bash
(cd starter && mvn -q -B package)
export KL_IMAGES_JAR="$PWD/starter/target/kl-images.jar"
starter/setup-pipeline.sh
```

*Illustrative (not run): Needs a real AWS account.*

**Expected:** The same summary as in the rehearsal, starting with "bucket kl-product-images-<your suffix>: already exists in this account; applying its settings again" and "versioning: Enabled", with your account ID in the queue policy.

### 11. Prove Done in your account

The rehearsal again, now against AWS. The URL is virtual-hosted (`https://kl-product-images-<suffix>.s3.ap-south-1.amazonaws.com/stores/…`) and signed with your `aws login` session, whose credentials last 15 minutes: a URL never outlives the credentials that signed it, so 60 seconds is safe and seven days would not be. The event usually arrives within seconds, sometimes later; `events` waits up to 20 seconds.

```bash
source ./lab-env.sh
head -c 180000 /dev/urandom > "$WORK/atta-5kg.jpg"
URL=$(./kl-images.sh presign-put --store ST-PUN-0042 --product PR-ATTA-5KG --expires 60s)
curl -s -o /dev/null -w 'PUT: %{http_code}\n' \
  -H 'Content-Type: image/jpeg' --upload-file "$WORK/atta-5kg.jpg" "$URL"
./kl-images.sh events
sleep 62
curl -s -o "$WORK/late.xml" -w 'after expiry: %{http_code}\n' \
  -H 'Content-Type: image/jpeg' --upload-file "$WORK/atta-5kg.jpg" "$URL"
grep -o '<Message>[^<]*' "$WORK/late.xml"
aws s3api get-bucket-policy-status --bucket "$BUCKET"
```

*Illustrative (not run): Needs a real AWS account; the emulator steps above show the same commands with real output from AWS Emulator.*

**Expected:** `PUT: 200`; the `s3:TestEvent` from your setup and one `ObjectCreated:Put`; `after expiry: 403` with "Request has expired"; and `"IsPublic": false`. Then run `./verify.sh` in the same terminal.

## Verify

`verify.sh` checks the bucket (tags, all four Block Public Access settings, `BucketOwnerEnforced`, versioning, default encryption), each lifecycle rule, the TLS deny in the bucket policy and `get-bucket-policy-status`, then the queue (long polling, the dead-letter queue after 5 receives), the queue policy (only `s3.amazonaws.com`, pinned to this bucket and account) and the notification. Then it proves Done live: it signs a 20-second PUT URL with `./kl-images.sh` (your build if `KL_IMAGES_JAR` names it), uploads a test photo to `stores/ST-PUN-0042/products/PR-VERIFY/original.jpg` with `curl`, waits until the URL has expired and sends the same upload again, and looks in kl-image-events-q for the event of the first upload, matched by its version ID. Messages that are not its own go back to the queue at once. At the end it deletes the test photo's version and its message. It takes about half a minute, most of it waiting for the URL to expire. Here it ran against AWS Emulator after the rehearsal.

```bash
./verify.sh
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
INFO  account 000000000000 (AWS Emulator), bucket kl-product-images-7f3a, Region ap-south-1
PASS  bucket kl-product-images-7f3a with the tags project, lab=m06, owner and expires=2026-12-28
PASS  Block Public Access: all four settings on
PASS  Object Ownership: BucketOwnerEnforced, so ACLs are disabled
PASS  versioning: Enabled
PASS  default encryption: SSE-S3 (AES256)
PASS  lifecycle: originals under stores/ move to STANDARD_IA at day 30, GLACIER_IR at day 120
PASS  lifecycle: replaced and deleted versions are removed 30 days after they become noncurrent
PASS  lifecycle: incomplete multipart uploads are aborted after 7 days and expired delete markers removed
PASS  lifecycle: photos tagged kl-review=rejected expire 7 days after upload
PASS  bucket policy denies every request without TLS (aws:SecureTransport false)
PASS  get-bucket-policy-status: IsPublic false
PASS  kl-image-events-q: long polling 20 s, dead-letter queue kl-image-events-dlq after 5 receives, SSE-SQS true
PASS  queue policy: only s3.amazonaws.com may send, for arn:aws:s3:::kl-product-images-7f3a in account 000000000000
PASS  notification: s3:ObjectCreated:* for stores/…/original.jpg goes to kl-image-events-q
INFO  signing with solution/target/kl-images.jar
PASS  upload through the presigned PUT URL: HTTP 200 for stores/ST-PUN-0042/products/PR-VERIFY/original.jpg
INFO  waiting 22 s until the URL has expired
PASS  the same URL after it expired: HTTP 403, "Request has expired"
PASS  kl-image-events-q received the ObjectCreated event for that upload (version IqCQDsts…)
INFO  deleted the test photo's version; the bucket holds no trace of the check
All checks passed.
```

## If something goes wrong

- **The first upload through a fresh URL fails: 403 `SignatureDoesNotMatch`, 403 "Request has expired" although the URL is seconds old, or `ExpiredToken`.** Cause: `SignatureDoesNotMatch`: the request differs from what was signed. Usually `curl` sent no `Content-Type: image/jpeg` header (or another type), or the URL lost its query string because `$URL` was not in double quotes and the shell treated `&` as a command separator. "Request has expired" on a new URL: the clock in WSL 2 has drifted (it can after the laptop sleeps), so the signing time written into the URL is wrong; a clock that runs behind makes a new URL look old to S3. `ExpiredToken`: the temporary credentials that signed the URL had already expired, for example an `aws login` session older than its 12 hours. Fix: Quote the URL ("$URL") and send exactly `-H 'Content-Type: image/jpeg'`. Compare `date -u` with the real time; if WSL 2 has drifted, run `wsl --shutdown` in PowerShell and open the terminal again. For expired credentials, run `aws login --profile kl-dev --remote` again and sign a new URL.
- **`setup-pipeline.sh` fails at the notification with "Unable to validate the following destination configurations", even after its retries.** Cause: S3 tested the queue policy and may not send to the queue: the `aws:SourceArn` in `queue-policy.json` names another bucket (a typo, or the suffix of another shell), `ACCOUNT_ID` was not replaced, or the queue was switched to SSE-KMS with a key whose key policy does not let `s3.amazonaws.com` use it. Fix: Read the policy the queue really has: `aws sqs get-queue-attributes --queue-url "$QUEUE_URL" --attribute-names Policy --query Attributes.Policy --output text | jq .`, and compare its condition with `arn:aws:s3:::$BUCKET` and your account ID. Keep SSE-SQS (`SqsManagedSseEnabled=true`), or give a customer managed key the two KMS actions for S3. Run the script again; it applies every setting again.
- **The upload returned 200, but `./kl-images.sh events` waits 20 seconds and reports `0 event(s) handled`.** Cause: The notification does not match the key (a filter matches the key exactly, letter case included, so `Original.JPG` or a key outside `stores/` is ignored), a later `put-bucket-notification-configuration` replaced the configuration without the queue (the call replaces the whole configuration), or another consumer, such as `verify.sh` or a second terminal, received the message first, which hides it for the 60-second visibility timeout. Fix: Check `aws s3api get-bucket-notification-configuration --bucket "$BUCKET"` for `new-product-photos` with the prefix and suffix. Look at `ApproximateNumberOfMessagesNotVisible` with `aws sqs get-queue-attributes --queue-url "$QUEUE_URL" --attribute-names All`: a message in flight comes back after the visibility timeout. Upload once more and read again.

## Clean up

`cleanup.sh` removes the event notification first, so that nothing is sent while the queues go, then deletes both queues with any messages in them. Then it empties the bucket: every version and every delete marker, in batches, and any incomplete multipart upload. `aws s3 rb --force` is not enough for a versioned bucket: it deletes current objects only, which adds delete markers and leaves every version, so the bucket never becomes empty. Then it deletes the bucket and the scratch folder `work/`, and ends with the sweep. After a queue is deleted, SQS needs 60 seconds before a queue with the same name can be created again, so wait a minute before you run a setup script again. Here it ran against the emulator after `verify.sh`.

```bash
./cleanup.sh
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
removed the event notification of kl-product-images-7f3a
deleted queue kl-image-events-q (it held about 0 message(s))
deleted queue kl-image-events-dlq (it held about 0 message(s))
deleted 4 object version(s) and delete marker(s) from kl-product-images-7f3a
deleted bucket kl-product-images-7f3a
KiranaLoop sweep: 2026-12-26 17:11 UTC, Regions: ap-south-1 ap-south-2 us-east-1
STATE REGION      CHECK                          RESOURCE
SKIP  ap-south-2  Region not enabled             -

Skipped (not enabled): ap-south-2
PASS: nothing billable found in 66 checks.
```

## Reflection

Your upload URLs last 10 minutes, and the bucket policy refuses upload signatures older than 15. A store owner in a village outside Pune, on a weak mobile connection, keeps retrying a 4 MB photo for 25 minutes. What happens to each retry, and how would you change the design (who asks for a fresh URL and when, a presigned URL per part of a multipart upload, or a presigned POST) so that the photo arrives without weakening either limit?

## Files

- `starter/`: what you begin with
- `solution/`: a finished version to compare with
- `verify.sh`: prints PASS or FAIL per check
- `cleanup.sh`: deletes everything this lab created
- `cost.md`: what the lab costs, and what it costs if left running
