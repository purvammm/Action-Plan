# Runbooks

One section per alert in `labs/infra/obs/rules/rasoi-red.yml`; each alert's `runbook` annotation
points here. Write for the engineer who is paged at 2 a.m. and has never seen this service: what
the alert means for customers, where to look, the exact commands, how to stop the damage, and who
to call. Collect evidence before you restart anything (lesson 12.4).

| Alert | Runbook |
|---|---|
| `CheckoutP99Slow` | [order-service.md#checkoutp99slow](order-service.md#checkoutp99slow) |
| `SearchP95Slow` | [catalogue-service.md#searchp95slow](catalogue-service.md#searchp95slow) |
| `HighServerErrorRatio` | `order-service.md#highservererrorratio`, `catalogue-service.md#highservererrorratio` |
| `RasoiServiceDown` | [below](#rasoiservicedown) |

## RasoiServiceDown

**What it means:** Prometheus has not been able to scrape a service for a minute, although it
answered during the last hour. For order-service, customers cannot check out; for
catalogue-service, they cannot search or see prices.

**Look first:** the Prometheus Targets page (`up{job="rasoi-services"}`), then the pods:

```bash
kubectl get pods -l app=order-service
kubectl describe pod <pod> | grep -A3 'Last State'     # OOMKilled, exit code 137: lesson 12.3
kubectl logs <pod> --previous | tail -50
```

**Mitigate:** if one pod is down and the others serve, let the Deployment replace it. If every pod
restarts in a loop, roll back the last release (`kubectl rollout undo deployment/order-service`).
If the pods are `OOMKilled`, raise the memory limit for now and open a ticket to size the heap.

**Escalate:** the order-service on-call engineer, then the platform team if the node is the problem.

## Still to write

The readiness review asks for one runbook per service, in the same shape as the section above:
`order-service.md` with the sections `CheckoutP99Slow` and `HighServerErrorRatio`, and
`catalogue-service.md` with `SearchP95Slow` and `HighServerErrorRatio`.
