// Lab pages for module 5. The lab folder's README.md carries the same content.
export default {
  labs: [
    {
      id: 'lab-m05-inventory',
      title: 'inventory-service under row locks',
      after: 'l5-4',
      minutes: 60,
      dir: 'labs/m05-inventory',
      project: 'P2',
      goal: `At 20:00 on Diwali evening the Baner dark store had 50 packs of toned milk (\`RR-SKU-0042\`) and confirmed far more reservations than that. The reservation code read the stock row, checked it in Java and wrote back the value it had computed, so buyers who read at the same moment overwrote each other's updates: the lost update of [lesson 5.4](#/learn/m05/l5-4).

In this lab you fix \`inventory-service\` (Spring Boot 4.2.1 on Java 25, \`JdbcClient\` and Flyway on PostgreSQL 19). \`ReservationService.reserve()\` will lock the stock row with \`SELECT ... FOR UPDATE\` and run the check, the insert into \`reservation\` and the update of \`stock.reserved\` in one transaction. Then you prove it. A test starts 200 buyers on virtual threads against 50 packs, ten times, and forces the race on purpose, so a wrong version fails every run rather than only the unlucky ones. The same test runs against the Diwali-night code, kept as a control, and must fail there.

The starter already has the schema, the repositories, an HTTP API, the race harness and every test. You write about fifteen lines; the rest of the hour goes on running the proof, reading its numbers and explaining them.`,
      setup: `You need JDK 25 (\`java -version\` prints 25), Docker, and a clone of the course repository. On Windows 11, work in the WSL 2 Ubuntu terminal with the repository in the Linux file system (for example under \`~/rasoi-rush\`, not \`/mnt/c\`), and switch on Docker Desktop's WSL integration for Ubuntu. On macOS and Linux, use a normal terminal. The commands are the same on all three.

\`\`\`terminal
$ cd labs/m05-inventory
$ java -version
$ docker compose version
\`\`\`

| Path | What it is |
|---|---|
| \`starter/\` | your project, with its own \`./mvnw\`; the gaps are marked \`// STEP 2\`, \`// STEP 3\` and \`// STEP 6\` |
| \`solution/\` | the reference solution, for after you have tried |
| \`compose.yaml\` | PostgreSQL 19 with an \`inventory\` database, profile \`db\` |
| \`verify.sh\`, \`verify.ps1\` | the checks; \`./verify.sh\` checks \`starter/\` |
| \`.env.example\` | local ports and passwords; copy it to \`.env\` to change them |

Inside \`starter/\`, the Flyway migrations \`V1__create_stock.sql\`, \`V2__create_reservation.sql\` and \`V3__create_pick_task.sql\` create the tables; \`StockRepository\` and \`ReservationRepository\` hold the \`JdbcClient\` SQL; \`ReservationService\` is the code you fix. In the test code, \`NaiveReservationService\` is the Diwali-night version kept as the control, \`FlashSale\` is the harness that forces the race, and \`RowLockFlashSaleTest\` and \`NoLockFlashSaleTest\` run it ten times each.

\`./mvnw test\` starts \`postgres:19\` with Testcontainers (the \`TestcontainersConfiguration\` test class), so Docker must be running; the first run also downloads Maven 3.10.3, the dependencies and the image. \`./verify.sh\` instead starts \`compose.yaml\` and runs the tests against it with \`RR_EXTERNAL_SERVICES=true\`, which makes \`TestcontainersConfiguration\` back off. The same switch saves a container start on every test run you make yourself:

\`\`\`terminal
$ docker compose --profile db up -d --wait
$ export RR_EXTERNAL_SERVICES=true SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/inventory
\`\`\``,
      steps: [
        {
          title: 'Watch the starter oversell, and see how the race is forced',
          body: `Run the checks against the untouched starter. The first run takes a few minutes while Maven and the \`postgres:19\` image download; later runs take well under a minute.

\`\`\`terminal
$ ./verify.sh
[PASS] PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port 55469
[FAIL] ./mvnw verify: 31 tests, 10 failed, 2 skipped (9 s); first problems:
        RowLockFlashSaleTest.twoHundredBuyersGetExactlyFiftyPacks:26 [reservations confirmed for 50 packs] expected: 50 but was: 200
[FAIL] row lock: correct in 0 of 10 runs, oversold in 10 (200 confirmed for 50 packs each time; 9 buyers queued on the row)
[PASS] control without the lock: oversold in 10 of 10 runs (200 confirmed for 50 packs each time)
[FAIL] StockRepository.java has no SELECT ... FOR UPDATE yet (step 2)
[SKIP] stretch (optional): SKIP LOCKED pick queue not done yet (step 6)
FAIL
\`\`\`

Every buyer got a pack: 200 confirmations for 50 packs in every run. The control oversells too, which is its job. The stretch line stays skipped until step 6. Each run's numbers are in \`starter/target/lab-report/flash-sale.csv\`; look at the \`reserved\` column, which ended far below the 200 rows inserted into \`reservation\`.

Now open \`starter/src/test/java/in/rasoirush/inventory/FlashSale.java\`. The race is not left to chance:

1. A stock-take transaction locks the Baner milk row with \`select ... for update\` and keeps the lock.
2. 200 virtual threads start together and call the reservation method.
3. The HikariCP pool has 10 connections and the stock-take holds one, so 9 buyers get a connection and begin; the other 191 wait in the pool.
4. The harness polls \`pg_stat_activity\` until 9 sessions wait on a lock (\`wait_event_type = 'Lock'\`), then rolls the stock-take back.

Where those first nine buyers wait decides the result:

| Code | Where the first 9 buyers wait | What they have read by then |
|---|---|---|
| no lock (the starter, the control) | at the \`INSERT\` into \`reservation\`: its foreign-key check needs a \`FOR KEY SHARE\` lock on the stock row, which conflicts with \`FOR UPDATE\` | \`reserved = 0\`, so all nine pass the check and later write \`reserved = 1\` |
| \`SELECT ... FOR UPDATE\` in one transaction | at the \`SELECT\` itself | nothing yet: each reads the row after the buyer before it has committed |

Without the lock, nine buyers decide on the same stale value in every run, and the lost updates that follow keep \`stock.reserved\` so low that nobody is ever turned away. \`assertForcedInterleaving\` checks that the nine really queued inside PostgreSQL, so each run is the same race and the test can tell correct code from incorrect code every time.`,
        },
        {
          title: 'Lock the row in StockRepository',
          body: `Open \`starter/src/main/java/in/rasoirush/inventory/StockRepository.java\` and find \`// STEP 2\`. Add a method \`lockForUpdate(String storeCode, String sku)\` that returns \`Optional<StockLevel>\`: copy \`find()\` and end its SQL with \`for update\`.

\`\`\`java title="StockRepository.java (the end of the new query)"
                from stock where store_code = :store and sku = :sku
                for update""")
\`\`\`

\`FOR UPDATE\` takes a row lock that lasts until the transaction ends. Another transaction that asks for the same row with \`FOR UPDATE\`, or tries to change it, waits, and then reads the committed result. A plain \`SELECT\` never waits, so \`find()\` stays as it is for the read-only \`GET\` endpoint.

> [!WARN]
> On its own this changes nothing. In the starter every statement runs in its own autocommit transaction, so the lock ends as soon as the \`SELECT\` returns. In the recorded runs, a version that called \`lockForUpdate()\` without a transaction still confirmed all 200 buyers in 20 of 20 runs.`,
        },
        {
          title: 'Make the reservation one transaction',
          body: `Open \`ReservationService.java\` and find \`// STEP 3\`. Make two changes:

1. Annotate \`reserve()\` with \`@Transactional\` (\`org.springframework.transaction.annotation.Transactional\`, already imported for \`stockLevel()\`).
2. Read the row with \`stock.lockForUpdate(storeCode, sku)\` instead of \`stock.find(storeCode, sku)\`.

Spring's proxy now begins a transaction before \`lockForUpdate()\` and commits after \`reserve()\` returns, so the lock covers the check in Java, the insert into \`reservation\` and the update of \`stock.reserved\`. The next buyer's \`SELECT ... FOR UPDATE\` returns only after that commit and, at \`READ COMMITTED\`, reads the new \`reserved\` value. \`ReservationController\` and the tests call \`reserve()\` on the Spring bean, so the proxy applies; a call from another method of the same class would bypass it ([lesson 2.4](#/learn/m02/l2-4)).

The single conditional update of lesson 5.4, \`update stock set reserved = reserved + :qty where ... and on_hand - reserved >= :qty\`, is also correct and needs no explicit transaction. This lab asks for \`FOR UPDATE\` because real reservations often need several statements and a decision in Java, such as a per-customer limit or a substitute SKU, and \`verify.sh\` checks for it.`,
        },
        {
          title: 'Run the proof ten times',
          body: `Run both flash-sale tests and look at the first and the last run of each:

\`\`\`terminal
$ cd starter
$ ./mvnw -q test -Dtest='*FlashSaleTest' | grep -E 'run (1|10):'
>> no-lock run 1: 9 buyers queued on the row; 200 confirmed, 0 sold out, 0 errors; 200 reservation rows, stock.reserved = 21; oversold 150 (156 ms)
>> no-lock run 10: 9 buyers queued on the row; 200 confirmed, 0 sold out, 0 errors; 200 reservation rows, stock.reserved = 24; oversold 150 (86 ms)
>> row-lock run 1: 9 buyers queued on the row; 50 confirmed, 150 sold out, 0 errors; 50 reservation rows, stock.reserved = 50; oversold 0 (104 ms)
>> row-lock run 10: 9 buyers queued on the row; 50 confirmed, 150 sold out, 0 errors; 50 reservation rows, stock.reserved = 50; oversold 0 (56 ms)
\`\`\`

With the lock, nine buyers queued on the row in every run, exactly 50 were confirmed and 150 were told the milk is sold out, and the books agree: 50 rows in \`reservation\` and \`stock.reserved = 50\`. Without it, the same nine buyers queued at the insert, all 200 were confirmed, and \`stock.reserved\` ended far below 200. With the lock, a run took 39 to 104 ms in the recorded runs on the 8 vCPU build sandbox: 200 short transactions, one after another on one row.`,
        },
        {
          title: 'Try the service by hand',
          body: `The same code serves \`POST /stores/{storeCode}/reservations\`. The \`dev\` profile adds \`db/demo/R__demo_stock.sql\`, a repeatable migration with stock at all four dark stores. In one terminal, from \`starter/\`:

\`\`\`terminal
$ docker compose -f ../compose.yaml --profile db up -d --wait
$ ./mvnw -q -DskipTests package
$ java -jar target/inventory-service-0.1.0-SNAPSHOT.jar --spring.profiles.active=dev
\`\`\`

On a fresh database the log shows Flyway's warning that PostgreSQL 19 is newer than the versions it was verified with (harmless here), then \`Successfully applied 4 migrations to schema "public", now at version v3\` and \`Started InventoryApplication\`. In a second terminal, Meera reserves two packs at Gachibowli, then asks for seven more:

\`\`\`terminal
$ curl -s localhost:8082/stores/HYD-GACHI/stock/RR-SKU-0042; echo
{"storeCode":"HYD-GACHI","sku":"RR-SKU-0042","onHand":8,"reserved":0,"available":8}
$ curl -s -w ' -> %{http_code}\\n' -H 'Content-Type: application/json' -d '{"sku": "RR-SKU-0042", "quantity": 2, "orderRef": "RR-HYD-2027-000123"}' localhost:8082/stores/HYD-GACHI/reservations
{"reservationId":1,"storeCode":"HYD-GACHI","sku":"RR-SKU-0042","quantity":2,"availableAfter":6} -> 201
$ curl -s -w ' -> %{http_code}\\n' -H 'Content-Type: application/json' -d '{"sku": "RR-SKU-0042", "quantity": 7, "orderRef": "RR-HYD-2027-000124"}' localhost:8082/stores/HYD-GACHI/reservations
{"detail":"Only 6 of RR-SKU-0042 left at HYD-GACHI","status":409,"title":"Not enough stock","type":"https://api.rasoirush.in/problems/insufficient-stock","storeCode":"HYD-GACHI","sku":"RR-SKU-0042","requested":7,"available":6} -> 409
\`\`\`

A sold-out answer is a normal outcome, not a fault: \`ReservationOutcome\` is a sealed interface with the records \`Reserved\` and \`Rejected\`, and the controller's \`switch\` turns \`Rejected\` into a \`409\` problem detail of type \`insufficient-stock\`, from the error catalogue of [lesson 4.4](#/learn/m04/l4-4). Stop the service with Ctrl+C.`,
        },
        {
          title: 'Stretch: a SKIP LOCKED queue for the packers',
          body: `Optional, about ten minutes. Packers at Baner take pick tasks from one table, \`pick_task\` (migration \`V3\`). If they claim tasks with plain \`FOR UPDATE\`, the second packer waits for the first packer's whole transaction; with \`FOR UPDATE SKIP LOCKED\` the second packer takes the next free rows at once.

In \`PickQueue.java\`, find \`// STEP 6 (stretch)\` and implement \`claimNext(storeCode, packer, limit)\`, which already runs in a transaction:

1. \`select id from pick_task where store_code = :store and status = 'NEW' order by id limit :limit for update skip locked\`, read as a \`List<Long>\`.
2. If the list is not empty, \`update pick_task set status = 'PICKING', packer = :packer, claimed_at = now() where id in (:ids)\`. \`JdbcClient\` expands a \`List\` parameter into \`(?, ?, ...)\`.
3. Return the ids.

\`\`\`terminal
$ ./mvnw -q test -Dtest=PickQueueTest
>> pick queue: 120 tasks claimed by {packer-a=30, packer-b=25, packer-c=25, packer-d=40}, 0 claimed twice
>> pick queue: packer A holds [121, 122, 123, 124, 125], packer B got [126, 127, 128, 129, 130] in 2 ms
\`\`\`

The first test keeps packer A's transaction open on five tasks and gives packer B two seconds: with \`SKIP LOCKED\`, packer B got the next five within a few milliseconds. The second test drains 120 tasks with four packers and checks that no task was claimed twice. The split between packers changes from run to run; the totals do not.`,
        },
        {
          title: 'Verify',
          body: `From the lab folder, run the checks against your starter:

\`\`\`terminal
$ cd ..
$ ./verify.sh
\`\`\`

Every line must be \`[PASS]\`, except the stretch line, which may be \`[SKIP]\` if you left step 6 out, and the last line must be \`PASS\`.`,
        },
      ],
      expected: `\`./verify.sh solution\`, recorded in the course build sandbox (8 vCPU) with PostgreSQL 19.0 provided from outside. On your laptop the first line reads \`PostgreSQL 19 started with Docker Compose on port 5432\`, and the build time differs.

\`\`\`terminal
$ ./verify.sh solution
[PASS] PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port 41527
[PASS] ./mvnw verify: 31 tests, 0 failed, 0 skipped (9 s)
[PASS] row lock: 200 buyers, exactly 50 confirmed, 0 oversold in 10 of 10 runs (9 buyers queued on the row each run)
[PASS] control without the lock: oversold in 10 of 10 runs (200 confirmed for 50 packs each time)
[PASS] the lock is in PostgreSQL: StockRepository runs SELECT ... FOR UPDATE, reserve() uses it, no JVM locks
[PASS] stretch: SKIP LOCKED pick queue: 4 packers claimed 120 tasks, 0 twice; packer B got 5 free tasks in 1 ms while packer A held 5
PASS
\`\`\`

The same output is in \`expected-output.txt\`.`,
      verify: `\`./verify.sh\` checks \`starter/\` and \`./verify.sh solution\` checks the reference solution. On Windows without WSL, PowerShell 7 runs the same checks with \`pwsh ./verify.ps1\` or \`pwsh ./verify.ps1 solution\`; in the recorded run it printed the same lines as \`verify.sh\`.

The script starts \`compose.yaml\`, sets \`RR_EXTERNAL_SERVICES=true\` and \`SPRING_DATASOURCE_URL\` for the build, runs \`./mvnw -B -q clean verify\`, and always ends with \`docker compose down -v\`. If you provide PostgreSQL yourself (CI, a local installation), create a database called \`inventory\` and set \`RR_EXTERNAL_SERVICES=true\` and \`RR_PG_PORT\`; the script then leaves Docker alone.

| Line | What it checks |
|---|---|
| \`./mvnw verify\` | the build and all tests pass: 31 in the solution, 2 of them the stretch |
| \`row lock\` | in each of the 10 runs of \`RowLockFlashSaleTest\`: 9 buyers queued on the row, exactly 50 confirmed, 50 rows, \`stock.reserved = 50\`, no errors |
| \`control without the lock\` | \`NoLockFlashSaleTest\` oversold in all 10 runs, so the forced race really happens |
| \`the lock is in PostgreSQL\` | \`StockRepository\` runs \`FOR UPDATE\`, \`reserve()\` calls it, and \`src/main/java\` has no \`synchronized\` or \`java.util.concurrent\` lock |
| \`stretch\` | \`PickQueueTest\` passed, or \`[SKIP]\` while step 6 is not done |

The numbers come from \`target/lab-report/flash-sale.csv\` and \`pick-queue.csv\`, which the tests write, and from the Surefire reports.`,
      failures: [
        {
          symptom: 'Still `200 confirmed for 50 packs` after adding `lockForUpdate()`',
          fix: `The lock ends before the work it should protect. Check that \`reserve()\` itself carries \`@Transactional\` from \`org.springframework.transaction.annotation\`, that it calls \`lockForUpdate()\` and not \`find()\`, and that nothing calls \`reserve()\` from inside \`ReservationService\`, because a call on \`this\` skips the proxy. With the lock but no transaction, the recorded runs confirmed all 200 buyers in 20 of 20 runs.`,
        },
        {
          symptom: '`buyers waiting on the held stock row ... expected: 9 but was: 1`',
          fix: `You protected the method with a Java lock such as \`synchronized\`. The buyers then wait in the JVM instead of in PostgreSQL, a second instance of the service would not wait at all, and the monitor is released when the method returns, before the proxy commits, so the next buyer can still read the old row. In the recorded run, a \`synchronized\` version without \`FOR UPDATE\` failed this check in 10 of 10 runs and still oversold by 1 to 3 packs in 5 of them. Remove the Java lock and lock the row in the database.`,
        },
        {
          symptom: '`Could not find a valid Docker environment` when you run `./mvnw test`',
          fix: `Testcontainers cannot reach Docker. Start Docker Desktop (on Windows 11, also tick Settings, Resources, WSL integration, Ubuntu) or Docker Engine, and check with \`docker run hello-world\`. Or point the tests at a database that is already running: \`docker compose --profile db up -d --wait\` in the lab folder, then \`export RR_EXTERNAL_SERVICES=true SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/inventory\` in the terminal where you run \`./mvnw\`.`,
        },
        {
          symptom: '`docker compose up failed` or `port is already allocated` on 5432',
          fix: `Another PostgreSQL already listens on port 5432, often the shared \`labs/infra\` stack or a local installation. Stop it, for example with \`docker compose -f ../infra/compose.yaml --profile "*" down\`, or copy \`.env.example\` to \`.env\` and set \`POSTGRES_PORT=55432\`; \`compose.yaml\`, \`verify.sh\` and \`verify.ps1\` all read it. If you use the external-database shortcut from the setup, change the port in \`SPRING_DATASOURCE_URL\` as well.`,
        },
        {
          symptom: '`Migration checksum mismatch for migration version 1`',
          fix: `Flyway stores a checksum of every applied script, and the database in \`compose.yaml\` remembers \`V1\` to \`V3\` from your last run. Never edit an applied migration; add \`V4__...sql\` instead ([lesson 5.3](#/learn/m05/l5-3)). In this lab you can also start again from an empty database with \`docker compose --profile db down -v\`.`,
        },
      ],
      cleanup: `Stop and delete the lab database, then see what Docker keeps on disk:

\`\`\`terminal
$ docker compose --profile db down -v
$ docker system df
\`\`\`

\`verify.sh\` already ends with \`docker compose down -v\`, and Testcontainers removes its own containers when the test JVM exits. Delete the build output with \`./mvnw clean\` in \`starter/\` and \`solution/\`. The \`postgres:19\` image stays cached for the next labs; remove it with \`docker image rm postgres:19\` when you need the space. Nothing here runs in the cloud, so there is no bill to stop.`,
      reflection: `Every buyer of \`RR-SKU-0042\` at Baner now waits in one line for one row. If a reservation holds that lock for 3 ms, about how many reservations per second can the row take, and which change would you try first when the IPL-final rush needs more: a single conditional \`UPDATE\`, several stock rows per store, or a queue of reservations?`,
      done: `\`./verify.sh\` ends with \`PASS\`: in 10 of 10 runs exactly 50 of 200 concurrent buyers get a reservation (50 rows, \`stock.reserved = 50\`, 0 oversold) with 9 buyers queued on the row, and the control without the lock oversells in 10 of 10 runs.`,
    },
  ],
};
