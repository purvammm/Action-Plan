# Demo script: three minutes

Record it with the stack already running (`docker compose --profile "*" up -d --wait --build`) and Grafana open on the Rasoi Rush dashboard. Speak to the screen, not about the code.

| Time | Show | Say |
|---|---|---|
| 0:00 | `docker compose ps`: 14 containers, healthy | "This is Rasoi Rush: a gateway, five Spring Boot services, PostgreSQL, Kafka, Valkey and a PaySetu sandbox, started with one command." |
| 0:20 | `curl` Ananya's order through the gateway: 201, `CONFIRMED`, `X-Trace-Id` | "One order: the gateway checks her rate limit, order-service reserves the stock, collects the UPI payment and confirms." |
| 0:45 | Grafana, Explore, Tempo: the trace by its ID, 13 spans, 6 services | "The same order is one trace, from the gateway through Kafka to the SMS." |
| 1:15 | `k6 run -e RATE=50 load/order-flow.js`; the RED dashboard | "Fifty orders a second under an open load model; p95 stays far below 300 ms. On my machine the sustainable rate was 200 a second." |
| 1:50 | `docker compose kill -s SIGKILL order-service`, then `docker compose start order-service`, while k6 runs; the open-sagas panel rises and drains | "I kill the orchestrator mid-flow. Orders wait, retry with their keys, and finish when it is back: no order lost, none charged twice." |
| 2:30 | the verify summary and the three ADR titles | "Every claim is a check: the ledger reconciles payments against PaySetu's own journal. The decisions are in three ADRs." |
| 2:50 | the Limitations section of the README | "It is a project, not production: no authentication in this stack and single-node infrastructure. Next, a local Kubernetes cluster." |
