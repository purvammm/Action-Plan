/* Lesson 3.6 (30 minutes): connecting networks and hybrid DNS. */
COURSE.addLessons('m03', [{
  id: 'm03-l6',
  num: '3.6',
  title: 'Connecting networks and hybrid DNS',
  minutes: 30,
  label: 'Core',
  prereqs: ['m03-l5'],
  exam: ['3.4', '2.2', '4.4'],
  simple: `Sometimes one VPC must talk to another VPC, or to an office or warehouse network. VPC peering is a private link between exactly two VPCs. A transit gateway is a hub that many VPCs, VPN tunnels and Direct Connect circuits plug into. Site-to-Site VPN is an encrypted tunnel over the internet; Direct Connect is a private circuit into AWS. Route 53 VPC Resolver (formerly Route 53 Resolver) endpoints make names resolve across these links in both directions.`,
  analogy: {
    text: `Peering is a private footbridge between two buildings: quick, and free to walk across, but every pair of buildings needs its own bridge, and you cannot walk through building B to reach building C. A transit gateway is a metro interchange: every line connects at one station, and the station's route maps decide which lines can reach which.`,
    limit: `A metro interchange does not bill each line by the hour; a transit gateway charges for every attachment per hour and for every GB that passes through it.`
  },
  how: [
    `### VPC peering
A {{term:VPC peering}} connection joins two VPCs, in the same or different accounts and Regions. One side requests, the other accepts, and then **both** sides add routes for the other's CIDR with the peering connection (pcx-…) as the target. Security groups in the same Region can reference security groups in the peer VPC.

Three rules shape every design:
- **No overlapping CIDRs.** This is why lesson 3.1 planned 10.20.0.0/16 with the rest of the 10.0.0.0/8 range in mind.
- **Not transitive.** If A peers with B and B peers with C, A still cannot reach C.
- **No edge-to-edge routing.** A cannot use B's internet gateway, NAT gateway, VPN connection or gateway endpoint.

Peering has no hourly charge. Data over a peering connection within one AZ is free; across AZs it is charged at the normal inter-AZ rate, and across Regions at inter-Region rates. For two or three VPCs, or a pair with heavy traffic, it is the cheapest option.

### Transit Gateway
An {{term:Transit Gateway}} is a regional router. You attach VPCs (through one small subnet per AZ, usually a /28), Site-to-Site VPN connections, Direct Connect gateways and peered transit gateways in other Regions. Each attachment is **associated** with one transit gateway route table, which decides where traffic arriving from that attachment can go, and can **propagate** its routes into one or more tables. Separate tables give segmentation: kl-prod and kl-dev can both reach kl-shared and the warehouse VPN, but not each other. In each VPC you still add subnet routes to the transit gateway, for example 10.0.0.0/8 → tgw-….

Pricing is {{price:vpc.tgw.attachment.hour}} per attachment-hour plus {{price:vpc.tgw.gb}} per GB processed; four attachments for a month cost {{cost:vpc.tgw.attachment.hour * 730 * 4}} before any traffic.`,
    { type: 'diagram', id: 'm03-l6-d1', title: 'A transit gateway hub with two route tables', desc: 'A transit gateway in ap-south-1 has four attachments: kl-prod, kl-dev, kl-shared (shared services) and a Site-to-Site VPN to the Pune warehouse. The prod route table lets kl-prod reach kl-shared and the warehouse; the dev route table lets kl-dev reach kl-shared only. kl-prod and kl-dev cannot reach each other.', w: 5, h: 3,
      groups: [
        { label: 'ap-south-1', from: [0, 0], to: [3, 2], kind: 'region' },
        { label: 'On-premises', from: [4, 1], to: [4, 1], kind: 'onprem' }
      ],
      nodes: [
        { id: 'prod', label: 'kl-prod VPC', sub: '10.20.0.0/16', icon: 'region', at: [0, 0] },
        { id: 'dev', label: 'kl-dev VPC', sub: '10.21.0.0/16', icon: 'region', at: [0, 2] },
        { id: 'tgw', label: 'Transit gateway', sub: 'prod and dev route tables', icon: 'router', at: [1, 1], tone: 'accent' },
        { id: 'shared', label: 'kl-shared VPC', sub: '10.30.0.0/16', icon: 'region', at: [3, 0] },
        { id: 'vpn', label: 'Site-to-Site VPN', sub: 'two IPsec tunnels', icon: 'lock', at: [3, 1] },
        { id: 'wh', label: 'Pune warehouse', sub: '192.168.40.0/22', icon: 'building', at: [4, 1] }
      ],
      edges: [
        { from: 'prod', to: 'tgw', dir: '<->' }, { from: 'dev', to: 'tgw', dir: '<->' },
        { from: 'tgw', to: 'shared', dir: '<->' }, { from: 'tgw', to: 'vpn', dir: '<->' }, { from: 'vpn', to: 'wh', dir: '<->', label: 'internet' }
      ] },
    `### Connecting an office or warehouse`,
    { type: 'table', caption: 'Site-to-Site VPN and Direct Connect', head: ['', 'Site-to-Site VPN', 'Direct Connect'], rows: [
      ['What it is', 'Two IPsec tunnels over the internet to two AWS endpoints', 'A private circuit from a Direct Connect location into AWS'],
      ['Time to set up', 'Minutes to hours', 'Weeks (circuit, cross-connect, partner)'],
      ['Bandwidth', 'Up to 1.25 Gbps per tunnel; up to 5 Gbps with Large Bandwidth Tunnels on a transit gateway', 'Dedicated ports of 1, 10, 100 or 400 Gbps, or hosted connections from partners'],
      ['Encryption', 'Always (IPsec)', 'Not by default: use MACsec where supported, or run a VPN over it'],
      ['Charges', '{{price:vpc.vpn.connection.hour}} per connection-hour, plus data transfer out', 'Port-hours plus data transfer out at lower per-GB rates'],
      ['Resilience', 'Two tunnels per connection; add a second customer device', 'At least two connections at two locations, or a VPN as backup']
    ] },
    `KiranaLoop's Pune warehouse runs its warehouse management system on premises. A Site-to-Site VPN to the transit gateway is enough today; Direct Connect becomes worth it when the traffic is large and steady or latency must be predictable.

### Hybrid DNS with Route 53 VPC Resolver
Every VPC has the {{term:Route 53 VPC Resolver}} ("the Resolver" for short) at its base address plus two (10.20.0.2 in kl-vpc). It answers public names, VPC names and the private hosted zones associated with the VPC, but only for clients inside the VPC. Two kinds of endpoint extend it:
- An **inbound endpoint** gives the Resolver IP addresses in your subnets (at least two, in two AZs). The warehouse DNS servers conditionally forward aws.kiranaloop.internal to those addresses, so on-premises systems can resolve private names in AWS.
- An **outbound endpoint** plus **forwarding rules** send queries for on-premises names, such as wms.pune.kiranaloop.local, from the VPC to the warehouse DNS servers. Rules can be shared with other accounts through AWS RAM.

### VPC Lattice, for awareness
Amazon VPC Lattice works one level up: you register services (HTTP, HTTPS, gRPC, and TCP resources such as databases), join VPCs to a service network, and control access with IAM-style auth policies, across accounts and even with overlapping CIDRs. It suits large organisations with many teams publishing services. This course uses load balancers and PrivateLink instead.`,
    { type: 'callout', kind: 'interview', title: 'Peering or Transit Gateway?', md: `Peering for a few VPCs or one heavy pair (no hourly fee, no processing fee). Transit Gateway once you need many VPCs, shared VPN or Direct Connect, central inspection, or segmentation with separate route tables. The usual follow-up is cost: a transit gateway adds an attachment-hour per VPC and a per-GB charge that peering does not have.` }
  ],
  examples: [
    {
      title: 'Peering, an overlap failure, and a transit gateway route table',
      intro: `Against AWS Emulator: peer kl-vpc with a shared-services VPC, try to peer it with a distributor VPC that also chose 10.20.0.0/16, then build a transit gateway with its own route table and let two VPC attachments propagate their CIDRs into it.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `KL_VPC=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --query Vpc.VpcId --output text)
SHARED_VPC=$(aws ec2 create-vpc --cidr-block 10.30.0.0/16 --query Vpc.VpcId --output text)
DIST_VPC=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --query Vpc.VpcId --output text)
PCX_ID=$(aws ec2 create-vpc-peering-connection --vpc-id "$KL_VPC" --peer-vpc-id "$SHARED_VPC" \\
  --query VpcPeeringConnection.VpcPeeringConnectionId --output text)
aws ec2 accept-vpc-peering-connection --vpc-peering-connection-id "$PCX_ID" --query VpcPeeringConnection.Status.Code --output text
BAD_ID=$(aws ec2 create-vpc-peering-connection --vpc-id "$KL_VPC" --peer-vpc-id "$DIST_VPC" \\
  --query VpcPeeringConnection.VpcPeeringConnectionId --output text)
aws ec2 describe-vpc-peering-connections --vpc-peering-connection-ids "$BAD_ID" --query 'VpcPeeringConnections[0].Status' --output yaml
TGW_ID=$(aws ec2 create-transit-gateway --description kl-tgw \\
  --options DefaultRouteTableAssociation=disable,DefaultRouteTablePropagation=disable --query TransitGateway.TransitGatewayId --output text)
KL_TGW_SUBNET=$(aws ec2 create-subnet --vpc-id "$KL_VPC" --cidr-block 10.20.30.0/28 --availability-zone ap-south-1a --query Subnet.SubnetId --output text)
SH_TGW_SUBNET=$(aws ec2 create-subnet --vpc-id "$SHARED_VPC" --cidr-block 10.30.30.0/28 --availability-zone ap-south-1a --query Subnet.SubnetId --output text)
ATT_KL=$(aws ec2 create-transit-gateway-vpc-attachment --transit-gateway-id "$TGW_ID" --vpc-id "$KL_VPC" --subnet-ids "$KL_TGW_SUBNET" \\
  --query TransitGatewayVpcAttachment.TransitGatewayAttachmentId --output text)
ATT_SH=$(aws ec2 create-transit-gateway-vpc-attachment --transit-gateway-id "$TGW_ID" --vpc-id "$SHARED_VPC" --subnet-ids "$SH_TGW_SUBNET" \\
  --query TransitGatewayVpcAttachment.TransitGatewayAttachmentId --output text)
TGW_RTB=$(aws ec2 create-transit-gateway-route-table --transit-gateway-id "$TGW_ID" \\
  --query TransitGatewayRouteTable.TransitGatewayRouteTableId --output text)
for ATT in "$ATT_KL" "$ATT_SH"; do
  aws ec2 associate-transit-gateway-route-table --transit-gateway-route-table-id "$TGW_RTB" --transit-gateway-attachment-id "$ATT" --query Association.State --output text
  aws ec2 enable-transit-gateway-route-table-propagation --transit-gateway-route-table-id "$TGW_RTB" --transit-gateway-attachment-id "$ATT" --query Propagation.State --output text
done
aws ec2 search-transit-gateway-routes --transit-gateway-route-table-id "$TGW_RTB" --filters Name=type,Values=propagated \\
  --query 'Routes[].[DestinationCidrBlock,Type,State]' --output table`, run: { id: 'm03-l6-connect', env: 'emulator', transcript: true } }
      ],
      after: `The first peering connection moves on to provisioning (and then active); the second one fails at once because both VPCs use 10.20.0.0/16, which is exactly the problem careful CIDR planning avoids. In the transit gateway route table each VPC attachment has propagated its own CIDR, so traffic from either attachment can reach the other. A separate route table for a dev VPC, with only the shared-services route propagated into it, is how you would keep dev and prod apart.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `kl-dev (10.21.0.0/16) peers with kl-shared (10.30.0.0/16), and kl-shared peers with kl-prod (10.20.0.0/16). All route tables have routes for their direct peers. Can an instance in kl-dev reach the database in kl-prod?`, options: [
      { text: 'No: peering is not transitive, so kl-shared does not forward traffic between its peers.', correct: true, why: 'Each peering connection only carries traffic between its own two VPCs. kl-dev would need its own peering with kl-prod, or all three would attach to a transit gateway.' },
      { text: 'Yes, if kl-dev adds a route for 10.20.0.0/16 pointing at its peering connection with kl-shared.', correct: false, why: 'The route can be created, but kl-shared will not forward the packets to its other peering connection.' },
      { text: 'Yes, because all three VPCs are in the same account and Region.', correct: false, why: 'Accounts and Regions do not change the rule; peering is always point to point.' }
    ] },
    { type: 'mcq', prompt: `The Pune warehouse's servers must resolve orders.aws.kiranaloop.internal, a record in a private hosted zone associated with kl-vpc. What must KiranaLoop create?`, options: [
      { text: 'A Route 53 Resolver inbound endpoint in kl-vpc, and a conditional forwarder on the warehouse DNS servers that points at its IP addresses', correct: true, why: 'Inbound endpoints are how DNS queries from outside the VPC reach the Resolver, which can answer from the private hosted zone.' },
      { text: 'A Route 53 Resolver outbound endpoint with a forwarding rule for aws.kiranaloop.internal', correct: false, why: 'Outbound endpoints send queries from the VPC to other DNS servers, the opposite direction.' },
      { text: 'A public hosted zone with the same records', correct: false, why: 'That would publish private addresses to the whole internet and still not be the private zone.' }
    ] }
  ],
  mistakes: [
    { mistake: `Planning to reach kl-prod from kl-dev "through" a shared VPC that both are peered with.`, fix: `Peering is not transitive and has no edge-to-edge routing. Add a direct peering, or move to a transit gateway with route tables that express who may reach whom.` },
    { mistake: `Adding the peering connection or transit gateway attachment but forgetting the subnet routes (or the return routes) in one of the VPCs.`, fix: `Routes are needed on both sides. Check each subnet's route table for the other network's CIDR, and the security groups and NACLs for the other side's addresses.` },
    { mistake: `Assuming Direct Connect traffic is encrypted.`, fix: `A Direct Connect circuit is private but not encrypted by default. Use MACsec where it is supported, run a Site-to-Site VPN over the circuit, or rely on TLS end to end.` }
  ],
  production: `Large organisations usually run a hub-and-spoke network owned by a platform team: a transit gateway in each Region (peered between Regions), a shared-services VPC with interface endpoints and DNS, a dedicated inspection VPC with AWS Network Firewall for traffic between segments, and route tables that encode the segmentation rules. VPCs are created from an address plan managed in Amazon VPC IPAM so CIDRs never overlap. Hybrid links come in pairs: two Direct Connect connections at different locations, or Direct Connect with a VPN as backup, monitored with CloudWatch alarms on tunnel and BGP state. Cost reviews look at transit gateway attachment-hours and processing, which grow with every VPC, and at inter-AZ and inter-Region transfer.`,
  deeper: `### How route tables and BGP meet
VPN and Direct Connect learn on-premises routes through BGP and can propagate them into VPC route tables (with a virtual private gateway) or transit gateway route tables. When the same prefix arrives by several paths, AWS prefers the most specific route first, then static routes over propagated ones, and among propagated routes Direct Connect over VPN. Knowing this order explains why a VPN backup stays idle while the Direct Connect path is up.

### Inspecting traffic between segments
To force traffic between VPCs through a firewall, route each spoke's transit gateway table to an inspection VPC attachment, and enable **appliance mode** on that attachment so both directions of a flow use the same AZ. Without appliance mode, stateful firewalls in different AZs can see only half of a connection and drop it.`,
  interview: {
    answer: `For two or three VPCs I'd use peering: it is point to point, has no hourly or processing charge, and only needs non-overlapping CIDRs and routes on both sides. It is not transitive, so as the number of VPCs grows I'd move to a transit gateway as a regional hub, with separate route tables for segmentation, for example prod and dev both reaching shared services but not each other. On-premises sites connect to the same transit gateway with Site-to-Site VPN first, and Direct Connect when traffic is large or latency must be predictable, always in pairs. For names across the link I'd use Route 53 Resolver inbound and outbound endpoints.`,
    followups: [
      { q: 'Two VPCs you must connect have overlapping CIDRs. What are your options?', a: 'Peering and plain transit gateway routing will not work. Expose only the needed service through PrivateLink, which ignores overlaps; or translate addresses with a private NAT gateway in a routable subnet; or, longer term, re-address one VPC from an IPAM plan.' },
      { q: 'Why does a transit gateway attachment need its own subnets?', a: 'The transit gateway places a network interface in one subnet per AZ you choose. Small dedicated subnets (/28) keep those interfaces separate from workloads, so their route tables and NACLs can be managed for transit traffic only.' }
    ]
  },
  recall: {
    line: 'Peering: two VPCs, no overlap, not transitive, no hourly fee. Transit Gateway: regional hub with route tables, per attachment-hour and per GB. VPN: IPsec over the internet; Direct Connect: private circuit. Resolver inbound = into AWS, outbound = out of AWS.',
    cards: [
      { front: 'Name the three rules of VPC peering.', back: 'No overlapping CIDRs; not transitive; no edge-to-edge routing through the peer\'s gateways.' },
      { front: 'What do association and propagation mean in a transit gateway route table?', back: 'Association: which table is used for traffic arriving from an attachment. Propagation: the attachment\'s routes are added to a table automatically.' },
      { front: 'Which Resolver endpoint lets on-premises servers resolve private names in AWS?', back: 'An inbound endpoint (with a conditional forwarder on the on-premises DNS servers).' }
    ]
  },
  quick: [
    { id: 'm03-l6-q1', type: 'single', stem: 'Six VPCs and the Pune warehouse VPN must all reach a shared-services VPC, but the dev VPCs must not reach the prod VPCs. What fits best?', options: [
      { text: 'A transit gateway with separate route tables for prod and dev', correct: true, why: 'Route tables per segment express exactly who may reach whom, and the VPN attaches to the same hub.' },
      { text: 'A full mesh of VPC peering connections', correct: false, why: 'Peering cannot carry the warehouse VPN to other VPCs (no edge-to-edge routing), and a mesh grows quickly and is hard to segment.' },
      { text: 'One large VPC with a subnet per team', correct: false, why: 'It removes the isolation between dev and prod that separate VPCs and accounts give you.' },
      { text: 'PrivateLink endpoint services for every VPC', correct: false, why: 'PrivateLink exposes individual services one way; it does not give general network connectivity to on-premises.' }
    ] },
    { id: 'm03-l6-q2', type: 'multi', stem: 'Which statements about VPC peering are true?', options: [
      { text: 'The two VPCs cannot have overlapping CIDRs.', correct: true, why: 'Routing between them would be ambiguous, so the connection fails.' },
      { text: 'It has no hourly charge.', correct: true, why: 'You pay only for data transfer where it applies (across AZs or Regions).' },
      { text: 'An instance can reach the internet through the peer VPC\'s NAT gateway.', correct: false, why: 'Peering does not allow edge-to-edge routing through the peer\'s gateways.' },
      { text: 'If A peers with B and B peers with C, A can reach C.', correct: false, why: 'Peering is not transitive.' }
    ] },
    { id: 'm03-l6-q3', type: 'short', stem: 'Which Route 53 Resolver endpoint direction forwards DNS queries from your VPC to the warehouse\'s DNS servers? Answer in one word.', accept: ['outbound', 're:^outbound( endpoint)?$'], explain: 'An outbound endpoint, used by forwarding rules for the on-premises domain, sends queries from the VPC to the on-premises DNS servers.' }
  ],
  refs: [
    { title: 'How AWS Transit Gateway works', url: 'https://docs.aws.amazon.com/vpc/latest/tgw/how-transit-gateways-work.html' },
    { title: 'VPC peering basics', url: 'https://docs.aws.amazon.com/vpc/latest/peering/vpc-peering-basics.html' },
    { title: 'Resolving DNS queries between VPCs and your network', url: 'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/resolver.html' }
  ]
}]);
