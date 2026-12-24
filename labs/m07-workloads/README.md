# Lab 07 · SeatSaathi's workloads on kind

Module M7 · Workload controllers · about 60 minutes · feeds portfolio project P2

## Goal

Move every SeatSaathi workload on `ss-local` to the controller that fits it:
PostgreSQL as a StatefulSet with its own volume; Valkey, `booking-api` and
`seat-search` as Deployments with safe rollout settings and
PodDisruptionBudgets; a log agent on every node as a DaemonSet; the
Holi-weekend ticket PDFs as an indexed Job; and `nightly-settlement` as a
CronJob at 01:30 IST. Then ship a release whose readiness probe never passes,
watch the rollout stall at its progress deadline, and roll it back while k6
sends traffic, without a single failed request.

## Done when

- `postgres` runs as a StatefulSet behind a headless Service, its claim
  `data-postgres-0` comes from a volumeClaimTemplate on the `standard`
  StorageClass, and the retention policy is set in your manifest;
- `booking-api` (2 replicas) and `seat-search` (3 replicas) are Deployments with
  `maxSurge: 1` and `maxUnavailable: 0`, each with a PDB of `maxUnavailable: 1`
  and `unhealthyPodEvictionPolicy: AlwaysAllow`, and `seat-search` answers on
  `127.0.0.1:30080`;
- `node-log-agent` runs on all three nodes, the control plane included, and
  reports SeatSaathi container logs;
- the indexed Job `holi-tickets` completed indexes 0 to 3, with a pod failure
  policy for exit code 42;
- `nightly-settlement` is scheduled `30 1 * * *` in `Asia/Kolkata` with
  `Forbid`, a starting deadline and an active deadline, and `verify.sh`'s probe
  shows the cluster firing IST schedules at IST wall-clock time;
- release r2 stalled with "exceeded its progress deadline", was rolled back with
  `kubectl rollout undo` inside a k6 `zero-downtime.js` run, and k6 finished
  with exit code 0;
- `./verify.sh` ends with `PASS`.

Peak memory: about 3.5 GB (estimate; CI measures it): three kind nodes, five
JVMs (three seat-search and two booking-api Pods), PostgreSQL, Valkey and k6.

## What is in this folder

| Path | Purpose |
|---|---|
| `kind-config.yaml` | The course's default `ss-local` cluster (unchanged) |
| `starter/` | One manifest per workload; numbered comments mark the lesson fields you add. Also `render_batch.py`, the ticket renderer |
| `releases/seat-search-r2.yaml` | The broken release r2: its readiness probe points at a path Spring Boot does not serve |
| `load.sh` | Runs `../apps/k6/zero-downtime.js` in the background and keeps its result in `evidence/` |
| `solution/` | The finished manifests and `run.sh`, which performs every step |
| `verify.sh`, `verify.ps1` | Checks the workloads, the rollback evidence and the CronJob's time zone |
| `expected-output.txt` | What a passing `verify.sh` prints |
| `cleanup.sh` | Stops k6 and deletes the cluster and `work/` (keeps the registry and `evidence/` unless asked) |

## Setup

- Docker Engine in WSL 2 (or on Linux or macOS) with about 3.5 GB to spare
  inside your WSL memory cap (lesson 5.3), and `jq`, `curl` and `python3`
  (3.9 or newer).
- kubectl, kind and k6 from the course's pinned, checksum-verified installer:

  ```bash
  cd labs/m07-workloads
  ../infra/install-tools.sh kubectl kind k6
  ```

- `load.sh` runs `../apps/k6/zero-downtime.js` with
  `BASE_URL=http://127.0.0.1:30080` (seat-search's NodePort, which kind
  publishes on your machine) and `DURATION`. Set `SS_TARGET_URL` to aim it
  elsewhere.

## Steps

### 1. Start ss-local, build the images and copy the starter

```bash
../infra/kind-up.sh --config kind-config.yaml
../apps/build-images.sh seat-search booking-api ticket-pdf-worker settlement
cp -r starter work
kubectl get nodes
```

### 2. Run PostgreSQL as a StatefulSet

In `work/10-postgres.yaml`, add a volumeClaimTemplate named `data`
(ReadWriteOnce, `storageClassName: standard`, 2Gi) and a
`persistentVolumeClaimRetentionPolicy` that keeps the claim when the
StatefulSet is deleted or scaled down (lesson 7.4).

```bash
kubectl apply -f work/00-namespaces.yaml
kubectl create secret generic postgres-credentials -n seatsaathi-prod \
  --from-literal=username=seatsaathi \
  --from-literal=password="$(head -c 48 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 24)"
kubectl apply -f work/10-postgres.yaml
kubectl rollout status statefulset/postgres -n seatsaathi-prod --timeout=300s
kubectl get pods,pvc -n seatsaathi-prod
kubectl exec -n seatsaathi-prod postgres-0 -- sh -c 'pg_isready -h 127.0.0.1 -U "$POSTGRES_USER" -d seatsaathi'
```

### 3. Deploy Valkey, booking-api and seat-search with budgets

In `work/30-booking-api.yaml` and `work/40-seat-search.yaml`, add the rollout
settings (`revisionHistoryLimit: 5`, `minReadySeconds: 10`, the progress
deadline given in the comment, `maxSurge: 1`, `maxUnavailable: 0`) and a
PodDisruptionBudget with `maxUnavailable: 1` and
`unhealthyPodEvictionPolicy: AlwaysAllow` (lessons 7.1 and 7.3).

```bash
kubectl apply -f work/20-valkey.yaml -f work/30-booking-api.yaml -f work/40-seat-search.yaml
for d in valkey booking-api seat-search; do kubectl rollout status deployment/$d -n seatsaathi-prod --timeout=420s; done
kubectl get deployments,pdb -n seatsaathi-prod
curl -s 'http://127.0.0.1:30080/api/seats?route=BLR-PNQ&date=2027-03-14' | head -c 200; echo
```

### 4. Put the log agent on every node

In `work/50-node-log-agent.yaml`, add an update strategy that starts the new
agent before removing the old one, and the toleration for
`node-role.kubernetes.io/control-plane:NoSchedule` (lesson 7.5).

```bash
kubectl apply -f work/50-node-log-agent.yaml
kubectl rollout status daemonset/node-log-agent -n monitoring --timeout=180s
kubectl get pods -n monitoring -o wide
kubectl logs -n monitoring -l app.kubernetes.io/name=node-log-agent --prefix --tail=3
```

### 5. Render the Holi tickets with an indexed Job

In `work/60-holi-tickets.yaml`, make the Job indexed with 4 completions and
parallelism 2, give each index 2 retries and fail the Job on a second failed
index, add a 30-minute active deadline and a 24-hour TTL, and add the pod
failure policy described in the comment (lesson 7.6).

```bash
kubectl create configmap holi-ticket-renderer -n seatsaathi-prod --from-file=render_batch.py=work/render_batch.py
kubectl apply -f work/60-holi-tickets.yaml
kubectl wait --for=condition=Complete job/holi-tickets -n seatsaathi-prod --timeout=300s
kubectl get pods -n seatsaathi-prod -l batch.kubernetes.io/job-name=holi-tickets -L batch.kubernetes.io/job-completion-index
kubectl logs -n seatsaathi-prod -l batch.kubernetes.io/job-name=holi-tickets --prefix
```

A Job's Pod template cannot be changed: to fix it, delete the Job and apply again.

### 6. Schedule nightly-settlement in IST and test its template

In `work/70-nightly-settlement.yaml`, add `timeZone: Asia/Kolkata`,
`concurrencyPolicy: Forbid`, a 30-minute `startingDeadlineSeconds`, history
limits of 3 and 3, and a one-hour `activeDeadlineSeconds` in the Job template.

```bash
kubectl apply -f work/70-nightly-settlement.yaml
kubectl get cronjob nightly-settlement -n seatsaathi-prod
kubectl create job settlement-test --from=cronjob/nightly-settlement -n seatsaathi-prod
kubectl get job settlement-test -n seatsaathi-prod
```

### 7. Start the load, then ship the broken release

```bash
./load.sh start 4m
kubectl apply -f releases/seat-search-r2.yaml
kubectl rollout status deployment/seat-search -n seatsaathi-prod --timeout=240s 2>&1 | tee evidence/stalled-rollout.txt
```

Expect `error: deployment "seat-search" exceeded its progress deadline` after
about two minutes.

### 8. Diagnose the stall

```bash
kubectl get rs,pods -n seatsaathi-prod -l app.kubernetes.io/name=seat-search
kubectl get deployment seat-search -n seatsaathi-prod -o jsonpath='{range .status.conditions[*]}{.type}={.status} ({.reason}){"\n"}{end}'
kubectl events -n seatsaathi-prod --types=Warning | grep 'Readiness probe failed' | tail -n 3
kubectl rollout history deployment/seat-search -n seatsaathi-prod
```

### 9. Roll back under load, then make the manifests agree

```bash
kubectl rollout undo deployment/seat-search -n seatsaathi-prod && date -u +%s > evidence/rollback-at
kubectl rollout status deployment/seat-search -n seatsaathi-prod --timeout=180s
kubectl apply -f work/40-seat-search.yaml
kubectl rollout history deployment/seat-search -n seatsaathi-prod
./load.sh wait
```

### 10. Verify

```bash
./verify.sh
```

It takes about two minutes, most of it waiting for a probe CronJob to fire at
the next IST minute. `solution/run.sh` performs steps 1 to 9 with the reference
manifests.

## When it goes wrong

| Symptom | Likely cause | Fix |
|---|---|---|
| `postgres-0` stays `Pending` and `data-postgres-0` is `Pending` | The volumeClaimTemplate names a StorageClass that does not exist (kind's is `standard`), or is missing | `kubectl describe pvc data-postgres-0 -n seatsaathi-prod`; fix the file, delete the StatefulSet and the empty claim, apply again |
| `booking-api` logs `password authentication failed` | The Secret was re-created after PostgreSQL initialised its data directory | In this lab: delete the StatefulSet and the claim so PostgreSQL initialises again, then `kubectl rollout restart deployment/booking-api -n seatsaathi-prod` |
| `./load.sh` cannot reach `127.0.0.1:30080`, or k6 exits non-zero | Port 30080 is taken or the Service lost `nodePort: 30080`; or a serving Pod was removed (`maxUnavailable` above 0, no `preStop`) | `curl -v` the URL and `kubectl get service seat-search -n seatsaathi-prod`; read `evidence/k6-rollback.txt`, fix, repeat steps 7 to 9 |

## Cleanup

```bash
./cleanup.sh                          # stops k6, deletes ss-local (and PostgreSQL's data) and work/
./cleanup.sh --registry --evidence    # also removes the kind-registry container and evidence/
```

Everything runs locally, so there is no cloud cost. Keep `evidence/` for the P2
write-up.

## Notes for maintainers

- Images and tags are those in `src/content/SCENARIO.md`, built by
  `labs/apps/build-images.sh`; `busybox:1.37`, `postgres:17.12` and
  `valkey/valkey:9.2.2-alpine3.25` come from Docker Hub.
- `booking-api` is configured with Spring Boot's standard
  `SPRING_DATASOURCE_*` and `SPRING_DATA_REDIS_*` variables (as in lab03), and
  `nightly-settlement` with libpq's `PG*` variables.
- `load.sh` passes `BASE_URL` and `DURATION` to `zero-downtime.js`.
