COURSE.addLessons('m03', [{
  id: 'm03-l2',
  num: '3.2',
  title: 'Subnets, route tables and gateways',
  minutes: 60,
  label: 'Core',
  prereqs: ['m03-l1'],
  exam: ['3.4', '1.2'],
  simple: `A subnet is a slice of the VPC's range that lives in exactly one Availability Zone. Each subnet uses a route table, a list of rules that says where traffic for each destination range goes next. A subnet is "public" only because its route table sends internet-bound traffic to an internet gateway; nothing else about it is special.`,
  analogy: {
    text: `Each sector of the township has a signboard at its exit: "Township plots: stay on internal roads. Anything else: take the highway gate." A sector whose signboard has no highway line can still talk to every other sector, but its residents cannot drive out of the township at all.`,
    limit: `Road signs can be ignored; route tables cannot. And a route alone does not let traffic in: the destination still needs a public address, and security groups and network ACLs still have their say.`
  },
  how: [
    `### Subnets live in one AZ
You create a subnet in one Availability Zone with a CIDR block from the VPC range. Resources such as instances, load balancer nodes and database network interfaces live in subnets, so **high availability comes from having matching subnets in two or more AZs**. KiranaLoop has three tiers × two AZs = six subnets.

### Route tables and the local route
A **route table** contains routes: a destination (a CIDR block or a managed prefix list) and a target (where to send matching packets). Every route table starts with a **local route** for the VPC's CIDR (\`10.20.0.0/16 → local\`, plus the IPv6 block), which lets every subnet reach every other subnet. You cannot delete or override it with a less specific route.

Each subnet is associated with exactly one route table. The VPC's **main route table** applies to any subnet you do not associate explicitly. Good practice: leave the main table private (local route only) and create **custom** route tables for public and private subnets, so a new subnet is private by default.

### Longest-prefix match
When a packet leaves a subnet, the VPC router compares the destination address with every route and picks the **most specific match** (the longest prefix). For a packet to \`10.20.11.7\`, \`10.20.0.0/16\` (16 bits match) beats \`0.0.0.0/0\` (0 bits). For a packet to \`52.95.150.10\`, only \`0.0.0.0/0\` matches. Prefix-list routes (used by gateway endpoints for S3 and DynamoDB, lesson 3.5) take part in the same comparison: they are more specific than \`0.0.0.0/0\`.

### Gateways and what makes a subnet public
- An **internet gateway (IGW)** is attached to the VPC and connects it to the internet for IPv4 and IPv6. It is horizontally scaled and highly available, with no hourly charge.
- A subnet is **public** when its route table has \`0.0.0.0/0 → igw-…\` (and/or \`::/0 → igw-…\`). An instance there can reach and be reached from the internet only if it **also** has a public IPv4 address or an Elastic IP (or an IPv6 address), and its security group and NACL allow the traffic. The IGW performs one-to-one translation between the instance's private and public IPv4 address.
- A **private** subnet has no route to an IGW. Its outbound internet access, if any, goes through a NAT gateway (lesson 3.4).
- An **isolated** subnet has only the local route (and perhaps endpoint routes): KiranaLoop's databases live here.
- An **egress-only internet gateway** is the IPv6 equivalent of "outbound only": instances can start connections to the IPv6 internet, but nothing on the internet can start one to them. It has no hourly charge.`,
    { type: 'diagram', id: 'm03-l2-d1', title: 'KiranaLoop subnets and their route tables (one AZ shown)',
      desc: 'Inside kl-vpc 10.20.0.0/16 in AZ ap-south-1a there are three subnets. The public subnet 10.20.0.0/24 uses route table rtb-public with 10.20.0.0/16 to local and 0.0.0.0/0 to the internet gateway; it holds the load balancer node. The private app subnet 10.20.10.0/24 uses rtb-private with the local route and the S3 prefix list to a gateway endpoint; it holds the catalogue service. The isolated data subnet 10.20.20.0/24 uses rtb-isolated with only the local route; it holds the database. The internet gateway is attached to the VPC.',
      w: 5, h: 3,
      groups: [
        { label: 'kl-vpc 10.20.0.0/16 · AZ ap-south-1a', from: [1, 0], to: [4, 2], kind: 'vpc' },
        { label: 'Public 10.20.0.0/24 · rtb-public', from: [2, 0], to: [4, 0], kind: 'public' },
        { label: 'Private 10.20.10.0/24 · rtb-private', from: [2, 1], to: [4, 1], kind: 'private' },
        { label: 'Isolated 10.20.20.0/24 · rtb-isolated', from: [2, 2], to: [4, 2], kind: 'isolated' }
      ],
      nodes: [
        { id: 'net', label: 'Internet', icon: 'internet', at: [0, 0] },
        { id: 'igw', label: 'Internet gateway', icon: 'gateway', at: [1, 0] },
        { id: 'alb', label: 'Load balancer node', sub: '0.0.0.0/0 → igw', icon: 'lb', at: [3, 0] },
        { id: 'vpce', label: 'S3 gateway endpoint', sub: 'pl-… → vpce', icon: 'endpoint', at: [1, 1] },
        { id: 'app', label: 'Catalogue service', sub: 'no internet route', icon: 'server', at: [3, 1], tone: 'accent' },
        { id: 'db', label: 'Database', sub: 'local route only', icon: 'db', at: [3, 2] }
      ],
      edges: [
        { from: 'net', to: 'igw', dir: '<->' }, { from: 'igw', to: 'alb', dir: '<->' },
        { from: 'alb', to: 'app', label: '8080' }, { from: 'app', to: 'db', label: '5432' }, { from: 'app', to: 'vpce', label: 'S3', style: 'dashed' }
      ] }
  ],
  examples: [
    {
      title: 'Build a public route table and associate it',
      intro: `Against AWS Emulator: create the VPC and a public subnet, attach an internet gateway, create a custom route table with a default route to it, associate the subnet, and read back the routes. Notice the local routes that appear by themselves.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `VPC_ID=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --amazon-provided-ipv6-cidr-block --query Vpc.VpcId --output text)
PUB_A=$(aws ec2 create-subnet --vpc-id "$VPC_ID" --cidr-block 10.20.0.0/24 --availability-zone ap-south-1a --query Subnet.SubnetId --output text)
IGW_ID=$(aws ec2 create-internet-gateway --query InternetGateway.InternetGatewayId --output text)
aws ec2 attach-internet-gateway --vpc-id "$VPC_ID" --internet-gateway-id "$IGW_ID"
RTB_PUB=$(aws ec2 create-route-table --vpc-id "$VPC_ID" --query RouteTable.RouteTableId --output text)
aws ec2 create-route --route-table-id "$RTB_PUB" --destination-cidr-block 0.0.0.0/0 --gateway-id "$IGW_ID" --output text
aws ec2 associate-route-table --route-table-id "$RTB_PUB" --subnet-id "$PUB_A" --query AssociationState.State --output text
aws ec2 describe-route-tables --route-table-ids "$RTB_PUB" \\
  --query 'RouteTables[0].Routes[].{Destination:DestinationCidrBlock||DestinationIpv6CidrBlock,Target:GatewayId,State:State}' --output table`, run: { id: 'm03-l2-routes', env: 'emulator', transcript: true } }
      ],
      after: `Three routes: the IPv4 and IPv6 local routes (always present) and the default route to the IGW that makes the subnet public. The subnet is still not reachable from the internet until something in it has a public address and its security group allows the traffic.`
    },
    {
      title: 'Longest-prefix match, step by step',
      intro: `The VPC router's decision, reproduced in a few lines of Python with KiranaLoop's private route table plus a VPN route to the Pune warehouse.`,
      tabs: [
        { label: 'Python', lang: 'python', code: `import ipaddress as ip

routes = [                          # destination -> target (private app subnet's table)
    ("10.20.0.0/16", "local"),
    ("192.168.40.0/22", "vgw (VPN to the Pune warehouse)"),
    ("0.0.0.0/0", "nat-gateway"),
]

def lookup(dest):
    d = ip.ip_address(dest)
    matches = [(ip.ip_network(c), t) for c, t in routes if d in ip.ip_network(c)]
    best = max(matches, key=lambda m: m[0].prefixlen)
    cands = ", ".join(f"{n} (/{n.prefixlen})" for n, _ in matches)
    print(f"{dest:<15} candidates: {cands:<52} -> {best[1]}")

for dest in ["10.20.21.9", "192.168.41.17", "52.95.150.10"]:
    lookup(dest)`, run: { id: 'm03-l2-lpm', env: 'python' } }
      ],
      after: `Each packet goes to the most specific matching route. The default route catches only what nothing else matches, which is why adding a more specific route (a VPN range, an endpoint prefix list) changes behaviour without touching the default route.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `An instance in KiranaLoop's public subnet has a private IP only (no public IPv4, no Elastic IP). Its route table has 0.0.0.0/0 → igw and its security group allows outbound HTTPS. Can it download a package from the internet?`, options: [
      { text: 'No: the internet gateway needs a public IPv4 address to translate to, so traffic from a private-only address is not routed out', correct: true, why: 'A public subnet route is necessary but not sufficient; the instance also needs a public IPv4 (or IPv6) address.' },
      { text: 'Yes: the route to the IGW is enough', correct: false, why: 'The IGW does one-to-one NAT for instances with public addresses only.' },
      { text: 'Yes, but only over IPv6', correct: false, why: 'It has no IPv6 address in this scenario.' }
    ] },
    { type: 'fill', prompt: `Complete the route that makes a subnet public for IPv4: destination ___ → target ___`, answers: [['0.0.0.0/0'], ['igw', 'internet gateway', 'igw-…', 're:^igw-?.*$']], explain: 'The default IPv4 route to an internet gateway; for IPv6 it is ::/0 to the IGW (or to an egress-only IGW for outbound only).' },
    { type: 'widget', widget: 'vpc-trace', preset: 'private-to-internet-no-nat', prompt: `Trace a request from the catalogue service to an internet address. Where does it stop and why?`, model: 'At the route table of the private subnet: there is no route for 0.0.0.0/0 (no NAT gateway, no IGW route), so the packet has no path. That is intentional for KiranaLoop: S3 is reached through a gateway endpoint instead.' }
  ],
  mistakes: [
    { mistake: `Adding the internet route to the main route table.`, fix: `Keep the main table private and use custom route tables; otherwise every new subnet becomes public by accident.` },
    { mistake: `Putting all subnets of a tier in one AZ.`, fix: `Create the same tiers in at least two AZs; the load balancer, Auto Scaling group and database need subnets in each.` },
    { mistake: `Expecting the route to the IGW to make an instance reachable.`, fix: `It also needs a public IP or Elastic IP (or IPv6), and the SG and NACL must allow the traffic.` },
    { mistake: `Trying to send traffic between two subnets through a firewall by adding a route for the VPC range.`, fix: `The local route always covers the VPC CIDR. Use more specific subnet routes with a Gateway Load Balancer or Network Firewall endpoint (advanced), or separate VPCs.` },
    { mistake: `Using a NAT gateway for IPv6 outbound access.`, fix: `IPv6 needs no NAT; use an egress-only internet gateway for outbound-only IPv6, at no hourly charge.` }
  ],
  production: [
    `Production VPCs are usually built from code with one route table per subnet tier per AZ (so that, for example, each AZ's private subnets use the NAT gateway in the same AZ and keep traffic local). Naming and tags show the tier (\`kl-rtb-private-a\`) so a reviewer can spot a private subnet with an internet route at a glance. AWS Config rules can flag subnets that auto-assign public IPs or route tables that send 0.0.0.0/0 to an IGW from tiers that should be private.

Isolated subnets for databases are a strong default: even a misconfigured security group cannot expose the database to the internet if there is no route to an internet gateway. KiranaLoop applies the same idea to cost: no NAT gateway at all, because the app tier reaches AWS services through endpoints (lesson 3.5).`
  ],
  deeper: [
    `### Gateway route tables and middle-box routing
A route table can also be associated with an **internet gateway or virtual private gateway** (an *edge association*) to send inbound traffic through a firewall appliance or AWS Network Firewall before it reaches subnets. More specific routes than the VPC CIDR (for individual subnets) are allowed for this purpose, so traffic between subnets can be inspected.

### Blackhole routes and propagation
A route whose target was deleted (a NAT gateway or a peering connection) stays in the table with the state \`blackhole\`, and traffic matching it is dropped: a classic cause of sudden outages. Routes learned from a VPN or Direct Connect through a virtual private gateway can be **propagated** automatically into route tables; static routes take priority over propagated ones for the same prefix.

### Instance-level settings that affect routing
Appliances that forward traffic (NAT instances, firewalls) must have **source/destination check** disabled on their network interface; normal instances keep it on so they drop traffic not addressed to them.`
  ],
  interview: {
    answer: `A subnet lives in one Availability Zone and uses one route table. Every route table has a local route for the VPC CIDR, and the router picks the most specific matching route, longest-prefix match. A subnet is public only because its route table sends 0.0.0.0/0, or ::/0, to an internet gateway; and an instance there still needs a public IP or Elastic IP, plus security groups and NACLs that allow the traffic. Private subnets have no IGW route and reach out, if at all, through a NAT gateway or VPC endpoints; isolated subnets have only the local route, which is where I put databases. For IPv6 outbound-only access I use an egress-only internet gateway.`,
    followups: [
      { q: 'Why keep the main route table private?', a: 'Subnets without an explicit association use the main table, so a private main table means new subnets are private by default instead of accidentally public.' },
      { q: 'What happens to a route whose NAT gateway is deleted?', a: 'It becomes a blackhole route and matching traffic is dropped until the route is fixed.' }
    ]
  },
  recall: {
    line: 'Public = route to an IGW (plus a public IP); private = no IGW route; isolated = local only; most specific route wins.',
    cards: [
      { front: 'What makes a subnet public?', back: 'Its route table has 0.0.0.0/0 (or ::/0) to an internet gateway. Instances still need a public IP or Elastic IP and permissive SG/NACL rules.' },
      { front: 'Longest-prefix match', back: 'The router uses the matching route with the longest prefix (most specific); 0.0.0.0/0 is the last resort.' },
      { front: 'Egress-only internet gateway', back: 'Outbound-only IPv6 access; inbound connections from the internet are blocked; no hourly charge.' },
      { front: 'Main route table good practice', back: 'Keep it private (local only) and use custom tables for public and private tiers.' }
    ]
  },
  quick: [
    { id: 'm03-l2-q1', type: 'single', stem: 'A route table has 10.20.0.0/16 → local, 10.20.20.0/24 → firewall endpoint and 0.0.0.0/0 → nat. Where does a packet to 10.20.20.5 go?', options: [
      { text: 'The firewall endpoint', correct: true, why: '/24 is more specific than /16, so it wins.' },
      { text: 'local', correct: false, why: 'The /16 matches but is less specific.' },
      { text: 'The NAT gateway', correct: false, why: 'The default route matches only when nothing more specific does.' }
    ] },
    { id: 'm03-l2-q2', type: 'multi', stem: 'Which are required for an EC2 instance to be reachable from the internet over IPv4? Choose three.', options: [
      { text: 'A route to an internet gateway in its subnet\'s route table', correct: true, why: 'Without it there is no path.' },
      { text: 'A public IPv4 address or Elastic IP', correct: true, why: 'The IGW translates to it.' },
      { text: 'Security group and NACL rules that allow the traffic', correct: true, why: 'Filters must permit it.' },
      { text: 'A NAT gateway', correct: false, why: 'NAT is for outbound access from private subnets, not inbound reachability.' }
    ] },
    { id: 'm03-l2-q3', type: 'short', stem: 'What is the target of the route that every route table has for the VPC\'s own CIDR?', accept: ['local'], explain: 'The local route lets all subnets in the VPC reach each other.' }
  ],
  refs: [
    { title: 'Configure route tables (Amazon VPC User Guide)', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Route_Tables.html' },
    { title: 'Connect to the internet using an internet gateway', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Internet_Gateway.html' },
    { title: 'Enable outbound IPv6 traffic using an egress-only internet gateway', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/egress-only-internet-gateway.html' }
  ]
}]);
