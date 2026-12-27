/* Module 4 wrap: the inline cheat sheet (edge, DNS and load balancing decisions), module quiz, summary and references.
   Module 4 has no weekly review and no checkpoint. */
COURSE.extendModule('m04', {
  summary: `**DNS is a chain of caches.** A resolver asks the root, the TLD and then Route 53's name servers, and caches each answer for its TTL; nobody can recall a cached answer. Lower a TTL one full old-TTL period before a change and keep the old endpoint serving afterwards. Alias records put kl-alb or CloudFront at the apex, follow their changing addresses and are free to query.

**Routing policies choose the answer; health checks remove bad ones.** Weighted splits DNS answers, not requests; latency picks the closest Region; failover answers with the secondary only while the primary is unhealthy. Health checkers must get through your security groups, and users move only after detection, the TTL and client caches such as the JVM's 30 seconds.

**ALB for requests, NLB for connections.** An ALB listener evaluates rules in priority order and forwards to target groups whose health checks decide who gets traffic; if every target is unhealthy, it fails open. An NLB carries TCP, UDP and TLS with a static address per AZ and fronts PrivateLink services.

**TLS ends at the front door.** ACM public certificates cost nothing on integrated services and renew themselves while the validation CNAME stays; the ALB's certificate lives in its own Region, CloudFront's in us-east-1. Set \`ELBSecurityPolicy-TLS13-1-2-Res-PQ-2025-09\` explicitly, because the CLI, CloudFormation and CDK default still accepts TLS 1.0, and let port 80 only redirect.

**CloudFront caches by behaviour.** Ordered cache behaviours pick the origin and the cache policy, which sets the cache key and TTLs: key only on what changes the response, and give hashed assets a one-year TTL instead of invalidating. Origin access control keeps the storefront bucket private, \`/api/*\` reaches kl-alb uncached and only through CloudFront, and Lambda@Edge is for logic that needs the network; CloudFront Functions do the rest. Price Class 100 leaves India out.

**Global Accelerator when addresses must not change.** Two static anycast addresses carry any TCP or UDP traffic to the nearest healthy Region, and failover ignores traffic dials and needs no DNS change. Otherwise use CloudFront for HTTP and Route 53 failover as the cheapest switch.

**WAF filters requests; Shield absorbs floods.** A web ACL (a protection pack in the new console) attaches to CloudFront (created in us-east-1), ALBs and REST APIs, never to HTTP APIs or NLBs, so close every path around it. Start managed rule groups in Count and treat rate-based rules (60 to 600-second windows, limits from 10) as an approximate brake. Shield Standard is free; Shield Advanced costs {{price:shield.advanced.month}} a month with a 1-year commitment.`,
  references: [
    { title: 'What is Amazon Route 53? (Route 53 Developer Guide)', url: 'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/Welcome.html' },
    { title: 'What is an Application Load Balancer?', url: 'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html' },
    { title: 'What is Amazon CloudFront?', url: 'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html' },
    { title: 'How AWS WAF works', url: 'https://docs.aws.amazon.com/waf/latest/developerguide/how-aws-waf-works.html' },
    { title: 'AWS Best Practices for DDoS Resiliency (whitepaper)', url: 'https://docs.aws.amazon.com/whitepapers/latest/aws-best-practices-ddos-resiliency/welcome.html' }
  ],
  cheatsheet: {
    title: 'Edge, DNS and load balancing decisions',
    blocks: [
      { type: 'table', caption: 'Route 53: zones, records and TTLs', head: ['Item', 'Rule'], rows: [
        ['Public hosted zone', 'Answers the internet only once the registrar delegates to its four name servers (compare `dig NS kiranaloop.example` with `get-hosted-zone`); {{price:route53.zone.month}} a month, not prorated'],
        ['Private hosted zone', 'Answers only the VPCs associated with it (enableDnsSupport and enableDnsHostnames on). Same name as a public zone = split-horizon: a name missing from the private zone is NXDOMAIN inside the VPC'],
        ['Apex kiranaloop.example', 'Alias A and AAAA to kl-alb or the distribution. Never a CNAME (the apex holds NS and SOA), never copied load balancer IPs'],
        ['Alias record', 'Route 53 looks up the AWS target itself: free queries, the target\'s TTL (60 s for a load balancer), Evaluate target health for failover'],
        ['CNAME', 'Another name to look up; never at the apex; standard queries cost {{price:route53.queries.million}} per million'],
        ['CAA', '`0 issue "amazon.com"` or ACM cannot issue'],
        ['TTL', '60 s for names that may fail over, hours for stable ones; resolvers keep what they cached under the old TTL'],
        ['Migration', 'Lower the TTL one old-TTL period ahead, change, verify (`test-dns-answer`, dig), keep the old endpoint serving, then raise the TTL'],
        ['NXDOMAIN', 'Cached for up to 900 s (the SOA TTL): create a name before anyone looks it up'],
        ['Application caches', 'JVM `networkaddress.cache.ttl` 30 s; pooled connections stay on old addresses (set HikariCP `maxLifetime`)']
      ] },
      { type: 'table', caption: 'Route 53 routing policies', head: ['Policy', 'How Route 53 picks the answer', 'KiranaLoop use'], rows: [
        ['Simple', 'One record, all its values; no health checks', 'The apex alias to kl-alb'],
        ['Weighted', 'Weight ÷ total (weights 0–255) per DNS answer, not per request', 'A DNS canary; for an exact split use ALB weighted target groups'],
        ['Latency', 'The Region with the lowest latency from the resolver\'s network', 'An API in ap-south-1 and ap-southeast-1'],
        ['Failover', 'PRIMARY while healthy, otherwise SECONDARY', 'Orders API in Mumbai, recovery stack in Hyderabad'],
        ['Geolocation', 'Continent, country or state, plus a default record', 'A distributor portal that answers only for India'],
        ['Geoproximity', 'Distance to your resources, adjusted by a bias', 'Move some Hyderabad stores to Bengaluru during a sale'],
        ['IP-based', 'CIDR collections you upload', 'One mobile operator\'s ranges to a tuned endpoint'],
        ['Multivalue answer', 'Up to eight healthy records at random', 'A few servers, each with its own health check'],
        ['AZ-affinity', 'For VPC queries: the caller\'s AZ first, then wider', 'Keep app-to-cache traffic inside one AZ']
      ] },
      { type: 'table', caption: 'Route 53 health checks', head: ['Setting', 'Rule'], rows: [
        ['Interval and threshold', '30 s standard or 10 s fast; 3 consecutive failures per checker by default'],
        ['Healthy when', 'More than 18% of the health checkers report healthy'],
        ['HTTP or HTTPS pass', 'Connect within 4 s, then 2xx or 3xx within 2 s more; HTTPS checks do not validate the certificate'],
        ['Other kinds', 'Calculated (up to 255 child checks), CloudWatch alarm (for resources the internet cannot reach), private endpoint'],
        ['Must reach the endpoint', 'Allow the `ROUTE53_HEALTHCHECKS` ranges from ip-ranges.json, or use an alias with Evaluate target health'],
        ['No check attached', 'The record always counts as healthy, so failover never happens'],
        ['Time to move users', 'Interval × threshold (90 s by default) + TTL + client caches'],
        ['Cost', 'First 50 checks of AWS endpoints free, then {{price:route53.healthcheck.month}} each a month']
      ] },
      { type: 'table', caption: 'Which load balancer', head: ['', 'Application Load Balancer', 'Network Load Balancer', 'Gateway Load Balancer'], rows: [
        ['Works at', 'Layer 7: HTTP, HTTPS, HTTP/2, gRPC, WebSockets', 'Layer 4: TCP, UDP, TLS', 'Layer 3: IP packets wrapped in GENEVE (UDP 6081)'],
        ['Routes by', 'Host, path, headers, method, query string, source IP', 'Protocol and port', 'Flow'],
        ['Addresses', 'A DNS name whose node IPs change: point an alias at it', 'One static IP per AZ, or your Elastic IPs', 'Gateway Load Balancer endpoints in route tables'],
        ['Targets', 'Instances, IPs, one Lambda function', 'Instances, IPs, an ALB', 'Appliance instances or IPs'],
        ['TLS', 'Terminates HTTPS with ACM certificates', 'TLS listener terminates; TCP on 443 passes through', 'Not touched'],
        ['Security groups and WAF', 'Security groups and a Regional web ACL', 'Security group only if attached at creation; no WAF', 'Neither'],
        ['Choose for', 'Web apps and APIs (kl-alb)', 'Fixed IPs for partners, non-HTTP protocols, client IP visible to targets, PrivateLink services', 'Third-party firewall fleets'],
        ['Price (ap-south-1)', '{{price:elb.alb.hour}} an hour + {{price:elb.alb.lcu.hour}} per LCU-hour + {{price:vpc.ipv4.hour}} per public IPv4 per AZ', '{{price:elb.nlb.hour}} an hour + {{price:elb.nlb.lcu.hour}} per NLCU-hour + public IPv4', 'Per hour + GLCUs (pricing page)']
      ] },
      { type: 'table', caption: 'ALB listeners, rules and target groups', head: ['Item', 'Rule'], rows: [
        ['Listener', 'Protocol + port + default action. HTTP:80 has one action: a 301 to HTTPS:443 that keeps host, path and query'],
        ['Rules', 'Lowest priority number first; the first rule whose conditions all match wins, even if a later one is more specific; 100 rules per listener by default'],
        ['Path patterns', 'Case-sensitive: `/api/*` matches `/api/orders/ORD-2026-000187`, not `/API/products` or `/api`'],
        ['Actions', 'forward (weighted target groups give an exact per-request canary), redirect, fixed-response, authenticate (Cognito or OIDC)'],
        ['Health check defaults', 'GET `/` every 30 s, 5 s timeout, 5 successes to healthy, 2 failures to unhealthy, only 200 succeeds: set a shallow `/health`'],
        ['Reason codes', '`Target.Timeout`: security group, NACL or app listening on 127.0.0.1. `Target.ResponseCodeMismatch`: redirect, 401 or 404 on the health path'],
        ['All targets unhealthy', 'Fails open: requests go to all of them'],
        ['Deregistration delay', '300 s by default; shorten it for fast APIs'],
        ['Stickiness', 'Off for stateless services; duration-based (AWSALB cookie, 1 s to 7 days) or an application cookie'],
        ['Behind the ALB', '`X-Forwarded-For`, `X-Forwarded-Proto`, `X-Forwarded-Port`; Spring Boot `server.forward-headers-strategy=framework`'],
        ['Targets\' security group', 'Allow only kl-alb-sg on the app and health check ports ({{lesson:m03-l3}})']
      ] },
      { type: 'table', caption: 'TLS and ACM certificates', head: ['Question', 'Answer'], rows: [
        ['Which certificate?', 'ACM public certificate: no charge with ALB, CloudFront or API Gateway; the private key never leaves AWS; valid 198 days and renewed automatically from 45 days before expiry, while it is in use and the validation CNAME stays'],
        ['Validation', 'DNS: a CNAME in the public zone, left in place for every renewal. Email needs a person each time; HTTP validation exists only for CloudFront certificates'],
        ['Which Region?', 'ALB: its own Region (ap-south-1). CloudFront: us-east-1'],
        ['Wildcard', '`*.kiranaloop.example` covers one label: request the apex too, and add deeper names as extra SANs'],
        ['Stuck in Pending validation', 'CNAME in a private or undelegated zone, the domain typed twice, or a CAA record that does not allow amazon.com'],
        ['Many host names', 'Several certificates on one listener, chosen by SNI from the ClientHello'],
        ['Security policy', 'Set `ELBSecurityPolicy-TLS13-1-2-Res-PQ-2025-09` (TLS 1.3 and 1.2, hybrid post-quantum key exchange). The CLI, CloudFormation and CDK default is `ELBSecurityPolicy-2016-08`, which accepts TLS 1.0'],
        ['Tightening', '`ELBSecurityPolicy-TLS13-1-3-2021-06` refuses TLS 1.2 clients: count them in the access logs\' `ssl_protocol` first; enforce policies with the `elasticloadbalancing:SecurityPolicy` condition key'],
        ['Encrypt to the targets?', 'An HTTPS target group when policy demands it; the ALB accepts any certificate on the targets']
      ] },
      { type: 'table', caption: 'KiranaLoop\'s distribution', head: ['Behaviour (in order)', 'Origin', 'Policies', 'Why'], rows: [
        ['`/api/*`', 'kl-alb (VPC origin, or origin-facing prefix list + secret header)', 'CachingDisabled + AllViewerExceptHostHeader', 'Stock and prices change per request'],
        ['`/invoices/*`', 'S3 with OAC', 'Trusted key group (signed URLs)', 'Private files per store'],
        ['`/assets/*`', 'S3 with OAC', 'CachingOptimized', 'Hashed names: `max-age=31536000, immutable`'],
        ['Default `*`', 'S3 with OAC', 'CachingOptimized', 'index.html uploaded with a short max-age']
      ] },
      { type: 'table', caption: 'CloudFront rules', head: ['Topic', 'Rule'], rows: [
        ['Private S3 origin', 'REST endpoint + OAC; the bucket policy allows `s3:GetObject` to `cloudfront.amazonaws.com` when `AWS:SourceArn` is the distribution; Block Public Access stays on; SSE-KMS needs the same principal in the key policy. No OAI, no website endpoint'],
        ['ALB origin', 'HTTPS to a name with its own certificate (origin-api.kiranaloop.example, ACM in ap-south-1); no path around CloudFront and its WAF'],
        ['Matching', 'Behaviours in order, first match wins, default `*` last; patterns are case-sensitive'],
        ['Cache key', 'Domain + path by default; add only what changes the response (`city`), never the `Authorization` header or session cookies; send other values with an origin request policy'],
        ['TTLs', '`max-age` or `s-maxage` clamped between the minimum and maximum TTL; no header = default TTL; `no-cache` honoured only with a minimum TTL of 0. CachingOptimized: 1 s, 1 day, 1 year'],
        ['Invalidations', 'First 1,000 paths a month free, a wildcard counts as one; prefer hashed file names'],
        ['Signed URLs or cookies', 'A URL for one file, cookies for many; a key group of public keys (5 by default); an S3 presigned URL is different and skips the cache'],
        ['Certificates', 'Alternate domain names need an ACM certificate in us-east-1'],
        ['Price classes', 'All (default), 200 (includes India), 100 (no India: Pune would be served from abroad)'],
        ['Pay-as-you-go, India edge', '{{price:cloudfront.india.gb}} per GB + {{price:cloudfront.india.https.10k}} per 10,000 HTTPS requests; no data transfer charge from AWS origins to CloudFront; an always-free allowance'],
        ['Flat-rate plans', 'Free, Pro, Business, Premium: one distribution, one monthly price including WAF, DDoS protection, Route 53 DNS and a certificate, no overage; needs a web ACL; no OAI, real-time logs, continuous deployment or Shield Advanced ([pricing](https://aws.amazon.com/cloudfront/pricing/))']
      ] },
      { type: 'table', caption: 'CloudFront Functions or Lambda@Edge', head: ['', 'CloudFront Functions', 'Lambda@Edge'], rows: [
        ['Events', 'Viewer request, viewer response', 'Viewer and origin, request and response'],
        ['Runtime', 'JavaScript (ECMAScript 5.1 compliant; runtime 2.0)', 'Node.js or Python; created in us-east-1 and replicated'],
        ['Limits', 'Sub-millisecond, 2 MB memory, 10 KB code', 'Up to 30 s; 128 MB (viewer) to 10,240 MB (origin); 50 MB compressed package'],
        ['Network and body', 'At most one call, to an origin of the same distribution; no body', 'Any call, the AWS SDK included; the body; a file system'],
        ['Scale', 'Millions of requests per second', '10,000 requests per second per Region'],
        ['Use for', 'Normalising the cache key, redirects, rewrites, headers, token checks', 'Calling other services, rendering pages, resizing images']
      ] },
      { type: 'table', caption: 'Multi-Region entry points', head: ['Need', 'Choose', 'Remember'], rows: [
        ['Cacheable website or HTTP API, TLS close to users', 'CloudFront', 'Caches; TLS and WAF at the edge; origin groups retry GET and HEAD on a second origin; per GB and per request'],
        ['Fixed IPs to allow-list, TCP or UDP, Regional failover with no DNS wait', 'Global Accelerator', 'No cache; TLS ends at your endpoint; WAF on the ALB endpoints; fixed hourly fee plus a per-GB premium'],
        ['Cheapest multi-Region switch, a few minutes acceptable', 'Route 53 failover or latency records', 'Health checks, then TTLs, resolver caches and client caches'],
        ['Exact per-request split inside one Region', 'ALB weighted target groups', 'DNS weights split answers, not requests']
      ] },
      { type: 'table', caption: 'Global Accelerator in practice', head: ['Item', 'Rule'], rows: [
        ['Structure', 'Listener (TCP or UDP, port range, client affinity) → endpoint group per Region with a traffic dial (0–100%) → endpoints (ALB, NLB, EC2 instance, Elastic IP), each with a weight (0–255, default 128)'],
        ['Addresses', 'Two static anycast IPv4 addresses (four with dual-stack); disabling keeps them, deleting loses them'],
        ['Failover', 'A group with no healthy endpoint of weight above 0 hands new connections to the next nearest healthy group, ignoring dials; with nothing healthy in the three nearest groups it fails open. Take a Region out with weights of 0'],
        ['Open connections', 'Stay on their endpoint until they close or go idle (340 s TCP, 30 s UDP)'],
        ['Client IP preservation', 'On for ALB endpoints, so WAF rules and access logs see users; then allow their addresses in the ALB\'s security group'],
        ['API Region', 'us-west-2 for every CLI call, wherever the endpoints are'],
        ['Cost', '{{price:ga.accelerator.hour}} an hour ({{cost:ga.accelerator.hour * 730}} a month) plus a per-GB data transfer premium']
      ] },
      { type: 'table', caption: 'AWS WAF', head: ['Topic', 'Rule'], rows: [
        ['Attach directly', 'CloudFront (web ACL created in us-east-1, scope CLOUDFRONT); ALB, API Gateway REST API stage, AppSync, Cognito user pool, App Runner, Verified Access, Amplify (scope REGIONAL, same Region)'],
        ['Cannot attach', 'API Gateway HTTP API, NLB, Gateway Load Balancer, EC2, Elastic IP, Global Accelerator: put CloudFront or an ALB with a web ACL in front, and close the path around it'],
        ['Names', 'The new console says protection pack; the API, CLI and CloudFormation say web ACL'],
        ['Evaluation', 'Rules by priority, lowest first; Allow and Block stop; Count records and carries on; CAPTCHA and Challenge; default action Allow for a public site'],
        ['Managed rule groups', 'Core rule set 700 WCUs (SizeRestrictions_BODY blocks bodies over 8 KB), known bad inputs 200, IP reputation 25; Bot Control and fraud groups cost extra. Add in Count, read sampled requests, then enforce'],
        ['Capacity', 'Up to 1,500 WCUs in the base price (2,500 from 1 February 2027); a simple rate-based rule uses 2'],
        ['Rate-based rule', 'Window 60, 120, 300 or 600 s (300 by default); limit at least 10; key: IP, forwarded IP, custom keys or all requests (with a scope-down); any action except Allow; estimated, acts within about 30 s; editing resets counts'],
        ['Rate rule traps', 'Carrier-grade NAT puts many stores on one IP; a rule on kl-alb behind CloudFront sees CloudFront\'s addresses (use the CloudFront web ACL or the forwarded IP)'],
        ['Watch', 'CloudWatch `AWS/WAFV2` `BlockedRequests` and `AllowedRequests` (dimensions WebACL and Rule), sampled requests, logs'],
        ['Cost', '{{price:waf.webacl.month}} per web ACL a month + {{price:waf.rule.month}} per rule or rule group a month + {{price:waf.requests.million}} per million requests, prorated by the hour, until 31 January 2027. From 1 February 2027: {{price:waf.protected.resource.hour}} (any resource associated with a web ACL) + the same request price; web ACLs and rules free']
      ] },
      { type: 'table', caption: 'AWS Shield', head: ['', 'Shield Standard', 'Shield Advanced'], rows: [
        ['Price', 'Included for every AWS customer; nothing to enable', '{{price:shield.advanced.month}} a month for the organisation, 1-year commitment, plus data transfer out for protected resources'],
        ['Protects', 'Common layer 3 and 4 attacks (SYN floods, UDP reflection), strongest at CloudFront, Route 53 and Global Accelerator', 'Resources you name: distributions, hosted zones, accelerators, load balancers, Elastic IPs'],
        ['Layer 7', 'Not included: use WAF', 'Automatic mitigation through a 150-WCU rule group in your web ACL'],
        ['People and money', 'None', 'Shield Response Team 24/7, DDoS cost protection, standard WAF fees for protected resources (up to 1,500 WCUs and 50 billion requests a month)'],
        ['Buy it when', 'Always on', 'Downtime or attack-driven scaling would cost more than the subscription; a distribution with it cannot use a flat-rate plan']
      ] },
      { type: 'callout', kind: 'cost', md: 'Anchors for one month (730 hours): kl-alb with two public IPv4 addresses {{cost:(elb.alb.hour + 2 * vpc.ipv4.hour) * 730}} before LCUs; one accelerator {{cost:ga.accelerator.hour * 730}} before the per-GB premium; kl-edge-acl with four rules and 30 million requests {{cost:waf.webacl.month + waf.rule.month * 4 + waf.requests.million * 30}} (from 1 February 2027, on one distribution, {{cost:waf.protected.resource.hour * 730 + waf.requests.million * 30}}); 2,000 GB and 50 million HTTPS requests from India edge locations {{cost:cloudfront.india.gb * 2000 + cloudfront.india.https.10k * 5000}} before the always-free allowance. The hourly items keep charging when a lab is forgotten.' },
      '### Commands',
      { type: 'code', lang: 'bash', illustrative: 'a command reference with placeholder variables such as $ZONE_ID and $TG_ARN, not a runnable script', code: `# DNS: what the world sees, and what Route 53 answers
dig +noall +answer www.kiranaloop.example
dig NS kiranaloop.example +short
aws route53 test-dns-answer --hosted-zone-id $ZONE_ID --record-name orders.kiranaloop.example --record-type A
aws route53 get-health-check-status --health-check-id $HC_ID --query 'HealthCheckObservations[].[Region,StatusReport.Status]' --output text
aws route53 change-resource-record-sets --hosted-zone-id $ZONE_ID --change-batch '{"Changes":[{"Action":"UPSERT","ResourceRecordSet":{"Name":"partners.kiranaloop.example","Type":"A","TTL":60,"ResourceRecords":[{"Value":"203.0.113.10"}]}}]}'

# Load balancer and certificate: who is healthy, which policy, is the certificate issued?
aws elbv2 describe-target-health --target-group-arn $TG_ARN --query 'TargetHealthDescriptions[].[Target.Id,TargetHealth.State,TargetHealth.Reason]' --output table
aws elbv2 describe-listeners --load-balancer-arn $ALB_ARN --query 'Listeners[].[Port,Protocol,SslPolicy]' --output table
aws acm describe-certificate --certificate-arn $CERT_ARN --query 'Certificate.[Status,DomainValidationOptions[0].ResourceRecord]'

# CloudFront: hit or miss, and an emergency invalidation
curl -sI https://$CF_DOMAIN/index.html | grep -iE '^(x-cache|age|cache-control):'
aws cloudfront create-invalidation --distribution-id $DIST_ID --paths "/index.html"

# WAF for CloudFront lives in us-east-1; the Global Accelerator API in us-west-2
aws wafv2 list-web-acls --scope CLOUDFRONT --region us-east-1 --query 'WebACLs[].[Name,Id]' --output text
aws wafv2 get-sampled-requests --web-acl-arn $ACL_ARN --rule-metric-name kl-rate-per-ip --scope CLOUDFRONT --time-window StartTime=$START,EndTime=$END --max-items 20 --region us-east-1
aws cloudwatch get-metric-statistics --region us-east-1 --namespace AWS/WAFV2 --metric-name BlockedRequests --dimensions Name=WebACL,Value=kl-edge-acl Name=Rule,Value=kl-rate-per-ip --start-time $START --end-time $END --period 60 --statistics Sum
aws globalaccelerator list-accelerators --region us-west-2 --query 'Accelerators[].[Name,Status,IpSets[0].IpAddresses]'` }
    ]
  },
  quiz: [
    { id: 'm04-q01', type: 'match', difficulty: 1, lesson: 'm04-l1', stem: 'Match each KiranaLoop requirement to the Route 53 routing policy that meets it.', pairs: [
      { left: 'Send about 5% of the answers for catalogue.kiranaloop.example to a new build', right: 'Weighted' },
      { left: 'Answer with the Hyderabad stack only while the Mumbai health check fails', right: 'Failover' },
      { left: 'Give each resolver the Region with the lowest measured latency from its network', right: 'Latency' },
      { left: 'Show stores in India the Indian portal and send queries from every other country to a default record', right: 'Geolocation' },
      { left: 'Grow the Bengaluru stack\'s share of nearby stores during a sale by raising its bias', right: 'Geoproximity' }
    ], explain: 'Weighted splits DNS answers by weight ÷ total, so one busy resolver can tilt a canary; ALB weighted target groups give an exact per-request split. Failover is active-passive and needs a health check (or Evaluate target health). Latency is measured from the resolver\'s network, geolocation uses fixed places plus a default record, and geoproximity uses distance adjusted by a bias.' },
    { id: 'm04-q02', type: 'order', difficulty: 2, lesson: 'm04-l1', stem: 'partners.kiranaloop.example is an A record with a TTL of 86,400 seconds for a distributor gateway on 203.0.113.10. It must move to a new server on 203.0.113.20 so that no store keeps using the old address for up to a day afterwards. Put the steps in order.', items: [
      'Lower the record\'s TTL to 60 seconds',
      'Wait at least 24 hours, until no resolver can still hold a copy cached under the old TTL',
      'Change the A record to 203.0.113.20',
      'Check the answer with test-dns-answer and from a few outside networks',
      'Keep 203.0.113.10 serving while its traffic drains, then raise the TTL again'
    ], explain: 'The TTL that matters is the one resolvers have already cached, so a lower TTL helps only after a full old-TTL period (24 hours here). Changing the value and the TTL in one step leaves some resolvers on the old address until tomorrow. The old server stays up because some resolvers and clients hold answers a little longer (the JVM caches lookups for 30 seconds, connection pools for as long as their connections live); raise the TTL only once the move is stable.' },
    { id: 'm04-q03', type: 'single', difficulty: 2, lesson: 'm04-l1', stem: 'uploads.kiranaloop.example uses failover routing. The primary is an A record for the Mumbai upload server, with a Route 53 HTTPS health check on /health; the secondary is the Hyderabad server. After a security review limited the Mumbai server\'s security group to the distributors\' address ranges, Route 53 answers every query with Hyderabad, although distributors can still reach the Mumbai server directly. What is the most likely cause?', options: [
      { text: 'Route 53\'s health checkers can no longer reach /health, so the primary counts as unhealthy; allow the ROUTE53_HEALTHCHECKS ranges on the health check port', correct: true, why: 'Health checkers connect from AWS\'s published address ranges. When a security group blocks them, Route 53 fails over a primary that is serving perfectly well.' },
      { text: 'The record\'s 60-second TTL is too short for failover routing', correct: false, why: 'A TTL only decides how long answers are cached. It cannot make Route 53 choose the secondary.' },
      { text: 'Failover routing sends a share of the answers to the secondary to keep it warm', correct: false, why: 'Failover is active-passive: the secondary is answered only while the primary is unhealthy. Sharing answers is what weighted routing does.' },
      { text: 'HTTPS health checks fail because the server\'s certificate was not issued by ACM', correct: false, why: 'Route 53 HTTPS health checks do not validate the certificate at all.' }
    ] },
    { id: 'm04-q04', type: 'single', difficulty: 2, lesson: 'm04-l2', stem: 'After a release, every target in kl-catalogue-tg shows `unhealthy` with the reason `Target.ResponseCodeMismatch`. The health check still uses the default path `/`, which the new release redirects to `/login` with a 302. Stores are still being served. What is going on, and what is the fix?', options: [
      { text: 'With every target unhealthy, kl-alb fails open and keeps sending requests to all of them; point the health check at a shallow /health path that returns 200', correct: true, why: 'Only 200 counts as success by default, so the redirect fails every check. An ALB whose targets are all unhealthy routes to all of them rather than to none, which hides the problem until one target really breaks.' },
      { text: 'kl-app-sg blocks the health checks; allow kl-alb-sg on the health check port', correct: false, why: 'A blocked check times out (`Target.Timeout`). ResponseCodeMismatch means the check reached the app and got the wrong status code.' },
      { text: 'Turn on stickiness so that each store stays on a target that still works', correct: false, why: 'Stickiness pins clients to targets; it does not change how health is judged.' },
      { text: 'Raise the unhealthy threshold from 2 to 10 so that the targets recover', correct: false, why: 'Every check still gets a 302, so a higher threshold only delays the same result.' }
    ] },
    { id: 'm04-q05', type: 'multi', difficulty: 2, lesson: 'm04-l2', stem: 'Which statements about certificates and TLS on kl-alb in ap-south-1 are true? (Choose all that apply.)', options: [
      { text: 'Its DNS-validated ACM certificate renews by itself while it is in use and the validation CNAME stays in the public hosted zone.', correct: true, why: 'ACM checks the same CNAME at every renewal, so deleting the record breaks renewal.' },
      { text: 'One HTTPS listener can hold certificates for several host names and pick one per connection from the name the client sends (SNI).', correct: true, why: 'The host name arrives in the ClientHello, before any HTTP, and the listener matches it against its certificate list.' },
      { text: 'The HTTP:80 listener needs no certificate, and its only action should be a 301 redirect to HTTPS:443.', correct: true, why: 'Port 80 never serves content. The redirect keeps the host, path and query.' },
      { text: 'A certificate for *.kiranaloop.example also covers kiranaloop.example.', correct: false, why: 'A wildcard covers exactly one label below the domain, never the apex itself. Request both names in one certificate.' },
      { text: 'kl-alb can use the certificate in us-east-1 that the CloudFront distribution uses.', correct: false, why: 'A load balancer uses certificates from its own Region (ap-south-1). Only CloudFront uses us-east-1.' }
    ] },
    { id: 'm04-q06', type: 'short', difficulty: 1, lesson: 'm04-l2', stem: 'The catalogue service behind kl-alb builds `http://` links in its JSON, because TLS ends at the load balancer and the app receives plain HTTP. Which request header, added by the ALB, tells the app that the store used HTTPS?', accept: ['X-Forwarded-Proto', 're:^(the )?x-forwarded-proto( header)?$'], explain: 'The ALB adds `X-Forwarded-Proto` (http or https), `X-Forwarded-Port` and `X-Forwarded-For` (the client\'s address). In Spring Boot, `server.forward-headers-strategy=framework` makes the app trust them; keep the HTTP to HTTPS redirect on the load balancer, not in the app.' },
    { id: 'm04-q07', type: 'match', difficulty: 2, lesson: 'm04-l3', stem: 'The storefront distribution has four cache behaviours: `/api/*` to kl-alb with CachingDisabled, `/invoices/*` restricted to a trusted key group, `/assets/*` with CachingOptimized for hashed file names, and the default `*` for pages. Match each request to what happens to it.', pairs: [
      { left: '`GET /api/catalogue?city=pune`', right: 'Never cached; sent to kl-alb with the viewer\'s query strings, cookies and headers except Host' },
      { left: '`GET /invoices/ORD-2026-000187.pdf`', right: 'Served only if the URL carries a valid, unexpired CloudFront signature' },
      { left: '`GET /assets/app.3f9c2b.js`', right: 'Cached for up to a year; the next release uses a new file name' },
      { left: '`GET /index.html`', right: 'Cached for its short max-age, so a release shows within minutes' }
    ], explain: 'CloudFront takes the first behaviour whose pattern matches, and the default comes last. The API gets what it needs through an origin request policy without any of it entering the cache key; invoices are checked against a signature at the edge; hashed asset names make long TTLs safe, and only index.html, which names the new files, needs a short lifetime.' },
    { id: 'm04-q08', type: 'single', difficulty: 3, lesson: 'm04-l3', stem: 'kl-storefront-a1b2c3 now encrypts its objects with SSE-KMS under a customer managed key. The distribution\'s origin access control and the bucket policy (s3:GetObject for cloudfront.amazonaws.com when AWS:SourceArn is the distribution\'s ARN) are unchanged, yet CloudFront returns 403 for every object. What is missing?', options: [
      { text: 'A statement in the KMS key policy that lets cloudfront.amazonaws.com use kms:Decrypt, with the same AWS:SourceArn condition', correct: true, why: 'OAC supports SSE-KMS, but S3 can decrypt on CloudFront\'s behalf only if the key policy allows the CloudFront service principal for this distribution.' },
      { text: 'Switch the origin back to an origin access identity (OAI)', correct: false, why: 'OAI cannot read SSE-KMS objects at all, which is one reason OAC replaced it.' },
      { text: 'Turn off S3 Block Public Access so that CloudFront can read the objects', correct: false, why: 'OAC requests are signed and authorised by the bucket policy. Making the bucket public exposes it and still leaves the key unusable.' },
      { text: 'Invalidate /* so that CloudFront fetches the re-encrypted objects', correct: false, why: 'The 403 comes from the origin on every miss; an invalidation only causes more misses.' }
    ] },
    { id: 'm04-q09', type: 'single', difficulty: 2, lesson: 'm04-l3', stem: 'KiranaLoop plans four pieces of edge logic for the storefront distribution. Which one needs Lambda@Edge rather than a CloudFront Function?', options: [
      { text: 'On each origin request, read the store\'s price tier from a DynamoDB table with the AWS SDK and choose the origin from the answer', correct: true, why: 'CloudFront Functions run only on viewer events and cannot call AWS services; Lambda@Edge runs on origin events and can make any network call.' },
      { text: 'Lower-case the city query parameter on every viewer request so that PUNE and pune share one cached copy', correct: false, why: 'A few lines of string handling on a viewer request is what CloudFront Functions are built for, at a fraction of the cost.' },
      { text: 'Add Strict-Transport-Security and other security headers to every viewer response', correct: false, why: 'Header changes on viewer responses suit a CloudFront Function or a managed response headers policy.' },
      { text: 'Check a signed token in the viewer request and return 403 when it has expired', correct: false, why: 'Checking a token needs only the request itself, which a CloudFront Function handles in under a millisecond.' }
    ] },
    { id: 'm04-q10', type: 'short', difficulty: 2, lesson: 'm04-l4', stem: 'Since kl-alb was put behind the accelerator kl-orders-ga, its access logs and the rate-based rule in its Regional web ACL see only a handful of Global Accelerator addresses instead of the distributors\' own. Which endpoint setting fixes this? Answer in three or four words.', accept: ['client IP preservation', 'client IP address preservation', 're:^(enable |turn on )?(the )?client ip( address)? preservation( on)?$', 're:^preserve (the )?client ip( address(es)?)?$'], explain: 'With client IP preservation on an ALB endpoint, the ALB sees each user\'s real address, which its WAF rules and access logs need; its security group must then allow the clients\' addresses. Without it, all traffic seems to come from a few Global Accelerator addresses, so a per-IP rate rule blocks many distributors at once.' },
    { id: 'm04-q11', type: 'multi', difficulty: 3, lesson: 'm04-l4', stem: 'KiranaLoop compares Route 53 failover records with Global Accelerator for orders.kiranaloop.example across ap-south-1 and ap-south-2. Assume both detect a Mumbai outage equally fast. Why can some store apps keep failing for minutes with Route 53, but not with Global Accelerator? (Choose all that apply.)', options: [
      { text: 'Resolvers keep handing out the cached Mumbai answer until its TTL runs out.', correct: true, why: 'DNS failover changes the answer, and copies already cached live on for up to the TTL.' },
      { text: 'The Java apps cache lookups (30 seconds by default) and keep pooled connections open to the old address.', correct: true, why: 'networkaddress.cache.ttl and connection pools add their own delay on top of the TTL; a maximum connection lifetime limits it.' },
      { text: 'Some resolvers and clients ignore short TTLs and keep answers longer.', correct: true, why: 'With Global Accelerator the two addresses never change, so there is nothing to look up again.' },
      { text: 'Route 53 health checks run only once every five minutes.', correct: false, why: 'Endpoint checks run every 30 seconds, or every 10 seconds as fast checks.' },
      { text: 'Global Accelerator moves the DNS name to a second pair of addresses for the standby Region.', correct: false, why: 'One pair of static anycast addresses fronts every Region; failover happens behind them, with no DNS change.' }
    ] },
    { id: 'm04-q12', type: 'single', difficulty: 3, lesson: 'm04-l5', stem: 'kl-edge-acl has a rate-based rule that blocks any IP address sending more than 300 requests in 300 seconds. On Monday morning, dozens of stores in one Hyderabad market are blocked together: their mobile operator puts all their phones behind one carrier-grade NAT address. Which change keeps the flood brake without blocking honest stores?', options: [
      { text: 'Aggregate on a custom key, such as the store app\'s API key header combined with the IP, with a scope-down to /api/*, and set the limit from measured traffic', correct: true, why: 'Custom aggregation keys count per customer instead of per shared address, so one busy market no longer looks like one attacker.' },
      { text: 'Change the rule\'s action to Count', correct: false, why: 'Count blocks nobody, which removes the flood brake instead of fixing what it counts.' },
      { text: 'Add the operator\'s NAT address to an IP set that the web ACL always allows', correct: false, why: 'An Allow match ends evaluation, so every request from that address, attacks included, would skip the managed rules and the rate rule.' },
      { text: 'Subscribe to Shield Advanced', correct: false, why: 'Shield Advanced adds DDoS response, cost protection and covered WAF fees; it does not change how a rate rule counts requests.' }
    ] },
    { id: 'm04-q13', type: 'order', difficulty: 2, lesson: 'm04-l5', stem: 'A store owner in Pune opens `https://www.kiranaloop.example/api/catalogue?city=pune` in the KiranaLoop web app. Put what happens in order.', items: [
      'Route 53 answers the resolver with CloudFront edge addresses for www.kiranaloop.example (an alias record)',
      'The phone completes a TLS handshake with a nearby edge location, which presents the certificate from ACM in us-east-1',
      'AWS WAF evaluates the decrypted request against kl-edge-acl\'s rules, lowest priority number first',
      'The /api/* cache behaviour matches, and with CachingDisabled CloudFront forwards the request to kl-alb',
      'kl-alb\'s HTTPS:443 listener rule for /api/* forwards the request to kl-catalogue-tg',
      'A healthy catalogue target answers, and the response returns to the phone through the same edge'
    ], explain: 'DNS comes first, then TLS, because WAF can inspect only the decrypted request. WAF decides before CloudFront serves from cache or contacts an origin, so a blocked request never reaches kl-alb. The cache behaviour picks the origin, and the ALB\'s own listener rules then pick the target group.' }
  ]
});
