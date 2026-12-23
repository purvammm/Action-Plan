COURSE.addLessons('m01', [{
  id: 'm01-l2',
  num: '1.2',
  title: 'Global infrastructure and choosing a Region',
  minutes: 60,
  label: 'Core',
  prereqs: ['m01-l1'],
  exam: ['2.2', '3.4', '4.4'],
  simple: `AWS runs its services in Regions: separate geographic areas such as Mumbai (ap-south-1) and Hyderabad (ap-south-2). Each Region contains several Availability Zones, which are independent data centre groups a few kilometres apart, so one fire or power cut does not take everything down. You choose the Region for each workload, and your data stays there unless you move it.`,
  analogy: {
    text: `Picture a distributor that serves kirana stores across Maharashtra. It keeps its stock in Mumbai (the Region), spread across three warehouses in different parts of the city with separate power lines and flood risk (the Availability Zones), linked by its own fast trucks. Small pick-up points near the stores (edge locations) hand over the most popular items quickly. If the company opens a second hub in Hyderabad, that hub runs independently: stock only moves there if the company decides to send it.`,
    limit: `Unlike trucks, AZs are linked by private fibre with very low latency, so you can run one application across them almost as if they were one data centre; and a Region's boundary is a legal and technical boundary, not just a city limit.`
  },
  how: [
    `### Regions, Availability Zones and edge locations
A **Region** is a geographic area with its own isolated copy of the AWS services, its own endpoints (for example \`dynamodb.ap-south-1.amazonaws.com\`) and its own control plane. Regions are deliberately independent: a problem in one should not spread to another, and AWS does not copy your data between Regions unless you configure it (S3 replication, DynamoDB global tables, backups).

An **Availability Zone (AZ)** is one or more discrete data centres inside a Region, with redundant power, cooling and networking, physically separated from the other AZs but connected to them by high-bandwidth, low-latency links. Mumbai has three AZs. The rule that runs through the whole course: **put anything that matters in at least two AZs**, so the failure of one data centre is an inconvenience rather than an outage.

**Edge locations** are much smaller sites in many more cities. They run Amazon CloudFront (content delivery), Route 53 (DNS) and AWS Global Accelerator, so users connect to a nearby point and the traffic then rides the AWS network. You will use them in Module 4.

Two more options exist for special cases: **Local Zones** (a small set of services, such as EC2 and EBS, placed in a large city for single-digit-millisecond latency to users there) and **AWS Outposts** (AWS hardware racked in your own data centre). Most workloads, including KiranaLoop, need neither.`,
    { type: 'diagram', id: 'm01-l2-d1', title: 'KiranaLoop on the AWS global infrastructure',
      desc: 'Two Region boxes. The Mumbai Region ap-south-1 contains three Availability Zones, aps1-az1, aps1-az2 and aps1-az3, with the KiranaLoop application running in two of them. The Hyderabad Region ap-south-2 is opt-in and holds the recovery copy. Store owners in Pune, Hyderabad and Bengaluru connect first to a nearby edge location, which forwards requests over the AWS network to Mumbai. A dashed arrow shows data replicated from Mumbai to Hyderabad only because KiranaLoop configures it.',
      w: 6, h: 3,
      groups: [
        { label: 'Mumbai · ap-south-1 (home Region)', from: [2, 0], to: [4, 2], kind: 'region' },
        { label: 'Hyderabad · ap-south-2 (opt-in, recovery)', from: [5, 0], to: [5, 2], kind: 'region' }
      ],
      nodes: [
        { id: 'stores', label: 'Store owners', sub: 'Pune · Hyderabad · Bengaluru', icon: 'users', at: [0, 1] },
        { id: 'edge', label: 'Edge location', sub: 'CloudFront, Route 53', icon: 'cdn', at: [1, 1] },
        { id: 'az1', label: 'AZ aps1-az1', sub: 'app + data', icon: 'server', at: [2, 0], tone: 'accent' },
        { id: 'az2', label: 'AZ aps1-az2', sub: 'app + data', icon: 'server', at: [3, 1], tone: 'accent' },
        { id: 'az3', label: 'AZ aps1-az3', sub: 'spare capacity', icon: 'server', at: [4, 2], tone: 'muted' },
        { id: 'dr', label: 'Recovery copy', sub: 'replicas, backups', icon: 'backup', at: [5, 1] }
      ],
      edges: [
        { from: 'stores', to: 'edge', label: 'nearby' },
        { from: 'edge', to: 'az1', label: 'AWS network' },
        { from: 'az1', to: 'az2', label: 'low-latency link', dir: '<->' },
        { from: 'az2', to: 'dr', label: 'only if configured', style: 'dashed' }
      ] },
    `### AZ names are per account; AZ IDs are not
In your account, \`ap-south-1a\` might be a different physical zone from \`ap-south-1a\` in a colleague's account: AWS maps the letter names to physical zones independently per account to spread load. The **AZ ID** (\`aps1-az1\`) is the same everywhere. Use AZ IDs when you coordinate across accounts, for example when you share subnets or place a client next to a service in another account.

### Opt-in Regions
Regions launched after 20 March 2019 are **disabled by default**; you enable them per account before you can create anything there. Hyderabad (ap-south-2) is one of them. Until you enable it, calls to its endpoints fail, which is also a useful guardrail: nobody can accidentally start resources in a Region you never use. Mumbai (ap-south-1) is enabled by default.

### Choosing a Region: four questions
1. **Latency.** Where are the users and the systems you talk to? KiranaLoop's stores are in Pune, Hyderabad and Bengaluru, so an Indian Region keeps round trips short. Measure rather than guess (the example below shows how).
2. **Data residency and compliance.** India's Digital Personal Data Protection Act, 2023 (DPDP Act) governs personal data of people in India; it permits transfers abroad except to countries the government restricts, while sector rules can be stricter (the Reserve Bank of India, for example, requires payment system data to be stored in India). This is awareness, not legal advice: a company asks its counsel. Keeping KiranaLoop's data in India makes those conversations simple.
3. **Service and feature availability.** New services and features often reach large Regions first. Check that every service you plan to use exists in the Region (and in your DR Region) before you commit.
4. **Price.** The same resource can cost different amounts in different Regions, and moving data *between* Regions costs money: Mumbai to Hyderabad is {{price:data.interregion.gb}}. Compare in the AWS Pricing Calculator, never by assumption.

KiranaLoop's decision (recorded as an architecture decision record in Module 13): **ap-south-1 as the home Region** (lowest latency for its stores, the widest service list in India, data stays in India) and **ap-south-2 as the recovery Region** (far enough from Mumbai to avoid a shared disaster, still in India for residency, opt-in so it stays empty until needed).`,
    { type: 'table', caption: 'Region decision for KiranaLoop', head: ['Question', 'ap-south-1 (Mumbai)', 'ap-south-2 (Hyderabad)', 'A Region outside India'], rows: [
      ['Latency to stores in Pune, Hyderabad, Bengaluru', 'Low', 'Low', 'Higher (international links)'],
      ['Data stays in India', 'Yes', 'Yes', 'No: needs a legal review'],
      ['Service availability', 'Widest in India', 'Smaller list: check each service', 'Varies'],
      ['Enabled by default', 'Yes', 'No (opt-in)', 'Depends on the Region'],
      ['Role for KiranaLoop', 'Home Region', 'Disaster recovery', 'Not used']
    ] }
  ],
  examples: [
    {
      title: 'Ask the API about Regions and Availability Zones',
      intro: `These commands run against AWS Emulator, which mirrors the shape of the real responses. You list the AZs in Mumbai with their AZ IDs, check which South Asia Regions are enabled for this account, and read the opt-in status of Hyderabad.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `aws ec2 describe-availability-zones --region ap-south-1 \\
  --query 'AvailabilityZones[].[ZoneName,ZoneId,State]' --output table
aws ec2 describe-regions --all-regions \\
  --query "Regions[?starts_with(RegionName,'ap-south-')].[RegionName,OptInStatus]" --output text
aws account get-region-opt-status --region-name ap-south-2`, run: { id: 'm01-l2-regions', env: 'emulator', transcript: true } }
      ],
      after: `Mumbai shows three AZs, and each has an AZ ID (aps1-az1 to aps1-az3) next to its account-specific name. Hyderabad reports \`not-opted-in\` and \`DISABLED\`: in Module 13 you enable it (\`aws account enable-region --region-name ap-south-2\`) before the disaster recovery drill.`
    },
    {
      title: 'Measure latency to Regional endpoints from WSL',
      intro: `Latency is the first Region question, and you can measure it from your own laptop with \`curl\`: the time to open a TCP connection to a service endpoint is close to one network round trip. Run it from WSL at home in India to see real numbers for Mumbai, Hyderabad and a far-away Region.`,
      tabs: [
        { label: 'bash (WSL)', lang: 'bash', code: `for r in ap-south-1 ap-south-2 eu-west-1 us-east-1; do
  t=$(curl -o /dev/null -s -w '%{time_connect}' "https://dynamodb.$r.amazonaws.com/")
  printf '%-12s %6.1f ms\\n' "$r" "$(echo "$t * 1000" | bc -l)"
done`, illustrative: 'The result depends on where you run it; the build sandbox is not in India, so its numbers would mislead. Run it from WSL at home and compare the four lines.' }
      ],
      after: `Expect Mumbai and Hyderabad to be close to each other from most Indian cities, and Europe or the US to be many times slower. Several round trips per page multiply the gap, which is why KiranaLoop serves Indian stores from India.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `A teammate runs \`aws ec2 run-instances --region ap-south-2 …\` in KiranaLoop's account before anyone has enabled Hyderabad. What happens?`, options: [
      { text: 'The call fails: the Region is not enabled for the account, so its endpoints reject the request', correct: true, why: 'Opt-in Regions must be enabled first; until then requests to them fail with an authorisation-style error.' },
      { text: 'AWS enables the Region automatically and starts the instance', correct: false, why: 'Enabling a Region is a deliberate account action, never automatic.' },
      { text: 'The instance starts in Mumbai instead', correct: false, why: 'AWS never silently changes the Region of a request.' }
    ] },
    { type: 'fill', prompt: `Fill in the blanks. Account-specific AZ names look like ___ ; AZ IDs, which are the same in every account, look like ___ .`, answers: [['ap-south-1a', 'ap-south-1b', 'ap-south-1c'], ['aps1-az1', 'aps1-az2', 'aps1-az3']], explain: 'Use AZ IDs when coordinating with another account: the letter names can map to different physical zones in different accounts.' },
    { type: 'open', prompt: `KiranaLoop plans a supplier portal for distributors in the Netherlands and Germany, with their personal data under the GDPR. Recommend a Region and justify it with the four questions (latency, residency and compliance, service availability, price).`, checklist: ['Picks an EU Region (for example eu-central-1 Frankfurt or eu-west-1 Ireland) and says why', 'Mentions GDPR and that legal advice confirms the choice', 'Checks that every planned service exists in that Region', 'Mentions the cost of data moving between India and the EU'],
      model: `Choose an EU Region such as Frankfurt (eu-central-1), close to the users and inside the EU for GDPR. Confirm with counsel. Check that the services planned (for example Cognito, Lambda, DynamoDB) exist there and in an EU recovery Region. Keep Indian store data in Mumbai and send only what the portal needs between Regions, because inter-Region data transfer is charged and adds legal review.` }
  ],
  mistakes: [
    { mistake: `Deploying everything in one AZ because it is simpler and cheaper.`, fix: `Use at least two AZs for anything customers depend on. The extra cost is usually small (inter-AZ traffic at {{price:data.interaz.gb}} each way) compared with an outage.` },
    { mistake: `Assuming ap-south-1a in your account is the same data centre as ap-south-1a in a partner's account.`, fix: `Coordinate with AZ IDs (aps1-az1) when you share subnets or co-locate across accounts.` },
    { mistake: `Defaulting to us-east-1 because tutorials use it.`, fix: `Choose by latency, residency, service availability and price. For Indian users and data, start from ap-south-1.` },
    { mistake: `Forgetting that resources in other Regions keep running and billing.`, fix: `Use few Regions, keep opt-in Regions disabled until needed, and run the clean-up sweep (lesson 1.4) across every Region you use.` },
    { mistake: `Assuming every service and feature exists in every Region.`, fix: `Check the Regional services list (or the SSM public parameter /aws/service/global-infrastructure/regions/<region>/services) for your home and DR Regions before you design.` }
  ],
  production: [
    `Teams treat the Region as a sticky decision: data gravity, compliance approvals and DNS all build up around it, so moving later is a project. Multi-AZ is the default for production; multi-Region is a deliberate, costed choice for disaster recovery or global users, because it doubles a lot of infrastructure and adds data transfer and consistency problems.

Platform teams restrict where people can create resources. In a multi-account setup an SCP can deny every action outside the approved Regions using the \`aws:RequestedRegion\` condition key (you will write one in Module 2), with exceptions for global services. Cost reviews check for forgotten resources in unused Regions, and observability dashboards are built per Region so that a regional incident is visible as one.`
  ],
  deeper: [
    `### Global services and where their control planes live
Some services are global rather than Regional: IAM, Route 53, CloudFront, AWS Organizations. Their data is replicated worldwide, but their control planes (the APIs that change configuration) are often hosted in us-east-1. AWS designs them to be **statically stable**: if the control plane is impaired, the data plane (DNS answers, sign-in with existing credentials, CloudFront serving) keeps working. The lesson for your designs: avoid depending on control-plane calls during recovery (for example, creating new resources in the middle of a failover); provision what you need in advance.

### Partitions
ARNs start with a partition: \`aws\` for standard Regions, \`aws-cn\` for China and \`aws-us-gov\` for GovCloud (US). Partitions are fully separate: an IAM role in one cannot be used in another. This is why ARNs in CDK templates use \`\${AWS::Partition}\` instead of a hard-coded \`aws\`.

### AZ capacity
An AZ can occasionally run short of a particular instance type. Designs that can use several instance types and any of the Region's AZs (Module 5) ride through that; designs pinned to one type in one AZ do not.`
  ],
  interview: {
    answer: `I choose a Region by four things: latency to users and dependent systems, data residency and compliance, whether every service and feature I need is available there and in my recovery Region, and price, including data transfer between Regions. Inside the Region I always design across at least two Availability Zones, which are independent data centre groups connected by low-latency links. For KiranaLoop that means Mumbai, ap-south-1, for production because the stores and the data are in India, and Hyderabad, ap-south-2, as an opt-in recovery Region that stays disabled until we need it.`,
    followups: [
      { q: 'Why use AZ IDs instead of AZ names?', a: 'AZ names are mapped to physical zones independently in each account; AZ IDs such as aps1-az1 identify the same physical zone in every account, so they are what you use when coordinating across accounts.' },
      { q: 'When would you go multi-Region?', a: 'When the business needs to survive the loss of a whole Region within a strict RTO, or serves users far apart. It is costed explicitly because it duplicates infrastructure and adds data transfer and consistency trade-offs.' }
    ]
  },
  recall: {
    line: 'Region = isolated geography you choose; AZ = independent data centres inside it; design across two or more AZs.',
    cards: [
      { front: 'Four questions for choosing a Region', back: 'Latency, data residency and compliance, service and feature availability, price (including inter-Region data transfer).' },
      { front: 'What is an opt-in Region?', back: 'A Region launched after 20 March 2019, disabled by default until the account enables it. ap-south-2 (Hyderabad) is one.' },
      { front: 'AZ name vs AZ ID', back: 'Names (ap-south-1a) are mapped per account; IDs (aps1-az1) are the same physical zone in every account.' }
    ]
  },
  quick: [
    { id: 'm01-l2-q1', type: 'single', stem: 'KiranaLoop wants its order service to survive the loss of one data centre. What is the minimum design?', options: [
      { text: 'Run it in at least two Availability Zones in ap-south-1', correct: true, why: 'Multi-AZ protects against the failure of one AZ without the cost and complexity of multi-Region.' },
      { text: 'Run it in two Regions', correct: false, why: 'That protects against a Regional failure too, but it is more than the requirement and costs far more.' },
      { text: 'Use a larger instance', correct: false, why: 'A bigger single instance is still a single point of failure.' }
    ] },
    { id: 'm01-l2-q2', type: 'multi', stem: 'Which statements about Regions are true? Choose two.', options: [
      { text: 'AWS does not copy your data to another Region unless you configure it', correct: true, why: 'Replication across Regions is always something you set up (S3 replication, global tables, backup copies).' },
      { text: 'Data transfer between Regions is charged', correct: true, why: 'Inter-Region transfer has a per-GB price, for example Mumbai to Hyderabad.' },
      { text: 'Every AWS service is available in every Region', correct: false, why: 'Availability varies; always check both the home and the DR Region.' },
      { text: 'Opt-in Regions are enabled automatically the first time you use them', correct: false, why: 'You must enable them explicitly.' }
    ] },
    { id: 'm01-l2-q3', type: 'short', stem: 'What is the Region code for Hyderabad?', accept: ['ap-south-2'], explain: 'Hyderabad is ap-south-2, an opt-in Region; Mumbai is ap-south-1.' }
  ],
  refs: [
    { title: 'Regions and Availability Zones (AWS documentation)', url: 'https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html' },
    { title: 'Availability Zone IDs for your AWS resources', url: 'https://docs.aws.amazon.com/ram/latest/userguide/working-with-az-ids.html' },
    { title: 'Enable or disable AWS Regions in your account', url: 'https://docs.aws.amazon.com/accounts/latest/reference/manage-acct-regions.html' }
  ]
}]);
