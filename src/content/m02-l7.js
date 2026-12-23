COURSE.addLessons('m02', [{
  id: 'm02-l7',
  num: '2.7',
  title: 'Secrets Manager and Parameter Store',
  minutes: 60,
  label: 'Core',
  prereqs: ['m02-l6'],
  exam: ['1.2', '1.3'],
  simple: `Passwords, API keys and connection strings do not belong in code, templates or environment variables that end up in logs. AWS Secrets Manager stores them encrypted, controls who can read them with IAM, and can rotate them automatically. Systems Manager Parameter Store holds configuration, including encrypted values, and is cheaper for things that do not need rotation.`,
  analogy: {
    text: `KiranaLoop's office keeps the payment gateway's merchant password in a locked key cabinet with a sign-out register, not on a sticky note on the monitor. The cabinet changes the lock on a schedule and tells the two people who need it. The notice board in the corridor (Parameter Store) holds the opening hours and the support phone number, and a few sealed envelopes for less sensitive items.`,
    limit: `A key cabinet cannot stop someone photographing the password once they sign it out; an application that reads a secret can still leak it in a log line, so access control has to be paired with careful code.`
  },
  how: [
    `### Where secrets leak
Secrets leak through **source control** (a password in \`application.properties\` committed once lives in Git history forever), **infrastructure templates** (a CloudFormation parameter default or a CDK string becomes plain text in the template and stack events), **environment variables** that get printed in crash dumps, debug logs or the Lambda console, **container images**, and **chat or tickets**. The fix is always the same: keep the secret in a store, give the workload permission to read it at run time, and keep it out of anything that is logged or versioned.

### AWS Secrets Manager
A **secret** is a value (usually JSON, such as \`{"username":"kl_app","password":"…","host":"…"}\`) stored encrypted with a KMS key (\`aws/secretsmanager\` by default, or a customer managed key such as \`alias/kl-app\` when you need cross-account access or tighter control). Key features:

- **IAM and resource policies**: \`secretsmanager:GetSecretValue\` on the secret's ARN; a resource policy on the secret can allow another account (and that account then also needs \`kms:Decrypt\` on a customer managed key, since AWS managed keys cannot be shared).
- **Versions and staging labels**: \`AWSCURRENT\`, \`AWSPREVIOUS\` and \`AWSPENDING\` let rotation swap credentials without downtime.
- **Rotation**: a Lambda function (AWS provides templates for RDS, Aurora, Redshift and others, and RDS can manage the master password's secret itself) creates a new password, sets it in the database, tests it, then moves \`AWSCURRENT\`. Rotation schedules can be as frequent as every four hours.
- **Cost**: {{price:secrets.secret.month}} per secret (prorated) plus {{price:secrets.api.10k}}. That is why you **cache** secrets in the application instead of calling GetSecretValue on every request.

### Parameter Store
**AWS Systems Manager Parameter Store** holds hierarchical parameters (\`/kiranaloop/prod/orders/max-batch\`) as String, StringList or **SecureString** (encrypted with KMS). Standard parameters (up to 4 KB, up to 10,000 per Region) have no storage charge; advanced parameters (up to 8 KB, policies such as expiry) are charged per parameter-month. It has no built-in rotation.`,
    { type: 'table', caption: 'Which store?', head: ['Need', 'Secrets Manager', 'Parameter Store'], rows: [
      ['Database credentials with automatic rotation', 'Yes: built-in rotation', 'No rotation'],
      ['Cross-account access to the value', 'Resource policy on the secret (+ customer managed KMS key)', 'Advanced parameters can be shared with AWS RAM; standard ones cannot'],
      ['Feature flags, URLs, limits, non-secret config', 'Overkill', 'Yes: String parameters'],
      ['Low-sensitivity secrets without rotation', 'Works, but costs per secret', 'SecureString'],
      ['Cost model', 'Per secret per month + API calls', 'Standard: free storage; advanced: per parameter']
    ] },
    { type: 'diagram', kind: 'sequence', id: 'm02-l7-d1', title: 'Rotating the orders database password without downtime',
      desc: 'Secrets Manager triggers the rotation function on schedule. The function creates a new password and stores it as the AWSPENDING version; sets that password on the database; tests a login with it; then finishes by moving the AWSCURRENT label to the new version, leaving the old one as AWSPREVIOUS. Application instances that cache the secret pick up the new value when their cache expires or after a login failure triggers a refresh.',
      actors: ['Secrets Manager', 'Rotation Lambda', 'RDS PostgreSQL', 'Order service (cache)'],
      steps: [
        { from: 0, to: 1, label: 'createSecret step: new password as AWSPENDING' },
        { from: 1, to: 2, label: 'setSecret: ALTER USER kl_app PASSWORD …' },
        { from: 1, to: 2, label: 'testSecret: log in with AWSPENDING' },
        { from: 1, to: 0, label: 'finishSecret: AWSCURRENT → new version', style: 'dashed' },
        { from: 3, to: 0, label: 'cache expires → GetSecretValue (AWSCURRENT)' }
      ] }
  ],
  examples: [
    {
      title: 'Store the orders database credentials and read them back',
      intro: `Against AWS Emulator. The secret is JSON; the second command shows the metadata (no value), the third reads the value as the application would.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `aws secretsmanager create-secret --name kl/orders/db \\
  --description "KiranaLoop orders database credentials" \\
  --secret-string '{"username":"kl_app","password":"Demo-only-1234","host":"kl-orders.example.internal","port":5432}' \\
  --tags Key=project,Value=kiranaloop --query '[Name,VersionId]' --output text
aws secretsmanager describe-secret --secret-id kl/orders/db \\
  --query '{Name:Name,Rotation:RotationEnabled,Versions:VersionIdsToStages}'
aws secretsmanager get-secret-value --secret-id kl/orders/db --query SecretString --output text \\
  | python3 -c 'import json,sys; s=json.load(sys.stdin); print("user:", s["username"], "| host:", s["host"], "| password length:", len(s["password"]))'`, run: { id: 'm02-l7-secret', env: 'emulator', transcript: true, normalize: [['[0-9a-f-]{36}', '<version>']] } }
      ],
      after: `Notice the last command never prints the password itself, only its length: the same discipline your application logs need.`
    },
    {
      title: 'A small cached secret reader in Java',
      intro: `Calling GetSecretValue on every request costs money and adds latency. This reader keeps the value for five minutes and refreshes it when it expires (or when a login fails, which is how you survive rotation). It runs against AWS Emulator; in production prefer AWS's caching client or Powertools for AWS Lambda's parameters utility, which implement the same idea.`,
      tabs: [
        { label: 'SecretCache.java', lang: 'java', code: `import java.time.Duration;
import java.time.Instant;
import software.amazon.awssdk.services.secretsmanager.SecretsManagerClient;

public class SecretCache {
  private final SecretsManagerClient client;
  private final String secretId;
  private final Duration ttl;
  private String value;
  private Instant fetchedAt = Instant.EPOCH;
  private int fetches;

  SecretCache(SecretsManagerClient client, String secretId, Duration ttl) {
    this.client = client; this.secretId = secretId; this.ttl = ttl;
  }

  synchronized String get() {
    if (value == null || Instant.now().isAfter(fetchedAt.plus(ttl))) refresh();
    return value;
  }

  synchronized void refresh() {          // also call this after an authentication failure
    value = client.getSecretValue(r -> r.secretId(secretId)).secretString();
    fetchedAt = Instant.now();
    fetches++;
  }

  public static void main(String[] args) {
    try (SecretsManagerClient sm = SecretsManagerClient.create()) {
      sm.createSecret(r -> r.name("kl/orders/db-java-demo").secretString("{\\"password\\":\\"Demo-only-1234\\"}"));
      SecretCache cache = new SecretCache(sm, "kl/orders/db-java-demo", Duration.ofMinutes(5));
      for (int i = 0; i < 1000; i++) cache.get();     // 1,000 requests from the order service
      System.out.println("requests served: 1000, calls to Secrets Manager: " + cache.fetches);
      sm.putSecretValue(r -> r.secretId("kl/orders/db-java-demo").secretString("{\\"password\\":\\"Rotated-5678\\"}"));
      cache.refresh();                                 // e.g. after the database rejected the old password
      System.out.println("after rotation, calls: " + cache.fetches + ", secret JSON now " + cache.get().length() + " characters");
    }
  }
}`, run: { id: 'm02-l7-cache', env: 'java', emulator: true } }
      ],
      after: `A thousand requests cost one API call instead of a thousand. The refresh-on-failure path is what keeps the service healthy when rotation changes the password between cache refreshes.`
    },
    {
      title: 'Configuration in Parameter Store, secrets as SecureString',
      intro: `Hierarchical names make it easy to load everything for one service and environment with one call.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `aws ssm put-parameter --name /kiranaloop/dev/orders/max-batch --type String --value 25 --output text
aws ssm put-parameter --name /kiranaloop/dev/orders/upi-sandbox-key --type SecureString --value 'sbx-demo-key' --output text
aws ssm get-parameters-by-path --path /kiranaloop/dev/orders --with-decryption \\
  --query 'Parameters[].[Name,Type]' --output text`, run: { id: 'm02-l7-ssm', env: 'emulator', transcript: true } }
      ],
      after: `The SecureString is stored encrypted and returned decrypted only with \`--with-decryption\` and kms:Decrypt permission; the String needs no key at all.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `A teammate passes the database password to a Lambda function as an environment variable set from a CDK string literal. Where can the password end up?`, options: [
      { text: 'In the synthesized CloudFormation template, in Git history, in the Lambda console and in any log that prints the environment', correct: true, why: 'Literal values become part of the template and the function configuration; anyone with read access to them sees the password.' },
      { text: 'Nowhere: Lambda encrypts environment variables, so it is safe', correct: false, why: 'Encryption at rest does not stop the value appearing in templates, consoles and logs.' },
      { text: 'Only in the function\'s memory', correct: false, why: 'The template and configuration hold the value too.' }
    ] },
    { type: 'mcq', prompt: `KiranaLoop needs: (a) the orders database password, rotated monthly; (b) the maximum order batch size; (c) the payment sandbox API key, never rotated. Which mapping is best?`, options: [
      { text: '(a) Secrets Manager with rotation, (b) Parameter Store String, (c) Parameter Store SecureString', correct: true, why: 'Rotation needs Secrets Manager; plain config fits a String; a non-rotated secret can be a cheaper SecureString.' },
      { text: 'All three in Secrets Manager', correct: false, why: 'It works but pays per secret for values that need no rotation, including plain config.' },
      { text: 'All three as Lambda environment variables', correct: false, why: 'Secrets in environment variables leak into templates and logs.' }
    ] },
    { type: 'open', prompt: `An analytics job in account B must read the secret kl/orders/db in account A (encrypted with alias/kl-app). List every permission needed, on which side.`, checklist: ['A: a resource policy on the secret allowing B\'s role secretsmanager:GetSecretValue', 'A: the key policy of alias/kl-app allowing B\'s role kms:Decrypt (often with kms:ViaService for Secrets Manager)', 'B: the role\'s identity policy allowing GetSecretValue on the secret ARN and kms:Decrypt on the key ARN', 'Notes that an AWS managed key (aws/secretsmanager) would make this impossible'],
      model: `Account A: a secret resource policy that allows B's role GetSecretValue; a key policy statement on alias/kl-app that allows B's role kms:Decrypt (with kms:ViaService = secretsmanager.ap-south-1.amazonaws.com). Account B: the role's identity policy allows secretsmanager:GetSecretValue on the secret's ARN and kms:Decrypt on the key's ARN. With the default aws/secretsmanager key this cannot work, because AWS managed key policies cannot be edited.` }
  ],
  mistakes: [
    { mistake: `Committing secrets in configuration files "temporarily".`, fix: `Rotate the secret immediately, remove it from history if you must, and add secret scanning to pull requests. Read secrets from Secrets Manager at run time.` },
    { mistake: `Calling GetSecretValue on every request.`, fix: `Cache with a TTL and refresh on authentication failure; it cuts cost and latency and survives rotation.` },
    { mistake: `Enabling rotation without making the application reload credentials.`, fix: `Use a cache that refreshes on login failure, and test a rotation in a non-production environment before relying on it.` },
    { mistake: `Sharing a secret across accounts while it is encrypted with the default aws/secretsmanager key.`, fix: `Re-encrypt it with a customer managed key whose key policy allows the other account.` },
    { mistake: `Logging the full configuration object at start-up.`, fix: `Log names and versions of secrets, never values; mask fields such as password and token in your logging library.` }
  ],
  production: [
    `In production, database credentials come from Secrets Manager with rotation (or RDS-managed master passwords, or IAM database authentication, which avoids passwords entirely, Module 7). ECS can inject secrets into containers as environment variables at start (fetched by the task execution role, never stored in the task definition), and Lambda functions use a caching layer such as Powertools' parameters utility or the AWS Parameters and Secrets Lambda Extension.

Cost and limits shape design: hundreds of tiny secrets can cost more than the database they protect, so group related values into one JSON secret per service and environment. Security teams alarm on \`GetSecretValue\` from unexpected principals and on \`DeleteSecret\`, and secrets scheduled for deletion keep a recovery window (7 to 30 days) so a mistake can be undone.`
  ],
  deeper: [
    `### Rotation strategies
**Single user** rotation changes the password of one database user in place: simple, with a short window where connections using the old password fail and must refresh. **Alternating users** rotation keeps two users (kl_app and kl_app_clone) and switches between them, so the old credentials stay valid until the next rotation: no failed logins, but two users to manage.

### Secrets in containers and CI
For ECS, reference the secret ARN in the task definition's \`secrets\` section; ECS fetches it at task start with the execution role. For GitHub Actions, prefer OIDC to AWS and let the job read what it needs from Secrets Manager, rather than storing secrets in GitHub.

### Parameter Store details worth knowing
Parameters keep a version history (and labels); \`GetParametersByPath\` is the efficient way to load a configuration tree; public parameters published by AWS (for example the latest Amazon Linux 2023 AMI ID under \`/aws/service/ami-amazon-linux-latest/\`) are used in Module 5.`
  ],
  interview: {
    answer: `Secrets never go into code, templates or plain environment variables, because those end up in Git history, consoles and logs. For credentials that need rotation, like the orders database password, I use Secrets Manager: encrypted with a KMS key, read at run time with GetSecretValue under least-privilege IAM, rotated by a Lambda function using staging labels so there is no downtime. The application caches the value with a TTL and refreshes on an authentication failure. For configuration and low-risk secrets that do not rotate, Parameter Store String and SecureString parameters are cheaper. For cross-account access, the secret needs a resource policy and a customer managed key.`,
    followups: [
      { q: 'How does rotation avoid downtime?', a: 'Rotation creates the new version as AWSPENDING, sets and tests it, then moves the AWSCURRENT label; clients that cache refresh on expiry or on a failed login. Alternating-users rotation avoids even brief failures.' },
      { q: 'Why not use Lambda environment variables for secrets?', a: 'Their values are visible in the function configuration and templates and can leak into logs; fetch from Secrets Manager or Parameter Store at run time instead.' }
    ]
  },
  recall: {
    line: 'Secrets in Secrets Manager (rotation) or SecureString (no rotation); read at run time, cache with TTL, never log values.',
    cards: [
      { front: 'Secrets Manager staging labels', back: 'AWSCURRENT (in use), AWSPENDING (being rotated in), AWSPREVIOUS (the last version).' },
      { front: 'When choose Parameter Store over Secrets Manager?', back: 'Configuration and secrets that need no rotation or cross-account sharing; standard parameters have no storage charge.' },
      { front: 'Cross-account secret access needs…', back: 'A resource policy on the secret, a customer managed KMS key whose policy allows the other account, and identity policies in that account.' }
    ]
  },
  quick: [
    { id: 'm02-l7-q1', type: 'single', stem: 'Which is the safest way for the order service on Lambda to get the database password?', options: [
      { text: 'Read it from Secrets Manager at run time with the execution role and cache it with a TTL', correct: true, why: 'Least privilege, no plain text in templates, low cost and latency.' },
      { text: 'Set it as an environment variable in the CDK code', correct: false, why: 'It becomes plain text in the template and configuration.' },
      { text: 'Hard-code it in the JAR', correct: false, why: 'It ends up in source control and every artefact copy.' }
    ] },
    { id: 'm02-l7-q2', type: 'multi', stem: 'Which are true about Secrets Manager rotation? Choose two.', options: [
      { text: 'A Lambda function performs the rotation steps', correct: true, why: 'createSecret, setSecret, testSecret, finishSecret.' },
      { text: 'Staging labels move AWSCURRENT to the new version at the end', correct: true, why: 'That is the switch-over moment.' },
      { text: 'Parameter Store SecureString rotates the same way', correct: false, why: 'Parameter Store has no built-in rotation.' },
      { text: 'Rotation makes caching unnecessary', correct: false, why: 'Caching is still needed for cost and latency; refresh on failure handles rotation.' }
    ] },
    { id: 'm02-l7-q3', type: 'short', stem: 'Which Parameter Store type stores a value encrypted with KMS?', accept: ['SecureString'], explain: 'SecureString parameters are encrypted with a KMS key and returned in plaintext only with --with-decryption and kms:Decrypt permission.' }
  ],
  refs: [
    { title: 'What is AWS Secrets Manager?', url: 'https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html' },
    { title: 'Rotate AWS Secrets Manager secrets', url: 'https://docs.aws.amazon.com/secretsmanager/latest/userguide/rotating-secrets.html' },
    { title: 'AWS Systems Manager Parameter Store', url: 'https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html' }
  ]
}]);
