COURSE.addLessons('m02', [{
  id: 'm02-l6',
  num: '2.6',
  title: 'KMS and envelope encryption',
  minutes: 60,
  label: 'Core',
  prereqs: ['m02-l2'],
  exam: ['1.3'],
  simple: `AWS Key Management Service (KMS) keeps encryption keys inside hardware that never lets the key out. To encrypt real data, you ask KMS for a fresh data key, encrypt your data with it locally, and store the data key only in its encrypted form. Who may use a KMS key is decided by its key policy, so a key is also an access-control point.`,
  analogy: {
    text: `KiranaLoop's head office keeps one master key in a bank's vault that never leaves the vault. For each cash box, the bank hands over a small padlock key, plus the same key sealed in a bank envelope. You lock the box, throw away the loose key, and tape the sealed envelope to the box. To open it later, you take the envelope back to the bank, which checks your identity and opens the envelope for you.`,
    limit: `A bank clerk might open an envelope for the wrong person by mistake; KMS checks the key policy, IAM and the encryption context on every request and logs it in CloudTrail.`
  },
  how: [
    `### Three kinds of keys`,
    { type: 'table', caption: 'KMS key ownership', head: ['Kind', 'Who controls it', 'Visible in your account', 'Typical use'], rows: [
      ['AWS owned keys', 'AWS, across many accounts', 'No', 'Default encryption inside some services, free'],
      ['AWS managed keys (aws/s3, aws/rds …)', 'AWS on your behalf; you cannot edit the key policy', 'Yes, read-only', 'One-click encryption in a service; not shareable across accounts'],
      ['Customer managed keys', 'You: key policy, grants, rotation, deletion', 'Yes', 'Anything that needs control, cross-account sharing or separation of duties; charged per key per month']
    ] },
    `A customer managed key costs {{price:kms.key.month}} (prorated hourly) plus {{price:kms.requests.10k}} for requests beyond the free monthly allowance. That is why KiranaLoop uses one key, \`alias/kl-app\`, for application data, rather than one key per table.

### Key policies: the gate before IAM
Every KMS key has a **key policy** (a resource-based policy), and it is the primary control: **no principal can use a key unless the key policy allows it, directly or by delegating to IAM**. The default key policy contains a statement that allows the account's root principal (\`arn:aws:iam::111122223333:root\`) \`kms:*\`, which means "IAM policies in this account may grant use of this key". Remove that statement and IAM policies alone can no longer grant access, even to administrators, which is how teams lock themselves out of a key.

**Grants** are a second mechanism: a grant gives a principal permission to use a key for specific operations, usually created by AWS services on your behalf (for example EBS creating a grant so EC2 can decrypt a volume) and revoked when no longer needed.

### Envelope encryption
KMS's \`Encrypt\` call accepts at most 4 KB of plaintext, and sending gigabytes to KMS would be slow and costly. Instead:

1. Call **GenerateDataKey** for your KMS key. KMS returns a 256-bit **data key** twice: in plaintext, and encrypted under the KMS key.
2. Encrypt the data locally with the plaintext data key (for example AES-256-GCM).
3. **Discard the plaintext data key** from memory. Store the encrypted data key next to the ciphertext.
4. To decrypt, send the encrypted data key to KMS **Decrypt**; KMS checks permissions and returns the plaintext data key; decrypt locally.

S3, EBS, RDS, DynamoDB and Secrets Manager all do exactly this internally when you choose a KMS key, so you rarely write it yourself; but you must understand it to debug \`kms:Decrypt\` errors and to encrypt application-level data (for example store owners' bank details in a single DynamoDB attribute).`,
    { type: 'diagram', kind: 'sequence', id: 'm02-l6-d1', title: 'Envelope encryption with a KMS key',
      desc: 'The order service asks KMS to generate a data key under alias/kl-app with an encryption context naming the store. KMS returns the plaintext data key and the same key encrypted. The service encrypts the record locally with AES-GCM, discards the plaintext key, and stores the ciphertext with the encrypted data key in DynamoDB. To read, the service sends the encrypted data key and the same encryption context to KMS Decrypt; KMS checks the key policy and IAM, logs the call in CloudTrail and returns the plaintext key, which decrypts the record locally.',
      actors: ['Order service', 'AWS KMS (alias/kl-app)', 'DynamoDB (kl-orders)'],
      steps: [
        { from: 0, to: 1, label: 'GenerateDataKey(context: store=ST-PUN-0042)' },
        { from: 1, to: 0, label: 'plaintext key + encrypted key', style: 'dashed' },
        { note: 'encrypt locally (AES-GCM), then wipe the plaintext key', at: 0 },
        { from: 0, to: 2, label: 'PutItem(ciphertext, encrypted key)' },
        { from: 0, to: 1, label: 'Decrypt(encrypted key, same context)' },
        { from: 1, to: 0, label: 'plaintext key (checked, logged)', style: 'dashed' }
      ] },
    `### Encryption context
An **encryption context** is a set of non-secret key-value pairs (for example \`store=ST-PUN-0042\`, \`table=kl-orders\`) bound to the ciphertext: decryption succeeds only with exactly the same context. It prevents moving ciphertext from one record or tenant to another, it appears in CloudTrail, and key policies can require it (\`kms:EncryptionContext:store\`). Never put secrets in it.

### Rotation, multi-Region keys and deletion
- **Automatic rotation** creates new key material on a schedule (yearly by default for customer managed keys, configurable; on-demand rotation is also available). Old material is kept, so old ciphertext still decrypts; the key ID and ARN stay the same. AWS managed keys rotate automatically.
- **Multi-Region keys** share the same key ID and material across Regions, so data encrypted in Mumbai can be decrypted in Hyderabad without a cross-Region call: useful for DR (Module 13).
- **Deletion** is scheduled with a waiting period of 7 to 30 days. Deleting a key makes everything encrypted with it unrecoverable, so first *disable* the key and watch CloudTrail for use. The lab schedules deletion with the 7-day minimum.`
  ],
  examples: [
    {
      title: 'Create the key, then encrypt and decrypt with an encryption context',
      intro: `Against AWS Emulator, which implements KMS. Watch what happens when the context does not match.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `KEY_ID=$(aws kms create-key --description "KiranaLoop application data" \\
  --tags TagKey=project,TagValue=kiranaloop --query KeyMetadata.KeyId --output text)
aws kms create-alias --alias-name alias/kl-app --target-key-id "$KEY_ID"
printf 'UPI ID: kirana42@upi' > secret.txt
aws kms encrypt --key-id alias/kl-app --plaintext fileb://secret.txt \\
  --encryption-context store=ST-PUN-0042 --query CiphertextBlob --output text | base64 -d > secret.enc
ls -l secret.enc | awk '{print "ciphertext bytes:", $5}'
aws kms decrypt --ciphertext-blob fileb://secret.enc --encryption-context store=ST-PUN-0042 \\
  --query Plaintext --output text | base64 -d; echo
aws kms decrypt --ciphertext-blob fileb://secret.enc --encryption-context store=ST-HYD-0099 \\
  --query Plaintext --output text`, run: { id: 'm02-l6-context', env: 'emulator', transcript: true, expectExit: 'nonzero' } }
      ],
      after: `The same ciphertext decrypts only with the original context; with another store's context KMS refuses (InvalidCiphertextException). In real AWS that failed call is logged in CloudTrail with the context, which is useful evidence in a security review.`
    },
    {
      title: 'Envelope encryption in Java 25',
      intro: `The pattern services use internally, written out with the AWS SDK for Java 2.x and the JDK's AES-GCM: one KMS call per record, the bulk encryption done locally. Runs against AWS Emulator.`,
      tabs: [
        { label: 'Envelope.java', lang: 'java', code: `import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Map;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import software.amazon.awssdk.core.SdkBytes;
import software.amazon.awssdk.services.kms.KmsClient;
import software.amazon.awssdk.services.kms.model.DataKeySpec;

public class Envelope {
  public static void main(String[] args) throws Exception {
    try (KmsClient kms = KmsClient.create()) {
      String keyId = kms.createKey(r -> r.description("kl-app demo")).keyMetadata().keyId();
      Map<String, String> context = Map.of("store", "ST-PUN-0042", "table", "kl-orders");

      // 1. Ask KMS for a data key: plaintext + encrypted copy.
      var dk = kms.generateDataKey(r -> r.keyId(keyId).keySpec(DataKeySpec.AES_256).encryptionContext(context));
      byte[] plainKey = dk.plaintext().asByteArray();
      byte[] encryptedKey = dk.ciphertextBlob().asByteArray();

      // 2. Encrypt the record locally with AES-256-GCM.
      byte[] iv = new byte[12];
      new SecureRandom().nextBytes(iv);
      Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
      aes.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(plainKey, "AES"), new GCMParameterSpec(128, iv));
      byte[] record = "{\\"bankAccount\\":\\"XXXXXX4321\\",\\"ifsc\\":\\"SBIN0000456\\"}".getBytes(StandardCharsets.UTF_8);
      byte[] ciphertext = aes.doFinal(record);

      // 3. Wipe the plaintext key; store only ciphertext + encrypted key + iv.
      Arrays.fill(plainKey, (byte) 0);
      System.out.printf("stored: %d bytes ciphertext, %d bytes encrypted data key%n", ciphertext.length, encryptedKey.length);

      // 4. Later: KMS decrypts the data key (same context), then decrypt locally.
      byte[] key2 = kms.decrypt(r -> r.ciphertextBlob(SdkBytes.fromByteArray(encryptedKey)).encryptionContext(context))
          .plaintext().asByteArray();
      aes.init(Cipher.DECRYPT_MODE, new SecretKeySpec(key2, "AES"), new GCMParameterSpec(128, iv));
      System.out.println("decrypted: " + new String(aes.doFinal(ciphertext), StandardCharsets.UTF_8));
    }
  }
}`, run: { id: 'm02-l6-envelope', env: 'java', emulator: true } }
      ],
      after: `One KMS request to create the data key and one to decrypt it, however large the record. Production code usually reuses a data key for a short time or uses the AWS Encryption SDK, which implements this pattern (with key caching and a standard message format) so you do not hand-roll cryptography.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `An administrator removes the statement that allows \`arn:aws:iam::111122223333:root\` from a key policy, leaving only a statement for the role kl-app-role. Can another administrator in the same account, with AdministratorAccess, decrypt with the key?`, options: [
      { text: 'No: IAM policies grant key use only if the key policy delegates to the account; now only kl-app-role is allowed', correct: true, why: 'The key policy is the primary control. Without the account statement, IAM permissions alone do not work.' },
      { text: 'Yes: AdministratorAccess includes kms:*', correct: false, why: 'kms:* in IAM matters only when the key policy allows IAM to grant access.' },
      { text: 'Yes, but only for 7 days', correct: false, why: 'Nothing time-limited is involved.' }
    ] },
    { type: 'order', prompt: `Put the envelope encryption steps in order.`, items: ['GenerateDataKey: receive a plaintext and an encrypted data key', 'Encrypt the data locally with the plaintext data key', 'Discard the plaintext data key from memory', 'Store the ciphertext with the encrypted data key', 'To read: Decrypt the encrypted data key with KMS, then decrypt the data locally'], explain: 'Only the small data key travels to KMS; the bulk data never does, and the plaintext key never rests on disk.' },
    { type: 'mcq', multi: true, prompt: `Which are good uses of an encryption context in KiranaLoop? Choose all that apply.`, options: [
      { text: 'store=ST-PUN-0042 on each store\'s encrypted bank details', correct: true, why: 'Ciphertext cannot be swapped between stores and the store appears in CloudTrail.' },
      { text: 'table=kl-orders to bind ciphertext to the table', correct: true, why: 'Non-secret metadata that limits where the ciphertext is valid.' },
      { text: 'The store owner\'s UPI PIN', correct: false, why: 'Encryption context is logged in plaintext in CloudTrail; never put secrets in it.' }
    ] }
  ],
  mistakes: [
    { mistake: `Using an AWS managed key (aws/s3) and then trying to share the data with another account.`, fix: `AWS managed key policies cannot be edited, so they cannot allow other accounts. Use a customer managed key for anything shared.` },
    { mistake: `Removing the account root statement from a key policy.`, fix: `Keep the statement that delegates to the account unless you have a deliberate separation-of-duties design, and always keep a key administrator principal; otherwise you can lock everyone out.` },
    { mistake: `Calling KMS Encrypt on large payloads.`, fix: `Encrypt is limited to 4 KB; use GenerateDataKey and encrypt locally (envelope encryption), or the AWS Encryption SDK.` },
    { mistake: `Deleting a key to save {{price:kms.key.month}} without checking what uses it.`, fix: `Disable it first, watch CloudTrail for Decrypt calls during the waiting period, and only then let the scheduled deletion complete.` },
    { mistake: `Debugging an S3 AccessDenied only in IAM when the bucket uses SSE-KMS.`, fix: `The caller also needs kms:Decrypt (and kms:GenerateDataKey for uploads) via the key policy or IAM; check the key policy.` }
  ],
  production: [
    `Teams separate **key administrators** (manage the key, cannot use it) from **key users** (encrypt and decrypt, cannot change the policy) in the key policy, and keep keys in code. A common rule is one customer managed key per application and data classification, not per resource, to balance blast radius against cost and operational load. Keys used across accounts list exact principals and conditions such as \`kms:ViaService\` (only through S3 in ap-south-1) and \`kms:CallerAccount\`.

Cost appears in two places: the monthly key charge and requests. A busy service that calls KMS on every read can generate millions of requests; S3 **bucket keys** (Module 6) and data-key caching cut that dramatically. Monitoring watches CloudTrail for \`Decrypt\` failures and for \`ScheduleKeyDeletion\`, which should page a human.`
  ],
  deeper: [
    `### Key material origins and custom key stores
By default KMS generates key material in its own FIPS-validated HSMs. You can also **import** your own material (and control its expiry), or use a **custom key store** backed by AWS CloudHSM or an external key manager (XKS) when regulations require keys outside KMS. Each adds operational responsibility and is rarely needed for a company like KiranaLoop.

### Asymmetric and HMAC keys
KMS also offers asymmetric keys (RSA and elliptic-curve) for signing and for encryption where the public key is shared, and HMAC keys for message authentication codes. KiranaLoop could sign invoices with an ECC key so stores can verify them with the public key, without ever exposing the private key.

### kms:ViaService and grants in practice
\`kms:ViaService\` restricts a key to use through a particular service in a particular Region (\`s3.ap-south-1.amazonaws.com\`), so a principal allowed to read S3 objects cannot call KMS directly with the same key. Services such as EBS and RDS create **grants** when you attach an encrypted volume or create an encrypted database; listing grants (\`aws kms list-grants\`) shows which service is using a key right now.`
  ],
  interview: {
    answer: `KMS keys never leave KMS's hardware, so for real data I use envelope encryption: GenerateDataKey returns a plaintext data key and an encrypted copy; I encrypt locally, discard the plaintext key and store the encrypted one with the data. Decrypting means sending the encrypted data key back to KMS, which checks permissions and logs the call. The key policy is the first gate: unless it allows a principal, directly or by delegating to the account so IAM can grant, nobody can use the key. I use customer managed keys when I need control or cross-account access, an encryption context to bind ciphertext to its record, automatic rotation, and a disable-then-delete process.`,
    followups: [
      { q: 'How would an application in account A read a KMS-encrypted object in account B?', a: 'B\'s bucket policy allows A\'s role to GetObject; B\'s key policy allows A\'s role kms:Decrypt (often with kms:ViaService for S3); and A\'s role has an identity policy allowing s3:GetObject on the bucket and kms:Decrypt on the key ARN.' },
      { q: 'Does rotating a key break old ciphertext?', a: 'No. Rotation adds new key material but keeps the old, and the ciphertext records which material encrypted it, so old data still decrypts with the same key ID.' }
    ]
  },
  recall: {
    line: 'Key policy first; envelope encryption for data; encryption context binds ciphertext; rotate, and disable before deleting.',
    cards: [
      { front: 'What does the default key policy\'s account statement do?', back: 'It allows the account root principal kms:*, which lets IAM policies in the account grant use of the key.' },
      { front: 'What does GenerateDataKey return?', back: 'A data key in plaintext (use, then wipe) and the same key encrypted under the KMS key (store with the data).' },
      { front: 'Can you share data encrypted with aws/s3 across accounts?', back: 'No: AWS managed key policies cannot be edited. Use a customer managed key.' },
      { front: 'KMS key deletion waiting period', back: '7 to 30 days; disable first and watch CloudTrail for use.' }
    ]
  },
  quick: [
    { id: 'm02-l6-q1', type: 'single', stem: 'Why use envelope encryption instead of calling KMS Encrypt on each invoice PDF?', options: [
      { text: 'Encrypt accepts at most 4 KB, and local encryption with a data key avoids sending bulk data to KMS', correct: true, why: 'KMS encrypts the small data key; the PDF is encrypted locally.' },
      { text: 'KMS Encrypt is not available in ap-south-1', correct: false, why: 'KMS is available in every Region.' },
      { text: 'Envelope encryption does not need permissions', correct: false, why: 'Decrypting the data key still needs kms:Decrypt.' }
    ] },
    { id: 'm02-l6-q2', type: 'multi', stem: 'Which statements about customer managed keys are true? Choose two.', options: [
      { text: 'They have a monthly charge per key plus request charges', correct: true, why: 'See the KMS pricing ids in the facts.' },
      { text: 'Their key policies can allow principals in other accounts', correct: true, why: 'That is how cross-account encrypted sharing works.' },
      { text: 'Deleting one takes effect immediately', correct: false, why: 'Deletion is scheduled after 7 to 30 days.' },
      { text: 'Rotation changes the key ARN', correct: false, why: 'Rotation keeps the key ID and ARN.' }
    ] },
    { id: 'm02-l6-q3', type: 'short', stem: 'Which condition key restricts a KMS key to use through one AWS service in one Region?', accept: ['kms:ViaService', 'kms:viaservice'], explain: 'kms:ViaService (for example s3.ap-south-1.amazonaws.com) stops principals calling KMS directly with that key.' }
  ],
  refs: [
    { title: 'AWS KMS concepts (keys, data keys, encryption context)', url: 'https://docs.aws.amazon.com/kms/latest/developerguide/concepts.html' },
    { title: 'Key policies in AWS KMS', url: 'https://docs.aws.amazon.com/kms/latest/developerguide/key-policies.html' },
    { title: 'Rotate AWS KMS keys', url: 'https://docs.aws.amazon.com/kms/latest/developerguide/rotate-keys.html' }
  ]
}]);
