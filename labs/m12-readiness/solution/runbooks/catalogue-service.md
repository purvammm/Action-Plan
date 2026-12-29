# catalogue-service runbook

`GET /products/{sku}`, `GET /products?sku=...` and `GET /products/search`, all served from the
in-memory catalogue that the service reads from PostgreSQL (`catalogue`) at start-up.
Dashboard: Grafana, Rasoi Rush, *Rasoi Rush: RED per service*, service `catalogue-service`.

## SearchP95Slow

**What it means:** for 10 minutes, 5% of searches took longer than 50 ms. During the innings break
of a match, customers search for snacks and drinks first: slow search means fewer baskets.

**Look first:** *Latency p95 and p99* for `/products/search` and *CPU used by the JVM*. Search
does no I/O, so a slow search with busy CPU means more work per request: a hot spot.

**Collect evidence** with a CPU recording during the slow period, then read it on your laptop:

```bash
kubectl exec <pod> -- jcmd 1 JFR.start name=search settings=profile duration=60s filename=/tmp/search.jfr
kubectl cp <pod>:/tmp/search.jfr search.jfr
jfr view hot-methods search.jfr
```

**Mitigate:** scale out catalogue-service (each pod holds the whole catalogue, so pods are
independent), and roll back the latest release if the hot spot came with it.

**Escalate:** the catalogue-service on-call engineer.

## HighServerErrorRatio

**What it means:** more than 2% of requests to one endpoint failed with a 5xx for 5 minutes. The
catalogue is in memory, so 5xx usually means the pod is short of memory or threads.

**Look first:** *Server errors* and *Heap used and maximum*, then the logs:

```bash
kubectl logs -l app=catalogue-service --since=10m | grep '"level":"ERROR"' | tail -20
kubectl exec <pod> -- jcmd 1 GC.class_histogram | head -15
```

**Mitigate:** restart the failing pod after collecting the evidence; it reloads the catalogue at
start-up and reports ready only when the load has finished.

**Escalate:** the catalogue-service on-call engineer.
