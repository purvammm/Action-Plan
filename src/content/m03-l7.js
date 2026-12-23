/* Lesson 3.7 (30 minutes): seeing traffic with Flow Logs and Reachability Analyzer. */
COURSE.addLessons('m03', [{
  id: 'm03-l7',
  num: '3.7',
  title: 'Seeing traffic: Flow Logs and Reachability Analyzer',
  minutes: 30,
  label: 'High priority',
  prereqs: ['m03-l3', 'm03-l4'],
  exam: ['1.2', '3.4'],
  simple: `When a connection fails, look in two places. VPC Flow Logs record each flow at a network interface (who talked to whom, on which port, and whether it was accepted or rejected), so you can see what really happened. Reachability Analyzer reads your configuration and tells you whether a path between two resources should work and, if not, which route, network ACL or security group blocks it. Then check the layers in a fixed order.`,
  analogy: {
    text: `Flow Logs are the society gate's visitor register: who came, when, from which flat, and whether the guard let them in, but not what they said. Reachability Analyzer is the architect reading the building plans to tell you whether a corridor connects two rooms.`,
    limit: `The register arrives in batches minutes later and never records the conversation (no packet contents), and the architect checks the plans, not whether anyone inside the room answers the door.`
  },
  how: [
    `### VPC Flow Logs
A {{term:VPC Flow Logs}} subscription captures traffic metadata for a whole VPC, one subnet, or one network interface (transit gateways have their own flow logs). You choose the traffic (ACCEPT, REJECT or ALL), the aggregation interval (10 minutes by default, or 1 minute), and a destination: CloudWatch Logs, S3 or Amazon Data Firehose. Records arrive within minutes, not in real time.

The default format has fourteen fields:

\`version account-id interface-id srcaddr dstaddr srcport dstport protocol packets bytes start end action log-status\`

Protocol is a number (6 is TCP, 17 UDP, 1 ICMP), and action is ACCEPT or REJECT: the decision of the security groups and network ACL at that interface. A custom format can add fields that answer harder questions: tcp-flags (was it a SYN that never got a SYN-ACK?), pkt-srcaddr and pkt-dstaddr (the original addresses behind a NAT gateway), flow-direction, traffic-path (left through an internet gateway, a gateway endpoint, peering…), pkt-dst-aws-service (was that S3?) and reject-reason (BPA when VPC Block Public Access rejected it).

Some traffic is never logged: queries to the Amazon DNS server, instance metadata at 169.254.169.254, Amazon Time Sync, DHCP, and traffic to the VPC router's reserved address. So "no flow log record" can be normal.

Reading a rejection needs the stateless rule from lesson 3.3. Security groups are stateful and never reject a reply to a connection they allowed. If the **request** is ACCEPT and the **reply** (from a well-known port to an ephemeral port) is REJECT, the culprit is a network ACL missing the ephemeral range.

Cost: flow logs are billed as vended logs, {{price:vpc.flowlogs.cwl.gb}} per GB into CloudWatch Logs at the first tier, and less per GB when delivered to S3, which also suits long retention and querying with Athena.

### Reachability Analyzer
{{term:Reachability Analyzer}} answers "should A be able to reach B on this port?" without sending a packet. You define a path (source and destination such as an instance, network interface, internet gateway, transit gateway, VPC endpoint or peering connection, plus protocol and port), and it reasons over route tables, NACLs, security groups, load balancers and gateways. The result is either the hop-by-hop path, or the component that blocks it with an explanation code such as NO_ROUTE_TO_DESTINATION, SUBNET_ACL_RESTRICTION or ENI_SG_RULES_MISMATCH. Each analysis costs {{price:vpc.reachability.analysis}}. Its sibling, Network Access Analyzer, checks broad rules across everything, such as "nothing on the internet can reach the data tier".

### The debugging order`,
    { type: 'table', caption: 'Check the layers in this order', head: ['Layer', 'Question', 'How to check'], rows: [
      ['1. Route tables', 'Is there a route to the destination, and one back?', 'describe-route-tables on both subnets; Reachability Analyzer'],
      ['2. Network ACLs', 'Do both subnets\' numbered rules allow the request and the reply\'s ephemeral ports, in both directions?', 'describe-network-acls; Flow Logs REJECT on replies'],
      ['3. Security groups', 'Does the destination allow the source (CIDR or security group) on the port, and does the source allow it outbound?', 'describe-security-group-rules; Reachability Analyzer'],
      ['4. Operating system firewall', 'Do firewalld, iptables or Windows Firewall block the port?', 'Session Manager shell: sudo iptables -L -n, sudo firewall-cmd --list-all'],
      ['5. Application', 'Is the process listening on the right address and port (0.0.0.0:8080, not 127.0.0.1:8080), and healthy?', 'ss -tlnp, curl http://localhost:8080/health, application logs']
    ] },
    `Before layer 1, confirm the name resolves to the address you expect (lesson 3.6 showed how DNS can send traffic to an unexpected place). Reachability Analyzer covers layers 1 to 3; Flow Logs show the real verdict of layers 2 and 3; layers 4 and 5 need a shell on the instance, which Session Manager gives you without opening SSH.`,
    { type: 'callout', kind: 'interview', title: 'A strong debugging answer', md: `Interviewers ask "the app cannot reach the database; what do you do?" to hear a method, not a guess. Name the order (DNS, route, NACL, security group, OS firewall, application), the tool for each layer, and what a flow log REJECT on the reply direction would tell you.` }
  ],
  examples: [
    {
      title: 'Find the rejected flows in a batch of flow log records',
      intro: `The records below are **samples** written for this lesson in the default format (they were not captured from a real VPC). The script that parses them is real and ran: it lists the rejected flows and says what each pattern usually means.`,
      tabs: [
        { label: 'Python', lang: 'python', code: `from datetime import datetime, timedelta, timezone

SAMPLE = """\\
2 111122223333 eni-0a1c1f00000000001 10.20.10.15 10.20.20.25 41000 5432 6 3 180 1798041600 1798041660 ACCEPT OK
2 111122223333 eni-0d4b2e00000000002 10.20.10.15 10.20.20.25 41000 5432 6 3 180 1798041600 1798041660 ACCEPT OK
2 111122223333 eni-0d4b2e00000000002 10.20.20.25 10.20.10.15 5432 41000 6 3 156 1798041600 1798041660 REJECT OK
2 111122223333 eni-0a1c1f00000000001 10.20.0.37 10.20.10.15 18210 8080 6 5 420 1798041600 1798041660 ACCEPT OK
2 111122223333 eni-0a1c1f00000000001 10.20.10.15 10.20.0.37 8080 18210 6 5 1730 1798041600 1798041660 ACCEPT OK
2 111122223333 eni-0b7a3c00000000003 198.51.100.23 10.20.0.37 51544 22 6 1 44 1798041610 1798041660 REJECT OK
2 111122223333 eni-0a1c1f00000000001 10.20.10.15 52.219.64.10 44120 443 6 40 52000 1798041600 1798041660 ACCEPT OK
2 111122223333 eni-0c9d4f00000000004 - - - - - - - 1798041600 1798041660 - NODATA
"""
FIELDS = "version account_id interface_id srcaddr dstaddr srcport dstport protocol packets bytes start end action log_status".split()
PROTO = {"6": "TCP", "17": "UDP", "1": "ICMP"}
IST = timezone(timedelta(hours=5, minutes=30))

records = [dict(zip(FIELDS, line.split())) for line in SAMPLE.splitlines()]
flows = [r for r in records if r["log_status"] == "OK"]
print(f"{len(records)} records, {len(flows)} with traffic, {sum(r['action'] == 'REJECT' for r in flows)} rejected\\n")

for r in flows:
    if r["action"] != "REJECT":
        continue
    src, dst = int(r["srcport"]), int(r["dstport"])
    when = datetime.fromtimestamp(int(r["start"]), IST).strftime("%d %b %H:%M IST")
    if src < 1024 or src in (5432, 8080):
        hint = "a REPLY was rejected: a network ACL lacks the ephemeral range (security groups never block replies)"
    else:
        hint = "a REQUEST was rejected by a security group or network ACL at this interface"
    print(f"{when}  {r['interface_id']}  {r['srcaddr']}:{src} -> {r['dstaddr']}:{dst} {PROTO[r['protocol']]}")
    print(f"    {hint}")`, run: { id: 'm03-l7-flowlogs', env: 'python' } }
      ],
      after: `Two rejections, two very different meanings. The first is the database's reply (from 5432 back to the app's port 41000) rejected at the database interface while the request was accepted, which is the stateless network ACL problem from lesson 3.3: add an outbound allow for TCP 1024–65535 to the app subnets. The second is an internet host probing port 22 on the load balancer's interface, which is the security group doing its job. The NODATA record only means that interface was quiet during the interval.`
    },
    {
      title: 'Let Reachability Analyzer name the blocking component',
      intro: `Against AWS Emulator, which implements Reachability Analyzer for these components: a path from the internet gateway to TCP 8080 on a network interface in a public subnet, analysed three times as the configuration changes.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `VPC_ID=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --query Vpc.VpcId --output text)
PUB_A=$(aws ec2 create-subnet --vpc-id "$VPC_ID" --cidr-block 10.20.0.0/24 --availability-zone ap-south-1a --query Subnet.SubnetId --output text)
IGW_ID=$(aws ec2 create-internet-gateway --query InternetGateway.InternetGatewayId --output text)
aws ec2 attach-internet-gateway --internet-gateway-id "$IGW_ID" --vpc-id "$VPC_ID"
RTB_PUB=$(aws ec2 create-route-table --vpc-id "$VPC_ID" --query RouteTable.RouteTableId --output text)
aws ec2 create-route --route-table-id "$RTB_PUB" --destination-cidr-block 0.0.0.0/0 --gateway-id "$IGW_ID" --query Return --output text
aws ec2 associate-route-table --route-table-id "$RTB_PUB" --subnet-id "$PUB_A" --query AssociationState.State --output text
SG_ID=$(aws ec2 create-security-group --group-name kl-test-sg --description "Reachability test" --vpc-id "$VPC_ID" --query GroupId --output text)
ENI_ID=$(aws ec2 create-network-interface --subnet-id "$PUB_A" --groups "$SG_ID" --query NetworkInterface.NetworkInterfaceId --output text)
EIP_ALLOC=$(aws ec2 allocate-address --domain vpc --query AllocationId --output text)
aws ec2 associate-address --allocation-id "$EIP_ALLOC" --network-interface-id "$ENI_ID" --query AssociationId --output text
PATH_ID=$(aws ec2 create-network-insights-path --source "$IGW_ID" --destination "$ENI_ID" --protocol tcp --destination-port 8080 \\
  --query NetworkInsightsPath.NetworkInsightsPathId --output text)
analyse() {
  local id
  id=$(aws ec2 start-network-insights-analysis --network-insights-path-id "$PATH_ID" --query NetworkInsightsAnalysis.NetworkInsightsAnalysisId --output text)
  while [ "$(aws ec2 describe-network-insights-analyses --network-insights-analysis-ids "$id" --query 'NetworkInsightsAnalyses[0].Status' --output text)" = running ]; do sleep 2; done
  aws ec2 describe-network-insights-analyses --network-insights-analysis-ids "$id" \\
    --query 'NetworkInsightsAnalyses[0].{PathFound:NetworkPathFound,Blocker:Explanations[0].ExplanationCode,LastHop:ForwardPathComponents[-1].Component.Id}' --output table
}
analyse
aws ec2 authorize-security-group-ingress --group-id "$SG_ID" --protocol tcp --port 8080 --cidr 0.0.0.0/0 --query Return --output text
analyse
NACL_ID=$(aws ec2 create-network-acl --vpc-id "$VPC_ID" --query NetworkAcl.NetworkAclId --output text)
ASSOC_ID=$(aws ec2 describe-network-acls --filters Name=association.subnet-id,Values="$PUB_A" \\
  --query 'NetworkAcls[0].Associations[0].NetworkAclAssociationId' --output text)
aws ec2 replace-network-acl-association --association-id "$ASSOC_ID" --network-acl-id "$NACL_ID" --query NewAssociationId --output text
analyse`, run: { id: 'm03-l7-reachability', env: 'emulator', transcript: true } }
      ],
      after: `First analysis: no path, blocked at the network interface by its security group (ENI_SG_RULES_MISMATCH), because kl-test-sg has no inbound rule for 8080. After the rule is added, the path is found. Then the subnet moves to a new custom network ACL, which denies everything until you add rules, and the analysis stops one hop earlier at the ACL (SUBNET_ACL_RESTRICTION). The explanation codes are the ones real Reachability Analyzer uses; in a real account, confirm with an analysis there, since an emulator is not the authority on AWS behaviour.`
    }
  ],
  tryIt: [
    { type: 'order', prompt: 'Put the checks for "the app cannot reach the database on 5432" in the order this lesson recommends.', items: ['Route tables of both subnets', 'Network ACLs of both subnets, both directions', 'Security groups (kl-db-sg inbound, kl-app-sg outbound)', 'Operating system firewall on the database host', 'Is the database listening on the right address and port?'], explain: 'Work from the network inwards: routing decides whether packets can travel at all, then the stateless subnet rules, then the stateful interface rules, then the host, then the process. Reachability Analyzer covers the first three in one go.' },
    { type: 'widget', widget: 'vpc-trace', preset: 'internet-to-alb-to-app', prompt: `Trace a store's phone app reaching the load balancer on 443 and the load balancer reaching the catalogue service on 8080. Which hops would a flow log show, on which interfaces?`, model: `The internet-to-ALB request and reply appear on the load balancer node's interface in the public subnet. The ALB-to-app request and reply appear twice: on the load balancer's interface (egress and ingress) and on the app instance's interface in the private subnet. The NAT and the internet gateway themselves are not interfaces you own, so the evidence lives on the interfaces at both ends.` }
  ],
  mistakes: [
    { mistake: `Concluding "the network is fine" because there is no REJECT in the flow logs.`, fix: `Flow logs arrive minutes later, skip some traffic types (DNS to the Resolver, metadata, Time Sync) and record nothing for packets that never reached an interface because there was no route. Check routes with Reachability Analyzer as well.` },
    { mistake: `Blaming the security group for a rejected reply.`, fix: `Security groups are stateful and allow replies automatically. A rejected reply to an accepted request points at a network ACL without the ephemeral port range.` },
    { mistake: `Sending every flow log of every VPC to CloudWatch Logs with ALL traffic at the 1-minute interval and keeping it forever.`, fix: `Decide what you need: REJECT-only or sampled interfaces for troubleshooting, S3 with lifecycle rules for long retention and audits, and retention periods on log groups.` }
  ],
  production: `In production, enable flow logs on every VPC from infrastructure code, with a custom format that includes vpc-id, subnet-id, instance-id, tcp-flags, flow-direction, pkt-srcaddr, pkt-dstaddr and traffic-path, so incident responders do not have to guess. Deliver to a central S3 bucket in a log archive account (Parquet format with hourly partitions makes Athena queries cheaper), and send only what you alert on to CloudWatch Logs. Run Reachability Analyzer in deployment pipelines for paths that must always work (load balancer to app) and Network Access Analyzer for paths that must never exist (internet to the data tier); both turn network rules into tests. Budget for it: a busy VPC can produce more flow log data than application logs.`,
  deeper: `### Why a flow log shows the NAT gateway's address
A flow log at an instance's interface records the addresses as the interface saw them. Behind a NAT gateway, the record at the NAT gateway's own interface shows its private address as the source on the way out, and the internet host's address as the destination. The custom fields pkt-srcaddr and pkt-dstaddr carry the original packet addresses, which is how you find which instance really generated traffic through the NAT gateway. With regional NAT gateways, the resource-id field (version 9) carries the gateway ID because those flows have no subnet ID.

### Traffic Mirroring
When metadata is not enough and you need packet contents (for example to debug TLS handshakes or feed an intrusion detection system), VPC Traffic Mirroring copies packets from an interface to a target such as a Network Load Balancer or an appliance. It is billed per mirrored interface-hour and generates a lot of data, so use it for short investigations.`,
  interview: {
    answer: `I work through the layers in order instead of guessing. First DNS: does the name resolve to the address I expect? Then routing on both subnets, then the network ACLs in both directions including ephemeral ports, then the security groups, then the host firewall, then whether the process is listening on the right address and port. Reachability Analyzer checks the first three from configuration and names the blocking component, and VPC Flow Logs show what really happened: a REJECT on the request points at a security group or NACL, a REJECT only on the reply points at a NACL without the ephemeral range. For the host and the app I'd open a Session Manager shell.`,
    followups: [
      { q: 'Flow logs show nothing at all for the failing connection. What does that suggest?', a: 'The packets may never reach an interface you log: no route (so nothing leaves), DNS sending the client elsewhere, the flow log not covering that interface, or records not delivered yet. Run Reachability Analyzer and check the flow log configuration and timing.' },
      { q: 'How would you prove to an auditor that the database tier is not reachable from the internet?', a: 'A Network Access Analyzer scope that looks for any path from internet gateways to the data subnets, run regularly and stored as evidence, together with isolated subnets that have no internet route and security groups that reference only the app tier.' }
    ]
  },
  recall: {
    line: 'Flow Logs = what happened (metadata, minutes late). Reachability Analyzer = what should happen (configuration). Debug order: DNS, route, NACL, security group, OS firewall, application.',
    cards: [
      { front: 'A flow log shows the request ACCEPT and the reply REJECT. What is wrong?', back: 'A network ACL is missing the ephemeral port range for the reply; security groups never reject replies.' },
      { front: 'Where can VPC Flow Logs be delivered?', back: 'CloudWatch Logs, Amazon S3 or Amazon Data Firehose.' },
      { front: 'What does Reachability Analyzer need, and what does it not do?', back: 'A source, a destination, a protocol and port. It reasons over configuration; it does not send packets.' }
    ]
  },
  quick: [
    { id: 'm03-l7-q1', type: 'single', stem: 'At the database interface, a flow log shows 10.20.10.15:41000 → 10.20.20.25:5432 ACCEPT and 10.20.20.25:5432 → 10.20.10.15:41000 REJECT. What is the most likely cause?', options: [
      { text: 'The data subnet\'s network ACL has no outbound allow for TCP 1024–65535 to the app subnets', correct: true, why: 'The request got in, and the stateless NACL dropped the reply to the ephemeral port.' },
      { text: 'kl-db-sg has no outbound rule for port 41000', correct: false, why: 'Security groups are stateful: replies to allowed requests are always allowed.' },
      { text: 'The app subnet has no route to the data subnet', correct: false, why: 'The local route always covers the whole VPC, and the request arrived.' },
      { text: 'The database is not listening on 5432', correct: false, why: 'Then the database host would answer with a reset, and the flow log would not show a rejection by the network rules.' }
    ] },
    { id: 'm03-l7-q2', type: 'order', stem: 'Order the layers to check when one instance cannot reach another.', items: ['Route tables', 'Network ACLs', 'Security groups', 'Operating system firewall', 'Application listening on the port'], explain: 'From the network inwards: routes decide whether packets travel at all, then subnet rules, then interface rules, then the host, then the process.' },
    { id: 'm03-l7-q3', type: 'short', stem: 'Which custom flow log field gives the original source address of traffic that passed through a NAT gateway?', accept: ['pkt-srcaddr', 'pkt srcaddr', 'pkt_srcaddr'], explain: 'pkt-srcaddr records the packet-level source address, so you can tell which instance sent traffic that a NAT gateway translated.' }
  ],
  refs: [
    { title: 'Logging IP traffic using VPC Flow Logs', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs.html' },
    { title: 'Flow log records', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/flow-log-records.html' },
    { title: 'What is Reachability Analyzer?', url: 'https://docs.aws.amazon.com/vpc/latest/reachability/what-is-reachability-analyzer.html' }
  ]
}]);
