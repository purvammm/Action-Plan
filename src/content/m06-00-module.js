/* Module 6 registration. Lessons in m06-l1.js … m06-l6.js; lab in m06-y-lab.js; quiz, summary, s3 cheat sheet
   and references in m06-z-wrap.js. */
COURSE.addModule({
  id: 'm06',
  num: 6,
  phase: 3,
  title: 'S3 and storage choices',
  sessions: 7,
  intro: `Almost every AWS design has an S3 bucket in it: product images, invoice PDFs, logs, backups, data for analytics, static websites. S3 looks simple (put an object, get an object), and that is exactly why it is where many real incidents happen: a bucket made public by one policy change, a lifecycle rule that quietly deletes the wrong prefix, a bill full of retrieval fees, an application that hammers one key prefix.

This module teaches S3 the way you would operate it for KiranaLoop: how keys, prefixes, consistency and request rates really work; which storage class fits which data and what the minimum durations cost; versioning, replication and Object Lock for protection; the access model, from Block Public Access to bucket policies, access points and endpoint policies; encryption with KMS; presigned URLs that let a store owner's phone upload an image without AWS credentials; and event notifications that start processing. It ends with a decision table for block and file storage (EBS, instance store, EFS, FSx and mounting S3), and a lab that builds the product-image pipeline with a Java CLI.`,
  objectives: [
    'Explain S3 keys, prefixes, strong read-after-write consistency and per-prefix request rates, and use multipart upload and byte-range fetches.',
    'Choose storage classes and write lifecycle rules, including minimum storage durations, retrieval fees, noncurrent versions and incomplete multipart uploads.',
    'Protect data with versioning, replication and Object Lock, and say when each mode is appropriate.',
    'Secure buckets with Block Public Access, Object Ownership, bucket policies, access points and endpoint policies, and recognise how real data leaks happen.',
    'Encrypt with SSE-S3 or SSE-KMS and bucket keys, issue presigned URLs with the right expiry, and send event notifications to SQS, Lambda or EventBridge.',
    'Choose between S3, EBS, instance store, EFS and FSx for a workload with a decision table.'
  ],
  lessons: []
});
