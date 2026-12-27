COURSE.addLessons('m03', [{
  id: 'm03-l3',
  num: '3.3',
  title: 'Security groups and network ACLs',
  minutes: 60,
  label: 'Core',
  prereqs: ['m03-l2'],
  exam: ['1.2'],
  simple: `Two firewalls protect resources in a VPC. A security group wraps each network interface: it only has allow rules and it remembers connections, so replies are allowed automatically. A network ACL sits at the subnet boundary: its numbered rules can allow or deny, it checks every packet in both directions, and it does not remember anything, so you must allow the return traffic yourself.`,
  analogy: {
    text: `A security group is the guard at each flat's door who knows the guests by name: anyone the resident invited may come in, and when the resident steps out to the shop, the guard lets them back in without asking. A network ACL is the society's main gate with a printed rule list read top to bottom: it checks everyone going in and out, every time, and the first matching rule decides.`,
    limit: `Guards can recognise faces; security groups recognise only addresses, ports, protocols and other security groups, and a NACL cannot tell an attacker from a reply unless you write the rule for the reply's port range.`
  },
  how: [
    `### Security groups: stateful, allow-only, per interface
A **security group (SG)** is attached to elastic network interfaces (ENIs): instances, load balancer nodes, RDS instances, Lambda functions in a VPC, interface endpoints. Rules say **what is allowed**; anything else is dropped. There are no deny rules.

- **Stateful**: if an inbound request is allowed, its response is allowed out automatically, whatever the outbound rules say (and vice versa for connections the instance starts).
- **Sources and destinations** can be CIDR blocks, managed prefix lists, or **other security groups**. "Allow 8080 from kl-alb-sg" means "from any interface that has kl-alb-sg attached", wherever its IP address is. This is the cleanest way to express tiers.
- All rules of all SGs on an interface are combined (the union of allows).
- A **new** SG allows all outbound traffic and no inbound. The VPC's **default** SG also allows inbound from members of itself. Avoid using the default SG for workloads.

### Network ACLs: stateless, ordered, per subnet
A **network ACL (NACL)** is attached to subnets (each subnet has exactly one). It has separate inbound and outbound rule lists; each rule has a number, protocol, port range, CIDR and **allow or deny**. Rules are evaluated **in ascending number order and the first match wins**; the final \`*\` rule denies everything else.

- **Stateless**: a reply is just another packet. If a client in the app subnet calls DynamoDB on port 443, the request leaves on 443, but the reply comes back to the client's **ephemeral port** (a random high port, 32768–60999 on Linux; 1024–65535 covers every operating system, NAT gateways and load balancers). The inbound NACL must allow that range, or replies are dropped.
- The VPC's **default NACL** allows all traffic both ways; a **custom NACL** denies all until you add rules.
- NACLs can **deny** a specific CIDR, which security groups cannot. Use that for a quick block of an abusive address range at the subnet edge (for long-term web protection, prefer AWS WAF, Module 4).`,
    { type: 'table', caption: 'Security group vs network ACL', head: ['', 'Security group', 'Network ACL'], rows: [
      ['Attached to', 'Network interfaces', 'Subnets'],
      ['State', 'Stateful (replies allowed automatically)', 'Stateless (allow replies explicitly)'],
      ['Rules', 'Allow only', 'Allow and deny, numbered'],
      ['Evaluation', 'All rules combined', 'Lowest number first; first match wins'],
      ['Sources', 'CIDR, prefix list, other security groups', 'CIDR only'],
      ['Defaults', 'New SG: no inbound, all outbound', 'Default NACL: allow all; custom NACL: deny all'],
      ['Typical use', 'The main, fine-grained control per tier', 'Coarse subnet guardrails; blocking a CIDR']
    ] },
    `### KiranaLoop's three-tier rule set
- **kl-alb-sg** (load balancer): inbound 443 and 80 from \`0.0.0.0/0\` (and \`::/0\`); outbound 8080 to kl-app-sg.
- **kl-app-sg** (catalogue and order services): inbound 8080 **from kl-alb-sg only**; outbound 5432 to kl-db-sg and 443 to the S3 prefix list and to the interface endpoints' SG.
- **kl-db-sg** (database): inbound 5432 **from kl-app-sg only**; no other inbound.

Because each tier names the SG of the tier in front of it, scaling out (new instances with new IPs) never needs a rule change. NACLs stay simple: the public subnets allow 443/80 in and ephemeral ports in and out; the isolated subnets allow 5432 only from the app subnets' CIDRs and ephemeral replies back to them.`,
    { type: 'diagram', kind: 'sequence', id: 'm03-l3-d1', title: 'One request through NACLs and security groups',
      desc: 'The catalogue service in the private subnet opens a connection to the database on port 5432 from ephemeral source port 41000. The packet passes the app instance\'s security group outbound rule, then the app subnet\'s NACL outbound rule for 5432, then the data subnet\'s NACL inbound rule for 5432, then the database security group inbound rule that allows kl-app-sg. The reply from port 5432 to port 41000 is allowed automatically by both security groups because they are stateful, but each NACL checks it again: the data subnet NACL must allow outbound to ports 1024-65535 and the app subnet NACL must allow inbound on 1024-65535.',
      actors: ['Catalogue service (kl-app-sg)', 'App subnet NACL', 'Data subnet NACL', 'Database (kl-db-sg)'],
      steps: [
        { from: 0, to: 1, label: 'TCP 41000 → 5432 (SG outbound allows)' },
        { from: 1, to: 2, label: 'NACL out: allow 5432 to 10.20.20.0/23' },
        { from: 2, to: 3, label: 'NACL in: allow 5432 from 10.20.10.0/23; SG in: from kl-app-sg' },
        { from: 3, to: 2, label: 'reply 5432 → 41000 (SG: stateful, allowed)', style: 'dashed' },
        { from: 2, to: 1, label: 'NACL out must allow 1024-65535', style: 'dashed' },
        { from: 1, to: 0, label: 'NACL in must allow 1024-65535', style: 'dashed' }
      ] }
  ],
  examples: [
    {
      title: 'Create the three tiers with security group references',
      intro: `Against AWS Emulator: three SGs, each tier allowing only the tier in front of it. Then list kl-db-sg's rules to see the reference instead of an IP range.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `VPC_ID=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --query Vpc.VpcId --output text)
ALB_SG=$(aws ec2 create-security-group --group-name kl-alb-sg --description "KiranaLoop ALB" --vpc-id "$VPC_ID" --query GroupId --output text)
APP_SG=$(aws ec2 create-security-group --group-name kl-app-sg --description "KiranaLoop app tier" --vpc-id "$VPC_ID" --query GroupId --output text)
DB_SG=$(aws ec2 create-security-group --group-name kl-db-sg --description "KiranaLoop data tier" --vpc-id "$VPC_ID" --query GroupId --output text)
aws ec2 authorize-security-group-ingress --group-id "$ALB_SG" --protocol tcp --port 443 --cidr 0.0.0.0/0 --query 'Return' --output text
aws ec2 authorize-security-group-ingress --group-id "$APP_SG" --protocol tcp --port 8080 --source-group "$ALB_SG" --query 'Return' --output text
aws ec2 authorize-security-group-ingress --group-id "$DB_SG" --protocol tcp --port 5432 --source-group "$APP_SG" --query 'Return' --output text
aws ec2 describe-security-group-rules --filters Name=group-id,Values="$DB_SG" \\
  --query 'SecurityGroupRules[?IsEgress==\`false\`].{Port:FromPort,Protocol:IpProtocol,FromGroup:ReferencedGroupInfo.GroupId}' --output table`, run: { id: 'm03-l3-sgs', env: 'emulator', transcript: true } }
      ],
      after: `kl-db-sg accepts 5432 only from interfaces that carry kl-app-sg. No IP address appears anywhere, so new app instances work without changes, and nothing else in the VPC (not even the load balancer) can reach the database.`
    },
    {
      title: 'Why stateless rules need ephemeral ports',
      intro: `A small simulation of the data subnet's NACL in both directions, first without and then with a rule for the reply's ephemeral port range.`,
      tabs: [
        { label: 'Python', lang: 'python', code: `def evaluate(rules, port):
    """Network ACL: rules in ascending number order, first match wins, then the * deny."""
    for num, (lo, hi), action in sorted(rules):
        if lo <= port <= hi:
            return f"rule {num} {action}"
    return "rule * deny"

inbound = [(100, (5432, 5432), "allow")]                 # database port from the app subnets
outbound_v1 = [(100, (5432, 5432), "allow")]              # mistake: mirrors the inbound rule
outbound_v2 = [(100, (1024, 65535), "allow")]             # fix: replies go to ephemeral ports

client_port = 41000
print("request  app:41000 -> db:5432   inbound:", evaluate(inbound, 5432))
print("reply    db:5432 -> app:41000   outbound (v1):", evaluate(outbound_v1, client_port))
print("reply    db:5432 -> app:41000   outbound (v2):", evaluate(outbound_v2, client_port))`, run: { id: 'm03-l3-nacl', env: 'python' } }
      ],
      after: `With v1 the request arrives but the reply is dropped by the final deny, so the application sees a timeout, not a refusal. That symptom (connection hangs) is the classic sign of a NACL missing its ephemeral range.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `kl-app-sg has no outbound rules except 5432 to kl-db-sg. A store owner's HTTPS request reaches the ALB, which forwards it to an app instance on 8080 (allowed inbound from kl-alb-sg). Can the app instance send its response back to the ALB?`, options: [
      { text: 'Yes: security groups are stateful, so the response to an allowed inbound connection is allowed out', correct: true, why: 'Outbound rules apply to connections the instance starts, not to replies.' },
      { text: 'No: there is no outbound rule for the ALB', correct: false, why: 'That would be true for a NACL, not a security group.' },
      { text: 'Only if a NACL allows it', correct: false, why: 'NACLs also need to allow the reply, but the SG side is already fine.' }
    ] },
    { type: 'widget', widget: 'vpc-trace', preset: 'nacl-ephemeral-block', prompt: `Trace the app-to-database connection. Which exact rule drops the traffic, in which direction, and what rule would you add?`, model: 'The data subnet NACL\'s outbound list ends with the * deny, so the reply from 5432 to the app\'s ephemeral port is dropped. Add an outbound allow for TCP 1024-65535 to the app subnets\' CIDRs (and the app subnet NACL needs the matching inbound rule).' },
    { type: 'mcq', prompt: `Security monitoring shows abusive traffic from 198.51.100.0/24 hitting the public subnets. What can block it at the subnet edge right now?`, options: [
      { text: 'A NACL deny rule for 198.51.100.0/24 with a number lower than the allow rules', correct: true, why: 'Only NACLs have deny rules; the lower number makes it match first.' },
      { text: 'A security group deny rule', correct: false, why: 'Security groups cannot deny.' },
      { text: 'Removing the internet gateway', correct: false, why: 'That takes the whole site offline.' }
    ] }
  ],
  mistakes: [
    { mistake: `Writing NACL rules that mirror the inbound rule for outbound traffic (for example 443 out).`, fix: `Replies go to ephemeral ports; allow 1024–65535 in the reply direction, scoped to the right CIDRs.` },
    { mistake: `Opening app ports to the VPC CIDR (10.20.0.0/16) instead of the load balancer's security group.`, fix: `Reference kl-alb-sg as the source; only the load balancer then reaches the app tier.` },
    { mistake: `Using the default security group for everything.`, fix: `Create one SG per tier with explicit rules; leave the default SG with no rules in use.` },
    { mistake: `Expecting a NACL change to affect only new connections.`, fix: `NACLs evaluate every packet, so existing connections break immediately; change them carefully and test.` },
    { mistake: `Opening SSH (22) from 0.0.0.0/0 "temporarily".`, fix: `Do not open SSH at all: use Session Manager (Module 5) and keep port 22 closed.` }
  ],
  production: [
    `In production almost all filtering is done with security groups that reference each other; NACLs are kept simple (often allow-all except a few guardrails) because complex NACLs are a common source of outages. Teams codify the rule set, review changes, and use AWS Config managed rules or Security Hub CSPM controls to flag SGs open to the world on sensitive ports (22, 3389, 5432).

Quotas shape designs: by default a security group can hold 60 inbound and 60 outbound rules, and an interface can have up to five SGs (both adjustable within limits); NACLs default to 20 rules per direction. When an allow list of partner IP ranges grows, put it in a **managed prefix list** and reference the list in rules. For organisation-wide standards (for example "no SG may allow 0.0.0.0/0 on 22"), AWS Firewall Manager can audit and remediate SGs across accounts.`
  ],
  deeper: [
    `### Connection tracking details
Security groups track connections, but some traffic is *untracked* (for example when inbound and outbound rules both allow all traffic for a protocol), and tracked connections have idle timeouts. An idle established TCP connection stays tracked for 432,000 seconds (five days) by default on most instance types, but only 350 seconds on Nitro v6 types such as M8i, C8i and M8a; UDP flows time out after 30 or 180 seconds. You can set these timeouts per network interface or in the launch template (TCP from 60 seconds up), and TCP keep-alives more often than every five minutes keep long-lived connections, such as a JDBC pool, tracked. Very high connection rates through an interface can hit tracking limits; ENA metrics such as \`conntrack_allowance_exceeded\` reveal it.

### Security groups and load balancers
An Application Load Balancer's nodes have their own SG (kl-alb-sg). Health checks come from the load balancer nodes, so the app SG must allow the health-check port from kl-alb-sg too; forgetting that makes every target unhealthy (you will debug exactly this in the Phase 2 checkpoint). Network Load Balancers can now have security groups as well, which simplifies rules for NLB targets.

### Why NACLs still exist
NACLs give a second, independent layer at the subnet boundary (defence in depth), can deny, and apply to everything in a subnet including resources you might forget to put the right SG on. Compliance frameworks sometimes require subnet-level controls; AWS Network Firewall is the heavier, stateful option when you need inspection or domain filtering.`
  ],
  interview: {
    answer: `Security groups are stateful and attached to network interfaces: they only have allow rules, replies to allowed connections are allowed automatically, and they can reference other security groups, which is how I express tiers, for example the database allowing 5432 only from the app tier's group. Network ACLs are stateless and attached to subnets: numbered allow and deny rules, evaluated in order, first match wins, and every packet is checked both ways, so I must allow ephemeral ports for replies. A case where only a NACL helps is blocking a specific abusive CIDR at the subnet edge, because security groups cannot deny.`,
    followups: [
      { q: 'A connection hangs instead of being refused. What do you suspect?', a: 'A NACL dropping the reply because the ephemeral port range is not allowed in the return direction; refused connections usually mean nothing is listening or a host firewall rejected it.' },
      { q: 'Why reference security groups instead of CIDRs?', a: 'Membership follows the interface, not its IP, so scaling or replacing instances needs no rule changes, and the rule says exactly which tier may connect.' }
    ]
  },
  recall: {
    line: 'SG: stateful, allow-only, per interface, can reference SGs. NACL: stateless, numbered allow/deny, per subnet, allow ephemeral replies.',
    cards: [
      { front: 'Ephemeral port range to allow for NACL replies', back: '1024–65535 covers all clients, NAT gateways and load balancers (Linux itself uses 32768–60999).' },
      { front: 'Can a security group deny traffic?', back: 'No. Security groups only allow; use a NACL (or WAF for web traffic) to deny.' },
      { front: 'How are NACL rules evaluated?', back: 'Lowest rule number first; the first match decides; the final * rule denies everything else.' },
      { front: 'Default behaviour of a new SG and a custom NACL', back: 'New SG: no inbound, all outbound. Custom NACL: deny everything until you add rules.' }
    ]
  },
  quick: [
    { id: 'm03-l3-q1', type: 'single', stem: 'Which source should kl-app-sg use for port 8080?', options: [
      { text: 'kl-alb-sg', correct: true, why: 'Only the load balancer\'s interfaces may reach the app tier.' },
      { text: '0.0.0.0/0', correct: false, why: 'That exposes the app tier to everyone who can route to it.' },
      { text: '10.20.0.0/16', correct: false, why: 'Every resource in the VPC could connect.' }
    ] },
    { id: 'm03-l3-q2', type: 'multi', stem: 'Which statements about network ACLs are true? Choose two.', options: [
      { text: 'They are stateless', correct: true, why: 'Each packet is evaluated independently.' },
      { text: 'They can contain deny rules', correct: true, why: 'Unlike security groups.' },
      { text: 'They are attached to network interfaces', correct: false, why: 'They are attached to subnets.' },
      { text: 'They can reference security groups', correct: false, why: 'NACL rules use CIDR blocks only.' }
    ] },
    { id: 'm03-l3-q3', type: 'short', stem: 'A NACL has rule 100 deny 0.0.0.0/0 all traffic and rule 200 allow 0.0.0.0/0 TCP 443. Is HTTPS allowed? (yes or no)', accept: ['no'], explain: 'Rules are evaluated in ascending order; rule 100 matches first and denies.' }
  ],
  refs: [
    { title: 'Control traffic with security groups (Amazon VPC User Guide)', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html' },
    { title: 'Control subnet traffic with network access control lists', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html' },
    { title: 'Security group connection tracking (Amazon EC2 User Guide)', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/security-group-connection-tracking.html' }
  ]
}]);
