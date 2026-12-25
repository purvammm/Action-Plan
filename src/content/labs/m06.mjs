// Lab pages for module 6. The lab folder's README.md carries the same content.
export default {
  labs: [
    {
      id: 'lab-m06-order-persistence',
      title: 'order-service persistence',
      after: 'l6-6',
      minutes: 60,
      dir: 'labs/m06-order-persistence',
      project: 'P2',
      goal: `The operations dashboard lists the newest 50 orders across the dark stores, and on Diwali evening each page cost 62 SQL statements. In the same rush a packer marked Ananya's order \`PACKED\` while a support agent cancelled it; both got \`200 OK\`, and the second write silently replaced the first. In this lab you fix both in \`order-service\` (Spring Boot 4.2.1 on Java 25, Hibernate ORM 7.4, Spring Data JPA and Flyway on PostgreSQL 19).

The JPA model is given: the entities \`Order\`, \`OrderLine\`, \`Customer\`, \`Address\` and \`Product\`, a record \`@Embeddable\` \`Money\`, and a \`ProductSnapshot\` embeddable on every line that keeps the name and price the customer paid. The order list has three planted N+1 cases: the lazy \`@ManyToOne\` customer used in the list, the lazy \`lines\` collection, and the lazy \`product\` reference inside each line. You fix them with \`JOIN FETCH\` and batch fetching while a datasource-proxy test counts the statements. Then you turn \`version\` into an optimistic lock and return \`409\` problem details on conflicting updates. A race test sends two updates of one order over real HTTP, forced to overlap, and allows exactly one winner.`,
      setup: `You need JDK 25 (\`java -version\` prints 25), Docker, and a clone of the course repository. On Windows 11, work in the WSL 2 Ubuntu terminal with the repository in the Linux file system (for example under \`~/rasoi-rush\`, not \`/mnt/c\`), and switch on Docker Desktop's WSL integration for Ubuntu. On macOS and Linux, use a normal terminal. The commands are the same on all three.

\`\`\`terminal
$ cd labs/m06-order-persistence
$ java -version
$ docker compose version
\`\`\`

| Path | What it is |
|---|---|
| \`starter/\` | your project, with its own \`./mvnw\`; the gaps are marked \`// STEP 2\` to \`// STEP 6\` |
| \`solution/\` | the reference solution, for after you have tried |
| \`compose.yaml\` | PostgreSQL 19 with an \`orders\` database, profile \`db\` |
| \`verify.sh\`, \`verify.ps1\` | the checks; \`./verify.sh\` checks \`starter/\` |
| \`.env.example\` | local ports and passwords; copy it to \`.env\` to change them |

Inside \`starter/\`, Flyway creates the schema (\`V1__create_customer_address_product.sql\`, \`V2__create_orders.sql\`, with pooled sequences that allocate 50 keys per \`nextval\`) and Hibernate only validates it (\`ddl-auto=validate\`); \`spring.jpa.open-in-view\` is off. \`OrderQueries.latest()\` builds the list in one read-only transaction, \`OrderSummary.from()\` is where the three lazy associations are touched, and \`OrderService.changeStatus()\` applies a status change to the version the client read. In the test code, \`DiwaliOrders\` generates the data (Ananya, Rohan and Meera, 8 products, 50 orders with 123 lines), \`StatementLog\` wraps the \`DataSource\` with datasource-proxy 1.11.2 to count and record statements, and all test classes share one application context that runs the whole service on a random port, which the API and race tests call with \`RestTestClient\`.

\`./mvnw test\` starts \`postgres:19\` with Testcontainers, so Docker must be running; the first run also downloads Maven 3.10.3, the dependencies and the image. \`./verify.sh\` starts \`compose.yaml\` instead and runs the tests against it with \`RR_EXTERNAL_SERVICES=true\`. The same switch saves a container start on every test run you make yourself:

\`\`\`terminal
$ docker compose --profile db up -d --wait
$ export RR_EXTERNAL_SERVICES=true SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/orders
\`\`\``,
      steps: [
        {
          title: 'Run the starter: 62 statements and two winners',
          body: `Run the checks against the untouched starter. The first run takes a few minutes while Maven and the \`postgres:19\` image download.

\`\`\`terminal
$ ./verify.sh
[PASS] PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port 40815
[FAIL] ./mvnw verify: 12 tests, 8 failed, 0 skipped (13 s); first problems:
        OrderApiTest.aStatusChangeBumpsTheVersion:56 version Expected: 1 got: 0
        OrderApiTest.anEditOfAStaleVersionIs409WithAProblemDetail:74 Status expected:<409 CONFLICT> but was:<200 OK>
        OrderListQueryCountTest.listingFiftyOrdersTakesAtMostThreeStatements:56 [SQL statements to list 50 orders, by shape: 1 x orders; 3 x customer; 50 x order_line; 8 x product] Expecting actual: 62L to be
[FAIL] listing 50 orders: 62 SQL statements (limit 3): 1 x orders; 3 x customer; 50 x order_line; 8 x product
[FAIL] race: exactly one winner in 0 of 5 runs (answers: 5 x 200+200)
[FAIL] API: 2 of 5 OrderApiTest tests failed (version bump, stale version 409, ...)
[FAIL] Order.java has no @Version field yet (step 5)
FAIL
\`\`\`

Then look at the statements behind the list. The test prints each distinct statement once, with how often it ran:

\`\`\`terminal
$ cd starter
$ ./mvnw -q test -Dtest=OrderListQueryCountTest | grep '>>'
>> listing 50 orders: 62 SQL statements: 1 x orders; 3 x customer; 50 x order_line; 8 x product
>>   1 x select ... from orders o1_0 order by o1_0.placed_at desc,o1_0.id desc fetch first ? rows only
>>   3 x select ... from customer c1_0 where c1_0.id=?
>>   50 x select ... from order_line l1_0 where l1_0.order_id=? order by l1_0.line_no
>>   8 x select ... from product p1_0 where p1_0.sku=?
\`\`\`

One query loads 50 orders. Then \`OrderSummary.from()\` touches \`order.getCustomer().getName()\` (case 1: 3 queries, one per distinct customer, because the persistence context remembers customers it has loaded), \`order.getLines()\` (case 2: one query per order) and \`line.getProduct().getPrice()\` (case 3: one query per distinct product). Fix them in that order and re-run the same command after each step.

The race test fails too: both updates of the same order succeed, and \`version\` stays 0 because nothing makes it a version yet.`,
        },
        {
          title: 'Case 1: fetch the customer with the orders',
          body: `In \`OrderRepository.java\`, find \`// STEP 2\` and add a fetch join to the query of \`findLatest\`:

\`\`\`java title="OrderRepository.java"
@Query("select o from Order o join fetch o.customer order by o.placedAt desc, o.id desc")
List<Order> findLatest(Limit limit);
\`\`\`

\`\`\`terminal
$ ./mvnw -q test -Dtest=OrderListQueryCountTest | grep '>>'
>> listing 50 orders: 59 SQL statements: 1 x orders join customer; 50 x order_line; 8 x product
>>   1 x select ... from orders o1_0 join customer c1_0 on c1_0.id=o1_0.customer_id order by o1_0.placed_at desc,o1_0.id desc fetch first ? rows only
>>   50 x select ... from order_line l1_0 where l1_0.order_id=? order by l1_0.line_no
>>   8 x select ... from product p1_0 where p1_0.sku=?
\`\`\`

A fetch join of a to-one association adds the customer's columns to each order row and no extra rows, so \`fetch first ? rows only\` still counts orders. The three customer queries are gone; the 50 line queries and 8 product queries remain.`,
        },
        {
          title: 'Case 2: load the lines in batches',
          body: `In \`Order.java\`, find \`// STEP 3\` and annotate the \`lines\` collection with \`@BatchSize(size = 64)\` from \`org.hibernate.annotations\`.

\`\`\`terminal
$ ./mvnw -q test -Dtest=OrderListQueryCountTest | grep '>>'
>> listing 50 orders: 10 SQL statements: 1 x orders join customer; 1 x order_line; 8 x product
>>   1 x select ... from orders o1_0 join customer c1_0 on c1_0.id=o1_0.customer_id order by o1_0.placed_at desc,o1_0.id desc fetch first ? rows only
>>   1 x select ... from order_line l1_0 where l1_0.order_id = any (?) order by l1_0.line_no
>>   8 x select ... from product p1_0 where p1_0.sku=?
\`\`\`

The collection is still lazy. When the first order's lines are needed, Hibernate loads the lines of up to 64 orders of the persistence context in one query, binding their ids as one array parameter (\`= any (?)\` on PostgreSQL). With 50 orders, one batch covers the page.`,
        },
        {
          title: 'Case 3: load the products in batches',
          body: `In \`Product.java\`, find \`// STEP 4\` and put \`@BatchSize(size = 64)\` on the class, next to \`@Entity\`. On an entity class the annotation controls how that entity's lazy to-one proxies load; on the \`product\` field of \`OrderLine\` Hibernate refuses it.

\`\`\`terminal
$ ./mvnw -q test -Dtest=OrderListQueryCountTest | grep '>>'
>> listing 50 orders: 3 SQL statements: 1 x orders join customer; 1 x order_line; 1 x product
>>   1 x select ... from orders o1_0 join customer c1_0 on c1_0.id=o1_0.customer_id order by o1_0.placed_at desc,o1_0.id desc fetch first ? rows only
>>   1 x select ... from order_line l1_0 where l1_0.order_id = any (?) order by l1_0.line_no
>>   1 x select ... from product p1_0 where p1_0.sku = any (?)
\`\`\`

Three statements, the acceptance limit. Other fixes reach it too; these are recorded runs of the same test:

| Fix in the starter | Statements for 50 orders |
|---|---|
| none | 62 |
| \`join fetch o.customer\` | 59 |
| plus \`@BatchSize(size = 64)\` on \`Order.lines\` | 10 |
| plus \`@BatchSize(size = 64)\` on \`Product\` | 3 |
| \`join fetch\` plus \`hibernate.default_batch_fetch_size=16\` | 6 (four batches of lines) |
| \`hibernate.default_batch_fetch_size=64\` without the \`join fetch\` | 4 |
| \`join fetch\` plus \`hibernate.default_batch_fetch_size=64\` | 3 |
| \`@EntityGraph(attributePaths = {"customer", "lines", "lines.product"})\` | 1 |

The entity graph sends one query but returns one row per line (123 rows for 50 orders), and Hibernate 7.4 has to put the limit into a derived table on the orders ([lesson 6.3](#/learn/m06/l6-3)). Batch fetching keeps one row per order and stays at three statements for any page size up to 64, which is why teams also set \`hibernate.default_batch_fetch_size\` globally as a safety net. The test also checks the page itself (50 orders, 123 lines, Rohan's newest order with today's prices), so a "fix" that stops loading data fails too.`,
        },
        {
          title: 'Make version an optimistic lock',
          body: `The \`orders\` table already has \`version bigint not null default 0\`, and \`Order\` maps it as a plain \`long\`. In \`Order.java\`, find \`// STEP 5\` and annotate the field with \`@Version\` from \`jakarta.persistence\`. Hibernate now increments it on every update and adds \`and version = ?\` to the \`UPDATE\`; if another transaction committed first, the \`UPDATE\` matches no row and Spring throws \`ObjectOptimisticLockingFailureException\`.

\`\`\`terminal
$ ./mvnw -q test -Dtest=OrderVersionRaceTest | grep '>>'
>> race 1: 2 requests waited on the row; answers 200+500; winner PACKED; row now PACKED, version 1
>> race 2: 2 requests waited on the row; answers 200+500; winner PACKED; row now PACKED, version 1
>> race 3: 2 requests waited on the row; answers 200+500; winner PACKED; row now PACKED, version 1
>> race 4: 2 requests waited on the row; answers 200+500; winner PACKED; row now PACKED, version 1
>> race 5: 2 requests waited on the row; answers 200+500; winner PACKED; row now PACKED, version 1
\`\`\`

Each run has one winner now, but the loser gets \`500\`, because nothing maps the exception yet. Look at how the race is forced in \`OrderVersionRaceTest\`: a supervisor transaction holds the order row with \`select ... for update\`, both \`PATCH\` requests read version 0 (a plain read does not wait), pass the version check in \`OrderService\`, and block on their \`UPDATE\`. When \`pg_stat_activity\` shows 2 sessions waiting on a lock, the supervisor rolls back, and the two \`UPDATE ... where version = 0\` statements run one after the other.`,
        },
        {
          title: 'Return 409 problem details',
          body: `In \`ApiErrors.java\`, find \`// STEP 6\` and add a handler for \`OptimisticLockingFailureException\` (\`org.springframework.dao\`), the parent of \`ObjectOptimisticLockingFailureException\`:

\`\`\`java title="ApiErrors.java"
@ExceptionHandler
ProblemDetail versionConflict(OptimisticLockingFailureException e) {
    // 409 Conflict; type TYPES + "order-version-conflict"; title "Order version conflict";
    // a detail that tells the client to reload the order and try again
}
\`\`\`

\`\`\`terminal
$ ./mvnw -q test -Dtest=OrderVersionRaceTest | grep '>>'
>> race 1: 2 requests waited on the row; answers 200+409; winner PACKED; row now PACKED, version 1
>> race 2: 2 requests waited on the row; answers 200+409; winner PACKED; row now PACKED, version 1
>> race 3: 2 requests waited on the row; answers 200+409; winner PACKED; row now PACKED, version 1
>> race 4: 2 requests waited on the row; answers 200+409; winner CANCELLED; row now CANCELLED, version 1
>> race 5: 2 requests waited on the row; answers 200+409; winner CANCELLED; row now CANCELLED, version 1
\`\`\`

Exactly one \`200\` and one \`409\` in every run. Which request wins depends on the order in which PostgreSQL grants the row lock, so the winner can change between runs. Both conflict paths now end in the same answer. \`OrderService\` throws when the client's version is already stale (two edits minutes apart, \`OrderApiTest.anEditOfAStaleVersionIs409WithAProblemDetail\`), and Hibernate throws when two requests overlap (the race test).`,
        },
        {
          title: 'Verify',
          body: `From the lab folder, run the checks against your starter:

\`\`\`terminal
$ cd ..
$ ./verify.sh
\`\`\`

Every line must be \`[PASS]\`, and the last line must be \`PASS\`.`,
        },
      ],
      expected: `\`./verify.sh solution\`, recorded in the course build sandbox (8 vCPU) with PostgreSQL 19.0 provided from outside. On your laptop the first line reads \`PostgreSQL 19 started with Docker Compose on port 5432\`, and the build time differs.

\`\`\`terminal
$ ./verify.sh solution
[PASS] PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port 34433
[PASS] ./mvnw verify: 12 tests, 0 failed, 0 skipped (11 s)
[PASS] listing 50 orders: 3 SQL statements (limit 3): 1 x orders join customer; 1 x order_line; 1 x product
[PASS] race: exactly one winner in 5 of 5 runs (answers 200+409; PACKED won 5, CANCELLED won 0)
[PASS] API: list, detail, PATCH 200 with version + 1, stale version 409 problem detail, unknown order 404 (5 of 5 tests)
[PASS] mapping: @Version on Order, open-in-view off, 5 of 5 to-one associations lazy
PASS
\`\`\`

The same output is in \`expected-output.txt\`.`,
      verify: `\`./verify.sh\` checks \`starter/\` and \`./verify.sh solution\` checks the reference solution. On Windows without WSL, PowerShell 7 runs the same checks with \`pwsh ./verify.ps1\` or \`pwsh ./verify.ps1 solution\`; in the recorded run it printed the same lines as \`verify.sh\`.

The script starts \`compose.yaml\`, sets \`RR_EXTERNAL_SERVICES=true\` and \`SPRING_DATASOURCE_URL\` for the build, runs \`./mvnw -B -q clean verify\`, and always ends with \`docker compose down -v\`. If you provide PostgreSQL yourself (CI, a local installation), create a database called \`orders\` and set \`RR_EXTERNAL_SERVICES=true\` and \`RR_PG_PORT\`; the script then leaves Docker alone.

| Line | What it checks |
|---|---|
| \`./mvnw verify\` | the build and all 12 tests pass |
| \`listing 50 orders\` | \`OrderListQueryCountTest\` counted 3 or fewer statements, and the page was complete |
| \`race\` | in each of the 5 runs of \`OrderVersionRaceTest\`: both requests waited on the row, the answers were one \`200\` and one \`409\` problem detail, and the row ended at version 1 with the winner's status |
| \`API\` | \`OrderApiTest\`: the list and detail JSON, \`PATCH\` with the current version bumps it, a stale version gets \`409\`, an unknown order \`404\` |
| \`mapping\` | \`@Version\` on \`Order\`, \`spring.jpa.open-in-view=false\`, and every \`@ManyToOne\` is \`LAZY\` |

The numbers come from \`target/lab-report/listing.csv\`, \`listing-breakdown.txt\` and \`races.csv\`, which the tests write, and from the Surefire reports.`,
      failures: [
        {
          symptom: '`Property \'product\' may not be annotated \'@BatchSize\'` when the tests start',
          fix: `You put \`@BatchSize\` on the \`product\` field of \`OrderLine\`. Hibernate accepts it on a collection or on an entity class only, so move it to the \`Product\` class. The application context then starts, and the product queries collapse into one batch.`,
        },
        {
          symptom: 'Still `answers 200+200` and `version 0` after adding `@Version`',
          fix: `The import is \`org.springframework.data.annotation.Version\`, which IDEs often suggest first. Spring Data's non-JPA modules, such as Spring Data JDBC and MongoDB, use that one; Hibernate ignores it, so the race still had two winners in 5 of 5 recorded runs. Import \`jakarta.persistence.Version\`.`,
        },
        {
          symptom: '`answers 200+500` or `Status expected:<409 CONFLICT> but was:<500 INTERNAL_SERVER_ERROR>`',
          fix: `The conflict is detected but not mapped. The handler must catch Spring's \`OptimisticLockingFailureException\` (or its subclass \`ObjectOptimisticLockingFailureException\`). A handler for \`jakarta.persistence.OptimisticLockException\` never runs, because Spring's exception translation replaces it before it reaches the controller.`,
        },
        {
          symptom: '`Could not find a valid Docker environment` when you run `./mvnw test`',
          fix: `Testcontainers cannot reach Docker. Start Docker Desktop (on Windows 11, also tick Settings, Resources, WSL integration, Ubuntu) or Docker Engine, and check with \`docker run hello-world\`. Or point the tests at a database that is already running: \`docker compose --profile db up -d --wait\` in the lab folder, then \`export RR_EXTERNAL_SERVICES=true SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/orders\`.`,
        },
        {
          symptom: '`docker compose up failed` or `port is already allocated` on 5432',
          fix: `Another PostgreSQL already listens on port 5432, often the shared \`labs/infra\` stack, another lab's database or a local installation. Stop it, or copy \`.env.example\` to \`.env\` and set \`POSTGRES_PORT=55432\`; \`compose.yaml\`, \`verify.sh\` and \`verify.ps1\` all read it. If you use the external-database shortcut from the setup, change the port in \`SPRING_DATASOURCE_URL\` as well.`,
        },
      ],
      cleanup: `Stop and delete the lab database, then see what Docker keeps on disk:

\`\`\`terminal
$ docker compose --profile db down -v
$ docker system df
\`\`\`

\`verify.sh\` already ends with \`docker compose down -v\`, and Testcontainers removes its own containers when the test JVM exits. Delete the build output with \`./mvnw clean\` in \`starter/\` and \`solution/\`. The \`postgres:19\` image stays cached for the next labs; remove it with \`docker image rm postgres:19\` when you need the space. Nothing here runs in the cloud, so there is no bill to stop.`,
      reflection: `The support agent who got the \`409\` was about to cancel an order that had been packed a moment earlier. What should the support tool show the agent next, and why would retrying that \`PATCH\` automatically with the new version be wrong here, when retrying a stock decrement after a conflict would be fine?`,
      done: `\`./verify.sh\` ends with \`PASS\`: listing 50 orders takes 3 or fewer SQL statements, counted by datasource-proxy with the page complete, and in 5 of 5 forced races two concurrent updates of one order end with exactly one \`200\`, one \`409\` problem detail and version 1.`,
    },
  ],
};
