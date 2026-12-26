/* Module 3 wrap: the vpc cheat sheet, module quiz, summary, references and the weekly review (M2 and M3). */
COURSE.addCheatsheet({
  id: 'vpc',
  module: 'm03',
  title: 'VPC connectivity decisions',
  blocks: [
    { type: 'table', caption: 'Sizes and reserved addresses', head: ['Item', 'Rule'], rows: [
      ['VPC IPv4 CIDR', '/16 (65,536 addresses) to /28 (16); up to five CIDR blocks by default'],
      ['Subnet IPv4 CIDR', '/16 to /28, inside the VPC range, one AZ per subnet'],
      ['Reserved in every subnet', 'Five: network address, +1 VPC router, +2 DNS (Route 53 Resolver), +3 reserved, last (broadcast)'],
      ['Usable in a /24', '251; /26 → 59; /28 → 11'],
      ['IPv6', 'Amazon-provided VPC block /56; subnets /44 to /64 in steps of /4 (usually /64); five addresses reserved per subnet too; no NAT'],
      ['Private ranges', 'RFC 1918: 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16; plan non-overlapping blocks per VPC and site']
    ] },
    { type: 'table', caption: 'What makes a subnet public, private or isolated', head: ['Tier', 'Route table', 'Typical use'], rows: [
      ['Public', '0.0.0.0/0 → internet gateway (and ::/0 → internet gateway)', 'Load balancers, NAT gateways (zonal), bastions you should not need'],
      ['Private', 'Local, endpoint prefix lists; optional 0.0.0.0/0 → NAT gateway; ::/0 → egress-only internet gateway', 'App servers, containers, Lambda in a VPC'],
      ['Isolated', 'Local only', 'Databases, caches']
    ] },
    { type: 'table', caption: 'Security group or network ACL', head: ['', 'Security group', 'Network ACL'], rows: [
      ['Attached to', 'Network interfaces', 'Subnets'],
      ['Rules', 'Allow only; sources can be other security groups or prefix lists', 'Numbered allow and deny, lowest number first, then *'],
      ['State', 'Stateful: replies always allowed', 'Stateless: allow replies on 1024–65535 both ways'],
      ['Default', 'New group: no inbound, all outbound', 'Default ACL allows all; a new custom ACL denies all'],
      ['Use for', 'Tier-to-tier access (kl-alb-sg → kl-app-sg → kl-db-sg)', 'Coarse subnet guard rails and explicit denies']
    ] },
    { type: 'table', caption: 'Getting out of a private subnet', head: ['Destination', 'Use', 'Cost in ap-south-1'], rows: [
      ['S3, DynamoDB (same Region)', 'Gateway endpoint (route to prefix list)', '{{price:vpc.endpoint.gateway}}'],
      ['Other AWS APIs', 'Interface endpoint per service, private DNS', '{{price:vpc.endpoint.interface.hour}} per AZ-hour + {{price:vpc.endpoint.interface.gb}}'],
      ['IPv6 internet', 'Egress-only internet gateway', 'No gateway charge; data transfer only'],
      ['IPv4 internet', 'NAT gateway: one per AZ (zonal) or regional', '{{price:vpc.nat.zonal.hour}} per AZ-hour + {{price:vpc.nat.zonal.gb}}'],
      ['Another account\'s service', 'PrivateLink (interface endpoint to an endpoint service behind an NLB)', 'Consumer pays endpoint-hours and GB']
    ] },
    { type: 'table', caption: 'Connecting networks', head: ['Need', 'Choose', 'Remember'], rows: [
      ['Two or three VPCs', 'VPC peering', 'No overlap, not transitive, no edge-to-edge; no hourly fee'],
      ['Many VPCs, VPN or Direct Connect, segmentation', 'Transit Gateway', '{{price:vpc.tgw.attachment.hour}} per attachment-hour + {{price:vpc.tgw.gb}}'],
      ['Office or warehouse, quickly', 'Site-to-Site VPN', 'Two IPsec tunnels; 1.25 Gbps each (5 Gbps large tunnels on a transit gateway)'],
      ['Large, steady or latency-sensitive hybrid traffic', 'Direct Connect', 'Weeks to set up; not encrypted by default; build two'],
      ['Names across the link', 'Route 53 Resolver endpoints', 'Inbound: on-premises → AWS names; outbound + rules: AWS → on-premises names']
    ] },
    { type: 'table', caption: 'Debugging a failed connection', head: ['Order', 'Check', 'Tool'], rows: [
      ['0', 'Name resolves to the expected address', 'dig, nslookup'],
      ['1', 'Route there and back', 'describe-route-tables, Reachability Analyzer'],
      ['2', 'Both NACLs, both directions, ephemeral ports', 'describe-network-acls, Flow Logs REJECT on replies'],
      ['3', 'Security groups (destination inbound, source outbound)', 'describe-security-group-rules, Reachability Analyzer'],
      ['4', 'OS firewall', 'iptables -L -n, firewall-cmd --list-all'],
      ['5', 'Process listening on 0.0.0.0:port and healthy', 'ss -tlnp, curl localhost, logs']
    ] },
    { type: 'code', lang: 'bash', illustrative: 'Reference commands for your own account (set VPC_ID, SG_ID, IGW_ID and ENI_ID first); the Module 3 lessons and lab run each of them step by step.', code: `aws ec2 describe-route-tables --filters Name=vpc-id,Values=$VPC_ID \\
  --query 'RouteTables[].[Tags[?Key==\`Name\`].Value|[0], Routes[].[DestinationCidrBlock || DestinationPrefixListId, GatewayId || NatGatewayId]]'
aws ec2 describe-security-group-rules --filters Name=group-id,Values=$SG_ID --output table
aws ec2 describe-network-acls --filters Name=vpc-id,Values=$VPC_ID --query 'NetworkAcls[].Entries[]' --output table
aws ec2 describe-prefix-lists --query 'PrefixLists[].[PrefixListId,PrefixListName]' --output text
aws ec2 create-network-insights-path --source $IGW_ID --destination $ENI_ID --protocol tcp --destination-port 8080` }
  ]
});

COURSE.extendModule('m03', {
  summary: `**Addresses first.** A VPC is one IPv4 range (/16 to /28) in one Region; each subnet is a slice of it in one AZ, minus five reserved addresses (a /24 gives 251). Plan non-overlapping ranges for every VPC and site you might ever connect, add IPv6 (/56 per VPC, /64 per subnet) where you can, and remember that every public IPv4 address is billed by the hour.

**Route tables decide the tier.** Public subnets route 0.0.0.0/0 to an internet gateway; private subnets have no internet route (or one to a NAT gateway); isolated subnets have only the local route. The most specific route wins, which is how an endpoint's prefix list beats a default route.

**Two firewalls.** Security groups are stateful, allow-only and attached to interfaces; reference groups instead of addresses (kl-alb-sg → kl-app-sg → kl-db-sg). Network ACLs are stateless, ordered and attached to subnets, so replies need the ephemeral range 1024–65535 in both directions.

**Private egress costs money; endpoints often avoid it.** Gateway endpoints for S3 and DynamoDB are free routes; interface endpoints put private interfaces for other AWS services in your subnets and are billed per AZ-hour. NAT gateways (zonal per AZ, or regional) are for real internet destinations and charge per hour per AZ plus per GB. KiranaLoop's VPC has no NAT at all.

**Connecting networks.** Peering for a few VPCs (no overlap, not transitive); Transit Gateway for many VPCs, VPN and Direct Connect, with route tables for segmentation; PrivateLink to share one service across accounts even with overlapping CIDRs; Route 53 Resolver endpoints for hybrid DNS.

**Debugging.** DNS, route, NACL, security group, OS firewall, application, in that order. Reachability Analyzer checks configuration; Flow Logs show what happened, and a REJECT on the reply only means a NACL without ephemeral ports.`,
  references: [
    { title: 'How Amazon VPC works', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/how-it-works.html' },
    { title: 'VPC CIDR blocks and subnet sizing', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-cidr-blocks.html' },
    { title: 'Control traffic to your AWS resources using security groups', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html' },
    { title: 'AWS PrivateLink concepts', url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/concepts.html' },
    { title: 'Building a Scalable and Secure Multi-VPC AWS Network Infrastructure (whitepaper)', url: 'https://docs.aws.amazon.com/whitepapers/latest/building-scalable-secure-multi-vpc-network-infrastructure/welcome.html' }
  ],
  cheatsheet: { ref: 'vpc' },
  quiz: [
    { id: 'm03-q01', type: 'short', difficulty: 1, lesson: 'm03-l1', stem: 'How many IPv4 addresses can you assign to resources in a /26 subnet?', accept: ['59'], explain: 'A /26 has 64 addresses; AWS reserves five (network, router, DNS, future use, broadcast), leaving 59.' },
    { id: 'm03-q02', type: 'single', difficulty: 2, lesson: 'm03-l1', stem: 'KiranaLoop\'s Hyderabad distributor uses 10.20.0.0/16 on premises and wants a Site-to-Site VPN to kl-vpc (also 10.20.0.0/16). What is the real problem?', options: [
      { text: 'The ranges overlap, so routing between the networks is ambiguous; one side must be re-addressed, or only specific services shared through PrivateLink', correct: true, why: 'Overlapping CIDRs cannot be routed to each other; this is why lesson 3.1 plans ranges for every network you may connect.' },
      { text: 'Site-to-Site VPN does not support /16 networks', correct: false, why: 'VPN routes any non-overlapping prefixes; size is not the issue.' },
      { text: 'The VPN needs a NAT gateway in kl-vpc', correct: false, why: 'A NAT gateway does not make overlapping networks routable for a VPN attached to a virtual private gateway.' },
      { text: 'Nothing: AWS translates the addresses automatically', correct: false, why: 'There is no automatic translation; private NAT is a deliberate, extra design.' }
    ] },
    { id: 'm03-q03', type: 'single', difficulty: 2, lesson: 'm03-l2', stem: 'A route table has 10.20.0.0/16 → local, 0.0.0.0/0 → nat-…, and the S3 prefix list (pl-…) → vpce-…. An instance calls an S3 address that is in the prefix list. Which route carries it?', options: [
      { text: 'The prefix-list route to the gateway endpoint', correct: true, why: 'Longest-prefix match: the prefix list\'s specific ranges beat 0.0.0.0/0.' },
      { text: 'The default route to the NAT gateway, because it was added first', correct: false, why: 'Order of creation does not matter; specificity does.' },
      { text: 'The local route', correct: false, why: 'S3 addresses are not inside 10.20.0.0/16.' },
      { text: 'Both, alternately', correct: false, why: 'Route tables are deterministic: one route wins for each destination.' }
    ] },
    { id: 'm03-q04', type: 'match', difficulty: 1, lesson: 'm03-l2', stem: 'Match each subnet tier to the route that defines it.', pairs: [
      { left: 'Public subnet', right: '0.0.0.0/0 → internet gateway' },
      { left: 'Private subnet with NAT', right: '0.0.0.0/0 → NAT gateway' },
      { left: 'Isolated subnet', right: 'Only the local route' },
      { left: 'IPv6 private subnet', right: '::/0 → egress-only internet gateway' }
    ], explain: 'A subnet\'s tier is a property of its route table, not of the subnet itself.' },
    { id: 'm03-q05', type: 'single', difficulty: 2, lesson: 'm03-l3', stem: 'The app reaches the database on 5432, but replies never arrive. The data subnet\'s NACL allows inbound 5432 from the app subnets and outbound 5432 to the app subnets. What is missing?', options: [
      { text: 'An outbound NACL rule allowing TCP 1024–65535 to the app subnets', correct: true, why: 'Replies go from port 5432 to the app\'s ephemeral port; a stateless NACL must allow that range.' },
      { text: 'An outbound rule in kl-db-sg', correct: false, why: 'Security groups are stateful: replies are allowed automatically.' },
      { text: 'An inbound rule for 1024–65535 in kl-app-sg', correct: false, why: 'kl-app-sg is stateful too and allows the replies to its own connections.' },
      { text: 'A route from the data subnet to the app subnet', correct: false, why: 'The local route already covers the whole VPC.' }
    ] },
    { id: 'm03-q06', type: 'multi', difficulty: 2, lesson: 'm03-l3', stem: 'Which statements about security groups are true?', options: [
      { text: 'A rule can name another security group as its source.', correct: true, why: 'That is how kl-db-sg admits only kl-app-sg, whatever the instances\' addresses.' },
      { text: 'They are stateful, so return traffic is allowed automatically.', correct: true, why: 'Connection tracking allows replies regardless of the rules in the other direction.' },
      { text: 'They can contain explicit deny rules.', correct: false, why: 'Security groups are allow-only; use NACLs (or AWS Network Firewall) for explicit denies.' },
      { text: 'They are evaluated in rule-number order.', correct: false, why: 'All security group rules are evaluated together; NACLs use numbered order.' }
    ] },
    { id: 'm03-q07', type: 'single', difficulty: 2, lesson: 'm03-l4', stem: 'KiranaLoop\'s private instances send 900 GB a month to S3 through two NAT gateways. What change cuts the bill most while keeping the design private?', options: [
      { text: 'Add an S3 gateway endpoint and its route to the private route tables', correct: true, why: 'The S3 traffic leaves the NAT gateways (no processing charge) and gateway endpoints are free.' },
      { text: 'Replace the two zonal NAT gateways with one regional NAT gateway', correct: false, why: 'A regional gateway is billed per AZ it is active in, and the per-GB charge is the same.' },
      { text: 'Give each instance a public IPv4 address', correct: false, why: 'That makes them reachable from the internet if a security group allows it and adds an hourly charge per address.' },
      { text: 'Move the instances into the public subnets', correct: false, why: 'Same problem: exposure and per-address charges, for traffic that should not use the internet path at all.' }
    ] },
    { id: 'm03-q08', type: 'multi', difficulty: 3, lesson: 'm03-l4', stem: 'Which statements about NAT gateways are true?', options: [
      { text: 'A zonal NAT gateway must be in a subnet whose route table sends 0.0.0.0/0 to an internet gateway.', correct: true, why: 'That is how translated traffic leaves the VPC.' },
      { text: 'A regional NAT gateway does not need a public subnet.', correct: true, why: 'You create it with only the VPC ID; AWS manages its route table.' },
      { text: 'You can attach a security group to a NAT gateway to filter outbound domains.', correct: false, why: 'NAT gateways take no security groups and do not filter by domain.' },
      { text: 'IPv6 traffic from private subnets needs a NAT gateway.', correct: false, why: 'IPv6 uses an egress-only internet gateway (NAT64 is only for reaching IPv4 destinations).' }
    ] },
    { id: 'm03-q09', type: 'single', difficulty: 2, lesson: 'm03-l5', stem: 'An app in a private subnet still sends Secrets Manager calls through the NAT gateway after an interface endpoint was created. What is the most likely cause?', options: [
      { text: 'Private DNS is off on the endpoint (or DNS hostnames are off in the VPC), so the service name still resolves to public addresses', correct: true, why: 'Interface endpoints are found through DNS; without private DNS the SDK keeps using the public endpoint.' },
      { text: 'Interface endpoints only work for S3 and DynamoDB', correct: false, why: 'That describes gateway endpoints; interface endpoints exist for most AWS services.' },
      { text: 'The endpoint policy denies the calls', correct: false, why: 'A deny would cause AccessDenied, not traffic through the NAT gateway.' },
      { text: 'The NAT gateway route is more specific than the endpoint', correct: false, why: 'Interface endpoints are not route targets; routing does not decide this, DNS does.' }
    ] },
    { id: 'm03-q10', type: 'match', difficulty: 2, lesson: 'm03-l5', stem: 'Match each need to the private connectivity option.', pairs: [
      { left: 'Private subnets read S3 in the same Region at no charge', right: 'Gateway endpoint' },
      { left: 'Private subnets call KMS without a NAT gateway', right: 'Interface endpoint' },
      { left: 'A distributor\'s account calls the catalogue API, overlapping CIDRs', right: 'PrivateLink endpoint service behind an NLB' },
      { left: 'Office servers on a VPN read S3 privately', right: 'S3 interface endpoint' }
    ], explain: 'Gateway endpoints are routes usable only inside the VPC; interface endpoints are addresses that other networks can reach; PrivateLink shares one service one way.' },
    { id: 'm03-q11', type: 'single', difficulty: 2, lesson: 'm03-l6', stem: 'kl-dev peers with kl-shared, and kl-shared peers with kl-prod. Why can kl-dev not reach kl-prod?', options: [
      { text: 'VPC peering is not transitive', correct: true, why: 'Each peering connection carries traffic only between its own two VPCs.' },
      { text: 'Peering only works within one account', correct: false, why: 'Peering works across accounts and Regions.' },
      { text: 'The security groups block it', correct: false, why: 'Even with open security groups there is no path through the middle VPC.' },
      { text: 'Peering needs a NAT gateway in kl-shared', correct: false, why: 'Peering never routes through the peer\'s gateways (no edge-to-edge routing).' }
    ] },
    { id: 'm03-q12', type: 'order', difficulty: 2, lesson: 'm03-l7', stem: 'Order the checks for "the ALB health check to the app on 8080 fails".', items: ['DNS and target registration (the right address)', 'Route tables between the ALB and app subnets', 'Network ACLs in both directions, including ephemeral ports', 'Security groups: kl-app-sg allows 8080 from kl-alb-sg', 'OS firewall on the instance', 'The app listens on 0.0.0.0:8080 and the health path returns 200'], explain: 'Work from the network inwards; Reachability Analyzer covers routes, NACLs and security groups in one analysis.' },
    { id: 'm03-q13', type: 'short', difficulty: 2, lesson: 'm03-l7', stem: 'Flow Logs show a request ACCEPT and its reply REJECT at the same interface. Which component is almost certainly responsible? Answer in two or three words.', accept: ['network acl', 'nacl', 'the network acl', 'the nacl', 'network acls', 'a network acl', 'a nacl'], explain: 'Security groups are stateful and never reject a reply to an allowed request; a stateless NACL without the ephemeral range does.' }
  ],
  review: {
    id: 'm03-review',
    title: 'Weekly review: Modules 2 and 3',
    minutes: 60,
    covers: ['m02', 'm03'],
    steps: [
      'Clear your due flashcards first (about 10 minutes), rating honestly.',
      'Take the 12-question mixed quiz drawn from Modules 2 and 3, missed questions first, without looking anything up.',
      'Solve the two packet-path puzzles below. For each, write down your prediction (where it fails and which exact rule or route) before you trace.',
      'Explain aloud, in under a minute, why KiranaLoop\'s VPC needs no NAT gateway and what would change if the payments service needed a third-party API.',
      'Pick the weakest lesson from the quiz results and redo its try-it tasks; write two lines in today\'s note about what you would explain differently now.'
    ],
    quiz: { count: 12, from: ['m02', 'm03'] },
    focus: 'If most misses are IAM questions, re-read the evaluation order in the iam cheat sheet and redo the Module 2 evaluator puzzles; if they are networking, redo the vpc-trace tasks from lessons 3.2, 3.3 and 3.7. Two misses in one lesson means redo that lesson\'s try-it tasks before moving on.',
    extra: [
      `### Packet-path puzzles`,
      { type: 'widget', widget: 'vpc-trace', preset: 'puzzle-1', caption: 'Puzzle 1: the catalogue service in the private subnet cannot write carts to DynamoDB. Find the exact route or rule that blocks it, say which hop it is on, and fix it.' },
      { type: 'widget', widget: 'vpc-trace', preset: 'puzzle-2', caption: 'Puzzle 2: the load balancer\'s health checks pass for the app in ap-south-1a and fail in ap-south-1b. Find what is different about the second AZ and fix it.' },
      `When you have found both, connect them to the debugging order from lesson 3.7: which layer was each fault in, and which tool (Reachability Analyzer or Flow Logs) would have shown it fastest in a real account?`
    ]
  }
});
