/* Module 6 wrap: the s3 reference cheat sheet, the module summary, references and the module quiz.
   Module 6 has no weekly review and no checkpoint (the Phase 3 checkpoint is in Module 7). */
COURSE.addCheatsheet({
  id: 's3',
  module: 'm06',
  title: 'S3 storage classes, lifecycle, access control and presigned URLs',
  blocks: [
    { type: 'table', caption: 'Storage classes (ap-south-1). All are designed for 99.999999999% durability and keep data in at least three AZs, except One Zone-IA', head: ['Class (API name)', 'Storage per GB-month', 'First byte', 'Minimum duration', 'Minimum billable size', 'Reading it back'], rows: [
      ['Standard (`STANDARD`)', '{{price:s3.standard.gbmonth}}', 'Milliseconds', 'None', 'None', 'Requests only'],
      ['Intelligent-Tiering (`INTELLIGENT_TIERING`)', '{{price:s3.int.frequent.gbmonth}} in Frequent Access, less in colder tiers', 'Milliseconds (optional archive tiers: restore first)', 'None', 'None; objects under 128 KB are not monitored and stay in Frequent Access', 'No retrieval fee; monitoring {{price:s3.int.monitoring.1k}}'],
      ['Standard-IA (`STANDARD_IA`)', '{{price:s3.standard-ia.gbmonth}}', 'Milliseconds', '30 days', '128 KB', '{{price:s3.standard-ia.retrieval.gb}}'],
      ['One Zone-IA (`ONEZONE_IA`), one AZ', '{{price:s3.onezone-ia.gbmonth}}', 'Milliseconds', '30 days', '128 KB', 'Per GB; only for data you can re-create'],
      ['Glacier Instant Retrieval (`GLACIER_IR`)', '{{price:s3.glacier-ir.gbmonth}}', 'Milliseconds', '90 days', '128 KB', 'Per GB, more than Standard-IA'],
      ['Glacier Flexible Retrieval (`GLACIER`)', '{{price:s3.glacier-fr.gbmonth}}', 'Restore first: Expedited 1–5 min, Standard 3–5 h, Bulk 5–12 h', '90 days', '40 KB added per object (32 KB at this rate, 8 KB at Standard)', 'By restore tier; Bulk is free'],
      ['Glacier Deep Archive (`DEEP_ARCHIVE`)', '{{price:s3.deep-archive.gbmonth}}', 'Restore first: Standard within 12 h, Bulk within 48 h', '180 days', '40 KB added per object', 'By restore tier']
    ] },
    { type: 'callout', kind: 'cost', title: 'What the minimums do to a bill', md: `- Delete, overwrite or transition an object before its minimum duration and S3 bills the remaining days.
- Under 128 KB, Standard-IA, One Zone-IA and Glacier Instant Retrieval bill 128 KB per object, and every transition is a billed request; since September 2024 lifecycle skips objects under 128 KB unless a size filter says otherwise.
- The archive classes add 40 KB per object: bundle millions of small files into one archive file first.
- Standard-IA saves {{cost:s3.standard.gbmonth - s3.standard-ia.gbmonth}} per GB-month and charges {{price:s3.standard-ia.retrieval.gb}} for each GB read back, so data read in full about once a month costs more there than in Standard.
- A restored archive copy is billed at the Standard rate for the days you ask for, on top of the archived object.
- Choose: unknown access pattern → Intelligent-Tiering; clear ageing → lifecycle transitions; short-lived data → Standard with an Expiration. S3 Express One Zone lives only in directory buckets, in one AZ: fast, rebuildable data, never the only copy.` },
    { type: 'table', caption: 'Lifecycle rule shapes (up to 1,000 rules per bucket, not adjustable)', head: ['Element', 'Shape', 'Rules to remember'], rows: [
      ['Filter', '`{}` (every object), `{"Prefix": "stores/"}`, `{"Tag": {"Key": "kl-review", "Value": "rejected"}}`, `{"ObjectSizeGreaterThan": 131072}`, or `{"And": {…}}` to combine', 'A prefix plus tags, or several tags, need `And`. A rule with a tag filter cannot hold AbortIncompleteMultipartUpload or ExpiredObjectDeleteMarker'],
      ['Transitions', '`[{"Days": 30, "StorageClass": "STANDARD_IA"}, {"Days": 120, "StorageClass": "GLACIER_IR"}]`', 'Current versions only; only towards colder classes; Standard-IA and One Zone-IA at 30 days or later; a rule cannot leave objects in a class for less than its minimum (Standard-IA at 30 then Glacier IR at 40 is rejected)'],
      ['Expiration', '`{"Days": 14}`, or `{"ExpiredObjectDeleteMarker": true}` in a rule without `Days` (S3 rejects both in one rule)', 'Unversioned bucket: permanent delete. Versioned bucket: adds a delete marker and the bytes stay as a noncurrent version'],
      ['NoncurrentVersionTransitions, NoncurrentVersionExpiration', '`{"NoncurrentDays": 30}`, optionally `"NewerNoncurrentVersions": 2`', 'The only actions that free the storage of replaced and deleted versions. Days count from when a version was replaced or deleted. NewerNoncurrentVersions (1–100) keeps that many newest old versions for ever and needs a Filter element'],
      ['AbortIncompleteMultipartUpload', '`{"DaysAfterInitiation": 7}`', 'The only way, short of aborting by hand, to free the parts of uploads that never completed; listings never show them'],
      ['How rules run', 'Once a day, in the background', 'S3 adds N days to the creation time and rounds up to midnight UTC; actions run asynchronously, but billing follows the rule. When rules overlap, permanent deletion wins over transition, and transition over creating a delete marker. CloudTrail does not log lifecycle actions; server access logs do. `head-object` shows the `x-amz-expiration` that applies']
    ] },
    { type: 'table', caption: 'How S3 decides a request, in order (lessons 2.2 and 6.4)', head: ['Step', 'Check', 'What decides it'], rows: [
      ['1', 'Authentication', 'A valid SigV4 signature, a presigned URL that has not expired, and signing credentials that are still valid; otherwise 403 (`SignatureDoesNotMatch`, "Request has expired", `ExpiredToken`)'],
      ['2', 'Explicit Deny anywhere', 'A matching Deny in an SCP, RCP, endpoint policy, bucket or access point policy, identity policy, permissions boundary, session policy or key policy ends it: Deny'],
      ['3', 'Organisation guardrails', 'SCPs over the caller\'s account and RCPs over the bucket\'s account must allow (never in the management account)'],
      ['4', 'Network path', 'Through a VPC endpoint: its endpoint policy must allow the bucket and action'],
      ['5', 'Block Public Access', 'IgnorePublicAcls and RestrictPublicBuckets remove public grants at request time; BlockPublicAcls and BlockPublicPolicy refuse new public ACLs and policies when they are written'],
      ['6', 'A grant', 'Same account: the identity policy or the bucket (or access point) policy allows. Cross-account: both sides allow. ACLs grant nothing with BucketOwnerEnforced. A permissions boundary and session policy must allow too'],
      ['7', 'SSE-KMS objects', 'The KMS key policy or a grant allows `kms:Decrypt` for reads and `kms:GenerateDataKey` for writes']
    ] },
    { type: 'table', caption: 'Guardrails and conditions that keep a bucket private', head: ['Control', 'What it does'], rows: [
      ['Block Public Access, all four settings', 'On by default for new buckets; set it on the account too, or for the whole organisation with an Amazon S3 policy (all four together). The most restrictive level wins'],
      ['Object Ownership `BucketOwnerEnforced`', 'Default for new buckets: ACLs disabled, the bucket owner owns every object; a request with an ACL other than `bucket-owner-full-control` fails'],
      ['`aws:SecureTransport` = false in a Deny', 'Refuses plain HTTP; add `s3:TlsVersion` NumericLessThan 1.2 to refuse old TLS'],
      ['`aws:SourceVpce`, `aws:SourceVpc`', 'Limit a bucket to your endpoint or VPC; `aws:SourceIp` never matches requests that arrive through an endpoint'],
      ['`aws:ResourceOrgID` in an endpoint policy', 'Your network can reach only your organisation\'s buckets'],
      ['`s3:signatureAge` NumericGreaterThan (ms) in a Deny', 'Caps the age of any signature S3 accepts, so a presigned URL signed for days still dies after, say, 15 minutes'],
      ['IAM Access Analyzer `check-no-public-access`, `validate-policy`', 'Fail a pipeline before a public or broken policy is deployed; `get-bucket-policy-status` is S3\'s own verdict afterwards']
    ] },
    { type: 'table', caption: 'Encryption at rest', head: ['Option', 'Key held by', 'Use it for', 'Watch out for'], rows: [
      ['SSE-S3 (`AES256`), default for every new object since 5 January 2023', 'S3', 'Product images, logs, exports', 'Anyone with `s3:GetObject` can read: no second permission. No charge'],
      ['SSE-KMS (`aws:kms`) with a bucket key', 'KMS: `aws/s3` or a customer managed key ({{price:kms.key.month}})', 'Invoices, KYC documents: a second permission and an audit trail', 'Readers need `kms:Decrypt`; requests cost {{price:kms.requests.10k}} and count against KMS quotas, which `BucketKeyEnabled` cuts by up to 99%; CloudTrail then shows the bucket ARN as the encryption context; objects written earlier keep their old setting until copied; cross-account reads need a customer managed key; name the key by its ARN in the default encryption (an alias resolves in the requester\'s account)'],
      ['DSSE-KMS (`aws:kms:dsse`)', 'KMS, two independent layers', 'Rules that demand two layers', 'No bucket keys, so more KMS requests'],
      ['SSE-C', 'You, sent with every request', 'Rarely', 'Blocked by default on new buckets since April 2026 (`BlockedEncryptionTypes`); keep the block when you rewrite the encryption configuration'],
      ['Client-side encryption', 'Your application (S3 Encryption Client, AWS Encryption SDK)', 'Plaintext must never leave your code', 'S3 stores ciphertext only; you manage the keys']
    ] },
    { type: 'table', caption: 'Presigned URLs', head: ['Rule', 'Detail'], rows: [
      ['Whose permission', 'The signer\'s, evaluated when the URL is used: identity policy, bucket policy, Block Public Access, SCPs and RCPs, KMS key policy. Signing is local: no AWS call, no record, nothing to revoke'],
      ['What the signature fixes', 'Method, bucket, one key, the signed headers (sign `Content-Type` for uploads) and the expiry (`X-Amz-Date` plus `X-Amz-Expires`); change any of them and S3 answers `SignatureDoesNotMatch`'],
      ['PUT or POST', 'A presigned PUT cannot limit size or allow a key prefix. A presigned POST carries a signed policy: `content-length-range`, `starts-with` on `$key` and `$Content-Type`, exact fields'],
      ['Reuse and revocation', 'Works any number of times until it expires. To stop URLs early, remove the signer\'s permission or credentials; cap signature age with `s3:signatureAge`'],
      ['When S3 checks', 'When a request arrives: a download that starts shortly before the expiry finishes'],
      ['Audit', 'CloudTrail data events and server access logs show the signing session and `X-Amz-Expires` when a URL is used; log each issuance yourself (user, key, expiry, session)']
    ] },
    { type: 'table', caption: 'The longest a presigned URL can work, by signing credentials', head: ['Signed with', 'The URL stops working at the latest'], rows: [
      ['IAM user access keys', '7 days (604,800 seconds), the SigV4 maximum'],
      ['A role session from AssumeRole', 'When the session ends: 1 hour by default, up to the role\'s maximum session duration (1 to 12 hours)'],
      ['IAM Identity Center (permission set)', 'The permission set\'s session duration: 1 hour by default, up to 12 hours'],
      ['EC2 instance profile', 'When the instance\'s role credentials rotate, typically about 6 hours'],
      ['ECS task role', 'When the task credentials rotate, every 1 to 6 hours'],
      ['`aws login` (console credentials)', '15 minutes: the credentials last 15 minutes, and although the CLI and SDKs refresh them for up to 12 hours, each URL keeps the credentials it was signed with'],
      ['The S3 console', 'You choose 1 minute to 12 hours']
    ] },
    { type: 'table', caption: 'Event notifications', head: ['Item', 'Rule'], rows: [
      ['Destinations', 'SQS standard queue, SNS topic, Lambda function (each needs a resource policy that allows `s3.amazonaws.com`, pinned with `aws:SourceArn` and `aws:SourceAccount`), or EventBridge (one switch per bucket). FIFO queues only through EventBridge'],
      ['Encrypted queues', 'SSE-SQS works as it is; SSE-KMS needs a customer managed key whose key policy lets `s3.amazonaws.com` call `kms:GenerateDataKey` and `kms:Decrypt` (the AWS managed `aws/sqs` key cannot be changed)'],
      ['Filters', 'Event types plus one prefix and one suffix per configuration, matched exactly; no wildcards; a space is written `+`; configurations for the same event types cannot overlap'],
      ['Saving', '`put-bucket-notification-configuration` replaces the whole configuration; S3 validates every destination ("Unable to validate the following destination configurations") and sends an `s3:TestEvent`'],
      ['Delivery', 'At least once, usually within seconds, sometimes a minute or more; not ordered (the `sequencer` orders events for one key); keys arrive URL-encoded'],
      ['Loops', 'Never write into what triggers you: trigger on `/original.jpg`, write `w320.jpg`, or use a second bucket']
    ] },
    { type: 'table', caption: 'Protection: versioning, replication and Object Lock', head: ['Feature', 'Rules'], rows: [
      ['Versioning', 'Unversioned → Enabled → Suspended, never back to unversioned. A simple DELETE adds a delete marker; delete the marker to undelete; deleting a version needs `s3:DeleteObjectVersion`. Restore an old version by copying it onto the key. Allow up to 15 minutes after first enabling it before the first writes'],
      ['Replication (SRR, CRR)', 'Versioning on both buckets and a role S3 assumes. Copies new objects only (S3 Batch Replication for the rest); no delete markers unless enabled; deletes of a version never; not Glacier Flexible Retrieval or Deep Archive objects. Replication Time Control: 99.9% within 15 minutes, extra per GB'],
      ['Object Lock', 'Needs versioning, cannot be turned off. Governance: `s3:BypassGovernanceRetention` plus the bypass header can delete or shorten. Compliance: nobody, not even root, until the date; only extend. Legal hold: no end date, removable with `s3:PutObjectLegalHold`']
    ] },
    { type: 'table', caption: 'Limits that shape designs', head: ['Limit', 'Value'], rows: [
      ['Request rate per partitioned prefix', 'At least 3,500 PUT, COPY, POST or DELETE and 11,000 GET or HEAD per second; S3 adds partitions gradually and answers 503 Slow Down meanwhile'],
      ['One PUT; the S3 console', '5 GB; 160 GB'],
      ['Largest object', '48.8 TiB (50 TB) with multipart upload; above 5 TB use the S3 Transfer Manager with the CRT'],
      ['Multipart parts', '1 to 10,000 parts of 5 MiB to 5 GiB (the last may be smaller): part size ≥ object size ÷ 10,000'],
      ['Key; user metadata; tags', '1,024 bytes; 2 KB; 10 tags per object'],
      ['Bucket policy; lifecycle rules', '20 KB; 1,000 rules'],
      ['Delete in one request', '1,000 keys (or key and version pairs) with DeleteObjects'],
      ['Presigned URL', '7 days at most, less with temporary credentials (table above)'],
      ['Buckets', 'The first 2,000 general purpose buckets in an account cost nothing to exist']
    ] },
    { type: 'table', caption: 'Choosing block and file storage (lesson 6.6)', head: ['Need', 'Choose'], rows: [
      ['Whole objects over HTTPS, any number of readers', 'S3'],
      ['A disk for one server: boot volume, database on EC2', 'EBS gp3; io2 for demanding databases'],
      ['Scratch or cache data you can lose', 'Instance store'],
      ['Linux servers in several AZs sharing files', 'EFS: Regional, General Purpose, Elastic throughput, a mount target per AZ (TCP 2049)'],
      ['Windows SMB shares with Active Directory', 'FSx for Windows File Server'],
      ['HPC or ML at hundreds of GB/s', 'FSx for Lustre'],
      ['Moving a NetApp or ZFS file server as it is', 'FSx for NetApp ONTAP or FSx for OpenZFS'],
      ['Read-heavy jobs over data already in S3', 'Mountpoint for Amazon S3 (cannot modify existing files)'],
      ['File tools that edit and rename bucket data', 'S3 Files (versioned bucket, SSE-S3 or SSE-KMS)']
    ] },
    { type: 'callout', kind: 'warn', title: 'Traps that cost money or data', md: `- An Expiration rule in a versioned bucket only adds delete markers: without NoncurrentVersionExpiration the bytes stay, billed.
- \`aws s3 rb --force\` cannot empty a versioned bucket: delete every version and delete marker first (\`list-object-versions\` and \`delete-objects\`, 1,000 at a time).
- \`put-bucket-notification-configuration\` replaces everything: read, merge and write back, or manage it in CloudFormation or CDK.
- A presigned URL dies with its credentials: role URLs last hours, \`aws login\` URLs 15 minutes, whatever expiry you ask for.
- Versioning multiplies storage for objects that are rewritten often.
- A bucket policy with a Deny for everyone outside your endpoint locks out the console and the pipeline too: exempt a break-glass role.` },
    { type: 'code', lang: 'bash', illustrative: 'Reference commands for your own account; the lessons and the lab run them step by step against AWS Emulator.', code: `B=kl-product-images-$KL_SUFFIX
# Create a private, versioned bucket (Block Public Access and BucketOwnerEnforced are the defaults; set them anyway)
aws s3api create-bucket --bucket "$B" --create-bucket-configuration LocationConstraint=ap-south-1
aws s3api put-public-access-block --bucket "$B" --public-access-block-configuration \\
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-ownership-controls --bucket "$B" --ownership-controls 'Rules=[{ObjectOwnership=BucketOwnerEnforced}]'
aws s3api put-bucket-versioning --bucket "$B" --versioning-configuration Status=Enabled
aws s3api put-bucket-policy --bucket "$B" --policy file://bucket-policy.json
aws s3api get-bucket-policy-status --bucket "$B"                      # "IsPublic": false

# Lifecycle: apply, read back, and see which rule decides an object's expiry
aws s3api put-bucket-lifecycle-configuration --bucket "$B" --lifecycle-configuration file://lifecycle.json
aws s3api get-bucket-lifecycle-configuration --bucket "$B" --query 'Rules[].[ID,Status]' --output text
aws s3api head-object --bucket "$B" --key stores/ST-PUN-0042/products/PR-DAL-1KG/original.jpg --query Expiration

# Versions: list, restore an old one by copying it, undelete by deleting the marker
aws s3api list-object-versions --bucket "$B" --prefix stores/ST-PUN-0042/ --query '{V:Versions[].[Key,VersionId,IsLatest],D:DeleteMarkers[].[Key,VersionId]}'
aws s3api copy-object --bucket "$B" --key "$KEY" --copy-source "$B/$KEY?versionId=$OLD_VERSION"
aws s3api delete-object --bucket "$B" --key "$KEY" --version-id "$MARKER_VERSION"

# Presigned URLs: the CLI signs GET only; use an SDK (kl-images in the lab) for PUT and POST
aws s3 presign "s3://$B/stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg" --expires-in 300

# Events to SQS: the queue policy first, then the notification, then read
aws sqs set-queue-attributes --queue-url "$QUEUE_URL" --attributes file://queue-attributes.json
aws s3api put-bucket-notification-configuration --bucket "$B" --notification-configuration file://notification.json
aws sqs receive-message --queue-url "$QUEUE_URL" --wait-time-seconds 20 --max-number-of-messages 10

# Encryption for the invoices bucket: SSE-KMS with a bucket key, the key named by its ARN, SSE-C still blocked
KEY_ARN=$(aws kms describe-key --key-id alias/kl-invoices --query KeyMetadata.Arn --output text)
aws s3api put-bucket-encryption --bucket "kl-invoices-$KL_SUFFIX" --server-side-encryption-configuration \\
  '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"aws:kms","KMSMasterKeyID":"'"$KEY_ARN"'"},"BucketKeyEnabled":true,"BlockedEncryptionTypes":{"EncryptionType":["SSE-C"]}}]}'

# Empty and delete a versioned bucket (up to 1,000 versions and markers per call; repeat until none are left)
aws s3api list-object-versions --bucket "$B" --max-items 500 --output json \\
  | jq '{Objects: ([(.Versions // [])[], (.DeleteMarkers // [])[]] | map({Key, VersionId})), Quiet: true}' > delete.json
aws s3api delete-objects --bucket "$B" --delete file://delete.json
aws s3api delete-bucket --bucket "$B"` }
  ]
});

COURSE.extendModule('m06', {
  summary: `**Keys are the design.** S3 stores objects under flat keys; a {{term:key prefix}} is only leading characters, but policies, lifecycle rules, replication and notifications all filter by it. KiranaLoop puts the store first (\`stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg\`). Writes are strongly consistent, overlapping writers are last-writer-wins unless you use conditional writes, and each partitioned prefix serves at least 3,500 writes and 11,000 reads a second, with 503 Slow Down while S3 scales. One PUT carries 5 GB; a {{term:multipart upload}} reaches 48.8 TiB in up to 10,000 parts.

**Pay for the access you have.** Every {{term:storage class}} has a minimum: 30 days and 128 KB for the IA classes, 90 days for Glacier Instant and Flexible Retrieval, 180 for Deep Archive, 40 KB extra per archived object, plus retrieval fees. {{term:Intelligent-Tiering}} suits unknown patterns. A {{term:lifecycle rule}} moves and expires objects; in a versioned bucket only NoncurrentVersionExpiration frees replaced versions, and AbortIncompleteMultipartUpload frees failed uploads.

**Protect against mistakes and Regional failures.** {{term:Versioning}} turns deletes into delete markers and overwrites into new versions; restore by copying the old version. Replication copies new objects to another bucket or Region (Batch Replication for old ones); {{term:Object Lock}} governance mode allows an audited override, compliance mode allows none.

**Private by default, and kept that way.** New buckets have all four {{term:Block Public Access}} settings on and ACLs disabled. S3 decides each request like IAM: an explicit deny wins, SCPs, RCPs and endpoint policies cap, an identity or bucket policy grants, and SSE-KMS adds the key policy. Deny plain HTTP, use \`aws:SourceVpce\` for internal data, and check every policy change with IAM Access Analyzer.

**Encrypt, lend and react.** {{term:SSE-S3}} is the default; {{term:SSE-KMS}} with a {{term:bucket key}} adds a second permission and an audit trail. A {{term:presigned URL}} lends the signer's permission for one request on one key, for at most 7 days and never longer than the signing credentials; a presigned POST can limit size and type. An {{term:S3 event notification}} delivers at least once to SQS, SNS, Lambda or EventBridge, so the consumer is idempotent and has a {{term:dead-letter queue}}.

**Choose the right shape.** Objects go to S3; one server's disk to EBS; scratch data to instance store; shared Linux files to EFS; SMB, Lustre, ONTAP and OpenZFS to FSx; file access to bucket data to Mountpoint (read-heavy) or S3 Files (full file semantics).

**The lab** built KiranaLoop's photo pipeline: a private, versioned bucket with lifecycle rules, a Java CLI that signs PUT and GET URLs, and S3 events to kl-image-events-q with a dead-letter queue, proven by an upload that works, the same URL failing after expiry, \`IsPublic: false\` and the event in the queue.`,
  references: [
    { title: 'Security best practices for Amazon S3 (Amazon S3 User Guide)', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/security-best-practices.html' },
    { title: 'Managing the lifecycle of objects (Amazon S3 User Guide)', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html' },
    { title: 'Establishing guardrails and monitoring for presigned URLs (AWS Prescriptive Guidance)', url: 'https://docs.aws.amazon.com/prescriptive-guidance/latest/presigned-url-best-practices/introduction.html' },
    { title: 'Work with S3 Event Notifications (AWS SDK for Java 2.x Developer Guide)', url: 'https://docs.aws.amazon.com/sdk-for-java/latest/developer-guide/examples-s3-event-notifications.html' },
    { title: 'Choosing an AWS storage service (AWS decision guide)', url: 'https://docs.aws.amazon.com/decision-guides/latest/storage-on-aws-how-to-choose/choosing-aws-storage-service.html' }
  ],
  cheatsheet: { ref: 's3' },
  quiz: [
    { id: 'm06-q01', type: 'single', difficulty: 2, lesson: 'm06-l1', stem: 'KiranaLoop keeps the product photos of 20,000 kirana stores in one bucket. Later it must give each store\'s staff access to that store\'s photos only, run lifecycle rules per kind of file, and send events only for new originals. Which key layout serves all three?', options: [
      { text: '`stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg`', correct: true, why: 'Store first gives one prefix per store for a policy (`stores/ST-PUN-0042/*`), lifecycle filters and listings; 20,000 stores spread the request rate over many key ranges; and the fixed file name lets a suffix filter pick out originals.' },
      { text: '`2026-12-23/ST-PUN-0042/PR-ATTA-5KG.jpg`', correct: false, why: 'Date first sends every write of the day to one narrow key range, and lifecycle and notification filters, which match only prefixes, could no longer select one store.' },
      { text: '`images/7c9e6679-7425-40de-944b-e07fc1f90ae7.jpg`', correct: false, why: 'Random names spread the load but say nothing about the store or the kind of file, so no key-based policy, lifecycle filter or notification filter can pick them out.' },
      { text: '`PR-ATTA-5KG.jpg`', correct: false, why: 'Every store that sells the same product would write the same key, and the last writer would win.' }
    ] },
    { id: 'm06-q02', type: 'short', difficulty: 2, lesson: 'm06-l1', stem: 'The nightly backup of KiranaLoop\'s catalogue database is 1 TiB and goes up as a multipart upload. What is the smallest whole number of MiB per part that keeps it within the part limit?', accept: ['105', '105 MiB', '105MiB', 're:^\\s*105\\s*(mib|mb)?\\s*$'], explain: '1 TiB is 1,048,576 MiB and an upload can have at most 10,000 parts: 1,048,576 ÷ 10,000 = 104.9, so 105 MiB is the smallest whole size; in practice you would choose a round size such as 128 MiB. At 8 MiB per part, 10,000 parts reach only about 78 GiB.' },
    { id: 'm06-q03', type: 'order', difficulty: 1, lesson: 'm06-l1', stem: 'Put the steps of a multipart upload in order.', items: [
      'CreateMultipartUpload returns an upload ID for the bucket and key',
      'UploadPart sends numbered parts, in parallel if you like, and returns an ETag for each',
      'CompleteMultipartUpload lists every part number with its ETag',
      'S3 assembles the object, and GET and LIST see it with an ETag ending in -N'
    ], explain: 'Nothing is visible until CompleteMultipartUpload succeeds. Parts may arrive in any order and a failed part is retried alone. An upload that is never completed or aborted keeps its parts, billed, until AbortMultipartUpload or a lifecycle rule removes them.' },
    { id: 'm06-q04', type: 'match', difficulty: 1, lesson: 'm06-l2', stem: 'Match each storage class to the rule that most often decides whether it fits.', pairs: [
      { left: 'Standard-IA', right: 'At least 30 days and 128 KB billed per object, plus a fee per GB read' },
      { left: 'Glacier Instant Retrieval', right: 'Millisecond reads after a 90-day minimum, for data read about once a quarter' },
      { left: 'Glacier Flexible Retrieval', right: 'Restore first, from minutes to 12 hours; Bulk restores are free' },
      { left: 'Glacier Deep Archive', right: 'A 180-day minimum and restores within 12 or 48 hours' },
      { left: 'Intelligent-Tiering', right: 'No retrieval fees, a monitoring fee per object of 128 KB or more' }
    ], explain: 'The infrequent-access classes trade a lower storage price for minimum durations, a minimum billable size and retrieval fees. Glacier Instant Retrieval still reads in milliseconds; Flexible Retrieval and Deep Archive need a restore. Intelligent-Tiering moves each object between tiers by itself and never charges for reading.' },
    { id: 'm06-q05', type: 'single', difficulty: 3, lesson: 'm06-l2', stem: 'A versioned bucket has two lifecycle rules: photos tagged `kl-review=rejected` expire 7 days after upload, and for every object `NoncurrentVersionExpiration` has `NoncurrentDays: 30` and `NewerNoncurrentVersions: 1`. A store owner uploads one photo of PR-DAL-1KG, a moderator rejects it at once, and nobody touches the key again. What happens to the photo\'s bytes?', options: [
      { text: 'They are kept, and billed, indefinitely: the expiry adds a delete marker, and the photo becomes the newest noncurrent version, which `NewerNoncurrentVersions: 1` always keeps', correct: true, why: 'A delete marker is the current version, not a newer noncurrent one, so the photo\'s version never gets a newer noncurrent version and the rule keeps it. Without NewerNoncurrentVersions, as in the lab, the version goes 30 days after it became noncurrent.' },
      { text: 'They are deleted 37 days after the upload: 7 days to the delete marker, then 30 days as a noncurrent version', correct: false, why: 'That is what happens without NewerNoncurrentVersions. With a value of 1, S3 keeps the newest noncurrent version, however old it is.' },
      { text: 'They are deleted on day 7, because Expiration deletes the object', correct: false, why: 'Only in an unversioned bucket. In a versioned bucket Expiration adds a delete marker and the bytes stay.' },
      { text: 'S3 rejects the configuration, because a rule with a tag filter cannot expire objects', correct: false, why: 'Tag filters work with Expiration. What they cannot hold is AbortIncompleteMultipartUpload or ExpiredObjectDeleteMarker.' }
    ] },
    { id: 'm06-q06', type: 'multi', difficulty: 2, lesson: 'm06-l2', stem: 'Which of these choices make S3 bill more than the team expects? Select all that apply.', options: [
      { text: 'Moving 20 KB thumbnails to Standard-IA', correct: true, why: 'Each is billed as 128 KB, and every transition is a billed request.' },
      { text: 'Writing a 7-day reconciliation export straight to Standard-IA', correct: true, why: 'The 30-day minimum is billed even when the file is deleted after 7 days, and every read adds a retrieval fee.' },
      { text: 'Archiving a million 10 KB delivery notes to Deep Archive as one object each', correct: true, why: 'Each object adds 40 KB of overhead (32 KB at the archive rate and 8 KB at Standard), four times the data; bundle them first.' },
      { text: 'Putting 5 MB product originals with an unknown access pattern in Intelligent-Tiering', correct: false, why: 'No retrieval fees and a small monitoring fee per object: the sensible default for large objects nobody can predict.' },
      { text: 'Keeping a 7-day export in Standard with a 7-day Expiration rule', correct: false, why: 'Standard has no minimum duration, so you pay for the week and nothing more.' }
    ] },
    { id: 'm06-q07', type: 'single', difficulty: 2, lesson: 'm06-l3', stem: '`kl-invoices-<suffix>` replicates `invoices/` to `kl-invoices-dr-<suffix>` in ap-south-2 with a filter-based rule; delete marker replication is left at its default. Someone runs `aws s3 rm` on an invoice in the source. What does each bucket show for that key?', options: [
      { text: 'The source has a delete marker, so GET returns 404; in the DR bucket the invoice is still current and readable', correct: true, why: 'Delete markers are not replicated unless you turn that on, and deletes of a specific version never are, which protects the DR copy from accidental and malicious deletes.' },
      { text: 'Both buckets show a delete marker within 15 minutes', correct: false, why: 'Only with delete marker replication turned on, which is off by default for filter-based rules.' },
      { text: 'Both buckets lose the invoice for good', correct: false, why: 'A simple delete in a versioned bucket removes no data in either bucket.' },
      { text: 'Replication stops, because a delete cannot be replicated', correct: false, why: 'The rule keeps working for new objects; it does not copy the marker.' }
    ] },
    { id: 'm06-q08', type: 'single', difficulty: 2, lesson: 'm06-l3', stem: 'Daily catalogue snapshots must be protected from accidental deletion for 30 days. Now and then a snapshot contains a mistake, and the platform team must be able to delete it early with an audited override. Which Object Lock setup fits?', options: [
      { text: 'Governance mode with a 30-day default retention; only a break-glass role has `s3:BypassGovernanceRetention` and sends the bypass header', correct: true, why: 'Governance mode stops everyone else, and the override needs its own permission and header, so it is deliberate and visible.' },
      { text: 'Compliance mode with a 30-day default retention', correct: false, why: 'Nobody, not even the root user, could delete the faulty snapshot before the 30 days end.' },
      { text: 'A legal hold on every snapshot', correct: false, why: 'A legal hold has no period: it stays until someone removes it, and anyone with `s3:PutObjectLegalHold` can.' },
      { text: 'Versioning alone, with `s3:DeleteObjectVersion` removed from the application role', correct: false, why: 'A good layer, but an administrator can still delete any version at any time: nothing sets a retention period.' }
    ] },
    { id: 'm06-q09', type: 'multi', difficulty: 2, lesson: 'm06-l4', stem: 'The invoice service\'s role, in the same account as `kl-invoices-7f3a`, calls GetObject on an SSE-KMS invoice through the VPC\'s S3 gateway endpoint. Nothing denies it. Which of these must allow the request? (Choose three.)', options: [
      { text: 'The gateway endpoint\'s endpoint policy', correct: true, why: 'A request that travels through a VPC endpoint is also evaluated against the endpoint policy.' },
      { text: 'The role\'s identity policy or the bucket policy; one of them is enough in the same account', correct: true, why: 'Within one account an allow in either policy grants the request when nothing denies it.' },
      { text: 'The KMS key policy, or a grant, for `kms:Decrypt`', correct: true, why: 'SSE-KMS adds a second permission: without `kms:Decrypt` the read fails even with `s3:GetObject`.' },
      { text: 'Both the identity policy and the bucket policy', correct: false, why: 'Both sides must allow only when the caller and the bucket are in different accounts.' },
      { text: 'An ACL on the invoice object', correct: false, why: 'With Object Ownership set to BucketOwnerEnforced, ACLs are disabled and play no part.' }
    ] },
    { id: 'm06-q10', type: 'single', difficulty: 3, lesson: 'm06-l4', stem: 'To keep `kl-invoices-7f3a` internal, an engineer adds a bucket policy that denies every request whose `aws:SourceIp` is not in the VPC range 10.20.0.0/16. The invoice service reaches S3 through the gateway endpoint. What happens, and what should the condition be?', options: [
      { text: 'The invoice service is denied too: a request through a VPC endpoint carries no public source address, so `aws:SourceIp` never matches the private range; use `aws:SourceVpce` or `aws:SourceVpc`', correct: true, why: 'Through an endpoint the private address is in `aws:VpcSourceIp`, and the endpoint and VPC IDs identify the path. Add a break-glass exception with `aws:PrincipalArn` before deploying a deny like this.' },
      { text: 'It works: `aws:SourceIp` holds the instance\'s private address', correct: false, why: '`aws:SourceIp` is the public address a request comes from; endpoint traffic has none.' },
      { text: 'It works once the NAT gateway is removed from the route tables', correct: false, why: 'The request already uses the gateway endpoint; the NAT gateway has nothing to do with the condition.' },
      { text: 'S3 rejects the policy, because `aws:SourceIp` is not allowed in bucket policies', correct: false, why: 'The key is valid in bucket policies; it is the wrong key for traffic through an endpoint.' }
    ] },
    { id: 'm06-q11', type: 'order', difficulty: 2, lesson: 'm06-l5', stem: 'Put the steps of a product photo\'s upload in KiranaLoop\'s pipeline in order.', items: [
      'The phone asks the KiranaLoop API for an upload link for PR-ATTA-5KG',
      'The API checks that the user owns ST-PUN-0042 and builds the key from the validated IDs',
      'The API signs a PUT for that key and content type, locally, with a 10-minute expiry',
      'The phone sends the photo straight to S3 with the signed Content-Type',
      'S3 checks the signature, the expiry and the signer\'s permissions, then stores a new version',
      'S3 sends an ObjectCreated event to kl-image-events-q; the worker handles it, then deletes the message'
    ], explain: 'Authorisation of the user happens in the API, before signing; the signer\'s AWS permissions are checked by S3 when the URL is used, not when it is signed. The event arrives after the object is stored, at least once, so the worker is idempotent and deletes the message only after handling it.' },
    { id: 'm06-q12', type: 'single', difficulty: 2, lesson: 'm06-l5', stem: 'To add an EventBridge rule for large photos, an engineer runs `put-bucket-notification-configuration` with `{"EventBridgeConfiguration": {}}` on the product-images bucket. Next morning the image worker has received nothing. Why?', options: [
      { text: 'The call replaced the whole notification configuration, so the queue configuration for kl-image-events-q is gone', correct: true, why: 'Read the current configuration, add EventBridge, and write both back, or manage the configuration in CloudFormation or CDK.' },
      { text: 'Turning on EventBridge sends events to the default event bus instead of the queue', correct: false, why: 'EventBridge is added alongside the other destinations; with both configured, S3 sends to both.' },
      { text: 'The queue policy must now also allow `events.amazonaws.com`', correct: false, why: 'S3 itself still sends to the queue. Only an EventBridge rule that targets a queue needs `events.amazonaws.com` in that queue\'s policy.' },
      { text: 'The worker deleted the `s3:TestEvent`, which removed the queue from the bucket', correct: false, why: 'Deleting a message never changes a bucket\'s configuration; the test event only proves that S3 may send.' }
    ] },
    { id: 'm06-q13', type: 'single', difficulty: 2, lesson: 'm06-l5', stem: '`kl-invoices` uses SSE-KMS with a customer managed key. During the month-end GST export, which reads two million invoices, KMS returns ThrottlingException and the KMS bill jumps. Which change fixes both with the least loss of security?', options: [
      { text: 'Turn on an S3 Bucket Key for the bucket, and copy the existing invoices so that they use it', correct: true, why: 'S3 derives object keys from a short-lived bucket-level key, which cuts KMS requests by up to 99%. Objects written earlier keep their old setting until they are copied.' },
      { text: 'Switch to DSSE-KMS', correct: false, why: 'DSSE-KMS cannot use bucket keys and makes more KMS requests, not fewer.' },
      { text: 'Switch to SSE-C, so that KMS is not involved', correct: false, why: 'SSE-C is blocked by default on new buckets since April 2026, puts the key in every client, and losing the key loses the invoices.' },
      { text: 'Raise the SDK\'s retry count', correct: false, why: 'Retries send more requests against the same quota and add cost.' }
    ] },
    { id: 'm06-q14', type: 'match', difficulty: 1, lesson: 'm06-l6', stem: 'Match each KiranaLoop workload to the storage it needs.', pairs: [
      { left: 'A distributor\'s Windows accounting share joined to Active Directory', right: 'FSx for Windows File Server' },
      { left: 'Analysts who rename and edit CSV files that live in a bucket', right: 'S3 Files' },
      { left: 'The data disk of one self-managed database on EC2', right: 'EBS gp3, or io2 when it needs more' },
      { left: 'A NetApp file server moving with its snapshots and SnapMirror', right: 'FSx for NetApp ONTAP' },
      { left: 'Product photos read over HTTPS by the app and CloudFront', right: 'Amazon S3' }
    ], explain: 'Ask what shape the software expects first: whole objects over HTTPS go to S3, one server\'s disk to EBS, shared files to a file service chosen by protocol (SMB to FSx for Windows, NetApp features to ONTAP), and file access to data already in a bucket to S3 Files when files are edited or renamed.' },
    { id: 'm06-q15', type: 'single', difficulty: 2, lesson: 'm06-l6', stem: 'The catalogue servers in ap-south-1a and ap-south-1b need a shared Linux file system for price-list PDFs, used in spiky, unpredictable bursts. Which first configuration is right?', options: [
      { text: 'A Regional EFS file system in General Purpose mode with Elastic throughput and encryption, and a mount target in each AZ that accepts TCP 2049 only from the app security group', correct: true, why: 'General Purpose has the lowest latency, Elastic throughput follows spiky use and bills per GB transferred, and each server mounts the target in its own AZ.' },
      { text: 'Max I/O performance mode with Elastic throughput, for the highest speed', correct: false, why: 'Max I/O is a previous-generation mode with higher latency, and it cannot be combined with Elastic throughput.' },
      { text: 'A One Zone file system in ap-south-1a, mounted from both AZs', correct: false, why: 'It lives in one AZ, so losing that AZ takes the files from both, and the 1b servers always reach across AZs.' },
      { text: 'Provisioned throughput sized for the yearly peak', correct: false, why: 'Provisioned throughput bills every hour whether used or not; it pays only for steady, known throughput.' }
    ] }
  ]
});
