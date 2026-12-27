/* Lesson 6.2: storage classes and lifecycle rules (every class, minimum durations and sizes, retrieval
   fees and restores, transitions, expiry, noncurrent versions, incomplete multipart uploads). */
COURSE.addLessons('m06', [{
  id: 'm06-l2',
  num: '6.2',
  title: 'Storage classes and lifecycle rules',
  minutes: 60,
  label: 'Core',
  prereqs: ['m06-l1'],
  exam: ['4.1', '3.1'],
  simple: `Every S3 object has a storage class that sets its monthly price and how fast you can read it. The cheaper classes charge you for reading data back and bill a minimum number of days and a minimum object size, so they suit data you rarely touch. Lifecycle rules move objects to cheaper classes as they age and delete what you no longer need, including old versions and half-finished uploads.`,
  analogy: {
    text: `Think of a kirana shop's storage. The shelf behind the counter (Standard) is expensive per square foot but instant. The godown across the road (Standard-IA, Glacier Instant Retrieval) is cheaper, but each trip to fetch a sack costs a helper's time. The warehouse at the edge of the city (Glacier Flexible Retrieval, Deep Archive) is cheapest, but you book a truck hours ahead. Lifecycle rules are the standing instruction to the staff: "move last month's stock to the godown, and clear out anything older than seven years".`,
    limit: `A godown does not charge a full month's rent when you take a sack back after a week; S3's minimum storage durations do exactly that, so moving short-lived data to a colder class can cost more than leaving it on the shelf.`
  },
  how: [
    `### Storage class is a property of each object
Every object has a {{term:storage class}}. You choose it at upload (\`--storage-class\`), a lifecycle rule changes it later, or you copy the object onto itself with a new class, and one bucket can mix all of them. Every class is designed for 99.999999999% durability; the classes differ in where the money goes. Colder classes charge less per GB-month but add a **retrieval fee** per GB read back, a **minimum storage duration** and, for most, a **minimum billable object size**.

| Class (API name) | Storage per GB-month | First byte | Minimum duration | Minimum size | Reading it back |
| --- | --- | --- | --- | --- | --- |
| Standard (\`STANDARD\`) | {{price:s3.standard.gbmonth}} | milliseconds | none | none | requests only |
| Intelligent-Tiering (\`INTELLIGENT_TIERING\`) | {{price:s3.int.frequent.gbmonth}} in the Frequent tier, less in colder tiers | milliseconds | none | none (under 128 KB is not monitored) | no retrieval fee; monitoring {{price:s3.int.monitoring.1k}} |
| Standard-IA (\`STANDARD_IA\`) | {{price:s3.standard-ia.gbmonth}} | milliseconds | 30 days | 128 KB | {{price:s3.standard-ia.retrieval.gb}} |
| One Zone-IA (\`ONEZONE_IA\`) | {{price:s3.onezone-ia.gbmonth}} | milliseconds, one AZ | 30 days | 128 KB | per GB |
| Glacier Instant Retrieval (\`GLACIER_IR\`) | {{price:s3.glacier-ir.gbmonth}} | milliseconds | 90 days | 128 KB | per GB, more than Standard-IA |
| Glacier Flexible Retrieval (\`GLACIER\`) | {{price:s3.glacier-fr.gbmonth}} | restore first: 1–5 min, 3–5 h or 5–12 h | 90 days | 40 KB added per object | by restore speed; Bulk is free |
| Glacier Deep Archive (\`DEEP_ARCHIVE\`) | {{price:s3.deep-archive.gbmonth}} | restore first: within 12 h or 48 h | 180 days | 40 KB added per object | by restore speed |

All of these except One Zone-IA keep data in at least three AZs. One Zone-IA is for data you can re-create, such as thumbnails regenerated from originals or a replica copy. S3 Express One Zone exists only in directory buckets ({{lesson:m06-l1}}).

### What the minimums really cost
- **Minimum duration.** Delete, overwrite or transition an object before the minimum and S3 bills the remaining days. A 10 GB export written to Standard-IA and deleted after a week is billed for 30 days, more than the week in Standard would have cost.
- **Minimum size.** In Standard-IA, One Zone-IA and Glacier Instant Retrieval, an object under 128 KB is billed as 128 KB, so a 20 KB thumbnail costs more there than in Standard.
- **Archive overhead.** Glacier Flexible Retrieval and Deep Archive add 40 KB per object: 32 KB at the archive rate and 8 KB at the Standard rate. With millions of tiny files the overhead is the bill, so bundle them into one archive file first.
- **Restores.** A GET on an object in Glacier Flexible Retrieval or Deep Archive fails with \`InvalidObjectState\` until \`RestoreObject\` creates a temporary copy for the number of days you ask for; the object itself stays archived. Glacier Instant Retrieval needs no restore.

{{term:Intelligent-Tiering}} makes the choice per object. It starts in Frequent Access, moves an object to Infrequent Access after 30 days without access and to Archive Instant Access after 90, and moves it back to Frequent when it is read. Optional Archive Access and Deep Archive Access tiers (after at least 90 and 180 days) are cheaper but need restores. There are no retrieval fees and no minimum duration, only a monthly monitoring fee per object of 128 KB or more. It is the sensible default when nobody knows the access pattern.

### Lifecycle rules
A {{term:lifecycle rule}} lives in the bucket's lifecycle configuration (up to 1,000 rules). Each rule has an ID, a status, a filter (prefix, object tags, object size, or an \`And\` of these) and actions:

- **Transitions** move current versions to a colder class N days after creation.
- **Expiration** expires current versions N days after creation.
- **NoncurrentVersionTransitions** and **NoncurrentVersionExpiration** act on old versions N days after they were replaced, optionally keeping the newest few (\`NewerNoncurrentVersions\`).
- **AbortIncompleteMultipartUpload** aborts uploads still incomplete N days after they started.
- **ExpiredObjectDeleteMarker** removes delete markers that no longer hide any version ({{lesson:m06-l3}}). It cannot sit in the same rule as an Expiration with \`Days\`, so give it a rule of its own; an Expiration with \`Days\` already removes such markers once they are old enough.

S3 rounds each action time up to the next midnight UTC and acts asynchronously, but billing follows the rule: you stop paying for an expired object from its expiry time, even if the removal happens later.

Transitions only go colder, in a waterfall from Standard towards Deep Archive, never back: to warm an object up, restore it and copy it. One rule cannot leave objects in a class for less than its minimum, so "Standard-IA at day 30, Glacier at day 40" is rejected. Since September 2024, objects under 128 KB are not transitioned by default, because each transition is a billed request that would cost more than it saves.

In a **versioned** bucket, Expiration does not delete data. It adds a delete marker, and the old bytes become a noncurrent version that is still billed. Only NoncurrentVersionExpiration frees that storage, so the rules of a versioned bucket always include it, together with AbortIncompleteMultipartUpload.`,
    { type: 'diagram', id: 'm06-l2-d1', title: 'Lifecycle timeline for kl-product-images-<suffix>', desc: 'Three rows of lifecycle actions. Current versions under stores/ larger than 128 KB start in Standard at upload, move to Standard-IA at day 30 and to Glacier Instant Retrieval at day 120, where they stay until replaced. When a photo is replaced, the old version becomes noncurrent, moves to Glacier Instant Retrieval 30 days later and is deleted 120 days after it was replaced, keeping the newest two noncurrent versions. Bucket hygiene rules expire objects under exports/ after 14 days, abort incomplete multipart uploads after 7 days and remove expired delete markers.', w: 4, h: 3,
      groups: [
        { label: 'Current versions · stores/ · over 128 KB', from: [0, 0], to: [3, 0], kind: 'plain' },
        { label: 'Noncurrent versions (replaced photos)', from: [0, 1], to: [3, 1], kind: 'plain' },
        { label: 'Bucket hygiene', from: [0, 2], to: [3, 2], kind: 'plain' }
      ],
      nodes: [
        { id: 'up', label: 'New original photo', sub: 'Standard, day 0', icon: 'phone', at: [0, 0] },
        { id: 'ia', label: 'Standard-IA', sub: 'from day 30', icon: 'bucket', at: [1, 0] },
        { id: 'gir', label: 'Glacier Instant Retrieval', sub: 'from day 120', icon: 'backup', at: [2, 0] },
        { id: 'stay', label: 'Stays until replaced', sub: 'millisecond reads, per-GB fee', icon: 'file', at: [3, 0], tone: 'muted' },
        { id: 'nc', label: 'Replaced photo', sub: 'noncurrent version', icon: 'file', at: [0, 1] },
        { id: 'ncgir', label: 'Glacier Instant Retrieval', sub: '30 days after replacement', icon: 'backup', at: [1, 1] },
        { id: 'ncdel', label: 'Deleted', sub: '120 days after; newest 2 kept', icon: 'box', at: [2, 1], tone: 'bad' },
        { id: 'exp', label: 'exports/ objects', sub: 'expire after 14 days', icon: 'file', at: [0, 2] },
        { id: 'mpu', label: 'Incomplete uploads', sub: 'aborted after 7 days', icon: 'box', at: [1, 2] },
        { id: 'dm', label: 'Expired delete markers', sub: 'removed', icon: 'box', at: [2, 2] }
      ],
      edges: [
        { from: 'up', to: 'ia', label: 'day 30' }, { from: 'ia', to: 'gir', label: 'day 120' }, { from: 'gir', to: 'stay', style: 'dotted' },
        { from: 'nc', to: 'ncgir', label: '+30 days' }, { from: 'ncgir', to: 'ncdel', label: '+120 days' }
      ] }
  ],
  examples: [
    {
      title: 'Archive, restore and a lifecycle configuration that S3 checks',
      intro: `This runs against AWS Emulator. It turns on versioning for the product-images bucket, archives a year-end catalogue snapshot to Glacier Flexible Retrieval and tries to read it, then applies the three-rule lifecycle configuration from the diagram. On the way, S3 rejects a rule that would leave objects in Standard-IA for only ten days.`,
      tabs: [
        { label: 'lifecycle.json', lang: 'json', file: 'lifecycle.json', code: `{
  "Rules": [
    {
      "ID": "originals-cool-down",
      "Status": "Enabled",
      "Filter": { "And": { "Prefix": "stores/", "ObjectSizeGreaterThan": 131072 } },
      "Transitions": [
        { "Days": 30, "StorageClass": "STANDARD_IA" },
        { "Days": 120, "StorageClass": "GLACIER_IR" }
      ],
      "NoncurrentVersionTransitions": [ { "NoncurrentDays": 30, "StorageClass": "GLACIER_IR" } ],
      "NoncurrentVersionExpiration": { "NoncurrentDays": 120, "NewerNoncurrentVersions": 2 }
    },
    {
      "ID": "exports-expire",
      "Status": "Enabled",
      "Filter": { "Prefix": "exports/" },
      "Expiration": { "Days": 14 },
      "NoncurrentVersionExpiration": { "NoncurrentDays": 1 }
    },
    {
      "ID": "bucket-hygiene",
      "Status": "Enabled",
      "Filter": {},
      "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 7 },
      "Expiration": { "ExpiredObjectDeleteMarker": true }
    }
  ]
}` },
        { label: 'too-fast.json', lang: 'json', file: 'too-fast.json', code: `{
  "Rules": [
    {
      "ID": "too-fast",
      "Status": "Enabled",
      "Filter": { "Prefix": "stores/" },
      "Transitions": [
        { "Days": 30, "StorageClass": "STANDARD_IA" },
        { "Days": 40, "StorageClass": "GLACIER_IR" }
      ]
    }
  ]
}` },
        { label: 'AWS CLI', lang: 'bash', code: `BUCKET=kl-product-images-\${KL_SUFFIX:-demo}
aws s3api create-bucket --bucket "$BUCKET" \\
  --create-bucket-configuration LocationConstraint=ap-south-1 --query Location --output text
aws s3api put-bucket-versioning --bucket "$BUCKET" --versioning-configuration Status=Enabled
# The storage class is chosen per object: archive last year's catalogue snapshot
echo 'store_id,product_id,price_inr' > snapshot.csv
aws s3api put-object --bucket "$BUCKET" --key snapshots/2025-12-31/catalogue.csv --body snapshot.csv --storage-class GLACIER --query VersionId --output text
aws s3api list-objects-v2 --bucket "$BUCKET" --prefix snapshots/ --query 'Contents[].[Key,StorageClass]' --output text
aws s3api get-object --bucket "$BUCKET" --key snapshots/2025-12-31/catalogue.csv restored.csv
aws s3api restore-object --bucket "$BUCKET" --key snapshots/2025-12-31/catalogue.csv \\
  --restore-request '{"Days":2,"GlacierJobParameters":{"Tier":"Bulk"}}'
aws s3api head-object --bucket "$BUCKET" --key snapshots/2025-12-31/catalogue.csv --query '{Class:StorageClass,Restore:Restore}'
aws s3api get-object --bucket "$BUCKET" --key snapshots/2025-12-31/catalogue.csv restored.csv --query StorageClass --output text
# S3 validates lifecycle rules: 10 days in Standard-IA breaks its 30-day minimum
aws s3api put-bucket-lifecycle-configuration --bucket "$BUCKET" --lifecycle-configuration file://too-fast.json
aws s3api put-bucket-lifecycle-configuration --bucket "$BUCKET" --lifecycle-configuration file://lifecycle.json
aws s3api get-bucket-lifecycle-configuration --bucket "$BUCKET" --query 'Rules[].[ID,Status]' --output text
# Every object tells you when it will expire, and which rule decides
echo 'store_id,product_id,price_inr' > export.csv
aws s3api put-object --bucket "$BUCKET" --key exports/2026-12-23/catalogue.csv --body export.csv --query VersionId --output text
aws s3api head-object --bucket "$BUCKET" --key exports/2026-12-23/catalogue.csv --query Expiration --output text`, run: { id: 'm06-l2-lifecycle', env: 'emulator', transcript: true, normalize: [['expiry-date=\\\\?"[^"\\\\]*\\\\?"', 'expiry-date="<date>"']] } }
      ],
      after: `What to notice:

- The archived snapshot is listed like any other object (with class \`GLACIER\`), but the GET failed with **InvalidObjectState**. After \`restore-object\`, \`head-object\` shows a \`Restore\` header with the expiry date of the temporary copy, and the GET works while the object stays in \`GLACIER\`. In AWS a Bulk restore takes 5–12 hours and the header says \`ongoing-request="true"\` until it finishes; the emulator completes it at once.
- S3 rejected \`too-fast.json\`: the Glacier Instant Retrieval transition must come at least 30 days after the Standard-IA one.
- Each successful \`put-bucket-lifecycle-configuration\` reports \`TransitionDefaultMinimumObjectSize: all_storage_classes_128K\`: objects under 128 KB are not transitioned unless a rule's size filter says otherwise.
- \`head-object\` on the export shows the \`x-amz-expiration\` header: the expiry date (14 days after upload, rounded up to midnight UTC) and the rule ID that decided it. It is the quickest way to check that a rule matches the objects you meant.`
    },
    {
      title: 'What S3 actually bills: minimums, overheads and a lifecycle plan',
      intro: `Prices change, so this Python program computes the quantities S3 bills (GB-months stored, GB retrieved, transition requests) for four KiranaLoop situations. The table after the run turns them into money with current ap-south-1 prices. It runs locally; no AWS calls.`,
      tabs: [
        { label: 'Python', lang: 'python', code: `"""Billable quantities for KiranaLoop data in different S3 storage classes."""
MONTH_DAYS = 30                       # storage is billed per GB-month; 30-day months keep it readable
KB_PER_GB = 1024 * 1024
MIN_DAYS = {"STANDARD": 0, "STANDARD_IA": 30, "ONEZONE_IA": 30, "GLACIER_IR": 90, "GLACIER": 90, "DEEP_ARCHIVE": 180}
MIN_KB = {"STANDARD_IA": 128, "ONEZONE_IA": 128, "GLACIER_IR": 128}
INDEX_KB = {"GLACIER": 32, "DEEP_ARCHIVE": 32}     # archive index per object, billed at the archive rate
NAME_KB = {"GLACIER": 8, "DEEP_ARCHIVE": 8}        # name and metadata per object, billed at the Standard rate


def billed(storage_class, size_kb, days, count=1):
    """GB-months billed in the class itself and in Standard for count objects kept for days."""
    days = max(days, MIN_DAYS[storage_class])
    kb = max(size_kb, MIN_KB.get(storage_class, 0)) + INDEX_KB.get(storage_class, 0)
    in_class = kb * count / KB_PER_GB * days / MONTH_DAYS
    in_standard = NAME_KB.get(storage_class, 0) * count / KB_PER_GB * days / MONTH_DAYS
    return in_class, in_standard


print("1) Minimum duration: a 10 GB catalogue export deleted after 7 days")
for sc in ("STANDARD", "STANDARD_IA", "GLACIER_IR"):
    print(f"   {sc:<13}{billed(sc, 10 * KB_PER_GB, 7)[0]:>8.2f} GB-months")

print("2) Minimum size: 1,000,000 thumbnails of 20 KB kept 30 days")
for sc in ("STANDARD", "STANDARD_IA", "GLACIER_IR"):
    print(f"   {sc:<13}{billed(sc, 20, 30, 1_000_000)[0]:>8.1f} GB-months")

print("3) Archive overhead: 1,000,000 delivery notes of 10 KB in Deep Archive for 180 days")
own, std = billed("DEEP_ARCHIVE", 10, 180, 1_000_000)
print(f"   one object per note: {own:.1f} GB-months Deep Archive + {std:.1f} GB-months Standard")
own, std = billed("DEEP_ARCHIVE", 10 * 1_000_000, 180)
print(f"   one tar file of all notes: {own:.1f} GB-months Deep Archive + {std:.4f} GB-months Standard")

print("4) One month of invoices: 200,000 PDFs of 250 KB (47.7 GB) kept 36 months")
invoices, size_kb = 200_000, 250
plans = {
    "A all Standard": [("STANDARD", 36)],
    "B lifecycle": [("STANDARD", 1), ("STANDARD_IA", 2), ("GLACIER_IR", 9), ("DEEP_ARCHIVE", 24)],
}
for name, steps in plans.items():
    totals = {}
    for sc, months in steps:
        own, std = billed(sc, size_kb, months * MONTH_DAYS, invoices)
        totals[sc] = totals.get(sc, 0) + own
        totals["STANDARD"] = totals.get("STANDARD", 0) + std
    shown = ", ".join(f"{sc} {gbm:.1f}" for sc, gbm in totals.items())
    print(f"   {name:<15}GB-months: {shown}; transitions: {invoices * (len(steps) - 1):,}")
# Store owners re-read 2% of the month's invoices in each of months 2 and 3 (they are in Standard-IA then)
print(f"   B also retrieves {2 * 0.02 * invoices * size_kb / KB_PER_GB:.1f} GB from Standard-IA")`, run: { id: 'm06-l2-billing', env: 'python' } }
      ],
      after: `Turning the quantities into ap-south-1 money:

| Situation | Cheapest choice | Comparison |
| --- | --- | --- |
| 1. 10 GB deleted after 7 days | Standard: {{cost:s3.standard.gbmonth * 2.33}} | Standard-IA bills 30 days: {{cost:s3.standard-ia.gbmonth * 10}}; Glacier Instant Retrieval bills 90 days: {{cost:s3.glacier-ir.gbmonth * 30}} |
| 2. 1 million 20 KB thumbnails for 30 days | Standard: {{cost:s3.standard.gbmonth * 19.1}} | Standard-IA bills 128 KB each: {{cost:s3.standard-ia.gbmonth * 122.1}}; Glacier Instant Retrieval bills 128 KB for 90 days: {{cost:s3.glacier-ir.gbmonth * 366.2}} |
| 3. 1 million 10 KB notes archived | One tar file: {{cost:s3.deep-archive.gbmonth * 57.2}} | One object each: {{cost:s3.deep-archive.gbmonth * 240.3 + s3.standard.gbmonth * 45.8}} |
| 4. One month of invoices for 3 years | Plan B: {{cost:s3.standard.gbmonth * 84.3 + s3.standard-ia.gbmonth * 95.4 + s3.glacier-ir.gbmonth * 429.2 + s3.deep-archive.gbmonth * 1290.9 + s3.standard-ia.retrieval.gb * 1.9}} plus 600,000 transition requests | Plan A, all Standard: {{cost:s3.standard.gbmonth * 1716.6}} |

The pattern: colder classes win for data that is **big, long-lived and rarely read**, and lose for data that is small, short-lived or busy. In plan B the 32 KB index and 8 KB name overhead are already included, and the lifecycle transition requests are charged per 1,000 at a rate that depends on the target class (see the Requests & data retrievals tab of the S3 pricing page); for 250 KB invoices they are a small part of the saving.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `The nightly catalogue export (about 2 GB) is read by a reconciliation job during the next 7 days and then never again. Which setup is cheapest?`, options: [
      { text: 'Upload to Standard and expire objects under exports/ after 7 days.', correct: true, why: 'Standard has no minimum duration and no retrieval fee, and the job reads the file several times. You pay for one week of storage.' },
      { text: 'Upload straight to Standard-IA, because it is cheaper per GB.', correct: false, why: 'Standard-IA bills at least 30 days and charges for every GB the job reads back, so a 7-day file costs more there.' },
      { text: 'Upload to Glacier Flexible Retrieval and restore it when the job runs.', correct: false, why: 'A 90-day minimum, restore fees and hours of waiting for a file that is needed during the first week.' },
      { text: 'Upload to One Zone-IA, because the export can be regenerated.', correct: false, why: 'Being re-creatable helps, but One Zone-IA still has the 30-day minimum and retrieval fees.' }
    ] },
    { type: 'fill', prompt: `A 40 KB thumbnail stored in Standard-IA is billed as ___ KB, and if it is deleted after 10 days it is billed for ___ days. In Glacier Deep Archive the minimum is ___ days.`, answers: [['128', '128 KB'], ['30', 'thirty'], ['180']], explain: `Standard-IA, One Zone-IA and Glacier Instant Retrieval bill a minimum object size of 128 KB. Standard-IA's minimum duration is 30 days; Glacier Instant Retrieval and Flexible Retrieval have 90 days and Deep Archive 180.` },
    { type: 'predict', prompt: `The product-images bucket is **versioned**. A lifecycle rule has \`Expiration: { Days: 30 }\` for \`exports/\` and nothing else. Three months later, what has happened to the storage used by old exports?`, options: [
      { text: 'It is still there: each export got a delete marker and became a noncurrent version, which is billed until a NoncurrentVersionExpiration action removes it.', correct: true, why: 'In a versioned bucket, expiring the current version only adds a delete marker. Add NoncurrentVersionExpiration (for example 1 day) to free the storage.' },
      { text: 'It is gone: Expiration permanently deletes the objects after 30 days.', correct: false, why: 'That is what happens in an unversioned bucket. With versioning, the data survives as a noncurrent version.' },
      { text: 'S3 rejects Expiration rules on versioned buckets.', correct: false, why: 'The rule is valid; it does not do what most people expect.' },
      { text: 'The exports moved to Glacier automatically before being deleted.', correct: false, why: 'Lifecycle performs only the actions you configure. There was no transition action.' }
    ] }
  ],
  mistakes: [
    { mistake: `Moving small objects (thumbnails, JSON, delivery notes) to Standard-IA or Glacier Instant Retrieval, sometimes forcing it with \`ObjectSizeGreaterThan: 0\`.`, fix: `Under 128 KB they are billed as 128 KB, and every transition is a billed request. Keep small objects in Standard (or Intelligent-Tiering, which does not monitor or charge for them), or bundle them into larger files before archiving.` },
    { mistake: `Adding an Expiration rule to a versioned bucket and watching storage keep growing.`, fix: `Expiration only adds delete markers there. Add NoncurrentVersionExpiration (with \`NewerNoncurrentVersions\` if you want to keep a few) and AbortIncompleteMultipartUpload, and put ExpiredObjectDeleteMarker in a separate rule: S3 rejects it next to \`Days\` in the same rule.` },
    { mistake: `Archiving data the application still reads to Glacier Flexible Retrieval, then getting \`InvalidObjectState\` errors on the product page.`, fix: `Use Glacier Instant Retrieval (or Intelligent-Tiering) for anything that must be readable in milliseconds. Flexible Retrieval and Deep Archive need an asynchronous restore first.` },
    { mistake: `Writing short-lived data (exports, temporary files, test uploads) directly to Standard-IA or a Glacier class to save money.`, fix: `The 30-, 90- and 180-day minimums bill the remaining days when you delete early. Short-lived data belongs in Standard with an Expiration rule.` },
    { mistake: `Having no AbortIncompleteMultipartUpload rule, so parts of failed uploads accumulate where no listing shows them.`, fix: `Add a bucket-wide rule (7 days is common) to every bucket that receives large uploads, and check S3 Storage Lens for incomplete multipart upload bytes.` }
  ],
  production: `### Decide with data
Look before you transition. S3 Storage Class Analysis and S3 Storage Lens show how often each prefix is read; start a new rule on one prefix, watch a billing cycle, then widen it. Put lifecycle configurations in infrastructure code so a code review sees every change.

### Cost arithmetic
For 1 TB a month: Standard {{cost:s3.standard.gbmonth * 1024}}, Standard-IA {{cost:s3.standard-ia.gbmonth * 1024}}, Glacier Instant Retrieval {{cost:s3.glacier-ir.gbmonth * 1024}}, Deep Archive {{cost:s3.deep-archive.gbmonth * 1024}}. Standard-IA saves {{cost:s3.standard.gbmonth - s3.standard-ia.gbmonth}} per GB-month and charges {{price:s3.standard-ia.retrieval.gb}} for each GB read back, so data read in full about once a month or more costs more there than in Standard. Intelligent-Tiering's monitoring fee is {{cost:s3.int.monitoring.1k * 1000}} a month for a million objects: cheap for large objects, significant for millions of small ones.

### Safety
In an unversioned bucket, an Expiration action is a permanent delete, and a typo in a prefix filter can empty the wrong data set overnight. Keep versioning on for business data, protect regulated data with Object Lock ({{lesson:m06-l3}}), and allow \`s3:PutLifecycleConfiguration\` only to the platform's deployment role. A lifecycle rule also cannot delete a version that Object Lock protects, which is what you want for invoices.

### Performance
Changing class never changes the bucket, key, URL or permissions, so applications keep working. Only Glacier Flexible Retrieval and Deep Archive change behaviour (restore first). Lifecycle runs in the background; your application calls nothing.`,
  deeper: `### Intelligent-Tiering in detail
Objects move to Infrequent Access after 30 consecutive days without access and to Archive Instant Access after 90; any access moves them back to Frequent Access. You activate the optional Archive Access and Deep Archive Access tiers with \`PutBucketIntelligentTieringConfiguration\`, choosing the number of days without access (from 90 and 180 days, up to 730), optionally for a prefix or tag. Objects in those tiers need \`RestoreObject\`, like Glacier Flexible Retrieval and Deep Archive. Because there is no retrieval fee, Intelligent-Tiering is safe for data that is mostly cold but occasionally hot, such as a store's old product photos that become popular again.

### Restores cost twice for a while
A restored copy exists alongside the archived object for the days you requested, and you pay for both during that time (the copy at the Standard rate). Restore only what you need, for as few days as you need, and use Batch Operations ({{lesson:m06-l3}}) to restore millions of objects: individual restore requests are throttled at about 1,000 per second per account.

### How lifecycle decides
S3 evaluates lifecycle rules once a day and queues the actions. When rules overlap, a permanent delete wins over a transition, and an object that qualifies for both a Standard-IA and a Glacier Flexible Retrieval transition goes to Glacier Flexible Retrieval. Tag-based filters are re-checked when the action runs, so removing a tag can cancel a pending transition. A new or changed configuration can take time to take effect, so do not expect the first transitions within minutes. Lifecycle can also send event notifications (\`s3:LifecycleTransition\`, \`s3:LifecycleExpiration:*\`), useful for keeping a catalogue of archived objects up to date.`,
  interview: {
    answer: `I start from access patterns, not prices. Storage Lens and Storage Class Analysis show what is really read. Data with a clear age pattern, like KiranaLoop's invoices, gets lifecycle rules: Standard for the first month, Standard-IA when reads drop, Glacier Instant Retrieval after a quarter, Deep Archive after a year, and expiry when retention ends. Data with unknown patterns goes to Intelligent-Tiering, which has no retrieval fees, for a small per-object monitoring fee. Then I check the traps: the 30-, 90- and 180-day minimum durations, the 128 KB minimum billable size, retrieval fees for busy data, transition requests for small objects, and the 40 KB archive overhead. In versioned buckets I always add noncurrent-version expiry and an abort rule for incomplete multipart uploads.`,
    followups: [
      { q: 'When does Standard-IA cost more than Standard?', a: 'When the data is read a lot (the retrieval fee outweighs the storage saving once each GB is read in full about once a month), when objects are under 128 KB (billed as 128 KB), or when they are deleted within 30 days.' },
      { q: 'Glacier Instant Retrieval or Glacier Flexible Retrieval?', a: 'Both have a 90-day minimum. Instant Retrieval serves reads in milliseconds at a higher retrieval fee; Flexible Retrieval is cheaper to store but needs a restore first, from minutes to 12 hours, so the application must accept asynchronous access.' }
    ]
  },
  recall: {
    line: 'Standard: no minimums. Intelligent-Tiering: no retrieval fee, monitoring fee. Standard-IA and One Zone-IA: 30 days, 128 KB. Glacier Instant Retrieval: 90 days, 128 KB, milliseconds. Glacier Flexible Retrieval: 90 days, restore first. Deep Archive: 180 days, restore within 12–48 hours. Versioned buckets need noncurrent-version rules.',
    cards: [
      { front: 'Minimum storage durations of the S3 classes?', back: 'Standard-IA and One Zone-IA 30 days; Glacier Instant Retrieval and Glacier Flexible Retrieval 90 days; Deep Archive 180 days; Standard and Intelligent-Tiering none.' },
      { front: 'Restore times for Glacier Flexible Retrieval and Deep Archive?', back: 'Flexible Retrieval: Expedited 1–5 minutes, Standard 3–5 hours, Bulk 5–12 hours (Bulk is free). Deep Archive: Standard within 12 hours, Bulk within 48 hours.' },
      { front: 'What does an Expiration action do in a versioned bucket?', back: 'It adds a delete marker. The data becomes a noncurrent version and is billed until NoncurrentVersionExpiration removes it.' },
      { front: 'Why are objects under 128 KB not transitioned by default?', back: 'Each transition is a billed request, and IA and Glacier Instant Retrieval bill 128 KB minimum per object, so moving small objects costs more than it saves.' }
    ]
  },
  quick: [
    { id: 'm06-l2-q1', type: 'single', stem: `Product photos older than six months are viewed about once a quarter, but when a store owner opens an old listing the photo must appear at once. Which storage class fits those photos best?`, options: [
      { text: 'S3 Glacier Instant Retrieval', correct: true, why: 'It is built for data read about once a quarter that still needs millisecond access, at a much lower storage price than Standard.' },
      { text: 'S3 Glacier Flexible Retrieval', correct: false, why: 'Objects must be restored before reading, which takes minutes to hours: the photo would not appear.' },
      { text: 'S3 Glacier Deep Archive', correct: false, why: 'Restores take up to 12 hours or more. It suits records kept for audits, not images on a page.' },
      { text: 'S3 One Zone-IA', correct: false, why: 'It is for re-creatable data in one AZ and costs more than Glacier Instant Retrieval for data read so rarely. Originals are the only copy.' }
    ] },
    { id: 'm06-l2-q2', type: 'multi', stem: 'In a **versioned** bucket, which lifecycle actions actually free storage that you are paying for? (Choose two.)', options: [
      { text: 'NoncurrentVersionExpiration', correct: true, why: 'It permanently deletes old versions, which is where the bytes of replaced and "deleted" objects live.' },
      { text: 'AbortIncompleteMultipartUpload', correct: true, why: 'It removes the stored parts of uploads that never completed.' },
      { text: 'Expiration of current versions after N days', correct: false, why: 'In a versioned bucket it only adds a delete marker; the data stays as a noncurrent version.' },
      { text: 'A transition of current versions to Glacier Deep Archive', correct: false, why: 'The data is cheaper to keep but still stored and billed.' }
    ] },
    { id: 'm06-l2-q3', type: 'short', stem: 'What is the minimum storage duration, in days, that S3 bills for an object in Glacier Deep Archive?', accept: ['180', '180 days', 're:^180\\s*d(ays?)?$'], explain: 'Deep Archive bills at least 180 days. Glacier Instant Retrieval and Flexible Retrieval bill 90, Standard-IA and One Zone-IA 30.' }
  ],
  refs: [
    { title: 'Understanding and managing Amazon S3 storage classes', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html' },
    { title: 'Transitioning objects using Amazon S3 Lifecycle', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/lifecycle-transition-general-considerations.html' },
    { title: 'Understanding archive retrieval options', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/restoring-objects-retrieval-options.html' }
  ]
}]);
