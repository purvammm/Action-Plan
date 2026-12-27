/* Lesson 4.1: Route 53 from first principles (DNS resolution, hosted zones, record types, alias
   records, TTLs, routing policies and health checks). The learner knows VPCs and the Route 53
   Resolver from module 3; this lesson starts at "what is a DNS lookup". */
COURSE.addLessons('m04', [{
  id: 'm04-l1',
  num: '4.1',
  title: 'Route 53: DNS, records, TTLs and routing policies',
  minutes: 60,
  label: 'Core',
  prereqs: ['m03-l6'],
  exam: ['2.2', '3.4', '4.4'],
  simple: `DNS turns a name such as api.kiranaloop.example into the IP address a phone must connect to. Route 53 is AWS's DNS service: you keep a domain's records in a hosted zone, and Route 53's name servers answer questions about them from locations around the world. Every answer carries a TTL that says how long it may be cached, and a routing policy lets one name give different answers, for example to send users only to a healthy Region.`,
  analogy: {
    text: `Looking up a name works like finding a shop's phone number through a chain of directories. Your building's watchman (the recursive resolver) does not know the number, so he asks the national directory (a root server), which tells him which directory covers that kind of business (the top-level domain). That directory points him to the shop's own register (the hosted zone's name servers), which gives the number. He writes it on his notepad with an expiry time (the TTL) and gives the same number to every resident who asks until it expires.`,
    limit: `You can tear a page out of your own notepad, but the caches that matter belong to thousands of resolvers you do not control: once an answer is cached you cannot recall it, which is why TTLs are planned before a change and not during one.`
  },
  how: [
    `### What happens when a phone looks up a name
KiranaLoop's store app calls \`https://api.kiranaloop.example\`. Before it can open a TCP connection, the phone needs an IP address, and getting one involves four kinds of DNS server:

1. The **stub resolver** in the phone's operating system sends the question "A record for api.kiranaloop.example?" to a **recursive resolver**: the mobile operator's resolver, a public one such as 8.8.8.8, or, for code running in a VPC, the {{term:Route 53 VPC Resolver}} (formerly Route 53 Resolver) at the VPC's .2 address ({{lesson:m03-l6}}). Queries normally travel over UDP port 53, and over TCP when the answer is large.
2. With nothing cached, the recursive resolver asks a **root server**. The root does not know the answer; it replies with a **referral**: the name servers of the top-level domain (TLD).
3. A **TLD server** replies with another referral: the four name servers that the domain's owner registered for kiranaloop.example at the domain registrar. That registration is the **delegation**.
4. One of those **authoritative name servers**, Route 53's in our case, gives the real answer and its TTL.

The resolver caches every referral and every answer for its TTL, so the next store that asks within that time gets the answer immediately, and Route 53 never sees (or bills) that query. (\`.example\` is reserved for documentation and has no real TLD servers; for a real domain they would be the .in or .com servers.)`,
    { type: 'diagram', kind: 'sequence', id: 'm04-l1-d1', title: 'Resolving api.kiranaloop.example with an empty cache', desc: 'The store app\'s stub resolver asks its recursive resolver for the A record of api.kiranaloop.example. The recursive resolver has nothing cached, so it asks a root server, which returns a referral to the TLD name servers. It then asks a TLD server, which returns a referral to the four Route 53 name servers registered for kiranaloop.example. It asks one of them and receives the answer 198.51.100.20 with a TTL of 60 seconds. The resolver caches every answer for its TTL and returns the address to the app. Another store asking within 60 seconds is answered from the cache, and Route 53 receives no query.',
      actors: ['Store app (stub resolver)', 'Recursive resolver', 'Root server', 'TLD server', 'Route 53 name server'],
      steps: [
        { from: 0, to: 1, label: 'A? api.kiranaloop.example' },
        { note: 'Nothing cached', at: 1 },
        { from: 1, to: 2, label: 'A? api.kiranaloop.example' },
        { from: 2, to: 1, label: 'Referral: the TLD name servers (TTL 2 days)', style: 'dashed' },
        { from: 1, to: 3, label: 'A? api.kiranaloop.example' },
        { from: 3, to: 1, label: 'Referral: ns-…awsdns-… (the delegation)', style: 'dashed' },
        { from: 1, to: 4, label: 'A? api.kiranaloop.example' },
        { from: 4, to: 1, label: 'Answer: 198.51.100.20, TTL 60', style: 'dashed' },
        { note: 'Caches each answer for its TTL', at: 1 },
        { from: 1, to: 0, label: 'Answer: 198.51.100.20', style: 'dashed' },
        { note: 'The next store within 60 s is answered from the cache', at: 1 }
      ] },
    `### Hosted zones and delegation
A {{term:hosted zone}} is the container in Route 53 for one domain's records: kiranaloop.example and every name under it. A **public hosted zone** answers anyone on the internet. A **private hosted zone** answers only queries that arrive through the Route 53 Resolver from the VPCs you associate with it, which is how internal names such as \`catalogue.kiranaloop.internal\` work; the VPC needs its \`enableDnsSupport\` and \`enableDnsHostnames\` attributes on. A public and a private zone can even share a name (split-horizon DNS): instances in the VPC get the private answers and everyone else the public ones. Be careful with that design: when the private zone has no record for a name, VPC clients get "no such name", not the public answer.

Creating a public zone adds two records you rarely edit. The **NS** record lists the zone's four name servers, each under a different TLD (.com, .net, .org, .co.uk) so that trouble at one TLD cannot take the domain down. The **SOA** record holds zone settings, including how long resolvers may cache a "no such name" answer. The zone does nothing until the registrar's delegation lists exactly those four name servers. A zone costs {{price:route53.zone.month}} a month and is not prorated (a zone deleted within 12 hours of creation is free), and standard queries cost {{price:route53.queries.million}} per million.`,
    { type: 'table', caption: 'Record types you will meet in kiranaloop.example', head: ['Type', 'What it holds', 'KiranaLoop example'], rows: [
      ['A / AAAA', 'IPv4 / IPv6 addresses', '`api.kiranaloop.example` → 198.51.100.20'],
      ['CNAME', 'Another name to look up instead. Never at the zone apex.', "`status.kiranaloop.example` → the status-page provider's name"],
      ['Alias (Route 53 only)', 'An A or AAAA answer that Route 53 computes from an AWS resource', '`kiranaloop.example` → kl-alb, or the CloudFront distribution in lesson 4.3'],
      ['MX', 'Mail servers, with priorities', 'mail for orders@kiranaloop.example'],
      ['TXT', 'Free text: ownership proofs, SPF and DMARC mail policies', 'a site-verification token'],
      ['CAA', 'Which certificate authorities may issue certificates for the name', '`0 issue "amazon.com"`, so that ACM can issue (lesson 4.2)'],
      ['NS / SOA', "The zone's name servers and settings; NS records also delegate a subdomain", '`dev.kiranaloop.example` delegated to the dev account\'s own zone']
    ] },
    `### Alias records: Route 53's answer to the apex problem
The DNS rules say a CNAME cannot share its name with any other record. The zone apex, kiranaloop.example itself, always has NS and SOA records, so it can never be a CNAME. Yet the apex is exactly the name the storefront wants to point at a load balancer or a CloudFront distribution, whose IP addresses change as AWS scales them.

An {{term:alias record}} solves this inside Route 53. You create an A (or AAAA) record whose target is an AWS resource: an ALB or NLB, a CloudFront distribution, an API Gateway custom domain, an S3 website endpoint, a Global Accelerator, or another record in the same zone. When a query arrives, Route 53 looks up the resource's current addresses itself and answers with ordinary A records; the resolver never knows an alias was involved. Alias records work at the apex, queries for alias records that point at AWS resources are free, and they use the target's TTL (60 seconds for a load balancer) instead of one you set. With **Evaluate target health** switched on, an alias to kl-alb counts as unhealthy when the load balancer has no healthy targets, which failover routing can use without a separate health check. Never copy a load balancer's IP addresses into an A record: they change without notice.

### TTL: how long the world remembers an answer
The {{term:TTL}} (time to live) on a record is the number of seconds a resolver may cache it. A long TTL means fewer queries and faster lookups; a short one means changes reach users sooner. The TTL that matters during a change is the one resolvers have **already** cached. If api.kiranaloop.example has a TTL of 86,400 (one day) and you change its address at 10:00, a resolver that cached it at 09:59 can keep sending stores to the old server until 09:59 tomorrow. So a migration goes:

1. At least one old-TTL period before the change, lower the TTL, for example to 60 seconds.
2. Make the change, and check it with \`test-dns-answer\` and from a few networks.
3. Keep the old server running for one more old-TTL period, then raise the TTL again.

"No such name" answers are cached too, for the smaller of the SOA record's TTL (900 seconds in Route 53) and the SOA's last field (86,400): a store that looked up a name a moment before you created it may be told it does not exist for 15 minutes. Applications add caches of their own. The JVM caches successful lookups for 30 seconds by default (security property \`networkaddress.cache.ttl\`), and a JDBC or HTTP connection pool keeps talking to an old address for as long as its connections live.

### Routing policies: one name, different answers
A {{term:routing policy}} decides which of a name's records Route 53 returns for each query.`,
    { type: 'table', caption: 'Route 53 routing policies', head: ['Policy', 'How Route 53 picks the answer', 'KiranaLoop use'], rows: [
      ['Simple', 'One record; returns all its values. No health checks.', 'the apex alias to kl-alb'],
      ['Weighted', 'Several records, weights 0–255; each answer is chosen with probability weight ÷ total.', 'send 10% of answers to a canary stack'],
      ['Latency', "One record per Region; answers with the Region that has the lowest measured latency from the resolver's network.", 'an API served from ap-south-1 and ap-southeast-1'],
      ['Failover', 'PRIMARY while its health check passes, otherwise SECONDARY (active-passive).', 'orders API in Mumbai, recovery stack in Hyderabad (module 13)'],
      ['Geolocation', "By the user's continent, country or state, plus a default record for everyone else.", 'a distributor portal that answers only for India'],
      ['Geoproximity', 'By distance between users and your resources, with a bias that grows or shrinks each area.', 'move some Hyderabad stores to the Bengaluru stack during a sale'],
      ['IP-based', "By the client's address range, from CIDR collections you upload.", "route one telecom operator's ranges to an endpoint tuned for it"],
      ['Multivalue answer', 'Up to eight healthy records chosen at random.', 'spread clients over a few servers that each have a health check'],
      ['AZ-affinity', "For queries from a VPC: the record for the caller's AZ, then its zone group, Region, partition, and finally a global record.", 'keep app-to-cache traffic in one AZ to avoid inter-AZ charges']
    ] },
    `Two facts hold for every policy. Route 53 judges a user's location from the recursive resolver's address, or from the client's subnet when the resolver passes it on (EDNS Client Subnet), so a Pune user of a distant resolver can be placed wrongly. And a policy chooses **answers**, not requests: one large ISP resolver caches one answer and hands it to thousands of users for the whole TTL. A 90/10 weighted split in DNS is therefore approximate; for an exact per-request split use weighted target groups on the load balancer (lesson 4.2).

### Health checks and failover
A Route 53 {{term:health check}} is a probe that Route 53 runs by itself, from health checkers in several AWS Regions. An endpoint check sends HTTP, HTTPS or TCP requests every 30 seconds (standard) or 10 seconds (fast). Each checker marks the endpoint unhealthy after a number of consecutive failures, the **failure threshold** (3 by default), and Route 53 treats the endpoint as healthy while more than 18% of the checkers report it healthy, so one checker's network trouble cannot trigger a failover. An HTTP or HTTPS endpoint must accept the connection within 4 seconds and return a 2xx or 3xx status within 2 more; HTTPS checks do not validate the certificate. A **calculated** check combines up to 255 child checks ("healthy if 2 of 3 are"), a **CloudWatch alarm** check follows a metric (useful for resources the internet cannot reach), and a **private endpoint** check (generally available since November 2026) probes an address inside your VPC from a health check source you place there; it runs only from that source's Region and cannot be part of a calculated check. A new check counts as healthy until it has enough data.

A health check only matters when a record uses it: records under every policy except simple skip answers whose health check fails, and a record without a health check (or alias evaluation) is always treated as healthy. How long users take to move is roughly detection (interval × threshold, 90 seconds by default) plus the record's TTL plus client caches.`,
    { type: 'diagram', id: 'm04-l1-d2', title: 'Failover routing for orders.kiranaloop.example', desc: 'Store apps send DNS queries for orders.kiranaloop.example, which has a TTL of 60 seconds. Route 53 health checkers probe the primary stack, kl-alb in ap-south-1 (Mumbai), with HTTPS requests to /health every 30 seconds and report its status to Route 53. While the primary is healthy, Route 53 answers with the primary record and stores connect to kl-alb, which sends requests to the orders service in Mumbai. After three consecutive failed checks, Route 53 answers with the secondary record instead, kl-alb-dr in ap-south-2 (Hyderabad), in front of a scaled-down orders service. Stores move as their cached answers expire.', w: 4, h: 3,
      groups: [
        { label: 'ap-south-1 (Mumbai)', from: [2, 0], to: [3, 0], kind: 'region' },
        { label: 'ap-south-2 (Hyderabad)', from: [2, 2], to: [3, 2], kind: 'region' }
      ],
      nodes: [
        { id: 'stores', label: 'Store apps', sub: 'through their resolvers', icon: 'phone', at: [0, 1] },
        { id: 'r53', label: 'Route 53', sub: 'orders.kiranaloop.example, TTL 60', icon: 'dns', at: [1, 1], tone: 'accent' },
        { id: 'hc', label: 'Health checkers', sub: 'HTTPS /health, 30 s, threshold 3', icon: 'monitor', at: [1, 0] },
        { id: 'alb1', label: 'kl-alb', sub: 'PRIMARY record', icon: 'lb', at: [2, 0], tone: 'ok' },
        { id: 'app1', label: 'Orders service', icon: 'server', at: [3, 0] },
        { id: 'alb2', label: 'kl-alb-dr', sub: 'SECONDARY record', icon: 'lb', at: [2, 2], tone: 'muted' },
        { id: 'app2', label: 'Orders service', sub: 'scaled down', icon: 'server', at: [3, 2] }
      ],
      edges: [
        { from: 'stores', to: 'r53', label: 'DNS query' },
        { from: 'hc', to: 'alb1', label: 'probe', style: 'dotted' },
        { from: 'hc', to: 'r53', label: 'status', style: 'dashed' },
        { from: 'r53', to: 'alb1', label: 'answer while healthy' },
        { from: 'r53', to: 'alb2', label: 'answer after 3 failures', style: 'dashed' },
        { from: 'alb1', to: 'app1' },
        { from: 'alb2', to: 'app2' }
      ] },
    { type: 'callout', kind: 'warn', md: `A health check has to reach the endpoint. If a security group or network ACL in front of it blocks Route 53's health checkers, the primary is declared unhealthy while it serves users perfectly, and you fail over for nothing. Allow the \`ROUTE53_HEALTHCHECKS\` ranges from AWS's published ip-ranges.json, or use an alias record with Evaluate target health, which needs no inbound access at all.` }
  ],
  examples: [
    {
      title: 'Build the kiranaloop.example zone and ask it questions',
      intro: `Against AWS Emulator, which implements Route 53 hosted zones, record changes, health checks and \`test-dns-answer\` (the API that returns exactly what a Route 53 name server would answer). A hidden setup step has already created kl-alb, the module's load balancer, so the apex can be an alias to it. The zone's name servers and IDs are random, so yours will differ.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `# 1. A public hosted zone. Route 53 assigns four name servers: the values you give the
#    domain registrar so that the TLD delegates kiranaloop.example to this zone.
ZONE_ID=$(aws route53 create-hosted-zone --name kiranaloop.example \\
  --caller-reference "kl-zone-$(date +%s)" --query HostedZone.Id --output text)
aws route53 get-hosted-zone --id "$ZONE_ID" --query DelegationSet.NameServers --output text

# 2. Records: an alias at the apex for kl-alb, a CNAME, a TXT record and a 90/10 weighted pair
ALB_DNS=$(aws elbv2 describe-load-balancers --names kl-alb --query 'LoadBalancers[0].DNSName' --output text)
ALB_ZONE=$(aws elbv2 describe-load-balancers --names kl-alb --query 'LoadBalancers[0].CanonicalHostedZoneId' --output text)
cat > records.json <<EOF
{"Comment": "KiranaLoop public records", "Changes": [
  {"Action": "CREATE", "ResourceRecordSet": {"Name": "kiranaloop.example", "Type": "A",
    "AliasTarget": {"HostedZoneId": "$ALB_ZONE", "DNSName": "$ALB_DNS", "EvaluateTargetHealth": true}}},
  {"Action": "CREATE", "ResourceRecordSet": {"Name": "status.kiranaloop.example", "Type": "CNAME", "TTL": 300,
    "ResourceRecords": [{"Value": "kiranaloop.status-provider.example"}]}},
  {"Action": "CREATE", "ResourceRecordSet": {"Name": "kiranaloop.example", "Type": "TXT", "TTL": 3600,
    "ResourceRecords": [{"Value": "\\"kl-site-verification=7f3a9c\\""}]}},
  {"Action": "CREATE", "ResourceRecordSet": {"Name": "api.kiranaloop.example", "Type": "A", "TTL": 60,
    "SetIdentifier": "current", "Weight": 90, "ResourceRecords": [{"Value": "198.51.100.20"}]}},
  {"Action": "CREATE", "ResourceRecordSet": {"Name": "api.kiranaloop.example", "Type": "A", "TTL": 60,
    "SetIdentifier": "canary", "Weight": 10, "ResourceRecords": [{"Value": "198.51.100.30"}]}}
]}
EOF
aws route53 change-resource-record-sets --hosted-zone-id "$ZONE_ID" \\
  --change-batch file://records.json --query ChangeInfo.Status --output text
aws route53 list-resource-record-sets --hosted-zone-id "$ZONE_ID" \\
  --query "ResourceRecordSets[].[Name,Type,SetIdentifier || '-',TTL || 'alias']" --output text

# 3. Ask Route 53 what it answers. The alias comes back as the load balancer's address ...
aws route53 test-dns-answer --hosted-zone-id "$ZONE_ID" --record-name kiranaloop.example \\
  --record-type A --query "[RecordName,ResponseCode,RecordData[0]]" --output text
# ... and 20 questions about the weighted name get roughly 18 "current" and 2 "canary" answers
for i in $(seq 1 20); do
  aws route53 test-dns-answer --hosted-zone-id "$ZONE_ID" --record-name api.kiranaloop.example \\
    --record-type A --query 'RecordData[0]' --output text
done | sort | uniq -c

# 4. Failover. The primary record carries a health check; the secondary answers when it fails.
#    Nothing answers at orders-mum.kiranaloop.example here, so the check fails exactly as it
#    would if the Mumbai stack were down.
HC_ID=$(aws route53 create-health-check --caller-reference "kl-hc-$(date +%s)" \\
  --health-check-config '{"Type": "HTTPS", "FullyQualifiedDomainName": "orders-mum.kiranaloop.example", "Port": 443, "ResourcePath": "/health", "RequestInterval": 30, "FailureThreshold": 3}' \\
  --query HealthCheck.Id --output text)
cat > failover.json <<EOF
{"Changes": [
  {"Action": "CREATE", "ResourceRecordSet": {"Name": "orders.kiranaloop.example", "Type": "A", "TTL": 60,
    "SetIdentifier": "mumbai", "Failover": "PRIMARY", "HealthCheckId": "$HC_ID",
    "ResourceRecords": [{"Value": "198.51.100.40"}]}},
  {"Action": "CREATE", "ResourceRecordSet": {"Name": "orders.kiranaloop.example", "Type": "A", "TTL": 60,
    "SetIdentifier": "hyderabad", "Failover": "SECONDARY", "ResourceRecords": [{"Value": "198.51.100.50"}]}}
]}
EOF
aws route53 change-resource-record-sets --hosted-zone-id "$ZONE_ID" \\
  --change-batch file://failover.json --query ChangeInfo.Status --output text
for i in $(seq 1 30); do
  aws route53 get-health-check-status --health-check-id "$HC_ID" --output text | grep -q Failure && break
  sleep 2
done
aws route53 get-health-check-status --health-check-id "$HC_ID" \\
  --query 'HealthCheckObservations[0].[Region,StatusReport.Status]' --output text
aws route53 test-dns-answer --hosted-zone-id "$ZONE_ID" --record-name orders.kiranaloop.example \\
  --record-type A --query "[RecordName,ResponseCode,RecordData[0]]" --output text`,
          run: { id: 'm04-l1-zone', env: 'emulator', transcript: true, timeout: 240, setup: `VPC_ID=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --query Vpc.VpcId --output text)
IGW_ID=$(aws ec2 create-internet-gateway --query InternetGateway.InternetGatewayId --output text)
aws ec2 attach-internet-gateway --vpc-id "$VPC_ID" --internet-gateway-id "$IGW_ID"
SUB_A=$(aws ec2 create-subnet --vpc-id "$VPC_ID" --cidr-block 10.20.0.0/24 --availability-zone ap-south-1a --query Subnet.SubnetId --output text)
SUB_B=$(aws ec2 create-subnet --vpc-id "$VPC_ID" --cidr-block 10.20.1.0/24 --availability-zone ap-south-1b --query Subnet.SubnetId --output text)
SG_ID=$(aws ec2 create-security-group --group-name kl-alb-sg --description kl-alb --vpc-id "$VPC_ID" --query GroupId --output text)
aws elbv2 create-load-balancer --name kl-alb --subnets "$SUB_A" "$SUB_B" --security-groups "$SG_ID" > /dev/null` } }
      ],
      after: `What to notice, step by step:

1. **The delegation set.** Four name servers under four different TLDs. In a real account you would copy exactly these four names into the registrar's NS settings for kiranaloop.example; until you do, nobody on the internet asks this zone anything.
2. **The records.** \`change-resource-record-sets\` returns PENDING: Route 53 accepted the batch and is copying it to all its name servers, which normally takes under a minute (the status then becomes INSYNC). Besides your records, the listing shows the two that Route 53 created: NS with a TTL of 172,800 seconds (two days) and SOA with 900. The apex A record shows \`alias\` instead of a TTL, because an alias takes the target's TTL. The weighted pair is two records with the same name, told apart by their set identifiers.
3. **The answers.** The alias comes back as a plain A answer with the load balancer's address. AWS Emulator serves kl-alb on 127.0.0.1; in AWS you would see two or more public addresses, one per AZ node, which change over time. The 20 weighted answers came out 19 to 1 in the stored run: each answer is an independent random choice with 90/10 odds, so small samples wobble. Resolvers then cache each answer for 60 seconds, which the next example models.
4. **The failover.** The health checker reports a failure from one of its Regions, so Route 53 answers \`orders.kiranaloop.example\` with the SECONDARY address 198.51.100.50. Nothing edited the records: the health check changed which existing record Route 53 returns. In AWS a new check counts as healthy until it has data, so detection takes about interval × threshold (here 90 seconds) rather than the few seconds the emulator needs.

In a real account, delete the health check and the zone after experimenting: a zone kept for more than 12 hours is billed for the month.`
    },
    {
      title: 'Model what TTLs and resolver caches do to a change',
      intro: `A local Python model (no AWS calls) of three questions architects get asked: how long a DNS change takes to reach users for different TTLs, what a 90/10 weighted canary looks like once resolvers cache answers, and the worst-case time before a failover moves new lookups. The random numbers use a fixed seed so the output is repeatable.`,
      tabs: [
        { label: 'Python', lang: 'python', code: `import random

random.seed(2026)

# Part 1. At 10:00 api.kiranaloop.example moves from the old server to kl-alb. Each resolver
# cached the old answer at some moment within the last TTL, so its copy runs out at a random
# time during the next TTL seconds.
RESOLVERS = 10_000
CHECKS = [1, 5, 15, 60, 360, 1440]                      # minutes after the change
print("Part 1: resolvers still answering with the OLD address")
print("TTL (s) " + "".join(f"{m:>7}m" for m in CHECKS))
for ttl in (86_400, 3_600, 300, 60):
    left = [random.uniform(0, ttl) for _ in range(RESOLVERS)]   # seconds left on each copy
    row = "".join(f"{100 * sum(s > m * 60 for s in left) / RESOLVERS:>7.1f}%" for m in CHECKS)
    print(f"{ttl:>7} {row}")

# Part 2. A 90/10 weighted canary with a 60-second TTL. Route 53 picks one answer per resolver
# per TTL, and every user behind that resolver gets the same answer for that minute.
# (resolver, users behind it): two big ISP resolvers, a public resolver and 40 small ones
resolvers = [("isp-a", 6000), ("isp-b", 3000), ("public", 1500)] + [(f"small-{i}", 25) for i in range(40)]
users = sum(n for _, n in resolvers)
shares = []
for minute in range(10):
    on_canary = sum(n for _, n in resolvers if random.random() < 0.10)
    shares.append(100 * on_canary / users)
print()
print("Part 2: share of users on the 10% canary, minute by minute")
print("  " + "  ".join(f"{s:.0f}%" for s in shares))
print(f"  10-minute average: {sum(shares) / len(shares):.1f}% (answers were split 90/10; users were not)")

# Part 3. Failover routing: worst case before NEW lookups get the secondary
print()
print("Part 3: detection (interval x threshold) + record TTL")
for interval, threshold, ttl in ((30, 3, 60), (10, 3, 60), (30, 3, 300)):
    detect = interval * threshold
    print(f"  checks every {interval:>2} s, {threshold} failures: {detect:>3} s + TTL {ttl:>3} s = {detect + ttl:>3} s")`, run: { id: 'm04-l1-ttl', env: 'python' } }
      ],
      after: `Part 1 is the migration lesson in numbers. With a one-day TTL, about three quarters of resolvers still hand out the old address six hours after the change, and only after a full day are all of them done; with 60 seconds, the change is everywhere within a minute. Lowering the TTL is cheap insurance, but only if it happens a full old TTL before the change.

Part 2 shows why "10% canary" in DNS is a figure of speech. Route 53 really did split its answers 90/10, but in these ten minutes neither big ISP resolver drew the canary answer, so the canary saw about 2% of users, with one 14% minute when the public resolver drew it. In a minute when isp-a draws it, 6,000 of the 11,500 users (52%) land on the new stack at once. Only over many resolvers and many minutes does the share settle near 10%, and the first minutes of a canary are exactly when you care most. A per-request split belongs on the load balancer (weighted target groups, lesson 4.2).

Part 3 is the budget behind a failover promise: with standard checks and a 60-second TTL, new lookups move about two and a half minutes after the primary dies. Fast checks cut the total to 90 seconds, while a 300-second TTL stretches it to 390, so the TTL matters as much as the checks. Real users can take longer still because of client caches (the JVM's 30 seconds) and pooled connections that never look the name up again.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `api.kiranaloop.example has a TTL of 86,400 seconds. You plan to move it to a new load balancer at 22:00. At 21:00 you lower the TTL to 60, and at 22:00 you change the address. A Bengaluru ISP's resolver cached the record at 08:00 this morning. When does that resolver start sending stores to the new address?`, options: [
      { text: 'Around 22:01, because the TTL is now 60 seconds.', correct: false, why: 'The resolver cached the record at 08:00 with the old TTL of 86,400 seconds. It does not learn that the TTL changed until its copy expires and it asks again.' },
      { text: 'At about 08:00 tomorrow, when its copy with the one-day TTL expires.', correct: true, why: 'Its copy from 08:00 is valid for 86,400 seconds. Lowering the TTL helps only resolvers that fetch the record after you lowered it, so lower it at least one full old TTL (here a day) before the move.' },
      { text: 'Immediately: Route 53 notifies resolvers when a record changes.', correct: false, why: 'DNS has no push mechanism. A resolver only learns about a change when its cached copy expires and it asks again.' }
    ] },
    { type: 'order', prompt: 'A store app looks up api.kiranaloop.example and no cache anywhere has it. Put the steps in order.', items: [
      "The phone's stub resolver asks its recursive resolver",
      'The recursive resolver asks a root server and receives a referral to the TLD name servers',
      'A TLD server returns a referral to the four Route 53 name servers set at the registrar',
      'A Route 53 name server returns the A record and its TTL',
      'The recursive resolver caches the answer for the TTL and returns it to the phone'
    ], explain: `Resolution walks down the name from the right: root, then the TLD, then the domain's own authoritative servers. Each referral and the final answer are cached for their own TTLs, so the next lookup for any kiranaloop.example name skips the root and TLD steps, and a repeat of the same name within 60 seconds skips Route 53 too.` },
    { type: 'mcq', prompt: 'The storefront must work at the apex, kiranaloop.example, and the name must follow kl-alb as AWS replaces its nodes. Which record do you create?', options: [
      { text: 'A CNAME record for kiranaloop.example pointing at the load balancer\'s DNS name', correct: false, why: 'A CNAME cannot share a name with other records, and the apex always has NS and SOA records. Route 53 rejects it.' },
      { text: 'An A record holding the load balancer\'s current IP addresses', correct: false, why: 'Load balancer node addresses change as it scales and as nodes are replaced. The record would silently go stale.' },
      { text: 'Alias A and AAAA records for kiranaloop.example targeting kl-alb', correct: true, why: 'Alias records are allowed at the apex, Route 53 resolves the load balancer\'s current addresses at query time, queries to them are free, and Evaluate target health can feed failover.' },
      { text: 'An NS record delegating kiranaloop.example to the load balancer', correct: false, why: 'NS records delegate a zone to name servers. A load balancer is not a name server.' }
    ] }
  ],
  mistakes: [
    { mistake: `Deleting and re-creating a hosted zone, or creating a second zone by accident, and then editing records that nobody can see.`, fix: `Every new zone gets a new set of four name servers, while the registrar still delegates to the old ones. Compare the name servers from \`aws route53 get-hosted-zone\` with the NS list at the registrar (or \`dig NS kiranaloop.example\`), and either update the delegation or edit the zone that is actually delegated.` },
    { mistake: `Changing a record and lowering its TTL in the same step during a migration.`, fix: `Resolvers keep the copy they cached under the old TTL. Lower the TTL a full old-TTL period ahead (a day ahead for 86,400), change the record, verify it, keep the old endpoint serving for one more old TTL, then raise the TTL again.` },
    { mistake: `Pointing the apex at a load balancer with a CNAME, or by copying its IP addresses into an A record.`, fix: `A CNAME is not allowed at the apex, and load balancer addresses change. Use alias A (and AAAA) records: they work at the apex, follow the load balancer automatically and cost nothing to query.` },
    { mistake: `A failover primary with no health check, or with a health check that the endpoint's security group blocks.`, fix: `Without a health check (or Evaluate target health on an alias) the primary always counts as healthy, so failover never happens. A blocked check does the opposite and fails over a healthy primary. Attach a check that tests what users need, and allow the \`ROUTE53_HEALTHCHECKS\` ranges or use an alias with Evaluate target health.` },
    { mistake: `Expecting a Java service to follow a DNS failover within the record's TTL.`, fix: `The JVM caches lookups (30 seconds by default, \`networkaddress.cache.ttl\`), and pooled JDBC and HTTP connections stay on the old address until they close. Set a maximum connection lifetime (for example HikariCP's \`maxLifetime\`) and rehearse failover with the real client, not only with \`dig\`.` }
  ],
  production: `### Running DNS in production
- **Data plane and control plane.** Answering queries is Route 53's data plane, designed for very high availability (its service level agreement promises 100%). Creating and changing records and health checks is the control plane, which runs in us-east-1. Design failover so that health checks move traffic without anyone editing records during an incident, and keep record edits for planned changes. Module 13 adds Application Recovery Controller for switches you trigger by hand.
- **Cost.** {{price:route53.zone.month}} per hosted zone, {{price:route53.queries.million}} per million standard queries, nothing for alias queries to AWS resources, and the first 50 health checks of AWS endpoints free, then {{price:route53.healthcheck.month}} each. Checks of non-AWS endpoints and options such as HTTPS, string matching and the 10-second interval cost more; see the [Route 53 pricing page](https://aws.amazon.com/route53/pricing/). KiranaLoop's DNS bill is a few dollars a month; a badly planned TTL costs far more in outage time.
- **Security.** Protect the registrar account with MFA and a registrar lock: whoever controls the delegation controls the domain. Sign the public zone with DNSSEC when the TLD supports it (the signing key is a KMS key in us-east-1). Add CAA records so that only your certificate authority can issue certificates. Delete records when you delete what they point at: a forgotten CNAME to a deleted bucket or app lets someone else claim the name (subdomain takeover). Give each pipeline IAM permissions on its own hosted zone only.
- **Visibility.** Log public-zone queries to CloudWatch Logs (the log group must be in us-east-1), and use Resolver query logs inside VPCs ({{lesson:m03-l6}}).`,
  deeper: `### Anycast name servers
Each name server in a delegation set is announced from many Route 53 edge locations at once with {{term:anycast}}: one IP address, many places, and internet routing delivers each query to the nearest one. Spreading the four names over four TLDs protects against a problem in one TLD; anycast protects against a problem at one location.

### How Route 53 guesses where a user is
Latency, geolocation, geoproximity and IP-based routing need the user's location, but Route 53 only sees the recursive resolver. Resolvers that support EDNS Client Subnet pass on a shortened client address (for example a /24), which Route 53 uses instead. Store owners on a resolver that does not, and that sits in another city, are routed as if they lived there. Geolocation also needs a default record: a query from a location with no matching record and no default gets an empty answer.

### Chaining policies
Policies combine through alias records that point at other records in the same zone. A common multi-Region tree: latency records for ap-south-1 and ap-south-2 at the top, each an alias to a weighted or failover pair inside its Region, all with Evaluate target health. Route 53 walks the tree for every query and skips unhealthy branches. Lesson 4.4 builds this shape for KiranaLoop.

### Delegating subdomains
NS records in a zone can hand a subdomain to another zone: kiranaloop.example can delegate dev.kiranaloop.example to a hosted zone in the development account. Each team manages its own records, and a mistake in dev cannot touch production names. The same mechanism, in reverse, is why the registrar's NS records matter so much for the parent.`,
  interview: {
    answer: `I'd keep kiranaloop.example in a Route 53 public hosted zone delegated from the registrar, plus a private zone for internal names. User-facing names are alias records to AWS resources: they work at the apex, follow the load balancer's changing addresses and are free to query. For the orders API I'd use failover routing: the primary is an alias to kl-alb in Mumbai with Evaluate target health, the secondary points at the Hyderabad stack, and a health check tests the endpoint customers actually need. The worst-case switch is detection, 30 seconds times three failures, plus the 60-second TTL, plus client caches, so roughly three minutes. Before any planned move I lower TTLs a full old TTL ahead, because cached answers cannot be recalled.`,
    followups: [
      { q: 'Why not set every TTL to 5 seconds and stop worrying?', a: 'Every lookup then goes to Route 53, which adds latency on each cache miss and cost for non-alias records, and some resolvers and clients enforce their own minimum TTLs anyway, so the gain is smaller than it looks. I use about 60 seconds for names that may fail over, longer for stable ones, and lower TTLs ahead of planned changes.' },
      { q: 'Your 90/10 weighted canary received about half the traffic for a few minutes. Why?', a: 'Weighted routing splits DNS answers, not requests. One large ISP resolver drew the canary answer and gave it to all its users for the 60-second TTL. Over many resolvers and minutes it averages out, but for a precise per-request split I would use weighted target groups on the load balancer.' }
    ]
  },
  recall: {
    line: 'Resolver → root → TLD → Route 53; every answer is cached for its TTL; alias records for AWS targets and the apex; routing policies choose answers; health checks remove unhealthy ones.',
    cards: [
      { front: 'Why can kiranaloop.example (the apex) not be a CNAME?', back: 'The apex always holds NS and SOA records, and a CNAME cannot share its name with any other record. Use an alias A/AAAA record.' },
      { front: 'How do you prepare a record with a TTL of 86,400 for a migration?', back: 'Lower the TTL (for example to 60) at least 24 hours before, change the value, verify, keep the old endpoint for a day, then raise the TTL.' },
      { front: 'When does Route 53 consider an endpoint healthy?', back: 'When more than 18% of its health checkers report it healthy. Each checker needs the failure threshold (default 3) of consecutive failures, at 10- or 30-second intervals, to report it unhealthy.' },
      { front: 'What do private and public hosted zones with the same name give you?', back: 'Split-horizon DNS: VPCs associated with the private zone get its answers, the internet gets the public ones. A name missing from the private zone returns NXDOMAIN inside the VPC.' }
    ]
  },
  quick: [
    { id: 'm04-l1-q1', type: 'single', stem: 'Which record lets the zone apex kiranaloop.example send users to kl-alb?', options: [
      { text: 'An alias A record targeting kl-alb', correct: true, why: 'Alias records are allowed at the apex, follow the load balancer\'s changing addresses and are free to query.' },
      { text: 'A CNAME record to kl-alb\'s DNS name', correct: false, why: 'A CNAME cannot share its name with other records, and the apex always has NS and SOA records.' },
      { text: 'An A record with kl-alb\'s current IP addresses', correct: false, why: 'Load balancer node addresses change as AWS scales and replaces nodes.' },
      { text: 'An MX record pointing at kl-alb', correct: false, why: 'MX records name mail servers; browsers and apps never use them to find a web server.' }
    ] },
    { id: 'm04-l1-q2', type: 'short', stem: 'A record has a TTL of 3,600 seconds. You change its value at 10:00 without lowering the TTL first. By what time (hh:mm) has every resolver that honours TTLs picked up the new value?', accept: ['11:00', '11.00', '11:00 am', '11 am', 're:^11[:.]?00( ?am)?$'], explain: 'A resolver may have cached the old value at 09:59 and may keep it for 3,600 seconds, so until about 11:00. Client caches and connection pools can add a little more.' },
    { id: 'm04-l1-q3', type: 'multi', stem: 'Which statements about Route 53 health checks are true? (Choose all that apply.)', options: [
      { text: 'Endpoint checks run every 30 seconds, or every 10 seconds as fast checks.', correct: true, why: 'Those are the two request intervals you can choose.' },
      { text: 'An endpoint counts as healthy while more than 18% of the health checkers report it healthy.', correct: true, why: 'The threshold stops one isolated checker location from triggering a failover.' },
      { text: 'An HTTPS health check fails when the endpoint\'s certificate has expired.', correct: false, why: 'HTTPS health checks do not validate certificates. Monitor expiry separately; ACM renews its own certificates.' },
      { text: 'A failover primary with no health check and no alias evaluation is always treated as healthy.', correct: true, why: 'Route 53 has nothing to evaluate, so it never fails over to the secondary.' },
      { text: 'A failed health check deletes or rewrites the record it is attached to.', correct: false, why: 'Records never change. The health check only decides which existing records Route 53 includes in its answers.' }
    ] }
  ],
  refs: [
    { title: 'Choosing a routing policy (Route 53 Developer Guide)', url: 'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy.html' },
    { title: 'How Route 53 determines whether a health check is healthy', url: 'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/dns-failover-determining-health-of-endpoints.html' },
    { title: 'Choosing between alias and non-alias records', url: 'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/resource-record-sets-choosing-alias-non-alias.html' }
  ]
}]);
