/* Portfolio projects P1–P3 (brief A9, the Projects row of B2, contract section 11). Task projects.
   Each project is built from what the labs make the learner build: milestones come from the labs' Done criteria
   and steps, acceptance criteria are A9's (adjusted only where a lab verified a different number) with the script
   or command that proves each one, and the rubric says what the evidence looks like at each level.
   Prices only through tokens; the learner's own numbers are fill-ins in square brackets ([N], [X], [Y], [Z]).
   ADRs are linked at #/reference/adrs?id=adr-NNN (src/content/p-adrs.js). Sources: research/modules/projects.md. */

// The Module 5 tier at steady state (two instances): kl-alb, its two public IPv4 addresses, three interface
// endpoints, two t4g.small with 8 GB gp3 each, detailed monitoring (seven metrics per instance) and three alarms.
const P1_TIER_HOUR = 'elb.alb.hour + elb.alb.lcu.hour * 0.05 + vpc.ipv4.hour * 2 + vpc.endpoint.interface.hour * 3 + ec2.t4g.small.hour * 2 + ebs.gp3.gbmonth * 16 / 730 + cloudwatch.metric.month * 14 / 730 + cloudwatch.alarm.month * 3 / 730';

COURSE.addProject({
  id: 'p1',
  title: 'KiranaLoop Storefront',
  modules: ['m03', 'm04', 'm05'],
  problem: `KiranaLoop needs a highly available web tier for its B2B ordering platform, which about 20,000 neighbourhood kirana stores in Pune, Hyderabad and Bengaluru use every day. Store owners open the storefront and the catalogue API from phones on mobile networks, and a festival sale multiplies the traffic. The tier runs in Mumbai (\`ap-south-1\`), survives the loss of an instance or an Availability Zone, accepts traffic only through CloudFront and the load balancer, keeps answering while a new version rolls out, and costs a number you have measured per hour.`,
  features: [
    `**A custom two-AZ VPC.** \`kl-vpc\` (\`10.20.0.0/16\`) in \`ap-south-1a\` and \`ap-south-1b\` with public subnets \`10.20.0.0/24\` and \`10.20.1.0/24\`, private application subnets \`10.20.10.0/24\` and \`10.20.11.0/24\`, and isolated data subnets \`10.20.20.0/24\` and \`10.20.21.0/24\`. Only the public route table has a route to the internet gateway ({{lesson:m03-l1}}, {{lesson:m03-l2}}).`,
    `**Security groups that reference each other.** \`kl-alb-sg\` admits 443 and 80 from the internet, \`kl-app-sg\` admits 8080 from \`kl-alb-sg\` only, and \`kl-db-sg\` admits 5432 from \`kl-app-sg\` only. The two inner rules are group references, never CIDR ranges, so they keep working when addresses change ({{lesson:m03-l3}}).`,
    `**A gateway endpoint for S3 instead of NAT.** The application route tables send S3 traffic to a {{term:gateway endpoint}}, so instances install Amazon Corretto 25 and download the JAR with no NAT gateway; interface endpoints carry the Systems Manager and Auto Scaling calls. No instance has a public IPv4 address ({{lesson:m03-l4}}, {{lesson:m03-l5}}; decision: [ADR 002](#/reference/adrs?id=adr-002)).`,
    `**A static storefront on S3 and CloudFront with origin access control.** The page sits in the private bucket \`kl-storefront-<suffix>\` with Block Public Access on; CloudFront reads it through the {{term:origin access control}} \`kl-storefront-oac\`, and the bucket policy admits only this distribution, only over TLS ({{lesson:m04-l3}}).`,
    `**The API behind the edge.** The \`/api/*\` cache behaviour sends API calls to the load balancer \`kl-alb\` with the managed policy CachingDisabled and the secret header X-KL-Origin-Verify. \`kl-alb\` answers 403 to any request without that header, so nobody can skip CloudFront and its web ACL ({{lesson:m04-l2}}).`,
    `**TLS for every viewer, and an ACM certificate on the ALB when you have a domain.** Store owners reach CloudFront over HTTPS only (the default certificate; HTTP is redirected). An ACM certificate on \`kl-alb\` needs a domain name of your own, because CloudFront checks that the origin's certificate matches the name it connects to. The labs have no domain, so CloudFront talks to \`kl-alb\` over HTTP: write that down as an accepted risk, or do the stretch goal that adds the certificate ({{lesson:m04-l2}}).`,
    `**A WAF rate-based rule.** The web ACL \`kl-edge-acl\` (CLOUDFRONT scope, so it lives in us-east-1) with the {{term:rate-based rule}} \`kl-rate-per-ip\`: more than 100 requests from one IP address in 60 seconds are blocked with 429 Too Many Requests ({{lesson:m04-l5}}).`,
    `**An Auto Scaling group of Java services with no SSH and IMDSv2.** The Java 25 catalogue service (\`labs/shared/catalogue-service\`, port 8080) runs on \`kl-catalogue-asg\` across both application subnets: the {{term:launch template}} \`kl-catalogue-lt\` (t4g.small, Amazon Linux 2023 arm64, {{term:IMDSv2}} required with a hop limit of 1, no key pair, encrypted gp3, role \`kl-app-role\`), ELB health checks, the {{term:lifecycle hook}} \`kl-launch-ready\`, the target tracking policy \`kl-cpu-50\` (50% CPU, 2 to 4 instances) and {{term:instance refresh}} for every new version. Shell access only through {{term:Session Manager}} ({{lesson:m05-l1}}, {{lesson:m05-l3}}, {{lesson:m05-l4}}; decision: [ADR 003](#/reference/adrs?id=adr-003), which the capstone later supersedes with ADR 007).`,
    `**Budgets and tags.** The budgets \`kl-zero-spend\` and \`kl-monthly\` from the Module 1 lab stay on; every resource carries \`project=kiranaloop\`, \`lab=mNN\`, \`owner=purvam\` and \`expires=YYYY-MM-DD\`, activated as cost allocation tags so that each lab's cost can be read on its own; \`labs/tools/sweep.sh\` runs at the end of every session.`
  ],
  stack: ['Amazon VPC', 'Amazon EC2 (Graviton t4g)', 'Amazon EC2 Auto Scaling', 'Elastic Load Balancing (Application Load Balancer)', 'Amazon CloudFront', 'Amazon S3', 'AWS WAF', 'AWS Systems Manager (Session Manager, Parameter Store)', 'Amazon CloudWatch', 'Reachability Analyzer', 'AWS Budgets', 'AWS CDK in Java (the ready-made base apps)', 'AWS CLI, bash and jq'],
  milestones: [
    {
      module: 'm03',
      title: 'M3 network',
      items: [
        `Rehearse \`solution/build-vpc.sh\` in AWS Emulator, then complete the three exercises in \`labs/m03-vpc/starter/build-vpc.sh\` (the isolated route table, the rule that lets the app tier reach the interface endpoints, the S3 gateway endpoint) and run it in your account ([Module 3 lab](#/learn/m03/lab)).`,
        `\`kl-vpc\` has its six subnets in two AZs, the internet gateway, three route tables (public, private, isolated) and the security groups; the private route table shows the S3 prefix-list route, and there is no NAT gateway.`,
        `The private t4g.micro instance has no public IPv4 address; you open a shell with Session Manager, \`curl\` to the internet times out, and \`aws s3 ls\` lists the lab bucket through the gateway endpoint.`,
        `\`./verify.sh\` prints only PASS lines, including "Reachability Analyzer: no path from the internet to port 8080". Keep that analysis for the README.`,
        `\`./cleanup.sh\` deletes everything in dependency order and the sweep finds nothing billable.`
      ]
    },
    {
      module: 'm04',
      title: 'M4 edge',
      items: [
        `Deploy the ready-made base \`KlEdgeBase\` from \`labs/m04-edge/base-cdk\` (\`kl-alb\` with its 403 default and the X-KL-Origin-Verify rule, and the storefront bucket) after rehearsing in AWS Emulator ([Module 4 lab](#/learn/m04/lab)).`,
        `Complete the four exercises and build the edge by hand: the origin access control \`kl-storefront-oac\`, the bucket policy for this distribution only, the \`/api/*\` behaviour to \`kl-alb\`, and \`kl-edge-acl\` with \`kl-rate-per-ip\` in us-east-1.`,
        `Prove the cache and the closed doors with \`curl\`: \`X-Cache: Miss\`, then \`Hit from cloudfront\` for \`/\`; 403 from the bucket's own URL; 403 from \`kl-alb\` called directly; a redirect from HTTP to HTTPS.`,
        `Send a burst of 300 requests from WSL 2: a run of 200s, then 429s; \`./verify.sh\` finds them as BlockedRequests for \`kl-rate-per-ip\` in CloudWatch (us-east-1).`,
        `Run \`./cleanup.sh\` in the same session: deleting the distribution alone would leave \`kl-alb\` and its public IPv4 addresses billing.`
      ]
    },
    {
      module: 'm05',
      title: 'M5 compute',
      items: [
        `Measure what one request costs before sizing anything: \`/api/work?ms=100\` keeps one vCPU busy for 100 ms, so 20 requests a second make 50% CPU on two t4g.small instances ([Module 5 lab](#/learn/m05/lab)).`,
        `Complete the five exercises and build \`kl-catalogue-lt\` (version 1 pinned to an AL2023 arm64 AMI, IMDSv2 required, no key pair), \`kl-catalogue-asg\` (2 to 4, ELB health checks, \`kl-launch-ready\`) and \`kl-cpu-50\`; the user data installs Corretto 25 and the JAR through the S3 gateway endpoint.`,
        `Load the fleet with oha or KlLoad at 35 requests a second for 8 minutes: the activity history shows \`kl-cpu-50\` changing the desired capacity from 2 to 4, and from 4 back to 2 about a quarter of an hour after the load stops.`,
        `Roll out version 1.5.0 with \`roll-out.sh\` (instance refresh to launch template version 2, minimum healthy 100%) while the KlLoad probe runs: the refresh ends \`Successful\`, the probe says \`5xx or no answer: 0\`, and \`./verify.sh\` finds zero load balancer and target 5xx for the refresh window.`,
        `Phase 2 checkpoint: run \`checkpoint/inject-faults.sh\`, find the missing S3 prefix-list route and the missing 8080 rule from the target health reasons, the route tables, the security group rules and Reachability Analyzer, fix each with one command, and keep the evidence ([checkpoint](#/learn/m05/checkpoint)).`,
        `\`./cleanup.sh\` deletes the group first (terminating an instance by hand only starts a replacement), then the base stack, and the sweep is clean.`
      ]
    },
    {
      module: 'm11',
      title: 'Later, in M11: the network as code',
      items: [
        `In the Module 11 CDK app, the stack \`KlNetwork\` rebuilds \`kl-vpc\` with the Module 3 address plan, the S3 and DynamoDB gateway endpoints on both private route tables and a flow log, with no NAT gateway and no public IPv4 address on launch ([Module 11 lab](#/learn/m11/lab)).`,
        `\`KlNetworkStackTest\` proves the network before anything reaches AWS: the address plan, no NAT gateway or Elastic IP, routes to the internet only from the public subnets, the gateway endpoints and the flow log. Read its assertions next to your Module 3 script.`,
        `\`cdk synth\` passes the {{term:cdk-nag}} AWS Solutions checks, and \`deploy.yml\` deploys KlNetwork with the other stacks through \`kl-github-deploy\` after you approve \`production\`.`,
        `\`cdk destroy --all\` followed by \`./verify.sh --destroyed\` finds no stack, no named resource and a clean sweep.`
      ]
    }
  ],
  acceptance: [
    `**Reachability Analyzer proves there is no internet path to the instances.** A {{term:Reachability Analyzer}} analysis from the internet gateway of \`kl-vpc\` to an application instance on TCP 8080 reports \`NetworkPathFound: false\`, and no instance of \`kl-catalogue-asg\` has a public IPv4 address. Proved by \`./verify.sh\` in \`labs/m03-vpc\` (its last check runs this analysis for the Module 3 instance) and, for the fleet, by the same two calls against one instance's network interface: \`aws ec2 create-network-insights-path --source <igw-id> --destination <eni-id> --protocol tcp --destination-port 8080\`, then \`aws ec2 start-network-insights-analysis\` with the path ID; and by \`aws ec2 describe-instances --filters Name=tag:aws:autoscaling:groupName,Values=kl-catalogue-asg Name=instance-state-name,Values=running --query 'Reservations[].Instances[].PublicIpAddress'\` printing \`[]\`. Each analysis costs {{price:vpc.reachability.analysis}}.`,
    `**A 5-minute load test at 50 requests a second keeps p95 latency under 400 ms with zero 5xx during an instance refresh.** Start the load once \`roll-out.sh\` reports the refresh \`InProgress\`: \`java load/KlLoad.java --url "http://$ALB_DNS/api/products" --rate 50 --minutes 5\` in \`labs/m05-asg\` (KlLoad sends at a fixed rate whatever the answers do). Its summary shows p95 below 400 ms and \`5xx or no answer: 0\`, and it exits 0. Then \`./verify.sh\` confirms from CloudWatch that \`kl-alb\` served requests during the refresh window with zero \`HTTPCode_ELB_5XX_Count\` and zero \`HTTPCode_Target_5XX_Count\`. (The lab's own probe runs at 5 requests a second; this criterion raises the rate to 50 on \`/api/products\`, which answers from memory, not on \`/api/work\`, whose CPU burn at that rate would saturate two instances.)`,
    `**The measured hourly cost is documented.** The README gives the cost per hour of the network (Module 3), the edge (Module 4) and the fleet (Module 5) from your bill, not from an estimate: \`aws ce get-cost-and-usage --time-period Start=YYYY-MM-DD,End=YYYY-MM-DD --granularity DAILY --metrics UnblendedCost --filter '{"Tags":{"Key":"lab","Values":["m05"]}}'\` for the days a lab ran (each paginated call costs {{price:ce.api.request}}; the console is free), divided by the hours from your lab timer. Compare it with the list-price estimate for the fleet at steady state, about {{cost:${P1_TIER_HOUR}}} an hour, and explain the gap: per-request items, untagged usage that appears only in the unfiltered total, and AWS WAF, whose web ACL and rule fees (about {{cost:(waf.webacl.month + waf.rule.month) / 730}} an hour) become a charge per protected resource ({{price:waf.protected.resource.hour}}) for usage from 1 February 2027. Cost data for a day settles over the following days, so read it a day or two later ({{lesson:m13-l5}}).`,
    `**The sweep is clean after destroy.** After \`./cleanup.sh\` in \`labs/m05-asg\`, \`labs/m04-edge\` and \`labs/m03-vpc\` (each deletes what its lab created, newest first, including the base stack), \`labs/tools/sweep.sh\` exits 0 for ap-south-1, ap-south-2 and us-east-1, where the web ACL lived. The README shows its last lines.`
  ],
  stretch: [
    `**Run the whole tier at once.** Put the Module 4 distribution and \`kl-edge-acl\` in front of the Module 5 \`kl-alb\`: add the X-KL-Origin-Verify listener rule to it, and the managed prefix list \`com.amazonaws.global.cloudfront.origin-facing\` to \`kl-alb-sg\` instead of your own address. Then repeat the load test through CloudFront. \`kl-rate-per-ip\` would block your own test at 100 requests a minute, so leave your address out of the rule with a scope-down statement for the test, and say so in the README.`,
    `**IPv6 dual-stack.** Add an Amazon-provided /56 to \`kl-vpc\` and a /64 to each subnet, an {{term:egress-only internet gateway}} for the application tier and a dual-stack \`kl-alb\`; then prove with Reachability Analyzer that no inbound IPv6 path reaches 8080. Work out which public IPv4 addresses ({{price:vpc.ipv4.hour}} each) the design could then drop, and what dropping them would break ({{lesson:m03-l1}}, {{lesson:m03-l2}}).`,
    `**Spot in a mixed-instances group.** Keep two On-Demand instances as the base, add Spot capacity above it with the \`price-capacity-optimized\` allocation strategy, and measure what an interruption does to the probe: the EC2 console's "Initiate a Spot Instance interruption" (which uses AWS Fault Injection Service) sends the two-minute notice on demand ({{lesson:m05-l5}}). On the Free plan EC2 launches only the eligible types ({{fact:values.freePlan.eligibleInstanceTypes}}), so a real mix of larger types needs the Paid plan; model it first.`,
    `**Regional NAT gateway comparison.** Price the private tier with a regional NAT gateway active in two AZs ({{price:vpc.nat.regional.hour}} per AZ, plus {{price:vpc.nat.regional.gb}} processed) against the endpoints you built, for one month of traffic, with the \`nat-vs-endpoints\` preset of the cost estimator in {{lesson:m03-l4}}; write the result as an ADR that confirms or overturns ADR 002.`,
    `**Your own domain and TLS to the origin.** Register a domain (a .com costs {{price:route53.domain.com.year}} through Route 53, which Free plan credits cannot pay) and a hosted zone ({{price:route53.zone.month}}), point a name in your domain at \`kl-alb\` with an alias record, validate an ACM certificate for that name in ap-south-1 by DNS, add an HTTPS listener to \`kl-alb\` and set the CloudFront origin to that name, HTTPS only ({{lesson:m04-l1}}, {{lesson:m04-l2}}).`,
    `**Codify the edge and the fleet.** Add the distribution, the web ACL (in its own stack in us-east-1) and the Auto Scaling group to the Module 11 CDK app next to \`KlNetwork\`, with fine-grained tests (IMDSv2 required, no key pair, the 403 default rule, the origin header) and cdk-nag, so that \`cdk destroy --all\` removes the whole tier.`
  ],
  publish: [
    `A public GitHub repository, for example \`purvammm/kiranaloop-storefront\`, with the scripts and base apps of \`labs/m03-vpc\`, \`labs/m04-edge\` and \`labs/m05-asg\` as you ran them, exercises completed, and \`labs/tools\`, which their clean-up scripts call. No account IDs, access keys or the X-KL-Origin-Verify value in any file.`,
    `The README from the template below: problem, architecture diagram with its text description, decisions and trade-offs with their ADRs, measured cost per hour, how to deploy and destroy, and the test results.`,
    `Load-test results: the KlLoad summary of the run during the instance refresh, the \`verify.sh\` lines for the refresh window, and the scaling activity history (2 to 4 and back).`,
    `Reachability Analyzer screenshots (or the JSON of \`describe-network-insights-analyses\`): the path from the internet gateway to an instance on 8080 with no path found and its explanation code, and, from the Phase 2 checkpoint, the path from the load balancer to an instance before and after your fix.`,
    `The edge evidence: X-Cache Miss then Hit, the 403s from the bucket and from \`kl-alb\`, and the split of 200s and 429s in the burst with its BlockedRequests datapoints.`,
    `The cost note (Cost Explorer output by tag, the hours, the comparison with the estimate) and the last lines of the sweep after destroy.`
  ],
  bullets: [
    'Designed a multi-AZ web tier on AWS (VPC, ALB, Auto Scaling, CloudFront, WAF) serving [N] requests per second at p95 [X] ms with zero errors during rolling AMI updates.',
    'Removed all SSH and public IPs from application servers using Systems Manager and VPC endpoints, cutting the attack surface to [N] public endpoints.',
    'Found and fixed two injected faults in a load-balanced fleet (a missing S3 route and a blocked health check) in [X] minutes, using target health reasons, route tables and Reachability Analyzer as evidence.'
  ],
  rubric: [
    { criterion: 'Architecture and trade-offs', levels: [
      '1: The README lists services without reasons, and the diagram is missing or shows something that was never built, such as a NAT gateway.',
      '2: A correct diagram of the VPC, the edge and the fleet, with the main choices named (endpoints instead of NAT, CloudFront in front of `kl-alb`), but no alternatives and no prices.',
      '3: Every main decision has its alternative, its cost and its risk, linked to ADR 002 and ADR 003: endpoints against a NAT gateway per AZ, t4g.small against x86, the HTTP hop between CloudFront and `kl-alb` as an accepted risk.',
      '4: As 3, plus the limits of the design and when to revisit it: what a festival peak does to the fleet and the rate limit, when a NAT gateway or a third AZ becomes worth its price, and why the capstone moves the service to Fargate (ADR 007).'
    ] },
    { criterion: 'Security', levels: [
      '1: Instances have public IPs or a key pair, or a security group admits 0.0.0.0/0 on 8080.',
      '2: No public IPs and no SSH, but only as a claim: no Reachability Analyzer result, no listing of the security group rules.',
      '3: Evidence for each layer: the Reachability Analyzer result, `kl-app-sg` admitting only `kl-alb-sg`, IMDSv2 required with hop limit 1, 403 from the bucket URL and from `kl-alb` without the origin header, and the `verify.sh` output.',
      '4: As 3, plus the remaining risks with an owner and a date: the HTTP hop to `kl-alb`, one rate limit shared by stores behind a carrier NAT address, the exact permissions of `kl-app-role`, and the next control you would add (managed rule groups, the CloudFront origin-facing prefix list).'
    ] },
    { criterion: 'Reliability evidence', levels: [
      '1: No test results, or "it worked".',
      '2: Screenshots of healthy targets and one scaling activity, without numbers.',
      '3: The activity history (2 to 4 to 2), the refresh ending `Successful`, the 5-minute KlLoad summary at 50 requests a second with p95 under 400 ms and zero 5xx, and the CloudWatch check of `verify.sh` for the refresh window.',
      '4: As 3, plus a failure you caused and recovered from with evidence: the two checkpoint faults with target health reasons and Reachability Analyzer before and after, or one AZ\'s instances terminated under load with what the probe saw.'
    ] },
    { criterion: 'Cost evidence', levels: [
      '1: No cost figure, or a figure from memory.',
      '2: A list-price estimate only.',
      '3: A measured cost per hour for the network, the edge and the fleet from Cost Explorer by tag, with the hours each ran and the comparison with the estimate.',
      '4: As 3, plus what drives it and what you would change: the shares of `kl-alb`, public IPv4 and interface endpoints, the cost of leaving it running for 30 days, and one priced alternative (a regional NAT gateway, Spot, dual-stack or Fargate).'
    ] },
    { criterion: 'Infrastructure as code and repeatability', levels: [
      '1: Built by clicking in the console; nobody could rebuild it.',
      '2: The lab scripts were used, but the repository does not say which ones, in what order or with which context values.',
      '3: The repository holds the scripts and base apps as run, exercises completed and `bash -n` clean, with deploy and destroy steps a reader can follow and the sweep output after destroy.',
      '4: As 3, plus the network as tested code (`KlNetwork` with `KlNetworkStackTest` and cdk-nag from Module 11), or the edge and the fleet codified too (stretch goal).'
    ] },
    { criterion: 'Documentation', levels: [
      '1: No README, or a copy of the lab text.',
      '2: A README with the problem and a diagram, but no decisions, numbers or destroy steps.',
      '3: The README template filled in with your own numbers: problem, diagram and its text description, decisions with ADR links, measured cost per hour, deploy and destroy, and test results.',
      '4: As 3, and a reviewer could rebuild and destroy the tier in one session from the README alone; the evidence files are attached, and the README says what was not tested and why.'
    ] }
  ],
  readme: `# KiranaLoop Storefront: a highly available web tier on AWS

*Replace every value in square brackets with your own measurement or decision, then delete this line.*

KiranaLoop is a fictional B2B ordering platform for about 20,000 kirana stores in Pune, Hyderabad and Bengaluru. This repository holds the web tier I built in Mumbai (\`ap-south-1\`) as project P1 of the course "Cloud Computing on AWS: Solutions Architecture".

## Problem

Store owners open the storefront page and the catalogue API from phones on mobile networks, and a festival sale multiplies the traffic. The tier must:

- keep answering when an instance or a whole Availability Zone fails;
- accept traffic only through CloudFront and the load balancer, with no way in to the servers from the internet;
- keep answering while a new version rolls out;
- cost a known, measured amount per hour.

## Architecture

Diagram: \`docs/architecture.png\`, drawn with neutral boxes and arrows (no AWS logos or official icons). What it shows, which is also its text description:

- A store owner's phone sends HTTPS requests to the CloudFront distribution (default certificate; HTTP is redirected to HTTPS). The web ACL \`kl-edge-acl\` (us-east-1, CLOUDFRONT scope) inspects every request; its rule \`kl-rate-per-ip\` answers 429 to an address that sends more than 100 requests in 60 seconds.
- CloudFront reads the page from the private bucket \`kl-storefront-[suffix]\` through the origin access control \`kl-storefront-oac\`; the bucket blocks all public access.
- CloudFront sends \`/api/*\` to the load balancer \`kl-alb\` with caching disabled and the secret header X-KL-Origin-Verify; \`kl-alb\` answers 403 to any request without it.
- \`kl-vpc\` (\`10.20.0.0/16\`) spans \`ap-south-1a\` and \`ap-south-1b\`. \`kl-alb\` sits in the public subnets \`10.20.0.0/24\` and \`10.20.1.0/24\`; the Auto Scaling group \`kl-catalogue-asg\` (2 to 4 t4g.small instances running the Java 25 catalogue service on port 8080) in the private subnets \`10.20.10.0/24\` and \`10.20.11.0/24\`; the isolated subnets \`10.20.20.0/24\` and \`10.20.21.0/24\` have no route out and are kept for the data tier.
- Security groups chain the tiers: \`kl-alb-sg\` (443 and 80 from the internet), then \`kl-app-sg\` (8080 from \`kl-alb-sg\` only), then \`kl-db-sg\` (5432 from \`kl-app-sg\` only).
- There is no NAT gateway. Instances reach S3 (packages and the JAR) through a gateway endpoint, and Systems Manager and Auto Scaling through interface endpoints. People reach an instance only through Session Manager.

## Decisions and trade-offs

| Decision | Instead of | Why | What it costs or risks | Record |
| --- | --- | --- | --- | --- |
| VPC endpoints for S3, Systems Manager and Auto Scaling | A NAT gateway in each AZ | No NAT hours or per-GB processing, and no outbound internet path from the app tier | Interface endpoints bill per hour in each AZ; a third-party API would bring NAT back | ADR 002 |
| An Auto Scaling group of Graviton t4g.small instances with IMDSv2 and no key pair | Fewer, larger x86 instances reached over SSH | [your reason, with your benchmark numbers] | [your trade-off] | ADR 003 |
| CloudFront in front of \`kl-alb\`, with a secret origin header | \`kl-alb\` open to the internet | The web ACL and the cache see every request; direct callers get 403 | [your trade-off] | [your ADR] |
| HTTP between CloudFront and \`kl-alb\` | An ACM certificate on \`kl-alb\` and an origin set to HTTPS only | The project has no domain of its own | Traffic between the edge and Mumbai is not encrypted; accepted until [date] | [your ADR] |
| 100 requests per IP address in 60 seconds | No limit, or a managed rule group | [your reason] | Stores behind one carrier NAT address share one limit | [your ADR] |

## Cost per hour

| Part | Measured cost | Hours it ran | Cost per hour |
| --- | --- | --- | --- |
| Network and private instance (Module 3) | [USD] | [hours] | [USD per hour] |
| Edge: CloudFront, AWS WAF and \`kl-alb\` (Module 4) | [USD] | [hours] | [USD per hour] |
| Fleet: \`kl-alb\`, endpoints and instances (Module 5) | [USD] | [hours] | [USD per hour] |

How I measured it: Cost Explorer for [dates], filtered by the cost allocation tag \`lab\` (for example \`aws ce get-cost-and-usage --time-period Start=[date],End=[date] --granularity DAILY --metrics UnblendedCost --filter '{"Tags":{"Key":"lab","Values":["m05"]}}'\`), divided by the hours on my lab timer. The list-price estimate for the fleet was [USD per hour] (ap-south-1 prices checked on [date]); the difference comes from [your explanation]. Left running for 30 days, the fleet would cost about [USD].

## Deploy and destroy

Prerequisites: an AWS account on the Free plan with the Module 1 budgets; AWS CLI v2 signed in with \`aws login --profile kl-dev --remote\`; JDK 25, Maven, Node.js and the CDK CLI; \`cdk bootstrap\` done once in \`ap-south-1\`. Start a timer: the load balancer, its public IPv4 addresses, the interface endpoints and the instances bill by the hour.

\`\`\`bash
cd labs/m05-asg/base-cdk
cdk deploy -c expires="$(date -u -d '+2 days' +%F)" -c allowedCidr="$(curl -s https://checkip.amazonaws.com)/32"
cd .. && starter/build-asg.sh && ./verify.sh
\`\`\`

The network (\`labs/m03-vpc\`) and the edge (\`labs/m04-edge\`) deploy the same way, with their own build scripts. Destroy everything in the same session, newest first:

\`\`\`bash
./cleanup.sh    # in labs/m05-asg, then labs/m04-edge, then labs/m03-vpc; each ends with labs/tools/sweep.sh
\`\`\`

The sweep exits 0 only when nothing billable is left in ap-south-1, ap-south-2 and us-east-1.

## Test results

| Test | Result | Evidence |
| --- | --- | --- |
| Reachability Analyzer, internet gateway to an instance on TCP 8080 | [no path found, with its explanation code] | \`docs/reachability.json\` or a screenshot |
| Load test during an instance refresh: 50 requests a second for [N] minutes | p95 [X] ms, [N] 5xx | KlLoad summary and the \`verify.sh\` lines |
| Scale-out and scale-in by \`kl-cpu-50\` | 2 to 4 at [time], 4 to 2 at [time] | activity history |
| Edge: cache, private bucket, closed \`kl-alb\`, rate limit | Hit on the second request; 403; 403; [N] of 300 requests answered 429 | \`curl\` output and BlockedRequests |
| Phase 2 checkpoint: two injected faults | both found and fixed in [N] minutes | target health reasons, route tables, analyses before and after |
| Clean-up | [nothing billable found, or what was left and how you removed it] | sweep output |

## What I would change next

[Two or three changes, each with its reason and its price, for example the CloudFront origin-facing prefix list on \`kl-alb-sg\`, a dual-stack VPC, or Spot capacity above the On-Demand base.]
`
});

// Lesson 13.5's model of the serverless order path (production assumptions: seven Lambda invocations per order,
// 20,000 store owners): the variable cost of 1,000 orders and the fixed cost of a month.
const P2_VAR = 'apigw.http.million * 0.002 + lambda.requests.million * 0.007 + lambda.gbsecond.arm * 420 + ddb.ondemand.wru.million * 0.017 + ddb.ondemand.rru.million * 0.0045 + sfn.standard.1k * 8 + eventbridge.events.million * 0.001 + sqs.standard.million * 0.009 + cloudwatch.logs.ingest.gb * 0.0097 + data.internet.out.gb * 0.0038';
const P2_FIX = 'cognito.essentials.mau * 10000 + kms.key.month + secrets.secret.month + cloudwatch.alarm.month * 12 + cloudwatch.metric.month * 4 + ddb.pitr.gbmonth * 10';

COURSE.addProject({
  id: 'p2',
  title: 'KiranaLoop Orders',
  modules: ['m06', 'm07', 'm08', 'm09'],
  problem: `KiranaLoop needs a serverless, event-driven order pipeline that never oversells stock and survives payment failures. Store owners order from phones on weak mobile connections, so the same request can arrive twice; the mock UPI gateway declines some payments and times out on others; and a festival offer sends many stores after the same 100 bags of atta at once. Every order must end confirmed or cleanly failed, with the stock right either way, and the inventory, notification and analytics services must each act on it once.`,
  features: [
    `**An HTTP API with Cognito JWT auth.** \`kl-orders-api\` (\`POST /orders\`, \`GET /orders/{id}\`) with a JWT authorizer that trusts the user pool \`kl-store-users\`; the store comes from the token's \`custom:storeId\` claim, never from the request body ({{lesson:m08-l4}}, {{lesson:m08-l5}}).`,
    `**A Java 25 Lambda function with SnapStart.** \`kl-place-order\` (arm64, AWS SDK for Java 2.x) runs on a published version behind the alias \`live\` with {{term:SnapStart}} on. \`beforeCheckpoint\` primes the request path without writing anything; order IDs and timestamps are made per request and credentials are fetched after the restore, so nothing that must be unique comes from the snapshot ({{lesson:m08-l2}}).`,
    `**A DynamoDB single-table design.** \`kl-orders\` with \`PK\` and \`SK\`, \`GSI1\` (an order by its ID) and the sparse \`GSI2\` (low stock), on demand with a ceiling on request units. The six access patterns are four Queries and two GetItems, never a Scan ({{lesson:m07-l7}}; decision: [ADR 004](#/reference/adrs?id=adr-004)).`,
    `**No oversell under concurrency.** Stock leaves only through a conditional \`TransactWriteItems\`: put the order if it is absent, take the units only while enough are left. A \`TransactionConflict\` is retried with a random backoff ({{term:conditional write}}, {{lesson:m07-l8}}).`,
    `**A Step Functions saga with a mock UPI payment.** The Standard workflow \`kl-order-saga\` runs ReserveStock (every line in one transaction), then MockUpiPayment (the Python function \`kl-mock-upi-payment\`, retried on a gateway timeout), then ConfirmOrder. When the payer declines, the compensation ReleaseStock puts the stock back and MarkOrderFailed closes the order ({{term:saga}}, {{lesson:m08-l7}}; decision: [ADR 005](#/reference/adrs?id=adr-005)).`,
    `**Idempotency keys.** Every \`POST /orders\` carries an \`Idempotency-Key\`. The order and its key record are written in one transaction; a retry with the same key and body returns the first answer with \`Idempotent-Replayed: true\`, and the same key with a different body gets 422. Consumers key their own claims on the business event (\`OrderPlaced\` plus the order ID), never on the event ID or the message ID ({{term:idempotency key}}, {{lesson:m08-l3}}).`,
    `**EventBridge fan-out to SQS consumers.** \`OrderPlaced\` (source \`kl.orders\`) arrives on the bus \`kl-orders-bus\`, where one rule per consumer delivers it to \`kl-inventory-q\`, \`kl-notifications-q\` and \`kl-analytics-q\` (the analytics consumer forwards to the Firehose stream \`kl-orders-raw\` and S3). Each queue policy admits only its own rule, and the archive \`kl-orders-archive\` keeps 30 days for replay ({{term:fan-out}}, {{lesson:m09-l2}}; decision: [ADR 006](#/reference/adrs?id=adr-006)).`,
    `**DLQs.** Every queue has a {{term:dead-letter queue}}: \`kl-inventory-dlq\`, \`kl-notifications-dlq\` and \`kl-analytics-dlq\` after 3 receives, \`kl-image-events-dlq\` after 5. A parked message stays until someone reads it, and goes back with a redrive once its consumer is fixed ({{lesson:m09-l1}}).`,
    `**Presigned S3 uploads.** The Java CLI \`kl-images\` signs short-lived PUT and GET URLs, with the Content-Type in the signature, so store owners upload product photos to the private bucket \`kl-product-images-<suffix>\` with no AWS credentials. The bucket blocks public access, refuses requests without TLS, keeps versions and expires rejected photos, and S3 tells \`kl-image-events-q\` about every upload ({{term:presigned URL}}, {{lesson:m06-l4}}, {{lesson:m06-l5}}). The lab signs photos; invoices follow the same pattern with SSE-KMS, as a stretch goal.`
  ],
  stack: ['Amazon API Gateway (HTTP API)', 'AWS Lambda (Java 25 with SnapStart; Python 3.15)', 'Amazon DynamoDB', 'AWS Step Functions (Standard workflow)', 'Amazon EventBridge (custom event bus, archive and replay)', 'Amazon SQS', 'Amazon Data Firehose', 'Amazon S3', 'Amazon Cognito user pools', 'Amazon RDS for PostgreSQL (the restore test)', 'AWS SDK for Java 2.x', 'AWS CDK in Java (the ready-made base apps)'],
  milestones: [
    {
      module: 'm06',
      title: 'M6 storage',
      items: [
        `Build \`kl-images\` (Java 25, AWS SDK for Java 2.x) with its 20 unit tests, and complete the five exercises in \`labs/m06-images/starter\`: the lifecycle rule, the queue policy pinned with \`aws:SourceArn\` and \`aws:SourceAccount\`, the notification filter, \`presignPut\` and the event parser ([Module 6 lab](#/learn/m06/lab)).`,
        `Create \`kl-product-images-<suffix>\` with all four Block Public Access settings, ACLs disabled, versioning, a TLS-only bucket policy and three lifecycle rules, then \`kl-image-events-q\` with \`kl-image-events-dlq\` (after 5 receives) and the notification \`new-product-photos\` for \`stores/\` and \`/original.jpg\`.`,
        `Upload with \`curl\` through a presigned PUT URL (200), see \`SignatureDoesNotMatch\` for another Content-Type, and send the same URL after it expires (403, "Request has expired").`,
        `\`aws s3api get-bucket-policy-status\` reports \`IsPublic: false\`, an anonymous GET gets 403, and \`./kl-images.sh events\` prints the upload's \`ObjectCreated\` event and deletes it.`,
        `\`./verify.sh\` prints only PASS lines in your account; \`./cleanup.sh\` and the sweep leave nothing behind.`
      ]
    },
    {
      module: 'm07',
      title: 'M7 data model',
      items: [
        `Create \`kl-orders\` from \`table.json\`: GSI1 projecting everything and the sparse GSI2 projecting \`productName\`, \`qty\` and \`reorderLevel\`, on demand with a ceiling of 4,000 read and 2,000 write request units a second ([Module 7 lab](#/learn/m07/lab)).`,
        `Bulk-load 10,000 items with the Java batch writer, which resends \`UnprocessedItems\` with backoff, and note the write units it reports for the table and each index.`,
        `\`./kl-data.sh patterns\` runs the six access patterns as four Queries and two GetItems, no Scan, and prints the read units of each.`,
        `Run the oversell test twice: \`./kl-data.sh oversell --unsafe\` confirms more orders than there are bags; \`./kl-data.sh oversell\` confirms exactly 100 for 100 bags, with 0 left and no negative stock.`,
        `Snapshot \`kl-reporting\` (RDS for PostgreSQL), restore it into \`kl-reporting-restored\` with every setting a restore does not copy, and count 7,950 orders on the copy against 8,050 on the source; then delete both databases, which bill by the hour.`,
        `\`./verify.sh\` checks all of it; after \`./cleanup.sh\`, \`./verify.sh --after-cleanup\` confirms that the databases, the snapshot and the table are gone.`
      ]
    },
    {
      module: 'm08',
      title: 'M8 API and saga',
      items: [
        `Deploy the base (\`kl-orders\` and \`kl-store-users\` with its app client), seed the stock, deploy \`kl-order-saga\` with \`kl-mock-upi-payment\`, and run three executions by hand: paid, declined, and a gateway timeout that is retried ([Module 8 lab](#/learn/m08/lab)).`,
        `Complete the five exercises: the replay branch, the two conditional puts, the priming, the compensation states and the JWT authorizer on both routes.`,
        `Publish \`kl-place-order\` version 1 with SnapStart \`On\` behind \`live\`, and build \`kl-orders-api\`: a request without a token and a forged token both get 401.`,
        `Prove Done through the API: a new order gets 201 and ends \`CONFIRMED\`; an order from \`st-pun-0042@okdecline\` gets 201, ends \`FAILED\` and leaves the stock where it was; the same request again with the same \`Idempotency-Key\` returns the same order ID and writes nothing.`,
        `Read the \`REPORT\` lines (\`Restore Duration\` on the first call in a new environment), run \`./verify.sh\`, then \`./cleanup.sh\` and the sweep.`
      ]
    },
    {
      module: 'm09',
      title: 'M9 events',
      items: [
        `Complete the six exercises and build \`kl-orders-bus\`, the rules \`kl-inventory-orders\`, \`kl-notifications-orders\` and \`kl-analytics-orders\`, the three queues with their DLQs and queue policies, the archive \`kl-orders-archive\` and the Firehose stream \`kl-orders-raw\` ([Module 9 lab](#/learn/m09/lab)).`,
        `Publish the five sample events and run the three Java consumers: inventory applies three orders and reports the publisher's retry of ORD-2026-000187 as a duplicate; notifications sends three SMS and none for the retry; analytics forwards all five rows to S3.`,
        `Publish the malformed ORD-2026-000199 (no \`items\`): the inventory consumer rejects it three times, and SQS moves it to \`kl-inventory-dlq\` with \`kl-inventory-q\` as its source.`,
        `Replay the second that holds ORD-2026-000188 from \`kl-orders-archive\` to the analytics rule only (\`replay-one.sh\`, \`FilterArns\`): the copy reaches S3 with its \`replay-name\`, and nobody gets a second SMS.`,
        `\`./verify.sh\` finds a test event in all three queues within 30 seconds, the DLQ evidence, the replayed copy, and ORD-2026-000187 counted once; then \`./cleanup.sh\` and the sweep.`
      ]
    }
  ],
  acceptance: [
    `**Concurrent orders against 100 units of stock produce exactly 100 confirmed orders.** 20 writers start at the same moment and try 200 one-bag orders against 100 bags of atta: exactly 100 are confirmed, 0 bags are left and no stock item is negative. Proved by \`./kl-data.sh oversell\` in \`labs/m07-data\`, which prints \`PASS: no oversell\`, and by \`./verify.sh\`, which checks the result and scans the test table for negative stock. (The original target was 1,000 concurrent orders; the lab's verified test uses 200 attempts from 20 writers, and the 1,000-order run is a stretch goal.)`,
    `**A repeated request with the same idempotency key returns the same order.** A second \`POST /orders\` with the same \`Idempotency-Key\` and body answers 201 with the same order ID and \`Idempotent-Replayed: true\`, and the store has no second order; the same key with a different body gets 422. Proved by running \`./kl-orders.sh place --key "$KEY"\` twice with one key in \`labs/m08-orders-api\`, and by \`./verify.sh\`, which places a new order and its retry through \`kl-orders-api\`.`,
    `**p99 API latency stays under 500 ms with SnapStart.** Place one order a second through \`kl-orders-api\` for 5 minutes, with \`kl-place-order\` on its SnapStart version behind \`live\` (\`./verify.sh\` checks SnapStart \`On\` and no provisioned concurrency): \`./kl-orders.sh load 5 1\` in \`labs/m12-observability\`, or a loop over \`./kl-orders.sh place\` in \`labs/m08-orders-api\`. The p99 of the API's \`Latency\` metric over the run stays under 500 ms. Proved by \`aws cloudwatch get-metric-statistics --namespace AWS/ApiGateway --metric-name Latency --dimensions Name=ApiId,Value="$API_ID" --extended-statistics p99 --period 300 --start-time "$START" --end-time "$END"\`, with START and END bracketing the run (and \`--period 60\` for a per-minute table: the minute with a SnapStart restore is the slowest). The Module 12 alarm \`kl-orders-api-p99\` watches the same threshold.`,
    `**A poison message reaches the DLQ and can be redriven.** The malformed \`OrderPlaced\` ORD-2026-000199 is rejected by the inventory consumer three times and lands in \`kl-inventory-dlq\`. Once the inventory consumer accepts the old format (an upcaster that turns the single \`productId\` and \`qty\` into a one-item \`items\` list, as {{lesson:m09-l5}} describes), run \`source ./lab-env.sh\` and \`aws sqs start-message-move-task --source-arn "$(queue_arn kl-inventory-dlq)"\`: the message goes back to \`kl-inventory-q\`, \`aws sqs list-message-move-tasks\` reports \`COMPLETED\`, and the consumer applies it once. Proved by \`./verify.sh\` in \`labs/m09-events\` (the message in the DLQ, with \`kl-inventory-q\` as its source) and by the two redrive calls of {{lesson:m09-l1}}.`,
    `**Cost per 1,000 orders is calculated.** The README has a table of what 1,000 orders make each service bill (API requests, Lambda requests and GB-seconds, DynamoDB write and read units, state transitions, events, SQS requests, log GB, data out) from your own measurements: the \`REPORT\` lines, the consumed capacity that kl-data and the table's metrics report, the saga's execution history and the API's \`Count\` metric. Price each line at current ap-south-1 list prices and add the fixed monthly items. Proved by the request and GB-second maths of {{lesson:m08-l6}}, or the Python program of {{lesson:m13-l5}} with your quantities. For comparison, lesson 13.5 prices its production model (seven Lambda invocations per order) at about {{cost:${P2_VAR}}} for the variable part of 1,000 orders and {{cost:${P2_FIX}}} a month for the fixed part, almost all of it Cognito users above the free 10,000.`
  ],
  stretch: [
    `**An outbox stream from DynamoDB Streams.** Write an outbox item (\`PK = OUTBOX#evt-ORD-2026-000187-placed\`) in the same transaction as the order, and let a relay on the \`kl-orders\` stream publish \`OrderPlaced\` to \`kl-orders-bus\`. No order is then saved without its event; the relay may publish twice, which the consumers' claims absorb ({{term:transactional outbox}}, {{lesson:m09-l5}}).`,
    `**1,000 concurrent orders.** Run the oversell test at the original size, 1,000 attempts for 100 bags (for example \`WRITERS = 100\` in \`OversellTest.java\`), or through \`kl-orders-api\` with a load tool, and report the conflicts retried, the checkouts that gave up after \`MAX_ATTEMPTS\`, the latency and the write units. Expect far more retries: every writer wants the same item ({{lesson:m07-l5}}).`,
    `**A Python Lambda comparison of cold starts.** Compare the \`Init Duration\` of \`kl-mock-upi-payment\` (python3.15) with \`kl-place-order\`'s \`Restore Duration\` under SnapStart and its \`Init Duration\` on a version without SnapStart, from the \`REPORT\` lines. SnapStart for Python works too, but it bills caching and restores, while for Java it is free ({{lesson:m08-l2}}).`,
    `**A provisioned concurrency cost study.** SnapStart cannot be combined with provisioned concurrency, so publish a second version without SnapStart, give it provisioned concurrency, and compare cold-start latency and the monthly cost of keeping environments ready (the course's price table has the x86 rate, {{price:lambda.provisioned.gbsecond.x86}}; read the arm64 rate on the Lambda pricing page) against SnapStart's. Model the burst first with the \`provisioned\` preset in {{lesson:m08-l6}}.`,
    `**Invoices through presigned URLs.** Give \`kl-images\` a second key layout for invoice PDFs, \`invoices/2026/12/ORD-2026-000187.pdf\` in \`kl-invoices-<suffix>\`, with SSE-KMS under a customer managed key and an S3 Bucket Key, versioning, and a presigned PUT that signs the \`application/pdf\` Content-Type ({{lesson:m06-l3}}, {{lesson:m06-l5}}).`
  ],
  publish: [
    `A public GitHub repository, for example \`purvammm/kiranaloop-orders\`, with \`kl-images\`, \`kl-data\`, \`kl-place-order\`, the saga definition and the three consumers as you completed them, their unit tests, the base apps, the lab scripts with \`labs/tools\`, and the README below. No account IDs, tokens or keys in any file.`,
    `The access-pattern table: each of the six patterns with its key condition, index, consistency and the read units you measured with \`./kl-data.sh patterns\`.`,
    `A sequence diagram of \`kl-order-saga\` for a paid order and for a declined one (store app, \`kl-orders-api\`, \`kl-place-order\`, \`kl-orders\`, \`kl-order-saga\`, \`kl-mock-upi-payment\`), drawn with neutral shapes, with its text description.`,
    `Test results: both oversell runs, the idempotent replay and the 422, the declined payment with the stock before and after, the three receives and the redrive of the poison message, the archive replay, and the p99 per minute of the 5-minute run.`,
    `The cost table per 1,000 orders, with where each quantity came from and the date the prices were read.`
  ],
  bullets: [
    'Built a serverless order platform on AWS (API Gateway, Lambda Java 25 with SnapStart, DynamoDB, Step Functions) that handled [N] orders per minute with zero oversells in a [N]-way concurrency test.',
    'Cut p99 cold-start latency from [X] ms to [Y] ms using SnapStart and priming, at a cost of [Z] per 1,000 orders.',
    'Designed an event fan-out (EventBridge to three SQS consumers with dead-letter queues, redrive and archive replay) in which idempotent consumers absorbed [N] duplicate deliveries without counting any order twice.'
  ],
  rubric: [
    { criterion: 'Data model and access patterns', levels: [
      '1: Tables were designed before the questions; some pattern needs a Scan, or the README has no access-pattern table.',
      '2: The six patterns run on keys, but the table does not say why each key and index exists or what each request costs.',
      '3: The access-pattern table shows every key condition, index, projection and consistency with measured read units, and explains the sparse `GSI2` and why single-table design fits KiranaLoop (ADR 004).',
      '4: As 3, plus the limits: the hot item during a festival offer, what a new pattern would cost to add, when RDS would serve reporting better, and the restore test that proves the reporting database can come back.'
    ] },
    { criterion: 'Correctness under concurrency and failure', levels: [
      '1: Only the happy path was tested.',
      '2: The happy path and one failure were tested, without showing the state afterwards (stock, order status, queue counts).',
      '3: Evidence for every guarantee: the unsafe and safe oversell runs, the replay with the same key and the 422, the declined payment with the stock restored, the poison message in the DLQ, the duplicate counted once.',
      '4: As 3, plus the failures in between: what happens when `StartExecution` fails after the order is saved (a 503 and a retry with the same key), a payment that times out twice, a redrive after a fix, and how each was proven.'
    ] },
    { criterion: 'Security', levels: [
      '1: The API accepts requests without a token, or the store comes from the request body.',
      '2: The JWT authorizer is on, but roles use wildcards or AWS managed policies beyond logging, or the bucket and queues have no resource policies.',
      '3: The store comes from the verified token claim; each function and the saga have roles with exactly the actions they use; the bucket is private and TLS-only; each queue admits only its own rule or bucket; the 401s for a missing and a forged token are shown.',
      '4: As 3, plus the threats you considered and what is left: replayed or stolen tokens, a presigned URL that outlives its purpose, a publisher that spoofs the source `kl.orders`, and the KMS choice for invoices.'
    ] },
    { criterion: 'Performance evidence', levels: [
      '1: No latency numbers.',
      '2: One fast request quoted as typical.',
      '3: The p99 of `kl-orders-api` over a 5-minute run under 500 ms with SnapStart, read from CloudWatch, plus `Restore Duration` and `Duration` from the `REPORT` lines.',
      '4: As 3, plus a comparison that explains the numbers: SnapStart with and without priming, or against a Python function or provisioned concurrency, with the cost of each.'
    ] },
    { criterion: 'Cost evidence', levels: [
      '1: "Serverless is cheap", with no numbers.',
      '2: A cost per 1,000 orders from list prices and guessed quantities.',
      '3: A cost per 1,000 orders from measured quantities (`REPORT` lines, consumed capacity, state transitions, the API\'s `Count` metric), priced line by line with dated ap-south-1 prices, plus the fixed monthly items.',
      '4: As 3, plus the largest lever and what changing it would save: Standard against Express workflows, fewer state transitions, Cognito feature plans, log volume, with the effect on cost per 1,000 orders.'
    ] },
    { criterion: 'Tests and documentation', levels: [
      '1: No README, or unit tests that fail.',
      '2: The unit tests pass and the README describes the components, but not the decisions or the results.',
      '3: All unit tests and every `verify.sh` pass; the README holds the access-pattern table, the saga\'s sequence diagram with its description, the decisions with ADR links, the test results and the cost table.',
      '4: As 3, and a reviewer could rebuild and destroy each part from the README; it names what was rehearsed only in AWS Emulator and what ran in your account.'
    ] }
  ],
  readme: `# KiranaLoop Orders: a serverless, event-driven order pipeline on AWS

*Replace every value in square brackets with your own measurement or decision, then delete this line.*

KiranaLoop is a fictional B2B ordering platform for about 20,000 kirana stores in Pune, Hyderabad and Bengaluru. This repository holds the order pipeline I built in Mumbai (\`ap-south-1\`) as project P2 of the course "Cloud Computing on AWS: Solutions Architecture".

## Problem

Store owners order from phones on weak mobile connections, so the same request can arrive twice. The mock UPI gateway declines some payments and times out on others. A festival offer sends many stores after the same 100 bags of atta at once. The pipeline must:

- never sell stock it does not have;
- end every order as confirmed or cleanly failed, with the stock right either way;
- return the same order when a request is repeated;
- tell inventory, notifications and analytics about every order, each of them once, and park any event it cannot process.

## Architecture

Diagram: \`docs/architecture.png\`, drawn with neutral boxes and arrows (no AWS logos or official icons). What it shows, which is also its text description:

- The store app signs in to the Cognito user pool \`kl-store-users\` and calls the HTTP API \`kl-orders-api\` (\`POST /orders\`, \`GET /orders/{id}\`); a JWT authorizer checks every token.
- The Java 25 function \`kl-place-order\` (arm64, SnapStart, alias \`live\`) validates and prices the order, writes it with its \`Idempotency-Key\` record in one transaction to the table \`kl-orders\`, and starts the Standard workflow \`kl-order-saga\`.
- \`kl-orders\` holds stores, stock and orders: \`PK\` and \`SK\`, \`GSI1\` for an order by its ID, and the sparse \`GSI2\` for low stock.
- \`OrderPlaced\` events (source \`kl.orders\`) arrive on the bus \`kl-orders-bus\` [from \`publish.sh\` in the lab, or from the outbox relay]. One rule per consumer delivers them to \`kl-inventory-q\`, \`kl-notifications-q\` and \`kl-analytics-q\`, each with a dead-letter queue after 3 receives; the analytics consumer forwards to the Firehose stream \`kl-orders-raw\` and S3; the archive \`kl-orders-archive\` keeps 30 days.
- Product photos go straight from the phone to the private bucket \`kl-product-images-[suffix]\` through presigned PUT URLs signed by \`kl-images\`; S3 sends each upload's event to \`kl-image-events-q\`.

## The saga

Sequence diagram: \`docs/saga.png\`. What it shows, which is also its text description:

1. The store app sends \`POST /orders\` with its ID token and an \`Idempotency-Key\`.
2. \`kl-place-order\` writes the order (\`PLACED\`) and the key record in one transaction, starts \`kl-order-saga\` and answers 201 with the order ID.
3. ReserveStock takes the stock of every line in one transaction, only if enough is left.
4. MockUpiPayment invokes \`kl-mock-upi-payment\`; a gateway timeout is retried.
5. Paid: ConfirmOrder marks the order \`CONFIRMED\` with the UTR. Declined: ReleaseStock puts the stock back and MarkOrderFailed marks it \`FAILED\`.
6. A repeated request with the same key gets the first answer again, and nothing new starts.

## Access patterns

| # | Access pattern | Request | Key condition | Index | Read units (mine) |
| --- | --- | --- | --- | --- | --- |
| 1 | Store profile | GetItem | \`PK = STORE#ST-PUN-0042\`, \`SK = PROFILE\` | table | [RCU] |
| 2 | A store's orders by date, newest first | Query | \`PK = STORE#ST-PUN-0042 AND SK BETWEEN ORDER#2026-12-01 AND ORDER#2026-12-23~\` | table | [RCU] |
| 3 | An order by its ID | Query | \`GSI1PK = ORDER#ORD-2026-000187 AND GSI1SK = ORDER\` | GSI1 | [RCU] |
| 4 | A store's stock list | Query | \`PK = STORE#ST-PUN-0042 AND begins_with(SK, STOCK#)\` | table | [RCU] |
| 5 | One stock item before reserving it (strongly consistent) | GetItem | \`PK = STORE#ST-PUN-0042\`, \`SK = STOCK#PR-ATTA-5KG\` | table | [RCU] |
| 6 | A store's low-stock items | Query | \`GSI2PK = LOWSTOCK#ST-PUN-0042 AND begins_with(GSI2SK, STOCK#)\` | GSI2 (sparse) | [RCU] |

## Decisions and trade-offs

| Decision | Instead of | Why | What it costs or risks | Record |
| --- | --- | --- | --- | --- |
| One DynamoDB table, \`kl-orders\` | A table per entity, or RDS | Every request of the order path is one key lookup | New access patterns need planning; reporting goes elsewhere | ADR 004 |
| A Step Functions saga with compensation | One function that does everything | Each step runs once, is retried on its own and can be undone | State transitions are billed; the store app sees "placed" before "paid" | ADR 005 |
| EventBridge fan-out to one SQS queue per consumer | SNS to SQS, or direct calls | Consumers fail and catch up independently; archive and replay | At-least-once delivery, so every consumer must be idempotent | ADR 006 |
| An HTTP API with a JWT authorizer | A REST API with a Lambda authorizer | [your reason] | [your trade-off] | [your ADR] |
| SnapStart with priming | Provisioned concurrency | [your reason, with your Restore Duration] | [your trade-off] | [your ADR] |

## Test results

| Test | Result | Evidence |
| --- | --- | --- |
| Oversell, unsafe code: 20 writers, 200 orders, 100 bags | [N] confirmed, [N] bags left | \`./kl-data.sh oversell --unsafe\` |
| Oversell, conditional transaction: 20 writers, 200 orders, 100 bags | [N] confirmed (100 expected), [N] left (0 expected), [N] conflicts retried | \`./kl-data.sh oversell\` |
| The same \`Idempotency-Key\` twice | same order ID [ORD-2026-…], \`Idempotent-Replayed: true\`; a different body: 422 | \`./kl-orders.sh place\` output |
| Declined payment | 201, then \`FAILED\`; atta [N] before and [N] after | saga history, \`./kl-orders.sh stock\` |
| p99 of \`kl-orders-api\` over 5 minutes, one order a second | [X] ms | \`get-metric-statistics\` output |
| Cold start | \`Restore Duration\` [X] ms, \`Duration\` [Y] ms | \`REPORT\` lines |
| Poison message ORD-2026-000199 | 3 receives, then \`kl-inventory-dlq\`; redriven [date], applied once | queue attributes, \`list-message-move-tasks\` |
| Archive replay of ORD-2026-000188 to analytics only | 1 copy in S3 with its replay name; no second SMS | \`./data-lake.sh\` output |

## Cost per 1,000 orders

| Item | Quantity per 1,000 orders | How I measured it | Cost (ap-south-1, prices read on [date]) |
| --- | --- | --- | --- |
| API Gateway HTTP API requests | [N] | the API's \`Count\` metric | [USD] |
| Lambda requests and GB-seconds (arm64) | [N] requests, [N] GB-s | \`REPORT\` lines | [USD] |
| DynamoDB write and read request units | [N] WRU, [N] RRU | consumed capacity in the table's metrics | [USD] |
| Step Functions Standard state transitions | [N] | execution history | [USD] |
| EventBridge events and SQS requests | [N] events, [N] requests | \`publish.sh\` and the queue metrics | [USD] |
| CloudWatch Logs ingestion and data out | [N] GB, [N] GB | log group sizes, response sizes | [USD] |
| **Variable cost per 1,000 orders** | | | **[USD]** |
| Fixed per month: Cognito users above the free tier, alarms, metrics, point-in-time recovery | | | [USD] |

## Deploy and destroy

Prerequisites: an AWS account on the Free plan with the Module 1 budgets; AWS CLI v2 signed in with \`aws login --profile kl-dev --remote\`; JDK 25, Maven, Node.js and the CDK CLI; \`cdk bootstrap\` done once in \`ap-south-1\`; \`KL_SUFFIX\` exported (the same suffix in every lab). Only the Module 7 reporting database bills by the hour: start a timer before \`create-db.sh\`.

\`\`\`bash
cd labs/m08-orders-api
(cd base-cdk && cdk deploy -c expires="$(date -u -d '+2 days' +%F)") && ./seed-stock.sh
(cd starter && mvn -q -B package) && starter/deploy-saga.sh && starter/deploy-api.sh && ./verify.sh
\`\`\`

The storage (\`labs/m06-images\`), data (\`labs/m07-data\`) and events (\`labs/m09-events\`) parts deploy with their own scripts. Destroy each part in the same session:

\`\`\`bash
./cleanup.sh    # in each lab folder; each ends with labs/tools/sweep.sh
\`\`\`

## What I would change next

[Two or three changes, each with its reason and its price, for example the outbox relay, an Express workflow for faster confirmation, or invoices through presigned URLs.]
`
});

COURSE.addProject({
  id: 'p3',
  title: 'Capstone: KiranaLoop Platform on AWS',
  modules: ['m10', 'm11', 'm12', 'm13'],
  problem: `KiranaLoop now has a storefront, an order pipeline and a catalogue service. The capstone runs the whole platform as a production-ready system: recreated from code by a pipeline that nobody can bypass, observed well enough that an injected fault is followed from the alarm to the slow span, secured with least privilege and keys you control, recovered in Hyderabad (\`ap-south-2\`) in a measured drill, and costed per 1,000 orders, all inside the Free plan credits.`,
  features: [
    `**A multi-stack CDK app with tests and cdk-nag.** One AWS CDK app in Java (package \`com.kiranaloop.cdk\`) with four stacks: \`KlNetwork\` (the Module 3 network), \`KlData\` (\`kl-orders\` with both GSIs, point-in-time recovery and its stream, and \`kl-store-users\`), \`KlApi\` (\`kl-orders-api\`, \`kl-place-order\` with SnapStart, \`kl-order-saga\`) and \`KlAsync\` (\`kl-orders-bus\`, its archive, the three queues with DLQs, and the low-stock consumer). Permissions come from grants and aspects tag every resource; the lab's 28 unit tests (one a {{term:snapshot test}} of KlData), your own for the low-stock consumer, and the {{term:cdk-nag}} AWS Solutions checks run before anything reaches AWS, with every acknowledgement carrying its reason on its construct ({{lesson:m11-l3}}, {{lesson:m11-l4}}; decision: [ADR 008](#/reference/adrs?id=adr-008)). The container, observability and recovery layers are built by the scripts and base apps of their labs: the README says which parts are code and which are scripts, and moving the rest into the app is a stretch goal.`,
    `**GitHub Actions deployment through OIDC.** The public repository \`purvammm/kiranaloop-platform\` has two workflows. \`pr.yml\` runs the unit tests and \`cdk synth\` with no AWS access, then \`cdk diff --fail-on destructive\` with the read-only role \`kl-github-readonly\`. \`deploy.yml\` builds once, shows the diff, and deploys exactly that assembly through \`kl-github-deploy\` after you approve the \`production\` environment. Both roles trust the repository by its immutable owner and repository IDs, and the deploy role also requires \`refs/heads/main\`; no AWS keys are stored anywhere ({{term:OIDC deploy role}}, {{lesson:m11-l5}}).`,
    `**The catalogue service on ECS Fargate.** The Java 25 catalogue service is an arm64 image (Amazon Corretto 25 base, user 65534, exec-form entrypoint) in the private ECR repository \`kl-catalogue\` (immutable tags, scan on push, lifecycle rules). It runs as the service \`kl-catalogue\` in \`kl-cluster\`: two Fargate tasks of 0.5 vCPU and 1 GB in the application subnets with no public IP, behind \`kl-alb\`, with the {{term:deployment circuit breaker}} and rollback ({{lesson:m10-l2}}, {{lesson:m10-l3}}; decision: [ADR 007](#/reference/adrs?id=adr-007), which supersedes ADR 003).`,
    `**OpenTelemetry traces, alarms, a dashboard and a runbook.** \`kl-place-order\` writes one JSON log line per request with \`orderId\` and \`traceId\`, and the business metric \`OrdersPlaced\` in {{term:Embedded Metric Format}} under \`KiranaLoop/Orders\`. One trace per order runs from \`kl-place-order\` through every state of \`kl-order-saga\` (in your account with the OpenTelemetry layer and Application Signals). Three alarms notify \`kl-ops-alerts\` on ALARM and on OK: \`kl-order-confirm-p99\`, \`kl-orders-api-p99\` and \`kl-orders-api-5xx\`. The dashboard \`kl-orders\` is exported as JSON, and each alarm has a written {{term:runbook}}: what store owners feel, the evidence to read in order (alarm, metrics, logs, trace), the likely causes and the safe actions ({{lesson:m12-l1}}, {{lesson:m12-l3}}, {{lesson:m12-l4}}).`,
    `**Customer managed KMS keys and rotated secrets.** Re-create the Module 2 key \`alias/kl-app\` and the secret \`kl/orders/db\` (encrypted under that key, readable only by \`kl-app-role\`) with \`labs/m02-permissions/setup-permissions.sh\`. Turn on automatic rotation for the {{term:customer managed key}} by its key ID, because \`aws kms enable-key-rotation\` does not accept an alias; \`aws kms get-key-rotation-status\` then shows \`KeyRotationEnabled\` true. Give the secret a rotation schedule with a rotation function, the four steps of {{lesson:m02-l7}} (create the new value, set it, test it, move \`AWSCURRENT\`), and rotate it once: \`aws secretsmanager describe-secret\` shows \`RotationEnabled\`, \`LastRotatedDate\` and \`NextRotationDate\`. With no database behind \`kl/orders/db\` the set and test steps can only check the new value. To rotate a real password, run AWS's rotation template against the Module 7 reporting database during a session: the function runs in the database's VPC, which has no NAT, so it also needs a Secrets Manager interface endpoint there ({{price:vpc.endpoint.interface.hour}} per AZ). The order path itself holds no secret, because every caller uses an IAM role or a Cognito token ({{lesson:m02-l6}}). The labs teach rotation but do not run it, so this is your own work.`,
    `**GuardDuty findings reviewed.** Turn {{term:Amazon GuardDuty}} on in ap-south-1 for one session, generate sample findings, send those of severity 7 or more through the rule \`kl-guardduty-high\` to the topic \`kl-security-alerts\`, and write down for each finding its type, the resource, what it would mean at KiranaLoop and what you would do. Then switch GuardDuty off and run the sweep ({{lesson:m13-l4}}). AWS lists the GuardDuty trial under the Paid plan, so on the Free plan that session comes out of your credits.`,
    `**A tested DR plan in ap-south-2.** A {{term:pilot light}} in Hyderabad: the storefront bucket replicated to \`kl-storefront-dr-<suffix>\` behind a CloudFront origin group, \`kl-orders\` as a {{term:global table}} with a replica in ap-south-2, the AWS Backup plan \`kl-daily\` copying each recovery point to the vault \`kl-vault-dr\` with one test restore, and a drill with measured RTO and RPO and a written failback plan ({{lesson:m13-l2}}; decision: [ADR 009](#/reference/adrs?id=adr-009)).`,
    `**A Well-Architected risk register.** Review \`kl-platform\` in the Well-Architected Tool with the Framework lens and the Serverless lens, save a milestone, and keep one row per open high or medium risk: the pillar, the question, the evidence, the missing practices, and either one fix with an owner and a date or who accepts the risk until when ({{term:AWS Well-Architected Framework}}, {{lesson:m13-l1}}).`,
    `**A cost report.** The month's bill by cost allocation tag from Cost Explorer, what bills by the hour and what bills per request, the cost per 1,000 orders from measured usage, the biggest lever on it, and the Free plan credits left ({{term:unit economics}}, {{lesson:m13-l5}}).`
  ],
  stack: ['AWS CDK (Java) and AWS CloudFormation', 'GitHub Actions with OIDC (AWS STS)', 'Amazon ECS on AWS Fargate (arm64)', 'Amazon ECR', 'Amazon CloudWatch (metrics, Logs Insights, alarms, dashboards, Application Signals)', 'AWS Distro for OpenTelemetry and AWS X-Ray', 'Amazon SNS', 'AWS KMS', 'AWS Secrets Manager', 'Amazon GuardDuty', 'AWS Backup', 'Amazon DynamoDB global tables', 'Amazon S3 Replication', 'Amazon CloudFront origin groups', 'AWS Well-Architected Tool', 'AWS Cost Explorer'],
  milestones: [
    {
      module: 'm10',
      title: 'M10 containers',
      items: [
        `Run versions 2 and 3 of the catalogue JAR side by side with the Dockerfile's settings: version 3 (\`FAIL_HEALTH=true\`) answers 503 on \`/health\`, and both stop at once on SIGTERM, well inside the task's \`stopTimeout\` ([Module 10 lab](#/learn/m10/lab)).`,
        `Complete the five exercises: the Dockerfile's FROM, USER and ENTRYPOINT, the repository, its two lifecycle rules, the runtime platform with the container health check, and the deployment configuration.`,
        `Create \`kl-catalogue\` (immutable tags, scan on push, lifecycle policy) and push 1.5.0 and 1.6.0 as arm64 images that run as user 65534; pushing 1.6.0 a second time fails, because the tag is immutable.`,
        `Run version 1 as two Fargate tasks behind \`kl-alb\`, then roll out version 2 under the KlLoad probe: the deployment ends \`SUCCESSFUL\` with a circuit breaker count of 0, and the probe sees only 200s.`,
        `Release version 3: it fails its health checks and the circuit breaker rolls the service back to revision 2 by itself (\`ROLLBACK_SUCCESSFUL\`, "deployment failed" in the service events), while the probe still reports \`5xx or no answer: 0\`.`,
        `\`./verify.sh\` prints only PASS lines in your account; \`./cleanup.sh\` scales the service to zero first, then deletes everything, and the sweep is clean.`
      ]
    },
    {
      module: 'm11',
      title: 'M11 infrastructure as code',
      items: [
        `Run the 12 function tests and the 28 app tests, then \`cdk synth\`: no cdk-nag error, and four acknowledgements, each with its reason on its construct ([Module 11 lab](#/learn/m11/lab)).`,
        `Rehearse \`cdk deploy --all\` in AWS Emulator and the pull-request gate: a renamed flow log group passes every unit test, but \`cdk diff --fail-on destructive\` exits 1 because the log group would be replaced.`,
        `Create \`purvammm/kiranaloop-platform\` as a public repository, run \`pipeline-roles.sh\` so that \`kl-github-deploy\` and \`kl-github-readonly\` trust it by its IDs, and protect \`production\` with you as the required reviewer and \`main\` as the only branch.`,
        `Push to main, approve, and time the deploy of the four stacks; then \`./verify.sh\` passes, including a 401 for a request without a token and a test event in all three queues.`,
        `Phase 4 checkpoint: add the low-stock consumer \`kl-low-stock\` (on the \`kl-orders\` stream, with \`kl-low-stock-dlq\`) below the extension point of KlAsync with its own JUnit test, deliver it through a pull request and your approval, and prove it with \`./checkpoint/check.sh\` ([checkpoint](#/learn/m11/checkpoint)).`,
        `\`cdk destroy --all\`, then \`./verify.sh --destroyed\` and \`./checkpoint/check.sh --destroyed\`: no stack, no named resource, a clean sweep.`
      ]
    },
    {
      module: 'm12',
      title: 'M12 observability',
      items: [
        `Build \`kl-place-order\` with \`OrderTelemetry\` (19 unit tests in all): one JSON line per request with \`orderId\` and \`traceId\`, and \`OrdersPlaced\` in EMF with no \`PutMetricData\` call ([Module 12 lab](#/learn/m12/lab)).`,
        `Complete the five exercises and run \`observe.sh\`: 7-day retention on the three log groups, the metric filter, \`kl-ops-alerts\`, the three alarms and the dashboard \`kl-orders\`.`,
        `Deploy in your account with the OpenTelemetry layer and Application Signals, and follow one order from its log line to its metric and its trace.`,
        `Inject a 3-second payment delay (\`./inject-delay.sh 3000\`): \`kl-order-confirm-p99\` goes to ALARM and emails \`kl-ops-alerts\`, \`kl-orders-api-p99\` stays quiet, and the trace puts the slow span under \`kl-order-saga\`; remove the delay and wait for the OK.`,
        `Export the dashboard to \`work/kl-orders-dashboard.json\` and copy it into \`kiranaloop-platform\`; \`./verify.sh\` passes, then \`./cleanup.sh\` before the timer ends.`
      ]
    },
    {
      module: 'm13',
      title: 'M13 DR, governance and cost',
      items: [
        `Opt in to ap-south-2, replicate the storefront bucket to \`kl-storefront-dr-<suffix>\` with a minimum-permission role (delete markers are not replicated), and put both buckets behind one CloudFront origin group that fails over on 403 and on 500, 502, 503 and 504 ([Module 13 lab](#/learn/m13/lab)).`,
        `Add the \`kl-orders\` replica in ap-south-2 and tag it, then run the drill with the probe: cut Mumbai off, decide, fail the orders over, serve from Hyderabad, and fail back once the orders written in Hyderabad are readable in Mumbai.`,
        `\`measure.sh\` turns the probe's log, the heartbeat versions and ReplicationLatency into the drill record, with RTO and RPO for the orders and the storefront and your failback plan; \`./verify.sh\` passes.`,
        `\`./cleanup.sh\` deletes every replica, a second run the next day deletes \`kl-orders\` (the table can be deleted only 24 hours after its replica was added), and \`./verify.sh --after-cleanup\` and the sweep are clean.`,
        `Review \`kl-platform\` in the Well-Architected Tool and export the risk register ({{lesson:m13-l1}}), review GuardDuty's sample findings in one session ({{lesson:m13-l4}}), and write the cost report with the cost per 1,000 orders ({{lesson:m13-l5}}).`,
        `Course final: sit [practice exam 1](#/practice/exam/exam1) ({{fact:values.saa.questions}} questions in {{fact:values.saa.minutes}} minutes), debrief it by domain, and present KiranaLoop in the 45-minute [design review mock interview](#/interview/mock/mock-kl-design-review), scored with its rubric ([final checkpoint](#/learn/m13/checkpoint)).`
      ]
    }
  ],
  acceptance: [
    `**A clean \`cdk deploy\` of all stacks finishes in under 30 minutes.** One run of \`deploy.yml\` in \`purvammm/kiranaloop-platform\` deploys \`KlNetwork\`, \`KlData\`, \`KlApi\` and \`KlAsync\` into the bootstrapped account with no failed resource and no manual step besides your approval, and its \`Deploy to production\` job takes under 30 minutes, the first SnapStart snapshot included. Proved by the job's duration in the run summary and by \`./verify.sh\` in \`labs/m11-cdk\` passing afterwards (all four stacks \`CREATE_COMPLETE\` or \`UPDATE_COMPLETE\`).`,
    `**\`cdk destroy\` leaves zero billable resources.** \`cdk destroy --all\` deletes the four stacks, and \`./verify.sh --destroyed\` finds no stack, no named resource and a clean sweep: \`labs/tools/sweep.sh\` exits 0 in ap-south-1, ap-south-2 and us-east-1. The scripted labs of Modules 10, 12 and 13 end the same way with their \`cleanup.sh\`. The CDK assets in the bootstrap bucket stay until the bucket's 30-day rule removes old versions; the README says so.`,
    `**Every alarm is proven by a fault injection.** Each of the three alarms goes to ALARM because of a fault you injected, notifies \`kl-ops-alerts\`, and returns to OK once you remove it; the alarm history and both emails go into the test report. \`kl-order-confirm-p99\`: \`./inject-delay.sh 3000\` in \`labs/m12-observability\`, the lab's own fault. \`kl-orders-api-5xx\`: deny \`states:StartExecution\` to \`kl-place-order-role\` for a few minutes with \`aws iam put-role-policy --role-name kl-place-order-role --policy-name kl-fault-deny-saga --policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Deny","Action":"states:StartExecution","Resource":"*"}]}'\` while \`./kl-orders.sh load 4 5\` sends an order every 5 seconds: the handler saves each order and answers 503 because its saga cannot start. Then \`aws iam delete-role-policy --role-name kl-place-order-role --policy-name kl-fault-deny-saga\`, and write in the runbook how the orders left \`PLACED\` without a saga are found and finished. \`kl-orders-api-p99\`: slow the synchronous path itself, for example with a delay setting in \`kl-place-order\` like the payment mock's \`KL_PAYMENT_DELAY_MS\`, on a new version behind \`live\`, then point \`live\` back. Proved by \`aws cloudwatch describe-alarm-history --alarm-name <name> --history-item-type StateUpdate\` for each alarm, and by \`./verify.sh\` in \`labs/m12-observability\` for the alarms' metrics, thresholds and actions.`,
    `**The DR drill's RTO is 15 minutes or less, measured.** The drill record that \`measure.sh\` writes (\`~/aws-course/m13-drill/drill-record.md\`, computed by \`rto-rpo.py\` from the probe's log, the heartbeat versions in the replica bucket and ReplicationLatency) shows an RTO of 15 minutes or less for the orders and for the storefront, and an RPO within the targets of {{lesson:m13-l2}}: 15 minutes for orders, a day for the storefront. Proved by the record and by \`./verify.sh\` in \`labs/m13-dr-drill\`, which checks that the record holds the four values of \`drill-result.json\` and a failback plan of at least four numbered steps.`,
    `**Total spend stays inside the Free plan credits.** At the end of the capstone the account is still on the Free plan with credits left, and the Cost Explorer total for the course months is below the credits you received. Proved by \`aws freetier get-account-plan-state --region us-east-1 --query '[accountPlanType, accountPlanStatus, accountPlanRemainingCredits.amount]' --output text\` (FREE, ACTIVE and the credits left) and the Cost Explorer monthly totals. A new account gets {{fact:values.freePlan.creditsAtSignup}} USD of credits at sign-up and can earn up to {{fact:values.freePlan.creditsEarnMax}} USD more. If you did the optional Paid plan extension of Module 13, show instead that the total stayed below your credits.`
  ],
  stretch: [
    `**A written 7R migration plan.** Write a migration plan for a fictional on-premises Java application, such as DistriBill from {{lesson:m13-l6}}: one of {{term:the 7 Rs}} for each component with its reason, the migration waves, the tools (AWS Transform MGN, AWS DMS), and for each component its Azure and Google Cloud equivalents from the [service map](#/reference/service-map), with what really differs (identity, networking, managed Kubernetes).`,
    `**Everything in the CDK app.** Bring the scripted layers into the app: a stack for the catalogue service (the ECR repository and the Fargate service with the circuit breaker behind \`kl-alb\`), the Module 12 alarms and dashboard as constructs (the lab suggests a \`Dashboard\` construct), and the replication rule and origin group of Module 13, with tests and cdk-nag, so that \`cdk destroy --all\` removes the whole platform.`,
    `**Failover without a person.** The drill's RTO for orders was mostly your decision time. Add what would move the order API without waiting for you (a Route 53 health check, an ARC routing control, or an alarm that pages and opens the runbook), and write down what a flapping health check would do to writes landing in both Regions during the evening rush ({{lesson:m13-l2}}).`,
    `**A second environment.** Answer the Module 11 lab's reflection in code: a copy of the app for each pull request, with a stage in every name or a second account with its own bootstrap and deploy role, and what that does to the fixed names the lab scripts expect ({{lesson:m13-l3}} for the multi-account option).`
  ],
  publish: [
    `The public repository \`purvammm/kiranaloop-platform\` from Module 11: the CDK app and its tests, both workflows, the low-stock consumer, \`observability/kl-orders-dashboard.json\`, the runbooks, the drill record and the README below. No keys, tokens or secrets in any file; role ARNs live in repository variables.`,
    `The README from the template below: the architecture diagram with its text description, the ADRs (the nine course ADRs adapted to what you built, plus your own), the Well-Architected risk register, the RPO and RTO results, the cost per 1,000 orders, and how to run and destroy everything.`,
    `A 5-minute demo video: the architecture in one minute, a pull request blocked by \`cdk diff --fail-on destructive\`, an approved deploy, an injected fault followed from the alarm to the trace, the circuit breaker rolling back version 3, the drill's numbers, and \`cdk destroy --all\` with a clean sweep.`,
    `The test report: unit test counts, the cdk-nag acknowledgements with their reasons, the deploy duration, the alarm histories of the three fault injections, the service events of the rollback, the drill record, the GuardDuty findings you reviewed, the key rotation status and the final sweep.`
  ],
  bullets: [
    'Defined a [N]-stack AWS environment in CDK (Java) with [N] unit tests and policy checks, deployed through GitHub Actions with OIDC and no long-lived keys.',
    'Designed and tested a cross-Region DR plan (Mumbai to Hyderabad) with a measured RTO of [X] minutes and RPO of [Y] seconds.',
    'Instrumented a serverless order path with structured logs, a business metric, OpenTelemetry traces and [N] alarms, each proven by an injected fault; a 3-second payment slowdown paged within [X] minutes and was traced to its span.'
  ],
  rubric: [
    { criterion: 'Infrastructure as code, delivery and tests', levels: [
      '1: Resources were created by hand or by scripts nobody else could run; no tests.',
      '2: The CDK app synthesises and deploys, but tests are few, cdk-nag findings are suppressed without reasons, or deploys run from a laptop with stored keys.',
      '3: Four stacks with the lab\'s 28 tests and your own passing (a snapshot included), cdk-nag clean with a reason on every acknowledgement, deploys only through `deploy.yml` after approval with OIDC, a pull request blocked by a destructive diff, and a measured deploy under 30 minutes.',
      '4: As 3, plus the scripted layers moved into the app with their own tests, or a second environment, and a `cdk destroy --all` that leaves nothing, shown by the sweep.'
    ] },
    { criterion: 'Observability and operations', levels: [
      '1: No alarms, or alarms that nobody has seen fire.',
      '2: Alarms and a dashboard exist, but only one was ever tested, and there is no runbook.',
      '3: All three alarms proven by injected faults with their ALARM and OK history; JSON logs with `orderId` and `traceId`; a trace from `kl-place-order` through the saga showing the slow span; the dashboard exported as JSON; a runbook for each alarm.',
      '4: As 3, plus what the alarms would miss and the alarm you added for it (a saga that never closes, no traffic at all), and an incident write-up from alarm to cause with timestamps.'
    ] },
    { criterion: 'Reliability and recovery evidence', levels: [
      '1: A DR strategy is named, but nothing was tested.',
      '2: The replicas exist, but no drill was run, or its numbers were estimated.',
      '3: A drill record from `measure.sh` with RTO and RPO for orders and storefront inside the targets, a failback plan, the circuit breaker rollback of version 3, and a test restore from AWS Backup.',
      '4: As 3, plus the gaps you found and closed: which orders would be lost and how they are re-entered, what automation would cut the RTO, and a second drill that shows the change.'
    ] },
    { criterion: 'Security', levels: [
      '1: Long-lived keys exist, or a role or bucket allows far more than it needs.',
      '2: OIDC and least-privilege roles are in place, but the evidence is the code alone; no review of findings, no key or secret checks.',
      '3: The deploy role trusts the repository by ID, the `production` environment and `main`; grants only; the key rotation status and a completed secret rotation shown; GuardDuty sample findings reviewed and GuardDuty switched off afterwards; cdk-nag reasons that a reviewer can check.',
      '4: As 3, plus the security rows of the risk register with owners and dates, and one improvement made and verified (for example `kl-orders` under a customer managed key, a tighter trust policy, or a Config rule).'
    ] },
    { criterion: 'Cost evidence', levels: [
      '1: No cost figures.',
      '2: List-price estimates only.',
      '3: The bill by tag from Cost Explorer, the cost per 1,000 orders from measured usage with dated prices, what bills by the hour and what per request, and the credits left from `GetAccountPlanState`.',
      '4: As 3, plus the biggest lever priced and acted on (for example log retention, state transitions, Fargate size or Cognito plan), with the cost per 1,000 orders before and after.'
    ] },
    { criterion: 'Architecture, decisions and documentation', levels: [
      '1: A list of services and no diagram.',
      '2: A diagram and a README, but no ADRs, risks or numbers.',
      '3: The README template filled in: a diagram with its text description, ADRs that match what was built (ADR 003 superseded by ADR 007), the Well-Architected risk register, the RPO and RTO results, the cost per 1,000 orders and how to run and destroy it; the demo video shows each claim.',
      '4: As 3, and a reviewer could defend the design from the README alone: every number has its evidence, every risk has an owner or an acceptance, and the design review mock scored 3 or more on every criterion.'
    ] }
  ],
  readme: `# KiranaLoop Platform on AWS

*Replace every value in square brackets with your own measurement or decision, then delete this line.*

KiranaLoop is a fictional B2B ordering platform for about 20,000 kirana stores in Pune, Hyderabad and Bengaluru. This repository runs the whole platform on AWS as the capstone (P3) of the course "Cloud Computing on AWS: Solutions Architecture": recreated from code, observed, secured, recovered in a second Region and costed. Home Region: Mumbai (\`ap-south-1\`). Recovery Region: Hyderabad (\`ap-south-2\`). Demo video: [link].

## Problem

The platform must take orders from thousands of stores without overselling, survive the loss of an instance, an AZ or the whole home Region, and be rebuilt, changed and destroyed only through reviewed code. It must tell the person on call what broke and why, keep secrets and keys under control, and cost a known amount per 1,000 orders, inside the AWS Free plan credits.

## Architecture

Diagram: \`docs/architecture.png\`, drawn with neutral boxes and arrows (no AWS logos or official icons). What it shows, which is also its text description:

- **Edge:** CloudFront [with the web ACL \`kl-edge-acl\` from P1] serves the storefront from \`kl-storefront-[suffix]\` through origin access control; an origin group fails over to the replica \`kl-storefront-dr-[suffix]\` in \`ap-south-2\`.
- **Network:** \`kl-vpc\` (\`10.20.0.0/16\`) in two AZs with public, private and isolated subnets, no NAT gateway, gateway endpoints for S3 and DynamoDB (stack \`KlNetwork\`).
- **Catalogue service:** the ECS service \`kl-catalogue\` in \`kl-cluster\`, two Fargate tasks (arm64, 0.5 vCPU, 1 GB) behind \`kl-alb\`, images from the ECR repository \`kl-catalogue\`, with the deployment circuit breaker.
- **Order API:** \`kl-orders-api\` with a JWT authorizer for \`kl-store-users\`, the Java 25 function \`kl-place-order\` with SnapStart, and the saga \`kl-order-saga\` (stack \`KlApi\`).
- **Data:** the table \`kl-orders\` with \`GSI1\` and the sparse \`GSI2\`, point-in-time recovery and a replica in \`ap-south-2\` (stack \`KlData\`); AWS Backup plan \`kl-daily\` with copies in \`kl-vault-dr\`.
- **Events:** \`kl-orders-bus\` with its archive, the queues \`kl-inventory-q\`, \`kl-notifications-q\` and \`kl-analytics-q\` with their DLQs, and the low-stock consumer \`kl-low-stock\` on the table's stream (stack \`KlAsync\`).
- **Delivery:** GitHub Actions in \`purvammm/kiranaloop-platform\`: \`pr.yml\` with \`kl-github-readonly\`, \`deploy.yml\` with \`kl-github-deploy\` after approval of \`production\`, both through OIDC.
- **Observability:** JSON logs, \`OrdersPlaced\` in \`KiranaLoop/Orders\`, traces through OpenTelemetry, three alarms to \`kl-ops-alerts\`, the dashboard \`kl-orders\`.

## What is code and what is not

| Part | Built by | Tested by |
| --- | --- | --- |
| Network, data, order API, events (\`KlNetwork\`, \`KlData\`, \`KlApi\`, \`KlAsync\`) | the CDK app, deployed by \`deploy.yml\` | [N] unit tests, cdk-nag, \`verify.sh\` |
| Catalogue service on Fargate | [the Module 10 scripts and base app, or your stack] | \`verify.sh\` in the Module 10 lab |
| Alarms, dashboard, telemetry settings | [the Module 12 scripts, or your constructs] | the three fault injections |
| Replication, origin group, global table replica | [the Module 13 scripts, or your constructs] | the drill and \`verify.sh\` |

## Decisions

| ADR | Decision | Status |
| --- | --- | --- |
| ADR 001 | One Free plan account: an IAM user with \`aws login\` and roles, not IAM Identity Center | Accepted |
| ADR 002 | Private subnets reach AWS services through VPC endpoints, not a NAT gateway | Accepted |
| ADR 003 | The catalogue service on an Auto Scaling group of Graviton instances | Superseded by ADR 007 |
| ADR 004 | Stores, orders and stock in one DynamoDB table, \`kl-orders\` | Accepted |
| ADR 005 | Each order placed by the Step Functions saga \`kl-order-saga\`, with compensation | Accepted |
| ADR 006 | \`OrderPlaced\` fanned out through \`kl-orders-bus\` to one SQS queue per consumer | Accepted |
| ADR 007 | The catalogue service on ECS with Fargate, not on EKS | Accepted |
| ADR 008 | The platform as one AWS CDK app in Java, not Terraform | Accepted |
| ADR 009 | Recovery in Hyderabad with a pilot light | Accepted |
| [ADR 010] | [your own decision, for example how the alarms are tested] | [status] |

## Well-Architected risks

Review of the workload \`kl-platform\` with the Framework lens and the Serverless lens, milestone [name], [date].

| Risk and pillar | Question | Evidence | Fix, owner and date, or accepted until |
| --- | --- | --- | --- |
| [HRI or MRI, pillar] | [question] | [what the review found] | [one change, owner, date] |
| [HRI or MRI, pillar] | [question] | [what the review found] | [who accepts it, why, until when] |

## Recovery: RPO and RTO

| Component | Target RPO | Target RTO | Measured RPO | Measured RTO | Evidence |
| --- | --- | --- | --- | --- | --- |
| Order API and \`kl-orders\` | 15 minutes | 1 hour (project criterion: 15 minutes) | [seconds] | [minutes] | drill record, ReplicationLatency |
| Storefront | 1 day | 15 minutes | [seconds] | [minutes] | drill record, heartbeat versions |

Orders lost in the drill and how they would be re-entered: [your answer]. Failback plan: \`docs/failback-plan.md\`.

## Cost

| Item | How it bills | Measured |
| --- | --- | --- |
| Load balancer, public IPv4, interface endpoints, Fargate tasks | per hour while they exist | [USD per hour] |
| Requests, transitions, events, log GB | per use | [USD per 1,000 orders] |
| Alarms, dashboard, keys, secrets | per month, prorated | [USD per month] |
| **Cost per 1,000 orders** | variable plus a share of the fixed items | **[USD]** |
| Total for the course months, and Free plan credits left | Cost Explorer, GetAccountPlanState | [USD], [USD left] |

How I measured it: [Cost Explorer by tag for which dates, the usage per order from which metrics, prices read on which date].

## How to run it

Prerequisites: the account on the Free plan with the Module 1 budgets; \`ap-south-2\` enabled; AWS CLI v2 with \`aws login --profile kl-dev --remote\`; JDK 25, Maven, Node.js and the CDK CLI; \`cdk bootstrap\` done in \`ap-south-1\`; the repository variables and the \`production\` environment set up by \`pipeline-roles.sh\`.

1. Merge to \`main\` and approve the \`production\` deployment in GitHub Actions: \`deploy.yml\` deploys the four stacks.
2. Run \`./verify.sh\` in \`labs/m11-cdk\`.
3. Bring up the catalogue service, the observability layer and the DR layer with [their scripts or your stacks].

## How to destroy it

\`\`\`bash
cdk destroy --all                                          # in this repository, signed in as yourself
cd ~/aws-course/labs/m11-cdk && ./verify.sh --destroyed    # no stack, no named resource, a clean sweep
\`\`\`

Then run \`./cleanup.sh\` in each scripted lab folder; each ends with \`labs/tools/sweep.sh\`. The table \`kl-orders\` can be deleted only 24 hours after its replica was added, so the Module 13 clean-up runs twice. CDK assets stay in the bootstrap bucket until its 30-day rule removes them.

## Test report

| Test | Result | Evidence |
| --- | --- | --- |
| Unit tests and cdk-nag | [N] tests pass; [N] acknowledgements, each with a reason | \`mvn test\`, \`cdk synth\` output |
| Deploy of all four stacks through the pipeline | [minutes] (under 30) | run summary |
| Destructive change in a pull request | blocked: \`cdk diff --fail-on destructive\` exit 1 | pull request checks |
| Circuit breaker on a broken version | \`ROLLBACK_SUCCESSFUL\` in [minutes], probe 5xx [N] | service events, probe |
| \`kl-order-confirm-p99\` under a 3-second payment delay | ALARM after [minutes], OK after [minutes] | alarm history, emails, trace |
| \`kl-orders-api-5xx\` under a denied StartExecution | ALARM after [minutes] | alarm history |
| \`kl-orders-api-p99\` under [your fault] | ALARM after [minutes] | alarm history |
| DR drill | orders RTO [X], RPO [Y]; storefront RTO [X], RPO [Y] | drill record |
| Key and secret rotation | \`KeyRotationEnabled\` [true or false]; secret last rotated [date], next [date] | \`get-key-rotation-status\` and \`describe-secret\` output |
| GuardDuty sample findings reviewed | [N] findings, [N] high; GuardDuty switched off | notes, sweep |
| Destroy | sweep: [nothing billable found] | sweep output |
`
});
