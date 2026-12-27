/* Lesson 3.4: private egress (NAT gateways in zonal and regional mode, NAT instances, and the
   traffic that needs no NAT at all). */
COURSE.addLessons('m03', [{
  id: 'm03-l4',
  num: '3.4',
  title: 'Private egress: NAT gateways, and when you need none',
  minutes: 60,
  label: 'High priority',
  prereqs: ['m03-l2', 'm03-l3'],
  exam: ['4.4', '3.4', '2.2'],
  simple: `A private subnet has no route to the internet, which is what keeps it private. When a server there must start a connection outwards, for example to call a payment gateway or download a library, a NAT gateway swaps the server's private address for a public one and passes the replies back; nobody on the internet can start a connection inwards. NAT gateways charge for every hour and every gigabyte, so first move the traffic that is really going to AWS services (S3, DynamoDB and others) onto VPC endpoints.`,
  analogy: {
    text: `A NAT gateway works like an office's outgoing courier desk. Staff hand their parcels to the desk, the desk ships them with the office's return address, and when a reply arrives the desk's logbook says whose desk it belongs to. A stranger cannot send a parcel to one particular employee, because the desk only accepts replies to parcels it sent.`,
    limit: `A courier desk charges per parcel to any destination; a NAT gateway charges per gigabyte even for traffic to AWS services in the same Region, which a VPC endpoint carries more cheaply or for free.`
  },
  how: [
    `### What network address translation does
Lesson 3.2 made the app subnets private: their route tables have the local route and nothing for 0.0.0.0/0. Sometimes a private workload still has to start a connection to the internet. KiranaLoop examples: a payments service calling a payment gateway's HTTPS API, a build step downloading Maven dependencies, an instance installing security patches.

**Network address translation (NAT)** does this without making the workload public. When the catalogue service at 10.20.11.15 opens a connection from its ephemeral port 41000 to 203.0.113.50 on port 443, the NAT device rewrites the source to its own public address and a port it chooses, records the pair in a translation table and sends the packet on. The reply comes back to the NAT's public address; the NAT finds the entry, rewrites the destination back to 10.20.11.15:41000 and forwards it. A packet from the internet that matches no entry is dropped, so nothing outside can open a connection inwards. This is **source NAT**, and it is outbound-only by design.

### The classic design: a zonal NAT gateway per AZ
A {{term:NAT gateway}} is AWS's managed NAT device. In its original form, now called **zonal** availability mode, you create it in a **public** subnet of one AZ and give it an {{term:Elastic IP}}. Two routes make it work:

1. The private subnet's route table sends 0.0.0.0/0 to the NAT gateway (target \`nat-…\`).
2. The public subnet's route table, where the NAT gateway lives, sends 0.0.0.0/0 to the internet gateway.

The internet gateway then sees traffic from the NAT gateway's public address, exactly as it would from any public instance (lesson 3.2).`,
    { type: 'diagram', id: 'm03-l4-d1', title: 'Zonal NAT gateways, one per AZ, with S3 on a gateway endpoint', desc: 'The VPC kl-vpc has a public and a private subnet in each of two AZs. Each public subnet holds a NAT gateway with an Elastic IP. The catalogue service in each private subnet sends internet-bound traffic to the NAT gateway in its own AZ, which sends it to the internet gateway and on to the internet. Traffic to Amazon S3 does not use the NAT gateways: it follows the prefix-list route to the S3 gateway endpoint, which has no charge.', w: 5, h: 3,
      groups: [
        { label: 'kl-vpc 10.20.0.0/16', from: [2, 0], to: [3, 2], kind: 'vpc' },
        { label: 'Public 10.20.0.0/24 · 1a', from: [2, 0], to: [2, 0], kind: 'public' },
        { label: 'Public 10.20.1.0/24 · 1b', from: [3, 0], to: [3, 0], kind: 'public' },
        { label: 'Private 10.20.10.0/24 · 1a', from: [2, 1], to: [2, 1], kind: 'private' },
        { label: 'Private 10.20.11.0/24 · 1b', from: [3, 1], to: [3, 1], kind: 'private' }
      ],
      nodes: [
        { id: 'net', label: 'Internet', sub: 'payment gateway, mirrors', icon: 'internet', at: [0, 0] },
        { id: 'igw', label: 'Internet gateway', icon: 'gateway', at: [1, 0] },
        { id: 'nata', label: 'NAT gateway 1a', sub: 'Elastic IP', icon: 'nat', at: [2, 0] },
        { id: 'natb', label: 'NAT gateway 1b', sub: 'Elastic IP', icon: 'nat', at: [3, 0] },
        { id: 'appa', label: 'Catalogue service', sub: '0.0.0.0/0 → NAT 1a', icon: 'server', at: [2, 1], tone: 'accent' },
        { id: 'appb', label: 'Catalogue service', sub: '0.0.0.0/0 → NAT 1b', icon: 'server', at: [3, 1], tone: 'accent' },
        { id: 'vpce', label: 'S3 gateway endpoint', sub: 'prefix-list route, free', icon: 'endpoint', at: [3, 2] },
        { id: 's3', label: 'Amazon S3', icon: 'bucket', at: [4, 2] }
      ],
      edges: [
        { from: 'appa', to: 'nata', label: 'outbound only' }, { from: 'appb', to: 'natb' },
        { from: 'nata', to: 'igw' }, { from: 'natb', to: 'igw' }, { from: 'igw', to: 'net', dir: '<->' },
        { from: 'appa', to: 'vpce', style: 'dashed' }, { from: 'appb', to: 'vpce', style: 'dashed', label: 'S3' }, { from: 'vpce', to: 's3' }
      ] },
    `A zonal NAT gateway is redundant inside its AZ but depends on that AZ. If both AZs' private subnets use the gateway in ap-south-1a and that AZ is impaired, the workloads in ap-south-1b lose internet access too, and while things are healthy every byte they send crosses AZs at {{price:data.interaz.gb}} in each direction. The standard production design is one NAT gateway per AZ, with each AZ's private route table pointing at the gateway in the same AZ.

Limits worth knowing: a NAT gateway starts at 5 Gbps and scales automatically to 100 Gbps; it handles TCP, UDP and ICMP; each of its IPv4 addresses supports up to 55,000 simultaneous connections to each unique destination (destination IP, port and protocol), and a zonal gateway takes up to eight addresses. You cannot attach a security group to a NAT gateway. Control its subnet with a network ACL instead, remembering that it uses ports 1024–65535 for translated connections. A connection that stays idle for 350 seconds or more is dropped, so long-lived connections through NAT need keep-alives.

### Regional NAT gateways
Since November 2025 a NAT gateway can also run in **regional** availability mode. You give it only the VPC: no subnet, and no public subnet anywhere. AWS creates a route table for the gateway with a route to the VPC's internet gateway, and the gateway follows your workloads. When a network interface appears in a new AZ, the gateway expands into that AZ (this can take up to 60 minutes; until then the new AZ's traffic is handled across zones), and it contracts from AZs that have no workloads. Every private route table, in every AZ, points at the same NAT gateway ID.

Two modes manage its addresses: **automatic** (AWS manages the IP addresses and the expansion; the recommended mode) and **manual** (you associate Elastic IPs per AZ and expand and contract it yourself, useful when partners allow-list your addresses). A regional gateway takes up to 32 IP addresses per AZ. It does not do private NAT, and it is not available in constrained AZs.

Read the billing carefully: a regional NAT gateway is charged {{price:vpc.nat.regional.hour}} for **each AZ** it is active in, plus {{price:vpc.nat.regional.gb}} per GB processed. Active in two AZs for a month, it costs the same as two zonal gateways. You buy simpler routing and no public subnet, not a smaller bill.`,
    { type: 'table', caption: 'Three ways to give private subnets outbound IPv4 access', head: ['', 'Zonal NAT gateway', 'Regional NAT gateway', 'NAT instance'], rows: [
      ['Where it runs', 'One public subnet in one AZ', 'The VPC; it expands to the AZs that have workloads', 'An EC2 instance you run in a public subnet'],
      ['Private route tables', 'One per AZ, each pointing at its own AZ\'s gateway', 'Any number, all pointing at one gateway ID', 'Point at the instance\'s network interface'],
      ['Public subnet needed', 'Yes', 'No', 'Yes'],
      ['If an AZ fails', 'Only that AZ loses egress, if routes are per AZ', 'Handled by AWS', 'You build and test the failover'],
      ['IPv4 addresses', 'Up to 8', 'Up to 32 per AZ', 'Whatever you attach to the instance'],
      ['Private NAT', 'Yes', 'No', 'Yes, if you configure it'],
      ['Charges', 'Per hour, per GB processed, public IPv4', 'Per hour for each AZ, per GB processed, public IPv4', 'Instance, EBS volume and public IPv4; no per-GB processing fee'],
      ['Operations', 'Managed by AWS', 'Managed by AWS', 'You patch, monitor, scale and replace it']
    ] },
    `### NAT instances
Before NAT gateways existed, teams ran a **NAT instance**: an EC2 instance in a public subnet with the source/destination check turned off and IP masquerading configured in the operating system. AWS's own NAT AMI is built on Amazon Linux AMI 2018.03, which reached the end of maintenance support on 31 December 2023, so a NAT instance today means building your own image on a current Amazon Linux. It has no per-GB processing fee, which can matter for heavy, steady traffic, but you own the patching, monitoring and failover, and you are capped by the instance type's network bandwidth. Treat it as a cost optimisation for experienced teams, not as the default.

### What a NAT design is charged for`,
    { type: 'table', caption: 'NAT-related charges in ap-south-1', head: ['Charge', 'Price', 'When it applies'], rows: [
      ['NAT gateway-hour (zonal)', '{{price:vpc.nat.zonal.hour}}', 'Every hour the gateway exists, with or without traffic'],
      ['NAT gateway-hour (regional)', '{{price:vpc.nat.regional.hour}}', 'Every hour, for each AZ the gateway is active in'],
      ['Data processed', '{{price:vpc.nat.zonal.gb}}', 'Every GB through the gateway, in either direction, to any destination'],
      ['Public IPv4 address', '{{price:vpc.ipv4.hour}}', 'Each address on the gateway, and each Elastic IP that is attached to nothing'],
      ['Data between AZs', '{{price:data.interaz.gb}}', 'When an instance uses a NAT gateway in another AZ (charged in each direction)'],
      ['Data transfer out', '{{price:data.internet.out.gb}}', 'Bytes sent to the internet, after the free 100 GB a month']
    ] },
    `An idle zonal NAT gateway costs {{cost:vpc.nat.zonal.hour * 730}} a month, plus {{cost:vpc.ipv4.hour * 730}} for its public IPv4 address, before a single byte flows. Two of them, one per AZ, cost {{cost:(vpc.nat.zonal.hour + vpc.ipv4.hour) * 1460}} a month while doing nothing.

### Many private workloads need no NAT at all
Look at where the bytes really go. Most traffic from a private app tier goes to AWS services in the same Region: S3 for images and invoices, DynamoDB, ECR image pulls, CloudWatch Logs, Secrets Manager. None of that needs the internet:

- **Gateway endpoints** for S3 and DynamoDB add a route to a {{term:prefix list}} in your route tables and have no charge at all ({{lesson:m03-l5}}).
- **Interface endpoints** place a private network interface for another AWS service in your subnets, at {{price:vpc.endpoint.interface.hour}} per endpoint per AZ plus {{price:vpc.endpoint.interface.gb}} per GB.
- **IPv6 egress** through an {{term:egress-only internet gateway}} has no hourly or processing charge, for destinations that support IPv6.

Only traffic to real third parties (the payment gateway, a package mirror, GitHub) needs NAT. That is why KiranaLoop's course VPC, kl-vpc, has no NAT gateway: the app tier reaches S3 and DynamoDB through gateway endpoints, and the lab reaches Systems Manager through interface endpoints. When a workload later needs a third-party API, give that workload egress (one NAT gateway per AZ, or one regional NAT gateway) and watch what flows through it.`,
    { type: 'callout', kind: 'cost', title: 'The NAT bill that grows with your success', md: `If KiranaLoop's 900 GB a month of S3 traffic went through a NAT gateway, the processing charge alone would be {{cost:vpc.nat.zonal.gb * 900}} a month, and it would grow with every product image. A gateway endpoint carries the same traffic for nothing. In Cost Explorer this appears under usage types ending in NatGateway-Bytes; it is one of the most common surprise lines on AWS bills.` },
    { type: 'callout', kind: 'interview', title: 'NAT is not a firewall', md: `A NAT gateway blocks unsolicited inbound connections as a side effect, but it does not filter outbound traffic by domain or inspect it. If the rule is "the payments service may call only the payment gateway", use AWS Network Firewall or an egress proxy, and keep security groups tight.` }
  ],
  examples: [
    {
      title: 'Build the classic design: a zonal NAT gateway and its two routes',
      intro: `Against AWS Emulator: a public and a private subnet in ap-south-1a, an internet gateway, an Elastic IP, a NAT gateway, and the routes on both sides. AWS Emulator implements zonal NAT gateways but returns NotImplemented for regional mode, so the second tab is illustrative.`,
      tabs: [
        { label: 'AWS CLI (zonal)', lang: 'bash', code: `VPC_ID=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --query Vpc.VpcId --output text)
PUB_A=$(aws ec2 create-subnet --vpc-id "$VPC_ID" --cidr-block 10.20.0.0/24 --availability-zone ap-south-1a --query Subnet.SubnetId --output text)
APP_A=$(aws ec2 create-subnet --vpc-id "$VPC_ID" --cidr-block 10.20.10.0/24 --availability-zone ap-south-1a --query Subnet.SubnetId --output text)
IGW_ID=$(aws ec2 create-internet-gateway --query InternetGateway.InternetGatewayId --output text)
aws ec2 attach-internet-gateway --internet-gateway-id "$IGW_ID" --vpc-id "$VPC_ID"
RTB_PUB=$(aws ec2 create-route-table --vpc-id "$VPC_ID" --query RouteTable.RouteTableId --output text)
aws ec2 create-route --route-table-id "$RTB_PUB" --destination-cidr-block 0.0.0.0/0 --gateway-id "$IGW_ID" --query Return --output text
aws ec2 associate-route-table --route-table-id "$RTB_PUB" --subnet-id "$PUB_A" --query AssociationState.State --output text
EIP_ALLOC=$(aws ec2 allocate-address --domain vpc --query AllocationId --output text)
NAT_ID=$(aws ec2 create-nat-gateway --subnet-id "$PUB_A" --allocation-id "$EIP_ALLOC" \\
  --tag-specifications 'ResourceType=natgateway,Tags=[{Key=Name,Value=kl-nat-a}]' --query NatGateway.NatGatewayId --output text)
aws ec2 wait nat-gateway-available --nat-gateway-ids "$NAT_ID"
aws ec2 describe-nat-gateways --nat-gateway-ids "$NAT_ID" \\
  --query 'NatGateways[0].{State:State,Mode:AvailabilityMode,Type:ConnectivityType,PrivateIp:NatGatewayAddresses[0].PrivateIp,PublicIp:NatGatewayAddresses[0].PublicIp}' --output table
RTB_APP_A=$(aws ec2 create-route-table --vpc-id "$VPC_ID" --query RouteTable.RouteTableId --output text)
aws ec2 create-route --route-table-id "$RTB_APP_A" --destination-cidr-block 0.0.0.0/0 --nat-gateway-id "$NAT_ID" --query Return --output text
aws ec2 associate-route-table --route-table-id "$RTB_APP_A" --subnet-id "$APP_A" --query AssociationState.State --output text
aws ec2 describe-route-tables --route-table-ids "$RTB_APP_A" \\
  --query 'RouteTables[0].Routes[].[DestinationCidrBlock,GatewayId,NatGatewayId]' --output table`, run: { id: 'm03-l4-zonal', env: 'emulator', transcript: true } },
        { label: 'Regional mode', lang: 'bash', code: `# Regional availability mode (automatic): only the VPC, no subnet and no Elastic IP
NAT_ID=$(aws ec2 create-nat-gateway --vpc-id "$VPC_ID" --availability-mode regional \\
  --tag-specifications 'ResourceType=natgateway,Tags=[{Key=Name,Value=kl-nat}]' \\
  --query NatGateway.NatGatewayId --output text)
aws ec2 wait nat-gateway-available --nat-gateway-ids "$NAT_ID"
# The same target in every AZ's private route table
for RTB in "$RTB_APP_A" "$RTB_APP_B"; do
  aws ec2 create-route --route-table-id "$RTB" --destination-cidr-block 0.0.0.0/0 --nat-gateway-id "$NAT_ID"
done`, illustrative: 'AWS Emulator 1.0.1367 returns NotImplemented for regional availability mode. The commands follow the Amazon VPC User Guide and the AWS CLI 2.44.7 help for create-nat-gateway.' }
      ],
      after: `The NAT gateway sits in the public subnet with a private address from that subnet (10.20.0.x) and the Elastic IP as its public address (the emulator hands out addresses from its own pool). The private route table now has exactly two routes: local for the VPC, and 0.0.0.0/0 to the NAT gateway. It has no route to the internet gateway; only the public route table does. In a real account this design is billed from the moment the NAT gateway exists, which is why the module's lab uses endpoints and no NAT.`
    },
    {
      title: 'Count what each design sends through NAT before you build it',
      intro: `A planning model of one month of KiranaLoop's private traffic. It computes quantities only (gateway-hours, address-hours, and GB through each path); the table after it turns them into money with the course's verified ap-south-1 prices.`,
      tabs: [
        { label: 'Python', lang: 'python', code: `HOURS = 730                      # hours in an average month
AZS = ["ap-south-1a", "ap-south-1b"]

# Planning estimate: GB per month exchanged with each destination (both directions)
flows = [
    ("S3: product images and invoice PDFs", "s3", 900),
    ("ECR image layers (stored in S3)", "s3", 40),
    ("DynamoDB: carts and sessions", "dynamodb", 120),
    ("ECR API and manifests", "ecr", 1),
    ("CloudWatch Logs", "logs", 25),
    ("Secrets Manager and KMS", "secrets", 1),
    ("Payment gateway API", "internet", 6),
    ("OS and library updates", "internet", 10),
]
# Interface endpoints each service needs (each one is billed per AZ)
INTERFACE = {"ecr": ["ecr.api", "ecr.dkr"], "logs": ["logs"], "secrets": ["secretsmanager", "kms"]}

designs = [
    ("A   NAT per AZ for everything", 2, set(), set()),
    ("B   gateway endpoints + NAT per AZ", 2, {"s3", "dynamodb"}, set()),
    ("B1  gateway endpoints + one NAT in 1a", 1, {"s3", "dynamodb"}, set()),
    ("C   gateway + interface endpoints + NAT per AZ", 2, {"s3", "dynamodb"}, {"ecr", "logs", "secrets"}),
]

print(f"{'design':48}{'NAT-h':>7}{'IPv4-h':>7}{'NAT GB':>8}{'xAZ GB':>8}{'VPCE-h':>8}{'VPCE GB':>8}{'free GB':>8}")
for name, nat_azs, gateway, interface in designs:
    nat_gb = sum(gb for _, dest, gb in flows if dest not in gateway | interface)
    free_gb = sum(gb for _, dest, gb in flows if dest in gateway)
    vpce_gb = sum(gb for _, dest, gb in flows if dest in interface)
    vpce_hours = sum(len(INTERFACE[s]) for s in interface) * len(AZS) * HOURS
    # With one NAT gateway, the half of the traffic that starts in the other AZ crosses AZs
    xaz_gb = nat_gb / 2 if nat_azs < len(AZS) else 0
    print(f"{name:48}{nat_azs * HOURS:>7}{nat_azs * HOURS:>7}{nat_gb:>8}{xaz_gb:>8.1f}{vpce_hours:>8}{vpce_gb:>8}{free_gb:>8}")`, run: { id: 'm03-l4-model', env: 'python' } }
      ],
      after: `Turning those quantities into a monthly bill (data transfer out to the internet is the same in every design, so it is left out):

| Design | Monthly cost | What you get |
| --- | --- | --- |
| A: NAT per AZ for everything | {{cost:(vpc.nat.zonal.hour + vpc.ipv4.hour) * 1460 + vpc.nat.zonal.gb * 1103}} | Works, and pays NAT processing on 1,103 GB |
| B: gateway endpoints + NAT per AZ | {{cost:(vpc.nat.zonal.hour + vpc.ipv4.hour) * 1460 + vpc.nat.zonal.gb * 43}} | Same resilience; 1,060 GB moved to free endpoints |
| B1: gateway endpoints + one NAT | {{cost:(vpc.nat.zonal.hour + vpc.ipv4.hour) * 730 + vpc.nat.zonal.gb * 43 + data.interaz.gb * 21.5 * 2}} | Cheapest with NAT, but ap-south-1b's egress depends on ap-south-1a |
| C: all endpoints + NAT per AZ | {{cost:(vpc.nat.zonal.hour + vpc.ipv4.hour) * 1460 + vpc.nat.zonal.gb * 16 + vpc.endpoint.interface.hour * 7300 + vpc.endpoint.interface.gb * 27}} | AWS API calls never touch the internet path, at a higher price |

Three lessons. Gateway endpoints are a pure win: free, and they carry the biggest flows. Interface endpoints are billed per endpoint per AZ, so at KiranaLoop's small volumes five of them cost more than the NAT processing they remove; you add them for security, or when they let you delete the NAT gateways altogether. And one NAT gateway for two AZs halves the fixed cost at the price of resilience, which is a fair trade in a dev account and a poor one in production.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `KiranaLoop has one zonal NAT gateway, in ap-south-1a, and both AZs' private route tables send 0.0.0.0/0 to it. ap-south-1a becomes impaired. What happens to the payment calls from the instances in ap-south-1b?`, options: [
      { text: 'They fail: their only route to the internet goes through a NAT gateway in the impaired AZ.', correct: true, why: 'A zonal NAT gateway lives in one AZ and does not move. The route still points at it, so the calls have nowhere to go until it recovers or someone changes the route.' },
      { text: 'They fail over automatically to a NAT gateway in ap-south-1b.', correct: false, why: 'There is no gateway in ap-south-1b, and zonal gateways do not fail over between AZs. A regional NAT gateway, or one zonal gateway per AZ, avoids this.' },
      { text: 'They go out through the internet gateway directly.', correct: false, why: 'The private route table has no route to the internet gateway, and the instances have no public addresses.' }
    ] },
    { type: 'widget', widget: 'cost-estimator', preset: 'nat-vs-endpoints', prompt: `The preset starts with two zonal NAT gateways carrying all private traffic. Move S3 and DynamoDB onto gateway endpoints, then add interface endpoints for ECR, CloudWatch Logs and Secrets Manager. Which step saves money, and which one adds cost?`, model: `Gateway endpoints save most of the bill: S3 and DynamoDB bytes stop paying NAT processing, and the endpoints themselves are free. Interface endpoints add an hourly charge per endpoint per AZ, which at these small volumes is more than the NAT processing they remove. Add them for security (AWS API calls never use the internet path) or when they let you delete the NAT gateways entirely.` },
    { type: 'fill', prompt: `In the zonal design the private subnet's route table sends 0.0.0.0/0 to the ___, and the public subnet that hosts it sends 0.0.0.0/0 to the ___.`, answers: [['NAT gateway', 'nat gateway', 'nat', 'a nat gateway', 'the nat gateway'], ['internet gateway', 'igw', 'an internet gateway', 'the internet gateway']], explain: `The NAT gateway rewrites addresses; the internet gateway is still the VPC's only door to the internet. Without the second route, translated packets have nowhere to go.` }
  ],
  mistakes: [
    { mistake: `Running one NAT gateway for both AZs in production "to save money".`, fix: `That AZ becomes a dependency for the whole VPC's egress, and the other AZ pays cross-AZ data charges. Use one NAT gateway per AZ with per-AZ route tables, or a regional NAT gateway. A single gateway is a reasonable choice for a dev VPC.` },
    { mistake: `Sending S3 and DynamoDB traffic through the NAT gateway.`, fix: `Add gateway endpoints and their routes. The traffic stays on the AWS network and the NAT processing charge disappears. Confirm with Flow Logs or with the NatGateway-Bytes usage in Cost Explorer.` },
    { mistake: `Creating a zonal NAT gateway in a private subnet.`, fix: `A zonal NAT gateway must sit in a public subnet whose route table sends 0.0.0.0/0 to the internet gateway; otherwise it has no way out. Regional mode needs no subnet at all.` },
    { mistake: `Expecting the NAT gateway to filter outbound traffic, or trying to attach a security group to it.`, fix: `NAT translates addresses; it does not filter by domain and it has no security group. Use security groups on the instances, a network ACL on its subnet, and AWS Network Firewall or a proxy for domain allow-lists.` },
    { mistake: `Deleting the NAT gateway after a lab but leaving its Elastic IP allocated.`, fix: `An Elastic IP attached to nothing is still a public IPv4 address, billed every hour at {{price:vpc.ipv4.hour}}. Release it, and let the sweep script from lesson 1.4 confirm that nothing is left.` }
  ],
  production: `### Running NAT in production
- **Design per AZ.** Zonal gateways need one gateway and one private route table per AZ; a regional gateway needs one ID and fewer routes, and its hourly bill is still per AZ. For KiranaLoop's two AZs the bills match. Choose regional for simpler routing and no public subnet, zonal when you need private NAT or tight control of each AZ's addresses.
- **Stable addresses.** Payment gateways and other partners often allow-list your egress IPs. Use Elastic IPs (zonal gateways, or a regional gateway in manual mode) and treat them as configuration that must never be released by accident.
- **Port exhaustion.** Each IPv4 address on the gateway supports 55,000 simultaneous connections to one destination IP, port and protocol. Thousands of parallel calls to a single payment API can exhaust it. Watch the ErrorPortAllocation metric, reuse connections (HTTP keep-alive and connection pools in the Java HTTP client), and add addresses when needed.
- **Visibility.** CloudWatch metrics for the gateway (BytesOutToDestination, PacketsDropCount, ErrorPortAllocation) and VPC Flow Logs ({{lesson:m03-l7}}) show who uses the NAT. Review the top talkers every month; anything going to AWS service addresses belongs on an endpoint.
- **Egress control.** If security needs domain allow-lists, put AWS Network Firewall or a proxy fleet in the egress path. It adds its own hourly and per-GB charges, so size it with the same model as the example above.`,
  deeper: `### NAT64 and DNS64: IPv6-only subnets that still reach IPv4
An IPv6-only subnet (lesson 3.1) has no IPv4 addresses, but many destinations are still IPv4-only. Two features work together. **DNS64** on the Route 53 VPC Resolver (formerly Route 53 Resolver, the VPC's DNS server; lesson 3.6) answers with a synthesised IPv6 address in the 64:ff9b::/96 range when a name has only an IPv4 (A) record. A route for 64:ff9b::/96 to a NAT gateway sends that traffic to the gateway, which performs **NAT64**: it translates the IPv6 packet to IPv4 using its own IPv4 address and translates the reply back. Destinations that support IPv6 need none of this; they use the egress-only internet gateway.

### Return to sender
You cannot send traffic from a peered VPC through your NAT gateway to the internet (peering is not transitive, lesson 3.6). The other direction works: a NAT gateway can send traffic through a peering connection, and replies come back to the gateway even without return routes in the destination VPC. If you do not want that, block it with network ACLs.

### Private NAT
A NAT gateway with connectivity type **private** has no Elastic IP and never reaches the internet. It translates addresses for traffic to other VPCs or to on-premises networks through a transit gateway or a virtual private gateway, which helps when two networks with overlapping CIDRs must talk. Only zonal mode supports it.`,
  interview: {
    answer: `Private subnets have no internet route, so outbound access needs NAT. Before adding it, I check where the bytes go. Traffic to S3 and DynamoDB can use free gateway endpoints, other AWS APIs can use interface endpoints, and IPv6 can leave through an egress-only internet gateway. NAT is for what is left, usually third-party APIs. For that I'd use one zonal NAT gateway per AZ, with each AZ routing to its own, or a regional NAT gateway, which follows workloads across AZs behind a single ID. Both are billed per hour per AZ plus per GB, so I'd watch the NAT bytes in Cost Explorer and Flow Logs and move anything AWS-bound onto endpoints.`,
    followups: [
      { q: 'A partner wants a fixed list of your outbound IP addresses. How do you provide it?', a: 'Give the NAT gateways Elastic IPs (zonal gateways, or a regional gateway in manual mode) and publish those addresses. Include every AZ\'s address, because traffic leaves from the AZ it starts in, keep enough addresses for the connection volume, and protect them from accidental release.' },
      { q: 'The NAT gateway\'s ErrorPortAllocation metric is rising. What is happening, and what do you do?', a: 'The gateway is running out of source ports for one destination: each IPv4 address supports 55,000 simultaneous connections to the same destination IP, port and protocol. Reuse connections with keep-alive and pooling, close idle ones, and add secondary IP addresses to the gateway (up to 8 for zonal, 32 per AZ for regional).' }
    ]
  },
  recall: {
    line: 'Private subnet → NAT gateway (in a public subnet, or regional) → internet gateway; billed per hour per AZ and per GB; put AWS-bound traffic on endpoints first.',
    cards: [
      { front: 'Which two routes make a zonal NAT gateway work?', back: 'Private route table: 0.0.0.0/0 → nat-…. The public subnet that hosts the gateway: 0.0.0.0/0 → igw-….' },
      { front: 'How is a regional NAT gateway billed?', back: 'Per hour for each AZ it is active in, plus per GB processed. In two AZs it costs the same as two zonal gateways.' },
      { front: 'Which KiranaLoop traffic never needs NAT?', back: 'S3 and DynamoDB (gateway endpoints, free), other AWS APIs (interface endpoints) and IPv6 (egress-only internet gateway).' },
      { front: 'Why one zonal NAT gateway per AZ?', back: 'So an AZ failure affects only that AZ, and no traffic pays cross-AZ data charges.' }
    ]
  },
  quick: [
    { id: 'm03-l4-q1', type: 'single', stem: `KiranaLoop's private instances upload invoice PDFs to S3 through a NAT gateway. Which change removes the NAT data processing charge for that traffic?`, options: [
      { text: 'Add an S3 gateway endpoint and its route to the private route tables', correct: true, why: 'The prefix-list route sends S3 traffic to the endpoint, which has no hourly or per-GB charge.' },
      { text: 'Move the NAT gateway into the same AZ as the instances', correct: false, why: 'That avoids cross-AZ charges, but every GB through the NAT gateway is still processed and billed.' },
      { text: 'Switch the NAT gateway to regional availability mode', correct: false, why: 'Regional mode changes routing and AZ handling; the per-GB processing charge is the same.' },
      { text: 'Give the instances public IPv4 addresses', correct: false, why: 'That needs an internet gateway route, can expose the instances if a security group allows inbound traffic, and adds an hourly charge per address.' }
    ] },
    { id: 'm03-l4-q2', type: 'multi', stem: 'Which statements about a regional NAT gateway are true?', options: [
      { text: 'It does not need a public subnet.', correct: true, why: 'You give it only the VPC; AWS creates its route table with a route to the internet gateway.' },
      { text: 'It is billed per hour for each AZ it is active in.', correct: true, why: 'Two active AZs for an hour are two NAT gateway-hours.' },
      { text: 'One NAT gateway ID can be the target for private subnets in every AZ.', correct: true, why: 'That is its main design benefit: one route entry works everywhere.' },
      { text: 'It supports private NAT between overlapping networks.', correct: false, why: 'Private NAT needs a zonal NAT gateway.' },
      { text: 'It is billed once per hour, however many AZs it spans.', correct: false, why: 'The hourly charge applies per AZ.' }
    ] },
    { id: 'm03-l4-q3', type: 'short', stem: 'A network ACL protects the subnet of a zonal NAT gateway. Which TCP port range must it allow for the gateway\'s translated connections? Answer as low-high.', accept: ['1024-65535', 're:^1024 ?(-|–|to) ?65535$'], explain: 'NAT gateways use ports 1024–65535 as the source ports of translated connections, so the replies arrive on those ports and the network ACL must allow them in both directions where relevant.' }
  ],
  refs: [
    { title: 'NAT gateways (Amazon VPC User Guide)', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-gateway.html' },
    { title: 'Regional NAT gateways for automatic multi-AZ expansion', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateways-regional.html' },
    { title: 'Amazon VPC pricing', url: 'https://aws.amazon.com/vpc/pricing/' }
  ]
}]);
