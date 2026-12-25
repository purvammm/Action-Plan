/* Lesson 3.5: VPC endpoints and PrivateLink. */
COURSE.addLessons('m03', [{
  id: 'm03-l5',
  num: '3.5',
  title: 'VPC endpoints and PrivateLink',
  minutes: 60,
  label: 'Core',
  prereqs: ['m03-l4'],
  exam: ['1.2', '3.4', '4.4'],
  simple: `A VPC endpoint lets resources in a private subnet call an AWS service, or another company's service, without the internet or a NAT gateway. Gateway endpoints exist only for S3 and DynamoDB: they work by adding a route, and they are free. Interface endpoints place a private network interface for the service inside your subnets and cost a little per hour and per GB. The same technology, AWS PrivateLink, lets you publish your own service to other VPCs and accounts.`,
  analogy: {
    text: `An interface endpoint is like a bank opening a counter in your office building's lobby: staff walk to the counter instead of leaving the building, a guard checks who may approach it (the security group), and the bank's rules say what can be done there (the endpoint policy). A gateway endpoint is more like a private service road from the building's car park straight to the bank's head office: there is no counter, only a road sign (a route) that sends the right traffic down it.`,
    limit: `A lobby counter serves one bank; you need one interface endpoint per AWS service, billed in every AZ you place it, and private service roads exist only for S3 and DynamoDB.`
  },
  how: [
    `### Two kinds of endpoint
Lesson 3.4 showed that most of a private tier's traffic goes to AWS services in the same Region. A {{term:VPC endpoint}} gives that traffic a private path. There are two main kinds, and they work in completely different ways.`,
    { type: 'table', caption: 'Gateway endpoints and interface endpoints', head: ['', 'Gateway endpoint', 'Interface endpoint'], rows: [
      ['Services', 'S3 and DynamoDB only', 'Most AWS services (S3 and DynamoDB too), and endpoint services published by other accounts'],
      ['How traffic finds it', 'A route to the service\'s prefix list in the subnet route tables', 'DNS: the service name resolves to private IP addresses in your subnets'],
      ['What it creates', 'Nothing in your subnets; it is a route target', 'One network interface in each subnet you choose (one per AZ)'],
      ['Access control', 'Endpoint policy; instance security groups can reference the prefix list', 'Endpoint policy and a security group on the endpoint\'s interfaces'],
      ['Usable from on-premises, a transit gateway or another Region\'s peered VPC', 'No', 'Yes'],
      ['Price', '{{price:vpc.endpoint.gateway}}', '{{price:vpc.endpoint.interface.hour}} per endpoint per AZ, plus {{price:vpc.endpoint.interface.gb}} per GB']
    ] },
    `### Gateway endpoints: a route, not a device
A {{term:gateway endpoint}} for S3 adds a route whose destination is the AWS-managed {{term:prefix list}} for S3 in that Region (each Region's list has its own ID: AWS Emulator uses pl-1658e706, and \`aws ec2 describe-prefix-lists\` shows the one in your account) and whose target is the endpoint (vpce-…). The application changes nothing: the S3 client still calls s3.ap-south-1.amazonaws.com and still gets S3's public addresses from DNS. The route table decides where those packets go, and because a prefix-list route is more specific than 0.0.0.0/0, longest-prefix match (lesson 3.2) sends S3 traffic to the endpoint even when a NAT or internet gateway route exists.

The consequences follow from "it is only a route":
- It works only for subnets whose route tables you associate with it, and only for the same Region. A request to a bucket in ap-south-2 does not match the ap-south-1 prefix list.
- Traffic from outside the VPC cannot use it: not from on-premises over VPN or Direct Connect, not through a transit gateway, not from a peered VPC.
- Security groups that restrict outbound traffic need a rule to the prefix list on TCP 443. Network ACLs cannot reference prefix lists, so a restrictive NACL needs the prefix list's CIDR ranges.
- S3 now sees your **private** source addresses, so a bucket policy condition on aws:SourceIp no longer matches. Use aws:SourceVpce (this endpoint), aws:SourceVpc or aws:VpcSourceIp instead.
- Creating or changing the endpoint resets open TCP connections to S3, so add it outside busy periods.

### Interface endpoints: a private door, found by DNS
An {{term:interface endpoint}} creates a network interface with a private IP address in each subnet you choose, normally one subnet per AZ. With **private DNS** enabled (it needs the VPC's DNS resolution and DNS hostnames attributes switched on), AWS manages a hidden private hosted zone so that the service's normal name, for example secretsmanager.ap-south-1.amazonaws.com, resolves inside your VPC to those private addresses. The Java SDK keeps using its default endpoint and needs no code change. Without private DNS you would have to configure the endpoint-specific name (vpce-….secretsmanager.ap-south-1.vpce.amazonaws.com) in every client.

The endpoint has its own security group. For KiranaLoop it is kl-vpce-sg, allowing TCP 443 from kl-app-sg, which is the same security group reference pattern as lesson 3.3. Billing is per endpoint per AZ, so five endpoints in two AZs are ten endpoint-hours every hour. Session Manager, which the lab uses instead of SSH, needs interface endpoints for ssm and ssmmessages. Current SSM Agent versions (3.3.40.0 and later) use ssmmessages where ec2messages used to be needed; create ec2messages as well if any instance runs an older agent.

### Endpoint policies: a data perimeter
Every endpoint can carry an {{term:endpoint policy}}, a resource-based policy that limits what may pass through it. It never grants anything: the caller's IAM policy and the bucket policy must still allow the request (lesson 2.2). The default policy allows everything. KiranaLoop's S3 endpoint policy allows the object actions it needs only on buckets owned by its own account (condition aws:ResourceAccount), so a compromised instance cannot copy invoices to an attacker's bucket through the endpoint. Remember AWS-owned buckets your workloads depend on: ECR stores image layers in a bucket named prod-ap-south-1-starport-layer-bucket, and a strict policy that forgets it breaks every container image pull.`,
    { type: 'callout', kind: 'warn', title: 'Locking a bucket to an endpoint', md: `A bucket policy that denies requests unless aws:SourceVpce equals your endpoint is a strong control, and it also denies the console, your laptop and every other path. Exempt a break-glass administrator role explicitly, and test the policy on a scratch bucket first.` },
    `### PrivateLink: publishing your own service
A large distributor, DS-HYD-0007, wants its ERP system in its own AWS account to call KiranaLoop's catalogue API privately. Three options:
- **Over the internet** with TLS and authentication: simple, but the traffic and the endpoint are public.
- **VPC peering** (lesson 3.6): connects whole networks, needs non-overlapping CIDRs, and opens far more than one API.
- **{{term:PrivateLink}}**: KiranaLoop (the provider) puts a Network Load Balancer in front of the catalogue service and creates an **endpoint service**. The distributor (the consumer) creates an interface endpoint to it in its own VPC. Connections can be opened only from the consumer to the provider, no routes are exchanged, and overlapping CIDRs do not matter, because the consumer reaches the service through an address in its own subnet.

The provider controls access: it lists the accounts or roles allowed to connect, can require manual acceptance of each endpoint, and can attach a private DNS name such as catalogue.kiranaloop.example after proving domain ownership with a DNS TXT record. The consumer can create its endpoint only in AZs where the provider's load balancer runs; AZs are matched by AZ ID (such as aps1-az1), the identifier that is the same in every account. The consumer pays for its endpoint-hours and GB; the provider pays for the load balancer.`,
    { type: 'diagram', kind: 'sequence', id: 'm03-l5-d1', title: 'A distributor calls the catalogue API through PrivateLink', desc: 'The distributor ERP in the consumer VPC sends HTTPS to the endpoint DNS name, which resolves to the private IP of the interface endpoint in its own subnet. PrivateLink carries the connection to the Network Load Balancer in KiranaLoop\'s VPC without any routing between the VPCs. The load balancer forwards to a healthy catalogue target on port 8080, and the response returns the same way. The provider cannot open connections back into the consumer VPC.', actors: ['Distributor ERP', 'Interface endpoint', 'KiranaLoop NLB', 'Catalogue service'],
      steps: [
        { from: 0, to: 1, label: 'HTTPS to the endpoint DNS name (a private IP in its own subnet)' },
        { from: 1, to: 2, label: 'PrivateLink: no routes, no peering, overlap allowed' },
        { from: 2, to: 3, label: 'forward to a healthy target on 8080' },
        { from: 3, to: 2, label: 'response', style: 'dashed' },
        { from: 2, to: 1, label: 'response', style: 'dashed' },
        { from: 1, to: 0, label: 'response', style: 'dashed' },
        { note: 'One direction only: the provider cannot open connections into the consumer VPC', at: 2 }
      ] },
    { type: 'table', caption: 'Choosing a private path', head: ['Need', 'Use'], rows: [
      ['Private subnets in this VPC reach S3 or DynamoDB in the same Region', 'Gateway endpoint'],
      ['On-premises (VPN or Direct Connect), a transit gateway or another Region\'s peered VPC reaches S3', 'S3 interface endpoint, keeping the gateway endpoint for in-VPC traffic'],
      ['Private subnets reach Secrets Manager, KMS, ECR, CloudWatch Logs or Systems Manager', 'One interface endpoint per service'],
      ['Another account calls one of your services without access to your network', 'PrivateLink endpoint service behind a Network Load Balancer'],
      ['Many VPCs need two-way connectivity', 'Transit Gateway or peering ({{lesson:m03-l6}})']
    ] },
    { type: 'callout', kind: 'interview', title: 'Gateway or interface for S3?', md: `Inside the VPC, the gateway endpoint: it is free and needs no DNS changes. Add an S3 interface endpoint only for callers that cannot use a route in your VPC (on-premises, transit gateway, other Regions), and enable "private DNS only for inbound Resolver endpoint" so in-VPC traffic keeps using the free gateway endpoint.` }
  ],
  examples: [
    {
      title: 'Gateway endpoints with a policy, and an interface endpoint with private DNS',
      intro: `Against AWS Emulator: S3 and DynamoDB gateway endpoints on the app route table (the S3 one with KiranaLoop's endpoint policy), the routes they add, and a Secrets Manager interface endpoint in two AZs guarded by kl-vpce-sg. The emulator stores the policy but does not enforce it.`,
      tabs: [
        { label: 's3-endpoint-policy.json', lang: 'json', file: 's3-endpoint-policy.json', code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "KiranaLoopBucketsOnly",
      "Effect": "Allow",
      "Principal": "*",
      "Action": ["s3:GetObject", "s3:PutObject", "s3:ListBucket"],
      "Resource": "*",
      "Condition": { "StringEquals": { "aws:ResourceAccount": "111122223333" } }
    },
    {
      "Sid": "EcrImageLayers",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::prod-ap-south-1-starport-layer-bucket/*"
    }
  ]
}` },
        { label: 'AWS CLI', lang: 'bash', code: `VPC_ID=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --query Vpc.VpcId --output text)
aws ec2 modify-vpc-attribute --vpc-id "$VPC_ID" --enable-dns-hostnames '{"Value":true}'
APP_A=$(aws ec2 create-subnet --vpc-id "$VPC_ID" --cidr-block 10.20.10.0/24 --availability-zone ap-south-1a --query Subnet.SubnetId --output text)
APP_B=$(aws ec2 create-subnet --vpc-id "$VPC_ID" --cidr-block 10.20.11.0/24 --availability-zone ap-south-1b --query Subnet.SubnetId --output text)
RTB_APP=$(aws ec2 create-route-table --vpc-id "$VPC_ID" --query RouteTable.RouteTableId --output text)
aws ec2 create-vpc-endpoint --vpc-id "$VPC_ID" --service-name com.amazonaws.ap-south-1.s3 --route-table-ids "$RTB_APP" \\
  --policy-document "$(cat s3-endpoint-policy.json)" --query 'VpcEndpoint.[VpcEndpointType,State]' --output text
aws ec2 create-vpc-endpoint --vpc-id "$VPC_ID" --service-name com.amazonaws.ap-south-1.dynamodb --route-table-ids "$RTB_APP" \\
  --query 'VpcEndpoint.[VpcEndpointType,State]' --output text
aws ec2 describe-route-tables --route-table-ids "$RTB_APP" \\
  --query 'RouteTables[0].Routes[].[DestinationCidrBlock || DestinationPrefixListId, GatewayId]' --output table
aws ec2 describe-prefix-lists --prefix-list-ids pl-1658e706 --query 'PrefixLists[].[PrefixListId,PrefixListName]' --output text
APP_SG=$(aws ec2 create-security-group --group-name kl-app-sg --description "KiranaLoop app tier" --vpc-id "$VPC_ID" --query GroupId --output text)
VPCE_SG=$(aws ec2 create-security-group --group-name kl-vpce-sg --description "KiranaLoop interface endpoints" --vpc-id "$VPC_ID" --query GroupId --output text)
aws ec2 authorize-security-group-ingress --group-id "$VPCE_SG" --protocol tcp --port 443 --source-group "$APP_SG" --query Return --output text
aws ec2 create-vpc-endpoint --vpc-id "$VPC_ID" --vpc-endpoint-type Interface \\
  --service-name com.amazonaws.ap-south-1.secretsmanager --subnet-ids "$APP_A" "$APP_B" \\
  --security-group-ids "$VPCE_SG" --private-dns-enabled \\
  --query 'VpcEndpoint.{Type:VpcEndpointType,PrivateDns:PrivateDnsEnabled,Interfaces:length(NetworkInterfaceIds)}' --output table`, run: { id: 'm03-l5-endpoints', env: 'emulator', transcript: true } }
      ],
      after: `The gateway endpoints show up only as two routes whose destinations are prefix lists (S3 and DynamoDB) instead of CIDR blocks; there is nothing to place in a subnet. The interface endpoint is the opposite: two network interfaces, one in each AZ's app subnet, with private DNS switched on, so secretsmanager.ap-south-1.amazonaws.com would resolve to their private addresses inside this VPC. The endpoint policy limits S3 access through this endpoint to buckets owned by KiranaLoop's account, plus the ECR layer bucket.`
    },
    {
      title: 'Publish the catalogue API with PrivateLink and accept a distributor',
      intro: `Against AWS Emulator, playing both sides in one account: KiranaLoop creates an internal Network Load Balancer and an endpoint service that requires acceptance; the distributor, whose VPC uses the same 10.20.0.0/16 range, requests an interface endpoint; KiranaLoop reviews and accepts it.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `# Provider: KiranaLoop's catalogue service behind an internal Network Load Balancer
KL_VPC=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --query Vpc.VpcId --output text)
KL_A=$(aws ec2 create-subnet --vpc-id "$KL_VPC" --cidr-block 10.20.10.0/24 --availability-zone ap-south-1a --query Subnet.SubnetId --output text)
KL_B=$(aws ec2 create-subnet --vpc-id "$KL_VPC" --cidr-block 10.20.11.0/24 --availability-zone ap-south-1b --query Subnet.SubnetId --output text)
NLB_ARN=$(aws elbv2 create-load-balancer --name kl-catalogue-nlb --type network --scheme internal \\
  --subnets "$KL_A" "$KL_B" --query 'LoadBalancers[0].LoadBalancerArn' --output text)
SVC_ID=$(aws ec2 create-vpc-endpoint-service-configuration --network-load-balancer-arns "$NLB_ARN" \\
  --acceptance-required --query ServiceConfiguration.ServiceId --output text)
SVC_NAME=$(aws ec2 describe-vpc-endpoint-service-configurations --service-ids "$SVC_ID" \\
  --query 'ServiceConfigurations[0].ServiceName' --output text)
echo "$SVC_NAME"
# Consumer: the distributor's VPC uses the same CIDR, which PrivateLink does not mind
DS_VPC=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --query Vpc.VpcId --output text)
DS_A=$(aws ec2 create-subnet --vpc-id "$DS_VPC" --cidr-block 10.20.10.0/24 --availability-zone ap-south-1a --query Subnet.SubnetId --output text)
DS_SG=$(aws ec2 create-security-group --group-name ds-catalogue-endpoint --description "Endpoint to the KiranaLoop catalogue" \\
  --vpc-id "$DS_VPC" --query GroupId --output text)
EP_ID=$(aws ec2 create-vpc-endpoint --vpc-id "$DS_VPC" --vpc-endpoint-type Interface --service-name "$SVC_NAME" \\
  --subnet-ids "$DS_A" --security-group-ids "$DS_SG" --query VpcEndpoint.VpcEndpointId --output text)
aws ec2 describe-vpc-endpoints --vpc-endpoint-ids "$EP_ID" --query 'VpcEndpoints[0].State' --output text
# Provider: review the request, then accept it
aws ec2 describe-vpc-endpoint-connections --filters Name=service-id,Values="$SVC_ID" \\
  --query 'VpcEndpointConnections[].[VpcEndpointId,VpcEndpointState]' --output table
aws ec2 accept-vpc-endpoint-connections --service-id "$SVC_ID" --vpc-endpoint-ids "$EP_ID" \\
  --query 'length(Unsuccessful)' --output text
aws ec2 describe-vpc-endpoints --vpc-endpoint-ids "$EP_ID" --query 'VpcEndpoints[0].State' --output text`, run: { id: 'm03-l5-privatelink', env: 'emulator', transcript: true } },
        { label: 'Allow the consumer (real accounts)', lang: 'bash', code: `# In a real setup the provider first allows the distributor's account (777788889999)
aws ec2 modify-vpc-endpoint-service-permissions --service-id "$SVC_ID" \\
  --add-allowed-principals arn:aws:iam::777788889999:root
# The consumer can then find the service by name and request an endpoint
aws ec2 describe-vpc-endpoint-services --service-names "$SVC_NAME" \\
  --query 'ServiceDetails[0].{Name:ServiceName,Acceptance:AcceptanceRequired}'`, illustrative: 'AWS Emulator 1.0.1367 returns NotImplemented for modify-vpc-endpoint-service-permissions and does not enforce allowed principals, so this step needs two real accounts.' }
      ],
      after: `The endpoint starts in pendingAcceptance and becomes available only after the provider accepts it, which is the manual approval KiranaLoop wants for each distributor. Both VPCs use 10.20.0.0/16 and nothing breaks, because no routes are exchanged: the distributor reaches the service through an address in its own subnet. In real accounts the provider also has to add the distributor's account to the allowed principals first (second tab); AWS Emulator skips that check.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `The catalogue service runs in a private subnet whose route table has the local route and the S3 gateway endpoint route for ap-south-1, and nothing else. During a DR test it tries to read a bucket in ap-south-2 (Hyderabad). What happens?`, options: [
      { text: 'The request has no path and times out: the ap-south-2 addresses are not in the ap-south-1 prefix list, and there is no other route.', correct: true, why: 'Prefix lists, and so gateway endpoints, are specific to one Region. Cross-Region access needs a NAT path, an interface endpoint with cross-Region support, or replication into the local Region.' },
      { text: 'The gateway endpoint forwards the request to ap-south-2 over the AWS network.', correct: false, why: 'A gateway endpoint only serves the service in its own Region.' },
      { text: 'S3 redirects the request to the ap-south-1 endpoint, which then succeeds.', correct: false, why: 'The packets never reach S3: the route table has no route for those destination addresses.' }
    ] },
    { type: 'widget', widget: 'vpc-trace', preset: 'private-to-s3-gateway', prompt: `Trace the catalogue service uploading an invoice PDF to S3. Which route wins at the route table, and which two policies besides IAM could still deny the upload?`, model: `The prefix-list route to the S3 gateway endpoint wins (it is more specific than any default route, and here there is no default route at all). The upload can still be denied by the endpoint policy (for example if the bucket is not owned by KiranaLoop's account) and by the bucket policy (for example a Deny for requests that do not come through this endpoint, or for unencrypted uploads).` },
    { type: 'open', prompt: `Write the endpoint policy for KiranaLoop's DynamoDB gateway endpoint: the app may read and write items only in tables of account 111122223333 whose names start with kl-. Note one thing that would break if you made it too strict.`, checklist: ['Effect Allow with Principal "*" (endpoint policies name the principal as "*" and rely on IAM for identity)', 'Only the item actions the app uses (GetItem, PutItem, UpdateItem, DeleteItem, Query, BatchGetItem, BatchWriteItem)', 'Resource limited to arn:aws:dynamodb:ap-south-1:111122223333:table/kl-* (and its indexes if queried)', 'A note on what breaks: for example DynamoDB Streams reads, Scan in an admin job, or a migration tool using other actions'], model: `{ "Version": "2012-10-17", "Statement": [ { "Sid": "KlTablesOnly", "Effect": "Allow", "Principal": "*", "Action": ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem", "dynamodb:DeleteItem", "dynamodb:Query", "dynamodb:BatchGetItem", "dynamodb:BatchWriteItem"], "Resource": ["arn:aws:dynamodb:ap-south-1:111122223333:table/kl-*", "arn:aws:dynamodb:ap-south-1:111122223333:table/kl-*/index/*"] } ] }. Too strict breaks anything that needs other actions through this endpoint: a nightly Scan for reports, DescribeTable calls made by some tools, or a data migration job.` }
  ],
  mistakes: [
    { mistake: `Expecting the S3 gateway endpoint to work from the office network over Site-to-Site VPN, or from a VPC attached through a transit gateway.`, fix: `Gateway endpoints are route targets inside one VPC only. For those callers create an S3 interface endpoint, and use "private DNS only for inbound Resolver endpoint" so the VPC's own traffic stays on the free gateway endpoint.` },
    { mistake: `Creating an interface endpoint without private DNS, or in a VPC with DNS hostnames switched off, and wondering why traffic still goes through the NAT gateway.`, fix: `Enable DNS resolution and DNS hostnames on the VPC and private DNS on the endpoint. Check from an instance that the service name resolves to the endpoint's private addresses.` },
    { mistake: `Leaving the interface endpoint's security group without an inbound rule for 443, so SDK calls hang until they time out.`, fix: `Give the endpoint its own security group (kl-vpce-sg) that allows TCP 443 from the callers' security group (kl-app-sg).` },
    { mistake: `Writing a bucket policy with aws:SourceIp conditions for traffic that arrives through a VPC endpoint.`, fix: `Through an endpoint S3 sees private source addresses, so aws:SourceIp does not match. Use aws:SourceVpce, aws:SourceVpc or aws:VpcSourceIp.` },
    { mistake: `An S3 endpoint policy so strict that it blocks AWS-owned buckets, which breaks container image pulls or agent downloads.`, fix: `Allow s3:GetObject on the buckets your services depend on, such as the ECR layer bucket for your Region, and test image pulls after every policy change.` }
  ],
  production: `### Endpoints in production
- **Data perimeter.** Endpoint policies (only our organisation's resources), bucket and key policies (only through our endpoints or from our organisation) and organisation-wide SCPs and RCPs work together, so that stolen credentials used from outside, or a compromised instance writing to an outside bucket, both fail. Use the global condition keys aws:SourceVpce, aws:PrincipalOrgID and aws:ResourceOrgID or aws:ResourceAccount (Module 11 returns to this).
- **Cost.** Gateway endpoints are free, so every VPC with private subnets should have them. Interface endpoints are billed per AZ: create only the ones a workload needs, and in a multi-account organisation consider centralising them in a shared networking VPC reached through a transit gateway, with private hosted zones shared to the other VPCs. Centralising saves endpoint-hours but adds transit gateway processing charges and a shared dependency, so compare both with real traffic.
- **Availability.** Place interface endpoints in every AZ where callers run; a caller in an AZ without an endpoint interface still works but crosses AZs and pays for it.
- **PrivateLink services.** Put the endpoint service's NLB in at least two AZs, require acceptance for external consumers, and use proxy protocol v2 if the service needs to know which endpoint a connection came from.`,
  deeper: `### How private DNS works
When you enable private DNS on an interface endpoint, AWS associates a managed private hosted zone for the service name with your VPC. The Route 53 Resolver at the VPC's base address plus two answers queries from your instances; private hosted zones win over public DNS for names they contain, so the service name returns the endpoint's private addresses. On-premises clients do not use that Resolver unless you forward queries to it through a Route 53 Resolver inbound endpoint ({{lesson:m03-l6}}).

### Cross-Region PrivateLink
Since November 2024 an interface endpoint can connect to an endpoint service hosted in another Region of the same partition, and since November 2025 to selected AWS services in another Region. For KiranaLoop's DR in ap-south-2, this means a consumer does not have to be in the provider's Region, though data crossing Regions is charged as inter-Region transfer.

### Other endpoint types
Gateway Load Balancer endpoints send traffic to inspection appliances (firewalls) behind a Gateway Load Balancer. Resource endpoints and service-network endpoints, introduced with Amazon VPC Lattice, give private access to a specific resource, such as a database, or to a whole Lattice service network. They solve the same problem at a different level, covered as awareness in lesson 3.6.`,
  interview: {
    answer: `VPC endpoints keep traffic to AWS services off the internet path. For S3 and DynamoDB I'd use gateway endpoints: they are a route to the service's prefix list, they are free, but they work only inside that VPC and Region. For other services, or for S3 from on-premises, I'd use interface endpoints: network interfaces with private addresses in each AZ, private DNS so the SDK needs no change, a security group, and an hourly charge per AZ. Both take an endpoint policy, which I use as a data perimeter, for example allowing only our own account's buckets. And to offer one of our services to another account without connecting networks, I'd publish it through PrivateLink behind a Network Load Balancer.`,
    followups: [
      { q: 'How do you make sure a bucket can be reached only through your VPC endpoint?', a: 'A bucket policy Deny with a StringNotEquals condition on aws:SourceVpce (or aws:SourceVpc), with an explicit exception for a break-glass administrator role, because the console and every caller outside the VPC will be denied too. Pair it with an endpoint policy that allows only your own buckets.' },
      { q: 'You added an interface endpoint, but the app still sends Secrets Manager traffic through the NAT gateway. Why?', a: 'Usually DNS: private DNS is off, the VPC\'s DNS hostnames attribute is off, or the instances use a custom DNS server that does not forward to the Route 53 Resolver. It can also be a client configured for another Region\'s endpoint. Resolve the name from the instance and check that it returns the endpoint\'s private addresses.' }
    ]
  },
  recall: {
    line: 'Gateway endpoint: a route to a prefix list, S3 and DynamoDB, free, inside the VPC only. Interface endpoint: network interfaces, private DNS and a security group, billed per AZ-hour and GB. PrivateLink: publish a service behind an NLB.',
    cards: [
      { front: 'Which services have gateway endpoints?', back: 'Only Amazon S3 and Amazon DynamoDB.' },
      { front: 'What does private DNS do for an interface endpoint?', back: 'It makes the service\'s normal name resolve to the endpoint\'s private addresses inside the VPC, so clients need no change.' },
      { front: 'Does an endpoint policy grant access?', back: 'No. It only limits what may pass through the endpoint; IAM and resource policies must still allow the request.' },
      { front: 'Why can PrivateLink connect VPCs with overlapping CIDRs?', back: 'No routes are exchanged: the consumer reaches the service through an address in its own subnet.' }
    ]
  },
  quick: [
    { id: 'm03-l5-q1', type: 'single', stem: 'Servers in KiranaLoop\'s office reach the VPC through Site-to-Site VPN and must upload files to S3 privately. What should they use?', options: [
      { text: 'An S3 interface endpoint in the VPC', correct: true, why: 'Interface endpoints have private addresses that on-premises clients can reach over the VPN.' },
      { text: 'The existing S3 gateway endpoint', correct: false, why: 'Gateway endpoints are route targets for subnets in the VPC; traffic arriving over VPN cannot use them.' },
      { text: 'A NAT gateway in the VPC', correct: false, why: 'Traffic that arrives through a virtual private gateway cannot be routed to a NAT gateway, and NAT is for reaching the internet, not for private access to S3.' },
      { text: 'A PrivateLink endpoint service', correct: false, why: 'Endpoint services publish your own services; S3 already offers interface endpoints.' }
    ] },
    { id: 'm03-l5-q2', type: 'multi', stem: 'An app in a private subnet times out calling Secrets Manager through a new interface endpoint with private DNS. Which could be the cause?', options: [
      { text: 'The endpoint\'s security group has no inbound rule for TCP 443 from the app\'s security group', correct: true, why: 'The endpoint interfaces drop the connection without that rule.' },
      { text: 'The subnet\'s network ACL blocks the return traffic on ephemeral ports', correct: true, why: 'NACLs are stateless; replies from the endpoint must be allowed back (lesson 3.3).' },
      { text: 'The app\'s security group restricts outbound traffic and does not allow 443 to the endpoint', correct: true, why: 'Outbound rules on the caller apply too.' },
      { text: 'The endpoint uses the default endpoint policy', correct: false, why: 'The default policy allows everything, so it cannot cause a deny or a timeout.' },
      { text: 'The VPC has no NAT gateway', correct: false, why: 'The point of the endpoint is that no NAT gateway is needed.' }
    ] },
    { id: 'm03-l5-q3', type: 'short', stem: 'An interface endpoint is billed per endpoint per hour in each ___ where it has a network interface.', accept: ['availability zone', 'az', 'availability zones', 'azs'], explain: 'Interface endpoints are charged per endpoint per AZ-hour, plus per GB processed, so the number of AZs multiplies the hourly cost.' }
  ],
  refs: [
    { title: 'Gateway endpoints (AWS PrivateLink Guide)', url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html' },
    { title: 'Access an AWS service using an interface VPC endpoint', url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/create-interface-endpoint.html' },
    { title: 'Share your services through AWS PrivateLink', url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/endpoint-service.html' }
  ]
}]);
