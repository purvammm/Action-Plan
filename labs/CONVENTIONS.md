# Lab conventions

Every lab is a small, self-contained part of the Rasoi Rush platform. Labs
build on each other in spirit (the same services, data and names), but each
lab folder contains everything it needs, so a learner can start any lab from a
clean clone.

## Folder layout

```
labs/mNN-short-name/
  README.md             goal, setup, numbered steps with exact commands, expected output,
                        verification, the three most likely failures and fixes, clean-up,
                        one reflection question (the same content as the lab page in the app)
  starter/              where the learner works: a complete, buildable project with gaps
  solution/             the reference solution: same layout, every step done
  compose.yaml          only the services this lab needs (images pinned as in labs/infra)
  .env.example          local-only settings (ports, passwords for local containers)
  verify.sh             checks a project and ends with PASS or FAIL
  verify.ps1            the same checks for PowerShell 7 on Windows
  expected-output.txt   what "./verify.sh solution" printed in a real run
labs/infra/             shared compose file with profiles db, cache, kafka, auth, obs
```

Gaps in `starter/` are marked with comments such as
`// STEP 3: reserve stock with SELECT ... FOR UPDATE` that match the README
steps. Do not use the word TODO. The starter must compile (unless a step is
explicitly "make it compile") and its tests may fail until the steps are done.
Early labs (M1 to M4) give more scaffolding; later labs give less.

## Names, ports and data

| Service | Port | Package | Database |
|---|---|---|---|
| gateway | 8080 | `in.rasoirush.gateway` | none |
| catalogue-service | 8081 | `in.rasoirush.catalogue` | `catalogue` |
| inventory-service | 8082 | `in.rasoirush.inventory` | `inventory` |
| order-service | 8083 | `in.rasoirush.order` | `orders` |
| payment-service | 8084 | `in.rasoirush.payment` | `payments` |
| notification-service | 8085 | `in.rasoirush.notification` | none |
| PaySetu sandbox stub (WireMock) | 8089 | none | none |
| Keycloak | 8180 | realm `rasoi-rush` | |
| PostgreSQL / Redis or Valkey / Kafka | 5432 / 6379 / 9092 | | |
| Prometheus / Grafana / Tempo / OTLP | 9090 / 3000 / 3200 / 4317, 4318 | | |

- Maven: `groupId` `in.rasoirush`, `artifactId` = service name, version
  `0.1.0-SNAPSHOT`, parent `spring-boot-starter-parent` 4.2.1, Java 25,
  Maven wrapper 3.3.4 running Maven 3.10.3 (`./mvnw`) in each project.
- Data: SKU `RR-SKU-0042` (toned milk 500 ml, ₹30), order IDs
  `RR-PNQ-2027-000123`, customers Ananya (Baner, 411045), Rohan (HSR Layout,
  560102), Meera (Gachibowli, 500032), stores `PNQ-BANER`, `PNQ-KOTHRUD`,
  `BLR-HSR`, `HYD-GACHI`. Money in PostgreSQL as `numeric(12,2)` rupees or
  `bigint` paise; in Java as `BigDecimal` (scale 2, `HALF_EVEN`).
- Kafka topics: `order-events`, `inventory-events`, `payment-events`,
  `notification-requests`; dead-letter topics end in `-dlt`. Event types:
  `OrderPlaced`, `StockReserved`, `StockReservationFailed`, `PaymentCaptured`,
  `PaymentFailed`, `OrderConfirmed`, `OrderCancelled`.
- Use the Boot 4 starter names from `src/content/README.md` section 4, and
  never the legacy APIs (`RestTemplate`, `@MockBean`, `spring-boot-starter-web`).

## Two ways to provide services

1. **On a laptop (the normal path):** Docker. Tests use Testcontainers
   (`@ServiceConnection`), and running the app uses `docker compose up` or
   Boot's Docker Compose support. `verify.sh` starts what it needs with
   `docker compose --profile ... up -d --wait` and always ends with
   `docker compose down -v`.
2. **Externally provided services (CI and the course build sandbox):** when
   `RR_EXTERNAL_SERVICES=true`, `verify.sh` does not touch Docker, tests do not
   start containers, and Spring Boot reads the connection details from the
   standard environment variables (`SPRING_DATASOURCE_URL`,
   `SPRING_DATA_REDIS_HOST`/`PORT`, `SPRING_KAFKA_BOOTSTRAP_SERVERS`). In the
   build sandbox, `tools/sandbox/with-services.sh pg,valkey,kafka -- labs/m05-inventory-service/verify.sh solution`
   provides them from local binaries.

The test configuration that starts containers must back off when services are
provided externally:

```java
@TestConfiguration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "rr.external-services", havingValue = "false", matchIfMissing = true)
class ContainersConfig {
    @Bean @ServiceConnection
    PostgreSQLContainer postgres() { return new PostgreSQLContainer("postgres:19"); }
}
```

`RR_EXTERNAL_SERVICES=true` in the environment sets `rr.external-services`
through Spring's relaxed binding. When a lab needs its own database name, the
verify script builds the URL from `RR_PG_PORT`, for example
`jdbc:postgresql://localhost:$RR_PG_PORT/inventory`.

## verify.sh contract

```
./verify.sh            checks starter/ (your work)
./verify.sh solution   checks the reference solution
```

- Prints one line per check, `[PASS] ...` or `[FAIL] ...`, with numbers where
  they matter (`[PASS] 200 concurrent reservations, 0 oversold, 10 of 10 runs`).
- Its last line is exactly `PASS` or `FAIL`; exit code 0 or 1.
- Runs the build and tests with `./mvnw -B -q ...` from the chosen project,
  plus any lab-specific checks (query counts, curl status codes, k6
  thresholds, `dependency:tree` assertions).
- Uses `set -euo pipefail`, quotes every variable, works with Bash 4+ on
  Linux, WSL 2 and macOS (no GNU-only flags without a fallback).
- `verify.ps1` implements the same checks in PowerShell 7 and prints the same
  lines. In the build sandbox it is executed with `tools/sandbox/bin/pwsh`.
- `expected-output.txt` is copied from a real `./verify.sh solution` run.

## What "done" means for a lab author

- `solution/` passes `verify.sh solution` (in the sandbox via
  `with-services.sh`), and `starter/` fails it for the expected reasons
  before the steps are done.
- `verify.ps1 solution` was executed with `pwsh` and printed the same result.
- The README and the in-app lab page (`src/content/labs/mNN.mjs`) agree.
- Nothing is left that only works on the author's machine: no absolute paths,
  no secrets, no network calls other than Maven Central and the container
  registries.
