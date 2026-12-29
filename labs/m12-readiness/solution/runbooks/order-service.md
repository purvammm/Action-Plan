# order-service runbook

`POST /orders`: prices the basket at catalogue-service, stores the order in PostgreSQL (`orders`),
and sends a signed UPI collect request to PaySetu. Dashboard: Grafana, Rasoi Rush, *Rasoi Rush:
RED per service*, service `order-service`.

## CheckoutP99Slow

**What it means:** for 10 minutes, 1% of checkouts took longer than 300 ms. Customers see a
spinner on the payment screen; some give up.

**Look first:** on the dashboard, *Latency p95 and p99* for `/orders`, then the saturation row.
BLOCKED threads climbing with idle CPU mean a lock (the IPL rehearsal's `PaySetuClient` bug); CPU
near the limit means a hot spot; HikariCP *pending* above zero means the pool. Check PaySetu's own
latency in `http.client.requests`:

```text
histogram_quantile(0.99, sum by (le, uri) (rate(http_client_requests_seconds_bucket{application="order-service"}[5m])))
```

**Collect evidence before any restart** (the JVM is PID 1 in the container):

```bash
for n in 1 2 3; do kubectl exec <pod> -- jcmd 1 Thread.print > threads-$n.txt; sleep 5; done
kubectl exec <pod> -- jcmd 1 JFR.start name=p99 settings=profile duration=60s filename=/tmp/p99.jfr
grep -c 'java.lang.Thread.State: BLOCKED' threads-*.txt
```

**Mitigate:** if PaySetu is slow, its 2 s read timeout and the single retry bound each checkout;
scale out order-service only if CPU is the limit. If the latest release is the cause, roll back.

**Escalate:** the order-service on-call engineer; for PaySetu latency, PaySetu's merchant support.

## HighServerErrorRatio

**What it means:** more than 2% of requests to one endpoint failed with a 5xx for 5 minutes. For
`POST /orders` that is usually `502 downstream-unavailable`: catalogue-service or PaySetu failed.

**Look first:** *Server errors* on the dashboard, then the logs of the failing requests. They are
JSON lines with `traceId`; open the trace in Grafana, Explore, Tempo:

```bash
kubectl logs -l app=order-service --since=10m | grep '"level":"WARN"' | tail -20
```

**Mitigate:** a client retry is safe: the app sends the same `Idempotency-Key`, and order-service
sends the order reference as PaySetu's key, so no customer is asked to pay twice. Orders left in
status `NEW` are resumed by that retry. If catalogue-service is down, see its runbook.

**Escalate:** the order-service on-call engineer, then the payments team for PaySetu errors.
