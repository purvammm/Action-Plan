/* Lesson 6.3: versioning, replication and Object Lock (delete markers, SRR and CRR, Replication Time
   Control, governance versus compliance mode, legal holds, S3 Batch Operations awareness). */
COURSE.addLessons('m06', [{
  id: 'm06-l3',
  num: '6.3',
  title: 'Versioning, replication and Object Lock',
  minutes: 60,
  label: 'High priority',
  prereqs: ['m06-l1', 'm06-l2'],
  exam: ['2.2', '1.3'],
  simple: `Versioning keeps every version of an object, so an overwrite or a delete can be undone. Replication copies new objects automatically to another bucket, in the same Region or another one, for disaster recovery or a separate copy. Object Lock makes chosen versions impossible to delete or overwrite until a date you set; in compliance mode not even the root user can remove them.`,
  analogy: {
    text: `Versioning is a ledger that never tears out pages: a correction is a new entry, and "deleting" writes a "cancelled" line on top while the old entries stay readable. Replication is a clerk who copies every new entry into a duplicate ledger kept in another city. Object Lock is a seal on chosen pages: in governance mode a senior partner with a special key can still break it; in compliance mode nobody can until the date on the seal.`,
    limit: `A clerk copying a ledger would copy the "cancelled" lines too; S3 replication does not copy delete markers unless you ask it to, and it never copies the permanent removal of a version.`
  },
  how: [
    `### Versioning: every write is kept
With {{term:versioning}} enabled, each PUT to a key creates a new version with its own version ID. The previous version becomes **noncurrent** but stays, billed as a full object. A GET without a version ID returns the current version; adding \`versionId\` returns any other. A bucket is in one of three states: unversioned (the default), enabled or suspended. Once enabled it can never return to unversioned, only to suspended, where new writes get the version ID \`null\` and replace the previous \`null\` version. Objects stored before versioning was enabled also have the version ID \`null\`.

A simple DELETE (no version ID) removes no data. S3 adds a {{term:delete marker}}, a placeholder with its own version ID that becomes the current version, so a GET returns 404 and the key disappears from listings. To undelete, delete the marker. Only a DELETE that names a version ID removes bytes, and it needs a separate permission, \`s3:DeleteObjectVersion\`. That split is the safety net: an application role with \`s3:DeleteObject\` but without \`s3:DeleteObjectVersion\` can hide objects but never destroy them.

Versioning multiplies storage when objects are rewritten often, so pair it with noncurrent-version lifecycle rules ({{lesson:m06-l2}}). Bucket configuration is eventually consistent, so AWS recommends waiting 15 minutes after first enabling versioning before writing objects.`,
    { type: 'diagram', kind: 'sequence', id: 'm06-l3-d1', title: 'Versions and a delete marker for one invoice', desc: 'The invoice service PUTs ORD-2026-000187.pdf and gets version v1, then PUTs a corrected invoice and gets v2, while v1 becomes noncurrent. A DELETE without a version ID adds delete marker m1, which becomes the current version, so a plain GET returns 404 NoSuchKey. A GET with versionId v1 still returns the original. Deleting the marker m1 by its version ID makes v2 current again: the invoice is undeleted.', actors: ['Invoice service', 'kl-invoices-<suffix> (versioned)'],
      steps: [
        { from: 0, to: 1, label: 'PUT invoices/2026/12/ORD-2026-000187.pdf (₹1,200)' },
        { from: 1, to: 0, label: 'VersionId v1', style: 'dashed' },
        { from: 0, to: 1, label: 'PUT same key, corrected (₹1,250)' },
        { from: 1, to: 0, label: 'VersionId v2; v1 is now noncurrent', style: 'dashed' },
        { from: 0, to: 1, label: 'DELETE (no version ID)' },
        { from: 1, to: 0, label: 'delete marker m1 is the current version', style: 'dashed' },
        { from: 0, to: 1, label: 'GET' },
        { from: 1, to: 0, label: '404 NoSuchKey', style: 'dashed' },
        { from: 0, to: 1, label: 'GET versionId=v1' },
        { from: 1, to: 0, label: 'the ₹1,200 original', style: 'dashed' },
        { from: 0, to: 1, label: 'DELETE versionId=m1 (remove the marker)' },
        { note: 'v2 is current again: undeleted', at: 1 }
      ] },
    `### Replication: automatic copies of new objects
{{term:S3 Replication}} copies objects asynchronously from a source bucket to one or more destination buckets: **Same-Region Replication (SRR)** or **Cross-Region Replication (CRR)**, in the same account or another. It needs versioning on both buckets and an IAM role that S3 assumes, allowed to read source versions and write replicas. Objects encrypted with SSE-KMS also need key permissions and an explicit opt-in in the rule. Each rule has a priority, a filter (prefix or tags) and a destination, where you can choose the replicas' storage class (Standard-IA for a DR copy), hand ownership to the destination account, and turn on Replication Time Control.

Know what is **not** replicated:
- objects that existed before the rule (use S3 Batch Replication);
- delete markers, unless you turn on delete marker replication (not available for tag-based rules);
- deletes of a specific version: never, which protects replicas from malicious deletion;
- objects in Glacier Flexible Retrieval, Deep Archive or the Intelligent-Tiering archive tiers;
- replicas made by another rule (A → B → C does not chain);
- bucket settings and lifecycle actions (give the destination its own rules).

Overwrites and corrupted uploads do replicate, as new versions. Replication is a second live copy, not a backup on its own.

**S3 Replication Time Control (RTC)** replicates most objects in seconds and 99.9% within 15 minutes, backed by an SLA, and adds replication metrics and events such as \`OperationMissedThreshold\`. It costs extra per GB replicated, and its default quota is 1 Gbps of replication traffic. KiranaLoop replicates invoices from ap-south-1 to \`kl-invoices-dr-<suffix>\` in ap-south-2 with RTC, which gives the invoice store a recovery point objective of about 15 minutes.`,
    { type: 'diagram', id: 'm06-l3-d2', title: 'Invoice protection: CRR with RTC, a locked copy in a backup account, Batch Replication for old objects', desc: 'In ap-south-1 the invoice service writes to kl-invoices-<suffix>, a versioned bucket with Object Lock. S3 assumes the role kl-s3-replication to replicate new objects asynchronously, with Replication Time Control, to kl-invoices-dr-<suffix> in ap-south-2, stored as Standard-IA; replication metrics report latency, pending bytes and failures. A second rule replicates to kl-invoices-vault-<suffix> in a separate backup account, which owns the replicas and locks them in compliance mode. Objects that existed before the rules are copied once by an S3 Batch Replication job.', w: 5, h: 3,
      groups: [
        { label: 'ap-south-1 (Mumbai) · production account', from: [0, 0], to: [1, 2], kind: 'region' },
        { label: 'ap-south-2 (Hyderabad)', from: [3, 0], to: [4, 0], kind: 'region' },
        { label: 'Backup account', from: [3, 2], to: [4, 2], kind: 'account' }
      ],
      nodes: [
        { id: 'role', label: 'kl-s3-replication', sub: 'IAM role S3 assumes', icon: 'key', at: [1, 0] },
        { id: 'app', label: 'Invoice service', sub: 'PUT invoices/…', icon: 'server', at: [0, 1] },
        { id: 'src', label: 'kl-invoices-<suffix>', sub: 'versioned · Object Lock', icon: 'bucket', at: [1, 1], tone: 'accent' },
        { id: 'batch', label: 'S3 Batch Replication', sub: 'one-off job: existing objects', icon: 'workflow', at: [1, 2] },
        { id: 'dst', label: 'kl-invoices-dr-<suffix>', sub: 'versioned · Standard-IA', icon: 'bucket', at: [3, 0] },
        { id: 'mon', label: 'Replication metrics', sub: 'latency, pending, failures', icon: 'monitor', at: [4, 0], tone: 'muted' },
        { id: 'vault', label: 'kl-invoices-vault-<suffix>', sub: 'replica owner · compliance lock', icon: 'lock', at: [3, 2] }
      ],
      edges: [
        { from: 'app', to: 'src', label: 'PUT' }, { from: 'role', to: 'src', style: 'dotted', label: 'assumed by S3' },
        { from: 'src', to: 'dst', label: 'CRR + RTC, async' }, { from: 'dst', to: 'mon', style: 'dotted' },
        { from: 'src', to: 'vault', style: 'dashed', label: 'second rule, cross-account' },
        { from: 'batch', to: 'src', style: 'dotted', label: 'replicates old objects' }
      ] },
    `### Object Lock: write once, read many
{{term:Object Lock}} protects individual object versions from deletion and overwrite, the write-once-read-many (WORM) model. It works only with versioning; you can turn it on for new or existing buckets, and once it is on you cannot turn it off or suspend versioning. A version can carry a retention period (a retain-until date in one of two modes), a legal hold, or both:

| Protection | Who can remove or shorten it | Typical use |
| --- | --- | --- |
| Retention, governance mode | Only principals with \`s3:BypassGovernanceRetention\` who send \`x-amz-bypass-governance-retention: true\` | Protection from mistakes and most attackers, with an audited override |
| Retention, compliance mode | Nobody, including the root user, until the date; it can only be extended | Records a regulator or auditor requires to be immutable |
| Legal hold | Anyone with \`s3:PutObjectLegalHold\`; it has no end date | Freezing evidence during an audit or dispute |

A bucket can set a **default retention** (days or years, and a mode) that S3 applies to each new version. Locking does not stop new versions or delete markers: a simple DELETE still succeeds and adds a marker, but a DELETE of the locked version ID returns 403 Access Denied, and lifecycle rules cannot delete it either. Compliance mode is a one-way door: the only way to remove a compliance-locked version early is to close the AWS account, so test with governance mode and short periods first.

### S3 Batch Operations (awareness)
Replication and default retention apply to new writes. For objects that already exist, **S3 Batch Operations** runs one operation across a list of objects (a manifest from an S3 Inventory report, a CSV file, or generated from a filter): copy, replace tags, restore from Glacier, set Object Lock retention or a legal hold, invoke a Lambda function, or Batch Replication. It tracks every task, writes a completion report, and charges per job and per object.`
  ],
  examples: [
    {
      title: 'Versions, delete markers and Object Lock modes',
      intro: `Both tabs run against AWS Emulator. The first shows versions of one invoice, a delete marker and an undelete. The second creates a bucket with Object Lock and shows what governance mode, compliance mode and a legal hold allow. Retention dates are computed relative to today with GNU \`date\`, as in WSL 2.`,
      tabs: [
        { label: 'Versioning', lang: 'bash', code: `BUCKET=kl-invoices-\${KL_SUFFIX:-demo}
KEY=invoices/2026/12/ORD-2026-000187.pdf
aws s3api create-bucket --bucket "$BUCKET" \\
  --create-bucket-configuration LocationConstraint=ap-south-1 --query Location --output text
aws s3api put-bucket-versioning --bucket "$BUCKET" --versioning-configuration Status=Enabled
# The original invoice, then a corrected one under the same key
echo 'ORD-2026-000187 total INR 1,200' > invoice.pdf
aws s3api put-object --bucket "$BUCKET" --key "$KEY" --body invoice.pdf --query VersionId --output text
echo 'ORD-2026-000187 total INR 1,250 (corrected)' > invoice.pdf
aws s3api put-object --bucket "$BUCKET" --key "$KEY" --body invoice.pdf --query VersionId --output text
# A simple delete only adds a delete marker
aws s3api delete-object --bucket "$BUCKET" --key "$KEY"
aws s3api get-object --bucket "$BUCKET" --key "$KEY" current.pdf
aws s3api list-object-versions --bucket "$BUCKET" --prefix "$KEY" \\
  --query '{Versions:Versions[].[VersionId,IsLatest,Size],DeleteMarkers:DeleteMarkers[].[VersionId,IsLatest]}' --output json
# Any version can still be read by its ID
FIRST=$(aws s3api list-object-versions --bucket "$BUCKET" --prefix "$KEY" --query 'Versions[-1].VersionId' --output text)
aws s3api get-object --bucket "$BUCKET" --key "$KEY" --version-id "$FIRST" first.pdf --query VersionId --output text
cat first.pdf
# Undelete: delete the delete marker
MARKER=$(aws s3api list-object-versions --bucket "$BUCKET" --prefix "$KEY" --query 'DeleteMarkers[0].VersionId' --output text)
aws s3api delete-object --bucket "$BUCKET" --key "$KEY" --version-id "$MARKER"
aws s3 cp "s3://$BUCKET/$KEY" -
# Versioning can be suspended, never switched off
aws s3api put-bucket-versioning --bucket "$BUCKET" --versioning-configuration Status=Disabled
aws s3api get-bucket-versioning --bucket "$BUCKET" --query Status --output text`, run: { id: 'm06-l3-versions', env: 'emulator', transcript: true } },
        { label: 'Object Lock', lang: 'bash', code: `LOCKED=kl-invoices-locked-\${KL_SUFFIX:-demo}
aws s3api create-bucket --bucket "$LOCKED" --object-lock-enabled-for-bucket \\
  --create-bucket-configuration LocationConstraint=ap-south-1 --query Location --output text
aws s3api get-bucket-versioning --bucket "$LOCKED" --query Status --output text
# Default retention: every new version is locked in governance mode for 1 day (a test setting)
aws s3api put-object-lock-configuration --bucket "$LOCKED" \\
  --object-lock-configuration '{"ObjectLockEnabled":"Enabled","Rule":{"DefaultRetention":{"Mode":"GOVERNANCE","Days":1}}}'
echo 'ORD-2026-000187 GST invoice' > invoice.pdf
V1=$(aws s3api put-object --bucket "$LOCKED" --key invoices/ORD-2026-000187.pdf --body invoice.pdf --query VersionId --output text)
aws s3api get-object-retention --bucket "$LOCKED" --key invoices/ORD-2026-000187.pdf --version-id "$V1"
# The locked version cannot be deleted; a simple delete only adds a marker on top
aws s3api delete-object --bucket "$LOCKED" --key invoices/ORD-2026-000187.pdf --version-id "$V1"
aws s3api delete-object --bucket "$LOCKED" --key invoices/ORD-2026-000187.pdf --query DeleteMarker
# Governance mode: a principal with s3:BypassGovernanceRetention can override it
aws s3api delete-object --bucket "$LOCKED" --key invoices/ORD-2026-000187.pdf --version-id "$V1" \\
  --bypass-governance-retention --query VersionId --output text
# Compliance mode: no override, no shortening, only extending
UNTIL=$(date -u -d '+30 days' +%Y-%m-%dT00:00:00Z)
V2=$(aws s3api put-object --bucket "$LOCKED" --key invoices/ORD-2026-000190.pdf --body invoice.pdf \\
  --object-lock-mode COMPLIANCE --object-lock-retain-until-date "$UNTIL" --query VersionId --output text)
aws s3api delete-object --bucket "$LOCKED" --key invoices/ORD-2026-000190.pdf --version-id "$V2" --bypass-governance-retention
aws s3api put-object-retention --bucket "$LOCKED" --key invoices/ORD-2026-000190.pdf --version-id "$V2" --bypass-governance-retention \\
  --retention "{\\"Mode\\":\\"GOVERNANCE\\",\\"RetainUntilDate\\":\\"$(date -u -d '+10 days' +%Y-%m-%dT00:00:00Z)\\"}"
aws s3api put-object-retention --bucket "$LOCKED" --key invoices/ORD-2026-000190.pdf --version-id "$V2" \\
  --retention "{\\"Mode\\":\\"COMPLIANCE\\",\\"RetainUntilDate\\":\\"$(date -u -d '+180 days' +%Y-%m-%dT00:00:00Z)\\"}"
aws s3api get-object-retention --bucket "$LOCKED" --key invoices/ORD-2026-000190.pdf --version-id "$V2"
# A legal hold has no end date; it stays until someone removes it
aws s3api put-object-legal-hold --bucket "$LOCKED" --key invoices/ORD-2026-000190.pdf --version-id "$V2" --legal-hold Status=ON
aws s3api get-object-legal-hold --bucket "$LOCKED" --key invoices/ORD-2026-000190.pdf --version-id "$V2"`, run: { id: 'm06-l3-lock', env: 'emulator', transcript: true } }
      ],
      after: `What to notice in **Versioning**:

- Each PUT returned a new version ID. The DELETE returned \`DeleteMarker: true\` and its own version ID, and the plain GET then failed with **NoSuchKey**, yet \`list-object-versions\` still shows both versions (\`IsLatest\` is false for both) under a current delete marker.
- The first version was readable by ID, and deleting the marker brought the corrected invoice back.
- \`Status=Disabled\` is rejected: a versioned bucket can only be suspended.

What to notice in **Object Lock**:

- Creating the bucket with Object Lock switched versioning on.
- With governance mode, deleting the version failed with **AccessDenied** until the request carried the bypass flag; the simple delete succeeded because it only adds a marker.
- With compliance mode, the bypass flag changed nothing, shortening the date or changing the mode failed, and extending it to 180 days worked.`
    },
    {
      title: 'Cross-Region replication with Replication Time Control',
      intro: `This continues in the same emulator: it replicates \`invoices/\` from the bucket above to a DR bucket in ap-south-2, stored as Standard-IA, with RTC on. The account ID 000000000000 is AWS Emulator's; use your own in a real account, and your own \`KL_SUFFIX\` in the bucket names.`,
      tabs: [
        { label: 'replication-trust.json', lang: 'json', file: 'replication-trust.json', code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "s3.amazonaws.com" },
      "Action": "sts:AssumeRole",
      "Condition": { "StringEquals": { "aws:SourceAccount": "000000000000" } }
    }
  ]
}` },
        { label: 'replication-role-policy.json', lang: 'json', file: 'replication-role-policy.json', code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ReadSourceConfiguration",
      "Effect": "Allow",
      "Action": ["s3:GetReplicationConfiguration", "s3:ListBucket"],
      "Resource": "arn:aws:s3:::kl-invoices-demo"
    },
    {
      "Sid": "ReadSourceVersions",
      "Effect": "Allow",
      "Action": ["s3:GetObjectVersionForReplication", "s3:GetObjectVersionAcl", "s3:GetObjectVersionTagging"],
      "Resource": "arn:aws:s3:::kl-invoices-demo/*"
    },
    {
      "Sid": "WriteReplicas",
      "Effect": "Allow",
      "Action": ["s3:ReplicateObject", "s3:ReplicateDelete", "s3:ReplicateTags"],
      "Resource": "arn:aws:s3:::kl-invoices-dr-demo/*"
    }
  ]
}` },
        { label: 'replication.json', lang: 'json', file: 'replication.json', code: `{
  "Role": "arn:aws:iam::000000000000:role/kl-s3-replication",
  "Rules": [
    {
      "ID": "invoices-to-hyderabad",
      "Priority": 1,
      "Status": "Enabled",
      "Filter": { "Prefix": "invoices/" },
      "DeleteMarkerReplication": { "Status": "Disabled" },
      "Destination": {
        "Bucket": "arn:aws:s3:::kl-invoices-dr-demo",
        "StorageClass": "STANDARD_IA",
        "ReplicationTime": { "Status": "Enabled", "Time": { "Minutes": 15 } },
        "Metrics": { "Status": "Enabled", "EventThreshold": { "Minutes": 15 } }
      }
    }
  ]
}` },
        { label: 'AWS CLI', lang: 'bash', code: `SRC=kl-invoices-\${KL_SUFFIX:-demo}
DST=kl-invoices-dr-\${KL_SUFFIX:-demo}
# The destination lives in the DR Region and is versioned too
aws s3api create-bucket --bucket "$DST" --region ap-south-2 \\
  --create-bucket-configuration LocationConstraint=ap-south-2 --query Location --output text
aws s3api put-bucket-versioning --bucket "$DST" --region ap-south-2 --versioning-configuration Status=Enabled
# The role S3 assumes to copy objects
aws iam create-role --role-name kl-s3-replication \\
  --assume-role-policy-document file://replication-trust.json --query Role.Arn --output text
aws iam put-role-policy --role-name kl-s3-replication --policy-name replicate-invoices \\
  --policy-document file://replication-role-policy.json
aws s3api put-bucket-replication --bucket "$SRC" --replication-configuration file://replication.json
aws s3api get-bucket-replication --bucket "$SRC" \\
  --query 'ReplicationConfiguration.Rules[0].{Rule:ID,Target:Destination.Bucket,Class:Destination.StorageClass,RTC:Destination.ReplicationTime.Time.Minutes}'
# A new invoice replicates asynchronously: poll its status on the source
echo 'ORD-2026-000188 total INR 860' > invoice-188.pdf
aws s3api put-object --bucket "$SRC" --key invoices/2026/12/ORD-2026-000188.pdf --body invoice-188.pdf --query VersionId --output text
for i in 1 2 3 4 5 6 7 8 9 10; do
  STATUS=$(aws s3api head-object --bucket "$SRC" --key invoices/2026/12/ORD-2026-000188.pdf --query ReplicationStatus --output text)
  [ "$STATUS" = COMPLETED ] && break; sleep 2
done; echo "source replication status: $STATUS"
aws s3api head-object --bucket "$DST" --region ap-south-2 --key invoices/2026/12/ORD-2026-000188.pdf \\
  --query '{Status:ReplicationStatus,Class:StorageClass,Version:VersionId}'
# The invoice written before the rule existed was not copied
aws s3api head-object --bucket "$DST" --region ap-south-2 --key invoices/2026/12/ORD-2026-000187.pdf
aws s3api list-objects-v2 --bucket "$DST" --region ap-south-2 --query 'Contents[].Key'`, run: { id: 'm06-l3-replication', env: 'emulator', transcript: true } }
      ],
      after: `What to notice:

- Both buckets are versioned, so S3 accepted the rule. On an unversioned bucket \`put-bucket-replication\` fails with "Versioning must be 'Enabled' on the bucket".
- The new invoice's status went to \`COMPLETED\` on the source, and the copy in ap-south-2 reports \`REPLICA\`, keeps the **same version ID**, and is stored as Standard-IA as the rule asked.
- ORD-2026-000187, written before the rule existed, returned **404** in the DR bucket. Live replication only copies new writes; a Batch Replication job would copy it.
- AWS Emulator replicates within seconds. In AWS replication usually takes seconds too, RTC sets the 15-minute target, and a role without the right permissions turns the status into \`FAILED\`, so check ReplicationStatus and the failure metric rather than trusting the rule.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `In the versioned bucket \`kl-invoices-<suffix>\`, a script runs \`aws s3 rm s3://kl-invoices-<suffix>/invoices/2026/12/ORD-2026-000187.pdf\`. Now \`aws s3 ls\` shows nothing for that key. What is the quickest correct way to get the invoice back?`, options: [
      { text: 'Delete the delete marker: delete-object with the marker\'s version ID.', correct: true, why: 'The rm added a delete marker on top of the versions. Removing the marker makes the previous version current again, with no copying.' },
      { text: 'It is gone; restore it from the DR replica.', correct: false, why: 'Nothing was destroyed. A simple delete in a versioned bucket only hides the object behind a marker.' },
      { text: 'Suspend versioning, which reveals hidden versions.', correct: false, why: 'Suspending versioning changes how new writes are versioned; it does not remove markers or restore anything.' },
      { text: 'Run restore-object on the key.', correct: false, why: 'restore-object makes temporary copies of archived (Glacier) objects. It has nothing to do with delete markers.' }
    ] },
    { type: 'mcq', prompt: `Finance requires every invoice to be kept for seven years, and the auditor insists that nobody, including AWS account administrators, can delete an invoice or shorten its retention in that time. Which configuration meets the requirement?`, options: [
      { text: 'Object Lock in compliance mode with a default retention of 7 years on the invoices bucket.', correct: true, why: 'In compliance mode no user, including the root user, can delete a locked version or shorten its retention; the period can only be extended.' },
      { text: 'Object Lock in governance mode plus a bucket policy that denies s3:BypassGovernanceRetention.', correct: false, why: 'An administrator who can change the bucket policy can remove the deny and then bypass governance mode, so the requirement is not met.' },
      { text: 'Versioning with MFA Delete enabled.', correct: false, why: 'The root user with the MFA device can still delete versions or disable MFA Delete. It adds friction, not immutability.' },
      { text: 'A legal hold on every invoice.', correct: false, why: 'Anyone with s3:PutObjectLegalHold can remove a legal hold at any time, and it has no seven-year period.' }
    ] },
    { type: 'order', prompt: `Put the steps in order to add cross-Region replication to the existing invoices bucket, which already holds three years of invoices.`, items: [
      'Enable versioning on the source bucket (it may already be on)',
      'Create the destination bucket in ap-south-2 and enable versioning on it',
      'Create the IAM role that S3 assumes, allowed to read source versions and replicate into the destination',
      'Add the replication rule for invoices/ with RTC and the destination storage class',
      'Run an S3 Batch Replication job for the invoices that existed before the rule',
      'Check replication metrics and ReplicationStatus on a sample of objects'
    ], explain: `Replication needs versioning on both sides before you can save the rule, and the rule names a role that must already exist. The rule only copies objects written after it is in place, so the existing three years need a Batch Replication job. Finish by checking metrics and a few objects' ReplicationStatus (REPLICA in the destination).` }
  ],
  mistakes: [
    { mistake: `Expecting a new replication rule to copy the objects already in the bucket.`, fix: `Live replication copies only objects written after the rule exists. Use S3 Batch Replication for existing objects, objects that failed, and replicas from other rules.` },
    { mistake: `Calling replication "our backup".`, fix: `Overwrites, corrupted uploads and, if enabled, delete markers replicate too. Keep versioning with noncurrent retention on the destination, lock the copy with Object Lock in a separate account, or add point-in-time backups with AWS Backup.` },
    { mistake: `Testing Object Lock in compliance mode with a long default retention on a real bucket.`, fix: `Compliance retention cannot be shortened or removed, even by the root user, so the objects and their bill stay until the date. Test in governance mode with a 1-day default, then switch to compliance with the agreed period.` },
    { mistake: `Replicating SSE-KMS-encrypted objects without KMS permissions, and never noticing the FAILED status.`, fix: `Opt in with \`SourceSelectionCriteria.SseKmsEncryptedObjects\`, name the destination key (\`ReplicaKmsKeyID\`), give the role \`kms:Decrypt\` on the source key and \`kms:Encrypt\` on the destination key, and alarm on the replication failure metric.` },
    { mistake: `Giving application roles \`s3:DeleteObjectVersion\` or \`s3:BypassGovernanceRetention\` "to keep things simple".`, fix: `Applications need at most \`s3:DeleteObject\`, which only adds delete markers. Keep version deletion and the governance bypass for a break-glass role that requires MFA.` }
  ],
  production: `### KiranaLoop's invoice design
\`kl-invoices-<suffix>\` has versioning, Object Lock with a default **compliance** retention equal to finance's retention period, and lifecycle rules that move older invoices to colder classes (locked versions can change class but cannot be deleted). CRR with RTC copies \`invoices/\` to \`kl-invoices-dr-<suffix>\` in ap-south-2 for Regional failure, and a second rule copies to a bucket in a separate backup account that owns its replicas, so even a compromised production account cannot delete the last copy.

### Cost
Replication roughly doubles storage, and you also pay inter-Region transfer ({{price:data.interregion.gb}}), PUT requests at the destination ({{price:s3.put.1k}}), the RTC fee per GB and the replication metrics (charged like CloudWatch custom metrics); see the S3 pricing page for RTC. For 50 GB of new invoices a month the transfer is {{cost:data.interregion.gb * 50}}, and each month's batch adds {{cost:s3.standard-ia.gbmonth * 50}} a month of Standard-IA storage in ap-south-2. Versioning bills every version as a full object, so noncurrent-version expiry belongs in every versioned bucket's rules.

### Security and operations
Deny \`s3:PutBucketVersioning\`, \`s3:PutReplicationConfiguration\`, \`s3:PutBucketObjectLockConfiguration\` and \`s3:DeleteBucket\` to everyone except the platform role, with an SCP in an organisation or the bucket policy otherwise. Watch the replication metrics \`ReplicationLatency\`, \`BytesPendingReplication\` and \`OperationsFailedReplication\`, and send replication failure and missed-threshold events to a queue with an alarm. A DR copy you never read is a hope, not a plan: restore a sample from ap-south-2 in every DR drill.`,
  deeper: `### MFA Delete
An older control on versioned buckets: once the root user enables it (only through the API or CLI, with the root account's MFA device), changing the versioning state or permanently deleting a version needs a current MFA code. It does not stop the root user and is awkward to operate, so most teams rely on Object Lock and SCPs instead.

### Variable retention
Besides a fixed retain-until date, Object Lock can use **variable retention**: you turn on an event hold with a duration, the version stays protected while the hold is on, and releasing the hold fixes the date at release time plus the duration. It fits retention that starts at a business event, such as "seven years after the store closes its account".

### What replication does behind the scenes
For each object, replication can make up to five GET or HEAD requests and one PUT on the source and one PUT on each destination; you are charged for one PUT per object replicated, but all of them count against the per-prefix request rates from {{lesson:m06-l1}}. Replicating SSE-KMS objects calls KMS about twice per object, so 1,000 objects per second uses about 2,000 KMS requests per second of your quota. The RTC SLA does not apply while you exceed the S3 request-rate guidelines or the 1 Gbps replication quota.

### Two-way replication
For active-active designs you can replicate in both directions and turn on **replica modification sync**, so that metadata changes made on replicas (tags, ACLs, Object Lock settings) flow back. Replicas are never re-replicated, which prevents loops.

### Batch Operations limits
A job processes up to 4 billion objects by default, and up to 20 billion for operations such as copy, tagging, Object Lock and Batch Replication. You are billed for every job you create, including jobs you cancel, so test with a small manifest first.`,
  interview: {
    answer: `I layer three controls. Versioning turns overwrites and deletes into new versions, so mistakes are reversible; application roles get s3:DeleteObject but never s3:DeleteObjectVersion, and lifecycle expires noncurrent versions after the retention window. Object Lock gives WORM protection: compliance mode with a default retention for regulated invoices, so nobody, not even root, can delete them early, and governance mode where an audited override is acceptable. For a Regional failure, cross-Region replication to ap-south-2 with Replication Time Control gets 99.9 percent of objects across within 15 minutes, and a copy in a separate backup account protects against a compromised account. Replication only copies new objects, so I run Batch Replication for existing data, and I alarm on the replication metrics.`,
    followups: [
      { q: 'Does deleting an object in the source delete the replica?', a: 'Not by default. With current, filter-based rules delete markers are not replicated unless you turn on delete marker replication, and deleting a specific version is never replicated. That protects the DR copy from accidental or malicious deletes.' },
      { q: 'Governance or compliance mode?', a: 'Governance when protection with an audited emergency override is enough: s3:BypassGovernanceRetention plus the bypass header. Compliance when a regulation or auditor requires that nobody can shorten or remove retention; it can only be extended, and the only early exit is closing the account.' }
    ]
  },
  recall: {
    line: 'Versioning: a simple delete adds a delete marker; delete the marker to undelete. Replication: async, versioning on both sides, a role, new objects only, version deletes never copied; RTC targets 99.9% within 15 minutes. Object Lock: governance (bypass with permission and header), compliance (nobody, only extend), legal hold (no end date).',
    cards: [
      { front: 'What does a simple DELETE do in a versioned bucket?', back: 'It adds a delete marker that becomes the current version, so GET returns 404. The data stays as a noncurrent version; delete the marker to undelete.' },
      { front: 'What does S3 Replication not copy?', back: 'Objects that existed before the rule (use Batch Replication), delete markers unless enabled, deletes of specific versions (never), objects in Glacier Flexible Retrieval or Deep Archive, replicas from other rules, bucket settings and lifecycle actions.' },
      { front: 'Governance mode versus compliance mode?', back: 'Governance: principals with s3:BypassGovernanceRetention who send the bypass header can delete or shorten. Compliance: nobody, including root, until the retain-until date; it can only be extended.' },
      { front: 'What does S3 Replication Time Control add?', back: 'An SLA-backed target of 99.9% of objects replicated within 15 minutes, replication metrics, and events when an object misses the threshold, for an extra per-GB fee.' }
    ]
  },
  quick: [
    { id: 'm06-l3-q1', type: 'single', stem: `Cross-Region replication is configured today on \`kl-invoices-<suffix>\`, which already holds two years of invoices. What happens to those existing invoices?`, options: [
      { text: 'Nothing, until you replicate them with an S3 Batch Replication job.', correct: true, why: 'Live replication applies only to objects written after the rule exists. Batch Replication copies existing objects.' },
      { text: 'S3 copies them in the background over the next few days.', correct: false, why: 'S3 does not backfill. Without a Batch Replication job the old invoices exist only in the source.' },
      { text: 'They are copied within 15 minutes if RTC is on.', correct: false, why: 'RTC applies to new objects covered by the rule; it does not change which objects are replicated.' },
      { text: 'The rule fails because the bucket is not empty.', correct: false, why: 'Replication rules can be added to buckets with any amount of data; they need versioning, not an empty bucket.' }
    ] },
    { id: 'm06-l3-q2', type: 'multi', stem: 'Which are required before S3 can replicate objects from one bucket to another? (Choose three.)', options: [
      { text: 'Versioning enabled on the source bucket', correct: true, why: 'Replication works on versions; S3 rejects a replication configuration on an unversioned bucket.' },
      { text: 'Versioning enabled on the destination bucket', correct: true, why: 'Replicas keep the source version IDs, so the destination must be versioned too.' },
      { text: 'An IAM role that S3 can assume, with permission to read the source and replicate into the destination', correct: true, why: 'S3 copies objects using this role; without the permissions the status becomes FAILED.' },
      { text: 'Both buckets in the same AWS account', correct: false, why: 'Replication works across accounts; the destination bucket policy must then allow the role.' },
      { text: 'Replication Time Control turned on', correct: false, why: 'RTC is optional; it adds the 15-minute target, metrics and events.' }
    ] },
    { id: 'm06-l3-q3', type: 'short', stem: 'Which IAM permission must a principal have, together with the `x-amz-bypass-governance-retention: true` header, to delete an object version locked in governance mode?', accept: ['s3:BypassGovernanceRetention', 'BypassGovernanceRetention', 're:^s3:bypassgovernanceretention$'], explain: '`s3:BypassGovernanceRetention`. It works only for governance mode; compliance-mode retention cannot be bypassed by anyone.' }
  ],
  refs: [
    { title: 'Retaining multiple versions of objects with S3 Versioning', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/Versioning.html' },
    { title: 'Replicating objects within and across Regions', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication.html' },
    { title: 'Locking objects with Object Lock', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html' }
  ]
}]);
