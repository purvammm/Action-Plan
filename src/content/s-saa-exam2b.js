/* SAA-C03 practice exam 2, second half (writer task saa2b): domain 3 (Design High-Performing Architectures)
   and domain 4 (Design Cost-Optimized Architectures), questions saa2-038 to saa2-065. The domain 1 and 2 half
   (saa2-001 to saa2-037) is in s-saa-exam2a.js.
   28 original questions: domain 3 x15 (3.1 x2, 3.2 x3, 3.3 x4, 3.4 x2, 3.5 x4) and domain 4 x13
   (4.1 x4, 4.2 x3, 4.3 x3, 4.4 x3), interleaved; four multiple-response questions, so exam 2 has nine.
   Scenarios differ from practice exam 1 (s-saa-tasks-exam1.js), the first half of exam 2 and the domain drills
   (s-saa-drills.js). Facts checked on official pages on 27 December 2026; sources in research/modules/saa2b.md. */

COURSE.addSaa([
  { id: 'saa2-038', set: 'exam2', domain: 3, task: '3.1', type: 'single',
    stem: `A Lucknow ed-tech company runs its learning platform on Linux EC2 instances in an Auto Scaling group across three Availability Zones. The instances share course videos, slides and submitted assignments on an Amazon EFS Regional file system (General Purpose performance mode, Bursting throughput) that holds about 300 GiB. For most of the month the file system is nearly idle, but on result days and in the first week of each semester throughput demand jumps for a few hours to many times the usual level; the file system runs out of burst credits and pages time out. The company wants the file system to keep up with these peaks automatically, without paying for peak throughput all month and without changing the application. Which solution meets these requirements?`,
    keywords: ['keep up with these peaks automatically', 'without paying for peak throughput all month', 'without changing the application'],
    options: [
      { text: `Switch the file system's throughput mode to Elastic throughput.`, correct: true,
        why: `Elastic throughput scales up and down with the workload and is billed for the data actually read and written, with no burst credits to run out. AWS recommends it for spiky or unpredictable workloads, and an existing file system can be switched to it.` },
      { text: `Switch the file system to Provisioned throughput at the level the peaks need.`, correct: false,
        why: `Provisioned throughput is billed for the amount provisioned every hour, so the company would pay for peak throughput on idle days too. It suits known, steady demand; and after switching to it you must wait 24 hours before you can move away again.` },
      { text: `Create a new file system in Max I/O performance mode and copy the data to it.`, correct: false,
        why: `Max I/O is a previous-generation mode with higher latency per operation and cannot use Elastic throughput. The performance mode does not add throughput, so the burst credits would still run out.` },
      { text: `Write about 2 TiB of padding files to the file system so that its baseline throughput and burst credits grow.`, correct: false,
        why: `Bursting throughput does grow with stored data (50 KiBps of baseline per GiB), but the company would pay EFS Standard storage for data nobody uses, and the peaks could still outrun the larger baseline.` }
    ],
    explain: `Decision rule: choose the EFS throughput mode by the shape of the load. Spiky or unpredictable demand with a low average: Elastic (paid per GB transferred, no credits). Known, steady demand: Provisioned. Bursting ties throughput to the stored size (about 15 MiB/s of baseline for 300 GiB, bursts of 100 MiB/s while credits last) and fails when the credits run out. Keep General Purpose performance mode; Max I/O is previous generation.`,
    lessons: ['m06-l6'] },

  { id: 'saa2-039', set: 'exam2', domain: 4, task: '4.1', type: 'single',
    stem: `A regional telecom operator in Chandigarh runs six mediation servers on EC2. Each server writes call detail records (CDRs) sequentially, in large blocks, to a 14 TiB data volume that holds 30 days of files, and a nightly batch job reads the whole volume sequentially at about 450 MiB/s. Random I/O is negligible. Today the data volumes are General Purpose SSD (gp3) volumes with 450 MiB/s of provisioned throughput. The operator wants to lower the cost of these volumes while keeping the nightly throughput. Which EBS volume type is the MOST cost-effective choice for the data volumes?`,
    keywords: ['reads the whole volume sequentially at about 450 MiB/s', 'keeping the nightly throughput', 'MOST cost-effective'],
    options: [
      { text: `Throughput Optimized HDD (st1)`, correct: true,
        why: `st1 is built for large sequential I/O. A 14 TiB st1 volume has a baseline of 40 MiB/s per TiB, more than its 500 MiB/s ceiling, so it sustains 450 MiB/s all night. At {{price:ebs.st1.gbmonth}} per GB-month a volume costs about {{cost:ebs.st1.gbmonth * 14336}} a month, against about {{cost:ebs.gp3.gbmonth * 14336 + ebs.gp3.throughput.month * 325}} for the gp3 volume with its extra 325 MiB/s.` },
      { text: `Cold HDD (sc1)`, correct: false,
        why: `sc1 is the cheapest per GB ({{price:ebs.sc1.gbmonth}}), but it gives 12 MiB/s per TiB of baseline and at most 250 MiB/s per volume, so the nightly job could not read at 450 MiB/s.` },
      { text: `Provisioned IOPS SSD (io2 Block Express)`, correct: false,
        why: `io2 is for latency-sensitive random I/O and costs more per GB than gp3 ({{price:ebs.io2.gbmonth}}), plus every provisioned IOPS. This workload needs sequential throughput, not IOPS.` },
      { text: `General Purpose SSD (gp3), with the extra throughput removed so that each volume keeps only the included 125 MiB/s`, correct: false,
        why: `Most of the gp3 bill is the provisioned storage, so removing the extra throughput saves little, and at 125 MiB/s the nightly read would take about three and a half times as long.` }
    ],
    explain: `Decision rule: large, sequential, throughput-bound data that is not a boot volume (logs, CDRs, exports, data warehouses) belongs on Throughput Optimized HDD (st1), the lowest price per GB that still sustains hundreds of MiB/s; check the per-TiB baseline against the job. Cold HDD (sc1) is for data read a few times a year, gp3 for boot volumes and general or random I/O, io2 for latency-critical databases.`,
    lessons: ['m05-l2'] },

  { id: 'saa2-040', set: 'exam2', domain: 3, task: '3.2', type: 'single',
    stem: `A Vadodara esports platform runs its tournament check-in API on Amazon API Gateway (HTTP API) with an AWS Lambda function written in Java 21 that uses the AWS SDK for Java 2.x and has 2,048 MB of memory. Traffic is light most of the day, but when organisers open check-in for a tournament, sometimes announced only minutes ahead, thousands of players arrive within seconds. Each new execution environment spends 4 to 6 seconds initialising, so many check-ins time out. The API integration invokes the function's unqualified ARN (\`$LATEST\`). The company wants new environments to start almost as fast as warm ones, at the LOWEST cost, without rewriting the function. Which solution meets these requirements?`,
    keywords: ['start almost as fast as warm ones', 'LOWEST cost', 'without rewriting the function'],
    options: [
      { text: `Turn on SnapStart for published versions, publish a version, point an alias such as \`live\` at it, change the API integration to the alias, and prime the SDK clients in a \`beforeCheckpoint\` runtime hook.`, correct: true,
        why: `With SnapStart, Lambda initialises once when the version is published and restores each new environment from a snapshot, so the 4 to 6 seconds leave the request path. It costs nothing extra for Java, and priming puts loaded classes into the snapshot. The integration must call the alias, because SnapStart never applies to \`$LATEST\`.` },
      { text: `Turn on SnapStart on the function and keep the API integration on \`$LATEST\`.`, correct: false,
        why: `SnapStart works only on published versions and aliases. Invocations of \`$LATEST\` still run the full initialisation, so nothing changes for players.` },
      { text: `Configure provisioned concurrency of 3,000 on an alias, around the clock.`, correct: false,
        why: `Pre-initialised environments would remove the cold starts, but 3,000 environments of 2 GB cost about {{cost:lambda.provisioned.gbsecond.x86 * 2 * 3000 * 3600 * 730}} a month in concurrency charges alone, for traffic that arrives a few times a day at times too short-notice to schedule.` },
      { text: `Set reserved concurrency of 3,000 on the function.`, correct: false,
        why: `Reserved concurrency guarantees and caps how many executions the function can run at once; it creates no environments in advance, so each new one still initialises for seconds.` }
    ],
    explain: `Decision rule: for slow Java cold starts, turn on SnapStart and invoke a published version through an alias (no extra charge for Java; prime in \`beforeCheckpoint\`). Choose provisioned concurrency only when a known peak needs guaranteed warm environments and the cost is justified, or when SnapStart's limits rule it out (Amazon EFS, more than 512 MB of \`/tmp\`). Reserved concurrency is a limit, not a warm-up.`,
    lessons: ['m08-l2', 'm08-l1'] },

  { id: 'saa2-041', set: 'exam2', domain: 4, task: '4.2', type: 'single',
    stem: `A Udaipur hotel-booking site serves about 2.5 billion requests a month through Amazon CloudFront. A Lambda@Edge function (Node.js, 128 MB) runs on every viewer request: it lowercases the URL path, removes marketing query strings such as \`utm_source\` and \`fbclid\` so that equivalent URLs share one cache entry, and redirects old \`/hotel.php?id=\` links to the new paths by a fixed rule. It makes no network calls and finishes in under a millisecond. Lambda@Edge is now one of the largest lines on the CloudFront bill. The company wants to keep the same behaviour at the LOWEST cost. Which solution meets these requirements?`,
    keywords: ['keep the same behaviour', 'LOWEST cost', 'makes no network calls and finishes in under a millisecond'],
    options: [
      { text: `Rewrite the logic as a CloudFront Function associated with the viewer request event.`, correct: true,
        why: `CloudFront Functions are built for this work: cache key normalisation, rewrites and redirects in sub-millisecond JavaScript with no network access, at millions of requests per second. They are billed per execution at a much lower rate than Lambda@Edge's request charge, with no duration charge.` },
      { text: `Move the Lambda@Edge function to the origin request event so that it runs only on cache misses.`, correct: false,
        why: `It would run less often, but the cache lookup happens before an origin request trigger, so the cache key would no longer be normalised: \`/Hotels/Jaipur?utm_source=x\` and \`/hotels/jaipur\` would be cached separately, the hit ratio would fall and the origin would get more traffic.` },
      { text: `Raise the function's memory to 1,024 MB so that each invocation finishes sooner.`, correct: false,
        why: `Lambda@Edge functions on viewer events are limited to 128 MB, and most of this bill is the per-request charge, which memory does not change.` },
      { text: `Replace CloudFront with AWS Global Accelerator in front of the origin and move the logic into the application.`, correct: false,
        why: `Global Accelerator does not cache, so every request would reach the origin, and it adds its own hourly and per-GB fees; the origin fleet would grow to do the work CloudFront's cache does today.` }
    ],
    explain: `Decision rule: lightweight request and response changes at the edge (cache key normalisation, header changes, redirects and rewrites, token checks) belong in CloudFront Functions on viewer events: cheaper per execution, no duration charge, far higher scale. Keep Lambda@Edge for logic that needs the network, the request body, more memory or more time.`,
    lessons: ['m04-l3'] },

  { id: 'saa2-042', set: 'exam2', domain: 3, task: '3.3', type: 'single',
    stem: `A Kozhikode mobile-game studio keeps each player's inventory (weapons, skins, boosters) in an Amazon DynamoDB table in on-demand mode. During live events the game servers read the same inventory items many times a minute per player, and the eventually consistent \`GetItem\` and \`Query\` calls take 4 to 8 milliseconds. A new real-time feature needs these reads in microseconds; eventually consistent reads are still acceptable, and the studio wants the fewest possible code changes. Which solution meets these requirements?`,
    keywords: ['reads in microseconds', 'eventually consistent reads are still acceptable', 'fewest possible code changes'],
    options: [
      { text: `Create a DynamoDB Accelerator (DAX) cluster in the game servers' VPC and replace the DynamoDB client with the DAX client.`, correct: true,
        why: `DAX is a write-through cache that speaks the DynamoDB API: its item cache serves \`GetItem\` and its query cache serves \`Query\`, returning eventually consistent reads in microseconds. Swapping the client is the only code change.` },
      { text: `Add an Amazon ElastiCache for Valkey cluster and implement cache-aside in the game servers.`, correct: false,
        why: `Valkey would also give sub-millisecond reads, but the team would write the caching logic, the cache keys and the invalidation itself: far more code than swapping a client.` },
      { text: `Switch the reads to strongly consistent reads.`, correct: false,
        why: `Strongly consistent reads cost twice the read units, are no faster and are not cached by DAX. They remove the staleness that the studio has said it can accept.` },
      { text: `Make the table a global table with a replica in a second Region.`, correct: false,
        why: `A replica helps players far from the Region and survives a Regional outage; reads in the same Region keep their single-digit millisecond latency.` }
    ],
    explain: `Decision rule: microsecond reads from DynamoDB with minimal code change point to DAX, for read-heavy, eventually consistent access. Choose ElastiCache when the cached data comes from several sources or needs data structures such as sorted sets; DAX does not help strongly consistent reads, transactions or write-heavy tables.`,
    lessons: ['m07-l9', 'm07-l4'] },

  { id: 'saa2-043', set: 'exam2', domain: 4, task: '4.3', type: 'single',
    stem: `A Thane gaming company stores every match a player has ever played in an Amazon DynamoDB table in on-demand mode: 30 TB today, growing by about 1 TB a month. Players open their match history a few times a month, and new matches are written at a steady rate. The bill shows that storage is about 80% of the table's cost and reads and writes about 20%. Players must keep seeing their full history in the game through the same API, with the same latency. The company wants to cut the table's cost with no change to the application. Which solution is the MOST cost-effective?`,
    keywords: ["storage is about 80% of the table's cost", 'through the same API, with the same latency', 'no change to the application', 'MOST cost-effective'],
    options: [
      { text: `Change the table class to DynamoDB Standard-Infrequent Access (Standard-IA).`, correct: true,
        why: `Standard-IA charges much less per GB stored and somewhat more per read and write. AWS designs it for tables where storage dominates, such as past gaming achievements, and it pays off once storage costs more than half of the throughput cost. Performance, durability and the API stay the same, and the change runs in the background.` },
      { text: `Switch the table to provisioned capacity and buy reserved capacity.`, correct: false,
        why: `Reads and writes are only a fifth of the bill, so a throughput discount barely moves it. Reserved capacity is also offered for the Standard table class only.` },
      { text: `Export matches older than 90 days to Amazon S3 and delete them from the table.`, correct: false,
        why: `S3 storage is far cheaper, but players could no longer read old matches through the same API with the same latency, which the company requires.` },
      { text: `Add a TTL attribute so that DynamoDB deletes matches after two years.`, correct: false,
        why: `TTL deletes cost nothing, but the requirement is to keep each player's full history.` }
    ],
    explain: `Decision rule: when a DynamoDB table's storage costs more than half of its read and write costs, move it to the Standard-IA table class: same API, performance and features, lower storage price, higher request price. Keep the Standard class when throughput dominates. A table class can change at most twice in 30 days.`,
    lessons: ['m07-l7', 'm07-l8'] },

  { id: 'saa2-044', set: 'exam2', domain: 3, task: '3.4', type: 'single',
    stem: `A Ludhiana cold-chain logistics company tracks 60,000 refrigerated trucks and containers. Each telematics unit keeps a long-lived TCP connection to port 7100 and sends temperature and location readings in a proprietary binary protocol. The receivers run on EC2 instances in an Auto Scaling group across two Availability Zones. The mobile network partners must allow-list a small, fixed set of destination IP addresses, the receivers must see each unit's own source IP address, and traffic can reach millions of packets per second when units reconnect after an outage. Which load balancing solution meets these requirements?`,
    keywords: ['proprietary binary protocol', 'small, fixed set of destination IP addresses', "must see each unit's own source IP address", 'millions of packets per second'],
    options: [
      { text: `An internet-facing Network Load Balancer with a TCP listener on port 7100, one Elastic IP address per subnet, and an instance target group attached to the Auto Scaling group.`, correct: true,
        why: `A Network Load Balancer forwards TCP flows of any protocol, gives each AZ one static address (here your own Elastic IP addresses, which partners can allow-list), preserves the client's source IP for instance targets, and handles millions of requests per second.` },
      { text: `An Application Load Balancer with a listener on port 7100, with the receivers reading the source address from the \`X-Forwarded-For\` header.`, correct: false,
        why: `An Application Load Balancer understands HTTP, HTTPS and gRPC only, so it cannot carry a proprietary TCP protocol, and its node addresses change, so partners cannot allow-list them.` },
      { text: `A Gateway Load Balancer in front of the receivers.`, correct: false,
        why: `A Gateway Load Balancer inserts network appliances such as firewalls into traffic through GENEVE and route tables; it is not a front door for an application's clients.` },
      { text: `Amazon Route 53 multivalue answer records that list the Elastic IP address of each receiver instance.`, correct: false,
        why: `Every scale-out, scale-in or replacement changes the set of instance addresses, so the partners' allow-lists would never be right, and every instance would need its own public IPv4 address.` }
    ],
    explain: `Decision rule: protocols that are not HTTP, static IP addresses for allow-lists, the client's source IP at the target or extreme connection rates point to a Network Load Balancer. Use an Application Load Balancer for HTTP routing, a Gateway Load Balancer for inline appliances, and AWS Global Accelerator when the static addresses must also be global.`,
    lessons: ['m04-l2'] },

  { id: 'saa2-045', set: 'exam2', domain: 4, task: '4.4', type: 'single',
    stem: `A regional internet service provider in Amritsar analyses subscriber traffic in ap-south-1 and copies about 250 TB of results a month from Amazon S3 to its own data centre in Delhi, which can reach an AWS Direct Connect location through a partner's circuit. Today the copies run over an AWS Site-to-Site VPN connection on the internet: throughput varies, the nightly copies often run into the morning, and data transfer out to the internet is now one of the largest lines on the bill. The provider needs consistent throughput of at least 3 Gbps for the copies and lower transfer charges. Which solution is the MOST cost-effective?`,
    keywords: ['consistent throughput of at least 3 Gbps', 'lower transfer charges', 'MOST cost-effective'],
    options: [
      { text: `Order a 10 Gbps dedicated AWS Direct Connect connection at the Direct Connect location, reach Amazon S3 through a public virtual interface, and keep the Site-to-Site VPN connection as a backup path.`, correct: true,
        why: `Direct Connect gives a private path at the port speed you order, so the copies get consistent throughput, and data sent out of AWS over it is billed at a lower per-GB rate than data transfer out to the internet, plus port-hours. At 250 TB a month the per-GB saving is far larger than the port fee, and the VPN covers a circuit failure.` },
      { text: `Add three more Site-to-Site VPN connections and spread the copies across them with equal-cost multipath routing on a transit gateway.`, correct: false,
        why: `More tunnels raise the possible bandwidth, but the traffic still crosses the internet with varying throughput and is still billed as data transfer out to the internet, and the transit gateway adds attachment-hours and {{price:vpc.tgw.gb}} for every GB it processes.` },
      { text: `Turn on S3 Transfer Acceleration for the bucket and download through the accelerate endpoint.`, correct: false,
        why: `Transfer Acceleration speeds up long-distance transfers through edge locations for an extra per-GB fee; the bytes still leave AWS as internet data transfer, so the bill rises, and nothing makes the throughput consistent.` },
      { text: `Put AWS Global Accelerator in front of the S3 bucket.`, correct: false,
        why: `A standard accelerator sends traffic to load balancers, EC2 instances and Elastic IP addresses, not to S3 buckets, and it adds its own hourly and per-GB fees.` }
    ],
    explain: `Decision rule: large, steady transfers between AWS and a data centre that need predictable performance justify Direct Connect: you pay port-hours and a lower per-GB rate for data out (data in is free), and keep a VPN or a second connection as a backup. A VPN over the internet is quick to set up and cheap at low volume, but its throughput varies (up to 1.25 Gbps per standard tunnel) and its data out is billed at internet rates.`,
    lessons: ['m03-l6', 'm13-l5'] },

  { id: 'saa2-046', set: 'exam2', domain: 3, task: '3.5', type: 'single',
    stem: `A Hosur automotive-parts manufacturer streams machine telemetry from 40,000 machines in 12 plants through Amazon Data Firehose into Amazon S3 as Parquet files. Analysts query the data with Amazon Athena, almost always for one plant and a few days, but the objects are stored under prefixes by delivery hour only, so every query scans every plant's data. An engineer proposes partitioning the data by machine ID. The company wants each query to read only the plants and days it asks for, without running any extra processing job. Which solution meets these requirements?`,
    keywords: ['read only the plants and days it asks for', 'without running any extra processing job'],
    options: [
      { text: `Create a new Firehose stream with dynamic partitioning that reads the plant ID from each record with a jq expression and writes to the prefix \`plant=!{partitionKeyFromQuery:plant}/dt=!{timestamp:yyyy-MM-dd}/\`, and define \`plant\` and \`dt\` as partition columns of the Athena table.`, correct: true,
        why: `Partitioning by plant and day keeps about 12 partitions active at a time, far below the default quota of 500 active partitions per stream, and Athena then reads only the folders a query names. Dynamic partitioning can be enabled only when a stream is created, which is why the answer is a new stream.` },
      { text: `Enable dynamic partitioning on the existing stream, with the machine ID as the partition key.`, correct: false,
        why: `Two problems: dynamic partitioning cannot be enabled on an existing stream, and 40,000 machine IDs would need far more than the 500 active partitions a stream allows by default (2,500 at most on request). Records beyond the quota go to the error prefix.` },
      { text: `Lower the stream's buffering hints to 1 MiB and 60 seconds so that each object is smaller.`, correct: false,
        why: `Smaller objects do not stop Athena from reading every object under the prefixes it scans; they only add more small files to open.` },
      { text: `Run a scheduled AWS Lambda function each night that copies the day's objects into one folder per plant.`, correct: false,
        why: `It is the extra processing job the company wants to avoid, it stores the data twice until the originals are deleted, and the data is not partitioned until the copy has run.` }
    ],
    explain: `Decision rule: to land streaming data in S3 already partitioned for queries, use Firehose dynamic partitioning on keys read from the records. Choose keys by how queries filter, with few distinct values (plant and day, not device ID), because a stream allows 500 active partitions by default; dynamic partitioning is set when the stream is created and cannot be turned off.`,
    lessons: ['m09-l4'] },

  { id: 'saa2-047', set: 'exam2', domain: 4, task: '4.1', type: 'multi', pick: 2,
    stem: `A Kota ed-tech company keeps its course videos and practice-test media in about 300 S3 buckets in one member account of its organisation in AWS Organizations. Each bucket belongs to one of 12 content teams, and none of the buckets is tagged yet. Finance wants to see each team's monthly S3 cost in AWS Cost Explorer from now on, and each team lead must get an email when the team's month is forecast to exceed its budget. Which TWO actions together meet these requirements with the LEAST operational overhead?`,
    keywords: ["see each team's monthly S3 cost in AWS Cost Explorer from now on", "email when the team's month is forecast to exceed its budget", 'LEAST operational overhead'],
    options: [
      { text: `Add a \`team\` tag to every bucket, then activate \`team\` as a user-defined cost allocation tag from the organisation's management account.`, correct: true,
        why: `S3 costs are allocated by bucket tags, and a tag appears in Cost Explorer only after it is activated, which only the management account (or a standalone account) can do. A new key is ready for activation within 24 hours of first use, and costs are tagged from activation onwards.` },
      { text: `Create an AWS Budgets cost budget for each team, filtered on its \`team\` tag value, with a forecasted alert at 100% that emails the team lead.`, correct: true,
        why: `Budgets can filter on an activated cost allocation tag and alert when the forecast, not only the actual spend, passes the threshold, with nothing to code or schedule.` },
      { text: `Tag every object with the team that owns it, instead of tagging the buckets.`, correct: false,
        why: `S3 cost allocation tags work only on buckets. Object tags serve access control and lifecycle rules and never appear on the bill.` },
      { text: `Activate the \`team\` tag from the member account that owns the buckets.`, correct: false,
        why: `In an organisation, only the management account has the cost allocation tags page; a member account cannot activate tags.` },
      { text: `Request a cost allocation tag backfill so that last year's S3 costs also appear by team.`, correct: false,
        why: `A backfill applies a tag key's activation status to up to 12 past months, but it adds no tags to past usage. The buckets carried no tags last year, so those costs stay untagged.` }
    ],
    explain: `Decision rule: to split cost by team or project, tag the resources (for S3, the buckets), activate the keys as cost allocation tags from the management account, report with Cost Explorer and alert with AWS Budgets filtered on the tag (actual and forecast). Tags count only from activation, and a backfill cannot tag usage that was never tagged.`,
    lessons: ['m13-l5', 'm01-l4'] },

  { id: 'saa2-048', set: 'exam2', domain: 3, task: '3.3', type: 'single',
    stem: `A mobile network operator's fraud team hunts SIM-box fraud: rings of SIM cards that share handsets, cell sites, top-up vouchers and called numbers, linked several hops apart. Today their queries run on the operator's Amazon Aurora PostgreSQL billing database and need recursive self-joins six levels deep, which take minutes and slow billing. The team now wants to check every new SIM against known rings during activation, in milliseconds, and to explore new link patterns as fraudsters change tactics. Which database should the fraud service use?`,
    keywords: ['linked several hops apart', 'in milliseconds', 'explore new link patterns'],
    options: [
      { text: `Amazon Neptune, with SIMs, handsets, cell sites and vouchers as vertices and their links as edges, queried with openCypher or Gremlin.`, correct: true,
        why: `A graph database stores relationships directly, so a traversal of several hops runs in milliseconds without joins, and a new kind of link is a new edge label rather than a new table. Fraud detection is one of Neptune's named use cases.` },
      { text: `Aurora Replicas of the billing database, with the fraud queries sent to the reader endpoint.`, correct: false,
        why: `Replicas keep the fraud load away from billing, but every query still needs the same deep self-joins, so it still takes minutes.` },
      { text: `An Amazon DynamoDB table modelled as an adjacency list with an inverted global secondary index.`, correct: false,
        why: `An adjacency list answers known one- or two-hop questions with a \`Query\`, but a six-hop traversal becomes many round trips in application code, and each new link pattern means redesigning keys.` },
      { text: `Amazon Redshift, loaded from the billing database every night.`, correct: false,
        why: `A columnar warehouse is built for scans and aggregates over long history, not for millisecond traversals during activation, and nightly loads would miss SIMs activated today.` }
    ],
    explain: `Decision rule: when the questions follow relationships many hops deep (fraud rings, social networks, recommendations, network topology), use a graph database, Amazon Neptune. Relational joins and key-value designs suit a fixed one or two hops; a warehouse answers aggregate questions, not online traversals.`,
    lessons: ['m07-l9', 'm07-l7'] },

  { id: 'saa2-049', set: 'exam2', domain: 4, task: '4.2', type: 'single',
    stem: `A Belagavi logistics company's route-planning services are CPU-bound and, after benchmarking, run on c8g instances in ap-south-1. A floor of 50 instances of mixed sizes runs around the clock, and instance sizes change every few months as services are rightsized. The company is sure that the floor will stay on the c8g family in ap-south-1 for at least three years, and it wants the largest discount on that floor. Which purchase option meets these requirements?`,
    keywords: ['stay on the c8g family in ap-south-1 for at least three years', 'largest discount on that floor', 'instance sizes change'],
    options: [
      { text: `A three-year EC2 Instance Savings Plan for the c8g family in ap-south-1, sized to the floor's steady hourly usage.`, correct: true,
        why: `An EC2 Instance Savings Plan gives up to 72% off for one family in one Region and applies to any size, operating system and tenancy within it, so rightsizing keeps the discount. The company is certain of the family and the Region, so it need not pay for more flexibility.` },
      { text: `A three-year Compute Savings Plan sized to the floor's steady hourly usage.`, correct: false,
        why: `It would work, but its discount is capped lower (up to 66%) in exchange for flexibility across families, Regions, Fargate and Lambda that the company says it will not use.` },
      { text: `Zonal Standard Reserved Instances for each instance's current size and Availability Zone.`, correct: false,
        why: `A zonal Reserved Instance applies only to one instance type in one AZ, so each resize or move to another AZ leaves a reservation unused; for EC2, AWS recommends Savings Plans instead.` },
      { text: `Spot Instances for the floor, with the \`price-capacity-optimized\` allocation strategy.`, correct: false,
        why: `Spot is the cheapest per hour, but EC2 can take the capacity back with a two-minute warning; a floor that must always run is what commitments are for.` }
    ],
    explain: `Decision rule: commit only to the steady floor, after rightsizing and the instance-family decision. When the family and Region are settled, an EC2 Instance Savings Plan gives the largest discount (up to 72%) and still allows changes of size, OS and tenancy; when they may change, or Fargate and Lambda should share the discount, buy a Compute Savings Plan (up to 66%).`,
    lessons: ['m05-l5'] },

  { id: 'saa2-050', set: 'exam2', domain: 3, task: '3.2', type: 'single',
    stem: `A telecom operator's radio-planning team simulates 5G coverage with a tightly coupled MPI job on 24 EC2 instances that exchange boundary data every few milliseconds. The launch template spreads the instances across three Availability Zones, and profiling shows that the job spends most of its time waiting on the network between instances. The job writes a checkpoint every 10 minutes and can be rerun if it fails. Which change will improve the job's performance the MOST?`,
    keywords: ['tightly coupled MPI job', 'exchange boundary data every few milliseconds', "improve the job's performance the MOST"],
    options: [
      { text: `Launch all 24 instances into a cluster placement group in one Availability Zone, using a single instance type and one launch request.`, correct: true,
        why: `A cluster placement group packs instances onto a low-latency, high-bisection-bandwidth part of the network in one AZ, with up to 10 Gbps per flow between members. AWS recommends one instance type and one launch request so that the capacity is found together. Losing the AZ only means a rerun from the last checkpoint, which the job tolerates.` },
      { text: `Launch the instances into a spread placement group across the three Availability Zones.`, correct: false,
        why: `A spread placement group puts each instance on its own rack, at most seven per AZ, to isolate failures; it increases the distance between nodes instead of reducing it.` },
      { text: `Launch the instances into a partition placement group with seven partitions in one Availability Zone.`, correct: false,
        why: `Partitions keep groups of instances on separate racks for replicated stores such as HDFS or Cassandra; they give a tightly coupled job no latency benefit.` },
      { text: `Move to larger instance sizes with more network bandwidth, still spread across the three Availability Zones.`, correct: false,
        why: `More bandwidth does not remove the latency between AZs that each MPI exchange waits for, and the traffic between AZs is charged in each direction.` }
    ],
    explain: `Decision rule: tightly coupled HPC that needs the lowest latency and highest throughput between nodes goes in a cluster placement group in one AZ (one instance type, one launch request), accepting that AZ as a single failure domain. Spread placement groups isolate a few critical instances; partition placement groups isolate the replicas of distributed stores.`,
    lessons: ['m05-l4'] },

  { id: 'saa2-051', set: 'exam2', domain: 4, task: '4.3', type: 'single',
    stem: `A Guwahati bus-ticketing company runs its booking databases on Amazon RDS for PostgreSQL 13 in ap-south-1: two Multi-AZ DB instance deployments on db.r6g.2xlarge (8 vCPUs per instance) and two read replicas of the same class. Since March 2026 the bill has shown RDS Extended Support charges for these databases. The application's tests pass on PostgreSQL 17. The company wants to stop these charges with the least downtime and keep the same database endpoints. Which solution meets these requirements?`,
    keywords: ['stop these charges', 'least downtime', 'keep the same database endpoints'],
    options: [
      { text: `Create an RDS blue/green deployment for each database with the green environment on PostgreSQL 17, test it, switch over, and then delete the old blue instances.`, correct: true,
        why: `Extended Support charges stop once a database runs a version in standard support. The green environment copies the topology, standby and read replicas included; the switchover usually takes under a minute and keeps the names and endpoints. The old instances (renamed \`-old1\`) still run PostgreSQL 13 and keep billing until you delete them.` },
      { text: `Buy Reserved Instances for the primaries, standbys and read replicas.`, correct: false,
        why: `Reserved Instance discounts do not apply to Extended Support, which is billed separately per vCPU-hour.` },
      { text: `Modify each database to turn off its RDS Extended Support enrolment.`, correct: false,
        why: `For a database already past its end of standard support, turning enrolment off makes RDS upgrade it to a supported major version automatically, possibly at once: an unplanned in-place upgrade that takes the primary and the standby down together.` },
      { text: `Move the databases to instance classes with half as many vCPUs.`, correct: false,
        why: `Extended Support is charged per vCPU, so fewer vCPUs lower the charge but do not stop it, and the smaller classes may not carry the booking load.` }
    ],
    explain: `Decision rule: RDS Extended Support is a per-vCPU-hour charge on every instance of a database past its end of standard support (primaries, standbys and read replicas), here 48 vCPUs, about {{cost:rds.extended.vcpu.hour * 48 * 730}} a month; only an upgrade or deletion stops it. Upgrade on your own schedule, with a blue/green deployment for the least downtime, then delete the old environment.`,
    lessons: ['m07-l1', 'm07-l3'] },

  { id: 'saa2-052', set: 'exam2', domain: 3, task: '3.5', type: 'single',
    stem: `A Sanand car plant's paint-shop inspection cameras write about 1.5 TB of images a day to an on-premises NFS file server that is almost full. Quality engineers in the plant open recent images with low latency, and sometimes need images from months ago through the same share. A defect-analytics application in AWS must read every image from Amazon S3. The plant has a 2 Gbps AWS Direct Connect connection to ap-south-1. The company wants storage that grows without buying more hardware, and the cameras must keep writing over NFS. Which solution meets these requirements?`,
    keywords: ['open recent images with low latency', 'images from months ago through the same share', 'must read every image from Amazon S3', 'grows without buying more hardware'],
    options: [
      { text: `Deploy Amazon S3 File Gateway as a virtual machine in the plant, create an NFS file share backed by an S3 bucket, size the gateway's local cache for several days of images, and point the cameras and engineers at the share.`, correct: true,
        why: `The gateway stores every file as an object in the bucket, where the analytics application reads it, keeps recently used files in its local cache for low-latency access, and fetches older files from S3 on demand through the same share. Capacity grows with the bucket, not with disks in the plant.` },
      { text: `Run an AWS DataSync task every hour that copies new images to S3, and delete images older than seven days from the file server.`, correct: false,
        why: `The images reach S3, but anything older than a week disappears from the share, so engineers can no longer open older images through the same path.` },
      { text: `Mount an Amazon EFS file system in the plant over the Direct Connect connection and point the cameras at it.`, correct: false,
        why: `Every camera write and every engineer's read crosses the WAN with no local cache, and the images land in EFS rather than in S3, where the analytics application expects them.` },
      { text: `Buy a larger NAS for the plant and replicate it to S3 every night with AWS DataSync.`, correct: false,
        why: `It works until the larger NAS fills, which is the hardware purchase the company wants to stop, and S3 is always up to a day behind.` }
    ],
    explain: `Decision rule: on-premises applications that need a local NFS or SMB share with low-latency access, with S3 as the store behind it, use Amazon S3 File Gateway (AWS Storage Gateway). Use AWS DataSync for scheduled or one-time copies (migrations, replication), and AWS Transfer Family for partners who exchange files over SFTP.`,
    lessons: ['m06-l6'] },

  { id: 'saa2-053', set: 'exam2', domain: 4, task: '4.4', type: 'multi', pick: 2,
    stem: `A Tirupati fleet-tracking company's back end runs 120 EC2 instances in public subnets across two Availability Zones in ap-south-1. Each instance has a public IPv4 address only so that it can download updates and call a mapping provider's HTTPS API; tracking devices reach the instances through a Network Load Balancer, and nothing on the internet connects to the instances directly. A cost review also finds 15 Elastic IP addresses that are not associated with anything. Outbound traffic is about 300 GB a month. Which TWO changes reduce the network cost while keeping the instances' outbound access?`,
    keywords: ['only so that it can download updates', 'nothing on the internet connects to the instances directly', 'not associated with anything', "reduce the network cost while keeping the instances' outbound access"],
    options: [
      { text: `Move the instances to private subnets without public IPv4 addresses, and route their outbound traffic through one zonal NAT gateway in each Availability Zone.`, correct: true,
        why: `The 120 public addresses cost about {{cost:vpc.ipv4.hour * 120 * 730}} a month. Two NAT gateways with their two addresses and 300 GB processed cost about {{cost:2 * (vpc.nat.zonal.hour + vpc.ipv4.hour) * 730 + 300 * vpc.nat.zonal.gb}}, and a gateway in each AZ avoids charges between AZs. The Network Load Balancer keeps reaching the targets at their private addresses.` },
      { text: `Release the 15 Elastic IP addresses that are not associated with any resource.`, correct: true,
        why: `An idle public IPv4 address costs the same hourly rate as one in use, so the 15 cost about {{cost:vpc.ipv4.hour * 15 * 730}} a month for nothing.` },
      { text: `Replace each instance's auto-assigned public IPv4 address with an Elastic IP address, which is billed at a lower rate.`, correct: false,
        why: `Every public IPv4 address, Elastic or not, in use or idle, is billed at the same hourly rate ({{price:vpc.ipv4.hour}}), so the bill would not change.` },
      { text: `Use one regional NAT gateway instead of zonal ones, because it is billed once for the whole VPC.`, correct: false,
        why: `A regional NAT gateway is billed for each AZ it is active in, so across two AZs it costs the same as two zonal gateways; it simplifies routing, not the bill.` },
      { text: `Register the instances behind an internet-facing Application Load Balancer so that they can reach the internet through it.`, correct: false,
        why: `A load balancer carries connections in to its targets; it gives instances no outbound path to the internet.` }
    ],
    explain: `Decision rule: review public IPv4 addresses first, because each costs the same per hour whether in use or idle. Instances that only call out belong in private subnets behind NAT (one gateway per AZ for production), or need no NAT at all for AWS services reached through VPC endpoints; release idle Elastic IP addresses. Regional NAT gateways and Elastic IP addresses do not lower these charges.`,
    lessons: ['m03-l1', 'm03-l4'] },

  { id: 'saa2-054', set: 'exam2', domain: 3, task: '3.1', type: 'single',
    stem: `A Dharwad agritech start-up trains a crop-disease image classifier on GPU instances in ap-south-1. Every epoch reads 40 million small leaf images (about 100 KB each) with S3 \`GetObject\` calls from a copy of the data set in an S3 general purpose bucket; the master copy is kept in another bucket. Profiling shows the GPUs waiting on per-request latency, not on throughput. The training code uses the S3 API and must not change to a file interface, and all training instances run in one Availability Zone, aps1-az1. Which change will reduce the read latency the MOST?`,
    keywords: ['waiting on per-request latency', 'must not change to a file interface', 'reduce the read latency the MOST'],
    options: [
      { text: `Copy the training set into an S3 Express One Zone directory bucket in aps1-az1 and point the training job at it.`, correct: true,
        why: `S3 Express One Zone stores objects in one AZ you choose, next to the compute, and gives consistent single-digit millisecond access, up to 10 times faster than S3 Standard, through the same S3 API and with lower request prices. A copy that can be rebuilt is exactly the data a single-AZ class should hold.` },
      { text: `Store the training copy in the S3 One Zone-Infrequent Access storage class.`, correct: false,
        why: `One Zone-IA is a cheaper class for re-creatable data read about once a month; it is no faster than S3 Standard, adds a retrieval fee per GB on every epoch, and bills each 100 KB object as 128 KB.` },
      { text: `Turn on S3 Transfer Acceleration for the bucket.`, correct: false,
        why: `Transfer Acceleration routes long-distance internet transfers through edge locations; instances in the bucket's own Region gain nothing, and it adds a per-GB charge.` },
      { text: `Mount the bucket on each instance with Mountpoint for Amazon S3.`, correct: false,
        why: `Mountpoint turns file reads into the same S3 requests with the same latency, and it is a file interface, which the training code must not change to.` }
    ],
    explain: `Decision rule: for latency-sensitive reads of many small objects by compute in one AZ through the S3 API, keep a copy in an S3 Express One Zone directory bucket in that AZ, and the system of record in a general purpose bucket, because a directory bucket does not survive the loss of its AZ. Prefix design raises request rates and Transfer Acceleration helps distant clients; neither cuts per-request latency inside the Region.`,
    lessons: ['m06-l1', 'm06-l2'] },

  { id: 'saa2-055', set: 'exam2', domain: 4, task: '4.1', type: 'single',
    stem: `A Chakan two-wheeler maker photographs every finished vehicle at the end of the line: about 200 GB of images a day, about 5 MB each, uploaded to S3 Standard. Quality engineers review the images during the first 14 days. After that an image is opened only if a warranty claim arrives, which happens for a small share of vehicles once or twice in their life, and then the claims portal must show the images in milliseconds. The images must be kept for 10 years and must survive the loss of an Availability Zone. Which lifecycle configuration is the MOST cost-effective?`,
    keywords: ['opened only if a warranty claim arrives', 'show the images in milliseconds', 'kept for 10 years', 'MOST cost-effective'],
    options: [
      { text: `Transition the images to S3 Glacier Instant Retrieval 14 days after upload, and expire them after 10 years.`, correct: true,
        why: `Glacier Instant Retrieval is built for long-lived data read about once a quarter or less that must still come back in milliseconds. A year of images (about 73 TB) costs about {{cost:73000 * s3.glacier-ir.gbmonth}} a month there. Its higher retrieval fee applies only to the few images a claim needs, and its 90-day minimum and 128 KB minimum size do not matter for 5 MB images kept 10 years.` },
      { text: `Transition the images to S3 Standard-IA 30 days after upload, and expire them after 10 years.`, correct: false,
        why: `Standard-IA also gives millisecond access and a lower retrieval fee, but its storage price ({{price:s3.standard-ia.gbmonth}} against {{price:s3.glacier-ir.gbmonth}}) is almost three times as high: about {{cost:73000 * s3.standard-ia.gbmonth}} a month for the same year of images. It suits data read about once a month.` },
      { text: `Upload the images to S3 Intelligent-Tiering, and expire them after 10 years.`, correct: false,
        why: `Intelligent-Tiering moves an object to its Archive Instant Access tier only after 90 days without access and adds a monitoring charge per object ({{price:s3.int.monitoring.1k}} per 1,000 objects). It pays when access is unpredictable; here the pattern is known.` },
      { text: `Transition the images to S3 Glacier Flexible Retrieval 14 days after upload, and expire them after 10 years.`, correct: false,
        why: `Storage is slightly cheaper, but each image must be restored before it can be read, which takes minutes even with Expedited retrieval, so the claims portal could not show it in milliseconds.` }
    ],
    explain: `Decision rule: data kept for years and read about once a quarter or less, but needed in milliseconds when it is read, belongs in S3 Glacier Instant Retrieval (90-day minimum, 128 KB minimum billable size, per-GB retrieval fee). Standard-IA suits monthly reads, Glacier Flexible Retrieval and Deep Archive need a restore first, Intelligent-Tiering is for patterns you cannot predict, and the One Zone classes do not survive the loss of an AZ.`,
    lessons: ['m06-l2'] },

  { id: 'saa2-056', set: 'exam2', domain: 3, task: '3.3', type: 'multi', pick: 2,
    stem: `A Vellore bus and train booking company runs its fare-search and booking database on Amazon RDS for PostgreSQL as a Multi-AZ DB instance deployment (db.r6g.4xlarge, 2 TB of gp3 storage). About 70% of the load is fare-search queries that can be up to a second stale. In failover tests the database is unavailable for about 90 seconds, and the standby serves no traffic. The company must stay on RDS for PostgreSQL. It wants faster failovers, lower commit latency and read capacity from the standby copies, with minimal downtime for the change. Which TWO steps together meet these requirements?`,
    keywords: ['must stay on RDS for PostgreSQL', 'faster failovers, lower commit latency and read capacity from the standby copies', 'minimal downtime for the change'],
    options: [
      { text: `Create a Multi-AZ DB cluster read replica of the DB instance on an NVMe-backed class such as db.r6gd.4xlarge, promote it when its replica lag reaches zero, and point the application at the new cluster.`, correct: true,
        why: `Migrating through a Multi-AZ DB cluster read replica keeps the source taking writes until the short cutover. The cluster has a writer and two readable standbys in three AZs, semisynchronous commits with lower write latency than a Multi-AZ DB instance, and failover typically under 35 seconds.` },
      { text: `Send the fare-search queries to the cluster's reader endpoint and the bookings to its writer endpoint.`, correct: true,
        why: `The two standbys serve reads through the reader endpoint, which is the read capacity the company asked for; searches can tolerate the small replication lag.` },
      { text: `Add two read replicas of the DB instance and send the fare searches to them.`, correct: false,
        why: `Replicas add read capacity, but they replicate asynchronously and are not automatic failover targets, so failovers still take about 90 seconds and commits wait for the standby as before.` },
      { text: `Change the storage to Provisioned IOPS SSD (io2) with 40,000 IOPS.`, correct: false,
        why: `Faster storage can lower I/O latency, but the standby still serves nothing and the failover time does not change.` },
      { text: `Migrate the database to Amazon Aurora PostgreSQL with two Aurora Replicas.`, correct: false,
        why: `Aurora would also give fast failovers and readable replicas, but it is a different engine and storage architecture, which the company has ruled out.` }
    ],
    explain: `Decision rule: on RDS for MySQL or PostgreSQL, choose a Multi-AZ DB cluster (a writer and two readable standbys) for faster failover, lower commit latency and reads from the standbys; a Multi-AZ DB instance supports every engine and class but its standby serves nothing. Read replicas scale reads but are not failover targets. Migrate through a Multi-AZ DB cluster read replica to keep the downtime short.`,
    lessons: ['m07-l1'] },

  { id: 'saa2-057', set: 'exam2', domain: 4, task: '4.2', type: 'single',
    stem: `KiranaLoop's \`kl-staging\` account runs an exact copy of production around the clock: the \`kl-catalogue\` service on AWS Fargate with four tasks in two Availability Zones, a copy of \`kl-reporting\` as an RDS for PostgreSQL Multi-AZ DB instance (db.m6gd.large), and interface VPC endpoints in both AZs. Testers use staging only from 09:00 to 20:00 IST on weekdays. Staging may be unavailable if an AZ fails, and its test data must be kept from one day to the next. Which approach reduces the cost of staging the MOST while meeting these needs?`,
    keywords: ['only from 09:00 to 20:00 IST on weekdays', 'may be unavailable if an AZ fails', 'test data must be kept from one day to the next', 'reduces the cost of staging the MOST'],
    options: [
      { text: `Run staging in one AZ, with a Single-AZ DB instance and interface endpoints in that AZ only, and use Amazon EventBridge Scheduler to scale \`kl-catalogue\` to zero tasks and stop the DB instance at 20:00 IST, and to start both at 08:30 IST, Monday to Friday.`, correct: true,
        why: `A Single-AZ instance costs half as much per hour ({{price:rds.pg.m6gd.large.hour}} against {{price:rds.pg.m6gd.large.multiaz.hour}}), and endpoints are billed per AZ. Outside the 55 working hours a week the tasks cost nothing and the stopped database pays only for its storage, which keeps the data. RDS restarts a stopped instance only after seven days, so nightly and weekend stops are safe.` },
      { text: `Keep the production layout and buy a three-year Compute Savings Plan that covers staging's usage around the clock.`, correct: false,
        why: `A commitment discounts hours that staging should not run at all, about two thirds of the week, and Compute Savings Plans do not cover RDS.` },
      { text: `Run the staging database on Spot capacity and keep everything else as it is.`, correct: false,
        why: `RDS has no Spot option, and the rest of staging would still run all night and at weekends.` },
      { text: `Keep the layout and running hours, and move the \`kl-catalogue\` tasks to Fargate Spot.`, correct: false,
        why: `Fargate Spot lowers the task price, but the tasks still run all night and at weekends, and the Multi-AZ database and the endpoints in both AZs, the larger costs, do not change.` }
    ],
    explain: `Decision rule: give each class of workload only the availability it needs. Production keeps Multi-AZ; non-production can run in one AZ and, above all, only while people use it: scale services to zero and stop databases outside working hours (a stopped RDS instance starts again after seven days). Commitments belong to always-on production floors, not to environments that should be switched off.`,
    lessons: ['m10-l2', 'm07-l1', 'm09-l2'] },

  { id: 'saa2-058', set: 'exam2', domain: 3, task: '3.5', type: 'single',
    stem: `A Navi Mumbai online-gaming company streams in-game actions from its battle-royale servers into an Amazon Kinesis data stream with 10 provisioned shards, with the player ID as the partition key. An AWS Lambda function consumes the stream in batches of 100 records and checks each action against an anti-cheat model, about 30 ms per record. During weekend tournaments the function's \`IteratorAge\` climbs to 20 minutes, although writes stay well below the shards' limits and the function is not throttled. Actions must stay in order for each player. Which change lets the consumer keep up with the LEAST cost and effort?`,
    keywords: ["writes stay well below the shards' limits", 'Actions must stay in order for each player', 'LEAST cost and effort'],
    options: [
      { text: `Set \`ParallelizationFactor\` on the event source mapping to 10.`, correct: true,
        why: `Lambda then processes up to 10 batches from each shard at the same time and still keeps records with the same partition key in order, so processing throughput can rise tenfold with no change to the stream or the code.` },
      { text: `Register the function as an enhanced fan-out consumer of the stream.`, correct: false,
        why: `Enhanced fan-out gives a consumer its own read throughput per shard; the bottleneck here is the time spent processing each batch, not reading.` },
      { text: `Double the stream to 20 shards.`, correct: false,
        why: `More shards would also allow more batches at once, but they add shard-hours to every hour of the bill and a resharding step, while the parallelization factor gives more concurrency without either.` },
      { text: `Reduce the batch size to 10 records.`, correct: false,
        why: `Smaller batches finish sooner, but each shard still processes one batch at a time, so records per second do not rise and the extra invocations add overhead.` }
    ],
    explain: `Decision rule: when a Lambda consumer of Kinesis falls behind because processing is slow (rising \`IteratorAge\`, no read throttling), raise \`ParallelizationFactor\` (up to 10 concurrent batches per shard, order kept per partition key) before adding shards. Use enhanced fan-out when several consumers compete for each shard's read throughput.`,
    lessons: ['m09-l3'] },

  { id: 'saa2-059', set: 'exam2', domain: 4, task: '4.3', type: 'single',
    stem: `A Thrissur travel portal stores flash-sale seat holds, each under 1 KB, in an Amazon DynamoDB table. Most of the time the table takes about 200 writes per second, but when a partner airline launches a flash sale, with no warning, traffic jumps within a minute to 10,000 writes per second for about 30 minutes, roughly 10 times a month. Auto scaling reacted too slowly to these jumps, so the team now keeps the table provisioned at 10,000 write capacity units around the clock. The company wants to cut the cost of this table without throttling during sales. Which solution meets these requirements?`,
    keywords: ['with no warning', 'jumps within a minute', 'cut the cost of this table without throttling during sales'],
    options: [
      { text: `Switch the table to on-demand capacity mode.`, correct: true,
        why: `On-demand bills per request: about 700 million writes a month cost about {{cost:ddb.ondemand.wru.million * 700}}, against {{cost:ddb.wcu.hour * 10000 * 730}} for 10,000 WCU held all month. A table switched from provisioned capacity can serve at once at least the throughput it was provisioned for, and on-demand serves any level it has reached before without warming up, so the sales are not throttled.` },
      { text: `Keep provisioned capacity and buy reserved capacity for 10,000 WCU.`, correct: false,
        why: `Reserved capacity lowers the price per unit but still pays for 10,000 units every hour, when the table needs that much for about five hours a month.` },
      { text: `Return to provisioned capacity with auto scaling between 200 and 10,000 WCU at a 70% target.`, correct: false,
        why: `This is what failed: auto scaling reacts in minutes, and a sale that arrives within a minute is throttled before the new capacity is in place.` },
      { text: `Put DynamoDB Accelerator (DAX) in front of the table.`, correct: false,
        why: `DAX caches reads. Writes pass through it to the table and consume the same write capacity, so neither the bill nor the throttling changes.` }
    ],
    explain: `Decision rule: pay for capacity when traffic is steady and predictable (provisioned with auto scaling, and reserved capacity for the floor); pay per request when it is spiky, unpredictable or mostly idle. At ap-south-1 prices, provisioned capacity is cheaper only above about 29% average utilisation, and a table held at its peak all month is far below that.`,
    lessons: ['m07-l8'] },

  { id: 'saa2-060', set: 'exam2', domain: 3, task: '3.4', type: 'single',
    stem: `During the Diwali sale the \`kl-catalogue\` service on AWS Fargate in \`kl-vpc\` (10.20.0.0/16) scaled out, and new tasks failed to start because the private app subnets 10.20.10.0/24 and 10.20.11.0/24 had no free IP addresses left; other services share these subnets. Each task gets its own network interface. KiranaLoop expects five times as many tasks next year, and the network plan allows no new IPv4 ranges for the VPC, because the rest of 10.0.0.0/8 belongs to distributor networks. Which solution gives the service room to grow?`,
    keywords: ['no free IP addresses left', 'five times as many tasks next year', 'allows no new IPv4 ranges'],
    options: [
      { text: `Create two new private subnets of /20 from unused space in 10.20.0.0/16 (for example 10.20.32.0/20 in ap-south-1a and 10.20.48.0/20 in ap-south-1b), associate them with the app tier's route tables, and use them in the service's network configuration.`, correct: true,
        why: `The /16 has plenty of room: its six /24 subnets use a small part of it. Each /20 gives 4,091 usable addresses, and with the app tier's route tables the new subnets keep the same routes, including the gateway endpoint. Each task takes one address, so the service can grow far beyond five times today's size.` },
      { text: `Resize the subnets 10.20.10.0/24 and 10.20.11.0/24 to /20.`, correct: false,
        why: `A subnet's CIDR block cannot be changed after the subnet is created; only settings such as automatic public IP assignment can.` },
      { text: `Add the secondary IPv4 CIDR block 10.30.0.0/16 to \`kl-vpc\` and create the new subnets in it.`, correct: false,
        why: `It would work technically, but it is a new range inside 10.0.0.0/8, which the plan forbids because it could overlap the distributors' networks.` },
      { text: `Change the task definition to the \`bridge\` network mode so that tasks share the host's address.`, correct: false,
        why: `Fargate supports only the \`awsvpc\` network mode, in which every task has its own network interface and IP address.` }
    ],
    explain: `Decision rule: size subnets for network interfaces, not servers: with Fargate (awsvpc) and Lambda in a VPC, every task or interface takes an address. Subnets cannot be resized, so add larger subnets from unused VPC space, and add a secondary CIDR block only when the address plan allows it.`,
    lessons: ['m03-l1', 'm10-l1'] },

  { id: 'saa2-061', set: 'exam2', domain: 4, task: '4.4', type: 'single',
    stem: `KiranaLoop's store apps and delivery vans look up \`api.kiranaloop.example\` and \`img.kiranaloop.example\` very often, because both are CNAME records with a TTL of 10 seconds: \`api\` points at the DNS name of \`kl-alb\`, and \`img\` at the domain name of a CloudFront distribution. Amazon Route 53 now bills about 1 billion queries a month for these two names. Both names are also part of a failover plan that needs DNS answers to change within about a minute. KiranaLoop wants to cut the DNS cost without slowing failover. Which solution meets these requirements?`,
    keywords: ['cut the DNS cost without slowing failover', 'change within about a minute'],
    options: [
      { text: `Replace both CNAME records with alias A and AAAA records that point at \`kl-alb\` and at the CloudFront distribution, as failover alias records where the plan needs them.`, correct: true,
        why: `Route 53 does not charge for queries to alias records that point at AWS resources, so about {{cost:route53.queries.million * 1000}} a month of query charges disappears. An alias answers with the resource's current addresses and uses the resource's TTL (60 seconds for a load balancer), so failover still takes effect within about a minute.` },
      { text: `Raise the TTL of both CNAME records to 86,400 seconds.`, correct: false,
        why: `Resolvers would ask far less often, so the bill would fall, but cached answers could then outlive a failover by up to a day, which breaks the plan.` },
      { text: `Move the two names into a Route 53 private hosted zone.`, correct: false,
        why: `A private hosted zone answers only inside the VPCs associated with it; store apps and vans on the internet could no longer resolve the names.` },
      { text: `Create Route 53 Resolver inbound endpoints so that the apps' queries are answered inside the VPC.`, correct: false,
        why: `Inbound endpoints let on-premises networks resolve names in a VPC and are billed per network interface per hour ({{price:route53.resolver.eni.hour}}); devices on the internet cannot use them, and public queries would still be billed.` }
    ],
    explain: `Decision rule: point Route 53 names at AWS resources (load balancers, CloudFront distributions, API Gateway domains, S3 website endpoints, Global Accelerator) with alias records: their queries are free, they work at the zone apex, and they follow the resource's addresses and TTL. CNAME queries are billed, and a CNAME to another Route 53 record counts as two queries. Short TTLs mean more billed queries, so set them by how fast answers must change.`,
    lessons: ['m04-l1'] },

  { id: 'saa2-062', set: 'exam2', domain: 3, task: '3.2', type: 'single',
    stem: `An Ajmer telecom operator's prepaid recharge API is a Java service on EC2 instances in an Auto Scaling group behind an Application Load Balancer. Each request spends most of its time waiting on the billing system, so during recharge rushes latency rises sharply while average CPU stays near 25%, and the group's target tracking policy on CPU at 50% never scales out. A load test shows that one instance serves about 12,000 requests a minute before its latency degrades. The operator wants the group to add instances as soon as the load per instance passes that level. Which scaling change meets this requirement?`,
    keywords: ['latency rises sharply while average CPU stays near 25%', 'one instance serves about 12,000 requests a minute', 'add instances as soon as the load per instance passes that level'],
    options: [
      { text: `Replace the CPU policy with a target tracking policy on the predefined \`ALBRequestCountPerTarget\` metric for the group's target group, with a target value of about 10,000.`, correct: true,
        why: `The metric is the average number of requests each target receives per minute, so it falls in proportion as instances are added, which target tracking needs. A target below the measured 12,000 leaves headroom for sudden rises.` },
      { text: `Lower the CPU target of the existing policy to 15%.`, correct: false,
        why: `CPU barely moves with this load, so a lower target mostly keeps extra instances running all day while still reacting late to a rush; the policy should follow the metric that saturates first.` },
      { text: `Create a target tracking policy on the load balancer's \`TargetResponseTime\` metric.`, correct: false,
        why: `Latency does not fall in proportion to the number of instances, so target tracking cannot size the group from it; AWS lists load balancer latency among the metrics that do not work for target tracking.` },
      { text: `Create a target tracking policy on the load balancer's total \`RequestCount\` metric.`, correct: false,
        why: `The total request count does not change when instances are added, so the policy would keep scaling out; the per-target count is the form that works.` }
    ],
    explain: `Decision rule: scale on the metric that saturates first and that falls in proportion as instances are added: CPU for CPU-bound services, \`ALBRequestCountPerTarget\` (requests per target per minute, with the target value taken from a load test) for I/O-bound request handlers, backlog per instance for queue workers. Totals and latency do not work as target tracking metrics.`,
    lessons: ['m05-l4'] },

  { id: 'saa2-063', set: 'exam2', domain: 4, task: '4.1', type: 'single',
    stem: `A Panchkula ed-tech company hosts a school-management application for 40 partner schools, with one Single-AZ Amazon RDS for PostgreSQL DB instance per school, because the vendor supports only RDS for PostgreSQL. Each database starts at 20 to 40 GB. Growth is unpredictable: a few schools may reach 600 GB within two years, while most will stay under 100 GB. The team plans to allocate 1,000 GB of gp3 storage to every instance so that nobody has to watch free space. The company wants the lowest storage cost without databases running out of space and with no manual resizing. Which solution meets these requirements?`,
    keywords: ['Growth is unpredictable', 'lowest storage cost without databases running out of space', 'no manual resizing'],
    options: [
      { text: `Allocate 100 GB of gp3 storage to each instance and turn on storage autoscaling with a maximum storage threshold of 1,000 GB.`, correct: true,
        why: `RDS adds storage by itself when free space falls to 10% for five minutes, by at least 10 GiB or 10% each time, up to the threshold, without downtime. The 40 instances start at {{cost:rds.gp3.gbmonth * 4000}} a month of storage instead of {{cost:rds.gp3.gbmonth * 40000}}, and each grows only when its school does.` },
      { text: `Allocate 1,000 GB to each instance now, and reduce the allocation later once real usage is known.`, correct: false,
        why: `RDS storage can grow but never shrink, so the 40 TB would be billed for the life of the databases; getting smaller means migrating to new instances.` },
      { text: `Allocate 20 GB to each instance and add storage by hand when a CloudWatch alarm on \`FreeStorageSpace\` fires.`, correct: false,
        why: `It is cheap at first, but it is the manual resizing the company wants to avoid, and a fast-growing school could fill its storage before anyone acts.` },
      { text: `Use magnetic storage, which grows automatically as data is added.`, correct: false,
        why: `Magnetic storage is a previous-generation type with a fixed allocation, and storage autoscaling does not work with it.` }
    ],
    explain: `Decision rule: for databases with unpredictable growth, allocate for today's data plus a margin and turn on RDS storage autoscaling with a maximum threshold. You pay for what is allocated, and an allocation never shrinks, so over-provisioning up front is a permanent cost. Aurora storage grows and shrinks by itself, where the engine choice allows Aurora.`,
    lessons: ['m07-l1'] },

  { id: 'saa2-064', set: 'exam2', domain: 3, task: '3.3', type: 'single',
    stem: `KiranaLoop's distributor portal uses the Aurora PostgreSQL cluster \`kl-aurora\`: a provisioned db.r8g.large writer and one db.r8g.large reader. When distributors upload price lists, at unpredictable times, the writer's CPU and memory stay at their limits for 10 to 40 minutes and uploads time out; the rest of the time the writer is mostly idle. Moving the writer to a larger instance class means a planned failover each time, and the peaks cannot be predicted. The team wants writer capacity that grows and shrinks with the load automatically, without dropping connections, and is paid for only while it is used. Which solution meets these requirements?`,
    keywords: ['at unpredictable times', 'grows and shrinks with the load automatically, without dropping connections', 'paid for only while it is used'],
    options: [
      { text: `Add Aurora Serverless v2 (\`db.serverless\`) instances to \`kl-aurora\` with a capacity range such as 2 to 32 ACUs, fail over so that a serverless instance becomes the writer, and keep a serverless reader in promotion tier 0 or 1.`, correct: true,
        why: `Aurora Serverless v2 changes each instance's capacity in steps as small as 0.5 ACU while it runs, without interrupting connections or waiting for a quiet moment, billed per ACU-hour ({{price:aurora.serverless.acu.hour}}). A cluster can mix provisioned and serverless instances, and readers in tiers 0 and 1 follow the writer's capacity so that they can take over at full size.` },
      { text: `Turn on Aurora Auto Scaling for Aurora Replicas with a target of 60% CPU.`, correct: false,
        why: `Replica auto scaling adds and removes readers; uploads are writes, and only the writer can take them.` },
      { text: `Put Amazon RDS Proxy in front of the cluster.`, correct: false,
        why: `A proxy pools connections and smooths failovers; it adds no CPU or memory to the writer.` },
      { text: `Schedule a change of the writer to db.r8g.4xlarge every morning, and back to db.r8g.large every evening.`, correct: false,
        why: `The peaks come at unpredictable times, every class change is a failover, and the larger class is paid for all day.` }
    ],
    explain: `Decision rule: for a relational writer whose load is spiky or unpredictable, use Aurora Serverless v2 instances, which scale capacity in place (0.5 ACU steps, no dropped connections) and can be mixed with provisioned instances. Replicas and replica auto scaling help reads only, RDS Proxy helps connections, and serverless costs more than a provisioned instance that is busy all day.`,
    lessons: ['m07-l2'] },

  { id: 'saa2-065', set: 'exam2', domain: 3, task: '3.5', type: 'multi', pick: 2,
    stem: `A Manipal ed-tech company's online courses are taught by instructors in Europe, North America and Australia. Instructors upload lecture recordings of 1 to 4 GB from a browser app to one S3 bucket in ap-south-1 through presigned URLs, each as a single PUT request. Uploads from far away are slow, and when a connection drops near the end, the whole file must be sent again. The processing pipeline reads only from this bucket. Which TWO changes together make the uploads faster and more reliable with the LEAST operational overhead?`,
    keywords: ['Uploads from far away are slow', 'the whole file must be sent again', 'reads only from this bucket', 'LEAST operational overhead'],
    options: [
      { text: `Turn on S3 Transfer Acceleration for the bucket and generate the presigned URLs for its accelerate endpoint.`, correct: true,
        why: `Uploads then enter the AWS network at a nearby CloudFront edge location and travel to Mumbai on the AWS backbone, which helps most over long distances. It is a bucket setting plus a client option, with an extra charge per GB accelerated.` },
      { text: `Upload each recording as a multipart upload: the app gets a presigned URL for each part, sends the parts in parallel and retries only the parts that fail.`, correct: true,
        why: `Parallel parts use more of the instructor's bandwidth, and a dropped connection costs one part, not the whole file. Add a lifecycle rule that aborts incomplete multipart uploads, so that abandoned parts stop being billed.` },
      { text: `Create upload buckets in Europe, the United States and Australia, replicate them to the bucket in ap-south-1, and let each instructor upload to the nearest one.`, correct: false,
        why: `It would also shorten the distance, but it means four buckets, replication rules, routing logic in the app and replication charges, for what one bucket setting achieves.` },
      { text: `Move the bucket's objects to an S3 Express One Zone directory bucket.`, correct: false,
        why: `S3 Express One Zone cuts latency for compute in the same AZ; it does nothing for a long internet path from another continent.` },
      { text: `Extend the expiry of the presigned URLs to seven days.`, correct: false,
        why: `A longer expiry lets a slow upload finish, but it neither speeds it up nor lets it resume, and it leaves a working upload URL around for a week.` }
    ],
    explain: `Decision rule: for large uploads from far away into one bucket, combine S3 Transfer Acceleration (entry at a nearby edge location, then the AWS backbone) with multipart upload (parallel parts; a failure costs one part). The Speed Comparison tool shows the gain for each location, and a lifecycle rule should abort incomplete multipart uploads.`,
    lessons: ['m06-l1', 'm06-l5'] }
]);
