/* Module 3 registration. Lessons in m03-l1.js … m03-l7.js (3.6 and 3.7 are 30-minute lessons
   that share one session); lab in m03-y-lab.js; review, quiz and wrap in m03-z-wrap.js. */
COURSE.addModule({
  id: 'm03',
  num: 3,
  phase: 2,
  title: 'VPC networking',
  sessions: 8,
  intro: `Most cloud incidents and most interview follow-up questions end up in the network: "the instance cannot reach S3", "the load balancer says unhealthy", "why is the NAT bill so high?". This module builds the mental model hop by hop, from binary CIDR maths to the exact route, network ACL rule or security group that decides whether a packet arrives.

You will design KiranaLoop's VPC (10.20.0.0/16 across two Availability Zones, with public, private and isolated subnets), learn when a NAT gateway is needed and when VPC endpoints make it unnecessary, connect networks with peering, Transit Gateway and PrivateLink, and debug with Flow Logs and Reachability Analyzer. The lab builds the VPC for real with the CLI and proves, with evidence, that the application tier cannot be reached from the internet.`,
  objectives: [
    'Plan VPC and subnet CIDR ranges for growth without overlaps, and count usable addresses after the five AWS reserves.',
    'Explain what makes a subnet public, private or isolated, and predict which route wins with longest-prefix match.',
    'Write security group and network ACL rules for a three-tier application, including ephemeral ports.',
    'Choose between NAT gateways, VPC endpoints and IPv6 egress on cost and security, using real ap-south-1 prices.',
    'Choose between VPC peering, Transit Gateway, PrivateLink, VPN and Direct Connect, and set up hybrid DNS with Route 53 VPC Resolver (formerly Route 53 Resolver).',
    'Trace a failing connection with Flow Logs and Reachability Analyzer in the order route, NACL, security group, OS firewall, application.'
  ],
  lessons: []
});
