# Lab 7: The KiranaLoop data model: 10,000 items, no oversells and a tested restore

> Generated from the course content by `tools/build.mjs`. Edit `src/content/`, not this file.

**Module:** 7 · Databases: RDS, Aurora, DynamoDB and caching  
**Time:** about 60 minutes  
**Portfolio project:** P2 (M7 data model)

> **Hourly-billed resources.** Two RDS for PostgreSQL db.t4g.micro instances bill by the hour from the moment RDS accepts each request: `kl-reporting` and its restored copy `kl-reporting-restored`, USD 0.021 per hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/rds/postgresql/pricing/) each plus 20 GB of gp3 storage each (USD 0.131 per GB-month (ap-south-1, checked 2026-12-23, https://aws.amazon.com/rds/postgresql/pricing/), prorated). The base stack adds two interface endpoints for Session Manager (USD 0.013 per hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/privatelink/pricing/) each) and the tunnel instance `kl-db-tunnel`, a t4g.micro (USD 0.0056 per hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/ec2/pricing/on-demand/)). Together that is about USD 0.082 (ap-south-1 prices checked 2026-12-23) an hour, about USD 1.96 (ap-south-1 prices checked 2026-12-23) a day if forgotten. Stopping an RDS instance does not end the storage charge, and RDS starts a stopped instance again after seven days: run `cleanup.sh`, which deletes both instances, the manual snapshot, the secret, the table and the stack. On the Free plan these charges come out of your credits; db.t4g.micro is one of the RDS instance classes the Free plan allows. Set a timer for 50 minutes and clean up before it ends.

## Goal

Build the data layer of KiranaLoop's order platform and prove three things about it. First, `kl-orders` is one DynamoDB table that answers every question the order path asks with a single request on a key: you create it with its two indexes, load 10,000 store, stock and order items with a Java batch writer that resends what DynamoDB could not write, and run the six access patterns of lesson 7.7 (Access-pattern-first and single-table design) with the read units each one costs. Second, it never oversells: 20 writers start at the same moment and try to place 200 one-bag orders against 100 bags of atta, first with the read-then-write code that every team writes once, then with the conditional transaction of lesson 7.8 (Capacity modes, TTL, Streams and transactions). Third, the reporting database `kl-reporting` (RDS for PostgreSQL) can be restored: you take a manual snapshot, let the source move on, restore the snapshot into a new instance with the settings a restore does not copy (lesson 7.1 (Amazon RDS)), and count the rows on both. Then you delete both databases.

## Done when

`./kl-data.sh patterns` runs all six access patterns of lesson 7.7 (store profile, a store's orders by date range newest first, an order by ID, a store's stock list, one stock item before reserving it, and the low-stock list from the sparse GSI2) as key-based requests, four Queries and two GetItems with no Scan, and prints the read units of each. `kl-orders` holds the 10,000 loaded items. The safe oversell test ends with exactly 100 confirmed orders, 0 bags left and no negative stock anywhere. `kl-reporting-restored` holds exactly what the snapshot held (50 stores, 7,950 orders from 1 to 23 December) while `kl-reporting` has moved on to 8,050. `./verify.sh` checks all of this; after `cleanup.sh`, `./verify.sh --after-cleanup` confirms that both databases, the snapshot and the table are gone, and the sweep is clean.

## How this lab was tested

Tested on 26 December 2026 in the build sandbox, which has no AWS account. In the example runner: the Maven builds of `solution/` (Java 25, AWS SDK for Java 2.x 2.61.6, PostgreSQL JDBC driver 42.7.15) with its 27 unit tests, which check the key layout and the sparse rule, the sample data (exactly 10,000 items, the same on every run), the batch writer against a stand-in table that leaves requests unprocessed, the six requests and the checkout transaction, and of `starter/`, which compiles with the tests of EXERCISE 2 to 4 skipped; `mvn test` and `cdk synth` of `base-cdk` with cdk-nag. Then, against AWS Emulator 1.0.1367: `base-emulator.sh`, `solution/create-table.sh`, the bulk load (the emulator returned some requests in `UnprocessedItems`, so the resend loop ran), the six patterns, both oversell runs, `create-db.sh`, the JDBC load of `kl-reporting`, `snapshot-db.sh`, the copy of 24 December, `solution/restore-db.sh`, the row counts on both instances, the starter stopping at EXERCISE 1 and 2, `verify.sh` (every check passed), `cleanup.sh` with the sweep, and `verify.sh --after-cleanup`. AWS Emulator runs RDS for PostgreSQL further than its control plane: each instance gets a PostgreSQL endpoint on 127.0.0.1 that speaks the wire protocol with TLS over an embedded SQL engine, and a snapshot and a restore carry the rows. It accepts a subset of PostgreSQL (no `generate_series` source with an alias, no `date '…'` literals, at most 1,000 bound parameters per statement), so kl-data sticks to plain `CREATE TABLE`, batched `INSERT`, `count`, `sum` and `GROUP BY`. The RDS Data API refuses an RDS instance there ("Invalid cluster arn"), as it would in AWS, which offers the Data API only for Aurora clusters; so the lab reaches the database over JDBC. `tools/cdk-check.sh` passed for base-cdk: five unit tests and a cdk-nag clean synth with four written acknowledgements. All scripts pass `bash -n` and shellcheck 0.12.0. Not run, because they need a real account: `cdk deploy`, Session Manager tunnels (the emulator has no session data channel; there connect.sh prints the database endpoint itself), real creation, snapshot and restore times, real throttling and conflict rates, and `psql`, which the sandbox does not have.

## Setup

You need the Module 1 baseline (the `kl-dev` profile and the sweep), Java 25, Maven 3.10, `jq`, the AWS CDK CLI and `cdk bootstrap` from Module 5, the Session Manager plugin for the AWS CLI from Module 3, and AWS Emulator for the rehearsal. Work in `labs/m07-data`. You rehearse everything in the emulator first, which is free, then run it in your account in one go with the timer on, because the two databases bill by the hour.

**Three terminals.** Terminal 1 talks to your account (`aws login`, `AWS_PROFILE=kl-dev`). Terminal 2 runs `aws-emulator`. Terminal 3 is pointed at the emulator with `source ../tools/emulator-env.sh` and is where you rehearse.

**What is ready-made, and what you write.** `base-cdk/` deploys the network the databases need, which is not this lab's topic: `kl-vpc` with isolated subnets only, the DB subnet group `kl-db-subnets`, the security groups, two Session Manager endpoints and `kl-db-tunnel`, a small instance whose only job is to forward your SQL connections. `kl-data` is a Maven project in `com.kiranaloop.data` with the batch writer, the access patterns, the oversell test and the reporting loader. The scripts `create-db.sh`, `snapshot-db.sh`, `connect.sh`, `verify.sh` and `cleanup.sh` sit in the lab folder; `create-table.sh` and `restore-db.sh` are in `solution/` and, with gaps, in `starter/`. The starter has five EXERCISE gaps: the sparse index in `table.json`, the sparse rule in Java, the resend loop of the batch writer, the checkout transaction and its cancellation reasons, and the restore command.

**On the Free plan.** RDS for PostgreSQL on db.t4g.micro (or db.t3.micro) is one of the configurations the Free plan accepts: AWS's [free database offers](https://aws.amazon.com/free/database/) list both classes for PostgreSQL, and the [RDS getting-started tutorial](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_GettingStarted.CreatingConnecting.PostgreSQL.html) shows a "Free tier" size for Free plan accounts. The hours and storage are paid from your credits like any other usage. DynamoDB on-demand requests in this lab cost fractions of a cent, and its first 25 GB of storage are free.

*Diagram (shown in the course app): What you build and how you reach it.* On the left, you work in WSL 2 with kl-data, the AWS CLI and connect.sh. In ap-south-1, the DynamoDB table kl-orders, with its indexes GSI1 and the sparse GSI2, receives the batch writes, Queries, GetItems and transactions of kl-data directly over the AWS API. The secret kl/reporting/admin in Secrets Manager holds the master password of the reporting database; kl-data reads it from there, so you never type or print it. Inside kl-vpc, which has isolated subnets only and no internet gateway, the tunnel instance kl-db-tunnel sits in the kl-app subnet of ap-south-1a; its SSM Agent connects out on port 443 to the interface endpoints for ssm and ssmmessages in the same subnet. Your Session Manager port-forwarding session reaches the databases through kl-db-tunnel: localhost port 15432 leads to kl-reporting and localhost port 15433 to kl-reporting-restored, both on port 5432 in the kl-data subnets behind kl-db-sg, which admits PostgreSQL only from kl-app-sg. kl-reporting writes the manual snapshot kl-reporting-before-offer, which RDS keeps at Region level, and the snapshot is restored into the new instance kl-reporting-restored.

*Names used in this lab*

| Thing | Name or value | Why |
|---|---|---|
| Table | `kl-orders`, keys `PK`/`SK`, `GSI1` (projects ALL), `GSI2` (sparse, INCLUDE `productName`, `qty`, `reorderLevel`) | The design of lesson 7.7 (Access-pattern-first and single-table design) and contract section 15 |
| Sample data | 50 stores (20 in Pune, 15 in Hyderabad, 15 in Bengaluru), 40 stock items and 159 orders each, 1 to 23 December 2026 | 50 + 2,000 + 7,950 = 10,000 items, generated from a fixed seed, so every run loads the same data |
| The store you query | `ST-PUN-0042`, Sharma Kirana Stores, with `ORD-2026-000187` and the stock of lesson 7.7 | Atta 34 bags (reorder at 12), ghee 2 tins (6), rice 40 bags (8), toor dal 3 packets (15) |
| The festival offer | 100 bags of `PR-ATTA-5KG` at `ST-PUN-0042`; 20 writers × 10 orders of one bag; orders `ORD-2026-200001` to `ORD-2026-200200`, dated 24 December | Twice as many attempts as bags, so every bag is fought over |
| Reporting database | `kl-reporting`, database `klreports`, tables `stores` and `orders`, master user `kl_admin` | The relational copy for reports (lesson 7.9 (Backups, global tables and choosing a database)) |
| Secret | `kl/reporting/admin` | The master user and a generated password, as in lesson 7.1 (Amazon RDS) |
| Snapshot and copy | `kl-reporting-before-offer`, restored into `kl-reporting-restored` | Named for the moment it captures: before the offer orders arrive |
| Tunnels | `localhost:15432` → `kl-reporting`, `localhost:15433` → `kl-reporting-restored` | Opened by `connect.sh` through `kl-db-tunnel`; on AWS Emulator it prints the endpoint itself |
| Base stack | `KlDataBase`: `kl-vpc`, `kl-app` 10.20.10.0/24 and 10.20.11.0/24, `kl-data` 10.20.20.0/24 and 10.20.21.0/24, `kl-db-subnets`, `kl-app-sg`, `kl-db-sg`, `kl-vpce-sg` | The addresses of contract section 15 |

**Decisions to notice.**

- **Four Queries and two GetItems, one of them on a sparse index.** Lesson 7.7 defines the store profile and the stock item before reserving it as GetItem on the full primary key. A Query with both keys would cost the same, but GetItem is the right call for one known item; what matters is that no pattern is a Scan.
- **A DynamoDB transaction with conditions, and retries only for conflicts.** Each checkout is one `TransactWriteItems`: the order with `attribute_not_exists(PK)` and the stock decrement with `qty >= :one`. A failed condition is an answer (sold out), never retried. `TransactionConflict` means another checkout held the same stock item at that moment, nothing was written, and another try after a random wait is safe. Twenty writers on one item make conflicts frequent, which is part of what the lab shows you.
- **A read before the write is advice, not a guard.** The safe checkout reads the stock with a strongly consistent GetItem (pattern 5) so that a sold-out shop answers at once, without a transaction. The read cannot stop an oversell: between the read and the write another writer can take the last bag, and only the condition catches that.
- **Automated backups off on the lab database.** With `--backup-retention-period 0` RDS skips the first automated backup after creation, so the instance is `available` (which a snapshot needs) a few minutes sooner, and the manual snapshot is the only backup, which is what the lab tests. Lesson 7.1's production settings keep seven days.
- **No final snapshot when you delete.** `cleanup.sh` deletes both instances with `--skip-final-snapshot` on purpose: the data is generated and rebuilt in seconds, and a final snapshot would outlive the instance and be billed as backup storage every month. For a database that matters, never skip it.
- **A tunnel instead of a public database.** The databases have no public address and no route to the internet. Session Manager forwards a local port through `kl-db-tunnel` (port forwarding to a remote host, as in lesson 5.3 (Operating without SSH: Systems Manager and EC2 Instance Connect)), so nothing listens on the internet and every session is an authenticated, logged API call. The tunnel and both databases sit in ap-south-1a, so the SQL traffic does not cross an AZ boundary.

## Steps

### 1. Build kl-data and see what it can do

kl-data is a Maven project in the package `com.kiranaloop.data`: Java 25, the AWS SDK for Java 2.x 2.61.6 pinned through the SDK's bill of materials, and the PostgreSQL JDBC driver for the reporting database. `mvn -q -B package` compiles, runs the unit tests and copies the dependency jars to `target/lib`, so that `java -jar` finds them; `./kl-data.sh` then runs the jar. Build the starter too: it compiles, and the tests of the Java exercises are skipped until you enable them. The first build downloads about 20 MB of jars from Maven Central.

```bash
(cd solution && mvn -q -B package)
grep -h 'Tests run' solution/target/surefire-reports/*.txt
(cd starter && mvn -q -B package)
grep -h 'Tests run' starter/target/surefire-reports/*.txt | grep -c 'Skipped: [1-9]'
ls solution/target/lib | wc -l
./kl-data.sh help
```

Output (real, ran 2026-12-26 locally):

```text
$ (cd solution && mvn -q -B package)
$ grep -h 'Tests run' solution/target/surefire-reports/*.txt
Tests run: 5, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.088 s -- in com.kiranaloop.data.AccessPatternsTest
Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.045 s -- in com.kiranaloop.data.BatchWriterTest
Tests run: 7, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.032 s -- in com.kiranaloop.data.CheckoutTest
Tests run: 5, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.010 s -- in com.kiranaloop.data.KlOrdersTest
Tests run: 6, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.422 s -- in com.kiranaloop.data.SampleDataTest
$ (cd starter && mvn -q -B package)
$ grep -h 'Tests run' starter/target/surefire-reports/*.txt | grep -c 'Skipped: [1-9]'
4
$ ls solution/target/lib | wc -l
48
$ ./kl-data.sh help
kl-data: the KiranaLoop data tool of the Module 7 lab (table kl-orders, reporting database kl-reporting)
  load                                  bulk-load the 10,000 sample items with BatchWriteItem
  patterns [--store ST-PUN-0042]        run the six access patterns of lesson 7.7 with their read units
  oversell [--unsafe]                   20 writers try 200 one-bag orders against 100 bags of atta
  rds-load --host H --port P            create and load the reporting tables (1-23 December)
  rds-copy-day --host H --port P [--date 2026-12-24]   copy one day's orders from kl-orders
  rds-count --host H --port P [--json]  count stores and orders (the restore check)
./connect.sh kl-reporting prints the --host and --port to use.
```

**Expected:** Five test classes and 27 tests with no failures in `solution/`; four starter test classes with skipped tests (the exercises); about 48 jars in `target/lib`; and the usage text of the six commands.

### 2. Read the base before you deploy it

`base-cdk/` is the Module 5 pattern again: a CDK app in Java with pinned versions, unit tests and the cdk-nag AWS Solutions checks. Its unit tests check the subnet addresses, that nothing is public, that port 5432 is open only to the tunnel's security group, the DB subnet group and the tunnel instance (t4g.micro, encrypted gp3, IMDSv2 required). `cdk synth` writes the CloudFormation template without touching AWS; the last command counts what it would create. Four cdk-nag findings are acknowledged in the code, each with a written reason: no flow logs for a one-session VPC, the AWS managed policy for the SSM Agent, no detailed monitoring and no termination protection for the tunnel.

```bash
mvn -q -B test
grep -h 'Tests run' target/surefire-reports/*.txt
cdk synth --no-notices -q
jq -r '.Resources[].Type' cdk.out/KlDataBase.template.json | sort | uniq -c
```

Output (real, ran 2026-12-26 locally):

```text
$ mvn -q -B test
$ grep -h 'Tests run' target/surefire-reports/*.txt
Tests run: 5, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 3.746 s -- in com.kiranaloop.cdk.DataBaseStackTest
$ cdk synth --no-notices -q
85 feature flags are not configured. Run 'cdk flags --unstable=flags' to learn more.
$ jq -r '.Resources[].Type' cdk.out/KlDataBase.template.json | sort | uniq -c
      1 AWS::CDK::Metadata
      1 AWS::EC2::Instance
      1 AWS::EC2::LaunchTemplate
      4 AWS::EC2::RouteTable
      3 AWS::EC2::SecurityGroup
      2 AWS::EC2::SecurityGroupEgress
      2 AWS::EC2::SecurityGroupIngress
      4 AWS::EC2::Subnet
      4 AWS::EC2::SubnetRouteTableAssociation
      1 AWS::EC2::VPC
      2 AWS::EC2::VPCEndpoint
      1 AWS::IAM::InstanceProfile
      1 AWS::IAM::Role
      1 AWS::RDS::DBSubnetGroup
```

**Expected:** Five tests and no failures, a synth with no cdk-nag error (the CDK CLI also prints a note about feature flags, which does not matter here), and the resource list: one VPC with four subnets and their route tables, three security groups with their rules, two VPC endpoints, one instance with its role, instance profile and launch template, and one `AWS::RDS::DBSubnetGroup`. No internet gateway and no NAT gateway.

### 3. Rehearse in AWS Emulator: the base and kl-orders

Start AWS Emulator in terminal 2 (`aws-emulator`) and point terminal 3 at it with `source ../tools/emulator-env.sh`. The emulator's CloudFormation runs only part of what CDK synthesises, so `base-emulator.sh` builds the same VPC, subnets, security groups and DB subnet group with plain CLI calls; it leaves out the endpoints and the tunnel, which the emulator does not need. Then read `solution/table.json` and create the table: GSI1 projects everything because pattern 3 shows the whole order, GSI2 projects only what a reorder list shows, and the on-demand ceiling of 4,000 read and 2,000 write request units a second caps what a runaway loop can spend.

```bash
./base-emulator.sh
solution/create-table.sh
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ ./base-emulator.sh
kl-vpc: vpc-0000000000000009f (10.20.0.0/16)
subnets: kl-app subnet-000000000000000a7 subnet-000000000000000a9, kl-data subnet-000000000000000ab subnet-000000000000000ad
security groups: kl-app-sg sg-000000000000000af, kl-db-sg sg-000000000000000b1 (5432 from kl-app-sg), kl-vpce-sg sg-000000000000000b3 (443 from kl-app-sg)
DB subnet group: kl-db-subnets in ap-south-1a, ap-south-1b
base ready in AWS Emulator (no endpoints and no kl-db-tunnel: connect.sh reaches the databases directly)
$ solution/create-table.sh
kl-orders	CREATING
Indexes:
- Includes: null
  Keys:
  - GSI1PK
  - GSI1SK
  Name: GSI1
  Projection: ALL
  Status: ACTIVE
- Includes:
  - productName
  - qty
  - reorderLevel
  Keys:
  - GSI2PK
  - GSI2SK
  Name: GSI2
  Projection: INCLUDE
  Status: ACTIVE
Keys:
- - PK
  - HASH
- - SK
  - RANGE
Max:
  MaxReadRequestUnits: 4000
  MaxWriteRequestUnits: 2000
Mode: PAY_PER_REQUEST
Status: ACTIVE
```

**Expected:** `kl-vpc` with the four subnets, `kl-db-sg` admitting 5432 from `kl-app-sg`, `kl-db-subnets` in ap-south-1a and ap-south-1b; then `kl-orders` ACTIVE with GSI1 (ALL) and GSI2 (INCLUDE productName, qty, reorderLevel) and the ceiling of 4,000 and 2,000.

### 4. Rehearse: bulk-load 10,000 items with the batch writer

`BatchWriter` sends 25 put requests per `BatchWriteItem` call, the maximum, and asks for `ReturnConsumedCapacity INDEXES`. A call can return HTTP 200 and still leave requests unwritten when a partition is busy: they come back in `UnprocessedItems`, and the SDK does not resend them for you. The writer resends only those, after a random wait between 0 and 25 ms × 2^attempt (at most 1 s), and gives up on a batch after eight calls. The write units tell you what the load cost: one per item on the table, one more for every order that enters GSI1, and one for every low stock item that enters GSI2.

```java
// BatchWriter.writeBatch: one batch of up to 25 requests
List<WriteRequest> pending = batch;
for (int attempt = 0; ; attempt++) {
  final List<WriteRequest> send = pending;
  BatchWriteItemResponse response = ddb.batchWriteItem(b -> b.requestItems(Map.of(table, send))
      .returnConsumedCapacity(ReturnConsumedCapacity.INDEXES));
  stats.calls++;
  stats.add(response.consumedCapacity());                        // table and per-index write units
  List<WriteRequest> left = response.hasUnprocessedItems()
      ? response.unprocessedItems().getOrDefault(table, List.of()) : List.of();
  if (left.isEmpty()) {
    return;
  }
  if (attempt + 1 >= maxAttempts) {
    throw new IllegalStateException(left.size() + " request(s) still unprocessed after " + maxAttempts + " calls");
  }
  stats.resent += left.size();
  stats.waitedMillis += backoff.pause(attempt);                  // full jitter: random wait up to 25 ms x 2^attempt
  pending = new ArrayList<>(left);                               // send only what was not written
}
```

*Illustrative (not run): An excerpt of solution/src/main/java/com/kiranaloop/data/BatchWriter.java; the build step compiles and unit-tests it, and the load below runs it against AWS Emulator.*

**Expected:** Read the loop before you run the load. Then run it in terminal 3 (next step).

### 5. Rehearse: run the load and the six access patterns

The load prints what it wrote and what it cost; the emulator returned some requests unprocessed in this run, so the resend loop did real work. Then `patterns` runs the six access patterns of lesson 7.7 for Sharma Kirana Stores, each one request on a key, and prints the read units that DynamoDB reported per table and index. Predict before you run it: which pattern costs the most, and why does pattern 5 cost twice as much as pattern 1 although both read one small item?

```bash
./kl-data.sh load
./kl-data.sh patterns
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ ./kl-data.sh load
Sample data: 10,000 items = 50 store profiles + 2,000 stock items (283 below their reorder level) + 7,950 orders
  largest item about 451 bytes, so every put costs 1 write unit plus 1 for each index it enters
Wrote 10,000 items to kl-orders in 511 BatchWriteItem calls of up to 25 requests; 1110 unprocessed request(s) resent after 1632 ms of backoff
Write units: table 10000.0, GSI1 7950.0, GSI2 283.0, total 18233.0
Took 5.4 s
$ ./kl-data.sh patterns
kl-orders: the six access patterns of lesson 7.7 for ST-PUN-0042, with the read units DynamoDB reported
#  Access pattern                           Request  Index  Read     Items  Read units
1  Store profile                            GetItem  table  eventual     1  0.5 (table 0.5)
2  A store's orders by date, newest first   Query    table  eventual   159  7.0 (table 7.0)
3  Order by ID (the store is not known)     Query    GSI1   eventual     1  0.5 (GSI1 0.5)
4  Stock list for a store                   Query    table  eventual    40  1.0 (table 1.0)
5  One stock item, before reserving it      GetItem  table  strong       1  1.0 (table 1.0)
6  Low-stock items for a store              Query    GSI2   eventual     4  0.5 (GSI2 0.5)
6 patterns: 4 Query, 2 GetItem, 0 Scan; 10.5 read units in total

1. Sharma Kirana Stores, Kothrud, Pune (owner Anil Sharma, plan plus)
2. 159 orders from 2026-12-01 to 2026-12-23, newest first: ORD-2026-107940 (2026-12-23, PLACED, ₹260) down to ORD-2026-100063 (2026-12-01)
3. ORD-2026-000187 belongs to ST-PUN-0042: PLACED, ₹4,860, placed 2026-12-23T18:42:10+05:30
4. 40 stock items, 4 of them below their reorder level
5. Whole wheat atta, 5 kg: 34 left (bags), reorder at 12
6. PR-BISCUIT-200G 6/20, PR-GHEE-500ML 2/6, PR-MOONG-1KG 5/10, PR-TOOR-1KG 3/15 (qty/reorder level)
```

**Expected:** 10,000 items (50 profiles, 2,000 stock items of which 283 are low, 7,950 orders) for 18,233 write units: 10,000 on the table, 7,950 on GSI1, 283 on GSI2. Then six lines: pattern 2 returns 159 orders and costs the most (7 read units), because a Query adds up the sizes of all the items it reads before it rounds to 4 KB blocks; pattern 5 costs 1.0 because a strongly consistent read costs twice an eventually consistent one; the others cost 0.5. Pattern 6 lists the four low items of ST-PUN-0042, including ghee and toor dal from lesson 7.7. 4 Query, 2 GetItem, 0 Scan.

### 6. Rehearse: the oversell test, unsafe and then safe

The test resets the offer (100 bags of atta, no earlier offer orders), then starts 20 writers at the same moment; each tries to place 10 orders of one bag. The `--unsafe` run does what most first versions do: read `qty`, check it in Java, write `qty - 1` back. The safe run reads first too, but writes with the conditional transaction and retries only `TransactionConflict`, with a random wait. After the safe run, kl-data does what the low-stock consumer of lesson 7.8 (Capacity modes, TTL, Streams and transactions) would do: atta is now below its reorder level, so a conditional update adds its GSI2 keys. Predict: how many orders does the unsafe run confirm, and what does the stock say afterwards?

```bash
./kl-data.sh oversell --unsafe
./kl-data.sh oversell
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ ./kl-data.sh oversell --unsafe
Reset: 0 offer order(s) of an earlier run deleted; PR-ATTA-5KG at ST-PUN-0042 now has 100 bags
Unsafe checkout (read qty, check it in Java, write qty - 1 back, no condition)
  20 writers x 10 orders of 1 bag = 200 attempts for 100 bags of PR-ATTA-5KG at ST-PUN-0042
  confirmed 200, sold out 0
  stock left 84, offer orders in kl-orders 200; 200.0 read units, 600.0 write units, 459 ms
  OVERSOLD: 200 orders confirmed for 100 bags, and the stock says 16 bags were sold: 184 decrements were lost
Run it again without --unsafe: the reset deletes these orders first.
$ ./kl-data.sh oversell
Reset: 200 offer order(s) of an earlier run deleted; PR-ATTA-5KG at ST-PUN-0042 now has 100 bags
Safe checkout (one TransactWriteItems per order: put the order if absent, take a bag only if qty >= 1)
  20 writers x 10 orders of 1 bag = 200 attempts for 100 bags of PR-ATTA-5KG at ST-PUN-0042
  confirmed 100, sold out 100 (100 when the read already showed 0, 0 refused by the condition qty >= :one), gave up 0
  transaction conflicts retried with backoff: 352
  stock left 0, offer orders in kl-orders 100; 552.0 read units, 500.0 write units, 6500 ms
  PASS: no oversell. 100 bags sold, 100 orders, 0 bags left, and the stock never went below 0
Low-stock consumer step: PR-ATTA-5KG is below its reorder level, so it now carries GSI2PK = LOWSTOCK#ST-PUN-0042
```

**Expected:** Unsafe: 200 orders confirmed for 100 bags, and the stock still shows most of its bags, because two writers that read the same `qty` both write `qty - 1` and one decrement is lost; the exact numbers change from run to run. Safe: exactly 100 confirmed, 100 sold out, 0 bags left, 100 offer orders in the table and a few hundred conflicts retried. Here every sold-out answer came from the read: a writer that lost a race met a `TransactionConflict`, waited, read again and saw 0. In your account a few may be refused by the condition instead, which is exactly the race the read cannot close.

### 7. Rehearse: the reporting database and its snapshot

`create-db.sh` creates the secret `kl/reporting/admin` with a generated password, then `kl-reporting` with every setting named (read the script). `connect.sh` prints the `--host` and `--port` that kl-data should use: on AWS Emulator the database listens on 127.0.0.1, so it prints the endpoint; in your account it opens the tunnel. `rds-load` creates the tables `stores` and `orders` and loads the 7,950 orders of 1 to 23 December over JDBC with TLS, then answers one report with a `GROUP BY` and a join. Then take the manual snapshot, and let the source move on: `rds-copy-day` copies the 100 offer orders of 24 December from kl-orders into it, with one Query per store, as the stream consumer that feeds reporting would. If you have `psql` in WSL 2, it can reach the emulator's database too, with the host and port that `connect.sh` prints and `sslmode=require`; the build sandbox has no `psql`, so the runs below use kl-data's JDBC connection only.

```bash
WAIT=1 ./create-db.sh
./connect.sh kl-reporting
./kl-data.sh rds-load $(./connect.sh kl-reporting)
./snapshot-db.sh
./kl-data.sh rds-copy-day $(./connect.sh kl-reporting)
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ WAIT=1 ./create-db.sh
secret kl/reporting/admin: created (user kl_admin, a generated password)
kl-reporting	creating	db.t4g.micro
kl-reporting: creating; in your account this takes about 5 to 10 minutes and is billed by the hour from now on
AZ: ap-south-1a
Backups: 0
Class: db.t4g.micro
DeletionProtection: false
Encrypted: true
Engine: '17.9'
ExtendedSupport: open-source-rds-extended-support-disabled
GiB: 20
MultiAZ: false
Public: false
SecurityGroup: sg-000000000000000b1
Status: available
Storage: gp3
SubnetGroup: kl-db-subnets
$ ./connect.sh kl-reporting
--host 127.0.0.1 --port 32875 --name kl-reporting
$ ./kl-data.sh rds-load $(./connect.sh kl-reporting)
Loaded the reporting tables in 2.8 s (41 INSERT batches of up to 200 rows)
kl-reporting: 50 stores, 7,950 orders from 2026-12-01 to 2026-12-23, total ₹20,027,345
  Bengaluru   2,337 orders  ₹5,880,858
  Hyderabad   2,349 orders  ₹5,856,573
  Pune        3,116 orders  ₹7,965,667
$ ./snapshot-db.sh
kl-reporting-before-offer	manual	creating
Encrypted: true
Engine: '17.9'
GiB: 20
Of: kl-reporting
Snapshot: kl-reporting-before-offer
Status: available
Type: manual
$ ./kl-data.sh rds-copy-day $(./connect.sh kl-reporting)
Copied 100 order(s) of 2026-12-24 from kl-orders (one Query per store, 50 stores)
kl-reporting: 50 stores, 8,050 orders from 2026-12-01 to 2026-12-24, total ₹20,053,845
```

**Expected:** The secret created and `kl-reporting` available: db.t4g.micro, PostgreSQL 17, gp3, encrypted, in ap-south-1a, not public, `kl-db-subnets`, `kl-db-sg`, backups 0, Extended Support off. Then 50 stores and 7,950 orders with the orders per city, the snapshot `kl-reporting-before-offer` (manual, encrypted, available), and the source at 8,050 orders up to 24 December.

### 8. Rehearse: restore the snapshot and count the rows

A restore creates a new instance from the snapshot and leaves the source alone. Read `solution/restore-db.sh`: it names the class, the storage type, the subnet group, the security group, the AZ, Single-AZ, no public access, backups off, Extended Support off and the tags, because a restore copies the data and not those settings. Then count both databases. The copy must hold exactly what the snapshot held, and the source must be ahead of it by the orders that arrived after the snapshot. That difference is the proof that you restored the snapshot and not a copy of today's data.

```bash
solution/restore-db.sh
./kl-data.sh rds-count $(./connect.sh kl-reporting-restored)
./kl-data.sh rds-count $(./connect.sh kl-reporting)
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ solution/restore-db.sh
kl-reporting-restored	creating
kl-reporting-restored: restoring; in your account this takes about 5 to 15 minutes, billed by the hour like the source
AZ: ap-south-1a
Backups: 0
Class: db.t4g.micro
Database: klreports
DeletionProtection: false
ExtendedSupport: open-source-rds-extended-support-disabled
MultiAZ: false
ParameterGroup: default.postgres17
Public: false
SecurityGroup: sg-000000000000000b1
Status: available
SubnetGroup: kl-db-subnets
$ ./kl-data.sh rds-count $(./connect.sh kl-reporting-restored)
kl-reporting-restored: 50 stores, 7,950 orders from 2026-12-01 to 2026-12-23, total ₹20,027,345
$ ./kl-data.sh rds-count $(./connect.sh kl-reporting)
kl-reporting: 50 stores, 8,050 orders from 2026-12-01 to 2026-12-24, total ₹20,053,845
```

**Expected:** `kl-reporting-restored` available with the same private settings and `default.postgres17` as its parameter group; then 50 stores and 7,950 orders from 1 to 23 December on the copy, and 50 stores and 8,050 orders up to 24 December on the source.

### 9. Write your own: the five exercises

Now fill the gaps in `starter/`. Each one says what breaks without it:

1. `table.json`: the sparse index GSI2 with its keys and an INCLUDE projection of `productName`, `qty` and `reorderLevel` (lesson 7.7 (Access-pattern-first and single-table design)). A projection cannot be changed after the index exists. `starter/create-table.sh` checks the file before it creates anything.
2. `KlOrders.stock`: write `GSI2PK` and `GSI2SK` only while `qty` is below `reorderLevel`. Without it the low-stock list is empty, or worse, holds every item.
3. `BatchWriter.writeBatch`: send the batch and resend `UnprocessedItems` with backoff until none are left, giving up after `maxAttempts` calls (lesson 7.8 (Capacity modes, TTL, Streams and transactions)).
4. `OversellTest.checkout` and `OversellTest.classify`: the two conditions of the checkout transaction, and what each cancellation reason means.
5. `restore-db.sh`: the restore command with every setting that a restore does not copy (lesson 7.1 (Amazon RDS)).

The tools name the exercise when you run a command that needs it, as below. When the Java code is done, delete the `@Disabled` lines in `src/test/java`, build with `(cd starter && mvn -q -B package)` so that the tests check your work, run `export KL_DATA_JAR="$PWD/starter/target/kl-data.jar"` so that `./kl-data.sh` and `verify.sh` use your build, and repeat the rehearsal with `starter/create-table.sh` and `starter/restore-db.sh` (run `./cleanup.sh` against the emulator first for a clean start).

```bash
starter/create-table.sh
KL_DATA_JAR=starter/target/kl-data.jar ./kl-data.sh load
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ starter/create-table.sh
table.json: EXERCISE 1 is not done: no GSI2 on GSI2PK and GSI2SK that projects INCLUDE productName, qty and reorderLevel.
$ KL_DATA_JAR=starter/target/kl-data.jar ./kl-data.sh load
kl-data: EXERCISE 2 is not done: KlOrders.stock does not write the sparse GSI2 keys yet
```

**Expected:** "table.json: EXERCISE 1 is not done: …", and the starter jar stopping with "EXERCISE 2 is not done: KlOrders.stock does not write the sparse GSI2 keys yet". After the five exercises the same rehearsal ends with `./verify.sh` printing only PASS lines.

### 10. In your account: deploy the base and start kl-reporting

Open a fresh terminal that is not pointed at the emulator, sign in, and deploy the base; `cdk bootstrap` is needed once per account and Region, and Module 5 did it. `cdk deploy` lists the IAM and security group changes and asks before it makes them; it takes about five minutes. Start the lab timer now. Then start the database at once, because RDS needs 5 to 10 minutes to create it, and do the DynamoDB part while it does. `aws ssm describe-instance-information` shows when the SSM Agent on `kl-db-tunnel` has registered through the endpoints, usually within a few minutes of the deploy.

```bash
aws login --profile kl-dev --remote
export AWS_PROFILE=kl-dev
(cd base-cdk && cdk deploy -c expires="$(date -u -d '+2 days' +%F)")
./create-db.sh
aws ssm describe-instance-information --query 'InstanceInformationList[].[InstanceId,PingStatus,AgentVersion]' --output text
```

*Illustrative (not run): Needs a real AWS account; the endpoints, kl-db-tunnel and kl-reporting are billed by the hour from here on.*

**Expected:** The outputs `KlDataBase.DbSecurityGroup`, `KlDataBase.DbSubnetGroup` (`kl-db-subnets`), `KlDataBase.TunnelInstance` and `KlDataBase.VpcId`; "secret kl/reporting/admin: created"; `kl-reporting creating db.t4g.micro`; and, after a few minutes, `kl-db-tunnel`'s instance ID with `Online`.

### 11. In your account: kl-orders, the load, the patterns and the oversell test

The same commands as in the rehearsal, with your starter build if it is complete. In your account the load takes longer (each call crosses the internet to Mumbai), and the oversell test meets real transaction conflicts: expect more retries, a longer run and possibly a few checkouts refused by the condition instead of the read. The unsafe run's numbers will differ from the emulator's; any count above 100 confirmed orders is an oversell.

```bash
starter/create-table.sh
./kl-data.sh load
./kl-data.sh patterns
./kl-data.sh oversell --unsafe
./kl-data.sh oversell
```

*Illustrative (not run): Needs a real AWS account; the rehearsal steps above show the same commands with real output from AWS Emulator.*

**Expected:** The same shape of results as the rehearsal: 10,000 items, the six patterns with their read units and no Scan, an oversell in the unsafe run, and 100 confirmed orders with 0 bags left in the safe run.

### 12. In your account: load, snapshot, restore and count through the tunnel

Wait until `kl-reporting` is available, then work through the tunnel. The first `connect.sh` opens a Session Manager session in the background (its log is in `work/`) and prints `--host localhost --port 15432`; later calls reuse it. The snapshot usually takes a few minutes, the restore 5 to 15. If you prefer `psql` (`sudo apt install postgresql-client` in WSL 2), the same tunnel works for it: `psql "host=localhost port=15432 dbname=klreports user=kl_admin sslmode=require"`, with the password from the secret. Then run `./verify.sh` in this terminal.

```bash
aws rds wait db-instance-available --db-instance-identifier kl-reporting
./kl-data.sh rds-load $(./connect.sh kl-reporting)
./snapshot-db.sh
./kl-data.sh rds-copy-day $(./connect.sh kl-reporting)
starter/restore-db.sh
./kl-data.sh rds-count $(./connect.sh kl-reporting-restored)
./kl-data.sh rds-count $(./connect.sh kl-reporting)
```

*Illustrative (not run): Needs a real AWS account and the Session Manager plugin; AWS Emulator has no session data channel, so the rehearsal reached the databases directly.*

**Expected:** "connect.sh: tunnel open, localhost:15432 -> kl-reporting:5432 through i-…", the load with the orders per city, the snapshot, the copy of 24 December, the restore, and the two counts: 7,950 orders on the copy, 8,050 on the source.

## Verify

`verify.sh` checks the table (keys, both indexes and their projections, on-demand with a ceiling, tags), then reads the whole table once with a consistent Scan to count the items by type, look for negative stock and check that GSI2 holds exactly the stock items below their reorder level. That Scan is an audit of a 4 MB test table, the only Scan in the lab. Then it runs the six access patterns itself with the CLI and prints the read units of each, checks the oversell result, the settings of both databases and the snapshot, and counts the rows of both databases through `connect.sh` with `./kl-data.sh rds-count`: the copy must match what `rds-load` wrote before the snapshot, to the rupee. Here it ran against AWS Emulator after the rehearsal; in your account it takes about a minute.

```bash
./verify.sh
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
INFO  account 000000000000 (AWS Emulator), Region ap-south-1, table kl-orders
PASS  kl-orders is ACTIVE with the keys PK (partition) and SK (sort)
PASS  on-demand capacity with a ceiling of 4000 read and 2000 write request units a second
PASS  GSI1 (GSI1PK, GSI1SK) projects ALL: an order by its ID
PASS  GSI2 (GSI2PK, GSI2SK) projects only productName, qty and reorderLevel: the sparse low-stock index
PASS  kl-orders has the tags project, lab=m07, owner and expires=2026-12-28
PASS  10,000 loaded items (50 store profiles, 2000 stock items, 7950 orders) and 100 offer orders of 24 December
PASS  no stock item anywhere in the table has a negative quantity
PASS  GSI2 is sparse and right: 284 of 2,000 stock items carry GSI2PK, exactly the 284 below their reorder level
PASS  pattern 1, store profile (GetItem, table, eventual): Sharma Kirana Stores, 0.5 read units
PASS  pattern 2, orders 1-23 December newest first (Query, table): 159 orders from 2026-12-23 back to 2026-12-01, 7.0 read units
PASS  pattern 3, order ORD-2026-000187 by ID (Query, GSI1): store ST-PUN-0042, ₹4860, 0.5 read units
PASS  pattern 4, stock list (Query, table): 40 items, 5 below their reorder level, 1.0 read units
PASS  pattern 5, one stock item before reserving it (GetItem, strongly consistent): PR-ATTA-5KG qty 0, 1.0 read unit (a strong read costs twice an eventual one)
PASS  pattern 6, low-stock items (Query, sparse GSI2): PR-ATTA-5KG, PR-BISCUIT-200G, PR-GHEE-500ML, PR-MOONG-1KG, PR-TOOR-1KG, 0.5 read units
INFO  all six patterns read by key: no Scan, and each one's read units are printed above
PASS  oversell test: 100 confirmed offer orders for 100 bags of PR-ATTA-5KG, 0 bags left, none sold twice
PASS  kl-reporting: available, db.t4g.micro, PostgreSQL 17.9, ap-south-1a, not public, in kl-db-subnets behind kl-db-sg only, Extended Support off
PASS  snapshot kl-reporting-before-offer: a manual snapshot of kl-reporting, available
PASS  kl-reporting-restored: available, db.t4g.micro, PostgreSQL 17.9, ap-south-1a, not public, in kl-db-subnets behind kl-db-sg only, Extended Support off
PASS  kl-reporting-restored holds what the snapshot held: 50 stores and 7950 orders from 2026-12-01 to 2026-12-23, total ₹20027345, the same as kl-reporting had before the offer
PASS  kl-reporting has moved on since the snapshot: 8050 orders, 100 more up to 2026-12-24, which the restored copy rightly does not have
INFO  after ./cleanup.sh, run ./verify.sh --after-cleanup: both databases, the snapshot and the table must be gone
All checks passed.
```

## If something goes wrong

- **`connect.sh` stops with "the tunnel did not open within 30 seconds", or `aws ssm start-session` reports `TargetNotConnected`.** Cause: The SSM Agent on kl-db-tunnel has not registered yet (the endpoints and the agent need a few minutes after `cdk deploy`), the Session Manager plugin is missing in WSL 2, or the session ended after 20 idle minutes and the old process is gone. Less often: the endpoints' security group no longer admits 443 from kl-app-sg because a rule was edited by hand. Fix: Run `aws ssm describe-instance-information` and wait for `Online`; check `session-manager-plugin --version`; read `work/tunnel-kl-reporting.log`; run `./connect.sh --close` and then `./connect.sh kl-reporting` again. If a rule was changed, `cdk deploy` puts the stack back as it was written.
- **`create-table.sh` fails with `ValidationException`: "One or more parameter values were invalid: Some AttributeDefinitions are not used in the keys", or "Global Secondary Index … attribute … not defined".** Cause: AttributeDefinitions and the key schemas disagree: every attribute in AttributeDefinitions must be a key of the table or of an index, and every key must be defined there. In EXERCISE 1 the usual slip is adding GSI2 without defining `GSI2PK` and `GSI2SK` as strings, or defining them without the index, or listing `qty` as an attribute (non-key attributes are never defined). Fix: Compare `starter/table.json` with lesson 7.7: define exactly PK, SK, GSI1PK, GSI1SK, GSI2PK and GSI2SK, all of type S, and put `productName`, `qty` and `reorderLevel` only in the GSI2 projection. `jq . starter/table.json` shows the structure; run the script again, nothing was created.
- **`kl-reporting-restored` is available, but `./kl-data.sh rds-count $(./connect.sh kl-reporting-restored)` hangs and then fails with a connection timeout, while the same command works for `kl-reporting`.** Cause: The restore ran without `--vpc-security-group-ids`, so RDS attached the VPC's default security group, which admits nothing from kl-app-sg. A restore copies the data, not the security groups, parameter group or lifecycle setting. `verify.sh` shows it as "security groups sg-… (the default group)". Fix: Attach the right group to the copy: `aws rds modify-db-instance --db-instance-identifier kl-reporting-restored --vpc-security-group-ids "$DB_SG" --apply-immediately` (after `source ./lab-env.sh`), wait until it is available, and add the option to your `restore-db.sh` for next time.

## Clean up

`cleanup.sh` closes the tunnels, deletes both databases at the same time without a final snapshot and waits until they are gone, then deletes the manual snapshot and the secret (with no recovery window, so the name is free again), the table and the base stack, and ends with the sweep. Deleting the databases takes 5 to 10 minutes in your account and the stack a few more; the base stack can only go once the databases have released their subnets. `./verify.sh --after-cleanup` then proves that both databases, the snapshot, the secret, the table and the base are gone. Here both ran against AWS Emulator after `verify.sh`.

```bash
./cleanup.sh
./verify.sh --after-cleanup
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ ./cleanup.sh
kl-reporting-restored: deleting without a final snapshot (it was available)
kl-reporting: deleting without a final snapshot (it was available)
snapshot kl-reporting-before-offer: deleted
secret kl/reporting/admin: deleted without a recovery window, so the name is free again
kl-orders: deleted with its two indexes
DB subnet group kl-db-subnets: deleted
kl-vpc vpc-0000000000000009f: deleted with its security groups and subnets
work/: removed
KiranaLoop sweep: 2026-12-26 14:11 UTC, Regions: ap-south-1 ap-south-2 us-east-1
STATE REGION      CHECK                          RESOURCE
SKIP  ap-south-2  Region not enabled             -

Skipped (not enabled): ap-south-2
PASS: nothing billable found in 64 checks.
$ ./verify.sh --after-cleanup
INFO  account 000000000000 (AWS Emulator), Region ap-south-1: is everything of the lab gone?
PASS  table kl-orders is gone
PASS  database kl-reporting is gone
PASS  database kl-reporting-restored is gone
PASS  no manual snapshot of kl-reporting is left (none is billed after the instances are gone)
PASS  secret kl/reporting/admin is gone
PASS  base network kl-vpc (lab m07) is gone
All checks passed.
```

## Reflection

The safe run needed hundreds of conflict retries for 200 checkouts, because every writer wanted the same stock item. During the Diwali sale 2,000 store owners a minute may want the same offer. What happens to latency and cost as the retries grow, and which change would you make: split the 100 bags across four stock items of 25 and pick one at random, take the bag with a single conditional UpdateItem and write the order afterwards (and what you lose by leaving the transaction), or queue the checkouts and process them one at a time? Say what each one costs you.

## Files

- `starter/`: what you begin with
- `solution/`: a finished version to compare with
- `verify.sh`: prints PASS or FAIL per check
- `cleanup.sh`: deletes everything this lab created
- `cost.md`: what the lab costs, and what it costs if left running
