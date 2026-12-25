/* Lesson 6.1: S3 fundamentals and performance (buckets, keys and prefixes, consistency, request rates,
   multipart upload, byte-range fetches, size limits, S3 Express One Zone awareness). */
COURSE.addLessons('m06', [{
  id: 'm06-l1',
  num: '6.1',
  title: 'S3 fundamentals and performance',
  minutes: 60,
  label: 'Core',
  prereqs: ['m01-l3', 'm05-l2'],
  exam: ['3.1', '3.5'],
  simple: `S3 stores data as objects in buckets. Each object has a key, a name such as stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg, and S3 treats that whole name as one string: the folders you see in the console are only a display. As soon as a write succeeds, every reader sees the new data. Big files go up in parallel parts and can be read back in ranges, and S3 serves more requests per second when your keys are spread across many prefixes.`,
  analogy: {
    text: `Think of S3 as a huge warehouse with no aisles or shelves, where every carton carries one long label (the key). Staff can fetch every carton whose label starts with "stores/ST-PUN-0042/", a bulky consignment can arrive as numbered boxes that the warehouse seals into one carton, and when one range of labels gets very busy, the warehouse opens more loading docks for that range.`,
    limit: `In a real warehouse you can open a carton and swap one item; in S3 you can only replace the whole object, and the extra loading docks open gradually, so a sudden surge first sees some 503 Slow Down replies.`
  },
  how: [
    `### Objects, keys and buckets
Amazon S3 is **object storage**. An {{term:object}} is a sequence of bytes plus metadata (content type, your own \`x-amz-meta-*\` pairs up to 2 KB in total, up to 10 tags), stored under a **key** in a {{term:bucket}}. You always write a whole object. There is no "change bytes 100 to 200" as there is on an EBS volume ({{lesson:m05-l2}}): a new product photo is a new upload under the same key.

A general purpose bucket lives in one Region (KiranaLoop's are in ap-south-1) and stores data across at least three AZs. Its name must be unique across all AWS accounts in the partition, which is why KiranaLoop's names carry a suffix: \`kl-product-images-<suffix>\`. S3 can now also create general purpose buckets in your account's regional namespace, where no other account can ever claim the name. Every operation is a signed HTTPS API call ({{lesson:m01-l3}}); the console and the CLI are clients like any other.

### A key is one flat string
The key \`stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg\` is a single string of up to 1,024 bytes. There are no directories. The console draws folders by splitting keys at \`/\`, helped by the LIST API: \`ListObjectsV2\` with \`prefix=stores/\` and \`delimiter=/\` returns the distinct next segments as **common prefixes**. A {{term:key prefix}} is any leading part of a key and need not end in \`/\`; \`stores/ST-P\` is a valid prefix too.

Two consequences follow. Renaming a "folder" means copying and deleting every object under it, with no atomic rename. And because bucket policies, lifecycle rules, replication rules and event notifications all filter by prefix, the key layout is a design decision: put what you will secure or filter by (store, data type, environment) near the start.`,
    { type: 'diagram', id: 'm06-l1-d1', title: 'A bucket is a flat set of keys; prefixes are only leading characters', desc: 'The catalogue service calls ListObjectsV2 on the bucket kl-product-images-<suffix> in ap-south-1 with prefix stores/ and delimiter /. The bucket holds keys, not folders. The listing returns two common prefixes, stores/ST-PUN-0042/ and stores/ST-HYD-0007/. Under the first are the objects for PR-ATTA-5KG and PR-DAL-1KG; under the second the object for PR-RICE-10KG. Each object is a key plus data plus metadata. When one key range becomes busy, S3 gives it its own partition, which is what raises the request rate.', w: 5, h: 3,
      groups: [{ label: 'kl-product-images-<suffix> · ap-south-1', from: [1, 0], to: [4, 2], kind: 'boundary' }],
      nodes: [
        { id: 'app', label: 'Catalogue service', sub: 'ListObjectsV2 prefix=stores/ delimiter=/', icon: 'server', at: [0, 1] },
        { id: 'bucket', label: 'Bucket', sub: 'flat set of keys', icon: 'bucket', at: [1, 1], tone: 'accent' },
        { id: 'pun', label: 'stores/ST-PUN-0042/', sub: 'common prefix', icon: 'box', at: [2, 0] },
        { id: 'hyd', label: 'stores/ST-HYD-0007/', sub: 'common prefix', icon: 'box', at: [2, 2] },
        { id: 'atta', label: '…/PR-ATTA-5KG/original.jpg', sub: 'key + data + metadata', icon: 'file', at: [3, 0] },
        { id: 'dal', label: '…/PR-DAL-1KG/original.jpg', sub: 'another key', icon: 'file', at: [4, 0] },
        { id: 'rice', label: '…/PR-RICE-10KG/original.jpg', sub: 'another key', icon: 'file', at: [3, 2] },
        { id: 'part', label: 'Partition', sub: 'added for a busy key range', icon: 'disk', at: [4, 2], tone: 'muted' }
      ],
      edges: [
        { from: 'app', to: 'bucket', label: 'HTTPS API' }, { from: 'bucket', to: 'pun' }, { from: 'bucket', to: 'hyd' },
        { from: 'pun', to: 'atta' }, { from: 'pun', to: 'dal', style: 'dotted' }, { from: 'hyd', to: 'rice' },
        { from: 'rice', to: 'part', style: 'dashed', label: 'hot range' }
      ] },
    `### Strong read-after-write consistency
S3 is strongly consistent for object writes, overwrites and deletes in every Region. Once a PUT has returned success, any GET, HEAD or LIST that starts afterwards sees the new data; after a DELETE, the object is gone from GET and LIST. An update to one key is atomic: a reader gets the old object or the new one, never a mix.

What S3 does not do is coordinate writers. If two PUTs to the same key overlap, the one with the later timestamp wins, silently, and there are no multi-key transactions. For "create only if absent" and "replace only if unchanged", use **conditional writes**: \`If-None-Match: *\` fails with 412 if the key exists, and \`If-Match: <ETag>\` fails if someone changed the object since you read it. Bucket configuration is only eventually consistent: AWS recommends waiting 15 minutes after first enabling versioning before writing objects.

### Request rates are per prefix
S3 supports at least 3,500 PUT/COPY/POST/DELETE and 11,000 GET/HEAD requests per second **per partitioned prefix**, and adds partitions as sustained traffic grows. Scaling is gradual: meanwhile some requests get HTTP 503 Slow Down, which the AWS SDKs retry with exponential backoff. The \`/\` is not special, so writing keys as folder-like paths does not raise the rate by itself; S3 partitions the key ranges that are busy. Throughput comes from parallelism across prefixes, connections and parts.

KiranaLoop's store ID near the front spreads 20,000 stores' uploads over many key ranges, while a date-first layout (\`2026-12-23/…\`) would send every write of the day to one narrow range. Small-object latency is roughly 100–200 ms; for faster or very repetitive reads, put CloudFront ({{lesson:m04-l3}}) or a cache in front.

### Size limits and multipart upload`,
    { type: 'table', caption: 'S3 object limits that shape designs (checked 23 Dec 2026)', head: ['Limit', 'Value'], rows: [
      ['Single PUT request', '5 GB'],
      ['Upload in the S3 console', '160 GB'],
      ['Largest object (multipart upload)', '48.8 TiB (50 TB)'],
      ['Parts per multipart upload', '1 to 10,000'],
      ['Part size', '5 MiB to 5 GiB; the last part may be smaller'],
      ['Key length; user-defined metadata', '1,024 bytes; 2 KB']
    ] },
    `A {{term:multipart upload}} has three steps. \`CreateMultipartUpload\` returns an upload ID, \`UploadPart\` sends numbered parts in any order and in parallel, and \`CompleteMultipartUpload\` lists the part numbers and ETags so S3 assembles the object. A failed part is retried on its own. AWS suggests multipart from about 100 MB; the AWS CLI switches to it automatically above 8 MiB and uses 8 MiB parts.

Two details matter in production. The 10,000-part limit ties object size to part size: with 8 MiB parts the ceiling is about 78 GiB, so big exports need bigger parts. And an upload that is never completed or aborted does not appear in \`ListObjectsV2\`, yet its parts are stored and billed until you abort it ({{lesson:m06-l2}} adds a lifecycle rule for this). Objects above 5 TB need the S3 Transfer Manager with the AWS Common Runtime (CRT) in the Java, Python or CLI tools.`,
    { type: 'diagram', kind: 'sequence', id: 'm06-l1-d2', title: 'A multipart upload', desc: 'The uploader calls CreateMultipartUpload and receives an upload ID. It then sends UploadPart requests 1 to N in parallel, each 5 MiB to 5 GiB, and receives an ETag for each part; a failed part is retried alone. CompleteMultipartUpload with the list of part numbers and ETags makes the object visible, with an ETag ending in -N. An upload that is never completed keeps its parts, billed, until AbortMultipartUpload or a lifecycle rule removes them.', actors: ['Uploader (CLI or SDK)', 'Amazon S3'],
      steps: [
        { from: 0, to: 1, label: 'CreateMultipartUpload (bucket, key)' },
        { from: 1, to: 0, label: 'UploadId', style: 'dashed' },
        { from: 0, to: 1, label: 'UploadPart 1 … N in parallel (5 MiB–5 GiB each)' },
        { from: 1, to: 0, label: 'ETag for each part', style: 'dashed' },
        { note: 'A failed part is retried on its own', at: 0 },
        { from: 0, to: 1, label: 'CompleteMultipartUpload (part numbers + ETags)' },
        { from: 1, to: 0, label: 'Object visible; ETag "…-N"', style: 'dashed' },
        { note: 'Never completed? Parts stay billed until an abort or a lifecycle rule', at: 1 }
      ] },
    `### Byte-range fetches
A GET can carry \`Range: bytes=0-1023\` and receive only those bytes (HTTP 206). Downloading a large object as parallel ranges, typically 8 or 16 MB each, is the read-side twin of multipart upload, and reading only the first bytes lets a service inspect a file header without fetching the whole object.

### S3 Express One Zone and directory buckets (awareness)
A **directory bucket** is a separate bucket type for the S3 Express One Zone storage class. It lives in one AZ that you choose (in ap-south-1, AZ IDs aps1-az1 and aps1-az3), its name ends with that zone ID (\`kl-render-cache--aps1-az1--x-s3\`), it stores keys in real directories with no per-prefix limits, and it gives single-digit-millisecond PUT and GET latency to compute in the same AZ. Clients authenticate with short sessions from \`CreateSession\`, which the SDKs handle. One AZ also means the data does not survive the loss of that AZ: use it for fast, rebuildable data such as ML training sets or intermediate analytics files, never for the only copy of invoices.`
  ],
  examples: [
    {
      title: 'Keys, prefixes and consistency in a real bucket',
      intro: `This runs against AWS Emulator on your laptop. It creates the product-images bucket with KiranaLoop's tags, stores three images from two stores, and shows that the "folders" are only part of each key. Then it overwrites an image and reads it straight back, and uses conditional writes to stop a second writer from silently replacing an object. Set \`KL_SUFFIX\` once to your own short random string for real buckets; the example falls back to \`demo\`.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `BUCKET=kl-product-images-\${KL_SUFFIX:-demo}
aws s3api create-bucket --bucket "$BUCKET" \\
  --create-bucket-configuration LocationConstraint=ap-south-1 --query Location --output text
aws s3api put-bucket-tagging --bucket "$BUCKET" \\
  --tagging 'TagSet=[{Key=project,Value=kiranaloop},{Key=lab,Value=m06},{Key=owner,Value=purvam}]'
# Three product images from two stores (a few bytes stand in for each photo)
echo 'atta 5kg photo, old pack' > photo.jpg
for key in stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg \\
           stores/ST-PUN-0042/products/PR-DAL-1KG/original.jpg \\
           stores/ST-HYD-0007/products/PR-RICE-10KG/original.jpg; do
  aws s3api put-object --bucket "$BUCKET" --key "$key" --body photo.jpg --content-type image/jpeg >/dev/null && echo "stored $key"
done
# "Folders" are computed from the keys at list time
aws s3api list-objects-v2 --bucket "$BUCKET" --prefix stores/ --delimiter / --query 'CommonPrefixes[].Prefix'
aws s3api list-objects-v2 --bucket "$BUCKET" --prefix stores/ST-PUN-0042/ --query 'Contents[].Key'
# A prefix does not have to end in "/"
aws s3api list-objects-v2 --bucket "$BUCKET" --prefix stores/ST-P --query 'length(Contents)'
# Overwrite the atta photo and read it back at once: strong read-after-write consistency
echo 'atta 5kg photo, new pack' > photo.jpg
aws s3api put-object --bucket "$BUCKET" --key stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg --body photo.jpg --query ETag --output text
aws s3 cp "s3://$BUCKET/stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg" -
# Conditional writes: create only if absent, replace only if unchanged
echo '{"productId":"PR-ATTA-5KG","listedBy":"worker-1"}' > listing.json
aws s3api put-object --bucket "$BUCKET" --key stores/ST-PUN-0042/products/PR-ATTA-5KG/listing.json --body listing.json --if-none-match '*' --query ETag --output text
aws s3api put-object --bucket "$BUCKET" --key stores/ST-PUN-0042/products/PR-ATTA-5KG/listing.json --body listing.json --if-none-match '*' --query ETag --output text
ETAG=$(aws s3api head-object --bucket "$BUCKET" --key stores/ST-PUN-0042/products/PR-ATTA-5KG/listing.json --query ETag --output text)
aws s3api put-object --bucket "$BUCKET" --key stores/ST-PUN-0042/products/PR-ATTA-5KG/listing.json --body listing.json --if-match "$ETAG" --query ETag --output text
aws s3api put-object --bucket "$BUCKET" --key stores/ST-PUN-0042/products/PR-ATTA-5KG/listing.json --body listing.json --if-match '"0123456789abcdef0123456789abcdef"' --query ETag --output text
aws s3 cp "s3://$BUCKET/stores/ST-PUN-0042/products/PR-ATTA-5KG/listing.json" -`, run: { id: 'm06-l1-keys', env: 'emulator', transcript: true } }
      ],
      after: `What to notice:

- The bucket never stored a folder. The first listing computed \`stores/ST-HYD-0007/\` and \`stores/ST-PUN-0042/\` from the keys, and \`stores/ST-P\` (not ending in \`/\`) matched two keys.
- The GET straight after the overwrite printed the **new pack** text. You never need a "wait and retry" after a successful write.
- The second create-only PUT failed with **412 PreconditionFailed** instead of replacing the first worker's object, and the PUT with a stale ETag failed the same way. The PUT with the ETag read a moment earlier succeeded: that is compare-and-swap on one object.`
    },
    {
      title: 'Multipart upload, part counts and byte-range reads',
      intro: `KiranaLoop's nightly catalogue export is a large file. The CLI tab uploads a generated 40 MiB stand-in with \`aws s3 cp\`, which switches to multipart automatically, then reads the part count, fetches one KiB with a range request, and shows an incomplete upload that a listing cannot see. The Java tab does the multipart upload by hand with the AWS SDK for Java 2.x, uploading parts in parallel on virtual threads. Both run against AWS Emulator.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `BUCKET=kl-product-images-\${KL_SUFFIX:-demo}
head -c 41943040 /dev/urandom > catalogue-export.bin
aws s3 cp catalogue-export.bin "s3://$BUCKET/exports/2026-12-23/catalogue-export.bin" --no-progress
# A multipart object's ETag ends in -<number of parts>; --part-number reads one part's size
aws s3api head-object --bucket "$BUCKET" --key exports/2026-12-23/catalogue-export.bin --query '{Bytes:ContentLength,ETag:ETag}'
aws s3api head-object --bucket "$BUCKET" --key exports/2026-12-23/catalogue-export.bin --part-number 1 --query '{PartBytes:ContentLength,Parts:PartsCount}'
# Byte-range fetch: only the first KiB travels
aws s3api get-object --bucket "$BUCKET" --key exports/2026-12-23/catalogue-export.bin --range bytes=0-1023 first-kib.bin --query '{Range:ContentRange,Bytes:ContentLength}'
# An upload that starts and never finishes
UPLOAD_ID=$(aws s3api create-multipart-upload --bucket "$BUCKET" --key exports/2026-12-24/catalogue-export.bin --query UploadId --output text)
head -c 5242880 /dev/urandom > part-1.bin
aws s3api upload-part --bucket "$BUCKET" --key exports/2026-12-24/catalogue-export.bin --part-number 1 --upload-id "$UPLOAD_ID" --body part-1.bin --query ETag --output text
aws s3api list-objects-v2 --bucket "$BUCKET" --prefix exports/2026-12-24/ --query 'length(Contents || \`[]\`)'
aws s3api list-multipart-uploads --bucket "$BUCKET" --query 'Uploads[].Key'
aws s3api abort-multipart-upload --bucket "$BUCKET" --key exports/2026-12-24/catalogue-export.bin --upload-id "$UPLOAD_ID"
aws s3api list-multipart-uploads --bucket "$BUCKET" --query 'length(Uploads || \`[]\`)'`, run: { id: 'm06-l1-multipart', env: 'emulator', transcript: true } },
        { label: 'Java (SDK v2)', lang: 'java', code: `import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.core.sync.ResponseTransformer;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.BucketLocationConstraint;
import software.amazon.awssdk.services.s3.model.CompletedPart;
import software.amazon.awssdk.services.s3.model.S3Exception;

public class MultipartExport {
  static final int MIB = 1024 * 1024;
  static final int PART_SIZE = 5 * MIB;   // the minimum size for every part except the last

  public static void main(String[] args) throws Exception {
    String bucket = "kl-product-images-demo";
    String key = "exports/2026-12-23/catalogue.csv";
    byte[] export = catalogueCsv(12 * MIB);   // 12 MiB: parts of 5, 5 and 2 MiB

    try (S3Client s3 = S3Client.create()) {
      try {
        s3.headBucket(b -> b.bucket(bucket));
      } catch (S3Exception e) {
        if (e.statusCode() != 404) throw e;
        s3.createBucket(b -> b.bucket(bucket)
            .createBucketConfiguration(c -> c.locationConstraint(BucketLocationConstraint.AP_SOUTH_1)));
      }

      String uploadId = s3.createMultipartUpload(b -> b.bucket(bucket).key(key).contentType("text/csv")).uploadId();
      int partCount = (export.length + PART_SIZE - 1) / PART_SIZE;
      List<CompletedPart> parts = new ArrayList<>();
      try (ExecutorService pool = Executors.newVirtualThreadPerTaskExecutor()) {
        List<Future<CompletedPart>> uploads = new ArrayList<>();
        for (int n = 1; n <= partCount; n++) {
          int partNumber = n;
          int from = (n - 1) * PART_SIZE;
          int to = Math.min(from + PART_SIZE, export.length);
          uploads.add(pool.submit(() -> {
            String eTag = s3.uploadPart(b -> b.bucket(bucket).key(key).uploadId(uploadId).partNumber(partNumber),
                RequestBody.fromBytes(Arrays.copyOfRange(export, from, to))).eTag();
            return CompletedPart.builder().partNumber(partNumber).eTag(eTag).build();
          }));
        }
        for (Future<CompletedPart> f : uploads) parts.add(f.get());   // kept in part-number order
      } catch (Exception e) {
        s3.abortMultipartUpload(b -> b.bucket(bucket).key(key).uploadId(uploadId));   // never leave billed parts behind
        throw e;
      }
      s3.completeMultipartUpload(b -> b.bucket(bucket).key(key).uploadId(uploadId).multipartUpload(m -> m.parts(parts)));
      for (CompletedPart p : parts) System.out.printf("part %d uploaded%n", p.partNumber());

      var head = s3.headObject(b -> b.bucket(bucket).key(key));
      System.out.printf("object: %,d bytes, ETag %s%n", head.contentLength(), head.eTag());

      // Byte-range GET: 60 bytes are enough to read the CSV header line
      byte[] first = s3.getObject(b -> b.bucket(bucket).key(key).range("bytes=0-59"), ResponseTransformer.toBytes()).asByteArray();
      String header = new String(first, StandardCharsets.US_ASCII).lines().findFirst().orElse("");
      System.out.println("range bytes=0-59 returned " + first.length + " bytes; header: " + header);
    }
  }

  static byte[] catalogueCsv(int size) {
    StringBuilder sb = new StringBuilder("store_id,product_id,price_inr,stock\\n");
    String[] stores = {"ST-PUN-0042", "ST-HYD-0007", "ST-BLR-0311"};
    String[] products = {"PR-ATTA-5KG", "PR-DAL-1KG", "PR-RICE-10KG", "PR-OIL-1L"};
    for (int i = 0; sb.length() < size; i++) {
      sb.append(stores[i % 3]).append(',').append(products[i % 4]).append(',')
        .append(100 + i % 400).append(',').append(i % 75).append('\\n');
    }
    return sb.substring(0, size).getBytes(StandardCharsets.US_ASCII);
  }
}`, run: { id: 'm06-l1-java-mpu', env: 'java', emulator: true } }
      ],
      after: `What to notice:

- \`aws s3 cp\` split 40 MiB into **5 parts of 8 MiB** without being asked, and the ETag ends in \`-5\`. A multipart ETag is not the MD5 of the file, so never compare it with a local \`md5sum\`.
- The range request returned \`bytes 0-1023/41943040\`: one KiB of a 40 MiB object.
- The half-finished upload was invisible to \`list-objects-v2\` (0 keys) but \`list-multipart-uploads\` found it. In AWS its 5 MiB part is billed until the abort, or until a lifecycle rule cleans it up.
- The Java program uploaded three parts concurrently, aborted on failure (the \`catch\` block), and read the CSV header with a 60-byte range instead of downloading 12 MiB.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `A store owner replaces the photo at \`stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg\`. The upload returns 200 OK, and 50 ms later the catalogue service, on another server, GETs the same key. What does it receive?`, options: [
      { text: 'The new photo, every time.', correct: true, why: 'S3 has strong read-after-write consistency for overwrites: any GET that starts after a successful PUT returns the new data.' },
      { text: 'Usually the new photo, but sometimes the old one for a few seconds.', correct: false, why: 'That was the old eventual-consistency model for overwrites. S3 has been strongly consistent for object writes, overwrites and deletes for years.' },
      { text: 'A 404 until replication between AZs finishes.', correct: false, why: 'S3 acknowledges a PUT only after the data is stored durably, and reads that start afterwards see it. There is no window with a missing object.' },
      { text: 'A mix of old and new bytes if the reads overlap the write.', correct: false, why: 'A single-key update is atomic. A reader gets the old object or the new one, never a mix.' }
    ] },
    { type: 'predict', prompt: `The catalogue export grows to 1.2 TiB. The uploader is configured with a fixed part size of 100 MiB. What happens when it uploads?`, options: [
      { text: 'The upload fails: 1.2 TiB ÷ 100 MiB is about 12,583 parts, more than the 10,000-part limit. Use parts of at least about 126 MiB, for example 128 MiB.', correct: true, why: '1.2 TiB = 1,258,291 MiB. Divided by 100 MiB that is about 12,583 parts. The part size must be at least size ÷ 10,000, here about 126 MiB.' },
      { text: 'It works: the object is far below the 48.8 TiB maximum.', correct: false, why: 'The maximum object size assumes large parts. The real constraint is 10,000 parts × your part size.' },
      { text: 'It fails because single objects cannot exceed 1 TiB.', correct: false, why: 'Objects can reach 48.8 TiB (50 TB) with multipart upload.' },
      { text: 'S3 silently merges parts to stay under the limit.', correct: false, why: 'S3 never changes your part layout. UploadPart rejects part numbers above 10,000.' }
    ] },
    { type: 'command', prompt: `Write the AWS CLI command that downloads only the first 1,024 bytes of \`exports/2026-12-23/catalogue-export.bin\` from the bucket \`kl-product-images-demo\` into the local file \`head.bin\`.`, accept: ['aws s3api get-object --bucket kl-product-images-demo --key exports/2026-12-23/catalogue-export.bin --range bytes=0-1023 head.bin', 're:^aws s3api get-object(?=.*\\s--bucket\\s+kl-product-images-demo(\\s|$))(?=.*\\s--key\\s+exports/2026-12-23/catalogue-export\\.bin(\\s|$))(?=.*\\s--range\\s+["\']?bytes=0-1023["\']?(\\s|$))(?=.*\\shead\\.bin(\\s|$)).*$'], model: 'aws s3api get-object --bucket kl-product-images-demo --key exports/2026-12-23/catalogue-export.bin --range bytes=0-1023 head.bin', explain: `\`s3api get-object\` takes the output file as a positional argument, and \`--range\` uses the HTTP Range syntax, where both ends are inclusive: \`bytes=0-1023\` is exactly 1,024 bytes. The response's ContentRange shows which bytes came back and the total size.` }
  ],
  mistakes: [
    { mistake: `Designing keys as if folders were real, then planning to "rename the folder" \`stores/ST-PUN-0042/\` when a store's ID changes.`, fix: `A rename is a copy plus a delete for every object under the prefix, two requests each, and not atomic. Put stable IDs in keys and keep changeable attributes (store name, city) in object metadata or a database.` },
    { mistake: `Putting the date first in every key (\`2026-12-23/ST-PUN-0042/…\`) for a high-rate writer, then seeing 503 Slow Down during the nightly batch.`, fix: `Lead with a stable, high-cardinality part such as the store ID (or a short hash of it), keep the date later in the key, and keep the SDK's retries with exponential backoff turned on.` },
    { mistake: `Uploading big exports with one PUT, or with small fixed parts: a 6 GB file fails outright, and 8 MiB parts cap an upload at about 78 GiB.`, fix: `Use multipart upload (the CLI and the SDK transfer managers do it for you) and choose a part size of at least object size ÷ 10,000, for example 128 MiB parts for a 1 TiB file. Abort uploads that fail.` },
    { mistake: `Using a JSON object as a lock or counter with read-modify-write, assuming strong consistency prevents lost updates.`, fix: `Strong consistency is about readers, not about coordinating writers: overlapping PUTs are last-writer-wins. Use conditional writes (\`If-Match\` with the ETag you read, \`If-None-Match: *\` to create once) or keep the state in DynamoDB.` },
    { mistake: `Putting the only copy of business data in an S3 Express One Zone directory bucket because it is fast.`, fix: `A directory bucket lives in one AZ and does not survive the loss of that AZ. Keep the system of record in a general purpose bucket (three or more AZs) and use Express One Zone for rebuildable, latency-sensitive copies.` }
  ],
  production: `### Cost shape
S3 bills storage per GB-month ({{price:s3.standard.gbmonth}} in Standard), requests ({{price:s3.put.1k}} for PUT, COPY, POST and LIST; {{price:s3.get.1k}} for GET) and data transfer out. With small objects, requests dominate. KiranaLoop's 20,000 stores × 50 products × 3 image sizes is 3 million objects: re-uploading all of them once costs {{cost:s3.put.1k * 3000}} in PUTs, and storing about 1.5 TB costs {{cost:s3.standard.gbmonth * 1500}} a month. A LIST also costs as much as a PUT, so a job that lists the whole bucket every minute is not free.

Workloads in private subnets should reach S3 through the free gateway endpoint ({{lesson:m03-l5}}), not a NAT gateway. Public product images should be served by CloudFront with origin access control ({{lesson:m04-l3}}), so most GETs never reach the bucket.

### Performance and reliability
Use \`aws s3 cp\` or an SDK transfer manager for anything above a few hundred MB, keep SDK retries on, and spread load across prefixes and connections. Large readers fetch byte ranges in parallel. If you use SSE-KMS ({{lesson:m06-l5}}), requests can also call KMS, and KMS quotas then limit your S3 rate unless S3 Bucket Keys are turned on.

### Security
New buckets are private, encrypted with SSE-S3 and covered by Block Public Access ({{lesson:m01-l1}}). Key names appear in logs, URLs, listings and event payloads, so never put personal data such as a phone number or a GSTIN in a key.`,
  deeper: [
    `### How S3 scales a busy prefix
S3 attaches **partitions** to key ranges as traffic grows. A partitioned prefix is one whose keys S3 has given their own partition, and each supports at least 3,500 writes and 11,000 reads per second. Scaling follows sustained traffic, so a brand-new prefix that suddenly receives a high rate sees 503 Slow Down until S3 catches up. AWS's guidance for the highest rates is to keep traffic spread across a stable set of prefixes, for example by starting keys with a character from a hash of the name, so that S3 scales them once and keeps serving them.

### ETags and checksums
For a single-PUT object encrypted with SSE-S3, the ETag is the MD5 of the bytes. For a multipart object it is a hash of the parts' hashes with \`-N\` appended, and with SSE-KMS it is not an MD5 at all. For end-to-end integrity use S3's additional checksums: current SDKs and the CLI send a CRC checksum with every upload, and S3 stores a full-object CRC64NVME checksum that you can request back and compare.

### Distance and acceleration
S3 Transfer Acceleration routes uploads through CloudFront edge locations to the bucket's Region, for an extra per-GB charge. It helps clients far from the Region (a supplier uploading from Europe), not stores in Pune uploading to Mumbai.

### Creating a directory bucket
Directory buckets are not in AWS Emulator, so this command is shown, not run:`,
    { type: 'code', label: 'AWS CLI (real account)', lang: 'bash', code: `aws s3api create-bucket --bucket kl-render-cache--aps1-az1--x-s3 --region ap-south-1 \\
  --create-bucket-configuration 'Location={Type=AvailabilityZone,Name=aps1-az1},Bucket={DataRedundancy=SingleAvailabilityZone,Type=Directory}'`, illustrative: 'AWS Emulator does not implement directory buckets (S3 Express One Zone); this needs a real AWS account.' },
    `Directory buckets differ in the details: listings are not returned in key order, the only delimiter is \`/\`, and storage and requests are priced differently from Standard (see the S3 pricing page). S3 also has **table buckets** for Apache Iceberg tables and **vector buckets** for embeddings; you will meet them in analytics and AI work, not here.`
  ],
  interview: {
    answer: `S3 is a flat key-value store, so I design the key layout first. For KiranaLoop, product images live under stores/<store-id>/products/<product-id>/, which spreads load across many prefixes. Each partitioned prefix supports at least 3,500 writes and 11,000 reads per second, and S3 adds partitions as traffic grows, returning 503 Slow Down while it scales, so clients retry with backoff. Writes are strongly consistent, so a reader sees a new image as soon as the upload returns, but overlapping writers are last-writer-wins, so I use conditional writes where that matters. Anything over about 100 MB goes up as a multipart upload with parts sized to stay under 10,000, big files are read with parallel byte-range GETs, and repeated reads go through CloudFront.`,
    followups: [
      { q: 'When would you use S3 Express One Zone?', a: 'For latency-sensitive, request-heavy data that compute in one AZ reads repeatedly, such as ML training data or intermediate analytics files: single-digit-millisecond access and no prefix limits. It lives in one AZ, so it holds a rebuildable copy, never the system of record.' },
      { q: 'How would you upload a 2 TB file reliably?', a: 'A multipart upload through a transfer manager. Parts must be at least 2 TB ÷ 10,000, about 200 MB, so I would use 256 MiB parts, uploaded in parallel with per-part retries, then completed. A lifecycle rule aborts any upload left incomplete after a few days.' }
    ]
  },
  recall: {
    line: 'One flat key per object; prefixes are filters, not folders; strong read-after-write; at least 3,500 writes and 11,000 reads per second per partitioned prefix; single PUT up to 5 GB, multipart up to 10,000 parts and 48.8 TiB.',
    cards: [
      { front: 'Does S3 treat "/" in a key specially?', back: 'No. The key is one string, a prefix is any leading characters, and the console only draws folders. Renaming a "folder" means copying and deleting every object under it.' },
      { front: 'S3 request rate per partitioned prefix?', back: 'At least 3,500 PUT/COPY/POST/DELETE and 11,000 GET/HEAD per second. S3 scales gradually and returns 503 Slow Down while it does.' },
      { front: 'Multipart upload limits?', back: 'Parts of 5 MiB to 5 GiB (the last may be smaller), 1 to 10,000 parts, objects up to 48.8 TiB. A single PUT is limited to 5 GB.' },
      { front: 'How do you stop two writers overwriting each other in S3?', back: 'Conditional writes: If-None-Match: * to create only if absent, If-Match with the ETag you read to replace only if unchanged. Both fail with 412 otherwise.' }
    ]
  },
  quick: [
    { id: 'm06-l1-q1', type: 'single', stem: `A new batch job writes 9,000 objects per second, all under the new prefix \`exports/2026-12-23/\`. What should you expect at first?`, options: [
      { text: 'Some 503 Slow Down responses while S3 scales the busy prefix; retry with backoff and spread keys across prefixes.', correct: true, why: 'Each partitioned prefix supports at least 3,500 writes per second and S3 adds partitions gradually as sustained traffic grows. Until then some requests get 503 Slow Down.' },
      { text: 'Every request succeeds, because S3 has no request limits.', correct: false, why: 'S3 scales very far, but not instantly: a new, hot prefix starts at the per-partition rate.' },
      { text: 'S3 permanently rejects writes above 3,500 per second per bucket.', correct: false, why: 'The figure is per partitioned prefix, not per bucket, and it is a starting point that S3 raises automatically.' },
      { text: 'Requests are queued and the job runs slower without errors.', correct: false, why: 'S3 does not queue requests for you; it answers 503 Slow Down and expects the client to retry with backoff.' }
    ] },
    { id: 'm06-l1-q2', type: 'multi', stem: 'Which statements about S3 multipart upload are true? (Choose three.)', options: [
      { text: 'Every part except the last must be between 5 MiB and 5 GiB.', correct: true, why: 'That is the part-size rule; the last part may be smaller.' },
      { text: 'An upload can have at most 10,000 parts.', correct: true, why: 'Part numbers run from 1 to 10,000, which with 5 GiB parts gives the 48.8 TiB maximum object size.' },
      { text: 'Parts of an upload that is never completed are stored and billed until it is aborted.', correct: true, why: 'They are invisible to ListObjectsV2 but still occupy storage. Abort them, or let a lifecycle rule do it.' },
      { text: 'Parts must be uploaded in order, one at a time.', correct: false, why: 'Parts can be uploaded in any order and in parallel; CompleteMultipartUpload lists them in order.' },
      { text: 'Multipart upload is needed only for objects larger than 5 TB.', correct: false, why: 'It is required above 5 GB (the single-PUT limit) and recommended from about 100 MB.' }
    ] },
    { id: 'm06-l1-q3', type: 'short', stem: 'What is the largest object you can upload to S3 with a single PUT request?', accept: ['5 GB', '5GB', '5 gigabytes', 're:^5\\s*(gb|gib|gigabytes?)$'], explain: 'A single PUT accepts up to 5 GB. Anything larger must use multipart upload, which allows objects up to 48.8 TiB (50 TB).' }
  ],
  refs: [
    { title: 'Amazon S3 performance best practices (Amazon S3 User Guide)', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance.html' },
    { title: 'Amazon S3 multipart upload limits', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/qfacts.html' },
    { title: 'Amazon S3 data consistency model', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html#ConsistencyModel' }
  ]
}]);
