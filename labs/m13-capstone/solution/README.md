# Rasoi Rush commerce platform

A quick-commerce back end that you can start with one command, load-test and break on purpose: a gateway with rate limits, five Spring Boot 4.2 services on Java 25, an orchestrated saga with a transactional outbox, Kafka, Valkey, PostgreSQL, traces, RED dashboards, OCI images, and load and chaos tests that prove it. Rasoi Rush is fictional; the code, the measurements and the failures are real and reproducible from this repository.

## Overview

Rasoi Rush promises grocery delivery in 20 minutes from four dark stores (Baner and Kothrud in Pune, HSR Layout in Bengaluru, Gachibowli in Hyderabad). That promise makes three things hard:

- **Stock must never be sold twice.** Two customers can want the last pack of toned milk (`RR-SKU-0042`, ₹30) at the same moment.
- **UPI payments are slow, late or repeated.** PaySetu, the UPI provider, can take seconds to answer, and a client that retries can charge a customer twice.
- **Evenings bring several times the normal traffic**, and a service can crash in the middle of it.

The platform answers with an orchestrated saga (reserve stock, collect payment, confirm or compensate), idempotency keys at every hop, an outbox so no event is lost, and a test harness that measures latency under an open load model and kills each service while orders flow.

| Piece | What it does |
|---|---|
| `gateway` | Spring Cloud Gateway 5.1.1 (server Web MVC): routes, 10 orders a minute per customer in Valkey (Bucket4j), access log, `X-Trace-Id` |
| `catalogue-service` | products and prices, cached in Valkey (JSON, 10 minutes, evicted on a price change) |
| `inventory-service` | stock per store and SKU; reserve and release, idempotent per order ID |
| `order-service` | the saga orchestrator, the transactional outbox and its polling relay, a retrier for waiting sagas |
| `payment-service` | UPI collect through PaySetu with the order ID as `Idempotency-Key`; one payment per order |
| `notification-service` | consumes `order-events`, sends one SMS per event (inbox table), dead-letter topic `order-events-dlt` |
| PaySetu stub | WireMock 3.13.3 with the provider's contract: charges, refunds, a declined payer, a slow UPI switch |
| `system-tests` | starts the stack and proves it: saga, trace, rate limit, k6 load, memory, chaos, ledger, start-up, docs |

## Architecture

The C4 container diagram: the customer app calls the gateway; solid arrows are calls, dashed arrows are events.

```mermaid
flowchart LR
  app([Customer app]) --> gw[gateway<br/>Spring Cloud Gateway]
  app -. log in .-> kc[Keycloak<br/>not in this stack]
  subgraph platform [Rasoi Rush platform]
    gw --> cat[catalogue-service]
    gw --> ord[order-service<br/>saga, outbox]
    gw --> vk[(Valkey<br/>rate limits)]
    cat --> vk2[(Valkey<br/>product cache)]
    ord -- price --> cat
    ord -- reserve, release --> inv[inventory-service]
    ord -- collect, refund --> pay[payment-service]
    ord -. OrderPlaced, OrderConfirmed, OrderCancelled .-> k{{Kafka<br/>order-events}}
    k -.-> notif[notification-service]
    cat & inv & ord & pay & notif --> pg[(PostgreSQL<br/>a database per service)]
  end
  pay --> psu[PaySetu<br/>UPI sandbox, WireMock]
```

One order through the system: the gateway checks the customer's token bucket and forwards `POST /api/orders` with an `Idempotency-Key`. `order-service` stores the order, its saga row and an `OrderPlaced` event in one transaction, then drives the saga: price the line at `catalogue-service`, reserve stock at `inventory-service`, collect the payment at `payment-service`, which calls PaySetu with the same key. The last transition, the order's status and the `OrderConfirmed` (or `OrderCancelled`) event commit together. The relay publishes the outbox rows to Kafka with the request's `traceparent`, so `notification-service` continues the same trace. If a step cannot answer, the order is accepted as `PENDING` (202) and the retrier finishes it; after two minutes an unfinished saga is compensated.

## Run it

You need JDK 25, Docker with Compose, k6 (or its image `grafana/k6:2.4.0`), and about 4 GB of free memory: the stack measured 3.3 GB at its peak without observability, against 5,824 MB of limits, or 7,232 MB with the `obs` profile (see Results).

```console
$ ./mvnw -B -q package -DskipTests
$ docker compose --profile "*" up -d --wait --build
$ curl -s -H 'Content-Type: application/json' -H 'Idempotency-Key: demo-1' -H 'X-Customer-Id: ananya' \
    -d '{"customerId":"ananya","storeCode":"PNQ-BANER","sku":"RR-SKU-0042","quantity":2,"vpa":"ananya@upi"}' \
    localhost:8080/api/orders
$ k6 run -e RATE=50 load/order-flow.js
$ docker compose --profile "*" down -v
```

Without a local k6, run its image on the stack's network: `docker run --rm --network rasoi-rush_default -v "$PWD/load:/scripts:ro" grafana/k6:2.4.0 run -e RATE=50 -e BASE_URL=http://gateway:8080 /scripts/order-flow.js`. Grafana is on `localhost:3000` (dashboard *Rasoi Rush platform: RED and the order saga*), Prometheus on `localhost:9090`, and a trace by its `X-Trace-Id` in Grafana's Explore view with the Tempo data source. On an 8 GB laptop, start the stack without the `obs` profile: `docker compose --profile db --profile cache --profile kafka --profile paysetu --profile services up -d --wait --build`.

The whole proof is one script in the course repository: `./verify.sh solution` builds, starts the stack, runs every check below and stops the stack (about 9 minutes).

## Decisions

| ADR | Decision | Main cost accepted |
|---|---|---|
| [0001](docs/adr/0001-orchestrated-saga.md) | orchestrate the place-order saga in `order-service` | one more component to build, test and operate |
| [0002](docs/adr/0002-outbox-polling-relay.md) | publish events through a transactional outbox with a polling relay | a query every 200 ms and duplicates after a crash, which consumers must absorb |
| [0003](docs/adr/0003-jvm-with-aot-cache.md) | run on the JVM with the JDK AOT cache, not a native image | a slower start than native, and a cache tied to one JDK build |

## Test strategy

| Level | Where | What it proves |
|---|---|---|
| Slice and integration tests (21) | each service, `./mvnw verify`, PostgreSQL, Kafka and Valkey through Testcontainers | idempotent reserve and release; one charge per order under retries, timeouts and a second key; the saga's success, both compensations and its waiting states; one SMS per redelivered event and a poison message on the DLT; routes and rate limits; cache fill and eviction |
| Contract with PaySetu | `payment-service` tests run WireMock with the stack's own stub mappings | the client and the stub agree on keys, statuses and the slow switch |
| System tests | `system-tests`, against the running stack | the saga through the gateway, one trace per order, the rate limit, the load and memory budget, kill and recover, relay crash, duplicate delivery, payment timeout, a full ledger reconciliation, start-up |
| Load | `load/order-flow.js`, k6 open model | p95 at a fixed arrival rate, after a warm-up |

The ledger check reconciles everything the platform ever took: the orders database against the reservations, the payments against PaySetu's own request journal (the independent witness), and every outbox event against the notification inbox.

## Results

Recorded on the course build machine on 29 December 2026: shared, Linux x86_64, 8 cores (Intel Xeon Platinum 8488C), 31 GB RAM, with other builds running at the same time (load average 6 to 12 during the verify run, up to 34 during the step test). The services ran as JVMs with the memory limits and JVM flags of `compose.yaml`; PostgreSQL 19.0, Valkey 9.2.2 and Kafka 4.4.0 ran as local processes. Record your own: the numbers depend on the machine.

#### Performance

k6 open model, 30 s warm-up, then 60 s measured. Each iteration reads a product and places an order through the gateway.

| Rate | Orders | place-order p95 | p99 | Product read p95 | Failed checks |
|---|---|---|---|---|---|
| 50/s (the verify run) | 3,001 | 78 ms | 108 ms | 7 ms | 0 % |
| 100/s | 6,001 | 115 ms | 154 ms | 14 ms | 0 % |
| 150/s | 9,001 | 207 ms | 302 ms | 18 ms | 0 % |
| 200/s | 12,001 | 157 ms | 227 ms | 12 ms | 0 % |
| 300/s | 17,813 | 1,266 ms | 1,664 ms | 95 ms | 0.13 %, 188 iterations dropped |

The 100 to 300/s rows come from a separate step test with a 20 s warm-up, while other builds pushed the machine's load average from 13 to 34; 50/s gave p95 91 ms there, and the 150/s row is slower than the 200/s row because the load peaked during it. **Sustainable rate on this machine: 200 orders a second with place-order p95 157 ms**, under the 300 ms target; at 300/s p95 reached 1,266 ms and k6 could not start 188 iterations on time. Without a warm-up, the first 20 s ran at a median of 547 ms while the JIT compiled the hot paths, which is why the script warms up first.

#### Chaos

| Fault | Result |
|---|---|
| each of the 6 services killed in turn (SIGKILL), restarted after 5 s, while 10 orders/s flowed | 619 orders accepted, 619 confirmed, 0 lost or duplicated (771 client retries); recovery 8.3 to 11.2 s, limit 60 s |
| relay crash: the JVM halted after Kafka acknowledged a batch, before marking it published | 13 records on `order-events` for 10 events (3 published twice), 10 SMS, 0 twice |
| duplicate delivery: the same POST three times, the payment and reservation commands again, an event redelivered | 1 order (201, 200, 200), PaySetu calls unchanged, stock unchanged, 1 SMS |
| payment timeout: PaySetu answered after 2.5 s, payment-service waits 1 s | 202 `PENDING` after 1.1 s, `CONFIRMED` after 2.1 s; 2 calls, 1 key, charged once |
| ledger after all of the above | 5,147 orders, 0 stuck, 0 double charges, stock consistent in 28 of 28 rows, 10,294 events each sent as one SMS |

Recovery per service: gateway 9.8 s, catalogue-service 9.7 s, inventory-service 8.3 s, order-service 11.2 s, payment-service 9.0 s, notification-service 10.8 s. Recovery is measured from the kill until a new order is confirmed and its SMS recorded, so it includes the 5 s outage. Before the consumer's session timeout was lowered from Kafka's default 45 s to 10 s, notification-service took 45.6 s.

#### Memory

Peak during the 50/s load test, against the `mem_limit` in `compose.yaml`. Each Spring service has 640 MB and `-XX:MaxRAMPercentage=40` (a 256 MB heap; below 1,792 MB the JDK chooses Serial GC).

| Container | Peak | mem_limit |
|---|---|---|
| gateway | 450 MB | 640 MB |
| catalogue-service | 391 MB | 640 MB |
| inventory-service | 338 MB | 640 MB |
| order-service | 463 MB | 640 MB |
| payment-service | 359 MB | 640 MB |
| notification-service | 327 MB | 640 MB |
| PaySetu stub | 260 MB | 512 MB |
| PostgreSQL (PSS of all its processes) | 160 MB | 512 MB |
| Kafka | 539 MB | 768 MB |
| Valkey | 8 MB | 192 MB |
| **total** | **3,296 MB** | **5,824 MB** |

The `obs` profile adds 1,408 MB of limits (collector 256, Tempo 384, Prometheus 384, Grafana 384), for 7,232 MB in all; those containers were not measured here.

#### Start-up

Process start to Spring's `Started` line, the faster of two starts of each, next to the running stack.

| Service | JVM | JVM + AOT cache | Saving |
|---|---|---|---|
| gateway | 3.35 s | 1.59 s | 52 % |
| catalogue-service | 4.01 s | 1.97 s | 51 % |
| inventory-service | 3.13 s | 1.61 s | 48 % |
| order-service | 3.76 s | 2.03 s | 46 % |
| payment-service | 4.92 s | 2.08 s | 58 % |
| notification-service | 4.36 s | 2.60 s | 40 % |

On a busier run the same machine needed up to 8.0 s on the plain JVM (the gateway): start-up on a shared machine varies by a factor of two, which is why the table keeps the faster of two starts.

#### Observability

One order is one trace: 13 spans from 6 services (gateway, order, catalogue with its Valkey call, inventory, payment, and notification through Kafka), checked in Tempo 3.1.2 behind the OpenTelemetry Collector 0.167.0 with this repository's configuration. All 12 queries of the dashboard in [`infra/obs/grafana/dashboards`](infra/obs/grafana/dashboards/rasoi-rush-red.json) returned data from Prometheus 3.17.0 scraping the six services.

## Limitations

- **No authentication in this stack.** The gateway keys rate limits by the `X-Customer-Id` header, which a client can forge; Keycloak and JWT resource servers (the M8 lab) are not wired in here. In production the key is the token's subject.
- **Single nodes**: one PostgreSQL, one Kafka broker (replication factor 1), one Valkey and one replica per service. Killing infrastructure was not tested, and the gateway refuses orders if Valkey is down (it fails closed).
- **PaySetu is a stub.** Status comes from repeating a charge with its key; signed webhooks and late callbacks are not modelled, and a payment that stays unknown past the two-minute deadline is refunded only once PaySetu answers.
- **Simplified orders**: one line per order, no delivery fee or tax, and stock sized for load tests (10,000 units per row).
- **The machine that recorded these numbers has no Docker**, so the images and the Compose stack were not built or run there; the numbers come from JVMs started the way the images start them (extracted jars, the AOT cache, the same memory limits and flags). Run `./verify.sh` on a laptop to measure the containers themselves.
- **One machine, shared**: the numbers are for this run on this machine. A team of eight on one product would usually be better served by a modular monolith; the services are split here to practise distribution.
