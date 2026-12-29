# Checkpoint practical: A planted N+1 and a BOLA bug

Module 8 checkpoint (cp-m08) · 35 minutes · folder `labs/m08-checkpoint`

This README and the checkpoint page in the course app have the same content.

## The task

Two complaints about `order-service` reached support on the same evening. Customers with a long order history say the order screen of the web shop takes seconds to open, and a customer in HSR Layout says he saw somebody else's order after changing the number in the URL. The service is small: `GET /orders` lists the signed-in customer's orders with their lines, `GET /orders/{id}` shows one order, and both run on Spring Data JPA and PostgreSQL 19 as a resource server for the `rasoi-rush` realm. The demo data gives Ananya 20 orders, Rohan 3 and Meera 2.

Your task, in 35 minutes, test first each time:

1. Write a test that counts the SQL statements `GET /orders` sends for Ananya and allows at most 3. Watch it fail, then fix the N+1 until it passes, with the page still complete: 20 orders and every line.
2. Write a two-user test: Ananya gets `200` for one of her orders, and Rohan gets `404` for the same order, as if it did not exist. Watch it fail, then fix the BOLA on `GET /orders/{id}` until it passes.

The bugs are not marked in the files. Work in `labs/m08-checkpoint/starter` (or `m08-checkpoint/starter` from the zip on this page) with JDK 25 and Docker, or with a PostgreSQL of your own (see Setup below). The starter's test folder gives you two helpers: `StatementLog`, which records the SQL a piece of work sends with datasource-proxy 1.11.2, and `Customers`, which signs a request in as Ananya, Rohan or Meera with spring-security-test's `jwt()`, so no Keycloak is needed. When `./verify.sh` in the lab folder prints `PASS`, you are done. It brings its own probe for both bugs and also looks for your two tests. Be ready to explain both bugs and their fixes in two sentences each.

## Setup

You need JDK 25, Docker and a terminal; on Windows 11, work inside WSL 2 with the repository in the Linux file system. The tests start `postgres:19` with Testcontainers. To save a container start on every run, start the lab's database once and point the tests at it:

```console
$ cd labs/m08-checkpoint
$ docker compose --profile db up -d --wait
$ export RR_EXTERNAL_SERVICES=true SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/orders
$ cd starter
$ ./mvnw -q test
```

The starter's three tests in `OrderApiTest` pass. Put your two new test classes next to them in `src/test/java/in/rasoirush/order` and annotate them with `@OrderServiceTest`, which starts the whole service on PostgreSQL with `StatementLog` wired in. In PowerShell on Windows outside WSL, use `.\mvnw.cmd` and `pwsh .\verify.ps1`.

## Guidance (open a hint only when you are stuck)

<details><summary>Hint 1: Make the N+1 visible before you fix it</summary>

Wrap the request in `StatementLog.record(() -> mvc.get().uri("/orders").with(signedIn(ANANYA)).exchange())` and print `count()` and `breakdown()`: the shape of the statements tells you which association is loaded one by one (lesson 6.3). Assert the page too, 20 orders with their lines, so that a "fix" that stops loading the lines fails your test.

</details>

<details><summary>Hint 2: Load the lines with the orders</summary>

The list touches `order.getLines()` once per order inside one transaction. An `@EntityGraph(attributePaths = "lines")` on the repository method, a `left join fetch` in a `@Query`, or `@BatchSize` on the collection all reach the limit; the m06 lab compared them (lesson 6.6).

</details>

<details><summary>Hint 3: Two users, one order</summary>

`Customers.signedIn(ROHAN)` is a request from Rohan with `orders:read`. Find the ID of one of Ananya's orders with `JdbcClient`, assert `200` for Ananya and `404` for Rohan. The test is the two-user ownership test of lesson 8.3.

</details>

<details><summary>Hint 4: Where the owner check belongs</summary>

The token says who is asking; `GET /orders/{id}` never asks. Load the order through the caller's `sub` claim, so that somebody else's order looks exactly like a missing one. A `@PostAuthorize` or a custom `AuthorizationManager` would answer `403`, which confirms that the order exists (lesson 8.1).

</details>

## Checklist

- [ ] A test of yours counts the SQL statements of `GET /orders` for Ananya and fails on the starter with 21 (1 x orders, 20 x order_line).
- [ ] After your fix the same test passes with 3 or fewer statements, and the page still lists all 20 orders with every line.
- [ ] A test of yours signs in two users: Ananya gets `200` for her order and Rohan `404` for the same order; it fails on the starter with `200`.
- [ ] `GET /orders/{id}` loads the order through the token's `sub` claim (an owner-scoped query), so a foreign order looks like a missing one.
- [ ] You can say why the starter's `OrderApiTest` passed with both bugs in place.
- [ ] You can say why the N+1 grows with each customer's order history, and what a fetch join costs instead (one row per line).
- [ ] `./verify.sh` prints `PASS`.

## Verify

From the lab folder, `./verify.sh` checks `starter/`: your tests, then a probe of its own for each bug, then whether your tests include a query-count test and a two-user test. The probe, `verify-probe/CheckpointProbeTest.java`, is copied into the project for the build and deleted afterwards: it counts the statements of `GET /orders` for Ananya with datasource-proxy and asks for each of her 20 orders as Rohan. `./verify.sh solution` checks the reference solution; this is a real run of it:

```console
$ ./verify.sh solution
[PASS] PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port 57237
[PASS] ./mvnw verify: your 6 tests in 3 test classes pass (15 s)
[PASS] N+1: GET /orders as ananya lists 20 orders and 41 lines in 1 SQL statement(s) (limit 3): 1 x orders
[PASS] BOLA: rohan got 404 for all 20 of ananya's orders on GET /orders/{id}; ananya 200 for her own
[PASS] your tests: a query-count test (OrderListQueryCountTest) and a two-user ownership test (OrderOwnershipTest)
PASS
```

On a laptop the first line reads `PostgreSQL 19 started with Docker Compose on port 5432`. Against the untouched starter, the recorded run printed:

```console
$ ./verify.sh
[PASS] PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port 38919
[PASS] ./mvnw verify: your 3 tests in 1 test classes pass (24 s)
[FAIL] N+1: GET /orders as ananya took 21 SQL statements for 20 orders (limit 3): 1 x orders; 20 x order_line
[FAIL] BOLA: rohan read 20 of ananya's 20 orders on GET /orders/{id} (404 for 0); ananya got 200 for her own
[FAIL] your tests: none counts SQL statements yet (write the query-count test first: StatementLog.record or Hibernate statistics)
[FAIL] your tests: none checks that a second user gets 404 for the first user's order yet (write the two-user test first)
FAIL
```

`pwsh ./verify.ps1` prints the same lines in PowerShell 7.

## Model solution

<details><summary>Open after your attempt</summary>

#### Bug 1: an N+1 on the order list

`OrderQueries.mine()` loads Ananya's orders with `findByCustomerIdOrderByPlacedAtDesc`, then `OrderView.from()` touches `order.getLines()` for each of them. `lines` is a lazy `@OneToMany`, so every order costs one more query: 1 for the orders and 20 for their lines. The count grows with the customer's history, which is why only customers with many orders noticed.

The test, written first:

```java title="OrderListQueryCountTest.java"
@Test
void ananyasTwentyOrdersTakeAtMostThreeStatements() {
    Recording<MvcTestResult> listing = StatementLog.record(() -> mvc.get().uri("/orders").with(signedIn(ANANYA)).exchange());

    System.out.printf(">> GET /orders as ananya: %d SQL statement(s): %s%n", listing.count(), listing.breakdown());
    // The page must still be complete: a "fix" that stops loading the lines is not a fix.
    assertThat(listing.result()).hasStatusOk().bodyJson().extractingPath("$.length()").isEqualTo(20);
    assertThat(listing.result()).bodyJson().extractingPath("$[*].lines.length()").asArray().hasSize(20);
    assertThat(listing.count())
            .as("SQL statements for GET /orders, by shape: %s", listing.breakdown())
            .isLessThanOrEqualTo(3);
}
```

Run against the starter, together with the ownership test below, both fail as intended:

```console
$ ./mvnw -q test -Dtest='OrderListQueryCountTest,OrderOwnershipTest'
>> GET /orders as ananya: 21 SQL statement(s): 1 x orders; 20 x order_line
[ERROR] Failures:
[ERROR]   OrderListQueryCountTest.ananyasTwentyOrdersTakeAtMostThreeStatements:31 [SQL statements for GET /orders, by shape: 1 x orders; 20 x order_line]
Expecting actual:
  21
to be less than or equal to:
  3
[ERROR]   OrderOwnershipTest.rohanGets404ForAnanyasOrderWhileAnanyaGets200:31 [HTTP status code]
expected: 404
 but was: 200
[ERROR] Tests run: 3, Failures: 2, Errors: 0, Skipped: 0
```

The fix is one annotation on the repository method:

```java title="OrderRepository.java"
@EntityGraph(attributePaths = "lines")
List<Order> findByCustomerIdOrderByPlacedAtDesc(String customerId);
```

These are recorded runs of the same test with other fixes in the starter:

| Fix | Statements for Ananya's 20 orders |
|---|---|
| none | 21 (1 x orders, 20 x order_line) |
| `@EntityGraph(attributePaths = "lines")` | 1 (orders join order_line) |
| `@Query("select o from Order o left join fetch o.lines where ...")` | 1 (orders join order_line) |
| `@BatchSize(size = 32)` on `Order.lines` | 2 (1 x orders, 1 x order_line) |
| `spring.jpa.properties.hibernate.default_batch_fetch_size=10` | 3 (1 x orders, 2 x order_line) |

The join returns one row per order line (41 rows for 20 orders here) and cannot be combined with a database-side page limit without care (lesson 6.3); batch fetching keeps one row per order and costs one more statement per batch. Either is fine for one customer's history; the test pins the limit, whichever you choose.

#### Bug 2: a BOLA on GET /orders/{id}

`OrderController.one()` passed only the ID to `OrderQueries.one()`, which called `findById(id)`. Every signed-in customer could read every order, and the IDs are consecutive numbers, so walking through them takes one loop. The verify probe did exactly that: Rohan read 20 of Ananya's 20 orders. Spring Security had done its job: the token was valid and carried `orders:read`. Nothing asked whose order it was.

The test, written first:

```java title="OrderOwnershipTest.java"
@Test
void rohanGets404ForAnanyasOrderWhileAnanyaGets200() {
    long ananyasOrder = jdbc.sql("select min(id) from orders where customer_id = ?").param(ANANYA).query(Long.class).single();

    assertThat(mvc.get().uri("/orders/{id}", ananyasOrder).with(signedIn(ANANYA))).hasStatusOk();
    assertThat(mvc.get().uri("/orders/{id}", ananyasOrder).with(signedIn(ROHAN)))
            .hasStatus(HttpStatus.NOT_FOUND)
            .hasContentType(MediaType.APPLICATION_PROBLEM_JSON);
}
```

The fix loads the order through its owner, the token's `sub` claim:

```java title="OrderRepository.java, OrderQueries.java, OrderController.java"
@EntityGraph(attributePaths = "lines")
Optional<Order> findByIdAndCustomerId(Long id, String customerId);

@Transactional(readOnly = true)
public OrderView one(Long id, String customerId) {
    return orders.findByIdAndCustomerId(id, customerId)
            .map(OrderView::from)
            .orElseThrow(() -> new OrderNotFoundException(id));
}

@GetMapping("/{id}")
OrderView one(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
    return queries.one(id, jwt.getSubject());
}
```

Rohan's request now gets the same `404` problem detail as a request for an order that does not exist, so the answer reveals nothing. Random UUIDs instead of numbers would make guessing harder but are no fix: IDs leak through URLs, logs and screenshots, and the check must stay.

#### Why the starter's tests stayed green

`OrderApiTest` checked what the pages show for their owner: 20 orders, the right lines, `401` without a token. It never asked how many statements a page costs, and never asked a second user. Both bugs live exactly in those two blind spots, which is why each fix starts with a test that looks there.

#### The proof

```console
$ ./verify.sh solution
[PASS] PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port 57237
[PASS] ./mvnw verify: your 6 tests in 3 test classes pass (15 s)
[PASS] N+1: GET /orders as ananya lists 20 orders and 41 lines in 1 SQL statement(s) (limit 3): 1 x orders
[PASS] BOLA: rohan got 404 for all 20 of ananya's orders on GET /orders/{id}; ananya 200 for her own
[PASS] your tests: a query-count test (OrderListQueryCountTest) and a two-user ownership test (OrderOwnershipTest)
PASS
```

Recorded in the course build sandbox with PostgreSQL 19.0 provided from outside; on a laptop the first line says that Docker Compose started it.

</details>

## Clean up

Stop and delete the database with `docker compose --profile db down -v` in the lab folder, and check `docker system df` now and then. `verify.sh` already ends with `docker compose down -v` and removes its probe from `starter/`. `./mvnw -q clean` in `starter/` removes the build output.
