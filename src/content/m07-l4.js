/* Lesson 7.4 (30 minutes): caching with ElastiCache (Valkey, Redis OSS and Memcached, node-based clusters and
   cluster mode, ElastiCache Serverless, cache-aside and write-through, TTLs and stampede protection, and MemoryDB
   or ElastiCache durability when the data must not be lost). */
COURSE.addLessons('m07', [{
  id: 'm07-l4',
  num: '7.4',
  title: 'Caching with ElastiCache',
  minutes: 30,
  label: 'High priority',
  prereqs: ['m07-l1', 'm04-l3'],
  exam: ['3.3', '4.3', '2.1'],
  simple: `A cache keeps copies of data you read often in memory, so most requests never reach the database. ElastiCache runs Valkey, Redis OSS or Memcached for you, on servers you size or as a serverless cache that scales by itself. You decide what to cache, for how long, and what happens when a popular entry expires and many requests ask for it at the same moment.`,
  analogy: {
    text: `A cache is the shelf of fast-moving goods behind a kirana counter: atta, sugar and oil within reach, everything else in the storeroom. When a packet runs out the shopkeeper fetches more and puts it on the shelf (cache-aside), and anything past its date goes (TTL). If the festival sweets run out while forty customers wait, sending forty helpers to the storeroom at once is a stampede; sending one while the others wait is the protection.`,
    limit: `A shopkeeper notices when the storeroom price changes, but a cache does not: until its TTL runs out or your code deletes the key, it serves the old value.`
  },
  how: [
    `### Engines and deployment options
{{term:Amazon ElastiCache}} runs three engines:

- **{{term:Valkey}}**: the open-source fork of Redis OSS 7.2, run by the Linux Foundation, and the engine that gets ElastiCache's new features. Versions 7.2 to 9.2 (9.2 on node-based clusters only); nodes cost 20% less than Redis OSS and serverless 33% less.
- **Redis OSS** up to 7.1, with the same commands. Versions 4 and 5 have been in paid Extended Support since 1 February 2026 and version 6 leaves standard support on 31 January 2027: the trap from {{lesson:m07-l1}} again.
- **Memcached** 1.6: a simple multithreaded key-value cache without replication or persistence.

**Node-based clusters** use node types you choose, such as \`cache.t4g.micro\` ({{price:elasticache.t4g.micro.valkey.hour}}) or \`cache.r7g.large\` ({{price:elasticache.r7g.large.valkey.hour}}). *Cluster mode disabled* means one shard with a primary and up to five replicas; *cluster mode enabled* means up to 500 shards over 16,384 hash slots and cluster-aware clients. Multi-AZ failover needs a replica.

**ElastiCache Serverless** needs only a name. It always spans three AZs, always uses TLS and encryption at rest, always runs in cluster mode and scales by itself. It bills data stored at {{price:elasticache.serverless.valkey.gbhour}} (at least 100 MB per Valkey cache, 1 GB for the other engines) plus ElastiCache Processing Units at {{price:elasticache.serverless.valkey.ecpu.million}}, about 1 ECPU per KB read or written. The smallest Valkey cache costs {{cost:elasticache.serverless.valkey.gbhour * 0.1 * 730}} a month before any request; usage limits cap the rest.

### Cache-aside, write-through and TTLs
- **{{term:cache-aside}}** (lazy loading): read the cache; on a miss read the database, store the value with a TTL and return it. Only requested data is cached and a cache outage means slower reads, not failures; the price is a slow first read and staleness up to the TTL. On a write, update the database, then **delete** the key, so two writers cannot leave the older value behind.
- **{{term:write-through}}**: every write updates the database and the cache together. Reads stay fresh, writes get slower and the cache holds data nobody reads, so keep a TTL anyway.

Add jitter to TTLs (for example ±10%) so keys loaded together do not expire together. ElastiCache's default eviction policy, \`volatile-lru\`, evicts only keys that have a TTL, so a cache full of keys without one starts refusing writes.

### Stampede protection
When a hot key expires, every request in that moment misses and queries the database: a {{term:cache stampede}}. Let one caller rebuild while the others wait, using a short lock (\`SET lock:<key> <token> NX PX 3000\`); jitter TTLs; or refresh hot keys before they expire.`,
    { type: 'diagram', kind: 'sequence', id: 'm07-l4-d1', title: 'Cache-aside with a stampede lock for product PR-ATTA-5KG', desc: 'The catalogue service sends GET product:PR-ATTA-5KG to the Valkey cache and gets a miss. It sets lock:product:PR-ATTA-5KG with NX and a 3-second expiry; the cache answers OK, so this request rebuilds the value. It queries the catalogue database, receives the row, stores it with a 300-second TTL plus or minus 10 percent and deletes the lock. Requests that lost the lock wait 20 milliseconds and read the cache again, so the database sees one query instead of fifty.',
      actors: ['Catalogue service', 'Valkey cache', 'Catalogue database'],
      steps: [
        { from: 0, to: 1, label: 'GET product:PR-ATTA-5KG' },
        { from: 1, to: 0, label: 'miss', style: 'dashed' },
        { from: 0, to: 1, label: 'SET lock:product:PR-ATTA-5KG NX PX 3000' },
        { from: 1, to: 0, label: 'OK: you rebuild it', style: 'dashed' },
        { from: 0, to: 2, label: 'SELECT the product row' },
        { from: 2, to: 0, label: 'row', style: 'dashed' },
        { from: 0, to: 1, label: 'SET product:… EX 300 ± 10%, DEL lock' },
        { note: 'callers that lost the lock wait 20 ms and GET again', at: 0 }
      ] },
    `### When the data must not be lost
A cache may lose recent writes when a node fails, which is fine when the database can rebuild everything. When the in-memory store *is* the system of record, use {{term:Amazon MemoryDB}}: the same Valkey and Redis OSS commands, every write committed to a Multi-AZ transaction log before it is acknowledged, strongly consistent reads from primaries, at {{price:memorydb.r7g.large.valkey.hour}} per \`db.r7g.large\` node-hour. Since Valkey 9.0, node-based ElastiCache clusters can also be durable: *synchronous* writes (no data loss, single-digit-millisecond writes, {{price:elasticache.r7g.large.valkey.syncdur.hour}} extra per \`cache.r7g.large\` node-hour) or *asynchronous* writes (up to 10 seconds of writes at risk, no extra charge). Serverless caches have no durability option. KiranaLoop keeps stock and orders in DynamoDB ({{lesson:m07-l5}}) and caches only what it can rebuild.`
  ],
  examples: [
    {
      title: 'A serverless Valkey cache for the catalogue, with cache-aside, TTL jitter and a stampede lock',
      intro: `Against AWS Emulator, which serves real Valkey commands over TLS for serverless caches. A hidden setup step has recreated \`kl-vpc\`, its isolated subnets and \`kl-app-sg\`. The first tab creates the cache and its security group. The Python tab uses a minimal client written for this example so nothing needs installing; services use a cluster-aware client such as Valkey GLIDE, Lettuce or Jedis. The database read is **simulated** with a 100 ms sleep so you can count how often it happens. Predict how many database reads 50 simultaneous requests cause, with and without the lock.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `VPC_ID=$(aws ec2 describe-vpcs --filters Name=tag:Name,Values=kl-vpc --query 'Vpcs[0].VpcId' --output text)
APP_SG=$(aws ec2 describe-security-groups --filters Name=group-name,Values=kl-app-sg --query 'SecurityGroups[0].GroupId' --output text)
SUBNETS=$(aws ec2 describe-subnets --filters Name=tag:Name,Values=kl-isolated-1a,kl-isolated-1b --query 'Subnets[].SubnetId' --output text)

# 1. The cache's security group: port 6379 from the application tier only
CACHE_SG=$(aws ec2 create-security-group --group-name kl-cache-sg --description "KiranaLoop cache" \\
  --vpc-id "$VPC_ID" --query GroupId --output text)
aws ec2 authorize-security-group-ingress --group-id "$CACHE_SG" --protocol tcp --port 6379 \\
  --source-group "$APP_SG" --query 'Return' --output text

# 2. A serverless Valkey cache with hard usage limits, so a bug cannot run up the bill
aws elasticache create-serverless-cache --serverless-cache-name kl-catalogue-cache --engine valkey \\
  --subnet-ids $SUBNETS --security-group-ids "$CACHE_SG" \\
  --cache-usage-limits 'DataStorage={Maximum=1,Unit=GB},ECPUPerSecond={Maximum=5000}' \\
  --tags Key=project,Value=kiranaloop Key=lab,Value=m07 Key=owner,Value=purvam Key=expires,Value=2027-01-31 \\
  --query 'ServerlessCache.[ServerlessCacheName,Status]' --output text
until [ "$(aws elasticache describe-serverless-caches --serverless-cache-name kl-catalogue-cache --query 'ServerlessCaches[0].Status' --output text)" = available ]; do sleep 2; done
aws elasticache describe-serverless-caches --serverless-cache-name kl-catalogue-cache \\
  --query 'ServerlessCaches[0].{Status:Status,Engine:Engine,Version:FullEngineVersion,Limits:CacheUsageLimits}' --output yaml`, run: { id: 'm07-l4-create', env: 'emulator', transcript: true,
          setup: `VPC=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --tag-specifications 'ResourceType=vpc,Tags=[{Key=Name,Value=kl-vpc}]' --query Vpc.VpcId --output text)
aws ec2 create-subnet --vpc-id "$VPC" --cidr-block 10.20.20.0/24 --availability-zone ap-south-1a --tag-specifications 'ResourceType=subnet,Tags=[{Key=Name,Value=kl-isolated-1a}]' > /dev/null
aws ec2 create-subnet --vpc-id "$VPC" --cidr-block 10.20.21.0/24 --availability-zone ap-south-1b --tag-specifications 'ResourceType=subnet,Tags=[{Key=Name,Value=kl-isolated-1b}]' > /dev/null
aws ec2 create-security-group --group-name kl-app-sg --description "KiranaLoop app tier" --vpc-id "$VPC" > /dev/null` } },
        { label: 'cache_aside.py', lang: 'python', code: `"""Cache-aside with a TTL and stampede protection against kl-catalogue-cache.
The cache is real Valkey on AWS Emulator; the database read is simulated with a 100 ms sleep."""
import json, os, random, socket, ssl, statistics, threading, time
import boto3

cache = boto3.client("elasticache").describe_serverless_caches(ServerlessCacheName="kl-catalogue-cache")["ServerlessCaches"][0]
HOST, PORT = cache["Endpoint"]["Address"], cache["Endpoint"]["Port"]
TLS = ssl.create_default_context(cafile=os.environ.get("AWS_CA_BUNDLE"))   # serverless caches accept only TLS


class Valkey:
    """The smallest useful RESP client: send one command, read one reply."""
    def __init__(self):
        self.sock = TLS.wrap_socket(socket.create_connection((HOST, PORT), timeout=5), server_hostname=HOST)
        self.buf = self.sock.makefile("rb")

    def cmd(self, *args):
        parts = [b"*%d\\r\\n" % len(args)] + [b"$%d\\r\\n%s\\r\\n" % (len(str(a).encode()), str(a).encode()) for a in args]
        self.sock.sendall(b"".join(parts))
        line = self.buf.readline().rstrip(b"\\r\\n")
        kind, rest = line[:1], line[1:]
        if kind == b"-": raise RuntimeError(rest.decode())
        if kind == b":": return int(rest)
        if kind == b"$": return None if rest == b"-1" else self.buf.read(int(rest) + 2)[:-2].decode()
        return rest.decode()                                   # simple strings such as OK


DB_READS = 0
COUNT = threading.Lock()


def read_product_from_db(product_id):
    global DB_READS
    with COUNT:
        DB_READS += 1
    time.sleep(0.100)                                          # the simulated catalogue query
    return {"productId": product_id, "name": "Atta, 5 kg pack", "priceInr": 265}


def ttl():
    return int(300 * random.uniform(0.9, 1.1))                 # jitter: keys loaded together expire apart


def get_product_naive(r, pid):
    hit = r.cmd("GET", f"product:{pid}")
    if hit is not None:
        return json.loads(hit)
    row = read_product_from_db(pid)                            # every caller that misses goes to the database
    r.cmd("SET", f"product:{pid}", json.dumps(row), "EX", ttl())
    return row


def get_product_locked(r, pid):
    for _ in range(100):                                       # give up waiting after about 2 seconds
        hit = r.cmd("GET", f"product:{pid}")
        if hit is not None:
            return json.loads(hit)
        if r.cmd("SET", f"lock:product:{pid}", "rebuilding", "NX", "PX", 3000) == "OK":
            row = read_product_from_db(pid)                    # only the lock holder reads the database
            r.cmd("SET", f"product:{pid}", json.dumps(row), "EX", ttl())
            r.cmd("DEL", f"lock:product:{pid}")
            return row
        time.sleep(0.020)                                      # someone else is rebuilding: look again soon
    return read_product_from_db(pid)


def ms(fn, *args):
    start = time.perf_counter()
    fn(*args)
    return (time.perf_counter() - start) * 1000


def stampede(fn, callers=50):
    """All callers arrive together right after the key expired."""
    global DB_READS
    r.cmd("DEL", "product:PR-ATTA-5KG")
    DB_READS, clients, latencies = 0, [Valkey() for _ in range(callers)], []
    gate = threading.Barrier(callers)

    def one(client):
        gate.wait()
        latencies.append(ms(fn, client, "PR-ATTA-5KG"))

    threads = [threading.Thread(target=one, args=(c,)) for c in clients]
    for t in threads: t.start()
    for t in threads: t.join()
    return DB_READS, statistics.median(latencies), max(latencies)


r = Valkey()
print(f"Connected over TLS to {cache['ServerlessCacheName']} ({cache['Engine']} {cache['FullEngineVersion']})")
r.cmd("DEL", "product:PR-ATTA-5KG")
print("1) Cache-aside, one request at a time")
print(f"   miss: database read + SET with a TTL of 300 s ± 10%: {ms(get_product_naive, r, 'PR-ATTA-5KG'):6.1f} ms")
print(f"   hit:  served from the cache:                         {ms(get_product_naive, r, 'PR-ATTA-5KG'):6.1f} ms")
print(f"   remaining TTL is between 270 and 330 s: {270 <= r.cmd('TTL', 'product:PR-ATTA-5KG') <= 330}")
print("2) Stampede: 50 requests arrive together right after the key expired")
reads, p50, worst = stampede(get_product_naive)
print(f"   plain cache-aside:  {reads:2d} database reads, median {p50:6.1f} ms, slowest {worst:6.1f} ms")
reads, p50, worst = stampede(get_product_locked)
print(f"   with a SET NX lock: {reads:2d} database read,  median {p50:6.1f} ms, slowest {worst:6.1f} ms")`, run: { id: 'm07-l4-cache-aside', env: 'python', emulator: true, filename: 'cache_aside.py' } }
      ],
      after: `What to notice:

- **No node type, shard or replica count**: only subnets, a security group and usage limits that cap what a runaway loop can cost.
- **Where this runs in AWS.** The cache lives inside \`kl-vpc\`, so the program must run there too, for example on a catalogue instance or a Lambda function in \`kl-app-sg\`; your laptop has no path to it. The emulator answers on 127.0.0.1 but still checks the security group: without the 6379 rule it closed every connection.
- **A hit was hundreds of times faster than a miss**, and the jittered TTL landed between 270 and 330 seconds, so products loaded by the 03:00 refresh do not all expire together.
- **The stampede**: without protection all 50 requests queried the database; with the lock one did and 49 waited for its result. Their latency looks similar only because the simulated database does not slow down under load; a real one facing 50 copies of a heavy query, for hundreds of hot products during a sale, slows down for everyone.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `The catalogue uses cache-aside with a 300-second TTL. A distributor lowers the price of \`PR-ATTA-5KG\` from ₹265 to ₹249; the admin service updates the database but does nothing to the cache. A store owner opens the product 40 seconds later. What price do they see?`, options: [
      { text: '₹265, until the key expires up to about 260 seconds later.', correct: true, why: 'Cache-aside notices changes only when the key expires or is deleted; the admin service should delete product:PR-ATTA-5KG after the update.' },
      { text: '₹249, because ElastiCache watches the database for changes.', correct: false, why: 'The cache knows nothing about the database; your code must invalidate keys.' },
      { text: '₹249, because a TTL restarts whenever the row changes.', correct: false, why: 'A TTL counts down from when the key was written; database changes do not touch it.' },
      { text: 'An error, because the cached value no longer matches the database.', correct: false, why: 'Nothing compares the two; stale values are served silently.' }
    ] },
    { type: 'order', prompt: `Put the steps of a cache-aside read with stampede protection in order.`, items: [
      'GET the key and return the value if it is there',
      'On a miss, try SET lock:<key> <token> NX PX 3000',
      'If you got the lock, read the row from the database',
      'SET the key with its TTL plus jitter, then delete the lock',
      'If you did not get the lock, wait briefly and GET the key again'
    ], explain: `Only the lock holder touches the database; the others poll the cache for the value it writes. The lock's own expiry stops a crashed caller from blocking the key, and a final fallback to the database stops a request from waiting for ever.` }
  ],
  mistakes: [
    { mistake: `Caching without a TTL "because the data rarely changes".`, fix: `Every key needs a TTL: it bounds how long a missed invalidation stays wrong, and with the default \`volatile-lru\` policy keys without one are never evicted. Delete keys on writes as well; the TTL is the safety net.` },
    { mistake: `Updating the cached value on every write instead of deleting it.`, fix: `Two writers can interleave so the older value lands last and stays until the TTL. Update the database, then delete the key, and let the next read load the fresh row.` },
    { mistake: `Keeping stock levels, carts or payment state only in a cache.`, fix: `A node failure or an eviction can lose them. Keep the record of truth in a database (stock in DynamoDB with conditional writes for KiranaLoop), or use MemoryDB or a durable Valkey 9 cluster when the in-memory store must be the database.` }
  ],
  production: `KiranaLoop caches data that is read often and changes rarely: product details and prices, store profiles and delivery-slot lists, with TTLs of 1 to 10 minutes plus jitter and deletes on writes. The target is a hit rate above 90% on product reads; \`CacheHits\`, \`CacheMisses\` and \`ElastiCacheProcessingUnits\` are on the dashboard. The serverless cache starts at {{cost:elasticache.serverless.valkey.gbhour * 0.1 * 730}} a month plus requests, while a primary and a replica on \`cache.t4g.micro\` cost {{cost:elasticache.t4g.micro.valkey.hour * 2 * 730}} whether busy or idle; large, steady caches are usually cheaper on reserved nodes. The cache sits in private subnets behind \`kl-cache-sg\`, uses TLS, and clients authenticate with IAM or access-control users rather than a shared password.`,
  deeper: `### Releasing a lock safely
The example deletes its lock with a plain \`DEL\`. If a rebuild outlived the lock's 3 seconds, another caller may already hold a new lock, and that \`DEL\` would remove it. Production code stores a random token as the lock value and deletes the lock only if it still holds that token: Valkey 9's \`DELIFEQ\` does it in one command, older engines use a short Lua script.

### Other caches you already have
CloudFront caches whole responses at the edge ({{lesson:m04-l3}}), DynamoDB Accelerator (DAX) is a write-through cache built for DynamoDB ({{lesson:m07-l9}}), and RDS and Aurora keep their own buffer caches, which is why a read replica sometimes fixes a read problem with no cache at all. Add ElastiCache when the numbers show the database is the bottleneck and the data can be slightly stale.`,
  interview: {
    answer: `I cache only data that is read far more often than it changes and can be slightly stale, such as product details. On AWS that is ElastiCache with Valkey: serverless for spiky or small loads, node-based clusters when it is large and steady. I use cache-aside with a TTL plus jitter, delete keys when the data changes, and protect hot keys from a stampede with a short lock so one caller rebuilds while the others wait. The cache is never the only copy: stock, carts and payments stay in a database, and if the in-memory store must be the system of record I choose MemoryDB, or ElastiCache with synchronous durability on Valkey 9.`,
    followups: [
      { q: 'Cache-aside or write-through?', a: 'Cache-aside caches only what is read and survives a cache outage, at the cost of slow first reads and staleness up to the TTL. Write-through keeps the cache fresh but slows every write and caches data nobody reads. I default to cache-aside with deletes on write.' },
      { q: 'Serverless or node-based?', a: 'Serverless bills GB-hours and ECPUs with a 100 MB minimum for Valkey and needs no capacity planning, so it suits spiky or small caches. Node-based clusters bill per node-hour whatever the load, so they win for large, steady caches, especially on reserved nodes.' }
    ]
  },
  recall: {
    line: 'ElastiCache: Valkey (cheapest, newest features), Redis OSS (≤ 7.1; v6 leaves standard support 31 Jan 2027), Memcached. Cluster mode: ≤ 500 shards over 16,384 slots. Serverless: 3 AZs, TLS, cluster mode, GB-hours (min 100 MB Valkey) + ECPUs. Cache-aside + jittered TTL + delete on write; stampede lock with SET NX PX. Must not lose it: MemoryDB or durable Valkey 9 nodes.',
    cards: [
      { front: 'What is a cache stampede and how do you prevent it?', back: 'A hot key expires and every concurrent request misses and queries the database at once. Let one caller rebuild under a short lock (SET NX PX) while the others wait, jitter TTLs and refresh hot keys early.' },
      { front: 'ElastiCache or MemoryDB?', back: 'ElastiCache for data a database can rebuild. MemoryDB when the in-memory store is the system of record: every write committed to a Multi-AZ transaction log before it is acknowledged. Node-based Valkey 9 ElastiCache clusters can also be made durable.' }
    ]
  },
  quick: [
    { id: 'm07-l4-q1', type: 'single', stem: 'A catalogue API reads the same 5,000 products thousands of times a minute; prices change a few times a day and may be up to 5 minutes stale. Traffic triples during sales. What fits best?', options: [
      { text: 'ElastiCache Serverless for Valkey with cache-aside, a TTL of a few minutes and deletes when prices change', correct: true, why: 'Read-heavy, tolerant of short staleness and spiky: what a serverless cache with lazy loading handles.' },
      { text: 'Amazon MemoryDB as the primary store for the catalogue', correct: false, why: 'The catalogue already has a database; it needs a cache, not a second durable database.' },
      { text: 'A larger RDS instance class', correct: false, why: 'It may help, but costs more than caching data that is read thousands of times between changes.' },
      { text: 'Memcached with write-through and no TTL', correct: false, why: 'Without a TTL a missed invalidation stays wrong for ever.' }
    ] },
    { id: 'm07-l4-q2', type: 'multi', stem: 'Which two statements about ElastiCache Serverless are true? (Choose two.)', options: [
      { text: 'Data is always spread across three AZs and encryption in transit is always on.', correct: true, why: 'Serverless caches are Multi-AZ and require TLS by design.' },
      { text: 'Clients must support cluster mode.', correct: true, why: 'Serverless caches run in cluster mode only.' },
      { text: 'You choose the node type and number of shards.', correct: false, why: 'That is a node-based cluster; a serverless cache needs only a name and optional limits.' },
      { text: 'It supports Valkey 9\'s synchronous durability.', correct: false, why: 'Durability is a node-based cluster feature only.' }
    ] },
    { id: 'm07-l4-q3', type: 'short', stem: 'Name the caching pattern in which the application reads the cache first and, on a miss, loads the value from the database and writes it to the cache.', accept: ['cache-aside', 'cache aside', 'lazy loading', 'lazy-loading', 're:^(cache[- ]aside|lazy[- ]loading)( pattern)?$'], explain: 'Cache-aside, also called lazy loading. Write-through writes to the cache on every database write instead.' }
  ],
  refs: [
    { title: 'Choosing between deployment options (Amazon ElastiCache User Guide)', url: 'https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/WhatIs.deployment.html' },
    { title: 'Engine versions and upgrading in ElastiCache (Amazon ElastiCache User Guide)', url: 'https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/engine-versions.html' },
    { title: 'What is MemoryDB (Amazon MemoryDB Developer Guide)', url: 'https://docs.aws.amazon.com/memorydb/latest/devguide/what-is-memorydb.html' }
  ]
}]);
