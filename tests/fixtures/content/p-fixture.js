/* Test fixture (not course content): one small portfolio project with every field the project page shows
   (milestones with items for the two fixture modules, acceptance criteria, stretch goals, what to publish, a
   README template with headings, a table, a code block and a price token, resume bullets with [N]-style blanks
   and a four-level rubric), so tests/browser/projects-ref.spec.mjs is deterministic. The other fixture project
   (p1 in m02-fixture.js) is sparse on purpose. Loaded only by tests/browser/build-fixture.mjs. */
COURSE.addProject({
  id: 'p2', title: 'KiranaLoop Orders (fixture)', modules: ['m01', 'm02'],
  problem: 'Fixture problem: take orders for store `ST-PUN-0042` and **never oversell** stock, even when a payment fails.',
  features: ['An HTTP API with JWT authorisation', 'Idempotency keys on `POST /orders`', 'A dead-letter queue for poison messages'],
  stack: ['Amazon API Gateway', 'AWS Lambda', 'Amazon DynamoDB', 'Amazon SQS'],
  milestones: [
    { module: 'm01', title: 'M1 account', items: ['The budgets `kl-zero-spend` and `kl-monthly` exist', 'The root user has MFA and no access keys'] },
    { module: 'm02', title: 'M2 identity', items: ['The role `kl-app-role` grants only what the API needs', 'The secret `kl/orders/db` is encrypted with `alias/kl-app`', 'IAM Access Analyzer reports no public access'] }
  ],
  acceptance: ['1,000 concurrent orders against 100 units of stock produce exactly 100 confirmed orders', 'A repeated request with the same idempotency key returns the same order', 'A poison message reaches the DLQ and can be redriven'],
  stretch: ['An outbox stream from DynamoDB Streams', 'A provisioned concurrency cost study'],
  publish: ['A README with the access-pattern table', 'The test results and a cost table'],
  bullets: [
    'Built a serverless order API on AWS that handled [N] orders per minute with zero oversells in a [N]-way concurrency test.',
    'Cut p99 latency from [X] ms to [Y] ms at a cost of [Z] per 1,000 orders.'
  ],
  rubric: [
    { criterion: 'Correctness under load', levels: ['Oversells when two clients race', 'Correct for one client at a time', 'Correct in the concurrency test', 'Correct, tested and explained'] },
    { criterion: 'Cost awareness', levels: ['No cost figure', 'A rough guess', 'Cost per 1,000 orders measured', 'Measured, compared and reduced'] },
    { criterion: 'Write-up', levels: ['No README', 'A README without decisions', 'A README with decisions and trade-offs', 'A README a reviewer can deploy from'] }
  ],
  readme: `# KiranaLoop Orders

A serverless order pipeline for neighbourhood kirana stores that never oversells stock.

## Architecture

| Part | Service | Why |
|---|---|---|
| API | Amazon API Gateway | JWT authorisation without servers |
| Queue | Amazon SQS | Consumers fail independently ({{price:sqs.standard.million}}) |

## How to deploy and destroy

\`\`\`bash
# deploy, then always destroy when you finish
cdk deploy --all
cdk destroy --all
\`\`\`

### Results

- Orders per minute: [N]
- Oversells in the concurrency test: 0
`
});
