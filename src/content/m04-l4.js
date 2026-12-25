/* Lesson 4.4 (30 minutes): Global Accelerator and multi-Region entry points. */
COURSE.addLessons('m04', [{
  id: 'm04-l4',
  num: '4.4',
  title: 'Global Accelerator and multi-Region entry points',
  minutes: 30,
  label: 'High priority',
  prereqs: ['m04-l1', 'm04-l3'],
  exam: ['2.2', '3.4'],
  simple: `AWS Global Accelerator gives an application two fixed IP addresses that AWS announces from edge locations all over the world. A user's traffic enters the AWS network at the nearest edge and travels on AWS's own backbone to a healthy endpoint, such as an ALB, in one or more Regions. It carries any TCP or UDP traffic and caches nothing. Because the addresses never change, moving traffic to another Region does not wait for DNS caches to expire.`,
  analogy: {
    text: `Global Accelerator is like KiranaLoop's toll-free support number. A store owner dials the same number from Pune or Bengaluru; the call enters the telephone network at the nearest exchange, travels on the operator's own lines, and is put through to whichever call centre is open, Mumbai or Hyderabad. If Mumbai closes, the number stays the same and new calls go to Hyderabad.`,
    limit: `Calls already in progress stay with their call centre until they end, and the number itself answers no questions: unlike a CDN, Global Accelerator never serves anything from a cache.`
  },
  how: [
    `### Anycast: one address, many doors
Normally an IP address lives in one place (unicast). With {{term:anycast}}, AWS advertises the same addresses from many edge locations at once using BGP, the routing protocol that joins the internet's networks, and each network delivers packets to the advertisement closest to it. A standard accelerator gets **two static IPv4 addresses** (four with dual-stack: two IPv4 and two IPv6), or addresses from your own range with BYOIP. They stay assigned while the accelerator exists, even when it is disabled; deleting it gives them up for good.

At the edge, {{term:AWS Global Accelerator}} ends the client's TCP connection and opens a new one to your endpoint across the AWS network, avoiding many congested internet hops. It works at layer 4: TLS still ends at your ALB with its ACM certificate ({{lesson:m04-l2}}), and Global Accelerator never sees HTTP. That is the core difference from CloudFront, which ends TLS at the edge and can cache ({{lesson:m04-l3}}).

### Listener, endpoint groups, endpoints
The structure mirrors an ALB's listener, rules and target groups:
- A **listener** has a protocol (TCP or UDP), a port range and client affinity (none, or source IP to keep a client on the same endpoint).
- An **endpoint group** is one Region's set of endpoints, with health check settings and a **traffic dial** from 0 to 100%: the share of the traffic already headed for that Region that it accepts. The rest goes to other Regions.
- An **endpoint** is an ALB, NLB, EC2 instance or Elastic IP address, with a **weight** from 0 to 255 (128 by default). Client IP preservation lets an ALB see the user's real address, which its WAF rules and logs need.

Each new connection goes to the nearest Region that has healthy endpoints, after dials and weights. If a Region has no healthy endpoint with a weight above zero, Global Accelerator fails over to the next nearest healthy endpoint group and **ignores traffic dials** while doing so, so a standby Region with a dial of 0 still takes failover traffic. If it finds nothing healthy in the three nearest groups, it fails open and sends traffic to the nearest group anyway. Connections that are already open stay on their endpoint until they close or sit idle (340 seconds for TCP). For ALB and NLB endpoints, "healthy" comes from the load balancer's own target health checks.

The API lives in us-west-2 (Oregon), so CLI calls need \`--region us-west-2\` whatever Region the endpoints are in. A second type, the **custom routing accelerator**, maps each user to a specific EC2 instance and port, for game sessions or voice calls, with no health-based failover.`,
    { type: 'diagram', id: 'm04-l4-d1', title: 'One pair of static addresses in front of two Regions', desc: 'The distributor DS-HYD-0007, whose firewall allows only two fixed addresses, and store apps both connect to the same two static anycast IP addresses. Their packets enter the AWS network at the nearest edge location, where Global Accelerator ends TCP and opens a new connection over the AWS backbone. The listener on TCP 443 sends traffic to the ap-south-1 endpoint group (kl-alb, traffic dial 100 percent). The ap-south-2 endpoint group (kl-alb-dr, traffic dial 0 percent) receives traffic only when Mumbai has no healthy endpoint, because failover ignores traffic dials.', w: 5, h: 3,
      groups: [
        { label: 'AWS global network', from: [1, 0], to: [2, 2], kind: 'boundary' },
        { label: 'ap-south-1 (Mumbai)', from: [3, 0], to: [4, 0], kind: 'region' },
        { label: 'ap-south-2 (Hyderabad)', from: [3, 2], to: [4, 2], kind: 'region' }
      ],
      nodes: [
        { id: 'partner', label: 'DS-HYD-0007 ERP', sub: 'firewall allows 2 IPs', icon: 'building', at: [0, 0] },
        { id: 'stores', label: 'Store apps', icon: 'phone', at: [0, 2] },
        { id: 'edge', label: 'Nearest edge location', sub: '2 static anycast IPs', icon: 'gateway', at: [1, 1], tone: 'accent' },
        { id: 'ga', label: 'Listener TCP 443', sub: 'kl-orders-ga', icon: 'router', at: [2, 1] },
        { id: 'alb1', label: 'kl-alb', sub: 'dial 100%', icon: 'lb', at: [3, 0] },
        { id: 'app1', label: 'Order service', icon: 'container', at: [4, 0] },
        { id: 'alb2', label: 'kl-alb-dr', sub: 'dial 0%, failover only', icon: 'lb', at: [3, 2], tone: 'muted' },
        { id: 'app2', label: 'Order service (DR)', icon: 'container', at: [4, 2], tone: 'muted' }
      ],
      edges: [
        { from: 'partner', to: 'edge', label: 'TCP 443 to a static IP' },
        { from: 'stores', to: 'edge', label: 'same two IPs' },
        { from: 'edge', to: 'ga', label: 'new TCP connection' },
        { from: 'ga', to: 'alb1', label: 'AWS backbone' },
        { from: 'ga', to: 'alb2', label: 'only on failover', style: 'dashed' },
        { from: 'alb1', to: 'app1' },
        { from: 'alb2', to: 'app2', style: 'dashed' }
      ] },
    `### Global Accelerator, CloudFront or Route 53?`,
    { type: 'table', caption: 'Three multi-Region entry points', head: ['', 'CloudFront', 'Global Accelerator', 'Route 53 latency or failover records'], rows: [
      ['Traffic', 'HTTP and HTTPS, including WebSocket', 'Any TCP or UDP', 'Anything: it only answers DNS queries'],
      ['Caching', 'Yes, at the edge', 'No', 'No'],
      ['What clients connect to', 'A DNS name; the edge addresses change', 'Two static anycast addresses', 'Whatever address the chosen Region\'s record returns'],
      ['Moving traffic between Regions', 'Origin groups retry GET and HEAD on a second origin', 'Health checks; new connections move with no DNS change', 'Health checks, then TTLs, resolver caches and client caches'],
      ['Where TLS ends', 'At the edge', 'At your endpoint', 'At your endpoint'],
      ['Where WAF goes', 'On the distribution', 'On the ALB endpoints', 'On the ALB endpoints'],
      ['Cost shape', 'Per GB and per request', 'Fixed hourly fee plus a per-GB premium', 'Per hosted zone, per query, per health check']
    ] },
    `Choose Global Accelerator when clients need fixed addresses (a partner's firewall allow-list), when the protocol is not HTTP (MQTT from delivery-van trackers, game or voice traffic over UDP), or when Regional failover must not depend on DNS caches. Choose CloudFront for websites and HTTP APIs, especially cacheable ones. Route 53 latency or failover records ({{lesson:m04-l1}}) are the simplest and cheapest multi-Region entry point when a minute or two of failover is acceptable. An NLB with Elastic IP addresses also gives fixed addresses, but only in one Region.

### KiranaLoop's case
The distributor DS-HYD-0007 calls the order API from an ERP system whose outbound firewall allows only listed IP addresses. CloudFront's and the ALB's addresses change over time, so KiranaLoop gives the distributor an accelerator, kl-orders-ga: two fixed addresses, an endpoint group in ap-south-1 (kl-alb, dial 100) and one in ap-south-2 (kl-alb-dr, dial 0, ready for failover). Store apps keep using CloudFront. Remember that the entry point is the smaller half of a multi-Region design: the orders must also exist in Hyderabad (DynamoDB global tables, S3 replication), which Module 13 covers.`
  ],
  examples: [
    {
      title: 'Build kl-orders-ga in front of two Regions, then run a failover drill',
      intro: `The two ALBs already exist (a hidden setup step created kl-alb in ap-south-1 and kl-alb-dr in ap-south-2, after enabling the opt-in Hyderabad Region). The CLI tab runs on AWS Emulator; the Python tab is a small model of why DNS-based failover takes longer. Predict the dial values in the endpoint group table before you look.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `# The ALBs from lesson 4.2: kl-alb in Mumbai and its disaster recovery copy in Hyderabad
ALB_MUM=$(aws elbv2 describe-load-balancers --names kl-alb --query 'LoadBalancers[0].LoadBalancerArn' --output text)
ALB_HYD=$(aws elbv2 describe-load-balancers --region ap-south-2 --names kl-alb-dr --query 'LoadBalancers[0].LoadBalancerArn' --output text)

# Global Accelerator's API lives in us-west-2 (Oregon), whichever Regions the endpoints are in
GA_ARN=$(aws globalaccelerator create-accelerator --name kl-orders-ga --ip-address-type IPV4 --region us-west-2 --query Accelerator.AcceleratorArn --output text)
aws globalaccelerator describe-accelerator --accelerator-arn $GA_ARN --region us-west-2 --query 'Accelerator.{Status:Status,Type:IpAddressType,StaticIPs:IpSets[0].IpAddresses}' --output json
LISTENER=$(aws globalaccelerator create-listener --accelerator-arn $GA_ARN --protocol TCP --port-ranges FromPort=443,ToPort=443 --client-affinity NONE --region us-west-2 --query Listener.ListenerArn --output text)

# Active-passive: Mumbai takes all traffic; Hyderabad's dial is 0, and failover ignores dials
EG_MUM=$(aws globalaccelerator create-endpoint-group --listener-arn $LISTENER --endpoint-group-region ap-south-1 --traffic-dial-percentage 100 --endpoint-configurations EndpointId=$ALB_MUM,Weight=128,ClientIPPreservationEnabled=true --region us-west-2 --query EndpointGroup.EndpointGroupArn --output text)
EG_HYD=$(aws globalaccelerator create-endpoint-group --listener-arn $LISTENER --endpoint-group-region ap-south-2 --traffic-dial-percentage 0 --endpoint-configurations EndpointId=$ALB_HYD,Weight=128,ClientIPPreservationEnabled=true --region us-west-2 --query EndpointGroup.EndpointGroupArn --output text)
aws globalaccelerator list-endpoint-groups --listener-arn $LISTENER --region us-west-2 --query 'EndpointGroups[].{Region:EndpointGroupRegion,Dial:TrafficDialPercentage,Weight:EndpointDescriptions[0].Weight,ClientIP:EndpointDescriptions[0].ClientIPPreservationEnabled}' --output table

# A planned move to Hyderabad (a DR drill): turn the dials; the two addresses do not change
aws globalaccelerator update-endpoint-group --endpoint-group-arn $EG_HYD --traffic-dial-percentage 100 --region us-west-2 --query 'EndpointGroup.[EndpointGroupRegion,TrafficDialPercentage]' --output text
aws globalaccelerator update-endpoint-group --endpoint-group-arn $EG_MUM --traffic-dial-percentage 0 --region us-west-2 --query 'EndpointGroup.[EndpointGroupRegion,TrafficDialPercentage]' --output text
aws globalaccelerator describe-accelerator --accelerator-arn $GA_ARN --region us-west-2 --query 'Accelerator.IpSets[0].IpAddresses' --output text`, run: { id: 'm04-l4-ga', env: 'emulator', transcript: true, setup: `aws account enable-region --region-name ap-south-2
for i in $(seq 1 30); do [ "$(aws account get-region-opt-status --region-name ap-south-2 --query RegionOptStatus --output text)" = ENABLED ] && break; sleep 1; done
mk() {
  V=$(aws ec2 create-vpc --region $1 --cidr-block $2.0.0/16 --query Vpc.VpcId --output text)
  G=$(aws ec2 create-internet-gateway --region $1 --query InternetGateway.InternetGatewayId --output text)
  aws ec2 attach-internet-gateway --region $1 --vpc-id $V --internet-gateway-id $G
  A=$(aws ec2 create-subnet --region $1 --vpc-id $V --cidr-block $2.0.0/24 --availability-zone $1a --query Subnet.SubnetId --output text)
  B=$(aws ec2 create-subnet --region $1 --vpc-id $V --cidr-block $2.1.0/24 --availability-zone $1b --query Subnet.SubnetId --output text)
  aws elbv2 create-load-balancer --region $1 --name $3 --subnets $A $B > /dev/null
}
mk ap-south-1 10.20 kl-alb
mk ap-south-2 10.30 kl-alb-dr` } },
        { label: 'Failover timeline (Python)', lang: 'python', code: `"""Worst case before a Java client reaches Hyderabad after kl-alb in Mumbai fails.
Every number is a setting or a default; change them and run it again."""

TTL = 60          # alias records to an ALB answer with a 60-second TTL
JVM_CACHE = 30    # JDK default for successful lookups (networkaddress.cache.ttl, no security manager)

def dns_failover(check_every, failures):
    return [
        (check_every * failures, "ALB health checks mark Mumbai unhealthy"),
        (TTL, "resolvers may keep the old answer until its TTL ends"),
        (JVM_CACHE, "the JVM may keep the old address in its own cache"),
    ]

def accelerator_failover(check_every, failures):
    return [
        (check_every * failures, "ALB health checks mark Mumbai unhealthy"),
        (0, "new connections go to Hyderabad; the two addresses stay the same"),
    ]

SCENARIOS = [
    ("Default ALB health checks: every 30 s, unhealthy after 2 failures", 30, 2),
    ("Tuned ALB health checks: every 10 s, unhealthy after 2 failures", 10, 2),
]
for title, every, failures in SCENARIOS:
    print(title)
    for name, model in (("Route 53 failover or latency records", dns_failover),
                        ("Global Accelerator", accelerator_failover)):
        steps = model(every, failures)
        print(f"  {name}")
        for seconds, what in steps:
            print(f"    + {seconds:3d} s  {what}")
        print(f"    = {sum(s for s, _ in steps):3d} s worst case")
    print()`, run: { id: 'm04-l4-failover', env: 'python' } }
      ],
      after: `What to notice:
- **Two static addresses** appear as soon as the accelerator exists. AWS Emulator hands out 198.18.0.0 and 198.18.0.1, from a range reserved for testing; a real accelerator gets two addresses from Amazon's pool (or from your own range), and they never change while it exists.
- **Every call says \`--region us-west-2\`**, even though the endpoints are in ap-south-1 and ap-south-2: the accelerator is global and its API has one home.
- **The table** shows Mumbai at 100 and Hyderabad at 0 with client IP preservation on. Hyderabad still protects you: if kl-alb has no healthy targets, failover ignores the dial.
- **The drill** moved all new connections to Hyderabad by turning two dials, and the final line shows the same two addresses, so the distributor's firewall rules did not change. Turn the dials back the same way. Open connections finish on their old endpoint.
- **The model** shows where DNS failover loses time. Detection is the same for both, because both wait for the ALB's health checks. DNS then adds the record's TTL and the client's own cache; the JVM keeps successful lookups for 30 seconds by default, and some resolvers and devices hold answers longer than the TTL. Global Accelerator removes those caching steps, not the detection time, so tune health checks either way.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `kl-orders-ga has two endpoint groups: ap-south-1 (dial 100, kl-alb with weight 128) and ap-south-2 (dial 0, kl-alb-dr with weight 128). Every target behind kl-alb fails its health check. Where do new connections from a store in Pune go?`, options: [
      { text: 'Nowhere: a dial of 0 shuts Hyderabad out, so connections fail', correct: false, why: 'Traffic dials shape normal traffic only. For failover, Global Accelerator ignores the dial.' },
      { text: 'To kl-alb-dr in ap-south-2', correct: true, why: 'Mumbai has no healthy endpoint with a weight above zero, so Global Accelerator fails over to the nearest healthy endpoint group, ignoring its traffic dial.' },
      { text: 'Still to Mumbai, because Global Accelerator fails open', correct: false, why: 'It fails open only when it finds no healthy endpoint in the three nearest endpoint groups. Hyderabad is healthy.' },
      { text: 'To Hyderabad, but only after the DNS TTL expires', correct: false, why: 'No DNS change is involved: clients keep using the same two anycast addresses.' }
    ] },
    { type: 'mcq', prompt: 'Which requirement is **not** a reason to choose Global Accelerator over CloudFront?', options: [
      { text: 'Serve product images from caches close to store owners', correct: true, why: 'Global Accelerator caches nothing; caching is CloudFront\'s job.' },
      { text: 'A partner\'s firewall must allow-list a fixed pair of addresses', correct: false, why: 'This is a classic reason: the two static anycast addresses never change.' },
      { text: 'Delivery-van trackers send telemetry over UDP', correct: false, why: 'CloudFront handles only HTTP and HTTPS; Global Accelerator carries any TCP or UDP traffic.' },
      { text: 'Regional failover must not wait for DNS caches to expire', correct: false, why: 'Global Accelerator moves new connections without any DNS change.' }
    ] }
  ],
  mistakes: [
    { mistake: 'Adding Global Accelerator to make a cacheable website faster.', fix: 'Use CloudFront: it caches at the edge and ends TLS close to the user. Global Accelerator helps non-HTTP traffic, fixed-address requirements and fast Regional failover.' },
    { mistake: 'Setting the standby Region\'s dial to 0 and believing it is out of service, then being surprised when failover traffic arrives there.', fix: 'Failover ignores dials. To take a Region out completely, set its endpoint weights to 0 or remove the endpoints.' },
    { mistake: 'Deleting the accelerator over a weekend to "save money", and losing the two addresses a partner had allow-listed.', fix: 'Disable it instead, which keeps the addresses, and protect it from deletion with IAM (for example tag-based conditions).' },
    { mistake: 'Leaving client IP preservation off, so the ALB\'s WAF rate rules and access logs see only Global Accelerator\'s addresses.', fix: 'Enable client IP preservation on ALB endpoints, and allow the clients\' addresses in the ALB security group.' }
  ],
  production: `**Cost.** An accelerator costs a fixed {{price:ga.accelerator.hour}} per hour, about {{cost:ga.accelerator.hour * 730}} a month, plus a data transfer premium per GB on top of normal data transfer. The premium depends on where traffic enters the AWS network and which Region serves it, and each hour you pay only for the dominant direction (usually responses to users). For KiranaLoop's partner API that is a small, fixed line; for a high-volume video stream it can be the biggest one, so model it from the [pricing page](https://aws.amazon.com/global-accelerator/pricing/).

**Security.** Shield Standard protects the accelerator's addresses at the edge, and Shield Advanced can cover accelerators (lesson 4.5). WAF cannot attach to an accelerator, so attach it to the ALB endpoints and keep client IP preservation on so rate rules see real clients. Existing security groups and WAF rules keep working after you add an accelerator.

**Reliability.** Health checks decide everything, so make the ALB's health check meaningful but cheap: a /health path that checks the service, not every dependency, or one slow database can fail over a whole Region. Practise the switch with traffic dials as a planned drill, and make sure the data in ap-south-2 is ready first. Remember that dials and weights are configuration changes made through the us-west-2 API: script them in advance.`,
  deeper: `### Why it is faster even without a cache
On the public internet, a packet from Pune to Mumbai may cross several providers and congested exchange points. With anycast, it reaches an AWS edge location in the first few hops, often in the same city, and from there rides the AWS backbone. Global Accelerator also ends TCP at the edge, so the three-way handshake is a short round trip; the TLS handshake still travels to the ALB, but over a quieter path. CloudFront goes further for HTTPS by ending TLS at the edge, which is why it wins for web traffic, while Global Accelerator wins for long-lived non-HTTP connections such as MQTT or game sessions.

### Two addresses, two network zones
The two static addresses are served from separate, independent network zones, so a problem that takes one address offline leaves the other working. Clients should therefore know both addresses: a DNS name with both A records (Global Accelerator gives each accelerator a DNS name too), or both addresses in the partner's configuration.

### Failing back
When Mumbai recovers, routing returns to the nearest healthy Region with a dial above zero, typically in about 30 seconds, but established connections stay on Hyderabad until they close. For a controlled return, set Mumbai's dial back gradually (10, 50, then 100) and watch error rates and latency between steps.`,
  interview: {
    answer: `CloudFront is an HTTP content delivery network: it ends TLS at the edge, caches content and runs edge functions, so it is my default for websites and HTTP APIs. Global Accelerator is a layer 4 service: it gives the application two static anycast addresses, carries any TCP or UDP traffic over the AWS backbone to the nearest healthy endpoint, and caches nothing. I choose it when clients need fixed addresses to allow-list, when the protocol is not HTTP, such as UDP game or IoT traffic, or when Regional failover must not wait for DNS caches, because the addresses never change and traffic dials shift Regions. It adds a fixed hourly fee plus a per-GB premium, so I don't add it by default.`,
    followups: [
      { q: 'How does failover work if the standby Region\'s traffic dial is 0?', a: 'Dials only shape normal traffic. When the primary endpoint group has no healthy endpoint with a weight above zero, Global Accelerator fails over to the nearest healthy group and ignores dials, so a dial-0 standby still takes the traffic. Endpoints with weight 0 are excluded. If nothing healthy is found in the three nearest groups, it fails open.' },
      { q: 'Why not use Route 53 failover routing instead?', a: 'Often you should: it is cheaper and simpler. But after the health checks fail, clients must wait for the record\'s TTL and for resolver and client caches, such as the JVM\'s 30-second cache, and some clients ignore TTLs. Global Accelerator removes that wait and also gives fixed addresses. Detection time is the same, so health checks need tuning either way.' }
    ]
  },
  recall: {
    line: 'Global Accelerator = two static anycast addresses, layer 4, no cache; listener → endpoint group per Region (traffic dial) → endpoints (weights); failover ignores dials; API in us-west-2.',
    cards: [
      { front: 'Which endpoints can a standard accelerator send traffic to?', back: 'Application Load Balancers, Network Load Balancers, EC2 instances and Elastic IP addresses.' },
      { front: 'What does a traffic dial control?', back: 'The share of the traffic already headed for that Region\'s endpoint group that the group accepts; the rest goes to other Regions. Failover ignores it.' },
      { front: 'Where does TLS end with Global Accelerator, and with CloudFront?', back: 'Global Accelerator: at your endpoint, for example the ALB. CloudFront: at the edge location.' }
    ]
  },
  quick: [
    { id: 'm04-l4-q1', type: 'single', stem: 'A payment partner\'s firewall allows outbound connections only to two fixed IP addresses, and KiranaLoop\'s order API runs in ap-south-1 with a standby in ap-south-2. Which entry point meets the need?', options: [
      { text: 'AWS Global Accelerator with an endpoint group in each Region', correct: true, why: 'Two static anycast addresses in front of both Regions, with health-based failover between them.' },
      { text: 'CloudFront with an alternate domain name', correct: false, why: 'CloudFront\'s edge addresses change and are shared, so they cannot be allow-listed as two fixed addresses.' },
      { text: 'A Network Load Balancer with Elastic IP addresses', correct: false, why: 'That gives fixed addresses in one Region only; the standby Region would have different addresses.' },
      { text: 'Route 53 failover records', correct: false, why: 'The answer changes to Hyderabad\'s addresses after failover, which the firewall would block.' }
    ] },
    { id: 'm04-l4-q2', type: 'multi', stem: 'Which two statements about AWS Global Accelerator are true? (Choose two.)', options: [
      { text: 'It ends the client\'s TCP connection at the edge and opens a new connection to the endpoint', correct: true, why: 'That is how it moves most of the path onto the AWS network.' },
      { text: 'Connections that are already open stay on their endpoint until they close or time out', correct: true, why: 'Only new connections move; open ones continue until closed or idle (340 seconds for TCP).' },
      { text: 'It caches GET responses at edge locations', correct: false, why: 'It caches nothing; that is CloudFront.' },
      { text: 'Its API is called in the Region where the endpoints run', correct: false, why: 'The API is in us-west-2 (Oregon) for every accelerator.' }
    ] },
    { id: 'm04-l4-q3', type: 'short', stem: 'How many static IPv4 addresses does a standard accelerator provide?', accept: ['2', 'two'], explain: 'Two static IPv4 addresses, anycast from AWS edge locations; dual-stack adds two IPv6 addresses.' }
  ],
  refs: [
    { title: 'How AWS Global Accelerator works', url: 'https://docs.aws.amazon.com/global-accelerator/latest/dg/introduction-how-it-works.html' },
    { title: 'How failover works for unhealthy endpoints (Global Accelerator)', url: 'https://docs.aws.amazon.com/global-accelerator/latest/dg/about-endpoints-endpoint-weights.unhealthy-endpoints.html' },
    { title: 'Choosing a routing policy (Amazon Route 53)', url: 'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy.html' }
  ]
}]);
