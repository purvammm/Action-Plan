# Lab: The catalogue API: validation, keyset pages, ETags and an additive v2

Module 4 lab, after lesson 4.7 (Contracts and HTTP concurrency). About 60 minutes. Portfolio project P1. The course app shows the same page under Practice, Labs.

## Goal

It is launch week, and the catalogue API now serves the Android app, the store tablets and two partners. Four reports reached the catalogue team on the first day. A supplier GSTIN with one wrong character went into the catalogue unnoticed, because the check only looked at its shape. The "all products" screen showed some products twice while new items were being added. Two store managers edited the price of curd at the same time, and one edit silently overwrote the other. And the new app needs the pack size and the MRP (maximum retail price), while the installed apps must keep working.

In this lab you finish `catalogue-service` (Spring Boot 4.2.1 on Java 25, `JdbcClient` and Flyway on PostgreSQL 19) so that each report has a fix and a test:

- the `@Gstin` constraint recomputes the GSTIN's check character (lesson 4.3);
- `GET /products` pages with a keyset cursor on the stable sort key `(name, sku)` (lesson 4.5);
- every product carries a strong `ETag`, `If-None-Match` gets `304`, and an update needs `If-Match`: stale gets `412`, missing gets `428` (lesson 4.7);
- version 2.0 of the product adds `packSize` and `mrp` through Framework 7's `version` mapping attribute and `spring.mvc.apiversion.*`, while requests without a version still get 1.0 (lesson 4.6).

The starter already has the error catalogue of RFC 9457 problem details (lesson 4.4), the springdoc set-up that writes one OpenAPI document per version, and 43 `MockMvcTester` tests. `verify.sh` runs them, lints both documents with Spectral 6.17.1 and the house ruleset, and asks oasdiff 1.46.0 whether moving from v1 to v2 breaks anything.

**Done when:** `./verify.sh` ends with `PASS`: 30 or more tests pass (43 in the solution), both OpenAPI documents lint clean with Spectral and the house ruleset, and oasdiff finds no breaking change from v1 to v2, only additions.

## Setup

You need JDK 25 (`java -version` prints 25), Docker, Node.js 18 or later for `npx` (it runs Spectral and oasdiff), and a clone of the course repository. On Windows 11, work in the WSL 2 Ubuntu terminal with the repository in the Linux file system (for example under `~/rasoi-rush`, not `/mnt/c`), and switch on Docker Desktop's WSL integration for Ubuntu. On macOS and Linux, use a normal terminal. Without Node.js, `verify.sh` runs the two tools from their Docker images, `stoplight/spectral:6.17.1` and `tufin/oasdiff:v1.46.0`.

```console
$ cd labs/m04-catalogue-api
$ java -version
$ docker compose version
$ node --version
```

| Path | What it is |
|---|---|
| `starter/` | your project, with its own `./mvnw`; the gaps are marked `STEP 2` to `STEP 5` |
| `solution/` | the reference solution, for after you have tried |
| `compose.yaml` | PostgreSQL 19 with a `catalogue` database, profile `db` |
| `verify.sh`, `verify.ps1` | the checks; `./verify.sh` checks `starter/` |
| `.env.example` | local ports and passwords; copy it to `.env` to change them |

Inside `starter/src/main/java/in/rasoirush/catalogue/`:

- `ProductController` holds the endpoints: `GET /products/{sku}`, `GET /products`, `POST /products` and `PUT /products/{sku}`. `Api` holds the records the API reads and writes, `ProductV1`, `ProductV2`, the two page records, `CreateProduct` and `UpdateProduct`; the table row, `ProductRow`, never leaves the service (lesson 4.2).
- `ProductRepository` holds the SQL, `Cursor` encodes and checks keyset cursors, and `validation/` holds `@Sku` (a composed constraint) and `@Gstin` with `GstinValidator`.
- `ProblemType` is the error catalogue, `ApiErrors` maps exceptions to it, and `ProblemConfig` switches on Framework 7.1's `renderUnhandledExceptions` and sets `instance` from `X-Correlation-Id`.
- `OpenApiConfig` defines one springdoc group per version, and `VersionDeprecation` adds the `Deprecation` and `Sunset` headers to 1.0 responses once versioning is on.

`V1__create_product.sql` is the migration of lab 3; `V2__launch_week_catalogue.sql` adds the columns `pack_size`, `mrp`, `supplier_gstin`, `version` and `updated_at`, an index on `(category, name, sku)`, and 32 more products, 39 in all. In the test code, `OpenApiDocumentsTest` writes the two documents to `target/openapi/`, where `verify.sh` lints and compares them, and `.spectral.yaml` is the house ruleset of lesson 4.7.

`./mvnw test` starts `postgres:19` with Testcontainers, so Docker must be running; the first run also downloads Maven 3.10.3, the dependencies and the image. `./verify.sh` instead starts `compose.yaml` and runs the tests against it with `RR_EXTERNAL_SERVICES=true`, which makes `TestcontainersConfiguration` back off. The same switch saves a container start on every test run you make yourself:

```console
$ docker compose --profile db up -d --wait
$ export RR_EXTERNAL_SERVICES=true SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/catalogue
```

## Steps

### Step 1. Watch the starter fail, and read what each check covers

Run the checks against the untouched starter. The first run takes a few minutes while Maven, the `postgres:19` image and the two npm packages download; later runs take under a minute.

```console
$ ./verify.sh
[PASS] PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port 36379
[FAIL] ./mvnw verify: 25 of 43 tests passed (22 s); failing: ConditionalRequestsTest 5 of 6, OpenApiDocumentsTest 2 of 4, PaginationTest 3 of 8, ProblemDetailsTest 1 of 4, ProductReadTest 1 of 4, ValidationTest 1 of 7, VersioningTest 4 of 6, GstinValidatorTest 1 of 3; first problems:
        ConditionalRequestsTest.aMatchingIfNoneMatchGets304WithoutABody:33 [HTTP status code] expected: 304 but was: 200
        ConditionalRequestsTest.aWeakEtagNeverMatchesIfMatch:73 [HTTP status code] expected: 412 but was: 204
        ConditionalRequestsTest.anUpdateWithTheCurrentEtagSucceedsAndGetsTheNextOne:42 [check headers contain HTTP header 'ETag'] Expecting CaseInsensitiveHeaderNameSet: ["Cache-Control", "Vary", "Content-Typ
[PASS] OpenAPI: springdoc wrote target/openapi/catalogue-v1.json (4 operations) and target/openapi/catalogue-v2.json (4 operations), OpenAPI 3.1.0
[FAIL] Spectral 6.17.1 (npx): catalogue-v1.json 1 error and 1 warning, catalogue-v2.json 1 error and 1 warning; first problems:
        190:13  warning  operation-description  Operation "description" must be present and non-empty string.  paths./products.get
        301:17    error  rasoi-problem-json     Error responses must use application/problem+json (RFC 9457).  paths./products.post.responses[409]
[FAIL] oasdiff 1.46.0 (npx): v2 adds nothing to v1 yet (1 change in all): the two documents describe the same API
FAIL
```

This run was recorded in the course build sandbox with PostgreSQL provided from outside; on your laptop the first line reads `PostgreSQL 19 started with Docker Compose on port 5432`. Each failing test class belongs to one step: `GstinValidatorTest` and `ValidationTest` to step 2, `PaginationTest` to step 3, `ConditionalRequestsTest` and `ProductReadTest` to step 4, `VersioningTest` and `ProblemDetailsTest` to step 5, and `OpenApiDocumentsTest` to steps 5 and 6. The tests that pass already cover what the starter does right: the error catalogue, malformed bodies, unknown SKUs and the `500` without internals.

The contract lines need a word. springdoc builds the documents from the controller at start-up; `OpenApiDocumentsTest` fetches `/v3/api-docs/v1` and `/v3/api-docs/v2` and writes them to `target/openapi/`. Spectral then applies Spectral's OpenAPI rules plus the two house rules of lesson 4.7, and any warning fails, as it would in CI. oasdiff compares the two documents and calls a change *breaking* when a client that worked with v1 could fail with v2. Today both documents describe the same API, because nothing is versioned yet, so the comparison proves nothing and the script says so.

### Step 2. Check the GSTIN check character

Open `validation/GstinValidator.java` and find `// STEP 2`. `isValid` already checks the shape, `[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]`, and compares the 15th character with `checkCharacter(value)`. But `checkCharacter` returns the 15th character itself, so every GSTIN of the right shape passes, typos included. Replace that line with the computation of lesson 4.3:

1. Each of the first 14 characters is worth its position in `CHARACTERS`: `0` to `9` are 0 to 9, `A` to `Z` are 10 to 35.
2. Multiply the values alternately by 1 and 2, starting with 1.
3. Add up the quotient and the remainder of each product divided by 36.
4. The check character is `CHARACTERS.charAt((36 - sum % 36) % 36)`.

Check your arithmetic on the fictional GSTIN of the catalogue's dairy supplier, `27AABFM2027Q1Z3`: the fourteen terms add up to 177, `177 % 36` is 33, and `(36 - 33) % 36` is 3, its last character. Only `Q` and `Z`, at even positions, give products of 36 or more (52 and 70), which is where the quotient matters.

```console
$ cd starter
$ ./mvnw test -Dtest=GstinValidatorTest,ValidationTest | grep -E "Tests run:|BUILD"
[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.311 s -- in in.rasoirush.catalogue.validation.GstinValidatorTest
[INFO] Tests run: 7, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 10.87 s -- in in.rasoirush.catalogue.ValidationTest
[INFO] Tests run: 10, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
```

`GstinValidatorTest` runs in milliseconds without Spring; the 11 s of `ValidationTest` are mostly the start of the application context and the Flyway migrations, once per test run. Read `ValidationTest.everyInvalidFieldIsListedWithAJsonPointer`: five broken fields give one `400` with five entries, each a JSON Pointer such as `#/supplierGstin` and a message, sorted, so clients can show every problem at once. `anInvalidUpdateIsListedWithJsonPointersToo` covers a trap from lesson 4.3: `PUT /products/{sku}` has a constraint on its path variable, so Spring MVC validates the body in the same step and raises `HandlerMethodValidationException` instead of `MethodArgumentNotValidException`; `ApiErrors` turns its `ParameterErrors` back into pointers. A validator returns `true` for `null` and leaves "required" to `@NotNull`, which is why `supplierGstin` carries both.

### Step 3. Page with a keyset cursor

Run the pagination tests before you change anything:

```console
$ ./mvnw test -Dtest=PaginationTest | grep -E "more than|Tests run:"
[ERROR] Tests run: 8, Failures: 3, Errors: 0, Skipped: 0, Time elapsed: 4.409 s <<< FAILURE! -- in in.rasoirush.catalogue.PaginationTest
java.lang.AssertionError: more than 20 pages: the cursor does not move forward; seen 80 rows
java.lang.AssertionError: more than 20 pages: the cursor does not move forward; seen 140 rows
[ERROR]   PaginationTest.aCategoryFilterHoldsOnEveryPage:59->walk:136 more than 20 pages: the cursor does not move forward; seen 80 rows
[ERROR]   PaginationTest.walkingEveryPageReturnsEachProductOnceInNameOrder:51->walk:136 more than 20 pages: the cursor does not move forward; seen 140 rows
[ERROR] Tests run: 8, Failures: 3, Errors: 0, Skipped: 0
```

The controller already decodes the cursor, binds it to the category it was issued for, and asks the repository for one row more than the page shows, which tells whether a next page exists without a `count(*)`. But `ProductRepository.page()` ignores the cursor, so every page is the first page. Open `ProductRepository.java`, find `// STEP 3`, and when `after` is not `null`, append the keyset condition and its two parameters:

```sql
 and (name, sku) > (:name, :sku)
```

The comparison of two row values is lexicographic: a later name, or the same name with a later SKU. Because `(name, sku)` is unique, the order is total and the cursor is never ambiguous; with `name` alone, two products called "Curd 400 g" would make one of them disappear between pages. PostgreSQL turns the row comparison into an index condition on `product_name_sku` or `product_category_name_sku`, so page 100 costs what page 1 costs (lesson 4.5).

```console
$ ./mvnw test -Dtest=PaginationTest | grep -E "Tests run:|BUILD"
[INFO] Tests run: 8, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 4.742 s -- in in.rasoirush.catalogue.PaginationTest
[INFO] Tests run: 8, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
```

Two tests replay the launch-day report. `keysetPagesRepeatNothingWhenAProductArrivesMidScroll` reads five dairy products, inserts "A2 cow milk 500 ml", which sorts before all of them, and reads the next page with the cursor: nothing repeats. `offsetPagesRepeatARowWhenAProductArrivesMidScroll` is the control: the same scroll with `LIMIT 5 OFFSET 5` shows the fifth product of page 1 again, because the new row pushed every row down by one.

### Step 4. Add ETags, 304 and If-Match

Three gaps make the lost-update fix, two in `ProductController` and one in `ProductRepository`; all three are marked `// STEP 4`.

1. **Reads**: in `read()`, call `request.checkNotModified(row.etag())` first and return `null` when it answers `true`: Spring has then set `304` and the `ETag` header, and writes no body. Otherwise add `.eTag(row.etag())` to the `200`. `ProductRow.etag()` turns the row version into a strong validator such as `"v3"`.
2. **Updates**: in `update()`, throw `PreconditionRequiredException` when `ifMatch` is `null` (428, RFC 6585), and after reading `current`, throw `PreconditionFailedException(sku, current.etag())` when `request.checkNotModified(current.etag())` answers `true`. For an unsafe method like `PUT` that answer means "If-Match did not match", and the comparison is strong, so a weak `W/"v1"` never matches.
3. **The write**: in `updateIfVersion`, add `and version = :expected` to the `WHERE` clause. The check in the controller and the `UPDATE` are two statements; between them another tablet can save. With the version in the `WHERE` clause, PostgreSQL decides, and an empty result becomes the same `412`.

```console
$ ./mvnw test -Dtest=ConditionalRequestsTest,ProductReadTest | grep -E "Tests run:|BUILD"
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 5.219 s -- in in.rasoirush.catalogue.ProductReadTest
[INFO] Tests run: 6, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.237 s -- in in.rasoirush.catalogue.ConditionalRequestsTest
[INFO] Tests run: 10, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
```

`theSecondPackerGets412AndTheFirstPackersPriceStays` plays the launch-day report with curd (`RR-SKU-0311`): both managers read `"v1"`, the first saves ₹42.00 and gets `"v2"`, the second saves ₹48.00 from the stale copy and gets `412` with `currentEtag` `"v2"`, and the database still says 42.00. You will see the same exchange over HTTP at the end of step 5.

### Step 5. Ship version 2.0 as an additive change

Version 2.0 adds two fields and changes nothing else, which is the safe kind of change from lesson 4.6: `ProductV2` in `Api.java` keeps every `ProductV1` field with its type and adds `packSize` and `mrp`. It is a new version rather than two new fields in 1.0 because one partner's generated client rejects JSON members it does not know; the others ignore them, as Jackson 3 does by default.

First, in `application.yaml`, replace the `# STEP 5` comment with Boot 4.2's properties for the header strategy:

```yaml title="application.yaml (under spring:)"
  mvc:
    apiversion:
      use:
        header: API-Version
      default: 1.0
```

Then give every mapping in `ProductController` a version, and add the two 2.0 methods:

| Method | Mapping |
|---|---|
| `productV1`, `listV1` | `version = "1.0"`, for example `@GetMapping(path = "/products/{sku}", version = "1.0")` |
| `productV2`, `listV2` (new) | `version = "2.0"`: copies of the 1.0 methods with their annotations, returning `ResponseEntity<ProductV2>` with `read(sku, request, ProductV2::of)`, and `ResponseEntity<ProductPageV2>` with `new ProductPageV2(Api.views(page.rows(), ProductV2::of), page.next())` |
| `create`, `update` | `version = "1.0+"`: a baseline that serves 1.0 and every later version, because writes did not change |

The order matters: a `version` attribute without the properties stops start-up with "API version specified, but no ApiVersionStrategy configured" (recorded in lesson 4.6). Mention pack size and MRP in the `description` of the two new operations, because the document for 2.0 is built from them.

```console
$ ./mvnw test -Dtest=VersioningTest,ProblemDetailsTest | grep -E "Tests run:|BUILD"
[INFO] Tests run: 6, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 6.468 s -- in in.rasoirush.catalogue.VersioningTest
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.082 s -- in in.rasoirush.catalogue.ProblemDetailsTest
[INFO] Tests run: 10, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
```

`everyFieldOfVersion10KeepsItsValueAndTypeInVersion20` reads all 39 products in both versions and compares every 1.0 field. Now try it by hand. Start PostgreSQL (`docker compose -f ../compose.yaml --profile db up -d --wait`), then `./mvnw -q package -Dmaven.test.skip=true` and `java -jar target/catalogue-service-0.1.0-SNAPSHOT.jar` in one terminal, and in a second terminal ask for both versions and replay the two managers. `hb` prints the status line, four headers and the body; define it first:

```console
$ hb() { tr -d '\r' | awk 'NR == 1 { print; next } !body && /^$/ { body = 1; next } !body && tolower($1) ~ /^(etag|deprecation|sunset|content-type):$/ { print; next } body { print }'; echo; }
$ curl -si localhost:8081/products/RR-SKU-0042 -H 'API-Version: 2.0' | hb
HTTP/1.1 200 
ETag: "v1"
Content-Type: application/json
{"sku":"RR-SKU-0042","name":"Toned milk 500 ml","category":"dairy","price":30.00,"packSize":"500 ml","mrp":32.00}

$ curl -si localhost:8081/products/RR-SKU-0311 | hb
HTTP/1.1 200 
Deprecation: @1799951400
Sunset: Wed, 30 Jun 2027 18:30:00 GMT
ETag: "v1"
Content-Type: application/json
{"sku":"RR-SKU-0311","name":"Curd 400 g","category":"dairy","price":45.00}

$ curl -si localhost:8081/products/RR-SKU-0311 -H 'If-None-Match: "v1"' | hb
HTTP/1.1 304 
Deprecation: @1799951400
Sunset: Wed, 30 Jun 2027 18:30:00 GMT
ETag: "v1"

$ curl -si -X PUT localhost:8081/products/RR-SKU-0311 -H 'Content-Type: application/json' -H 'If-Match: "v1"' -d '{"name":"Curd 400 g","category":"dairy","price":42.00}' | hb
HTTP/1.1 204 
Deprecation: @1799951400
Sunset: Wed, 30 Jun 2027 18:30:00 GMT
ETag: "v2"

$ curl -si -X PUT localhost:8081/products/RR-SKU-0311 -H 'Content-Type: application/json' -H 'If-Match: "v1"' -d '{"name":"Curd 400 g","category":"dairy","price":48.00}' | hb
HTTP/1.1 412 
Deprecation: @1799951400
Sunset: Wed, 30 Jun 2027 18:30:00 GMT
ETag: "v2"
Content-Type: application/problem+json
{"detail":"Product RR-SKU-0311 changed since you read it; read it again and reapply your change","status":412,"title":"Product changed since you read it","type":"https://api.rasoirush.in/problems/precondition-failed","sku":"RR-SKU-0311","currentEtag":"\"v2\""}
```

These responses were recorded in the course build sandbox (with the service on a free port; on your laptop it listens on 8081). Every response without `API-Version` is a 1.0 response and carries `Deprecation` (15 January 2027 as seconds since 1970) and `Sunset` (1 July 2027, 00:00 IST, as an HTTP date) from `VersionDeprecation`; the 2.0 response carries neither. Both versions share an ETag, because it names the row version; the `Vary: API-Version` header (not shown) keeps caches from mixing the two representations. The service leaves `curd` at ₹42.00 and version 2; restart with a fresh database (`docker compose -f ../compose.yaml --profile db down -v`) to replay it.

### Step 6. Lint the contract, diff it, and watch the gate stop a breaking change

Generate the documents with `OpenApiDocumentsTest`. It still fails in one check, which mirrors the house rule in Java, but it writes both files first:

```console
$ ./mvnw -q test -Dtest=OpenApiDocumentsTest | grep -E "Tests run:|everyError" | head -n 2
[ERROR] Tests run: 4, Failures: 1, Errors: 0, Skipped: 0, Time elapsed: 7.420 s <<< FAILURE! -- in in.rasoirush.catalogue.OpenApiDocumentsTest
[ERROR] in.rasoirush.catalogue.OpenApiDocumentsTest.everyErrorResponseIsAProblemDetail -- Time elapsed: 1.490 s <<< FAILURE!
$ npx --yes @stoplight/spectral-cli@6.17.1 lint target/openapi/catalogue-v1.json --ruleset .spectral.yaml --fail-severity=warn

target/openapi/catalogue-v1.json
 210:13  warning  operation-description  Operation "description" must be present and non-empty string.  paths./products.get
 342:17    error  rasoi-problem-json     Error responses must use application/problem+json (RFC 9457).  paths./products.post.responses[409]

✖ 2 problems (1 error, 1 warning, 0 infos, 0 hints)
```

springdoc builds the documents from the annotations, so the documentation lives next to the code it describes, and so do its gaps. Fix both findings in `ProductController`: give `listV1`'s `@Operation` a `description`, and give the `409` response of `create` the same `content` as the other error responses, `@Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class))`. Without it, a generated client has no type for the body of a `409` and cannot read its `type`. Then generate, lint and compare again:

```console
$ ./mvnw -q test -Dtest=OpenApiDocumentsTest
$ npx --yes @stoplight/spectral-cli@6.17.1 lint target/openapi/catalogue-v2.json --ruleset .spectral.yaml --fail-severity=warn
No results with a severity of 'warn' or higher found!
$ npx --yes @oasdiff/oasdiff@1.46.0 breaking target/openapi/catalogue-v1.json target/openapi/catalogue-v2.json --fail-on ERR
No breaking changes to report, but the specs are different.
Run 'oasdiff diff' to see structural differences.
$ npx --yes @oasdiff/oasdiff@1.46.0 changelog target/openapi/catalogue-v1.json target/openapi/catalogue-v2.json | head -n 1
7 changes: 0 error, 0 warning, 7 info
```

The seven changes are the version number, the two renamed schemas (`ProductV1` and `ProductPageV1` become `ProductV2` and `ProductPageV2`) and four added response properties: `packSize` and `mrp` on `GET /products/{sku}` and on the items of `GET /products`. `OpenApiConfig` describes the `API-Version` header the same way in both documents, because it is how the server picks a version, not part of either version's contract; otherwise oasdiff would report its allowed values changing from 1.0 to 2.0. The `prod` profile switches `/v3/api-docs` off (`springdoc.api-docs.enabled: false`): in production the contract is a build artefact that CI publishes, not an endpoint.

Now watch the gate stop the change that lesson 4.6 recorded. In `Api.java`, add `record Money(String amount, String currency) {}`, change `ProductV2.price` to `Money`, and in `ProductV2.of` pass `new Money(row.price().toPlainString(), "INR")`. Generate the documents and compare again:

```console
$ ./mvnw -q test -Dtest=OpenApiDocumentsTest
$ npx --yes @oasdiff/oasdiff@1.46.0 breaking target/openapi/catalogue-v1.json target/openapi/catalogue-v2.json --fail-on ERR; echo "exit code $?"
2 changes: 2 error, 0 warning, 0 info
error	[response-property-type-changed] at target/openapi/catalogue-v2.json
	in API GET /products
		the `items/items/price` response's property `type` changed from `number` to `object` for status `200`

error	[response-property-type-changed] at target/openapi/catalogue-v2.json
	in API GET /products/{sku}
		the `price` response's property `type` changed from `number` to `object` for status `200`


exit code 1
$ ./mvnw -q test -Dtest=VersioningTest | grep -E "but was"
 but was: {"amount":"45.00","currency":"INR"}
 but was: {"amount":"45.00","currency":"INR"}
```

The exit code is what a pipeline acts on, and the runtime test `everyFieldOfVersion10KeepsItsValueAndTypeInVersion20` agrees with the contract check. If the new app needs the price as an object, add it under a new name such as `priceDetails` and keep `price`: expand now, contract in a later major version. Undo the experiment before you go on.

### Step 7. Verify

From the lab folder, run the checks against your starter:

```console
$ cd ..
$ ./verify.sh
```

Every line must be `[PASS]` and the last line must be `PASS`. The run takes under a minute after the first one.

## Expected output

`./verify.sh solution`, recorded in the course build sandbox (shared, Linux x86_64, 8 cores) with PostgreSQL 19.0 provided from outside and Node.js 24 for `npx`. On your laptop the first line reads `PostgreSQL 19 started with Docker Compose on port 5432`, and the build time differs.

```console
$ ./verify.sh solution
[PASS] PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port 56871
[PASS] ./mvnw verify: 43 tests, 0 failed (34 s); 30 or more needed
[PASS] OpenAPI: springdoc wrote target/openapi/catalogue-v1.json (4 operations) and target/openapi/catalogue-v2.json (4 operations), OpenAPI 3.1.0
[PASS] Spectral 6.17.1 (npx): catalogue-v1.json 0 problems, catalogue-v2.json 0 problems (house ruleset .spectral.yaml, warnings fail)
[PASS] oasdiff 1.46.0 (npx): v1 to v2 is additive: 0 breaking changes, 7 changes in all, 4 of them additions
PASS
```

The same output is in `expected-output.txt`.

## Verify

`./verify.sh` checks `starter/` and `./verify.sh solution` checks the reference solution. On Windows without WSL, PowerShell 7 runs the same checks with `pwsh ./verify.ps1` or `pwsh ./verify.ps1 solution`; in the recorded run it printed the same lines as `verify.sh`.

The script starts `compose.yaml` (or uses `RR_EXTERNAL_SERVICES=true` and `RR_PG_PORT`, with a `catalogue` database), runs `./mvnw -B -q clean verify` with every test allowed to run, then runs Spectral and oasdiff with `npx`, or from their Docker images when Node.js is missing, and always ends with `docker compose down -v`.

| Line | What it checks |
|---|---|
| `./mvnw verify` | the build passes and 30 or more tests ran without a failure; when some fail, which classes and how many |
| `OpenAPI` | `OpenApiDocumentsTest` wrote both documents; how many operations each has, and the OpenAPI version |
| `Spectral 6.17.1` | both documents pass `spectral:oas` and the two house rules with `--fail-severity=warn` |
| `oasdiff 1.46.0` | `oasdiff breaking v1 v2 --fail-on ERR` exits 0, and the changelog shows at least one addition, so v2 really adds something |

The pinned versions make the result repeatable: a new Spectral release can add rules, and a new oasdiff release can add checks. Raise them on purpose, in one commit, and read what changed.

## If it fails

### `API version specified, but no ApiVersionStrategy configured`

You added `version` attributes before the versioning properties, or the properties are not where Boot reads them. They belong under `spring.mvc.apiversion` in the first document of `application.yaml`: `use.header: API-Version` and `default: 1.0`. Boot then builds the `ApiVersionStrategy` and passes it, with the `VersionDeprecation` bean, to Spring MVC. The tests show the cause as "Failed to load ApplicationContext", followed by this message.

### `more than 20 pages: the cursor does not move forward`

`ProductRepository.page()` still ignores the cursor, or appends the condition without adding `name` and `sku` to `params`. If the walk instead finds every product but one twice, the comparison is `>=` instead of `>`, so each page starts with the last row of the page before. Compare the row values, `(name, sku) > (:name, :sku)`, not `name > :name or sku > :sku`, which skips and repeats rows.

### `expected: 412 but was: 204` in `ConditionalRequestsTest`

An update from a stale copy went through. Check the order in `update()`: `If-Match` must be checked after reading `current` and before calling `updateIfVersion`, and `checkNotModified(current.etag())` answering `true` must throw `PreconditionFailedException`. Then check that the `UPDATE` compares `version = :expected`: the controller check alone passes these sequential tests, but under real concurrency two requests can pass it at the same moment, and only the database decides which one wins.

### Spectral still reports `rasoi-problem-json` for a `409` or another error response

An `@ApiResponse` with a 4xx or 5xx code has no `content`, so springdoc documents a response without a body type. Give it `content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class))`. Responses declared on the class, such as the `400` and `500`, apply to every operation in the controller; an operation's own `@ApiResponse` adds to them. Run `./mvnw -q test -Dtest=OpenApiDocumentsTest` before the lint, because Spectral reads the files that test writes.

### `Spectral and oasdiff need Node.js 18 or later (npx) or Docker`

Neither `npx` nor `docker` is on the `PATH` of the shell that runs `verify.sh`. Install Node.js, for example the LTS release with `nvm install --lts` in WSL 2 or `brew install node` on macOS, open a new terminal and check with `npx --version`. The first `npx --yes` run downloads `@stoplight/spectral-cli@6.17.1` and `@oasdiff/oasdiff@1.46.0` from the npm registry; behind a proxy, set `npm config set proxy`. With Docker running instead, the script uses the pinned images.

## Clean up

Stop and delete the lab database, then see what Docker keeps on disk:

```console
$ docker compose --profile db down -v
$ docker system df
```

`verify.sh` already ends with `docker compose down -v`, and Testcontainers removes its own containers when the test JVM exits. Delete the build output with `./mvnw clean` in `starter/` and `solution/`. `npx` keeps Spectral and oasdiff in npm's cache (`~/.npm/_npx`) for the next run; delete that folder when you need the space. Nothing here runs in the cloud, so there is no bill to stop.

## Reflection

Version 2.0 only adds two fields, and most clients would have read them happily from 1.0. Which facts about your clients would make you add such fields to the existing version instead, and what would you check in the traffic per version before removing 1.0 at its sunset date?
