/* SAA-C03 domain drills (writer task saad): 40 original questions, saad-1-01 to saad-4-10, set 'drill',
   10 per domain, for focused practice after a weak domain shows up. Each drill is shorter than an exam
   question (a scenario of two to four sentences) and tests one decision rule, stated in `explain` so that
   it can be reused. Every task statement is covered at least twice; one or two multiple-response questions
   per domain. Scenarios were checked against practice exam 1 (s-saa-tasks-exam1.js) and the first half of
   practice exam 2 (s-saa-exam2a.js); s-saa-exam2b.js did not exist yet when the drills were finished.
   Facts checked on official pages on 27 December 2026; sources in research/modules/saad.md. */

COURSE.addSaa([
  // ---------------------------------------------------------------- Domain 1: Design Secure Architectures
  { id: 'saad-1-01', set: 'drill', domain: 1, task: '1.1', type: 'single',
    stem: `A Hyderabad fintech's organisation in AWS Organizations has an SCP on the root that denies \`cloudtrail:StopLogging\` and \`cloudtrail:DeleteTrail\`. Its nightly reconciliation job still runs in the management account, and last week a bug in the job's script stopped the trail there without any error. The security team wants the rule to hold for every workload, with the LEAST operational overhead. Which solution meets these requirements?`,
    keywords: ['for every workload', 'LEAST operational overhead'],
    options: [
      { text: `Move the reconciliation job into a member account, and keep only billing and organisation administration in the management account.`, correct: true,
        why: `SCPs restrict only member accounts. Nothing an SCP says applies to users or roles in the management account, so the fix is to keep workloads out of it, which AWS recommends anyway.` },
      { text: `Attach the same SCP directly to the management account as well as to the root.`, correct: false,
        why: `Wherever an SCP is attached, it has no effect on the management account's users and roles, so the job could still stop the trail.` },
      { text: `Attach a resource control policy (RCP) to the root that denies the two actions.`, correct: false,
        why: `RCPs do not apply to resources in the management account either, so the trail there would stay unprotected.` },
      { text: `Attach a permissions boundary that denies the two actions to the job's IAM role.`, correct: false,
        why: `A boundary protects only the roles it is attached to, and an administrator of the management account can remove it. Every new role would need the same care, which is the opposite of least overhead.` }
    ],
    explain: `Decision rule: SCPs and RCPs never restrict the management account, whatever they say and wherever they are attached. Keep the management account for billing, AWS Organizations and identity administration, run every workload in member accounts, and the guardrails then cover all of them.`,
    lessons: ['m13-l3', 'm02-l2'] },

  { id: 'saad-1-02', set: 'drill', domain: 1, task: '1.1', type: 'multi', pick: 2,
    stem: `KiranaLoop's analysts work in the \`kl-analytics\` account through the IAM role \`kl-analyst\`. In the \`kl-prod\` account, the role \`kl-orders-reader\` has a permission policy that allows reads on the DynamoDB table \`kl-orders\`, and its trust policy trusts only the \`kl-dev\` account. Analysts who call \`sts:AssumeRole\` for \`kl-orders-reader\` get AccessDenied. Which TWO changes give the analysts read access to the table with the LEAST privilege?`,
    keywords: ['get AccessDenied', 'LEAST privilege'],
    options: [
      { text: `In \`kl-prod\`, add the ARN of the \`kl-analyst\` role as a principal in the trust policy of \`kl-orders-reader\`.`, correct: true,
        why: `The trust policy is the role's resource-based policy. STS issues credentials only if it names the caller or the caller's account, and today it names only \`kl-dev\`.` },
      { text: `In \`kl-analytics\`, allow \`sts:AssumeRole\` on the ARN of \`kl-orders-reader\` in the identity policy of \`kl-analyst\`.`, correct: true,
        why: `Across accounts both sides must agree: the caller's own account must also allow the \`sts:AssumeRole\` call in an identity policy.` },
      { text: `Allow \`dynamodb:GetItem\` and \`dynamodb:Query\` on \`kl-orders\` in the identity policy of \`kl-analyst\`.`, correct: false,
        why: `The failing call is \`AssumeRole\`. After assuming the role, an analyst uses the role's permissions, which already allow the reads; table permissions on \`kl-analyst\` fix nothing.` },
      { text: `Add an \`sts:ExternalId\` condition to the trust policy of \`kl-orders-reader\`.`, correct: false,
        why: `An external ID protects a role that a third party assumes on behalf of many customers (the confused deputy). It adds a condition; it does not make \`kl-analytics\` a trusted principal.` },
      { text: `Attach an SCP to the \`kl-analytics\` account that allows \`sts:AssumeRole\`.`, correct: false,
        why: `SCPs only cap permissions; they never grant them.` },
      { text: `Attach the \`AmazonDynamoDBReadOnlyAccess\` managed policy to \`kl-orders-reader\`.`, correct: false,
        why: `The role can already read the table. The managed policy would let it read every table in \`kl-prod\`, which breaks least privilege, and the trust policy would still reject the analysts.` }
    ],
    explain: `Decision rule: a cross-account role needs two yeses. The role's trust policy in the resource account must name the caller, and the caller's identity policy in its own account must allow \`sts:AssumeRole\` on the role's ARN. While a principal uses the role it has only the role's permissions, so the table permissions belong on the role.`,
    lessons: ['m02-l3', 'm02-l2'] },

  { id: 'saad-1-03', set: 'drill', domain: 1, task: '1.1', type: 'single',
    stem: `A Pune logistics company's member account has the default \`FullAWSAccess\` SCP plus an SCP that denies \`dynamodb:DeleteTable\`. The role \`route-reports\` has an identity policy that allows \`dynamodb:*\` on the table \`shipments\`, and a permissions boundary that allows only \`dynamodb:GetItem\`, \`dynamodb:Query\`, \`dynamodb:Scan\` and \`dynamodb:DeleteTable\` on all resources. Which DynamoDB actions on \`shipments\` can the role perform?`,
    keywords: ['permissions boundary that allows only', 'can the role perform'],
    options: [
      { text: `\`GetItem\`, \`Query\` and \`Scan\`, and nothing else.`, correct: true,
        why: `A request needs an allow from the identity policy, the boundary and the SCPs, and no explicit deny anywhere. Only these three actions pass all of them; \`DeleteTable\` passes the identity policy and the boundary but meets the SCP's explicit deny.` },
      { text: `Every DynamoDB action except \`DeleteTable\`.`, correct: false,
        why: `The boundary is a ceiling. \`PutItem\`, \`UpdateItem\` and the rest are allowed by the identity policy but not by the boundary, so they are implicitly denied.` },
      { text: `\`GetItem\`, \`Query\`, \`Scan\` and \`DeleteTable\`.`, correct: false,
        why: `An explicit deny in any applicable policy, here an SCP, overrides every allow.` },
      { text: `None, because the boundary allows actions on all resources instead of naming the table.`, correct: false,
        why: `A boundary that allows an action on \`*\` covers every resource, including \`shipments\`. The result is the overlap of the policies, not nothing.` }
    ],
    explain: `Decision rule: inside an account, a principal's effective permissions are the intersection of its identity policies, its permissions boundary and the SCPs above its account, minus anything that any policy explicitly denies. Boundaries and SCPs never add permissions; they only cut them.`,
    lessons: ['m02-l2'] },

  { id: 'saad-1-04', set: 'drill', domain: 1, task: '1.1', type: 'single',
    stem: `A Kochi fitness start-up's mobile app signs users in with an Amazon Cognito user pool. The app must upload each user's workout videos straight to an S3 bucket with the AWS SDK, and no user may read or overwrite another user's videos. No AWS credentials may be built into the app, and the team does not want to run backend code for uploads. Which solution meets these requirements?`,
    keywords: ['no user may read or overwrite another user', 'No AWS credentials may be built into the app', 'does not want to run backend code'],
    options: [
      { text: `Create a Cognito identity pool that accepts the user pool's tokens, with an authenticated role whose policy allows \`s3:PutObject\` and \`s3:GetObject\` only on \`arn:aws:s3:::fit-videos/\${cognito-identity.amazonaws.com:sub}/*\`.`, correct: true,
        why: `The identity pool exchanges the signed-in user's token for temporary credentials of that role through STS. The policy variable becomes each user's own identity ID, so a user can reach only their own prefix.` },
      { text: `Call S3 directly with the user pool's ID token, and add a bucket policy that names the user pool.`, correct: false,
        why: `S3 authenticates a request by its AWS signature (SigV4), made with AWS credentials. User pool tokens prove who a user is to your own APIs, for example through an API Gateway authorizer; S3 does not accept them.` },
      { text: `Create an IAM user with \`s3:PutObject\` on the bucket and store its access key in the app's encrypted configuration.`, correct: false,
        why: `That is a long-term credential inside the app, which is forbidden, and every user would share it, so anyone who extracts it can read every video.` },
      { text: `Have a Lambda function behind API Gateway, with a Cognito authorizer, return a presigned PUT URL for the user's prefix.`, correct: false,
        why: `This is secure, but it is backend code for uploads, which the team does not want. With an identity pool the app calls S3 itself.` }
    ],
    explain: `Decision rule: a user pool authenticates people and issues JWTs for your own APIs; an identity pool turns those tokens into temporary AWS credentials for an IAM role, so a client can call AWS services directly. Scope each user with the policy variable \`\${cognito-identity.amazonaws.com:sub}\`.`,
    lessons: ['m08-l5', 'm02-l4'] },

  { id: 'saad-1-05', set: 'drill', domain: 1, task: '1.2', type: 'single',
    stem: `A Mysuru e-pharmacy's order servers in private subnets call a payment partner's HTTPS API through a NAT gateway. After an audit, the team replaced the private subnets' default network ACL with a custom one: inbound allows only TCP 8080 from the VPC CIDR, and outbound allows TCP 443 to 0.0.0.0/0 and TCP 1024–65535 to the VPC CIDR. Requests from the load balancer still work, but every call to the partner now times out. Which change fixes the partner calls?`,
    keywords: ['custom one', 'every call to the partner now times out'],
    options: [
      { text: `Add an inbound rule to the network ACL that allows TCP 1024–65535 from 0.0.0.0/0.`, correct: true,
        why: `NACLs are stateless. The servers are the clients here, so the partner's replies come back into the subnet, from the partner's address to the servers' ephemeral ports, and no inbound rule allows them.` },
      { text: `Add an inbound rule to the network ACL that allows TCP 443 from 0.0.0.0/0.`, correct: false,
        why: `NACL rules match the destination port. The replies are addressed to the servers' ephemeral ports, not to 443, so this rule never matches them.` },
      { text: `Add an outbound rule to the network ACL that allows TCP 1024–65535 to 0.0.0.0/0.`, correct: false,
        why: `Outbound ephemeral rules carry replies to clients that connect into the subnet. The partner calls need the inbound direction.` },
      { text: `Add an outbound rule for TCP 443 to 0.0.0.0/0 to the servers' security group.`, correct: false,
        why: `Security groups are stateful, and the default outbound rule already lets the calls out. The replies are dropped by the stateless NACL, which a security group rule cannot change.` }
    ],
    explain: `Decision rule: for every connection through a custom NACL, allow the request in one direction and the reply, on ephemeral ports 1024–65535, in the other. When an instance is the client (for example, calling out through a NAT gateway), the reply needs an inbound rule; when it is the server, the reply needs an outbound rule.`,
    lessons: ['m03-l3', 'm03-l4'] },

  { id: 'saad-1-06', set: 'drill', domain: 1, task: '1.2', type: 'single',
    stem: `A Thane smart-meter company is moving the firmware-update workers in the private subnets of its dual-stack VPC to IPv6. The workers must download firmware from vendor sites over IPv6, and nothing on the internet may be able to open a connection to them. Which solution meets these requirements at the LOWEST cost?`,
    keywords: ['nothing on the internet may be able to open a connection', 'LOWEST cost'],
    options: [
      { text: `Create an egress-only internet gateway and route \`::/0\` from the private subnets to it.`, correct: true,
        why: `It lets instances start IPv6 connections and receive the replies, and it drops connections that start on the internet. The gateway itself has no charge.` },
      { text: `Route \`::/0\` from the private subnets to the VPC's internet gateway, and allow no inbound traffic in the workers' security groups.`, correct: false,
        why: `IPv6 addresses in a VPC are globally unique and public by default, so the subnets become public for IPv6 and only the security groups stand between the workers and the internet. Only an egress-only internet gateway enforces the rule at the gateway.` },
      { text: `Create a NAT gateway in a public subnet and route \`::/0\` from the private subnets to it.`, correct: false,
        why: `A NAT gateway translates IPv4, and its NAT64 feature lets IPv6 hosts reach IPv4-only sites through the \`64:ff9b::/96\` prefix. It is not the path for IPv6-to-IPv6 traffic, and it is billed by the hour and per GB.` },
      { text: `Create interface VPC endpoints for the vendors' download sites.`, correct: false,
        why: `Interface endpoints reach AWS services and PrivateLink endpoint services, not arbitrary sites on the internet.` }
    ],
    explain: `Decision rule: IPv6 addresses need no translation and are public by default, so outbound-only IPv6 access uses an egress-only internet gateway (stateful, IPv6 only, no charge for the gateway). The IPv4 equivalent is a NAT gateway, charged by the hour and per GB.`,
    lessons: ['m03-l2', 'm03-l4'] },

  { id: 'saad-1-07', set: 'drill', domain: 1, task: '1.2', type: 'single',
    stem: `A Ludhiana textile exporter's on-premises ERP servers upload shipping documents to an S3 bucket in ap-south-1. The data centre connects to a VPC in ap-south-1 through AWS Direct Connect with a private virtual interface, and the security policy says the uploads must use private IP addresses over that connection, never the internet. The VPC already has an S3 gateway endpoint, yet the uploads still leave through the company's internet line. Which solution meets the requirement?`,
    keywords: ['must use private IP addresses over that connection', 'never the internet'],
    options: [
      { text: `Create an interface VPC endpoint for Amazon S3 in the VPC, and point the ERP servers' S3 client at the endpoint's DNS name, which resolves to private IP addresses in the VPC.`, correct: true,
        why: `An interface endpoint is a set of network interfaces with private IP addresses in the VPC's subnets, so traffic that arrives over Direct Connect or a VPN can reach it.` },
      { text: `Add the data centre's CIDR range to the route tables that are associated with the gateway endpoint.`, correct: false,
        why: `A gateway endpoint is a route target inside the VPC. Traffic from the far side of a Direct Connect, VPN, peering or transit gateway connection cannot use it, whatever the route tables say.` },
      { text: `Attach an endpoint policy to the gateway endpoint that allows requests from the data centre's IP range.`, correct: false,
        why: `Endpoint policies only limit what passes through an endpoint; they cannot make a gateway endpoint reachable from outside the VPC.` },
      { text: `Create a public virtual interface on the Direct Connect connection and send the uploads to the S3 public endpoints over it.`, correct: false,
        why: `This keeps the traffic off the internet, but it uses S3's public IP addresses, and the policy requires private addresses.` }
    ],
    explain: `Decision rule: gateway endpoints (S3 and DynamoDB only) are free but serve only traffic that starts inside the VPC, to the same Region. Traffic from on premises, a peered VPC or a transit gateway needs an interface endpoint (AWS PrivateLink), billed per hour per AZ and per GB.`,
    lessons: ['m03-l5', 'm03-l6'] },

  { id: 'saad-1-08', set: 'drill', domain: 1, task: '1.3', type: 'single',
    stem: `A Jaipur heritage-tours company serves \`www.heritage-walks.example\` through an Amazon CloudFront distribution with an Application Load Balancer origin in ap-south-1. The team requested a public ACM certificate for that name in ap-south-1 and attached it to the load balancer's HTTPS listener, but it does not appear when they choose a custom SSL certificate for the distribution. Viewers must connect over HTTPS on the custom domain name, and certificates must renew automatically. Which action meets these requirements?`,
    keywords: ['HTTPS on the custom domain name', 'renew automatically'],
    options: [
      { text: `Request a public ACM certificate for the name in us-east-1 with DNS validation and select it on the distribution; keep the ap-south-1 certificate on the load balancer.`, correct: true,
        why: `CloudFront uses ACM certificates only from US East (N. Virginia) for viewer connections. DNS-validated ACM certificates renew automatically while they are in use.` },
      { text: `Move the load balancer and its certificate to us-east-1.`, correct: false,
        why: `Only the certificate that CloudFront presents to viewers must be in us-east-1; an origin's certificate can be in any Region. Moving the application adds latency for Indian users and fixes nothing.` },
      { text: `Set the viewer protocol policy to HTTPS only, so that CloudFront presents the origin's certificate to viewers.`, correct: false,
        why: `CloudFront presents its own certificate to viewers. The origin's certificate is used only on the connection from CloudFront to the load balancer.` },
      { text: `Keep the default \`*.cloudfront.net\` certificate and point a CNAME record for the custom name at the distribution.`, correct: false,
        why: `The default certificate covers only \`cloudfront.net\` names, so browsers reject HTTPS on the custom name.` }
    ],
    explain: `Decision rule: a certificate for a CloudFront alternate domain name must be in ACM in us-east-1, wherever the origin runs; load balancer and regional API certificates live in their own Region. Request ACM certificates with DNS validation so that renewal is automatic.`,
    lessons: ['m04-l3', 'm04-l2'] },

  { id: 'saad-1-09', set: 'drill', domain: 1, task: '1.3', type: 'single',
    stem: `KiranaLoop's payment service runs in the \`kl-payments\` account and must read the secret \`kl/upi/partner-key\` in the \`kl-prod\` account, which is encrypted with the AWS managed key \`aws/secretsmanager\`. The secret's resource policy allows the service's role \`secretsmanager:GetSecretValue\`, and the role's identity policy allows the same action on the secret's ARN, but the call still fails. Which change makes the call succeed?`,
    keywords: ['must read the secret', 'encrypted with the AWS managed key'],
    options: [
      { text: `Re-encrypt the secret with a customer managed KMS key in \`kl-prod\` whose key policy allows the role \`kms:Decrypt\`, and allow \`kms:Decrypt\` on that key in the role's identity policy.`, correct: true,
        why: `Reading a secret means decrypting it. An AWS managed key trusts only its own account and its policy cannot be edited, so a reader in another account needs a customer managed key that both the key policy and its identity policy allow.` },
      { text: `Add a statement to the key policy of \`aws/secretsmanager\` that allows the role \`kms:Decrypt\`.`, correct: false,
        why: `AWS managed key policies cannot be changed.` },
      { text: `Replicate the secret into the \`kl-payments\` account with Secrets Manager replication.`, correct: false,
        why: `Replication copies a secret to other Regions of the same account, not to other accounts.` },
      { text: `Attach an SCP to the \`kl-payments\` account that allows \`kms:Decrypt\`.`, correct: false,
        why: `SCPs never grant permissions, and the key in \`kl-prod\` would still not trust the role.` }
    ],
    explain: `Decision rule: data encrypted under an AWS managed key cannot be shared across accounts, because only a customer managed key's policy can name another account's principals. Cross-account access to encrypted data needs three yeses: the resource policy (secret, bucket or queue), the key policy of a customer managed key, and the caller's identity policy for both.`,
    lessons: ['m02-l7', 'm02-l6'] },

  { id: 'saad-1-10', set: 'drill', domain: 1, task: '1.3', type: 'single',
    stem: `A Nashik co-operative bank's statement service runs on AWS Lambda. When a customer asks for a statement, the function creates a presigned S3 GET URL with an expiry of 3 days and emails it, but most links fail long before the 3 days are up. The security team forbids long-term access keys. Which solution gives customers working links and meets the security rule?`,
    keywords: ['fail long before the 3 days are up', 'forbids long-term access keys'],
    options: [
      { text: `Email a link to the bank's portal instead; after the customer signs in, the portal creates a presigned URL that expires in a few minutes and redirects the browser to it.`, correct: true,
        why: `A presigned URL dies with the credentials that signed it. Lambda signs with its role's temporary credentials, which expire long before 3 days, so create each URL when it is used, with a short expiry.` },
      { text: `Set the URL expiry to 7 days, the maximum for Signature Version 4.`, correct: false,
        why: `The URL still stops working when the role session that signed it expires, whatever expiry it carries.` },
      { text: `Sign the URLs with an IAM user's access key stored in AWS Secrets Manager.`, correct: false,
        why: `An IAM user's key can sign URLs that last up to 7 days, but it is a long-term access key, which the security team forbids.` },
      { text: `Raise the maximum session duration of the function's execution role to 12 hours.`, correct: false,
        why: `Twelve hours is the longest any role session can last, which is still far shorter than 3 days.` }
    ],
    explain: `Decision rule: a presigned URL can never outlive the credentials that signed it: up to 7 days with an IAM user's keys, and only as long as the session with role credentials. Issue short-lived URLs at the moment a user needs them instead of long-lived links.`,
    lessons: ['m06-l5'] },

  // ---------------------------------------------------------------- Domain 2: Design Resilient Architectures
  { id: 'saad-2-01', set: 'drill', domain: 2, task: '2.1', type: 'multi', pick: 2,
    stem: `A Bengaluru insurer's Lambda function reads claim messages from an SQS standard queue and emails a PDF settlement letter for each claim. Last month the team raised the function's timeout from 30 seconds to 4 minutes because letters got longer; since then some customers receive the same letter two or three times, and the queue's visibility timeout is still 60 seconds. Which TWO changes stop the duplicates?`,
    keywords: ['visibility timeout is still 60 seconds', 'stop the duplicates'],
    options: [
      { text: `Set the queue's visibility timeout to at least six times the function timeout, 24 minutes or more.`, correct: true,
        why: `A message that is still being processed becomes visible again after 60 seconds, and another invocation sends the same letter. AWS recommends six times the function timeout so that retries after throttling also fit.` },
      { text: `Make the function idempotent: record each claim ID with a conditional write, for example in DynamoDB, before sending, and skip claims that are already recorded.`, correct: true,
        why: `Standard queues deliver at least once, so a duplicate can still arrive with a correct timeout. Idempotency makes a second delivery harmless.` },
      { text: `Move the messages to an SQS FIFO queue, which delivers each message exactly once.`, correct: false,
        why: `FIFO deduplication drops identical sends within 5 minutes. A received message whose visibility timeout runs out during processing is still delivered again.` },
      { text: `Turn on long polling with a 20-second wait time.`, correct: false,
        why: `Long polling cuts empty receives and cost; it does not change how long a received message stays hidden.` },
      { text: `Set the function's reserved concurrency to 1.`, correct: false,
        why: `Fewer concurrent invocations do not keep a message hidden longer; it still reappears after 60 seconds, and throughput collapses.` },
      { text: `Raise the queue's message retention period to 14 days.`, correct: false,
        why: `Retention decides how long unprocessed messages are kept, not how long a received message stays hidden.` }
    ],
    explain: `Decision rule: the visibility timeout must be longer than the slowest processing time; for a Lambda consumer, at least six times the function timeout. Raise the visibility timeout before the function timeout, and make consumers idempotent anyway, because SQS delivers at least once.`,
    lessons: ['m09-l1', 'm08-l3'] },

  { id: 'saad-2-02', set: 'drill', domain: 2, task: '2.1', type: 'single',
    stem: `KiranaLoop's FIFO queue \`kl-stock-updates.fifo\` in ap-south-1 keeps each store's stock updates in order. For the festival sale, producers must send about 6,000 messages a second, one per call, but \`SendMessage\` is throttled at about 300 calls a second. Updates of different stores may be processed in parallel. Which change meets the requirement with the LEAST effort?`,
    keywords: ['about 6,000 messages a second', 'in order', 'LEAST effort'],
    options: [
      { text: `Turn on high throughput for the queue (deduplication scope per message group, throughput limit per message group ID), with the store ID as the message group ID.`, correct: true,
        why: `High throughput mode spreads the queue over partitions by message group; in Mumbai it allows up to 9,000 calls a second per action, or 90,000 messages with batches. Thousands of store IDs keep the load spread, and each store stays in order.` },
      { text: `Send in batches of 10 with \`SendMessageBatch\` and keep the current queue settings.`, correct: false,
        why: `Without high throughput mode, batching lifts a FIFO queue to 3,000 messages a second, half of what the sale needs.` },
      { text: `Use one message group ID for the whole queue, so that SQS keeps all updates in a single order.`, correct: false,
        why: `A single group is processed strictly in sequence, by one consumer at a time, and cannot be spread over partitions, so throughput gets worse. The requirement is order per store, not across stores.` },
      { text: `Switch to a standard queue and sort the messages by timestamp in every consumer.`, correct: false,
        why: `Standard queues scale almost without limit but give only best-effort order and occasional duplicates. Reordering in every consumer is fragile and far more work than one queue setting.` }
    ],
    explain: `Decision rule: a FIFO queue gives 300 calls a second per action (3,000 messages with batches) unless high throughput mode is on; with it the Regional quota applies (9,000 calls a second in Mumbai), as long as traffic is spread over many message group IDs. Choose the group ID as the smallest unit that needs ordering.`,
    lessons: ['m09-l1'] },

  { id: 'saad-2-03', set: 'drill', domain: 2, task: '2.1', type: 'single',
    stem: `A Coimbatore textile marketplace publishes every order event to one Amazon SNS topic with an \`eventType\` message attribute such as \`OrderPlaced\`, \`OrderShipped\` or \`OrderCancelled\`. The SQS queue that the refunds service subscribed receives all of them, and its consumer throws away about 95%. The refunds service must receive only cancellations, and the publishers must not change. Which solution meets these requirements with the LEAST operational overhead?`,
    keywords: ['must receive only cancellations', 'publishers must not change', 'LEAST operational overhead'],
    options: [
      { text: `Add a filter policy to the refunds queue's subscription that matches \`eventType\` equal to \`OrderCancelled\`.`, correct: true,
        why: `SNS checks each subscription's filter policy and delivers only matching messages, so the queue and its consumer never see the rest, and the publishers are untouched.` },
      { text: `Create one SNS topic per event type and have the publishers send each event to the right topic.`, correct: false,
        why: `This works, but every publisher must change, which the requirement rules out, and each new event type adds a topic.` },
      { text: `Add a filter to the refunds SQS queue so that it rejects other event types.`, correct: false,
        why: `SQS queues do not filter incoming messages. For SNS fan-out, filtering happens on the subscription.` },
      { text: `Replace the topic with an Amazon Kinesis data stream that the refunds service reads.`, correct: false,
        why: `Every consumer of a stream reads every record, so the service would still read and skip 95%, and the publishers would have to change.` }
    ],
    explain: `Decision rule: when subscribers need only part of a topic's traffic, put a filter policy on each subscription (on message attributes, or on the body with the message-body scope) instead of splitting topics or filtering in code. Publishers stay unchanged, and each subscriber pays only for what it receives.`,
    lessons: ['m09-l2'] },

  { id: 'saad-2-04', set: 'drill', domain: 2, task: '2.1', type: 'multi', pick: 2,
    stem: `A Hyderabad e-commerce company is moving five processes to AWS Step Functions and wants each on the cheaper workflow type that still meets its needs. The processes differ in how long they run, how often they start and whether their steps are safe to repeat. Which TWO processes must use Standard workflows?`,
    keywords: ['cheaper workflow type that still meets its needs', 'must use Standard workflows'],
    options: [
      { text: `Order fulfilment that waits, through a task token, for the warehouse to confirm packing, which can take up to two days.`, correct: true,
        why: `Express workflows run for at most five minutes and do not support the callback (\`.waitForTaskToken\`) pattern.` },
      { text: `A refund flow that calls a payment gateway whose refund API is not idempotent, so a refund must never be issued twice.`, correct: true,
        why: `Standard workflows run each step exactly once unless you add a Retry. Asynchronous Express workflows are at-least-once, so a step could run twice.` },
      { text: `Enrichment of 3,000 clickstream events a second, each finishing in under 200 milliseconds with an idempotent \`PutItem\`.`, correct: false,
        why: `Short, high-volume and safe to repeat: Express is cheaper here, billed by executions and duration instead of state transitions.` },
      { text: `A mobile app backend that calls three microservices and returns the combined answer to the app in about one second.`, correct: false,
        why: `A synchronous Express workflow returns its result to the caller and suits short request-and-response orchestration.` },
      { text: `A check of each uploaded product photo that validates its size and format and writes a record in about 3 seconds, which is safe to repeat.`, correct: false,
        why: `Short and idempotent event processing is what Express workflows are for.` }
    ],
    explain: `Decision rule: choose Standard when a workflow can run longer than five minutes, waits for a callback or a \`.sync\` job, or contains steps that must not run twice (exactly-once). Choose Express for short, high-volume, idempotent work (at-least-once asynchronous, at-most-once synchronous), where it costs far less. The type cannot be changed after creation.`,
    lessons: ['m08-l7'] },

  { id: 'saad-2-05', set: 'drill', domain: 2, task: '2.1', type: 'single',
    stem: `A Pune drone-survey company passes each survey job from its upload service to processing workers through an SQS queue. Most job messages carry a JSON manifest of 20 to 200 KB, but surveys of large farms now produce manifests of up to 8 MB, and those sends fail. The team wants to keep the queue between the services and change as little as possible. Which solution meets these requirements?`,
    keywords: ['up to 8 MB', 'keep the queue between the services', 'change as little as possible'],
    options: [
      { text: `Store each manifest in S3 and send a message that carries its S3 key (the claim-check pattern), for example with the Amazon SQS Extended Client Library for Java.`, correct: true,
        why: `SQS messages are limited to 1 MiB. The library writes larger payloads to S3 and sends a pointer, and the consumer's client reads them back, for payloads up to 2 GB.` },
      { text: `Raise the queue's maximum message size attribute to 8 MB.`, correct: false,
        why: `The attribute accepts at most 1,048,576 bytes (1 MiB).` },
      { text: `Compress each manifest with gzip and Base64-encode it into the message body.`, correct: false,
        why: `Compression may shrink some manifests, but nothing guarantees that every 8 MB manifest fits under 1 MiB, and Base64 adds about a third again.` },
      { text: `Split each large manifest into 1 MiB parts sent through a FIFO queue, and reassemble them in the workers.`, correct: false,
        why: `This needs ordering, grouping and reassembly code in both services, far more change than a pointer to S3, and adds FIFO throughput limits.` }
    ],
    explain: `Decision rule: an SQS message is a notification, not a file transfer. When payloads can exceed 1 MiB, store them in S3 and pass the key: the claim-check pattern, which the Extended Client Library implements for Java and Python.`,
    lessons: ['m09-l1', 'm06-l1'] },

  { id: 'saad-2-06', set: 'drill', domain: 2, task: '2.2', type: 'single',
    stem: `A Lucknow e-learning company runs its course catalogue on an Aurora PostgreSQL cluster with a single writer instance in ap-south-1a. In a failure test the writer was unavailable for about eight minutes, and the team learned that an outage of ap-south-1a would need a manual rebuild. The database must fail over automatically within a minute, also when an Availability Zone fails. Which solution meets these requirements?`,
    keywords: ['fail over automatically within a minute', 'also when an Availability Zone fails'],
    options: [
      { text: `Add an Aurora Replica in another Availability Zone, such as ap-south-1b, and keep the application on the cluster endpoint.`, correct: true,
        why: `With a replica, Aurora promotes it when the writer fails, typically in under 60 seconds and often under 30, and the cluster endpoint follows the new writer. Without one, Aurora must recover the writer's host in the same AZ, typically within 10 minutes.` },
      { text: `Change nothing, because Aurora already keeps six copies of the data across three Availability Zones.`, correct: false,
        why: `The storage survives, but with no reader in another AZ there is no instance to promote, so recovery is slow and an AZ outage needs manual work.` },
      { text: `Add an Aurora Global Database secondary cluster in ap-south-2.`, correct: false,
        why: `A secondary Region is for Regional disasters. Moving the writer there is a deliberate global database failover, not the automatic in-Region failover within a minute that the requirement asks for.` },
      { text: `Take a manual cluster snapshot every hour so that a new cluster can be restored quickly.`, correct: false,
        why: `A restore creates a new cluster, takes far longer than a minute and loses the changes made since the snapshot.` }
    ],
    explain: `Decision rule: Aurora storage always spans three AZs, but fast automatic failover needs a reader instance to promote. Put at least one Aurora Replica in another AZ, set promotion tiers, and connect through the cluster endpoint. Aurora Replicas are failover targets; RDS read replicas are not (RDS fails over to its Multi-AZ standby).`,
    lessons: ['m07-l2', 'm07-l1'] },

  { id: 'saad-2-07', set: 'drill', domain: 2, task: '2.2', type: 'single',
    stem: `A Visakhapatnam port operator runs an internal berth-scheduling API on EC2 instances that have private IP addresses only, in a primary VPC in ap-south-1 and a standby VPC in ap-south-2. Clients resolve \`berths.port.internal\` in a Route 53 private hosted zone with failover records that point at those private addresses, but the health check on the primary always reports unhealthy, so all traffic goes to the standby. Which change lets Route 53 fail over correctly?`,
    keywords: ['private IP addresses only', 'fail over correctly'],
    options: [
      { text: `Create a CloudWatch alarm on a metric that shows the primary API's health, and give the primary record a Route 53 health check that monitors that alarm.`, correct: true,
        why: `Route 53 health checkers run outside your VPCs and cannot reach private IP addresses. A health check based on a CloudWatch alarm needs no network path to the endpoint.` },
      { text: `Allow the Route 53 health checker IP ranges in the primary instances' security group.`, correct: false,
        why: `The checkers have no route to private addresses at all; a security group rule cannot create one.` },
      { text: `Replace the failover records with multivalue answer records that have no health checks.`, correct: false,
        why: `Without health checks, Route 53 keeps returning the address of a failed primary.` },
      { text: `Lower the TTL of the failover records to 10 seconds.`, correct: false,
        why: `A short TTL makes clients notice a change sooner, but the health check would still mark the primary unhealthy.` }
    ],
    explain: `Decision rule: Route 53 health checkers sit on the internet, so they can check only publicly reachable endpoints. For private resources, base the health check on a CloudWatch alarm that reflects the resource's health.`,
    lessons: ['m04-l1'] },

  { id: 'saad-2-08', set: 'drill', domain: 2, task: '2.2', type: 'single',
    stem: `A Bhopal civic-complaints app stores citizens' photos in S3, and an S3 event notification invokes a Lambda function that classifies each photo with an external service. When that service is down for a while, some photos are never classified, and nobody can tell which ones. The team needs every failed event kept with its error details so that it can be replayed later, with the LEAST operational overhead. Which solution meets these requirements?`,
    keywords: ['every failed event kept with its error details', 'LEAST operational overhead'],
    options: [
      { text: `Configure an on-failure destination, such as an SQS standard queue, for the function's asynchronous invocations.`, correct: true,
        why: `S3 invokes the function asynchronously. Lambda retries a failing event twice by default and then discards it; an on-failure destination receives a record with the event and the error details.` },
      { text: `Add a dead-letter queue to the bucket's event notification configuration.`, correct: false,
        why: `S3 event notifications have no dead-letter setting. Retries and failure handling for asynchronous invocations are configured on the Lambda function.` },
      { text: `Configure a dead-letter queue on the function and read the error details from it.`, correct: false,
        why: `A function's dead-letter queue keeps only the event content, without the error details that the team needs.` },
      { text: `Raise the function's timeout to 15 minutes so that it can wait for the service.`, correct: false,
        why: `A longer timeout does not help when the service is down for longer than the retries, and failed events are still discarded without a record.` }
    ],
    explain: `Decision rule: for asynchronous invocations (S3, SNS, EventBridge), Lambda retries twice and then drops the event. Keep failures with an on-failure destination (SQS, SNS, S3, Lambda or EventBridge), which records the event with its error; a function dead-letter queue keeps only the event. Queue sources such as SQS use the queue's own redrive policy instead.`,
    lessons: ['m08-l3'] },

  { id: 'saad-2-09', set: 'drill', domain: 2, task: '2.2', type: 'single',
    stem: `A Puducherry hotel group's legacy night-audit scheduler runs on one EC2 instance and keeps its state on an Amazon EFS file system. Two running copies would post every room charge twice, and the scheduler's code cannot be changed. It must come back automatically within minutes if the instance fails its health checks or its Availability Zone goes down. Which solution meets these requirements?`,
    keywords: ['Two running copies would post every room charge twice', 'come back automatically within minutes', 'Availability Zone goes down'],
    options: [
      { text: `Run the scheduler in an Auto Scaling group with minimum, maximum and desired capacity of 1 across subnets in two Availability Zones, from a launch template that mounts the EFS file system.`, correct: true,
        why: `The group replaces an unhealthy instance automatically and can launch the replacement in the other AZ, but never runs more than one copy. EFS is reachable from both AZs.` },
      { text: `Keep the single instance and rely on EC2 automatic instance recovery.`, correct: false,
        why: `Automatic recovery acts only on failed system status checks and keeps the instance in the same AZ, so it helps neither with an AZ outage nor with a hung operating system.` },
      { text: `Run two instances in different Availability Zones behind an Application Load Balancer.`, correct: false,
        why: `Two running copies would post every charge twice.` },
      { text: `Create an AMI of the instance every hour and launch a new instance from the latest AMI after a failure.`, correct: false,
        why: `Launching by hand is neither automatic nor reliably within minutes.` }
    ],
    explain: `Decision rule: to make a singleton that cannot be changed self-healing, run it in an Auto Scaling group of exactly one instance that spans several AZs, and keep its state outside the instance (EFS, a database or S3). EC2 automatic recovery is only a same-AZ fix for host failures.`,
    lessons: ['m05-l4', 'm06-l6'] },

  { id: 'saad-2-10', set: 'drill', domain: 2, task: '2.2', type: 'single',
    stem: `A Chandigarh university group runs 45 accounts in AWS Organizations and opens new ones every term. Every account, including future ones, must get the same baseline in ap-south-1 and ap-south-2 (an AWS Config recorder, a CloudTrail trail and a break-glass IAM role), defined in one CloudFormation template. The platform team wants no manual steps when an account is created. Which solution meets these requirements with the LEAST operational overhead?`,
    keywords: ['including future ones', 'no manual steps', 'LEAST operational overhead'],
    options: [
      { text: `Create a CloudFormation StackSet with service-managed permissions that targets the organisation's OUs in both Regions, with automatic deployment turned on.`, correct: true,
        why: `A StackSet deploys one template to many accounts and Regions. With service-managed permissions and automatic deployment, CloudFormation adds the stacks to every account that joins a target OU.` },
      { text: `Create one parent stack in the management account with a nested stack for each member account.`, correct: false,
        why: `A stack, nested or not, deploys into one account and Region; it cannot create resources in other accounts.` },
      { text: `Run a scheduled Lambda function that assumes a role in each account and creates the stacks.`, correct: false,
        why: `This can work, but it is custom code to build, secure and maintain, which StackSets already provide.` },
      { text: `Attach an SCP to the root that requires the baseline resources in every account.`, correct: false,
        why: `SCPs can only limit actions; they cannot create resources.` }
    ],
    explain: `Decision rule: one template into many accounts and Regions is a StackSet. In AWS Organizations, use service-managed permissions with automatic deployment, so that every new account in a target OU gets the baseline without anyone acting.`,
    lessons: ['m11-l1', 'm13-l3'] },

  // ---------------------------------------------------------------- Domain 3: Design High-Performing Architectures
  { id: 'saad-3-01', set: 'drill', domain: 3, task: '3.1', type: 'single',
    stem: `A Bengaluru genomics lab runs 10-hour analysis jobs on a 300-node EC2 cluster a few times a month. Each job must read a 60 TB data set from S3 through a POSIX file system at tens of GB/s with sub-millisecond latency, and must write its results back to S3. No file system is needed between jobs. Which storage solution meets these requirements MOST cost-effectively?`,
    keywords: ['tens of GB/s with sub-millisecond latency', 'No file system is needed between jobs', 'MOST cost-effectively'],
    options: [
      { text: `For each job, create an FSx for Lustre scratch file system linked to the bucket, export the results to S3, and delete the file system afterwards.`, correct: true,
        why: `Lustre gives sub-millisecond latency and throughput that grows with the file system's size, shared by many clients; it shows the bucket's objects as files and writes results back. A scratch file system that exists only during the job is the cheapest Lustre option, because the durable copy stays in S3.` },
      { text: `Copy the data set to an Amazon EFS file system with Elastic throughput and keep it there.`, correct: false,
        why: `EFS reads take about a millisecond at best, not less, and keeping 60 TB in EFS between jobs pays for a second copy all month.` },
      { text: `Mount the bucket on every node with Mountpoint for Amazon S3.`, correct: false,
        why: `Mountpoint turns file reads into S3 requests, whose latency is milliseconds, and it cannot modify existing files or provide locks.` },
      { text: `Attach one Multi-Attach io2 volume that holds the data set to all the nodes.`, correct: false,
        why: `A Multi-Attach volume can be attached to at most 16 Nitro instances in one AZ and needs a cluster-aware file system; it cannot serve 300 nodes.` }
    ],
    explain: `Decision rule: when many compute nodes need a parallel POSIX file system with sub-millisecond latency and very high throughput, especially over data in S3, choose FSx for Lustre (scratch for short jobs, persistent for long-lived data). EFS suits shared files at about 1 to 3 ms; Mountpoint suits read-heavy jobs that tolerate S3 latency.`,
    lessons: ['m06-l6'] },

  { id: 'saad-3-02', set: 'drill', domain: 3, task: '3.1', type: 'single',
    stem: `A Gurugram stock-broking firm runs a self-managed database on one EC2 instance. Load tests show it needs 150,000 IOPS on a single volume with consistent sub-millisecond latency, and the data must survive instance stops and host failures. Which storage configuration meets these requirements?`,
    keywords: ['150,000 IOPS on a single volume', 'consistent sub-millisecond latency', 'survive instance stops'],
    options: [
      { text: `An io2 Block Express EBS volume provisioned with 150,000 IOPS, attached to a Nitro-based instance type whose EBS limits support that rate.`, correct: true,
        why: `io2 supports up to 256,000 IOPS per volume on Nitro instances, with average latency under 500 microseconds, and EBS keeps the data independently of the instance.` },
      { text: `A gp3 volume with the highest IOPS that gp3 allows.`, correct: false,
        why: `gp3 stops at 80,000 IOPS, and its latency is in single-digit milliseconds.` },
      { text: `Two gp3 volumes of 80,000 IOPS each, striped with RAID 0.`, correct: false,
        why: `The stripe reaches the IOPS figure, but gp3 latency stays in single-digit milliseconds, and losing either volume loses the whole array.` },
      { text: `The NVMe instance store volumes of a storage-optimised instance.`, correct: false,
        why: `Instance store is the fastest disk, but its data is lost when the instance stops or its host fails.` }
    ],
    explain: `Decision rule: gp3 is the default block volume (3,000 IOPS included, up to 80,000 IOPS and 2,000 MiB/s). Choose io2 Block Express (or io2a, its Adaptive Volume form) when one volume needs more, or needs consistent sub-millisecond latency: up to 256,000 IOPS and 4,000 MiB/s on Nitro instances. Instance store is for data you can afford to lose.`,
    lessons: ['m05-l2'] },

  { id: 'saad-3-03', set: 'drill', domain: 3, task: '3.2', type: 'single',
    stem: `A Kolkata news site's article-rendering service runs on EC2 instances in an Auto Scaling group with a target tracking policy on CPU. Each new instance spends about 12 minutes loading a large cache onto its EBS volume before it can serve, and traffic spikes when news breaks, at times nobody can predict. The site wants new capacity serving within a minute or two of a spike, without paying for idle running instances all day. Which solution meets these requirements?`,
    keywords: ['at times nobody can predict', 'within a minute or two', 'without paying for idle running instances'],
    options: [
      { text: `Add a warm pool of pre-initialised instances kept in the Stopped state, with a lifecycle hook that finishes loading the cache before an instance enters the pool.`, correct: true,
        why: `A scale-out then starts instances that are already initialised instead of launching new ones. Stopped instances cost only their EBS volumes (and any Elastic IP addresses).` },
      { text: `Add a predictive scaling policy to the group.`, correct: false,
        why: `Predictive scaling forecasts from daily and weekly patterns. Breaking news has no pattern, so the forecast cannot anticipate it.` },
      { text: `Add a scheduled action that raises the minimum capacity during working hours.`, correct: false,
        why: `The spikes are unpredictable, and a higher minimum pays for running instances all day.` },
      { text: `Replace target tracking with step scaling that adds larger steps.`, correct: false,
        why: `Larger steps launch more instances at once, but each one still needs 12 minutes before it can serve.` }
    ],
    explain: `Decision rule: predictable peaks call for scheduled actions or predictive scaling; unpredictable spikes with a long boot or warm-up call for a warm pool of pre-initialised instances, kept stopped (or hibernated) so that only their volumes are billed. Instances that boot fast need only target tracking.`,
    lessons: ['m05-l4'] },

  { id: 'saad-3-04', set: 'drill', domain: 3, task: '3.2', type: 'single',
    stem: `A Bengaluru ad-tech company is moving a 60-node Apache Cassandra cluster onto EC2 in one Availability Zone (a second cluster runs in another AZ). Cassandra must keep each row's replicas on hardware that fails independently, so the team needs to know which nodes share racks and to keep groups of nodes on separate racks. Which EC2 placement strategy meets these requirements?`,
    keywords: ['60-node', 'hardware that fails independently', 'which nodes share racks'],
    options: [
      { text: `A partition placement group with several partitions (up to seven in the AZ), with Cassandra's rack setting taken from each instance's partition number.`, correct: true,
        why: `Partitions never share racks, a group can hold any number of instances, and EC2 reports each instance's partition, so a topology-aware database can put a row's replicas in different partitions.` },
      { text: `A spread placement group.`, correct: false,
        why: `Spread puts every instance on a distinct rack but allows at most seven running instances per AZ, far fewer than 60.` },
      { text: `A cluster placement group.`, correct: false,
        why: `Cluster packs instances close together for low latency, which raises the chance that one hardware failure takes out several replicas.` },
      { text: `No placement group, with the nodes spread across several subnets of the AZ.`, correct: false,
        why: `Subnets say nothing about racks, so the team gets neither control nor visibility of shared hardware.` }
    ],
    explain: `Decision rule: cluster placement gives the lowest latency and highest throughput between instances in one AZ (tightly coupled HPC); partition placement suits large replicated systems such as HDFS, HBase, Cassandra or Kafka (up to seven rack-isolated partitions per AZ, visible to the software); spread placement keeps a handful of critical instances on distinct hardware (at most seven per AZ).`,
    lessons: ['m05-l4'] },

  { id: 'saad-3-05', set: 'drill', domain: 3, task: '3.3', type: 'single',
    stem: `A Nagpur logistics company runs its booking system on an Amazon RDS for MySQL Multi-AZ DB instance deployment. Every evening, finance runs heavy reports that slow bookings down; the reports may lag the live data by a few minutes. The team wants the reports off the instance that serves bookings, but found that the standby has no endpoint to connect to. Which solution meets these requirements?`,
    keywords: ['reports may lag the live data by a few minutes', 'reports off the instance that serves bookings'],
    options: [
      { text: `Create a read replica of the DB instance and point the reporting tool at the replica's endpoint.`, correct: true,
        why: `A read replica is updated asynchronously, so it may lag a little, and it serves reads on its own endpoint, which takes the reports off the booking instance.` },
      { text: `Fail over to the standby every evening and run the reports on the former primary.`, correct: false,
        why: `A failover interrupts bookings, and the instance that becomes the standby still cannot serve reads.` },
      { text: `Move the DB instance to a larger instance class.`, correct: false,
        why: `A bigger instance may absorb the load, but the reports still run on the instance that serves bookings.` },
      { text: `Put Amazon ElastiCache in front of the database for the reporting queries.`, correct: false,
        why: `The reports scan large ranges with different filters each night. A cache helps repeated identical reads, not heavy ad hoc queries, and it needs application changes.` }
    ],
    explain: `Decision rule: Multi-AZ with one standby is for availability, and that standby serves no reads. For read scaling use read replicas (asynchronous, with their own endpoints) or a Multi-AZ DB cluster, whose two standbys are readable. Aurora Replicas do both jobs: they serve reads and are failover targets.`,
    lessons: ['m07-l1'] },

  { id: 'saad-3-06', set: 'drill', domain: 3, task: '3.3', type: 'single',
    stem: `A Jaipur jewellery marketplace keeps orders in a DynamoDB table whose partition key is \`orderId\`. A new screen lists one seller's orders from the last 30 days, newest first; it was built as a \`Scan\` with a filter on \`sellerId\` and order date, and as the table grows each call takes seconds and consumes thousands of read units. Which change keeps the screen fast and cheap at any table size?`,
    keywords: ['fast and cheap at any table size'],
    options: [
      { text: `Add a global secondary index with \`sellerId\` as the partition key and the order date as the sort key, and \`Query\` it with a key condition on the date range in descending order.`, correct: true,
        why: `A \`Query\` on the index reads only that seller's items in the date range, so cost and latency follow the size of the result, not the size of the table.` },
      { text: `Keep the \`Scan\` but add a projection expression that returns only the attributes the screen shows.`, correct: false,
        why: `DynamoDB charges for the items it reads, not for the attributes it returns, so a projection does not reduce the read units.` },
      { text: `Run the \`Scan\` as a parallel scan with several segments.`, correct: false,
        why: `Parallel segments finish sooner but still read the whole table, so they consume even more read capacity per second.` },
      { text: `Add a local secondary index on \`sellerId\`.`, correct: false,
        why: `An LSI keeps the table's partition key, \`orderId\`, so it cannot group orders by seller, and it can be created only together with the table.` }
    ],
    explain: `Decision rule: in DynamoDB a filter expression removes items after they are read, so it never saves capacity. Give every frequent access pattern a key: a \`Query\` on the table or on a GSI whose partition key is what you look up by and whose sort key is what you range over or sort by.`,
    lessons: ['m07-l6', 'm07-l7'] },

  { id: 'saad-3-07', set: 'drill', domain: 3, task: '3.4', type: 'single',
    stem: `A Pune smart-TV maker serves 400 MB firmware images over HTTPS from an Application Load Balancer in ap-south-1 to 3 million TVs in India, Europe and South America. Every TV downloads each new release within a few days, downloads far from Mumbai are slow, and the origin fleet struggles at every release. The company wants the LOWEST download latency everywhere and the least load on the origin. Which solution meets these requirements?`,
    keywords: ['LOWEST download latency everywhere', 'least load on the origin'],
    options: [
      { text: `Put an Amazon CloudFront distribution in front of the load balancer, with versioned file names and long cache TTLs, and point the TVs at the distribution.`, correct: true,
        why: `CloudFront caches each image at edge locations near the TVs, so most downloads never reach Mumbai, and a new file name for each release means no stale copies.` },
      { text: `Create an AWS Global Accelerator standard accelerator with the load balancer as its endpoint.`, correct: false,
        why: `Global Accelerator carries traffic over the AWS backbone from the nearest edge, but it caches nothing, so every download still comes from the origin in Mumbai.` },
      { text: `Run copies of the origin in Europe and South America behind Route 53 latency records.`, correct: false,
        why: `This moves origins closer, but it means building, running and updating three fleets, and every download still reaches an origin.` },
      { text: `Raise the maximum size of the origin's Auto Scaling group for each release.`, correct: false,
        why: `More instances absorb the load, but every byte still crosses the world from Mumbai, so distant downloads stay slow.` }
    ],
    explain: `Decision rule: HTTP content that many users fetch (files, images, video, cacheable API responses) belongs behind CloudFront, which serves repeat requests from edge caches. Global Accelerator never caches: choose it for TCP or UDP applications that need static anycast IP addresses or fast Regional failover without DNS changes.`,
    lessons: ['m04-l3', 'm04-l4'] },

  { id: 'saad-3-08', set: 'drill', domain: 3, task: '3.4', type: 'multi', pick: 2,
    stem: `A Raipur steel maker connects its data centre to a VPC in ap-south-1 over AWS Site-to-Site VPN. Servers in the data centre use the company's own DNS servers and must resolve names such as \`mes.aws.steel.internal\`, which live in a Route 53 private hosted zone associated with the VPC. Which TWO steps meet this requirement?`,
    keywords: ['must resolve names', 'private hosted zone associated with the VPC'],
    options: [
      { text: `Create an inbound endpoint of Route 53 VPC Resolver (formerly called Route 53 Resolver) in the VPC, with an IP address in each of two Availability Zones.`, correct: true,
        why: `An inbound endpoint gives the VPC's resolver IP addresses that the data centre can reach over the VPN, and queries that arrive there are answered from the private hosted zones associated with the VPC.` },
      { text: `On the data centre's DNS servers, add a conditional forwarder for \`aws.steel.internal\` that sends queries to the inbound endpoint's IP addresses.`, correct: true,
        why: `The on-premises DNS servers must know to send queries for that domain to AWS; everything else they resolve as before.` },
      { text: `Create an outbound endpoint and a forwarding rule for \`aws.steel.internal\`.`, correct: false,
        why: `Outbound endpoints and forwarding rules carry queries from the VPC to DNS servers on premises: the opposite direction.` },
      { text: `Associate the private hosted zone with the data centre's network.`, correct: false,
        why: `A private hosted zone can be associated only with VPCs.` },
      { text: `Point the data centre's servers at the VPC's base-plus-two resolver address over the VPN.`, correct: false,
        why: `That resolver answers only queries that come from inside the VPC; it cannot be reached from on premises.` }
    ],
    explain: `Decision rule: DNS queries from on premises into AWS need an inbound endpoint plus a conditional forwarder on the on-premises DNS servers; queries from AWS to on premises need an outbound endpoint plus a forwarding rule associated with the VPC. A private hosted zone answers only through a VPC's resolver.`,
    lessons: ['m03-l6'] },

  { id: 'saad-3-09', set: 'drill', domain: 3, task: '3.5', type: 'single',
    stem: `A Hyderabad food-delivery platform writes riders' GPS pings to a provisioned Kinesis data stream. Two consumer applications kept up well, but since four more began reading the same stream with \`GetRecords\`, all six fall behind by several seconds and reads are throttled, although incoming data is well below the shards' write limits. Which change gives every consumer low latency without changing the producers?`,
    keywords: ['every consumer low latency', 'without changing the producers'],
    options: [
      { text: `Register the consumers for enhanced fan-out and have them read with \`SubscribeToShard\`, for example through KCL 2.x.`, correct: true,
        why: `Each enhanced fan-out consumer gets its own 2 MB a second per shard, pushed with about 70 ms of delay, instead of sharing one 2 MB a second and five read calls a second per shard with every other consumer.` },
      { text: `Double the number of shards.`, correct: false,
        why: `Each consumer must still poll every shard, and six consumers polling a shard exceed its five read calls a second whatever the shard count.` },
      { text: `Switch the stream to on-demand capacity mode.`, correct: false,
        why: `On-demand mode manages shards for the write traffic; consumers that poll with \`GetRecords\` still share each shard's read limits.` },
      { text: `Make the consumers poll every 100 milliseconds instead of every second.`, correct: false,
        why: `Polling faster runs into the five-calls-a-second limit per shard even sooner and adds throttling.` }
    ],
    explain: `Decision rule: ordinary (shared-throughput) consumers share 2 MB a second and five \`GetRecords\` calls a second per shard, so a stream with more than a few readers throttles them. When several applications must read the same stream with low latency, use enhanced fan-out: each registered consumer gets its own 2 MB a second per shard (up to 20 consumers per stream, 50 with On-demand Advantage).`,
    lessons: ['m09-l3'] },

  { id: 'saad-3-10', set: 'drill', domain: 3, task: '3.5', type: 'single',
    stem: `A Surat diamond exchange streams about 200 KB a second of trade events through Amazon Data Firehose into S3, where analysts query them with Athena. The Firehose stream buffers 1 MiB or 60 seconds, so S3 receives thousands of small objects a day, and queries spend most of their time opening files. Events may arrive in S3 up to 15 minutes late. Which change MOST improves query performance?`,
    keywords: ['up to 15 minutes late', 'MOST improves query performance'],
    options: [
      { text: `Raise the buffering hints to 128 MiB and 900 seconds.`, correct: true,
        why: `Firehose writes an object when the buffer fills or the interval ends, whichever comes first. At about 200 KB a second, 128 MiB fills in about 11 minutes, so S3 gets around 130 large objects a day instead of thousands of small ones, within the 15 minutes allowed.` },
      { text: `Set the buffer interval to 0 seconds so that data reaches S3 sooner.`, correct: false,
        why: `Zero buffering delivers each batch at once, which makes even more, even smaller objects.` },
      { text: `Add a Lambda transformation that sorts the records in each batch.`, correct: false,
        why: `Sorting inside a batch does not change how many objects Firehose writes.` },
      { text: `Have the producers write each event to S3 directly with \`PutObject\`.`, correct: false,
        why: `One object per event is the extreme of the small-files problem, and it adds request charges.` }
    ],
    explain: `Decision rule: Firehose closes an object when the buffer size or the interval is reached, whichever comes first. Size the buffer from the data rate and the delay you can accept: large buffers (up to 128 MiB and 900 seconds) give few large objects that query fast; small or zero buffers give freshness and many small files.`,
    lessons: ['m09-l4'] },

  // ---------------------------------------------------------------- Domain 4: Design Cost-Optimized Architectures
  { id: 'saad-4-01', set: 'drill', domain: 4, task: '4.1', type: 'single',
    stem: `A Pune online-exams company stores proctoring video clips in S3 Standard: about 40 TB of new clips a month, each about 300 MB, deleted by a lifecycle rule 7 days after upload once results are out. Reviewers open about 5% of the clips during those 7 days. A cost review proposes uploading the clips to a cheaper storage class. Which choice keeps storage cost the LOWEST?`,
    keywords: ['deleted by a lifecycle rule 7 days after upload', 'keeps storage cost the LOWEST'],
    options: [
      { text: `Keep uploading to S3 Standard with the 7-day expiration rule.`, correct: true,
        why: `Standard has no minimum storage duration, so a month's clips cost about {{cost:40000 * s3.standard.gbmonth * 7 / 30}} for their 7 days. The infrequent-access classes would bill each clip for at least 30 days.` },
      { text: `Upload the clips straight to S3 Standard-IA.`, correct: false,
        why: `Standard-IA bills every object for at least 30 days, about {{cost:40000 * s3.standard-ia.gbmonth}} for a month's clips, plus a retrieval fee for each review.` },
      { text: `Upload the clips straight to S3 One Zone-IA.`, correct: false,
        why: `One Zone-IA also bills at least 30 days, about {{cost:40000 * s3.onezone-ia.gbmonth}} for a month's clips, with retrieval fees and less resilience.` },
      { text: `Upload the clips straight to S3 Intelligent-Tiering.`, correct: false,
        why: `Intelligent-Tiering moves an object to a cheaper tier only after 30 days without access, so 7-day clips stay in the Frequent Access tier at the Standard price and add a monitoring fee per object.` }
    ],
    explain: `Decision rule: a cheaper storage class saves money only if objects stay longer than its minimum duration (30 days for Standard-IA and One Zone-IA, 90 for Glacier Instant and Flexible Retrieval, 180 for Deep Archive) and are read rarely enough to cover retrieval fees. Short-lived data belongs in S3 Standard with an expiration rule.`,
    lessons: ['m06-l2'] },

  { id: 'saad-4-02', set: 'drill', domain: 4, task: '4.1', type: 'single',
    stem: `A Hyderabad health-records start-up keeps 300 million small lab-report objects in an S3 bucket encrypted with SSE-KMS under a customer managed key, which its compliance team requires. Nightly analytics jobs read millions of these objects, and AWS KMS requests are now the largest line on the bill after S3 itself. Which change reduces the cost the MOST while keeping SSE-KMS with the same key?`,
    keywords: ['reduces the cost the MOST', 'keeping SSE-KMS with the same key'],
    options: [
      { text: `Turn on an S3 Bucket Key for the bucket's SSE-KMS encryption, and copy the existing objects in place (for example with S3 Batch Operations) so that they use it too.`, correct: true,
        why: `With a Bucket Key, S3 gets a short-lived bucket-level key from KMS and derives object data keys from it, which cuts KMS requests by up to 99% without client changes. It applies only to objects written after it is on, hence the copy.` },
      { text: `Switch the bucket's default encryption to SSE-S3.`, correct: false,
        why: `SSE-S3 has no KMS charges, but it gives up the customer managed key that compliance requires.` },
      { text: `Transition the objects to S3 Intelligent-Tiering.`, correct: false,
        why: `Storage tiers change the storage price, not the number of KMS requests that encryption and decryption make.` },
      { text: `Request a higher quota for KMS cryptographic requests per second.`, correct: false,
        why: `A higher quota prevents throttling but leaves the charge per request unchanged.` }
    ],
    explain: `Decision rule: when SSE-KMS request charges are high because many objects are written or read, turn on S3 Bucket Keys: the same key, the same SSE-KMS, up to 99% fewer KMS requests. Remember that it covers only objects written after it is enabled.`,
    lessons: ['m06-l5', 'm02-l6'] },

  { id: 'saad-4-03', set: 'drill', domain: 4, task: '4.1', type: 'single',
    stem: `A Mangaluru payments aggregator keeps 2 billion JSON payment receipts of about 4 KB each in S3 Standard and adds millions a day. Receipts are read in their first week, then almost never, but must be kept for 8 years, and an old receipt may take up to two days to retrieve. A lifecycle rule that moves objects to S3 Glacier Instant Retrieval after 30 days has run for months, yet the storage bill has not fallen. Which change reduces storage cost the MOST?`,
    keywords: ['about 4 KB each', 'may take up to two days to retrieve', 'reduces storage cost the MOST'],
    options: [
      { text: `Combine each day's receipts into a few large compressed files, store those in S3 Glacier Deep Archive, and expire the individual receipts after the first week.`, correct: true,
        why: `Lifecycle skips objects under 128 KB by default, which is why nothing changed. A few large files a day avoid the per-object minimums, metadata and transition charges and get the lowest storage rate, and a two-day retrieval window allows Deep Archive.` },
      { text: `Add an object size filter so that the existing rule also moves objects under 128 KB to Glacier Instant Retrieval.`, correct: false,
        why: `Glacier Instant Retrieval bills each object as at least 128 KB, so the receipts (about 8 TB of data) would be billed as about 256 TB: roughly {{cost:256000 * s3.glacier-ir.gbmonth}} a month against {{cost:8000 * s3.standard.gbmonth}} in Standard, plus a paid transition for each object.` },
      { text: `Transition the receipts to S3 Intelligent-Tiering.`, correct: false,
        why: `Objects under 128 KB are never monitored or moved by Intelligent-Tiering; they stay in the Frequent Access tier at the Standard price.` },
      { text: `Transition each receipt to S3 Glacier Deep Archive with an object size filter.`, correct: false,
        why: `Every archived object carries 40 KB of extra billed metadata, 8 KB of it at the Standard rate, so a 4 KB receipt would cost more than it does now, plus 2 billion paid transitions.` }
    ],
    explain: `Decision rule: storage classes save per GB, but small objects pay per object. Lifecycle skips objects under 128 KB by default, the IA classes and Glacier Instant Retrieval bill at least 128 KB each, Glacier Flexible Retrieval and Deep Archive add 40 KB of metadata each, and every transition is a paid request. Combine small objects into large files before you archive them.`,
    lessons: ['m06-l2'] },

  { id: 'saad-4-04', set: 'drill', domain: 4, task: '4.2', type: 'single',
    stem: `A Bengaluru SaaS company runs a steady floor of m7i instances in ap-south-1 around the clock. Over the next year it plans to move these services to Graviton (m8g) instances and to move two of them onto Amazon ECS with AWS Fargate. It wants a three-year commitment that keeps its discount through these changes. Which purchase option meets these requirements?`,
    keywords: ['plans to move these services to Graviton', 'keeps its discount through these changes'],
    options: [
      { text: `A Compute Savings Plan sized to the steady hourly spend.`, correct: true,
        why: `Compute Savings Plans apply to any instance family, size, Region and operating system, and also to Fargate and Lambda, so the discount follows the move to m8g and to Fargate.` },
      { text: `An EC2 Instance Savings Plan for the m7i family in ap-south-1.`, correct: false,
        why: `It gives a deeper discount, but only on m7i in that Region. After the move the commitment would still be billed every hour with little left for it to cover.` },
      { text: `Standard Reserved Instances for the current m7i instance types.`, correct: false,
        why: `Standard Reserved Instances stay tied to their instance family and cannot be exchanged for another, and they never apply to Fargate.` },
      { text: `Spot Instances for the whole floor.`, correct: false,
        why: `Spot capacity can be reclaimed with two minutes' warning, so it is no basis for a steady production floor.` }
    ],
    explain: `Decision rule: buy the commitment that matches how sure you are. An EC2 Instance Savings Plan gives the deepest compute discount (up to 72%) but only for one family in one Region; a Compute Savings Plan (up to 66%) follows usage across families, sizes, Regions, Fargate and Lambda. Commit to the steady floor, never the peak.`,
    lessons: ['m05-l5'] },

  { id: 'saad-4-05', set: 'drill', domain: 4, task: '4.2', type: 'single',
    stem: `A Noida e-learning company runs 14 small microservices on Amazon ECS, each behind its own internet-facing Application Load Balancer, although most handle only a few requests a minute. All of them serve HTTPS on names under \`learn.example\`. The company wants to cut load balancing cost without changing the services. Which solution is the MOST cost-effective?`,
    keywords: ['each behind its own', 'without changing the services', 'MOST cost-effective'],
    options: [
      { text: `Use one Application Load Balancer whose HTTPS listener has a wildcard certificate and host-based rules (for example \`quiz.learn.example\`) that forward to each service's own target group.`, correct: true,
        why: `Each ALB is billed by the hour, so one shared ALB removes 13 hourly charges, about {{cost:13 * elb.alb.hour * 730}} a month before capacity units. An ALB allows 100 target groups and, by default, 100 rules.` },
      { text: `Replace each Application Load Balancer with a Network Load Balancer.`, correct: false,
        why: `Network Load Balancers are billed by the hour too, so 14 of them save little, and they cannot route HTTPS requests by host name.` },
      { text: `Put all 14 services behind one Gateway Load Balancer.`, correct: false,
        why: `A Gateway Load Balancer sends traffic through network appliances such as firewalls; it does not route HTTPS requests to services by host name.` },
      { text: `Give the tasks public IP addresses and use Route 53 weighted records instead of load balancers.`, correct: false,
        why: `This exposes every task, adds a public IPv4 charge per task, loses health-checked load balancing and TLS termination, and changes how the services are reached.` }
    ],
    explain: `Decision rule: load balancers are billed by the hour each, so share one Application Load Balancer across HTTP services with listener rules (host, path or header) and a target group per service; split only when quotas, isolation or ownership require it. Use a Network Load Balancer for TCP or UDP and static IP addresses, and a Gateway Load Balancer for inline appliances.`,
    lessons: ['m04-l2', 'm10-l1'] },

  { id: 'saad-4-06', set: 'drill', domain: 4, task: '4.2', type: 'single',
    stem: `A Chennai movie-ticketing company runs its seat-search service as an Amazon ECS service on AWS Fargate. Four tasks must always run, and during big film releases the service scales out to 60 tasks; the tasks are stateless and finish their requests within 30 seconds of a SIGTERM. The company wants the LOWEST compute cost without risking the four tasks that must always run. Which capacity provider strategy meets these requirements?`,
    keywords: ['LOWEST compute cost', 'without risking the four tasks that must always run'],
    options: [
      { text: `\`FARGATE\` with a base of 4 and a weight of 0, and \`FARGATE_SPOT\` with a weight of 1.`, correct: true,
        why: `The base places the first four tasks on regular Fargate. Every task above the base goes to Fargate Spot, which is discounted and gives a two-minute warning before an interruption, more than these tasks need to finish.` },
      { text: `\`FARGATE_SPOT\` with a base of 4 and a weight of 1.`, correct: false,
        why: `The four tasks that must always run would sit on Spot capacity, which AWS can reclaim, and Fargate does not replace Spot capacity with regular capacity.` },
      { text: `\`FARGATE\` and \`FARGATE_SPOT\` with a weight of 1 each and no base.`, correct: false,
        why: `Some of the always-on tasks could land on Spot, while half of the burst pays the full Fargate price.` },
      { text: `\`FARGATE\` with a base of 60.`, correct: false,
        why: `Every task, including the whole burst, would run at the full Fargate price.` }
    ],
    explain: `Decision rule: in a capacity provider strategy the base is the number of tasks placed first on one provider, and the weights split every task above it. Put the always-on minimum on \`FARGATE\` as the base and send interruption-tolerant burst tasks to \`FARGATE_SPOT\`, which gives a two-minute warning and has no fallback to regular capacity.`,
    lessons: ['m10-l2'] },

  { id: 'saad-4-07', set: 'drill', domain: 4, task: '4.3', type: 'single',
    stem: `A Thiruvananthapuram e-commerce company runs an I/O-heavy Aurora PostgreSQL cluster on Aurora Standard. Its monthly Aurora bill is about 40% instance hours, 15% storage and 45% I/O requests, and the I/O load is steady. The company wants to cut the cluster's cost without changing the application or the instance sizes, and without signing a commitment. Which change meets the requirement?`,
    keywords: ['45% I/O requests', 'without changing the application or the instance sizes', 'without signing a commitment'],
    options: [
      { text: `Switch the cluster's storage configuration to Aurora I/O-Optimized.`, correct: true,
        why: `I/O-Optimized charges more for instances and storage but nothing for I/O. When I/O is 25% or more of the Aurora bill, as here at 45%, it usually costs less, and the switch needs no application change.` },
      { text: `Move the cluster to Aurora Serverless v2.`, correct: false,
        why: `Serverless v2 bills per ACU-hour and still charges for I/O on Aurora Standard; for a steady, busy database it usually costs more than provisioned instances.` },
      { text: `Buy Reserved Instances for the cluster's instances.`, correct: false,
        why: `Reservations are one- or three-year commitments, which the company rules out, and they discount only the instance hours, not the 45% spent on I/O.` },
      { text: `Add an Aurora Replica and send reads to the reader endpoint.`, correct: false,
        why: `Another instance adds instance cost, and reads that a replica serves from storage are still billed I/O.` }
    ],
    explain: `Decision rule: on Aurora Standard you pay per I/O request; on Aurora I/O-Optimized you pay higher instance and storage prices and nothing for I/O. Choose I/O-Optimized when I/O is 25% or more of the cluster's Aurora spend (you can switch to it once every 30 days and back at any time), and confirm with real billing data.`,
    lessons: ['m07-l2'] },

  { id: 'saad-4-08', set: 'drill', domain: 4, task: '4.3', type: 'single',
    stem: `A Jaipur fintech runs a steady fleet of Amazon RDS for MySQL db.r7g instances in ap-south-1 around the clock. During the next 12 months it will migrate some services to Aurora PostgreSQL and others to DynamoDB, and it wants a discount on its steady database spend now that still applies after each migration. Which purchase option meets these requirements?`,
    keywords: ['steady database spend', 'still applies after each migration'],
    options: [
      { text: `A one-year Database Savings Plan sized to the steady hourly database spend.`, correct: true,
        why: `Database Savings Plans apply to eligible usage of Aurora, RDS, DynamoDB and other database services, whatever the engine, instance family, size or Region, so the discount follows each migration.` },
      { text: `Reserved DB instances for the current db.r7g MySQL instances.`, correct: false,
        why: `A reserved DB instance discounts only matching instances of the same engine and instance family in the Region, so it would not cover Aurora PostgreSQL or DynamoDB after the move.` },
      { text: `A Compute Savings Plan.`, correct: false,
        why: `Compute Savings Plans cover EC2, Fargate and Lambda, not database services.` },
      { text: `DynamoDB reserved capacity for the tables that the migration will create.`, correct: false,
        why: `Reserved capacity applies only to provisioned DynamoDB throughput, covers none of the RDS or Aurora spend, and commits money to tables that do not exist yet.` }
    ],
    explain: `Decision rule: reserved DB instances lock a discount to one engine and instance family; Database Savings Plans (one-year term, up to 35%) follow usage across database services, engines, instance families, Regions and serverless options. As with compute, commit only to the steady floor.`,
    lessons: ['m07-l1', 'm07-l2'] },

  { id: 'saad-4-09', set: 'drill', domain: 4, task: '4.4', type: 'multi', pick: 2,
    stem: `A Mohali gaming company's ECS tasks on AWS Fargate (platform version 1.4.0) run in private subnets in three Availability Zones and pull about 8 TB of container images a month from Amazon ECR in the same Region. All of this traffic goes through NAT gateways, whose data processing charge is now its largest networking cost. The company wants image pulls to stop using the NAT gateways, at the LOWEST cost. Which TWO actions should it take?`,
    keywords: ['stop using the NAT gateways', 'LOWEST cost'],
    options: [
      { text: `Create an S3 gateway endpoint and associate it with the private subnets' route tables.`, correct: true,
        why: `ECR keeps image layers in S3, so almost all of the 8 TB is S3 traffic, about {{cost:8000 * vpc.nat.zonal.gb}} a month of NAT processing today. A gateway endpoint carries it free.` },
      { text: `Create interface endpoints for \`ecr.api\` and \`ecr.dkr\`, with private DNS, in the private subnets.`, correct: true,
        why: `Tasks still call the ECR API and registry for authentication and manifests. Two endpoints in three AZs cost about {{cost:2 * 3 * vpc.endpoint.interface.hour * 730}} a month, and the calls carry little data.` },
      { text: `Create an interface endpoint for Amazon S3 instead of a gateway endpoint.`, correct: false,
        why: `It works, but it charges per hour in each AZ and per GB for traffic that a gateway endpoint carries free.` },
      { text: `Replace the NAT gateways with NAT instances on small EC2 instances.`, correct: false,
        why: `NAT instances have no per-GB processing charge, but they are servers to patch, size and make redundant, and the pulls would still go through NAT, which the company wants to stop.` },
      { text: `Publish the images to a public repository in Amazon ECR Public.`, correct: false,
        why: `Pulls from a public registry still leave through the NAT gateways, and the images would be public.` }
    ],
    explain: `Decision rule: an ECR image pull is two kinds of traffic: small API and registry calls (interface endpoints \`ecr.api\` and \`ecr.dkr\`) and large layer downloads from S3 (a free S3 gateway endpoint). Without the gateway endpoint the bulk still goes through NAT; without the interface endpoints the pulls still need NAT.`,
    lessons: ['m10-l1', 'm03-l5'] },

  { id: 'saad-4-10', set: 'drill', domain: 4, task: '4.4', type: 'single',
    stem: `A Kanpur analytics company runs a nightly batch job on EC2 instances in ap-south-1a. The job reads about 2 TB each night from an Amazon RDS for PostgreSQL read replica in ap-south-1b that exists only for this job; the primary DB instance is in ap-south-1a. The bill shows large regional data transfer charges, and the job can be re-run if an Availability Zone fails. Which change reduces the cost the MOST?`,
    keywords: ['reads about 2 TB each night', 'can be re-run', 'reduces the cost the MOST'],
    options: [
      { text: `Create the read replica in ap-south-1a instead, and delete the one in ap-south-1b.`, correct: true,
        why: `Data between RDS and EC2 in the same AZ is free, while across AZs it is charged in each direction: about 60 TB a month costs roughly {{cost:60000 * data.interaz.gb * 2}} today.` },
      { text: `Create an interface VPC endpoint for Amazon RDS and send the job's queries through it.`, correct: false,
        why: `The RDS endpoint serves the RDS management API, not database connections, and interface endpoints add their own per-GB charge.` },
      { text: `Convert the read replica to a Multi-AZ deployment.`, correct: false,
        why: `A standby adds instance cost and does not change which AZ the job reads from.` },
      { text: `Run the job on larger instances so that it finishes sooner.`, correct: false,
        why: `Data transfer is charged per GB, not per hour, so a faster job moves the same 2 TB across AZs.` }
    ],
    explain: `Decision rule: inside a Region, traffic between AZs costs per GB in each direction, while traffic within one AZ over private IP addresses is free (and RDS Multi-AZ replication is free). Keep heavy, re-runnable batch traffic and its data source in the same AZ; on production paths, decide deliberately whether the resilience is worth the transfer cost.`,
    lessons: ['m13-l5', 'm07-l1'] }
]);
