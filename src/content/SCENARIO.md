# SeatSaathi: the running scenario

Every example, lab, quiz and interview story uses this one fictional company so that examples build on each other. All names, data and incidents are invented. Never describe a real company's internal systems.

## The company

SeatSaathi is an intercity bus and event ticketing platform from Koramangala, Bengaluru, with operations teams in Hinjewadi (Pune) and Madhapur (Hyderabad). Festival-route seats and concert tickets open at **10:00 IST**, so traffic jumps about **20 times within a minute**. Money is in rupees (₹); payments go through a fictional UPI sandbox.

## People

| Person | Role | Typical line |
|---|---|---|
| Priya | Platform lead; owns the clusters and the production-readiness review | "Show me the evidence, then the fix." |
| Vikram | Java developer on `booking-api` and `seat-search` | Writes the Spring Boot code; learns Kubernetes alongside the learner |
| Neha | On-call engineer this quarter | Gets paged at 2 a.m.; wants runbooks that work |
| Kavya | Customer in Indiranagar, Bengaluru | Books BLR-PNQ festival seats |
| Arjun | Customer in Hinjewadi, Pune | Books PNQ-BLR return trips |
| Sana | Customer in Madhapur, Hyderabad | Books HYD-BLR and concert tickets |

The learner is the newest platform engineer on Priya's team.

## Data conventions

- Booking IDs: `SS-BLR-2027-000481` (city of the operator, year, six digits).
- Routes: `BLR-PNQ`, `PNQ-BLR`, `HYD-BLR`, `BLR-HYD`. Example travel date: `2027-03-14` (Holi weekend).
- Seat hold keys in Valkey: `hold:BLR-PNQ:2027-03-14:L12` with a 300-second TTL.
- Queue for tickets: Valkey list `tickets:pending`.
- Amounts: `₹1,249`. UPI sandbox host: `upi-sandbox.seatsaathi.test` (fictional; never resolves on the internet).

## Services

All application images live in the local registry that the kind setup script starts at `localhost:5001`. They are built from `labs/apps/` by `labs/apps/build-images.sh`, so no account or internet registry is needed. Use these exact names and tags.

| Service | What it does | Stack | Image | Ports |
|---|---|---|---|---|
| `seat-search` | Read-heavy seat availability API, cached in Valkey | Spring Boot 4.2, Java 25 | `localhost:5001/seatsaathi/seat-search:1.4.2` | 8080 app, 8081 actuator |
| `booking-api` | Creates bookings, holds seats in Valkey, stores bookings in PostgreSQL | Spring Boot 4.2, Java 25 | `localhost:5001/seatsaathi/booking-api:2.3.0` | 8080 app, 8081 actuator |
| `payment-adapter` | Calls the fictional UPI sandbox | Spring Boot 4.2, Java 25 | `localhost:5001/seatsaathi/payment-adapter:1.1.0` | 8080, 8081 |
| `ticket-pdf-worker` | Pops `tickets:pending`, renders ticket PDFs to a volume | Python 3.13 | `localhost:5001/seatsaathi/ticket-pdf-worker:0.9.1` | 9102 metrics |
| `notifier` | Sends booking SMS and email (fake senders) | Python 3.13 | `localhost:5001/seatsaathi/notifier:1.0.3` | 8080 |
| `nightly-settlement` | CronJob at 01:30 IST that settles the day's UPI payments | Python 3.13 | `localhost:5001/seatsaathi/settlement:1.2.0` | none |
| `web` | Static front end, proxies `/api/` | nginx (unprivileged) | `localhost:5001/seatsaathi/web:3.0.1` | 8080 |
| PostgreSQL | Bookings database | PostgreSQL 17 | `postgres:17.12` (later CloudNativePG) | 5432 |
| Valkey | Seat holds and cache | Valkey 9.2 | `valkey/valkey:9.2.2-alpine3.25` | 6379 |

Spring Boot health endpoints (actuator port 8081): `/actuator/health/liveness`, `/actuator/health/readiness`, `/actuator/health` and `/actuator/prometheus`. Application endpoints: `GET /api/seats?route=BLR-PNQ&date=2027-03-14`, `POST /api/bookings`, `GET /api/bookings/SS-BLR-2027-000481`.

Lab-only switches (environment variables, off by default): `SS_STARTUP_DELAY_SECONDS` (slow start), `SS_CHAOS_LEAK_MB_PER_MIN` (memory leak for OOM labs), `SS_IGNORE_SIGTERM=true` (worker ignores SIGTERM, for the Compose shutdown fault).

## Kubernetes conventions

- Clusters: `ss-local` (kind: `ss-local-control-plane`, `ss-local-worker`, `ss-local-worker2`; context `kind-ss-local`) and `ss-lab` (kubeadm on three Multipass VMs: `ss-cp1`, `ss-w1`, `ss-w2`).
- Namespaces: `seatsaathi-dev` and `seatsaathi-prod`; platform add-ons in their own namespaces (`envoy-gateway-system`, `cert-manager`, `external-secrets`, `cnpg-system`, `keda`, `kyverno`, `monitoring`).
- Labels on hand-written manifests:
  ```yaml
  labels:
    app.kubernetes.io/name: booking-api
    app.kubernetes.io/part-of: seatsaathi
    app.kubernetes.io/component: api        # api | worker | web | database | cache | job
    app.kubernetes.io/version: "2.3.0"
  ```
  Selectors use `app.kubernetes.io/name` (plus `app.kubernetes.io/instance` when there are several releases). Generator commands such as `kubectl create deployment` produce `app=<name>`; say so when you use them.
- Service ports: Service `port: 80` → container port named `http` (8080); actuator stays on 8081 and is never exposed outside the cluster.
- Hostnames for the Gateway: `seatsaathi.local`, `api.seatsaathi.local`; TLS from a lab-only private CA called `SeatSaathi Lab CA`.
- Node pools (simulated with labels and taints): `pool=general` and `pool=payments` with taint `dedicated=payments:NoSchedule`. Zones for spread labs: `topology.kubernetes.io/zone=ap-south-1a|1b|1c` set on kind nodes.
- PriorityClasses: `seatsaathi-critical` (booking path), `seatsaathi-batch` (PDF worker, settlement).
- ServiceAccounts: `booking-api`, `ci-deployer` (CI pipeline), on-call group `seatsaathi:oncall` (read-only).

## The story, module by module

| Module | Story beat |
|---|---|
| M1 | Priya asks the learner why `booking-api` died with exit code 137 on the old VM. The answer starts with Linux processes, namespaces and cgroups. |
| M2 | The `seat-search` image is 1.2 GB and takes 6 minutes to build. Vikram wants it fast and small. |
| M3 | SeatSaathi runs on one VM with Docker Compose. Three faults hide in the Compose file. |
| M4 | A database password is found in an image layer pushed to the registry; then the March 2026 Trivy compromise makes the team rethink its pipeline. |
| M5 | The first cluster, `ss-local`. The learner traces one `kubectl apply` through the control plane. |
| M6 | The Diwali-sale outage: no readiness probe and no graceful shutdown meant 502s during every deploy. |
| M7 | Moving the workloads to Deployments, a StatefulSet, a DaemonSet, an indexed Job and the `nightly-settlement` CronJob in IST. |
| M8 | "Connection refused but the Pods are Running": Services, EndpointSlices and DNS. |
| M9 | ingress-nginx is retired; the team moves to the Gateway API, adds TLS and locks down east-west traffic. |
| M10 | Secrets leave the Git repository; PostgreSQL moves to an operator; a password is rotated without downtime. |
| M11 | The 10:00 spike: placement, priority and autoscaling. |
| M12 | An over-privileged CI token could read every Secret in the cluster. |
| M13 | Raw YAML becomes a Helm 4 chart with Kustomize overlays. |
| M14 | Neha's on-call week: a break-fix marathon and a triage method. |
| M15 | The upgrade weekend on `ss-lab`: kubeadm, etcd backups, certificates, and the capstone review. |

## Tone

Write like a senior colleague in a production-readiness review: exact about commands and fields, honest about trade-offs, always tied to what breaks at 2 a.m. British/Indian English spelling in prose (behaviour, optimise, practise as a verb, licence as a noun). Keep code identifiers as they are (`color`, `initialize`).
