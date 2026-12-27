/* The contract between lesson content and the interactive widgets (A8).
   Content embeds a widget with { type: 'widget', widget: '<id>', preset: '<preset id>' }.
   Every preset listed here must be implemented by the widget; the validator warns about
   content that names a widget or preset that is not in this catalogue. */
(function (root) {
  'use strict';
  var CATALOG = {
    'iam-eval': {
      title: 'IAM policy evaluator',
      simulated: true,
      blurb: 'Edit up to five policies and one request, then step through the documented evaluation order to see which statement decides allow or deny.',
      presets: {
        'same-account-allow': 'Same account: an identity policy allows s3:GetObject on the invoices bucket, so the request is allowed.',
        'explicit-deny': 'Identity policy allows s3:*, a second statement denies s3:DeleteObject; delete is denied by the explicit deny.',
        'boundary-gap': 'Identity policy allows dynamodb:PutItem but the permission boundary allows only GetItem and Query, so PutItem is implicitly denied.',
        'scp-region-deny': 'An SCP denies actions outside ap-south-1 and ap-south-2 (aws:RequestedRegion, with NotAction for global services); a us-west-2 call is denied.',
        'rcp-external-deny': 'A resource control policy denies S3 access to principals outside the organisation (aws:PrincipalOrgID); an external principal is denied.',
        'cross-account-s3-both': 'Cross-account read: the identity policy in account A and the bucket policy in account B both allow, so the read is allowed.',
        'cross-account-s3-missing-bucket-policy': 'Cross-account read with only the identity policy in place: denied, because account B never granted access.',
        'cross-account-kms-broken': 'Cross-account decrypt: the KMS key policy in account B does not allow account A, and the role in A has no kms:Decrypt; denied (two missing statements).',
        'session-policy': 'An assumed-role session with a session policy limited to one S3 prefix; a request outside that prefix is denied.',
        'notaction-trap': 'Allow with NotAction iam:* quietly allows every other action in AWS, including destructive ones.',
        'condition-sourceip': 'A deny with NotIpAddress on aws:SourceIp blocks requests from outside the office CIDR.',
        'secure-transport': 'A bucket policy denies any request where aws:SecureTransport is false.',
        'oidc-trust': 'A GitHub Actions OIDC trust policy restricted by the sub claim; a run from another branch cannot assume the role.',
        'm02-lab-model': 'The KiranaLoop permission model from the M2 lab, ready for the ten predicted outcomes.'
      }
    },
    'vpc-trace': {
      title: 'VPC builder and packet-path tracer',
      simulated: true,
      blurb: 'Pick a source and a destination and step through route lookup, NACLs, security groups and endpoint policies, hop by hop.',
      presets: {
        'kl-3tier': 'The KiranaLoop VPC: two AZs with public, private and isolated subnets, an ALB, app instances, a database, an internet gateway and an S3 gateway endpoint, no NAT.',
        'private-to-s3-gateway': 'A private instance reaches S3 through the gateway endpoint route (prefix list).',
        'private-to-internet-no-nat': 'A private instance tries to reach the internet; there is no NAT gateway or route, so it fails at the route table.',
        'internet-to-alb-to-app': 'A user on the internet reaches the ALB on 443, and the ALB reaches the app on 8080.',
        'nacl-ephemeral-block': 'A NACL that forgets the ephemeral port range breaks return traffic.',
        'sg-healthcheck-block': 'The app security group does not allow the ALB security group on 8080, so health checks fail.',
        'missing-route': 'The private route table has lost the S3 endpoint route, so S3 traffic has no path.',
        'puzzle-1': 'Review puzzle 1: find the blocking rule between the private app tier and DynamoDB.',
        'puzzle-2': 'Review puzzle 2: find why the ALB health check fails in only one AZ.',
        'checkpoint-faults': 'Phase 2 checkpoint: the storefront tier with two injected faults (a missing route and a security group that blocks the health check).'
      }
    },
    'cidr-planner': {
      title: 'CIDR and subnet planner',
      simulated: false,
      blurb: 'Split a VPC CIDR into subnets per AZ and tier, see usable addresses after the five AWS reserves, find overlaps and allocate IPv6 /64s.',
      presets: {
        'kl-vpc': 'KiranaLoop: 10.20.0.0/16 split into public, private and isolated subnets in two AZs.',
        'overlap-onprem': 'A VPC whose CIDR overlaps a distributor\'s on-premises range, so peering or VPN routing would break.',
        'ipv6-dual-stack': 'A dual-stack VPC: an Amazon-provided /56 split into /64 subnets.',
        'small-vpc': 'A /24 VPC that looked big enough until three tiers in three AZs were needed.'
      }
    },
    'cost-estimator': {
      title: 'Cost estimator and "left running" calculator',
      simulated: false,
      blurb: 'Pick resources and see the monthly cost, and the cost of leaving a lab running for a day, a week and a month, against your remaining Free plan credits.',
      presets: {
        'm03-vpc-lab': 'The M3 lab: interface endpoints for Session Manager, one small instance, a gateway endpoint.',
        'm04-edge-lab': 'The M4 lab: CloudFront, an ALB, a WAF web ACL with one rate-based rule.',
        'm05-asg-lab': 'The M5 lab: an ALB and an Auto Scaling group of two to four small instances.',
        'm07-data-lab': 'The M7 lab: an on-demand DynamoDB table and a small RDS for PostgreSQL instance.',
        'm08-orders-api': 'The M8 lab: HTTP API, Lambda, DynamoDB and Step Functions at lab traffic.',
        'm10-fargate-lab': 'The M10 lab: two Fargate (arm64) tasks behind an ALB.',
        'm13-dr-drill': 'The M13 drill: S3 replication, a DynamoDB global table replica and CloudFront.',
        'nat-vs-endpoints': 'A NAT gateway compared with gateway and interface endpoints for the same private traffic.',
        'left-running': 'The classic surprise bill: a NAT gateway, an ALB, two instances and three interface endpoints left running.',
        'orders-per-1000': 'Unit economics: the serverless cost of 1,000 KiranaLoop orders.'
      }
    },
    'ddb-modeller': {
      title: 'DynamoDB access-pattern modeller',
      simulated: true,
      blurb: 'List entities and access patterns, design keys and GSIs, then run every pattern as a simulated Query with read and write units computed.',
      presets: {
        'kl-orders': 'The KiranaLoop single-table design from the M7 lab: stores, orders and inventory with a sparse low-stock GSI.',
        'hot-partition': 'A table keyed on order status, so one partition takes almost all the writes during a sale.',
        'checkpoint-new-patterns': 'Phase 3 checkpoint: the M7 design plus two new access patterns to support.',
        'blank': 'An empty model to design from scratch.'
      }
    },
    'lambda-sim': {
      title: 'Lambda concurrency and cold-start simulator',
      simulated: true,
      blurb: 'Set arrival rate, duration, reserved and provisioned concurrency and SnapStart, and watch concurrency, throttles and cold starts over time.',
      presets: {
        'default': 'Steady traffic of 50 requests a second at 200 ms each.',
        'burst-cold-starts': 'A festival-sale burst from 5 to 400 requests a second.',
        'reserved-throttle': 'Reserved concurrency of 20 caps the function and throttles the excess.',
        'provisioned': 'Provisioned concurrency of 50 removes most cold starts at a fixed hourly cost.',
        'snapstart': 'The same burst with SnapStart on for a Java function.',
        'littles-law': 'Little\'s law: concurrency equals arrival rate times duration.'
      }
    },
    'queue-sim': {
      title: 'Queue and retry simulator',
      simulated: true,
      blurb: 'Messages flow through an SQS standard or FIFO queue with visibility timeouts, failures, retries, a DLQ and redrive, Lambda batches and an idempotency store. Predict how often a message is processed and where it ends up, then run.',
      presets: {
        'standard-retry': 'A standard queue whose consumer fails once, then succeeds on the retry.',
        'visibility-too-short': 'A 30-second visibility timeout and a first attempt that takes 45 seconds: the message becomes visible again and a second consumer processes it too.',
        'poison-dlq': 'A malformed message fails every time and moves to the DLQ after maxReceiveCount.',
        'fifo-groups': 'A FIFO queue with message groups per store: order within a group, parallelism across groups, a stuck message that blocks only its own store, and a resend dropped by deduplication.',
        'idempotent-consumer': 'The same OrderPlaced is delivered three times; an idempotency store makes every copy after the first a no-op. Run it without the store to compare.',
        'partial-batch': 'A Lambda batch of ten where one message fails, with and without partial batch responses.'
      }
    },
    'dr-planner': {
      title: 'DR strategy planner',
      simulated: true,
      blurb: 'Pick a strategy and the data stores, then see estimated RPO, RTO, standby cost and the failover timeline with the manual steps.',
      presets: {
        'kl-default': 'KiranaLoop: Mumbai primary, Hyderabad recovery, S3 and DynamoDB.',
        'payments-rpo-1min': 'A payments service that needs an RPO of one minute.',
        'pilot-light': 'Pilot light: data replicated, compute off until failover.',
        'warm-standby': 'Warm standby: a scaled-down copy always running.'
      }
    },
    'saa-trainer': {
      title: 'SAA scenario trainer',
      simulated: false,
      screen: true,
      blurb: 'Original SAA-style scenarios: highlight the requirement keywords first, then answer; accuracy is tracked by exam domain.',
      presets: {}
    }
  };
  var api = { CATALOG: CATALOG };
  root.WidgetCatalog = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
