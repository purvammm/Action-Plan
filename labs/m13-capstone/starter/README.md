# Rasoi Rush commerce platform

STEP 7: two sentences: what this repository is, and what it proves with measured numbers.

## Overview

STEP 7: the business problem (20-minute delivery from four dark stores), the three things that make it hard, and a table of the pieces: the gateway, the five services, PaySetu and the system tests.

## Architecture

The C4 container diagram of lesson 13.4. Solid arrows are calls, dashed arrows are events. Change it if you change the platform.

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

STEP 7: follow one order through the containers in one paragraph, including what happens when a step cannot answer.

## Run it

STEP 7: the one command that starts the stack, how to place an order, run the load test and stop everything, and how much memory it needs (your measured total and the limits).

## Decisions

STEP 7: a table of your three ADRs (copy docs/adr/template.md to docs/adr/0001-....md and so on): the decision and the main cost you accepted.

## Test strategy

STEP 7: a table of the test levels (slice and integration tests, the PaySetu contract, the system tests, the load test): where they run and what each proves.

## Results

STEP 7: your numbers, each with its rate, machine and date: performance (rate, p95, p99, your sustainable rate), chaos (kill and recover, relay crash, duplicate delivery, payment timeout, ledger), memory per container against its mem_limit, start-up with and without the AOT cache. verify writes them to system-tests/target/system-report (load.md, memory.md, start-up.md, kill-recover.csv).

## Limitations

STEP 7: what this is not, honestly: security, single nodes, the PaySetu stub, simplifications, and where you measured.
