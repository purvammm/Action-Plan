/* Interview bank, part 2 (task xiv2): 30 networking questions (VPC, DNS, load balancing, CDN)
   and 15 storage questions (S3, EBS, EFS, FSx), with model answers, follow-ups and "why this
   answer works" notes. Grounded in modules 3, 4 and 6 (and lesson 5.2 for EBS); prices only
   through tokens. Sources and the reasoning behind each freq value: research/modules/xiv2.md. */

COURSE.addInterview([
  {
    id: 'iv-network-01', cat: 'network', module: 'm03', type: 'design', difficulty: 1, freq: 'very common',
    q: `You are creating the first production VPC for a new product. How do you choose its CIDR range and size its subnets?`,
    answer: `I treat the address plan as a decision that is expensive to undo, because a VPC's primary {{term:CIDR}} block cannot be changed and renumbering means rebuilding. So I plan it before the first \`create-vpc\`.

First I pick a private RFC 1918 block that overlaps nothing we might ever connect: other VPCs, the office, partners, a second Region. At KiranaLoop, \`kl-vpc\` takes \`10.20.0.0/16\` from a central register (Amazon VPC IP Address Manager once there are several accounts), dev gets \`10.21.0.0/16\`, and the Pune warehouse keeps \`192.168.40.0/22\`.

Then I cut the /16 by tier and Availability Zone. Public subnets can be small, because only load balancers and NAT gateways live there. Private app subnets need room, because every instance, container task, interface endpoint and Lambda network interface takes an address. KiranaLoop starts with /24s in two AZs: \`10.20.0.0/24\` and \`10.20.1.0/24\` public, \`10.20.10.0/24\` and \`10.20.11.0/24\` app, \`10.20.20.0/24\` and \`10.20.21.0/24\` data, and leaves most of the /16 free for a third AZ and larger app subnets later. AWS reserves five addresses in every subnet, so a /24 has 251 usable and a /28, the smallest allowed, only 11.

Finally I add an Amazon-provided IPv6 /56, so each subnet can get a /64 if we go dual-stack. What I check: no overlap in the register, space for another AZ, and the plan written down where the next team will find it.`,
    followups: [
      { q: `Why does overlap matter if the two VPCs are never connected?`, a: `Peering, Transit Gateway and VPN cannot route between overlapping ranges, and "never" rarely survives a merger, a partner integration or a new environment. Avoiding overlap costs nothing on day one; fixing it later means renumbering or address translation.` },
      { q: `Isn't a /16 per VPC wasteful?`, a: `Unused addresses cost nothing, and /16 is the largest IPv4 block a VPC can have. The real limit is the organisation's private address space, so a large estate hands out smaller blocks, such as /20 or /19 per VPC, from IPAM pools.` }
    ],
    why: `It shows you think about connections you have not made yet, the mistake that forces renumbering. Concrete subnet sizes, the five reserved addresses and a reason for each tier's size prove you have planned a real VPC rather than accepted the console defaults.`
  },
  {
    id: 'iv-network-02', cat: 'network', module: 'm03', type: 'troubleshooting', difficulty: 2, freq: 'occasional',
    q: `New instances and container tasks fail to launch with an "insufficient free addresses in the subnet" error, although the VPC is a /16. What happened, and how do you fix it?`,
    answer: `The VPC has space, but each subnet is a fixed slice of it, and the subnets this workload uses are full. The EC2 error code is \`InsufficientFreeAddressesInSubnet\`.

Every network interface takes an address from its subnet: each instance, each ECS task in \`awsvpc\` mode, each EKS pod with the default VPC CNI, interface endpoints, load balancer nodes and Lambda's network interfaces. A /24 has only 251 usable addresses, so a busy app tier runs out long before the /16 does, often during a deployment that briefly doubles the task count or a scale-out for a sale.

To confirm it, \`aws ec2 describe-subnets\` shows \`AvailableIpAddressCount\` per subnet, and I look at what grew.

The fix is never "resize the subnet", because a subnet's CIDR cannot change. I create new, larger subnets in each AZ from unused space in the VPC, or add a secondary CIDR block to the VPC if the primary is used up, add them to the right route tables and NACLs, then point the ECS service, Auto Scaling group or EKS node group at them and drain the old subnets. For KiranaLoop the app tier could move from its /24s to two /20s in \`10.20.32.0/19\`, with the same route table as today's app subnets.

Then I make it visible: a scheduled check or IPAM's utilisation monitoring that alerts when a subnet passes about 80% used, so the next shortage is found before a festival sale, not during one.`,
    followups: [
      { q: `Why not create one huge subnet per AZ from the start?`, a: `Route tables and network ACLs attach per subnet, so one subnet per AZ would mix public, app and data tiers under the same rules. Generous app subnets are right; one subnet for everything is not.` },
      { q: `How does IPv6 help?`, a: `A dual-stack or IPv6-only subnet gets a /64, so address exhaustion disappears for IPv6 workloads, and EKS can run IPv6 pods. IPv4 is still needed for clients and dependencies that do not speak IPv6.` }
    ],
    why: `Interviewers want to hear that you know where addresses go (every interface, endpoint and pod) and that subnets cannot be resized. Showing how you confirm it, migrate without downtime and alert in future turns an outage story into an operations answer.`
  },
  {
    id: 'iv-network-03', cat: 'network', module: 'm03', type: 'design', difficulty: 2, freq: 'common',
    q: `AWS charges for every public IPv4 address. How does that change the way you design a VPC?`,
    answer: `Every {{term:public IPv4 address}} costs {{price:vpc.ipv4.hour}}, attached or idle, which is about {{cost:vpc.ipv4.hour * 730}} a month each. Small per address, but it adds up across a fleet, and it changes three habits.

**Servers get no public addresses.** At KiranaLoop the catalogue instances sit in private subnets: users reach them through \`kl-alb\`, administrators through Session Manager. Auto-assign public IPv4 is off on every subnet except where something must have one.

**I count the addresses the design still needs.** An internet-facing ALB has at least one public address per AZ, each zonal NAT gateway holds an Elastic IP, and an Elastic IP left unattached after a lab is charged too. Two AZs of ALB plus two NAT gateways is already four addresses before any server.

**I use IPv6 where clients support it.** An Amazon-provided IPv6 /56 has no charge and neither do IPv6 addresses. Outbound-only IPv6 traffic leaves through an {{term:egress-only internet gateway}}, which has no hourly fee, instead of a NAT gateway. A dual-stack ALB and CloudFront serve IPv6 users directly.

What I check: Public IP Insights in VPC IPAM or the Cost and Usage Report for in-use and idle addresses, and the sweep script after every lab for unattached Elastic IPs.`,
    followups: [
      { q: `Are IPv6 addresses in a VPC private?`, a: `No. Amazon-provided IPv6 addresses are globally routable, so privacy comes from routing and security groups: no \`::/0\` route to an internet gateway, or an egress-only internet gateway, which blocks connections started from outside.` },
      { q: `Does an IPv6-only subnet still need NAT to reach an IPv4-only API?`, a: `Yes, through DNS64 and NAT64 on a NAT gateway, which brings back the NAT hourly and per-GB charges for that traffic. That is why I keep dual-stack while important dependencies are IPv4-only.` }
    ],
    why: `A strong answer turns a pricing fact into design decisions: private servers, a count of the addresses that remain, and IPv6 where it fits. Quoting the per-address price and the idle charge shows the cost awareness with numbers that postings ask for.`
  },
  {
    id: 'iv-network-04', cat: 'network', module: 'm03', type: 'concept', difficulty: 1, freq: 'very common', must: 8,
    q: `What makes a subnet public?`,
    answer: `One thing: the {{term:route table}} associated with the subnet has a route for \`0.0.0.0/0\` (or \`::/0\` for IPv6) whose target is an {{term:internet gateway}} attached to the VPC. There is no "public" flag; the label comes from that route.

The route is necessary but not sufficient for an instance to be reachable. The instance also needs a public IPv4 address or an Elastic IP (the internet gateway translates one-to-one between it and the private address), a security group that allows the traffic, and network ACLs that allow it in both directions, including the ephemeral ports of the replies. With IPv6 the address is already public, so the route and the security group decide.

At KiranaLoop, \`10.20.0.0/24\` and \`10.20.1.0/24\` are public because their route table sends \`0.0.0.0/0\` to \`igw-…\`; only \`kl-alb\` and, where needed, a zonal NAT gateway live there. The app subnets are private: the local route, the S3 gateway endpoint route and at most \`0.0.0.0/0\` to a NAT gateway, which allows connections out but none in. The data subnets are isolated, with only the local route.

What I check in a review: the main route table stays private. Any subnet without an explicit association uses the main table, so an internet route there makes every new subnet public by accident.`,
    followups: [
      { q: `Is a subnet with a \`0.0.0.0/0\` route to a NAT gateway public?`, a: `No. A NAT gateway only lets instances start outbound connections; nothing on the internet can start one inwards. It is a private subnet with internet egress.` },
      { q: `An instance in a public subnet has a public IP, but you cannot reach it. Name three causes.`, a: `The security group does not allow the port from your address; the NACL blocks the request or the replies on ephemeral ports; or nothing listens on that port, or the OS firewall rejects it. Reachability Analyzer finds the first two.` }
    ],
    why: `The interviewer listens for "a route to an internet gateway" first, then for the difference between a public subnet and a reachable instance. The main route table point shows you have seen how subnets become public by accident.`
  },
  {
    id: 'iv-network-05', cat: 'network', module: 'm03', type: 'concept', difficulty: 2, freq: 'common',
    q: `How does a VPC route table choose a route when several routes match a destination?`,
    answer: `It uses {{term:longest-prefix match}}: of all the routes whose destination contains the packet's address, the most specific one, the one with the longest prefix, wins. \`0.0.0.0/0\` matches everything, so it is the last resort.

Every route table has a \`local\` route for the VPC's CIDR blocks that you cannot delete, so traffic between subnets of the VPC is routed directly. You can add a route more specific than the local range, for example one subnet's /24 through a firewall endpoint, which is how inspection appliances are inserted. Other targets are internet and NAT gateways, peering connections, transit gateways, virtual private gateways, network interfaces and gateway endpoints, which appear as a {{term:prefix list}}.

A KiranaLoop example. The app subnets' table holds \`10.20.0.0/16 → local\`, the S3 prefix list \`pl-… → vpce-…\`, \`10.0.0.0/8 → tgw-…\` and \`0.0.0.0/0 → nat-…\`. A packet to S3 in ap-south-1 matches both the prefix list and the default route; the prefix list entries are more specific, so it takes the free gateway endpoint. A packet to \`10.30.4.9\` in \`kl-shared\` goes to the transit gateway, and a call to the payment partner goes to NAT.

When routing looks wrong I check two things: blackhole routes, whose target (often a deleted NAT gateway) no longer exists and whose traffic is dropped, and the return path, because the reply leaves by the other subnet's route table.`,
    followups: [
      { q: `A static route and a route propagated from a VPN cover the same prefix. Which wins?`, a: `For the same prefix the static route takes priority over the propagated one, and longer prefixes always win first. Forgetting this is a common reason VPN failover does not behave as planned.` },
      { q: `Why can a reply take a different path from the request?`, a: `Each subnet's own route table decides its outbound packets, so the reply follows the destination subnet's routes. If they send it through a different firewall, NAT gateway or tunnel, a stateful device drops it: a classic one-way failure.` }
    ],
    why: `"Most specific wins" is the core; walking one packet through a realistic table with an endpoint, a transit gateway and NAT proves you can apply it. Blackhole routes and the return path show you have debugged routing, not only read about it.`
  },
  {
    id: 'iv-network-06', cat: 'network', module: 'm03', type: 'concept', difficulty: 2, freq: 'very common', must: 9,
    q: `Security groups versus network ACLs: give a case where only a NACL can help.`,
    answer: `A {{term:security group}} is a stateful, allow-only firewall on each network interface. It tracks connections, so replies are allowed automatically, and its rules can reference other security groups, which is how I express tiers: \`kl-db-sg\` allows 5432 only from \`kl-app-sg\`. A {{term:network ACL}} is a stateless filter at the subnet boundary: numbered allow and deny rules, lowest number first, first match wins, applied to every packet in both directions, so replies on ephemeral ports 1024–65535 need their own rules. Security groups do the precise work; NACLs are a coarse second layer.

Two cases where only a NACL helps:
- **Denying something.** Security groups cannot deny. If \`198.51.100.0/24\` is hammering KiranaLoop's public subnets, a low-numbered deny rule in their NACL blocks the whole range at once. For web traffic, AWS WAF is the better long-term tool.
- **Cutting traffic immediately.** When you remove a security group rule, connections it already tracks keep working until they go idle. A NACL deny drops the very next packet, so during an incident it is how I end an established session.

A third reason is defence in depth: a NACL on the data subnets that allows only 5432 from the app subnets still protects the databases if someone attaches an over-open security group.

The trade-off is that NACLs are error-prone because of ephemeral ports, so I keep their rules few and coarse and test every change.`,
    followups: [
      { q: `Can a NACL block traffic to the Amazon DNS server or the instance metadata service?`, a: `No. NACLs do not filter traffic to the Route 53 Resolver at the VPC+2 address, the instance metadata service, Amazon Time Sync or DHCP. To filter DNS queries, use Route 53 Resolver DNS Firewall.` },
      { q: `What are the defaults of each?`, a: `A new security group has no inbound rules and allows all outbound. The default NACL allows everything in both directions; a custom NACL denies everything until you add rules.` }
    ],
    why: `Interviewers expect stateful versus stateless and allow-only versus allow and deny; the strong part is a concrete NACL-only case. The connection-tracking point, that removing a security group rule does not cut established sessions, is less well known and shows operational depth.`
  },
  {
    id: 'iv-network-07', cat: 'network', module: 'm03', type: 'troubleshooting', difficulty: 2, freq: 'common',
    q: `You added a NACL rule allowing inbound TCP 443 to the public subnets, but HTTPS connections to the load balancer still hang. What is wrong?`,
    answer: `Almost certainly the reply. A network ACL is stateless, so it checks the response as a separate flow, and the response to an HTTPS request travels from port 443 back to the client's {{term:ephemeral port}}, a random high port. If the public subnets' outbound rules allow only 443, or end in the default \`*\` deny, the request arrives, \`kl-alb\` answers, and the answer is dropped at the subnet edge. The client sees a timeout, not a refusal: the tell-tale sign of a stateless filter.

The fix is an outbound rule allowing TCP 1024–65535 to \`0.0.0.0/0\`. Linux clients use 32768–60999, but Windows, NAT gateways and load balancers use other parts of the range, so 1024–65535 covers them all.

The same applies inside the VPC. The ALB calls the catalogue targets on 8080, so the app subnets' NACL must allow 8080 in from the public subnets and 1024–65535 out to them, and the public subnets' NACL needs the mirror image: 8080 out, 1024–65535 in.

To prove it, I read VPC Flow Logs for the ALB's network interfaces: the inbound record to 443 shows ACCEPT and the outbound record from 443 to the client's high port shows REJECT. Security groups never reject replies, so a REJECT on a reply always points at a NACL. Reachability Analyzer also names the rule that blocks.`,
    followups: [
      { q: `Why do NACL changes break existing connections when security group changes often don't?`, a: `A NACL keeps no state, so every packet is checked against the current rules. A security group lets connections it already tracks continue after a rule change until they go idle.` },
      { q: `Does a NACL filter traffic between two instances in the same subnet?`, a: `No. NACL rules apply only when traffic enters or leaves the subnet. Traffic inside a subnet is controlled by security groups.` }
    ],
    why: `It tests whether you understand statelessness well enough to predict the symptom, a hang rather than a refusal, and name the exact missing rule. Proving it with an ACCEPT on the request and a REJECT on the reply in flow logs is the evidence-first habit interviewers want.`
  },
  {
    id: 'iv-network-08', cat: 'network', module: 'm03', type: 'design', difficulty: 1, freq: 'very common',
    q: `Design the security groups for a three-tier application: a load balancer, application servers and a PostgreSQL database.`,
    answer: `I give each tier its own security group and connect them by reference rather than by IP range, so the rules say who may talk to whom and keep working as instances scale or are replaced.

At KiranaLoop:
- \`kl-alb-sg\` on the internet-facing ALB allows inbound 443 from \`0.0.0.0/0\` (and \`::/0\` if dual-stack), and 80 only so the listener can redirect to HTTPS.
- \`kl-app-sg\` on the catalogue instances allows inbound 8080 only from \`kl-alb-sg\`. That rule also admits the ALB's health checks, which come from the load balancer's nodes. Nothing allows SSH: administrators use Session Manager.
- \`kl-db-sg\` on the RDS instance allows inbound 5432 only from \`kl-app-sg\`.

Outbound, security groups allow everything by default. The database never starts connections, so I remove its outbound rule. For the app tier I either keep it or, where the threat model justifies the upkeep, limit it to 443 towards the S3 prefix list and the interface endpoints' security group.

Why references beat CIDRs: allowing 8080 from \`10.20.0.0/16\` would let any compromised host in the VPC call the application directly, bypassing the load balancer and its WAF. I also leave the default security group with no rules, so anything attached to it by mistake gets nothing, and let AWS Config or Security Hub CSPM flag any group that opens 22 or 3389 to the internet.`,
    followups: [
      { q: `The health checks fail after you tightened \`kl-app-sg\`. What might you have missed?`, a: `A health check on a different port from the traffic port, such as a management port, needs its own inbound rule from \`kl-alb-sg\`, and the app subnets' NACL must allow it and its replies.` },
      { q: `How would you let a Lambda function in the VPC reach the database?`, a: `Give the function its own security group and allow 5432 from it in \`kl-db-sg\`; better, put RDS Proxy in between with its own group, so bursts of function instances do not exhaust database connections.` }
    ],
    why: `Security group referencing is the answer interviewers look for, and explaining why a VPC CIDR is worse (it lets traffic bypass the load balancer and WAF) shows you reason about attack paths. Egress rules, the default group and automated checks turn a diagram into a reviewable standard.`
  },
  {
    id: 'iv-network-09', cat: 'network', module: 'm03', type: 'design', difficulty: 2, freq: 'common', must: 11,
    q: `When would you avoid a NAT gateway, and what would you use instead?`,
    answer: `Whenever the traffic is going somewhere that does not need the internet, or when there is too little traffic to justify an always-on device. A {{term:NAT gateway}} charges {{price:vpc.nat.zonal.hour}} in each AZ, about {{cost:vpc.nat.zonal.hour * 730}} a month each, plus {{price:vpc.nat.zonal.gb}}, and the resilient design runs one per AZ.

So I look at where the bytes go:
- **S3 and DynamoDB:** gateway endpoints, which have no charge. KiranaLoop's image and invoice uploads would otherwise pay NAT processing on every GB.
- **Other AWS APIs** such as ECR, CloudWatch Logs, Secrets Manager, KMS and Systems Manager: interface endpoints at {{price:vpc.endpoint.interface.hour}} per AZ plus {{price:vpc.endpoint.interface.gb}}. They keep traffic private and cost less per GB than NAT for heavy flows.
- **IPv6:** an egress-only internet gateway, with no hourly charge.
- **Administration:** Session Manager through its interface endpoints, so no NAT and no SSH.

Dev and lab VPCs often need no NAT at all: the \`kl-vpc\` lab has none. What is left, typically third-party APIs such as the payment gateway, does need NAT. There I use one zonal NAT gateway per AZ, or a regional NAT gateway, never one shared gateway that turns an AZ failure into an outage and adds cross-AZ charges. A NAT instance can be cheaper for heavy, steady traffic, but then I own its patching, scaling and failover.

What I check: the NatGateway-Bytes usage type in Cost Explorer and flow logs, to see which destinations dominate.`,
    followups: [
      { q: `Interface endpoints cost money too. When are they not worth it?`, a: `Each service needs its own endpoint in each AZ: twelve services in two AZs cost {{cost:vpc.endpoint.interface.hour * 24}} an hour, against {{cost:vpc.nat.zonal.hour * 2}} for two NAT gateways. For quiet workloads NAT can be cheaper; endpoints pay off for heavy flows such as ECR pulls and logs, or when traffic must stay private.` },
      { q: `Does a regional NAT gateway save money over zonal ones?`, a: `No. It is billed per hour for each AZ it is active in, plus per GB, so in two AZs it costs the same as two zonal gateways. It buys simpler routing and no public subnet.` }
    ],
    why: `The answer starts from where the bytes go rather than from a product name, gives a replacement for each kind of traffic, and backs it with prices. Admitting what still needs NAT, and comparing the options honestly, shows judgement rather than a rule learnt by heart.`
  },
  {
    id: 'iv-network-10', cat: 'network', module: 'm03', type: 'troubleshooting', difficulty: 2, freq: 'common',
    q: `The NAT gateway line on the bill doubled this month. How do you find out why and bring it down?`,
    answer: `I split the bill first: hours or bytes. Cost Explorer grouped by usage type separates NAT gateway-hours from \`NatGateway-Bytes\`. Hours change only if someone added gateways, so a doubling is nearly always processed data at {{price:vpc.nat.zonal.gb}}.

Then I find who sends it. The gateway's CloudWatch metrics (\`BytesOutToDestination\`, \`BytesInFromDestination\`) show when it started. VPC Flow Logs on the gateway's network interface, with the custom fields \`pkt-srcaddr\` and \`pkt-dstaddr\`, show which private hosts talk to which destinations, and a Logs Insights or Athena query that sums bytes by source and destination gives the top talkers in minutes.

The usual suspects at KiranaLoop would be:
- a new app subnet whose route table was never associated with the S3 gateway endpoint, so image uploads go through NAT;
- container images pulled from ECR through NAT on every deployment;
- a log shipper sending to CloudWatch Logs;
- a job copying data to another Region;
- instances in one AZ using another AZ's NAT gateway, which adds {{price:data.interaz.gb}} on top.

Each fix follows the destination: associate the gateway endpoints with every private route table, add interface endpoints for ECR and Logs, route each AZ to its own NAT gateway, and cache or reduce what must go to the internet. Last, a budget or Cost Anomaly Detection alert on the NAT usage type, so the next spike is noticed in days, not at month end.`,
    followups: [
      { q: `Why do flow log records at the NAT gateway show its own address?`, a: `The standard fields describe packets as seen at that interface, after translation. The custom fields \`pkt-srcaddr\` and \`pkt-dstaddr\` keep the original source and the final destination, which identify the sending instance.` },
      { q: `How do you stop this happening again?`, a: `Make the endpoint associations part of the VPC's infrastructure code so every private route table gets them, keep an anomaly alert on NAT bytes, and review the top destinations each month.` }
    ],
    why: `A strong answer separates hours from bytes, uses evidence (usage types, NAT metrics, flow logs with \`pkt-srcaddr\`) to find the sender, and maps each likely sender to a specific fix. That is cost awareness with numbers plus an operational habit, not a guess.`
  }
]);

COURSE.addInterview([
  {
    id: 'iv-network-11', cat: 'network', module: 'm03', type: 'troubleshooting', difficulty: 2, freq: 'very common', must: 10,
    q: `A private instance cannot reach S3. List every cause you would check, in order.`,
    answer: `First I separate "cannot connect" (a timeout) from "connected but denied" (a 403), because they point at different layers. Then I walk the path outwards from the instance:

1. **Name and Region.** Does \`s3.ap-south-1.amazonaws.com\` resolve from the instance? The VPC needs DNS resolution and DNS hostnames on, and a custom DNS server must forward to the Route 53 Resolver. The CLI or SDK must use the bucket's Region, because requests to another Region's endpoint are outside the ap-south-1 prefix list. An \`HTTPS_PROXY\` setting can also capture the traffic.
2. **Route.** Is the subnet's route table associated with the S3 {{term:gateway endpoint}}, so it shows \`pl-… → vpce-…\`? Without it, and with no NAT, there is no path. A gateway endpoint never works over VPN, peering or a transit gateway.
3. **Security group.** Do the outbound rules allow 443 to the S3 prefix list, or anywhere?
4. **Network ACL.** Outbound 443 to S3's address ranges and inbound 1024–65535 for the replies. NACLs cannot reference prefix lists, so strict NACLs miss S3 ranges.
5. **Credentials.** Does the instance profile deliver role credentials through IMDSv2? \`aws sts get-caller-identity\` answers that.
6. **Policies.** The role's IAM policy, the endpoint policy, the bucket policy (an \`aws:SourceIp\` condition never matches through an endpoint; use \`aws:SourceVpce\`), any SCP or RCP, and for SSE-KMS objects the key policy.

At KiranaLoop the classic culprit is a new app subnet whose route table was never associated with the endpoint. Reachability Analyzer and flow logs settle steps 2 to 4; CloudTrail settles step 6.`,
    followups: [
      { q: `How can you tell that requests really used the gateway endpoint?`, a: `CloudTrail data events for the bucket record a \`vpcEndpointId\` and the instance's private source address, and flow logs show destinations inside the S3 prefix list. Requests through NAT show the NAT gateway's public address instead.` },
      { q: `The bucket is in ap-south-2 and the instance in ap-south-1. Does the gateway endpoint help?`, a: `No. Gateway endpoints and their prefix lists are Regional, so cross-Region access needs a NAT path, an interface endpoint path, or replication into the local Region.` }
    ],
    why: `The order matters: interviewers want a systematic path (name, route, security group, NACL, credentials, policies) rather than a list of guesses, plus the split between a timeout and a 403. The traps you name (wrong Region, \`aws:SourceIp\` through an endpoint, a missing route table association) show hands-on experience.`
  },
  {
    id: 'iv-network-12', cat: 'network', module: 'm03', type: 'concept', difficulty: 2, freq: 'common', must: 12,
    q: `Gateway endpoint versus interface endpoint: what are the differences in cost, scope and DNS?`,
    answer: `**Scope.** Gateway endpoints exist only for S3 and DynamoDB. An {{term:interface endpoint}}, built on AWS PrivateLink, exists for most AWS services (including S3 and DynamoDB), for SaaS products and for your own endpoint services.

**Mechanism.** A gateway endpoint is a route, not a device: associating it with a route table adds the service's prefix list as a destination, and longest-prefix match sends the traffic there. An interface endpoint is a set of network interfaces with private IP addresses, one in each subnet you choose, protected by a security group.

**Cost.** Gateway endpoints have no charge. Interface endpoints cost {{price:vpc.endpoint.interface.hour}} per endpoint in each AZ, plus {{price:vpc.endpoint.interface.gb}}.

**DNS.** A gateway endpoint changes nothing in DNS: clients resolve the normal public name and the route does the work. An interface endpoint with private DNS makes the service's normal name resolve to the endpoint's private addresses inside the VPC, which needs DNS hostnames and DNS resolution on; without private DNS, clients must use endpoint-specific names.

**Reach.** A gateway endpoint serves only that VPC, in its Region. An interface endpoint is reachable over VPN or Direct Connect, from peered VPCs and through a transit gateway.

KiranaLoop combines them: private subnets use free gateway endpoints for S3 and DynamoDB, while the Pune warehouse uploads through an S3 interface endpoint configured with private DNS only for the inbound Resolver endpoint, so in-VPC traffic stays on the free path. Both kinds accept an endpoint policy.`,
    followups: [
      { q: `Can a security group control access to a gateway endpoint?`, a: `Not on the endpoint, because it has no network interface. You control it with the endpoint policy, the route table associations and the instances' outbound rules to the prefix list.` },
      { q: `Why does a new interface endpoint sometimes change nothing?`, a: `Usually DNS: private DNS is off, DNS hostnames are off in the VPC, or the instances use a DNS server that does not forward to the Route 53 Resolver, so the service name still resolves to public addresses and traffic keeps going through NAT.` }
    ],
    why: `Organising the answer by the axes the question names, then adding mechanism and reach, shows a clear mental model. The hybrid example with private DNS only for the inbound Resolver endpoint shows you know how to combine both kinds to save money.`
  },
  {
    id: 'iv-network-13', cat: 'network', module: 'm03', type: 'scenario', difficulty: 3, freq: 'occasional',
    q: `An attacker gets a shell on one of your private instances. How can VPC endpoint policies stop them copying your data to their own S3 bucket?`,
    answer: `Identity policies on our side cannot stop this. The attacker reads invoices with the instance's role, then writes them to a bucket they control using their own credentials, or into a bucket whose policy accepts writes from anyone. The destination is not ours, so neither our IAM nor our bucket policies are consulted. What we do control is the path: every S3 request from the private subnets goes through the gateway endpoint, so its {{term:endpoint policy}} decides which buckets can be reached at all.

At KiranaLoop the S3 endpoint policy allows object actions only on resources owned by our account or organisation, with a condition on \`aws:ResourceAccount\` (or \`aws:ResourceOrgID\`), plus explicit statements for the AWS-owned buckets we depend on, such as the ECR layer bucket for the Region. A \`PutObject\` to the attacker's bucket then fails at the endpoint, whatever credentials sign it. That only holds if there is no other way out: those subnets have no NAT path to S3's public endpoints, or egress goes through a firewall that blocks them.

The other half of the perimeter protects our data from outside: bucket policies that deny requests not arriving through our endpoints (\`aws:SourceVpce\`) or from principals outside the organisation (\`aws:PrincipalOrgID\`), and RCPs that apply the same rule to every bucket we own.

The trade-off: strict endpoint policies break things quietly, such as agent downloads from AWS-owned buckets, so I test them in a staging VPC and watch CloudTrail for denials before production.`,
    followups: [
      { q: `Does an endpoint policy grant access?`, a: `No. It only limits what may pass through the endpoint; the caller's IAM policy and the resource's policy must still allow the request.` },
      { q: `What stops the attacker using a NAT gateway instead?`, a: `Routing (the subnets have no NAT route) or an egress inspection layer such as AWS Network Firewall with domain filtering. If a general internet path exists, the endpoint policy alone is not a perimeter.` }
    ],
    why: `The strong answer explains why identity policies cannot stop exfiltration to someone else's bucket and why the network choke point can. Naming the condition keys, the AWS-owned-bucket exception and the "no other path" requirement shows real data-perimeter experience.`
  },
  {
    id: 'iv-network-14', cat: 'network', module: 'm03', type: 'design', difficulty: 2, freq: 'very common', must: 13,
    q: `VPC peering versus Transit Gateway versus PrivateLink: when do you use each?`,
    answer: `They solve different problems: peering and Transit Gateway connect networks, PrivateLink publishes one service.

**{{term:VPC peering}}** is a private link between exactly two VPCs, in the same or different Regions or accounts. It has no hourly charge; data within one AZ is free and across AZs pays the inter-AZ rate. The CIDRs must not overlap, peering is not transitive, and both sides need routes. It fits two or three VPCs, such as \`kl-vpc\` and a shared-services VPC.

**{{term:Transit Gateway}}** is a regional hub. VPCs, Site-to-Site VPN, Direct Connect gateways and other transit gateways attach to it, and its route tables (association and propagation) give segmentation: \`kl-prod\` and \`kl-dev\` both reach \`kl-shared\` and the Pune warehouse, but not each other. It costs {{price:vpc.tgw.attachment.hour}} per attachment plus {{price:vpc.tgw.gb}}, and CIDRs still must not overlap. I move to it when the mesh of peerings becomes hard to manage, or as soon as on-premises sites join.

**{{term:PrivateLink}}** exposes one service, behind a Network Load Balancer, as an interface endpoint in the consumer's VPC. No routes are exchanged, so overlapping CIDRs do not matter and the consumer reaches one port, not our network. KiranaLoop offers its catalogue API to distributors this way; they pay for their endpoint.

What I check in a design: whether the need is network-to-network or consumer-to-service, overlaps in the address plan, and data volume, because Transit Gateway's per-GB charge adds up on heavy flows.`,
    followups: [
      { q: `Why not put everything on a transit gateway?`, a: `It adds an attachment-hour per VPC, a per-GB processing charge and one more hop to manage. Two VPCs exchanging terabytes are often cheaper over a direct peering, which can coexist with the hub.` },
      { q: `Where does VPC Lattice fit?`, a: `It is a managed application networking layer for service-to-service traffic across VPCs and accounts, with auth policies per service. It suits many microservices calling each other, where one PrivateLink endpoint per service would multiply; I treat it as an option, not a default.` }
    ],
    why: `Separating "connect networks" from "publish a service" is the insight interviewers look for. Transitivity, overlap rules, segmentation with route tables and the cost shape of each option show you can choose between them, not only define them.`
  },
  {
    id: 'iv-network-15', cat: 'network', module: 'm03', type: 'design', difficulty: 2, freq: 'common',
    q: `How would you connect an on-premises warehouse to your VPCs, and when would you choose Direct Connect over a Site-to-Site VPN?`,
    answer: `I start with a {{term:Site-to-Site VPN}}, because it can be running the same day. A VPN connection provides two IPsec tunnels over the internet, terminating on two different AWS endpoints, attached to a virtual private gateway or, better, to the transit gateway so every VPC can share it. It costs {{price:vpc.vpn.connection.hour}} plus data transfer, it is always encrypted, and each tunnel carries up to 1.25 Gbps. For KiranaLoop's Pune warehouse (\`192.168.40.0/22\`) that is enough: stock updates and order pulls, not bulk data. I use BGP so routes propagate and traffic moves between tunnels automatically, and a second customer gateway device on site removes the single point of failure.

{{term:Direct Connect}} is a private circuit from a colocation facility into AWS: dedicated ports of 1, 10, 100 or 400 Gbps, or smaller hosted connections from a partner. I choose it when traffic is large and steady, when latency must be predictable, or when the lower data transfer rate pays for the port. It takes weeks to provision, is not encrypted by default (MACsec on supported ports, or a VPN over it), and one connection is a single point of failure, so resilient designs use two connections at two locations, or keep the VPN as backup.

What I check either way: CIDRs that do not overlap, BGP preferences so traffic prefers the circuit and falls back to the VPN, and hybrid DNS through Route 53 Resolver endpoints so warehouse systems can resolve private AWS names.`,
    followups: [
      { q: `Is traffic over Direct Connect encrypted?`, a: `Not by default. Use MACsec on supported dedicated connections, run a Site-to-Site VPN over the Direct Connect link, or rely on TLS in every application.` },
      { q: `How do you make a VPN-only design highly available?`, a: `Use both tunnels with BGP, add a second customer gateway device with its own VPN connection, terminate on a transit gateway, and alarm on the \`TunnelState\` metric in CloudWatch.` }
    ],
    why: `The answer gives a default (VPN first), concrete reasons to move to Direct Connect, and the encryption and resilience caveats that catch people out. Linking it to BGP, the transit gateway and hybrid DNS shows you see the whole hybrid design, not a product comparison.`
  },
  {
    id: 'iv-network-16', cat: 'network', module: 'm03', type: 'scenario', difficulty: 3, freq: 'occasional',
    q: `Warehouse servers must resolve names in a Route 53 private hosted zone, and your instances must resolve the warehouse's internal names. How do you set up DNS?`,
    answer: `The {{term:Route 53 Resolver}} at the VPC's .2 address answers for private hosted zones, but only for queries from inside the VPC, and it knows nothing about the warehouse's own DNS. Forwarding on-premises queries to the .2 address over the VPN is not supported. Resolver endpoints bridge the two directions.

**Warehouse to AWS: an inbound endpoint.** It places Resolver addresses in two subnets in different AZs of KiranaLoop's shared-services VPC. The warehouse DNS servers get a conditional forwarder: queries for \`aws.kiranaloop.internal\` go to those addresses over the VPN, and the Resolver answers from the private hosted zone associated with that VPC.

**AWS to the warehouse: an outbound endpoint plus forwarding rules.** A rule says "send queries for \`pune.kiranaloop.local\` to the warehouse DNS servers", and the outbound endpoint's interfaces forward them across the VPN. I associate the rule with every VPC that needs it, or share it with other accounts through AWS RAM.

Details that make it work: the endpoints' security groups allow port 53 over UDP and TCP from and to the right sources; NACLs and the VPN carry the same; the private zone is associated with the VPC that holds the inbound endpoint; and the two namespaces stay separate, so no rule and private zone compete for one name.

Endpoints are billed per network interface per hour, so I centralise them in one VPC and share the rules. To test, \`dig\` from a warehouse server against the inbound addresses, and from an instance against the .2 Resolver.`,
    followups: [
      { q: `Why do the endpoints need two AZs?`, a: `Each endpoint address is a network interface in one subnet, so two subnets in different AZs keep DNS working if one AZ fails. The warehouse forwarder lists both addresses.` },
      { q: `How would you block instances from resolving known malicious domains?`, a: `Route 53 Resolver DNS Firewall with a domain list (AWS managed lists or your own) associated with the VPCs. Security groups and NACLs cannot filter traffic to the Resolver.` }
    ],
    why: `The interviewer is checking that you know which direction each endpoint serves, and why on-premises cannot query the .2 address directly. Operational details (two AZs, port 53 over TCP and UDP, sharing rules through RAM, testing with dig) show you have built hybrid DNS rather than drawn it.`
  },
  {
    id: 'iv-network-17', cat: 'network', module: 'm03', type: 'troubleshooting', difficulty: 2, freq: 'very common',
    q: `An application instance cannot connect to the database in another subnet. Walk me through how you find the cause.`,
    answer: `I read the symptom first. A timeout means packets are dropped on the path; "connection refused" means they arrived and nothing is listening; an authentication error means the network is fine. Then I check layer by layer instead of guessing:

1. **Name.** From a Session Manager shell, \`dig\` the database endpoint: does it resolve to an address in \`10.20.20.0/24\` or \`10.20.21.0/24\` as expected?
2. **Routes** on both subnets. Inside one VPC the local route covers it, unless someone added a more specific route through a firewall; across VPCs there must be peering or transit gateway routes in both directions.
3. **Network ACLs** on both subnets, both directions: 5432 into the data subnet and replies on 1024–65535 back to the app subnet.
4. **Security groups.** \`kl-db-sg\` must allow 5432 from \`kl-app-sg\`, and the app's outbound rules must allow it.
5. **Host and process.** The database must listen on the right address and port with no OS firewall in the way; for RDS, the instance must be available.

Two tools shorten this. {{term:Reachability Analyzer}} reasons over the configuration between the two interfaces and names the blocking route, NACL rule or security group. {{term:VPC Flow Logs}} show what really happened: a REJECT on the request points at a security group or NACL, while an ACCEPT on the request with a REJECT on the reply points at a NACL missing the ephemeral range. Afterwards, \`nc -zv\` or the application's own client confirms the fix.`,
    followups: [
      { q: `Reachability Analyzer says the path is reachable, but the connection still fails. What next?`, a: `It checks configuration up to the network interface. Look above it: the OS firewall, the process listening on the right address and port, TLS or authentication errors, and DNS returning a different address from the one you analysed.` },
      { q: `When would you use Network Access Analyzer instead?`, a: `Reachability Analyzer answers "can A reach B?" for {{price:vpc.reachability.analysis}}. Network Access Analyzer answers "what can reach this?" across many paths, for example proving that nothing on the internet can reach the data subnets.` }
    ],
    why: `Interviewers listen for an ordered method that starts from the symptom and uses tools for evidence instead of trial and error. Knowing what each tool can and cannot see (configuration, real packets, the host) is what separates experienced troubleshooters.`
  },
  {
    id: 'iv-network-18', cat: 'network', module: 'm04', type: 'concept', difficulty: 1, freq: 'very common',
    q: `What happens, step by step, when a store owner types https://www.kiranaloop.example into a phone's browser?`,
    answer: `1. **DNS.** The phone asks its resolver, usually the mobile operator's, for the name. With an empty cache the resolver asks a root server, which refers it to the top-level domain's servers (.in or .com for a real domain), which refer it to the four Route 53 name servers of our hosted zone. Route 53 answers, through an {{term:alias record}}, with the addresses of our CloudFront distribution, and the resolver caches the answer for its TTL.
2. **Connection.** The browser opens a TCP connection to the nearest CloudFront edge on port 443 (SYN, SYN-ACK, ACK), or QUIC over UDP for HTTP/3.
3. **TLS.** The ClientHello carries the host name (SNI), so CloudFront presents the certificate for \`www.kiranaloop.example\`, issued by ACM in us-east-1. The browser checks the chain and the name, the two sides agree keys (one round trip in TLS 1.3), and everything after this is encrypted.
4. **HTTP.** The browser sends \`GET /\`. CloudFront matches the path to a cache behaviour and looks up the cache key. On a hit it answers from the edge; on a miss it fetches \`index.html\` from the private storefront bucket, signing the request with origin access control, keeps it for its TTL and returns it.
5. **The page.** Assets with hashed names come from the edge cache; the call to \`/api/products\` goes uncached to \`kl-alb\`, which sends it to a healthy catalogue instance on 8080.

If any step broke I would check it with \`dig\`, \`curl -v\`, the \`X-Cache\` response header and the ALB access logs, in that order.`,
    followups: [
      { q: `Where can this be slow, and how would you see it?`, a: `DNS on a cold cache, the TCP and TLS round trips, and cache misses that travel to the origin. The browser's network timing shows each phase; CloudFront's cache hit rate and origin latency metrics show the CDN's share.` },
      { q: `What changes with HTTP/3?`, a: `The browser uses QUIC over UDP 443, which combines the transport and TLS 1.3 handshakes and stops one lost packet from stalling every stream. CloudFront supports it when HTTP/3 is enabled on the distribution.` }
    ],
    why: `This classic question tests whether you can join DNS, TCP, TLS and HTTP into one story, then place the AWS services on it. Ending with the check for each step turns a textbook answer into a troubleshooting map, which is what support and cloud engineer interviewers want.`
  },
  {
    id: 'iv-network-19', cat: 'network', module: 'm04', type: 'concept', difficulty: 1, freq: 'common',
    q: `What is the difference between a CNAME and a Route 53 alias record, and why can't the zone apex be a CNAME?`,
    answer: `A CNAME says "this name is another name": a resolver that asks for \`www.kiranaloop.example\` gets \`CNAME d111abcdef8.cloudfront.net\` and must look that name up too. It works for any target, inside or outside AWS, but DNS forbids a CNAME from sharing its name with any other record. The zone apex, \`kiranaloop.example\`, always holds the zone's NS and SOA records, so it can never be a CNAME.

An alias record is a Route 53 feature rather than a DNS record type. You create an A or AAAA record whose value points at an AWS resource: an ALB or NLB, a CloudFront distribution, an API Gateway custom domain, a Global Accelerator, an S3 website endpoint or another record in the same zone. Route 53 looks up the target's current addresses itself and answers with ordinary A or AAAA records. So it works at the apex, follows a load balancer's changing node addresses, and queries for aliases to AWS resources are free. With Evaluate target health, the alias can also follow the target's health.

At KiranaLoop, \`kiranaloop.example\` and \`www\` are aliases to the CloudFront distribution and \`api\` is an alias to \`kl-alb\`. I use a CNAME only where Route 53 cannot alias the target, such as a third-party SaaS host name, and for validation records such as ACM's.

The mistake I look for: someone copying a load balancer's current IP addresses into an A record, which breaks as soon as the load balancer scales or replaces nodes.`,
    followups: [
      { q: `What TTL does an alias record use?`, a: `The target's: Route 53 applies the TTL of the AWS resource, 60 seconds for a load balancer, and you cannot set your own on the alias.` },
      { q: `Why does using aliases lower the DNS bill?`, a: `Route 53 does not charge for queries to alias records that point at AWS resources, while standard queries cost {{price:route53.queries.million}}.` }
    ],
    why: `The answer explains the DNS rule behind the apex problem instead of only stating it, then shows what an alias really returns. Real use cases for each and the copied-IP mistake show practical experience.`
  },
  {
    id: 'iv-network-20', cat: 'network', module: 'm04', type: 'scenario', difficulty: 2, freq: 'common',
    q: `You must move api.kiranaloop.example from an old load balancer to a new one with no downtime. The record's TTL is one day. How do you do it?`,
    answer: `The {{term:TTL}} is the problem: resolvers that cached the answer keep using the old address for up to 86,400 seconds after I change it, and nothing can recall a cached answer. So the move has four phases.

**Prepare, at least one old TTL ahead.** Lower the record's TTL to 60 seconds at least 24 hours before the move, so that afterwards every resolver that honours TTLs holds it for a minute at most. Meanwhile I deploy the new load balancer and targets, test it through its own DNS name with the \`Host\` header set, and confirm its ACM certificate covers the name.

**Switch gradually.** Weighted records send 10% of answers to the new load balancer while I watch its 5xx count and latency, then 50%, then 100%. Weighted routing splits DNS answers, not requests, so large resolvers make the split lumpy; for an exact per-request split I would use weighted target groups behind one ALB.

**Keep the old one.** It stays running for at least a day, because some clients ignore TTLs and long-lived connections stay where they are. KiranaLoop's Java clients need care: the JVM caches DNS answers for 30 seconds by default, and connection pools hold sockets far longer, so I set a maximum connection age.

**Finish.** When the old load balancer's request count reaches zero, I delete it and raise the TTL again, for example to 3,600 seconds.`,
    followups: [
      { q: `The new record is an alias to an ALB. Which TTL applies after the move?`, a: `The alias uses the load balancer's 60-second TTL. You still have to wait out the old record's TTL once, because resolvers cached the old answer before the change.` },
      { q: `What would you watch during the switch?`, a: `Request counts on both load balancers (the old one should fall towards zero), \`HTTPCode_ELB_5XX_Count\` and \`HTTPCode_Target_5XX_Count\`, target response time, and the health of the new targets.` }
    ],
    why: `The interviewer wants to hear that TTLs must be lowered a full TTL before the change, because cached answers cannot be recalled. A gradual weighted switch, keeping the old endpoint alive and the JVM DNS cache point show you have done a migration rather than read about one.`
  }
]);

COURSE.addInterview([
  {
    id: 'iv-network-21', cat: 'network', module: 'm04', type: 'concept', difficulty: 2, freq: 'common',
    q: `KiranaLoop needs four things from DNS: a canary for a new catalogue version, a second Region for distributors in the Gulf, an active-passive recovery site in Hyderabad, and Indian stores kept on Indian infrastructure. Which Route 53 routing policy fits each?`,
    answer: `Each {{term:routing policy}} answers a different question, so I match the requirement to the question.

**Canary: weighted.** Two records with the same name, weights 95 and 5, so about 5% of DNS answers point at the new version. It is approximate, because a resolver caches one answer for all its users; for exact percentages I would use weighted target groups on the load balancer.

**Gulf distributors: latency.** Records in ap-south-1 and me-central-1; Route 53 answers with the Region that has the lowest measured latency from the user's resolver, and with health checks an unhealthy Region drops out.

**Recovery site: failover.** A primary record that is health-checked (or an alias with Evaluate target health) and a secondary for the Hyderabad stack, returned only while the primary is unhealthy.

**Indian stores in India: geolocation.** Answers by the user's location: continent, country or, in some countries, a state. A rule for India sends KiranaLoop's Indian stores to ap-south-1, and a default record catches every location without a rule. It routes, but it does not enforce: a user on a foreign VPN appears elsewhere, so the application still checks residency.

The others I would mention: geoproximity to shift traffic between Regions with a bias, multivalue answer for up to eight healthy addresses chosen at random, IP-based routing by the client's network, and simple for one resource. Policies can be nested through alias records, for example latency between Regions with failover inside each.`,
    followups: [
      { q: `How is geolocation different from latency routing?`, a: `Geolocation chooses by where the user's resolver (or the client subnet it passes on) appears to be, whatever the speed; latency routing chooses the Region with the lowest measured latency. Use geolocation for legal or content reasons, latency for performance.` },
      { q: `What does a geolocation query from a country you did not configure get?`, a: `The default record, if you created one; otherwise Route 53 returns no answer for that location. So I always create a default.` }
    ],
    why: `Mapping each requirement to a policy, and stating each policy's limit (DNS-level splits, resolver location, no enforcement of residency), shows you understand how DNS routing behaves in practice. Nesting policies and the default record are signs of real configuration experience.`
  },
  {
    id: 'iv-network-22', cat: 'network', module: 'm04', type: 'concept', difficulty: 2, freq: 'common', must: 16,
    q: `Explain Route 53 failover routing with health checks.`,
    answer: `Failover routing is active-passive DNS. I create two records with the same name and type, one marked primary and one secondary. Route 53 answers with the primary while it is healthy, and with the secondary only while the primary is unhealthy. The records never change; health only decides which one is returned.

Health comes from one of two places. A Route 53 {{term:health check}} is a probe from health checkers in several AWS Regions: HTTP, HTTPS or TCP, every 30 seconds (or 10 for fast checks), with a failure threshold of 3 by default. An HTTP check passes on a 2xx or 3xx answer within the time limits, and the endpoint counts as healthy while more than 18% of checkers say so, so one checker's network trouble cannot trigger a failover. For alias records to AWS resources, Evaluate target health uses the target's own health instead, for example an ALB with no healthy targets.

For KiranaLoop's orders API, the primary is an alias to \`kl-alb\` in Mumbai, with an HTTPS health check on \`/health\` that tests what placing an order needs; the secondary points at the recovery stack in Hyderabad; the TTL is 60 seconds.

The trade-offs: switching takes detection (30 seconds × 3) plus the TTL plus client caches, so roughly three minutes. A health check that the endpoint's security group blocks fails a healthy primary over, so I allow the \`ROUTE53_HEALTHCHECKS\` ranges. And failover moves traffic, not data: the secondary needs replicated data, or it only serves errors faster.`,
    followups: [
      { q: `How do you health-check a private endpoint that internet health checkers cannot reach?`, a: `Base the health check on a CloudWatch alarm, for example on the internal ALB's \`HealthyHostCount\` or an internal canary, or use a Route 53 private endpoint health check that runs from a health check source inside your VPC.` },
      { q: `How do you fail back safely?`, a: `Route 53 returns to the primary as soon as its check passes again, so make sure the primary's data has caught up first. A manual switch, such as an Application Recovery Controller routing control, makes fail-back a decision rather than an accident.` }
    ],
    why: `A complete answer covers the records, where health comes from, the thresholds and how long a switch really takes, then the traps: blocked health checkers, client caches and data that failover does not move. That shows you have designed it end to end.`
  },
  {
    id: 'iv-network-23', cat: 'network', module: 'm04', type: 'concept', difficulty: 1, freq: 'very common', must: 14,
    q: `ALB versus NLB: when do you need each?`,
    answer: `An {{term:Application Load Balancer}} works at layer 7. It terminates HTTP and HTTPS, reads each request and routes it by host, path, headers, method or query string to target groups of instances, IP addresses, containers or Lambda functions. It adds \`X-Forwarded-For\` and \`X-Forwarded-Proto\`, handles WebSockets and gRPC, redirects, fixed responses and user authentication, and takes an AWS WAF web ACL. Its node addresses change as it scales, so clients use its DNS name.

A {{term:Network Load Balancer}} works at layer 4. It forwards TCP, UDP and TLS connections without reading HTTP, keeps one static IP address per AZ (or your Elastic IPs), preserves the client's source address, handles very high connection rates with low latency, and is the front end of every PrivateLink endpoint service.

At KiranaLoop, \`kl-alb\` fronts the API and the catalogue service, because we route \`/api/*\` by path and attach WAF. I would add an NLB when a payment partner must allow-list fixed IP addresses, for a non-HTTP protocol such as an MQTT feed from delivery vans, for TLS passthrough when targets must terminate TLS themselves, or to publish the catalogue API to distributors through PrivateLink. When I need fixed addresses and HTTP routing together, an NLB with an ALB-type target group goes in front of the ALB, or I use Global Accelerator.

In ap-south-1 the ALB costs {{price:elb.alb.hour}} plus {{price:elb.alb.lcu.hour}}; the NLB {{price:elb.nlb.hour}} plus {{price:elb.nlb.lcu.hour}}. One NLB detail I check: security groups can only be added when it is created.`,
    followups: [
      { q: `How do cross-zone load balancing defaults differ?`, a: `It is always on for an ALB, at no extra charge. On an NLB it is off by default, so each node sends traffic only to targets in its own AZ, and turning it on adds inter-AZ data charges.` },
      { q: `Can an NLB check target health over HTTP?`, a: `Yes. NLB target groups can use TCP, HTTP or HTTPS health checks, so you can still call \`/health\` while the listener forwards raw TCP.` }
    ],
    why: `The answer states the layer difference, then gives concrete triggers for an NLB (fixed IPs, non-HTTP protocols, passthrough, PrivateLink) instead of "the NLB is faster". The NLB-in-front-of-ALB pattern and the security-group-at-creation detail show hands-on knowledge.`
  },
  {
    id: 'iv-network-24', cat: 'network', module: 'm04', type: 'design', difficulty: 2, freq: 'common',
    q: `Where would you terminate TLS for a public API, and how do the certificates get there and stay valid?`,
    answer: `For most web APIs I terminate TLS on CloudFront or the ALB, because there the certificate is managed for me and WAF and path routing can see the HTTP request.

**Certificates.** I request a public certificate from {{term:ACM}} for \`kiranaloop.example\` and \`*.kiranaloop.example\` with DNS validation: ACM gives a CNAME, I create it in Route 53, and while that record exists ACM renews the certificate automatically. That matters more now that public certificates are valid for 198 days. The private key never leaves AWS. For CloudFront the certificate must be in us-east-1; for \`kl-alb\`, in ap-south-1.

**Listener settings.** The HTTPS listener gets an explicit security policy, \`ELBSecurityPolicy-TLS13-1-2-Res-PQ-2025-09\`, because the CLI, CloudFormation and CDK default is still \`ELBSecurityPolicy-2016-08\`, which accepts TLS 1.0. Port 80 only redirects to HTTPS with a 301. SNI lets one listener serve several certificates.

**Behind the termination point.** Plain HTTP to targets in private subnets is usually acceptable. Where policy demands encryption everywhere, I use HTTPS target groups; the ALB accepts any certificate on the target, so a private CA or self-signed certificate works. If the targets themselves must hold the keys, an NLB with TCP passthrough is the alternative.

What I check: that the application trusts \`X-Forwarded-Proto\` so it builds \`https://\` links and does not loop on its own redirect, and a \`DaysToExpiry\` alarm for any certificate imported into ACM, because ACM cannot renew those.`,
    followups: [
      { q: `The certificate has stayed in "Pending validation" for hours. Why?`, a: `The validation CNAME is missing, sits in a hosted zone that is not the one delegated from the registrar, or a CAA record does not allow Amazon to issue. \`dig\` against a public resolver shows which.` },
      { q: `Does \`*.kiranaloop.example\` cover \`api.v2.kiranaloop.example\` and the apex?`, a: `No. A wildcard covers exactly one label, so the apex and deeper names must be added to the certificate as extra names.` }
    ],
    why: `The answer makes a deliberate choice of termination point, then covers the details that cause real incidents: DNS validation for renewals, the default security policy trap, the Region rule for CloudFront and the \`X-Forwarded-Proto\` loop. That shows production experience with TLS on AWS.`
  },
  {
    id: 'iv-network-25', cat: 'network', module: 'm04', type: 'troubleshooting', difficulty: 2, freq: 'common',
    q: `Every target in the ALB's target group shows unhealthy, yet the application answers when you call it on the instance. What do you check?`,
    answer: `"It answers on the instance" usually means \`curl localhost:8080/health\` works. That proves the process is up, not that the load balancer can reach it or likes its answer. So I read the reason code first: \`aws elbv2 describe-target-health\` returns \`Target.Timeout\`, \`Target.ResponseCodeMismatch\` or \`Target.NotInUse\`, and each points at a different layer.

**Timeout: the network.** Health checks come from the ALB nodes' private addresses in the public subnets. \`kl-app-sg\` must allow 8080 (and the health check port, if different) from \`kl-alb-sg\`; the app subnets' NACL must allow the request in and the replies out; and the application must listen on \`0.0.0.0\`, not only on \`127.0.0.1\`.

**Response code mismatch: the check itself.** The path, port or expected code is wrong. The default path is \`/\`, which may redirect (302) or demand a login (401), while the default success code is 200. KiranaLoop checks \`/health\` and expects 200. A health endpoint that waits on a slow database fails here too.

**Not in use: registration.** The target sits in an AZ the load balancer does not use, or no listener rule forwards to the target group.

Then timing. The defaults (every 30 seconds, unhealthy after 2 failures, healthy after 5 successes) can mark a slow-starting Java service unhealthy before it is ready, so the Auto Scaling group needs a health check grace period. And when every target is unhealthy, the ALB fails open and sends traffic to all of them, which hides the problem until users see errors.`,
    followups: [
      { q: `Should the load balancer's health check test the database?`, a: `No. A shallow check (the process is up and can serve) avoids failing every target, and replacing healthy instances, when the database has a blip. Deep checks belong in monitoring and in Route 53 failover health checks.` },
      { q: `How do you see health check failures over time?`, a: `The \`UnHealthyHostCount\` and \`HealthyHostCount\` metrics per target group and AZ, and the ALB's health check logs in S3, which record each check's result and reason.` }
    ],
    why: `Starting from the reason code is the move interviewers want, because it turns a vague symptom into one of three layers. The localhost binding, the default path and success code, the grace period and fail-open behaviour separate someone who has fixed this from someone guessing.`
  },
  {
    id: 'iv-network-26', cat: 'network', module: 'm04', type: 'concept', difficulty: 2, freq: 'common', must: 15,
    q: `How does CloudFront keep an S3 bucket private while serving its content?`,
    answer: `With {{term:origin access control}} (OAC). The bucket stays private, with Block Public Access on and no public policy, and CloudFront signs every request it sends to the bucket with SigV4 as the CloudFront service. The bucket policy allows exactly that caller and nothing else.

For KiranaLoop's storefront, the policy on \`kl-storefront-<suffix>\` has one allow statement: principal \`cloudfront.amazonaws.com\`, action \`s3:GetObject\` on the bucket's objects, condition \`AWS:SourceArn\` equal to our distribution's ARN. Without that condition, any CloudFront distribution in any account could read the bucket. If the objects use SSE-KMS, the key policy needs a matching statement that allows \`kms:Decrypt\` for the same principal and condition. The OAC signs always, which also makes CloudFront use HTTPS to S3.

The result: viewers reach the files only through the distribution, where TLS, caching, the WAF web ACL, signed URLs for private files and access logs all apply. A request to the bucket's own URL returns 403, one of the checks in the Module 4 lab.

OAC replaces the legacy origin access identity (OAI), and unlike OAI it supports SSE-KMS, every Region and requests such as PUT. To migrate, I allow both in the bucket policy, switch the origin, then remove the OAI statement. What I would not do is make the bucket public and use its website endpoint as the origin: that endpoint cannot use OAC, and anyone could go around CloudFront.`,
    followups: [
      { q: `Missing files return 403 instead of 404 through CloudFront. Why?`, a: `With only \`s3:GetObject\` allowed, S3 answers 403 for keys that do not exist, because the caller may not list the bucket. Allow \`s3:ListBucket\` for the same principal if you want 404s, or map the error to a custom error page.` },
      { q: `How would you serve private invoices to logged-in store owners from the same distribution?`, a: `A separate cache behaviour for \`/invoices/*\` that requires signed URLs or signed cookies from a trusted key group, issued by the API after it checks the store owner; the bucket stays private behind OAC.` }
    ],
    why: `The interviewer listens for OAC, the bucket policy with the service principal and the \`AWS:SourceArn\` condition, and Block Public Access staying on. The KMS statement, the 403 check, the OAI migration and the website-endpoint anti-pattern show you have built it rather than memorised it.`
  },
  {
    id: 'iv-network-27', cat: 'network', module: 'm04', type: 'troubleshooting', difficulty: 2, freq: 'common',
    q: `After a deployment, some users still see the old storefront and others see a broken mix of old and new files. What happened, and how do you fix it now and for the future?`,
    answer: `CloudFront is serving cached copies until their TTLs end. If \`index.html\` and the asset files kept their names and the origin sent no \`Cache-Control\` header, a managed policy such as CachingOptimized keeps them for its default TTL of one day. Edge locations fetched KiranaLoop's new storefront files at different times, so a user can get a new \`index.html\` that references a new \`app.js\` while that edge still holds the old one, or the reverse: the broken mix.

**Fix now.** Create an {{term:invalidation}} for the affected paths, for example \`/index.html\` and \`/assets/*\`, and wait for it to complete. The first 1,000 paths a month are free, and a wildcard counts as one path. Browsers may hold copies too, so some users need a reload.

**Fix for good:** stop depending on invalidations.
- Build assets with a content hash in the name (\`app.3f9c2b.js\`) and upload them with \`Cache-Control: public, max-age=31536000, immutable\`. Each release creates new URLs, so old and new can never mix.
- Give \`index.html\`, the one file whose name never changes, a short \`max-age\` such as 60 seconds, or \`no-cache\` with a cache policy whose minimum TTL is 0, so CloudFront revalidates with the origin.
- Deploy in order: new assets first, then the new \`index.html\`; delete old assets only after a few days.

Afterwards I check the \`X-Cache\` and \`Age\` response headers from a few locations, and the cache hit rate, which stays high because hashed assets are cached for a year.`,
    followups: [
      { q: `Why not invalidate \`/*\` on every deployment?`, a: `It empties every edge at once, so the origin takes a burst of misses and users get slower pages; paths beyond 1,000 a month are charged; and browser caches stay stale anyway. Versioned names avoid all of that.` },
      { q: `API responses are cached when they should not be. What do you check?`, a: `The \`/api/*\` cache behaviour should use the CachingDisabled policy with an origin request policy such as AllViewerExceptHostHeader, and the API should send \`Cache-Control: private\` or \`no-store\` on personalised responses.` }
    ],
    why: `The answer explains the mechanism behind both symptoms (TTLs per edge, unchanged file names), separates the emergency fix from the permanent one, and gives the exact headers. Interviewers hear that you treat invalidation as a repair tool and versioned assets as the design.`
  },
  {
    id: 'iv-network-28', cat: 'network', module: 'm04', type: 'design', difficulty: 2, freq: 'common',
    q: `Bots are flooding your public order API from many IP addresses. How would you protect it with AWS WAF and Shield?`,
    answer: `First, one front door. The API sits behind CloudFront and the ALB accepts traffic only from CloudFront (a VPC origin, or the origin-facing prefix list plus a secret header), so nothing goes around the protections. WAF cannot attach to an API Gateway HTTP API at all, which makes CloudFront in front even more important there.

Then a {{term:web ACL}} on the distribution, created in us-east-1:
- **AWS managed rule groups:** the IP reputation and anonymous IP lists for known bad sources, the core rule set and known bad inputs for common exploits. I start them in Count mode, read the WAF logs and sampled requests, then switch to Block.
- **Rate-based rules:** one per client IP with a scope-down statement on \`/orders\`, using the default 300-second window, and a tighter one on login. Limits come from measured traffic, with headroom for carrier-grade NAT, where many genuine KiranaLoop store phones share one address. Against a distributed bot I aggregate on a custom key, such as the API key header, rather than the IP.
- **Bot Control or a CAPTCHA or challenge action** for suspicious clients, if those are not enough.

Shield Standard is free and already absorbs network-layer floods at the edge. Shield Advanced, at {{price:shield.advanced.month}} with a one-year commitment, adds the response team, cost protection and automatic application-layer mitigation; I recommend it only when downtime costs justify it.

The basic setup costs {{price:waf.webacl.month}} for the web ACL, {{price:waf.rule.month}} for each rule and {{price:waf.requests.million}}; from 1 February 2027 the web ACL and rule fees go, replaced by {{price:waf.protected.resource.hour}} for the distribution.`,
    followups: [
      { q: `Why are WAF rate limits not exact quotas?`, a: `WAF estimates request rates and acts near the limit, with some delay, so a client can briefly exceed it. Exact per-customer quotas belong in API Gateway usage plans for REST APIs, or in the application.` },
      { q: `What would you log and alarm on?`, a: `WAF logs to CloudWatch Logs, S3 or Firehose, plus the \`BlockedRequests\` and per-rule \`CountedRequests\` metrics. Alarms on a sudden rise in blocked requests and on the origin's 5xx rate show whether the rules work or are blocking real users.` }
    ],
    why: `A strong answer closes the bypass first, then layers managed rules, tuned rate limits and bot controls, with Count before Block. Carrier-grade NAT, custom aggregation keys and an honest view of Shield Advanced's price show judgement rather than a checklist.`
  },
  {
    id: 'iv-network-29', cat: 'network', module: 'm04', type: 'troubleshooting', difficulty: 3, freq: 'very common',
    q: `Users report that the order API first returned 502 errors and is now returning 504s. Walk me through how you find the cause.`,
    answer: `First I establish who produced the error. ALB metrics split \`HTTPCode_ELB_5XX_Count\` (the load balancer generated it) from \`HTTPCode_Target_5XX_Count\` (the application returned it), and the access logs give \`elb_status_code\`, \`target_status_code\` and three processing times per request. A 502 or 504 with a target status of \`-\` means the ALB never got a usable answer.

**502 Bad Gateway:** the target answered badly. It reset the connection (the process crashed or does not listen on 8080), closed an idle keep-alive connection that the ALB was about to reuse, sent malformed headers, or failed the TLS handshake of an HTTPS target group. Occasional 502s usually mean the application's keep-alive timeout is shorter than the ALB's 60-second idle timeout.

**504 Gateway Timeout:** the ALB waited and gave up. It could not connect within 10 seconds (a security group or NACL now blocks it, including the ephemeral ports back to the ALB subnets), or the target did not answer within the idle timeout.

A 502 that turns into 504s fits a story like this at KiranaLoop: a deployment crashed the catalogue service (resets, 502), then the restarted instances hung waiting on the database until requests passed 60 seconds (504). So I check, in order: target health and reason codes; what changed (deployments, security groups, NACLs); \`target_processing_time\` in the logs; the application logs and its connection pool; then the database's own metrics. The fix follows the evidence, and I keep alarms on both 5XX metrics and on target response time.`,
    followups: [
      { q: `What does a 503 from the ALB mean?`, a: `The target group chosen by the rule has no registered or usable targets, for example after a deployment deregistered them all, or the targets sit in AZs the load balancer does not use.` },
      { q: `How would you tell a slow database from a slow application?`, a: `Compare \`target_processing_time\` with traces and database metrics. If spans spend their time in JDBC calls, or the connection pool is exhausted, it is the database or the pool size; if the instances' CPU is saturated, it is the application.` }
    ],
    why: `Interviewers want you to locate who produced the error before theorising, using ELB-versus-target metrics and access-log fields. Mapping 502 and 504 to their documented causes, then building a plausible timeline and an ordered set of checks, is what a strong production troubleshooter sounds like.`
  },
  {
    id: 'iv-network-30', cat: 'network', module: 'm04', type: 'design', difficulty: 3, freq: 'occasional',
    q: `KiranaLoop runs its order API in Mumbai with a standby in Hyderabad. Would you use CloudFront, Global Accelerator or Route 53 to move users between Regions, and why?`,
    answer: `It depends on what the clients need, so I compare how each one moves traffic.

**Route 53 failover records** are the simplest and cheapest: a health check on the Mumbai endpoint and a secondary record for Hyderabad. The weakness is caching: a switch takes detection time plus the record's TTL plus client caches, and some clients ignore TTLs, so expect minutes.

**{{term:Global Accelerator}}** gives two static {{term:anycast}} IPv4 addresses that never change. Clients enter the AWS network at the nearest edge and travel on the AWS backbone to a healthy endpoint group; when Mumbai's endpoints fail their health checks, traffic moves to Hyderabad with no DNS change and no wait for caches. It carries any TCP or UDP traffic, caches nothing, and TLS still ends at our ALB. It costs {{price:ga.accelerator.hour}} plus a per-GB premium.

**CloudFront** ends TLS at the edge, caches, runs WAF and can fail over between origins with an origin group, but origin failover retries only GET, HEAD and OPTIONS requests, so it does not protect \`POST /orders\`.

For KiranaLoop's store apps, which call an HTTPS API by host name, I would start with Route 53 failover and a 60-second TTL, because the data layer's own failover takes minutes anyway. I would choose Global Accelerator if a payment partner must allow-list fixed addresses, or if the recovery objective is tighter than DNS caching allows. CloudFront stays in front of the storefront for caching and WAF either way.`,
    followups: [
      { q: `Does a standby endpoint group with a traffic dial of 0 still receive failover traffic?`, a: `Yes. Dials shape normal traffic only; when the primary group has no healthy endpoints, Global Accelerator sends traffic to the nearest healthy group and ignores the dials.` },
      { q: `What must be true of the data layer for any of these to work?`, a: `Hyderabad must hold recent data and accept writes after a switch: DynamoDB global tables or a promoted Aurora secondary, replicated S3 buckets, and secrets and keys available there. Moving traffic to an empty Region only moves the outage.` }
    ],
    why: `The answer compares the mechanisms (DNS caching, anycast addresses, edge caching) rather than product lists, names the limit of each, including CloudFront's GET-only origin failover, and ends with a reasoned choice for this workload. Linking it to the data layer shows architect-level thinking.`
  }
]);

COURSE.addInterview([
  {
    id: 'iv-storage-01', cat: 'storage', module: 'm06', type: 'concept', difficulty: 1, freq: 'common',
    q: `Is S3 a file system? What consistency does it give you when several processes read and write the same object?`,
    answer: `No. S3 is an object store: a flat key-value store where each {{term:object}} is a whole value, addressed by a key and read or written over HTTPS. A key such as \`stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg\` is one string; the "folders" in the console are only {{term:key prefix}}es drawn as folders. So there is no rename (it is a copy plus a delete for every object), no append, no partial overwrite, no locking and no directory operations, all of which a file system would give you.

For consistency, S3 has been strongly consistent since December 2020: after a successful PUT, overwrite or DELETE, every later GET and LIST sees the result, in every Region, at no extra cost. A store owner's new product photo is visible to the catalogue service the moment the upload returns.

What strong consistency does not give you is coordination between writers. If two processes overwrite the same key at the same time, the last write wins, and a read-modify-write of a JSON object can lose updates. For that I use {{term:conditional write}}s: \`If-None-Match: *\` creates an object only if it does not exist, and \`If-Match\` with the ETag I read replaces it only if nobody changed it in between; otherwise S3 answers 412. Real counters and locks belong in DynamoDB.

Two caveats: bucket configuration, such as a policy change or first enabling versioning, takes a short time to apply everywhere; and software that needs file semantics belongs on EFS, FSx or S3 Files.`,
    followups: [
      { q: `Is LIST strongly consistent too?`, a: `Yes. After a successful write or delete, a later LIST reflects it. What is not instant is bucket-level configuration, for example right after versioning is first enabled.` },
      { q: `How do you "rename a folder" in S3?`, a: `You cannot. You copy every object to the new prefix and delete the old ones, with S3 Batch Operations for millions of objects, which is why the key design matters before the first upload.` }
    ],
    why: `The answer corrects the "file system" assumption with the concrete operations S3 lacks, states the consistency model precisely, then names its limit: concurrent writers. Conditional writes and the DynamoDB alternative show you know how to build on S3 safely.`
  },
  {
    id: 'iv-storage-02', cat: 'storage', module: 'm06', type: 'troubleshooting', difficulty: 2, freq: 'occasional',
    q: `A nightly batch job starts getting 503 Slow Down errors from S3. Why, and what do you change?`,
    answer: `S3 is telling the job that it sends requests faster than the prefix can take at the moment. Each partitioned prefix supports at least 3,500 PUT, COPY, POST or DELETE requests and 11,000 GET or HEAD requests per second. S3 adds partitions as traffic grows, but gradually, and while it scales it returns 503 Slow Down. A new prefix that suddenly receives a burst is the classic case.

At KiranaLoop, suppose the job writes 9,000 export objects a second, all under \`exports/2026-12-23/\`. That is one brand-new prefix taking more than twice one partition's write rate from a standing start, so the first minutes produce 503s.

What I change:
1. **Retry properly.** The AWS SDKs retry 503s with exponential backoff and jitter; I check the job uses that instead of retrying instantly or giving up.
2. **Spread the keys.** Put a high-cardinality part near the start of the key, such as the store ID (\`exports/ST-PUN-0042/2026-12-23/…\`) or a short hash, so requests spread over many prefixes that S3 can scale in parallel. A stable layout lets S3 scale once and keep serving it.
3. **Send fewer requests.** Batch small records into larger objects: one 64 MB file is better than thousands of tiny ones, for S3 and for whatever reads them.
4. **Ramp up.** Increase the job's concurrency over a few minutes instead of starting at full speed.

To see it, I turn on S3 request metrics filtered by prefix, which show the 5xx count and request rate per minute.`,
    followups: [
      { q: `Does using "/" in keys create more partitions?`, a: `No. S3 does not treat "/" specially; a prefix is any run of leading characters. What helps is variety early in the key, not the slash.` },
      { q: `Could KMS be the real bottleneck?`, a: `Yes. With SSE-KMS each PUT and GET can call KMS, which has its own request quotas per account and Region. S3 Bucket Keys cut those calls by up to 99 percent.` }
    ],
    why: `The answer quotes the per-prefix rates, explains why a new prefix hits 503s, and works through KiranaLoop's numbers. Fixes ordered from client behaviour to key design to batching show method, and the KMS follow-up shows awareness of a second, hidden limit.`
  },
  {
    id: 'iv-storage-03', cat: 'storage', module: 'm06', type: 'concept', difficulty: 2, freq: 'common',
    q: `How would you upload and download very large files, such as a 200 GB catalogue export, reliably and fast?`,
    answer: `With {{term:multipart upload}} for writing and byte-range GETs for reading, both in parallel.

**Upload.** A single PUT is limited to 5 GB, so KiranaLoop's 200 GB export must be a multipart upload: start it, send parts of 5 MiB to 5 GiB (the last part can be smaller) in any order and in parallel, then complete it, and S3 assembles the object. An upload can have at most 10,000 parts, which sets the minimum part size: 200 GB ÷ 10,000 is 20 MB, so I would use 64 MiB parts, about 3,000 of them. Each part is retried on its own, so a network blip costs one part, not the whole file. AWS suggests multipart from about 100 MB, and the largest object S3 accepts is 48.8 TiB. In Java I use the S3 Transfer Manager of the AWS SDK for Java 2.x with the CRT-based client, which chooses part sizes and concurrency, and checksums verify every part.

**Download.** Byte-range GETs (\`Range: bytes=…\`) fetch pieces in parallel, let a reader resume after a failure, and let it read only what it needs, such as the footer of a Parquet file.

**Hygiene.** Parts of failed uploads are stored and billed but do not appear in normal listings, so every bucket that receives large uploads gets a lifecycle rule that aborts incomplete multipart uploads after, say, 7 days.

For uploaders far from ap-south-1, S3 Transfer Acceleration can speed things up over the AWS edge network, for an extra per-GB charge.`,
    followups: [
      { q: `How do you find incomplete multipart uploads that are costing money?`, a: `\`aws s3api list-multipart-uploads\` per bucket, or S3 Storage Lens, which reports incomplete multipart upload bytes across the account; an AbortIncompleteMultipartUpload rule then removes them.` },
      { q: `How can a mobile app upload a large file without AWS credentials?`, a: `The server starts the multipart upload, presigns an UploadPart request for each part, lets the app upload the parts directly, then completes the upload. The bucket stays private throughout.` }
    ],
    why: `Doing the part-size arithmetic against the 10,000-part limit is what makes this answer stand out. Parallel byte-range reads, the cost trap of incomplete uploads and the SDK tool you would really use show practical depth.`
  },
  {
    id: 'iv-storage-04', cat: 'storage', module: 'm06', type: 'design', difficulty: 2, freq: 'very common', must: 19,
    q: `Compare S3 storage classes for logs that are read often for 30 days and rarely after.`,
    answer: `Logs age predictably, so {{term:lifecycle rule}}s beat guessing. For KiranaLoop's application and access logs:

- **Days 0–30: S3 Standard** ({{price:s3.standard.gbmonth}}). The logs are read often, by dashboards and Athena searches during incidents, and Standard has no retrieval fee, no minimum duration and no minimum object size.
- **From day 30: Standard-IA** ({{price:s3.standard-ia.gbmonth}}), if old logs are still read now and then and must return in milliseconds. It bills at least 30 days and {{price:s3.standard-ia.retrieval.gb}}, which suits rare reads.
- **From day 90: Glacier Instant Retrieval** ({{price:s3.glacier-ir.gbmonth}}), still milliseconds but a 90-day minimum and a higher retrieval fee; or Glacier Flexible Retrieval ({{price:s3.glacier-fr.gbmonth}}) if a restore of minutes to hours is acceptable for audits.
- **From day 365: Glacier Deep Archive** ({{price:s3.deep-archive.gbmonth}}), 180-day minimum, restores within 12 hours, then expiry when the retention period ends.

For each terabyte that is {{cost:s3.standard.gbmonth * 1024}} a month in Standard against {{cost:s3.glacier-ir.gbmonth * 1024}} in Glacier Instant Retrieval.

Two things decide whether this saves money. Object size: Standard-IA and Glacier Instant Retrieval bill at least 128 KB per object, and every transition is a billed request, so millions of small log files should first be combined into larger objects (Firehose can batch them). Access pattern: if old logs are scanned in full more than about once a month, retrieval fees eat the saving. When nobody knows the pattern, {{term:Intelligent-Tiering}} is the safe default: no retrieval fees, a small monitoring fee per object.`,
    followups: [
      { q: `Why not write the logs straight into Standard-IA from day one?`, a: `They are read often in the first month, so every read pays the retrieval fee, and anything deleted or compacted within 30 days is still billed for 30 days. Standard is cheaper while data is hot.` },
      { q: `The log bucket is versioned. What else must the lifecycle configuration contain?`, a: `NoncurrentVersionExpiration, otherwise expired logs live on as billed noncurrent versions, plus AbortIncompleteMultipartUpload, and ExpiredObjectDeleteMarker in a rule of its own, because S3 rejects it next to an Expiration with \`Days\`.` }
    ],
    why: `It ties each class to the access pattern with real prices and minimum durations, then names the traps that decide whether the plan saves money: the 128 KB minimum, transition requests and retrieval fees. Offering Intelligent-Tiering for unknown patterns shows judgement rather than a memorised table.`
  },
  {
    id: 'iv-storage-05', cat: 'storage', module: 'm06', type: 'troubleshooting', difficulty: 2, freq: 'occasional',
    q: `A bucket has a lifecycle rule that expires objects after 30 days, but its storage bill keeps growing. What is going on?`,
    answer: `The usual cause is {{term:versioning}}. In a versioned bucket an Expiration action does not delete data: it adds a {{term:delete marker}}, and the old object becomes a noncurrent version that is still stored and billed. Every month adds another month of noncurrent versions, so storage grows while a normal listing looks nearly empty.

I confirm it with \`aws s3api list-object-versions\` on a sample prefix, or with S3 Storage Lens, which shows noncurrent version bytes and delete marker counts per bucket.

Other things that hide storage:
- **Incomplete multipart uploads:** billed parts that never appear in \`ListObjectsV2\`. Storage Lens shows these too.
- **A filter that does not match:** a typo in the prefix, or a tag the objects do not carry. \`head-object\` on a recent object returns the \`x-amz-expiration\` header, with the expiry date and rule ID, only if a rule matches.
- **Object Lock:** lifecycle cannot remove versions under retention or legal hold.
- **Another writer**, such as replication, adding data faster than expiry removes it.

The fix for the versioned case is a complete configuration: NoncurrentVersionExpiration after the window in which we may need to undo mistakes (a day for KiranaLoop's exports, the retention period for invoices), optionally keeping the newest few with NewerNoncurrentVersions; ExpiredObjectDeleteMarker, in a separate rule because S3 does not allow it beside the 30-day \`Days\`, to remove lone delete markers; and AbortIncompleteMultipartUpload after 7 days. Lifecycle works asynchronously, but billing for expired objects stops at their expiry time, so the bill falls from the next day.`,
    followups: [
      { q: `Can lifecycle remove a delete marker that still hides older versions?`, a: `No. ExpiredObjectDeleteMarker removes only markers with no noncurrent versions behind them. Expire the versions first, and the markers become expired and are removed.` },
      { q: `How quickly does a new rule act?`, a: `S3 evaluates lifecycle rules about once a day and acts asynchronously, with action times rounded up to midnight UTC, so expect a day or two rather than minutes.` }
    ],
    why: `The interviewer is testing whether you know how expiration behaves in a versioned bucket, the most common lifecycle surprise. Proving it (version listings, Storage Lens, the expiration header) and listing the full set of hygiene rules shows real cost-management experience.`
  },
  {
    id: 'iv-storage-06', cat: 'storage', module: 'm06', type: 'design', difficulty: 2, freq: 'common',
    q: `How would you protect business documents in S3, such as GST invoices, against accidental deletion and ransomware?`,
    answer: `I layer controls so that no single mistake or stolen credential can destroy them.

**Versioning** on \`kl-invoices-<suffix>\`. An overwrite creates a new version and a delete only adds a delete marker, so mistakes are reversible by restoring the previous version. Application roles get \`s3:PutObject\` and \`s3:DeleteObject\` but never \`s3:DeleteObjectVersion\`, \`s3:PutBucketVersioning\` or \`s3:PutLifecycleConfiguration\`, so they cannot remove history.

**Object Lock** for records we must keep. Invoices are written with a default retention in compliance mode for the period the auditors require, so nobody, not even the root user, can delete or overwrite a locked version before that date. Governance mode is the softer choice where an audited override (\`s3:BypassGovernanceRetention\` plus a request header) is acceptable. Retention applies to versions written after it is set, so existing invoices need it applied with S3 Batch Operations.

**A copy outside the blast radius.** Replication to a bucket in a separate backup account, run by a different team and locked as well, so a compromised production account cannot delete the copy; cross-Region replication to ap-south-2 also covers a Regional failure. AWS Backup with a locked vault is an alternative.

**Detection:** CloudTrail data events on the bucket, GuardDuty S3 Protection for unusual access, and an SCP that denies suspending versioning or deleting the bucket.

The trade-offs are cost and rigidity: versions and copies are billed, and compliance-mode retention cannot be shortened, so I test with short retention on a scratch bucket first.`,
    followups: [
      { q: `Ransomware overwrote thousands of invoices with encrypted copies. How do you recover?`, a: `Find the first malicious write in CloudTrail, then for each affected key restore the newest version older than that time, for example with S3 Batch Operations copying those versions over the current ones. Versioning and Object Lock guarantee the good versions still exist.` },
      { q: `Does MFA Delete still have a place?`, a: `It puts permanent version deletes and versioning changes behind the root user's MFA, but only the root user can enable it and it is awkward to automate. Object Lock and SCPs usually give stronger, more manageable protection.` }
    ],
    why: `Interviewers look for layers: reversibility (versioning), immutability (Object Lock), isolation (another account) and detection. Naming the exact permissions that application roles must not have, and the compliance-mode trade-off, shows security depth.`
  },
  {
    id: 'iv-storage-07', cat: 'storage', module: 'm06', type: 'concept', difficulty: 3, freq: 'occasional',
    q: `Your team says, "We have cross-Region replication, so S3 is backed up." Do you agree?`,
    answer: `Not entirely. {{term:replication}} is a copy for availability and locality, not a backup, because it faithfully copies several of the things a backup must protect against.

What it does: S3 Replication copies new objects and new versions asynchronously to one or more buckets in the same or another Region or account, usually within minutes; with Replication Time Control, 99.9% of objects arrive within 15 minutes, for an extra charge. Both buckets need versioning, and S3 uses a role that can read the source and write the destination.

Where it falls short:
- **Existing objects** are not copied when you add a rule; Batch Replication does that.
- **Bad writes are replicated.** If a bug or ransomware overwrites an invoice with garbage, the garbage reaches Hyderabad minutes later. Only older versions save you, and only if they survive.
- **Deletes:** with current, filter-based rules, delete markers are not replicated unless you turn that on, and version-specific deletes never are, which protects the replica; turning on delete marker replication sends deletes across too.
- **Same account, same blast radius:** a compromised administrator can delete both copies.
- Objects in Glacier Flexible Retrieval or Deep Archive, bucket settings and lifecycle actions are not replicated.

So at KiranaLoop replication to \`kl-storefront-dr-<suffix>\` serves DR, and backup is a separate design: versioning and Object Lock, a copy in a separate backup account (replication with Object Lock there, or AWS Backup with a locked vault), and restore tests on a schedule.`,
    followups: [
      { q: `What does replication need for SSE-KMS-encrypted objects?`, a: `The rule must opt in to replicating KMS-encrypted objects, and the replication role needs \`kms:Decrypt\` on the source key and \`kms:Encrypt\` on a key in the destination Region. Otherwise those objects show the status FAILED, which deserves an alarm.` },
      { q: `How do you know replication is keeping up?`, a: `Replication metrics in CloudWatch (bytes and operations pending, replication latency), which come with Replication Time Control or can be turned on per rule, plus event notifications for objects that fail or miss the 15-minute threshold.` }
    ],
    why: `The answer separates availability from recoverability, the heart of the question, and backs it with what replication does and does not copy. Proposing an immutable copy in a separate account plus restore tests shows you design for the failure, not for the checkbox.`
  },
  {
    id: 'iv-storage-08', cat: 'storage', module: 'm06', type: 'design', difficulty: 3, freq: 'common', must: 21,
    q: `How would you prevent accidental public exposure of S3 data across an organisation?`,
    answer: `With guardrails at every level, so that exposure needs several deliberate changes, each of which is blocked or noticed.

**Organisation.** An AWS Organizations S3 policy sets {{term:Block Public Access}} to "all" for every account, so no account administrator can switch it off. An SCP denies \`s3:PutAccountPublicAccessBlock\`, \`s3:PutBucketPublicAccessBlock\` and \`s3:PutBucketOwnershipControls\` to everyone except a security role, so nobody loosens BPA or re-enables ACLs. An {{term:RCP}} adds a perimeter on the resource side: deny access to our buckets from principals outside the organisation, and deny requests without TLS (\`aws:SecureTransport\` false).

**Buckets.** New buckets already have BPA on and ACLs disabled (Bucket owner enforced). Bucket policies name specific principals and prefixes, never \`"Principal": "*"\` without strong conditions. Public content, such as KiranaLoop's storefront, goes through CloudFront with origin access control; private documents are shared through short presigned URLs or cross-account roles. Nobody needs a public bucket.

**Pipeline.** Bucket policies live in infrastructure code, and IAM Access Analyzer's \`check-no-public-access\` and \`validate-policy\` checks run in CI and fail the build on public or unexpected cross-account access.

**Detection.** IAM Access Analyzer external access findings, Security Hub CSPM controls S3.1, S3.5 and S3.8, AWS Config, and Amazon Macie to find where personal or financial data really sits, with findings routed to the security team.

The trade-off is friction for legitimate public needs, so I give teams a paved road: a CDK construct for a private bucket behind CloudFront with OAC.`,
    followups: [
      { q: `Does \`IsPublic: false\` from \`get-bucket-policy-status\` mean the data is safe?`, a: `No. It only says the bucket policy grants no public access. Data can still be over-shared with another account, through an access point, a presigned URL or an over-broad IAM policy, which is what Access Analyzer's external access findings catch.` },
      { q: `Which Block Public Access setting neutralises a public policy that already exists?`, a: `RestrictPublicBuckets: S3 ignores the public and cross-account access the policy grants. BlockPublicPolicy only rejects new public policies.` }
    ],
    why: `Interviewers listen for layers that one person cannot undo: organisation-level BPA, SCPs that protect the guardrails, an RCP perimeter, then checks and detection. Offering a safe paved road for legitimate sharing shows you understand why people make buckets public in the first place.`
  }
]);

COURSE.addInterview([
  {
    id: 'iv-storage-09', cat: 'storage', module: 'm06', type: 'concept', difficulty: 2, freq: 'common',
    q: `When do you need an S3 bucket policy rather than an IAM policy, and how does cross-account access work?`,
    answer: `Inside one account either can grant access: S3 allows a request when an identity policy or the bucket policy allows it and nothing denies it. I put our own roles' permissions in their IAM policies, because that is where we review what a role can do, and keep the {{term:bucket policy}} for rules about the bucket itself.

A bucket policy is needed for three things:
- **Principals in other accounts.** Cross-account access needs both sides: KiranaLoop's bucket policy must allow the other account's role, and that role's own IAM policy must allow the action. Neither alone is enough.
- **Service principals**, such as CloudFront with origin access control or the S3 log delivery service.
- **Rules for every caller**, written as Deny statements: require TLS (\`aws:SecureTransport\`), require our VPC endpoint (\`aws:SourceVpce\`) with a break-glass exception, or require KMS encryption on upload.

With {{term:Object Ownership}} set to Bucket owner enforced, the default, ACLs play no part: objects uploaded by another account still belong to us, and policies decide everything.

Two cross-account details I always check. If the objects use SSE-KMS with a customer managed key, the key policy must also let the other account decrypt, a common cause of AccessDenied when the S3 permissions look right. And for many consumers, {{term:access point}}s give each one its own policy and network origin instead of one giant bucket policy.

For a distributor that uploads stock files, an alternative is a role in our account that they assume with an external ID.`,
    followups: [
      { q: `A cross-account role is allowed in the bucket policy but still gets AccessDenied. Why?`, a: `Usually its own IAM policy does not allow the action, the object's KMS key policy does not allow the role, or an SCP or RCP denies it. With ACLs enabled, the object may also belong to another account.` },
      { q: `What does an S3 access point add?`, a: `Its own host name and policy, optionally restricted to one VPC, so each application or partner gets a narrow policy and the bucket policy delegates to access points instead of growing without limit.` }
    ],
    why: `The answer explains the evaluation rule first, then gives the concrete cases that require a bucket policy. "Cross-account access needs both sides" plus the KMS key policy trap shows you have debugged real cross-account access.`
  },
  {
    id: 'iv-storage-10', cat: 'storage', module: 'm06', type: 'concept', difficulty: 2, freq: 'common',
    q: `SSE-S3, SSE-KMS or client-side encryption: which would you choose for S3 data, and what does a bucket key do?`,
    answer: `Every new object is already encrypted at rest: since January 2023 S3 applies {{term:SSE-S3}} (AES-256 with keys S3 manages) to every upload, at no cost, and it cannot be switched off. So the real questions are who controls the key and whether reading should need a second permission.

**SSE-S3** suits data protected by access control alone, such as KiranaLoop's product images: no key policy to manage, no KMS cost.

**{{term:SSE-KMS}}** with a customer managed key, such as \`alias/kl-app\`, suits sensitive data like GST invoices. A reader then needs \`s3:GetObject\` and \`kms:Decrypt\`, so the key policy is a second, independent gate; every use is logged in CloudTrail; and we can disable the key or grant an auditor's account access through its policy. It costs {{price:kms.key.month}} plus {{price:kms.requests.10k}}, and KMS has request-rate quotas.

**A {{term:bucket key}}** fixes that cost and quota problem. S3 gets a short-lived bucket-level key from KMS and derives object keys from it, instead of calling KMS for every object, which cuts KMS requests by up to 99%. I turn it on for every SSE-KMS bucket; CloudTrail then shows the bucket, not each object, as the encryption context.

**Client-side encryption** means the application encrypts before upload, so S3 never sees plaintext. I use it only when a requirement says AWS must not be able to decrypt, because key management and any searching move into the application. DSSE-KMS, two layers of encryption, exists for rules that demand dual-layer encryption.`,
    followups: [
      { q: `You switched a bucket to SSE-KMS and a reporting job started failing. Why?`, a: `Every reader of the newly written objects now needs \`kms:Decrypt\` on the key, through the key policy or its IAM policy. The job's role, or a cross-account consumer, was not given it.` },
      { q: `Does changing default encryption re-encrypt existing objects?`, a: `No. Existing objects keep their encryption until they are copied; S3 Batch Operations can copy them in place with the new setting.` }
    ],
    why: `It starts from the fact that everything is already encrypted, which reframes the question around key control. Clear criteria for each option, the cost and quota reason for bucket keys, and the readers-need-\`kms:Decrypt\` trap show practical security judgement.`
  },
  {
    id: 'iv-storage-11', cat: 'storage', module: 'm06', type: 'concept', difficulty: 2, freq: 'very common', must: 20,
    q: `How do presigned URLs work, and whose permissions do they use?`,
    answer: `A {{term:presigned URL}} is an ordinary S3 request, such as a PUT to one key, signed in advance with SigV4. The signature, the signer's access key ID, the time and the expiry travel as query parameters, so whoever holds the URL can make exactly that request without AWS credentials. Signing happens locally; nothing is stored in S3.

It uses the signer's permissions, checked when the URL is used, not when it was made. S3 evaluates the request as if the signer had sent it: the signer's IAM policy, the bucket policy, SCPs and RCPs, and the key policy for SSE-KMS objects. A URL signed by a role that cannot write to the bucket is a URL that fails, and removing the signer's permission later breaks every URL it already issued.

How long it works: the expiry you set, at most 7 days with SigV4 (12 hours from the console), or the life of the signing credentials, whichever ends first. A URL signed with role credentials dies with the session, often after an hour.

At KiranaLoop the API authenticates the store owner, checks they own \`ST-PUN-0042\` and the product, and signs a PUT for that product's photo key, valid for five minutes, with a role that can write only under \`stores/\`. For uploads I prefer a presigned POST, whose policy can limit size and content type. The URL is a bearer token, so I keep expiries short, never log URLs, and record who each one was issued to, because CloudTrail shows only the signer.`,
    followups: [
      { q: `A presigned URL returns 403 before its expiry time. What do you check?`, a: `Whether the signing credentials expired or were revoked; whether the signer still has the permission, or a bucket policy, SCP or key policy now denies it; whether the request differs from what was signed (method, key, signed headers such as Content-Type); and the signing machine's clock.` },
      { q: `Can you stop someone using a URL you have already issued?`, a: `Not one URL on its own. You can revoke the signer's sessions or permissions, which kills every URL it signed, or deny old signatures with the \`s3:signatureAge\` condition; short expiries are the practical control.` }
    ],
    why: `The key insight interviewers listen for is that the URL carries the signer's permissions, evaluated at the time of use, and that the signing credentials cap its life. The upload design with a narrowly scoped signer, and treating the URL as a bearer token, show security judgement.`
  },
  {
    id: 'iv-storage-12', cat: 'storage', module: 'm06', type: 'scenario', difficulty: 2, freq: 'common',
    q: `When a store owner uploads a product photo, a worker must create thumbnails. How would you connect S3 to the worker, and what can go wrong?`,
    answer: `I let S3 announce the upload and keep the worker decoupled. An {{term:S3 event notification}} can go to SQS, SNS, Lambda or EventBridge. For KiranaLoop I send \`s3:ObjectCreated:*\` events for the \`stores/\` prefix and \`.jpg\` suffix to the queue \`kl-image-events-q\`, with the dead-letter queue \`kl-image-events-dlq\`, and the worker polls it. The queue absorbs bursts during a sale, retries failed work and lets me scale workers on queue depth. EventBridge is the better choice when several consumers need different filters, or to reach an SQS FIFO queue, which S3 cannot target directly.

What can go wrong, and the defence for each:
- **No permission to deliver.** The queue policy must allow \`s3.amazonaws.com\` to send messages, pinned with \`aws:SourceArn\` to the bucket and \`aws:SourceAccount\`, or S3 rejects the notification configuration.
- **Duplicates and order.** Delivery is at least once, usually within seconds but sometimes a minute or more, and unordered. The worker must be idempotent, for example by writing thumbnails to a deterministic key, and can compare the \`sequencer\` value to ignore an older event for the same key.
- **Loops.** If thumbnails land under the prefix that triggers events, each one triggers another run. Write them under \`thumbnails/\` or to another bucket.
- **Poison messages.** A corrupt image fails every time; after a few receives it moves to the DLQ, and an alarm on the DLQ tells us.
- **Overwriting the configuration.** \`put-bucket-notification-configuration\` replaces the whole configuration, so a script that sends only the new rule deletes the others.`,
    followups: [
      { q: `Why not trigger a Lambda function directly from S3?`, a: `That works for light work, but a queue adds retry control, a DLQ, batching and a buffer when thousands of photos arrive at once. Lambda can still consume the queue through an event source mapping.` },
      { q: `Is there an event for every object, guaranteed?`, a: `Delivery is designed to be at least once, but a nightly reconciliation, such as comparing an S3 Inventory report with the thumbnails, is a cheap safety net for anything missed or failed.` }
    ],
    why: `A strong answer chooses a destination for a reason (buffering, retries, scaling), then covers the documented failure modes: delivery permissions, duplicates, ordering, recursion and the replace-everything configuration call. That shows you have run an event-driven pipeline, not only drawn one.`
  },
  {
    id: 'iv-storage-13', cat: 'storage', module: 'm06', type: 'concept', difficulty: 1, freq: 'very common',
    q: `Explain block, file and object storage on AWS. How do you choose between EBS, EFS and S3?`,
    answer: `They are three shapes of storage, and the software decides which one it needs.

**Block storage** is a raw disk: the operating system puts a file system on it and reads and writes blocks with low latency. On AWS that is EBS, a network volume attached to one instance in one AZ (Multi-Attach and Multi-AZ volumes are special cases), or {{term:instance store}}, fast local disk that is lost when the instance stops. It suits boot volumes and databases you run yourself.

**File storage** is a shared file system over a network protocol, with directories, renames, locks and permissions. {{term:EFS}} is managed NFS for Linux: thousands of clients across AZs, and it grows and shrinks by itself. {{term:FSx}} provides specific file systems: Windows File Server (SMB with Active Directory), Lustre, NetApp ONTAP and OpenZFS.

**Object storage** is whole objects addressed by key over HTTPS: S3. It is the cheapest per GB ({{price:s3.standard.gbmonth}} for S3 Standard, against {{price:efs.standard.gbmonth}} for EFS Standard and {{price:ebs.gp3.gbmonth}} for gp3), scales without limit and serves any number of clients, browsers and services, but it cannot edit or append in place.

At KiranaLoop: product photos and invoices go to S3; a PostgreSQL data directory on EC2 would go to EBS gp3; a folder of catalogue import files that several Linux workers edit goes to EFS; a Windows accounting package shared by distributors' desks goes to FSx for Windows File Server.

What I check: the protocol the software speaks, how many servers share the data, the latency it needs, and the real cost per GB stored.`,
    followups: [
      { q: `Can several EC2 instances share one EBS volume?`, a: `Only io1 or io2 volumes with Multi-Attach, within one AZ, and only with a cluster-aware file system or application; ordinary ext4 or XFS would be corrupted. Shared files belong on EFS or FSx.` },
      { q: `Can you mount an S3 bucket as a file system?`, a: `Yes, two ways: Mountpoint for Amazon S3 for read-heavy or write-once jobs on Linux, with no extra storage charge, and S3 Files when tools need full file semantics, such as edits, renames and locks, on bucket data.` }
    ],
    why: `Defining each shape by what the software expects, then mapping it to services with prices and a KiranaLoop workload, is the reasoning interviewers want. Naming the special cases (Multi-Attach, Multi-AZ volumes, Mountpoint, S3 Files) shows current knowledge without losing the simple rule.`
  },
  {
    id: 'iv-storage-14', cat: 'storage', module: 'm05', type: 'design', difficulty: 2, freq: 'common',
    q: `Which EBS volume type would you choose for a PostgreSQL database on EC2, and how would you back it up?`,
    answer: `I start with {{term:gp3}} and move to {{term:io2}} only when measurements demand it.

**gp3** includes 3,000 IOPS and 125 MiB/s whatever its size, and I can buy more of each separately, up to 80,000 IOPS and 2,000 MiB/s on volumes up to 64 TiB. Storage is {{price:ebs.gp3.gbmonth}}, extra IOPS {{price:ebs.gp3.iops.month}} and extra throughput {{price:ebs.gp3.throughput.month}}. For KiranaLoop's catalogue database, a 200 GB gp3 volume with 6,000 IOPS is a sensible start, and I measure before buying more.

**io2 Block Express** is for databases that need consistent sub-millisecond latency (under 500 microseconds on average), more than 80,000 IOPS (up to 256,000) or 99.999% durability. It costs more per GB and charges for every provisioned IOPS ({{price:ebs.io2.iops.month}}), so measured latency must justify it. The HDD types st1 and sc1 cannot boot and suit large sequential reads, not databases.

**Backups.** {{term:EBS snapshot}}s are incremental, stored at Region level, and can be copied to another Region or account. For a database I take crash-consistent multi-volume snapshots of all its volumes together, schedule them with AWS Backup or Data Lifecycle Manager, copy them to ap-south-2 and to a backup account, and test restores. A restored volume loads its blocks from S3 on first read, so it is slow at first unless fast snapshot restore is enabled.

A standard volume lives in one AZ. For production I would usually prefer Amazon RDS, which handles Multi-AZ failover and point-in-time recovery for me.`,
    followups: [
      { q: `What about EBS Multi-AZ volumes?`, a: `gp3 and io2 volumes can be created as Multi-AZ volumes that replicate every write synchronously to a standby AZ, so the RPO is zero and failover takes seconds, at the cost of higher write latency. They do not work with Auto Scaling groups, Spot or fast snapshot restore, and an instance in the standby AZ must take over, so for a database RDS Multi-AZ is usually simpler.` },
      { q: `Latency is high and \`VolumeQueueLength\` keeps growing. What do you check?`, a: `Whether the volume is at its provisioned IOPS or throughput, or the instance at its EBS bandwidth limit, and the I/O size. On gp3 you can raise IOPS and throughput with Elastic Volumes without downtime; otherwise choose an instance type with more EBS bandwidth.` }
    ],
    why: `The answer justifies the default with gp3's included performance and prices, gives measurable reasons to move to io2, and rules out the HDD types with a reason. Backup details (crash-consistent multi-volume snapshots, copies to another Region and account, lazy loading) and pointing to RDS show production judgement.`
  },
  {
    id: 'iv-storage-15', cat: 'storage', module: 'm06', type: 'design', difficulty: 2, freq: 'occasional',
    q: `Several servers need shared files. When would you choose EFS, an FSx file system, or mounting S3 directly?`,
    answer: `I choose by protocol and access pattern first, then by cost.

**Amazon EFS** for Linux clients that speak NFS: many instances, containers or Lambda functions across AZs mounting the same directory, with no capacity to provision. I start with a Regional file system, General Purpose performance mode and Elastic throughput, one mount target per AZ with TCP 2049 allowed from the clients' security group, encryption on, and a lifecycle rule to Infrequent Access. KiranaLoop's catalogue import workers sharing a working directory fit here. Storage is {{price:efs.standard.gbmonth}} in Standard and {{price:efs.ia.gbmonth}} in Infrequent Access.

**Amazon FSx** when the software expects a particular file system:
- FSx for Windows File Server: SMB shares joined to Active Directory, such as a Windows accounting package used at distributors' desks.
- FSx for Lustre: HPC or ML jobs that need hundreds of GB/s, often linked to an S3 bucket.
- FSx for NetApp ONTAP or OpenZFS: moving an existing NetApp or ZFS file server as it is, with its snapshots, clones and protocols.

**Mount S3** when the data already lives in a bucket. {{term:Mountpoint for Amazon S3}} suits read-heavy or write-once jobs on Linux with no extra storage charge, but it cannot modify existing files, delete directories or lock files. {{term:S3 Files}} gives full file semantics over the bucket and keeps only the active working set on its fast storage ({{price:s3.files.gbmonth}}), so the bucket stays the single copy.

What I check: protocol and operating system, latency, how much data is hot, and whether a second copy outside S3 would drift.`,
    followups: [
      { q: `Why not Max I/O mode or Provisioned throughput "for performance"?`, a: `Max I/O is a previous-generation mode with higher latency per operation, and it does not work with Elastic throughput or One Zone file systems. Elastic throughput scales automatically and bills for use; Provisioned suits only steady, known high throughput.` },
      { q: `How do you stop FSx costing money after a test?`, a: `Delete the file system, and its backups if they are not needed, as soon as the test ends: FSx bills for its provisioned storage and throughput capacity for as long as it exists, whether or not anyone uses it.` }
    ],
    why: `Choosing by protocol first is the decision rule interviewers want, and each option comes with a concrete workload and its main limit. Including the two ways to mount S3 shows current knowledge, and the cost check keeps the design honest.`
  }
]);
