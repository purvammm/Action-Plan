COURSE.addLessons('m03', [{
  id: 'm03-l1',
  num: '3.1',
  title: 'CIDR planning, public IPv4 cost and IPv6',
  minutes: 60,
  label: 'Core',
  prereqs: ['m01-l2'],
  exam: ['3.4', '4.4'],
  simple: `A VPC is your private network in a Region, and you give it a range of IP addresses written in CIDR notation, such as 10.20.0.0/16. You then cut that range into subnets, one or more per Availability Zone. Plan the ranges once, with room to grow and no overlap with networks you may connect later, because changing them afterwards is painful. Every public IPv4 address is charged by the hour, which is one reason to keep most of the network private.`,
  analogy: {
    text: `Think of a new township planned by a developer near Pune. The township gets a block of plot numbers (the VPC range); each sector (subnet) gets a contiguous run of those numbers in one area (AZ). Planners leave empty sectors for future towers and make sure their plot numbers never clash with the neighbouring township's, because a shared road between them would otherwise confuse every postman.`,
    limit: `Plot numbers are just labels; IP ranges decide routing, so an overlap does not merely confuse people, it makes some connections impossible to route at all.`
  },
  how: [
    `### CIDR from first principles
An IPv4 address is 32 bits, written as four bytes in decimal: \`10.20.11.15\` is \`00001010.00010100.00001011.00001111\`. **CIDR notation** \`10.20.0.0/16\` means "the first 16 bits are fixed (the network part); the remaining 16 bits vary (the host part)". The number of addresses is 2^(32 − prefix):

| Prefix | Addresses | Typical use |
|---|---|---|
| /16 | 65,536 | A whole VPC (the largest IPv4 VPC block AWS allows) |
| /20 | 4,096 | A big subnet for containers or Lambda in a VPC |
| /24 | 256 | A common subnet size |
| /28 | 16 | The smallest subnet AWS allows |

A bigger prefix number means a *smaller* network. Each step of one bit halves it: a /16 holds two /17s, four /18s, or 256 /24s.

### Private ranges
Inside a VPC you use the **RFC 1918** private ranges, which are never routed on the public internet: \`10.0.0.0/8\`, \`172.16.0.0/12\` and \`192.168.0.0/16\` (\`100.64.0.0/10\`, RFC 6598, is also allowed and sometimes used for containers). The default VPC that AWS creates in each Region uses \`172.31.0.0/16\`; most companies avoid that range for their own VPCs.

### Five addresses AWS keeps in every subnet
In every IPv4 subnet AWS reserves five addresses. For \`10.20.10.0/24\`: \`.0\` (network address), \`.1\` (the VPC router), \`.2\` (the Amazon DNS server), \`.3\` (reserved for future use) and \`.255\` (broadcast address, unused but reserved). So a /24 has **251** usable addresses and a /28 only **11**.

### Planning for growth and for connections you have not made yet
The two rules that save months of rework later:

1. **Size for growth.** Containers on Fargate and Lambda functions in a VPC each take an IP address per task or network interface. A /24 per AZ fills up faster than you expect.
2. **Never overlap** with any network you might connect: other VPCs (peering and Transit Gateway cannot route between overlapping ranges), the office network, a distributor's data centre over VPN. Keep a central register of allocated ranges (AWS VPC IP Address Manager, IPAM, automates this in organisations).

KiranaLoop's plan from the course conventions: \`kl-vpc\` = \`10.20.0.0/16\` in two AZs, with /24 subnets: public \`10.20.0.0/24\` and \`10.20.1.0/24\`, private (app) \`10.20.10.0/24\` and \`10.20.11.0/24\`, isolated (data) \`10.20.20.0/24\` and \`10.20.21.0/24\`. Six /24s use a small fraction of the /16, leaving room for a third AZ and new tiers, and the numbering (0–1 public, 10–11 app, 20–21 data) makes routes and rules easy to read.`,
    { type: 'widget', widget: 'cidr-planner', preset: 'kl-vpc', caption: 'Split 10.20.0.0/16 into subnets per AZ and tier; switch on the binary view to see where the network bits end.' },
    `### Public IPv4 addresses cost money
Since 2024 AWS charges for **every public IPv4 address**, attached or idle: {{price:vpc.ipv4.hour}}, which is {{cost:vpc.ipv4.hour * 730}} a month per address. That includes the public IPs of EC2 instances, Elastic IP addresses, NAT gateways and internet-facing load balancers (one per AZ). The cheapest IPv4 address is the one you never allocate: keep application servers in private subnets, put one load balancer in front, and reach AWS services through VPC endpoints (lesson 3.5).

### IPv6: plenty of addresses, different defaults
A VPC can also have an **IPv6** block: Amazon provides a /56, and each subnet usually gets a /64 (2^64 addresses, so you never run out; sizes from /44 to /64 in steps of four bits are allowed). IPv6 addresses are globally unique and there is no NAT: whether an instance can be reached from the internet is controlled by routes, security groups and NACLs, not by "private" ranges. Options:

- **Dual-stack** subnets have both IPv4 and IPv6 (the common choice today).
- **IPv6-only** subnets have no IPv4 at all; reaching IPv4-only services needs DNS64 and NAT64 through a NAT gateway.
- For outbound-only IPv6 (servers that call out but must not be called), an **egress-only internet gateway** does the job of a NAT for IPv6, with no hourly charge (lesson 3.2).`
  ],
  examples: [
    {
      title: 'CIDR maths with Python',
      intro: `Python's standard \`ipaddress\` module is the quickest calculator you have in WSL. It shows the binary form, splits the VPC into /24s, applies the five AWS reserves and checks for overlaps.`,
      tabs: [
        { label: 'Python', lang: 'python', code: `import ipaddress as ip

vpc = ip.ip_network("10.20.0.0/16")
addr = ip.ip_address("10.20.11.15")
print("address in binary:", ".".join(f"{b:08b}" for b in addr.packed))
print("VPC size:", vpc.num_addresses, "addresses; /24 subnets that fit:", len(list(vpc.subnets(new_prefix=24))))

plan = {"public-a": "10.20.0.0/24", "public-b": "10.20.1.0/24", "app-a": "10.20.10.0/24",
        "app-b": "10.20.11.0/24", "data-a": "10.20.20.0/24", "data-b": "10.20.21.0/24"}
for name, cidr in plan.items():
    net = ip.ip_network(cidr)
    print(f"{name:<9} {cidr:<15} usable in AWS: {net.num_addresses - 5}  router: {net.network_address + 1}  DNS: {net.network_address + 2}")

for other in ["10.20.128.0/17", "10.21.0.0/16", "172.31.0.0/16"]:
    print(f"{other:<15} overlaps kl-vpc: {vpc.overlaps(ip.ip_network(other))}")`, run: { id: 'm03-l1-cidr', env: 'python' } }
      ],
      after: `A /24 gives 251 usable addresses after the reserves. 10.20.128.0/17 sits inside kl-vpc, so a VPN to a site using it could never route correctly; 10.21.0.0/16 and the default 172.31.0.0/16 are safe neighbours.`
    },
    {
      title: 'Create the VPC with an IPv6 block and test the limits',
      intro: `Against AWS Emulator: create kl-vpc with an Amazon-provided IPv6 /56, create a /24 subnet, read its available address count, then try two invalid subnets.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `VPC_ID=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --amazon-provided-ipv6-cidr-block \\
  --tag-specifications 'ResourceType=vpc,Tags=[{Key=Name,Value=kl-vpc},{Key=project,Value=kiranaloop}]' \\
  --query Vpc.VpcId --output text)
aws ec2 describe-vpcs --vpc-ids "$VPC_ID" \\
  --query 'Vpcs[0].{IPv4:CidrBlock,IPv6:Ipv6CidrBlockAssociationSet[0].Ipv6CidrBlock}'
SUBNET_ID=$(aws ec2 create-subnet --vpc-id "$VPC_ID" --cidr-block 10.20.10.0/24 \\
  --availability-zone ap-south-1a --query Subnet.SubnetId --output text)
aws ec2 describe-subnets --subnet-ids "$SUBNET_ID" \\
  --query 'Subnets[0].{Cidr:CidrBlock,AZ:AvailabilityZone,FreeIPs:AvailableIpAddressCount}'
aws ec2 create-subnet --vpc-id "$VPC_ID" --cidr-block 10.20.10.128/25
aws ec2 create-subnet --vpc-id "$VPC_ID" --cidr-block 10.20.30.0/29`, run: { id: 'm03-l1-vpc', env: 'emulator', transcript: true, expectExit: 'nonzero' } }
      ],
      after: `AvailableIpAddressCount is 251 for a fresh /24, matching the maths. The /25 fails because it overlaps the existing subnet, and the /29 fails because AWS subnets must be between /16 and /28.`
    }
  ],
  tryIt: [
    { type: 'fill', prompt: `How many usable IPv4 addresses does an AWS subnet of size /26 have? (64 total minus the reserves) ___`, answers: [['59']], explain: 'A /26 has 2^6 = 64 addresses; AWS reserves 5, leaving 59.' },
    { type: 'predict', prompt: `KiranaLoop plans a Site-to-Site VPN to a distributor whose warehouse network is 10.20.64.0/18. What happens?`, options: [
      { text: 'Routing breaks for that range: 10.20.64.0/18 lies inside kl-vpc\'s 10.20.0.0/16, so traffic for it stays local', correct: true, why: 'The local route for the VPC CIDR always wins inside the VPC; overlapping networks cannot be reached reliably. Re-addressing one side (or NAT tricks) would be needed.' },
      { text: 'It works, because the VPN is encrypted', correct: false, why: 'Encryption does not change routing.' },
      { text: 'AWS renumbers the distributor\'s network automatically', correct: false, why: 'AWS never changes your or anyone else\'s addressing.' }
    ] },
    { type: 'widget', widget: 'cidr-planner', preset: 'small-vpc', prompt: `The preset starts from a /24 VPC. Try to fit public, private and isolated tiers in three AZs with room for Fargate tasks. What is the problem, and what would you choose instead?`, model: 'Nine subnets from a /24 are /28s at best (11 usable each), far too small for containers or growth. Choose a /16 (or at least a /20) for the VPC and /24 or larger subnets.' }
  ],
  mistakes: [
    { mistake: `Choosing the same 10.0.0.0/16 for every VPC because it appears in tutorials.`, fix: `Allocate unique ranges per VPC and environment from a central plan (or IPAM) so peering, Transit Gateway and VPN stay possible.` },
    { mistake: `Making subnets just big enough for today's instances.`, fix: `Plan for containers and Lambda network interfaces: /24 per AZ per tier at minimum, larger for container tiers.` },
    { mistake: `Forgetting the five reserved addresses when sizing small subnets.`, fix: `Usable = 2^(32 − prefix) − 5. A /28 has only 11 usable addresses.` },
    { mistake: `Giving every instance a public IPv4 address "for easy access".`, fix: `Each costs {{price:vpc.ipv4.hour}} and exposes the instance. Use private subnets, a load balancer and Session Manager (Module 5).` },
    { mistake: `Assuming IPv6 addresses are private like 10.x addresses.`, fix: `IPv6 addresses are globally routable; protect instances with security groups, NACLs and, for outbound-only traffic, an egress-only internet gateway.` }
  ],
  production: [
    `Platform teams treat IP space as a shared resource. In organisations, **VPC IPAM** hands out non-overlapping pools per Region and environment and alarms when a pool runs low; network diagrams list every range. Container platforms often get large private ranges or secondary CIDR blocks added to the VPC (a VPC can have up to five IPv4 blocks by default, and more by request).

Cost reviews now include public IPv4: a quick search in Cost Explorer for the *PublicIPv4* usage type, or the IPAM public IP insights view, usually finds forgotten Elastic IPs and instances with public addresses they do not need. Many teams move to dual-stack so new services can use IPv6 where clients support it, while keeping IPv4 at the edge (load balancers, CloudFront) only.`
  ],
  deeper: [
    `### Why the broadcast address is reserved
VPCs do not support broadcast at all, but AWS still reserves the last address of each subnet for consistency with traditional networking. Multicast is possible only through Transit Gateway multicast domains, which few applications need.

### Secondary CIDR blocks and their limits
You can add secondary IPv4 blocks to a VPC later (for example 100.64.0.0/16 for pods), but they must not overlap other connected networks and some ranges are restricted depending on the primary block. Plan the primary block well and use secondary blocks as an escape hatch, not a strategy.

### How big is a /56?
An Amazon-provided IPv6 /56 contains 256 /64 subnets. Each /64 has 2^64 (about 18 quintillion) addresses, which is why IPv6 sizing is about the number of subnets, not the number of hosts. AWS still reserves the first four and the last address of each IPv6 subnet.`
  ],
  interview: {
    answer: `I plan VPC ranges before anything else, because they are hard to change. I take a private RFC 1918 block that does not overlap any other VPC, office or partner network we might connect, usually a /16 per VPC from a central register or IPAM. I cut it into subnets per Availability Zone and tier, sized for growth, especially for containers and Lambda, remembering that AWS reserves five addresses in every subnet, so a /24 has 251 usable. I keep application servers private, because every public IPv4 address is charged hourly, and I add an IPv6 /56 for dual-stack where clients support it.`,
    followups: [
      { q: 'Why do overlapping CIDRs matter?', a: 'Peering, Transit Gateway and VPN cannot route between overlapping ranges; traffic for the overlapping part stays local, so one side would have to be renumbered.' },
      { q: 'What are the five reserved addresses in 10.20.10.0/24?', a: '.0 network, .1 VPC router, .2 Amazon DNS, .3 future use, .255 broadcast.' }
    ]
  },
  recall: {
    line: 'Addresses = 2^(32 − prefix); usable in AWS = that − 5; plan /16 VPCs that never overlap; public IPv4 costs by the hour.',
    cards: [
      { front: 'Usable addresses in an AWS /24 subnet', back: '251 (256 minus 5 reserved: network, router, DNS, future, broadcast).' },
      { front: 'Allowed IPv4 sizes for VPCs and subnets', back: 'Between /16 (largest) and /28 (smallest).' },
      { front: 'The three RFC 1918 private ranges', back: '10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16.' },
      { front: 'IPv6 sizes in a VPC', back: 'An Amazon-provided /56 for the VPC (256 subnets of /64); subnets are usually /64.' }
    ]
  },
  quick: [
    { id: 'm03-l1-q1', type: 'single', stem: 'Which address is the VPC router in the subnet 10.20.11.0/24?', options: [
      { text: '10.20.11.1', correct: true, why: 'The network address plus one is the VPC router.' },
      { text: '10.20.11.0', correct: false, why: 'That is the network address.' },
      { text: '10.20.11.2', correct: false, why: 'That is the Amazon DNS server.' }
    ] },
    { id: 'm03-l1-q2', type: 'multi', stem: 'Which ranges overlap kl-vpc (10.20.0.0/16)? Choose two.', options: [
      { text: '10.20.200.0/24', correct: true, why: 'It lies inside 10.20.0.0/16.' },
      { text: '10.0.0.0/8', correct: true, why: 'It contains the whole VPC range.' },
      { text: '10.21.0.0/16', correct: false, why: 'Adjacent but separate.' },
      { text: '192.168.0.0/16', correct: false, why: 'A different private range.' }
    ] },
    { id: 'm03-l1-q3', type: 'short', stem: 'How many usable IPv4 addresses does the smallest AWS subnet (/28) have?', accept: ['11'], explain: '16 addresses minus the 5 reserved.' }
  ],
  refs: [
    { title: 'VPC CIDR blocks (Amazon VPC User Guide)', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-cidr-blocks.html' },
    { title: 'Subnet CIDR blocks and reserved addresses', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/subnet-sizing.html' },
    { title: 'Amazon VPC pricing (public IPv4 addresses)', url: 'https://aws.amazon.com/vpc/pricing/' }
  ]
}]);
