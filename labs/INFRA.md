# Lab infrastructure contract

Every lab uses these shared scripts and names, so labs stay short and consistent. The infra/apps author implements them; lab authors call them exactly as written here. All scripts are bash, `set -euo pipefail`, idempotent, and print what they do.

## `labs/infra/`

| File | What it does |
|---|---|
| `versions.env` | Pinned versions, sourced by every script: `KIND_VERSION=v0.33.0`, `KIND_NODE_IMAGE=kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5`, `KUBECTL_VERSION=v1.37.4`, `HELM_VERSION=v4.3.3`, `KUSTOMIZE_VERSION=v5.8.3`, `KUBECONFORM_VERSION=v0.8.0`, `K6_VERSION=v2.4.0`, `HEY_VERSION=v0.1.5`, `TRIVY_VERSION=0.77.0`, `SYFT_VERSION=1.58.0`, `GRYPE_VERSION=0.124.0`, `COSIGN_VERSION=3.1.7`, `HADOLINT_VERSION=2.17.0`, `GATEWAY_API_VERSION=v1.7.1`, `ENVOY_GATEWAY_VERSION=v1.10.1`, `CERT_MANAGER_VERSION=v1.22.0`, `CALICO_VERSION=v3.33.1`, `CILIUM_VERSION=1.20.6`, `METRICS_SERVER_VERSION=v0.9.2`, `KEDA_VERSION=2.21.2`, `VPA_VERSION=1.8.1`, `ESO_VERSION=3.0.0`, `OPENBAO_VERSION=2.7.4`, `CNPG_VERSION=1.31.0`, `KYVERNO_VERSION=1.20.0`, `HEADLAMP_VERSION=0.47.0`, `KPS_CHART_VERSION=96.9.4`, `INGRESS2GATEWAY_VERSION=v1.2.0`, `KARPENTER_VERSION=1.15.3`, `REGISTRY_IMAGE=registry:3.1.5`, `CSI_HOSTPATH_VERSION=v1.19.0`, `SNAPSHOTTER_VERSION=v8.7.1`, `POSTGRES_IMAGE=postgres:17.12`, `VALKEY_IMAGE=valkey/valkey:9.2.2-alpine3.25` |
| `lib.sh` | Helpers for verify scripts: `pass "msg"`, `fail "msg"` (records a failure, keeps going), `check "msg" cmd…` (pass if the command succeeds), `need cmd…` (exit with a clear message if a tool is missing), `wait_for "msg" timeout_s cmd…`, `summary` (prints `PASS` or `FAIL` and exits 0/1), `ns_exists`, `kctx` (prints the current kubectl context). |
| `install-tools.sh [tool…]` | Installs pinned CLIs into `~/.local/bin` with SHA-256 (and, for Trivy and cosign, signature) verification. Tools: kubectl, kind, helm, kustomize, kubeconform, k6, hey, trivy, syft, grype, cosign, hadolint. |
| `kind-ss-local.yaml` | Default kind config: cluster `ss-local`, one control plane and two workers, `kubeProxyMode: nftables`, containerd registry config path, zone labels `ap-south-1a/b/c` on the nodes, `extraPortMappings` 30080→30080 and 30443→30443 on the control plane. |
| `kind-up.sh [--config FILE] [--name NAME] [--no-registry] [--metrics-server]` | Starts the local registry (`kind-registry` on `localhost:5001`) unless `--no-registry`, creates the kind cluster from the config (default `kind-ss-local.yaml`, default name `ss-local`), connects the registry to the `kind` network, writes the containerd `hosts.toml` on each node, applies the `local-registry-hosting` ConfigMap, optionally installs metrics-server, and waits for all nodes to be Ready. Safe to re-run. |
| `kind-down.sh [--name NAME] [--registry]` | Deletes the cluster; `--registry` also removes the registry container. |
| `reset-cluster.sh` | Deletes every non-system namespace and the workloads in `default` (used by CI between examples). |
| `reset-docker.sh` | Removes all containers, unused networks and volumes, but keeps images (used by CI between examples). |
| `peak-mem.sh -- CMD…` | Runs the command while sampling `docker stats`; prints `PEAK_MEMORY_MB=<n>` for the summed memory of all containers. |
| `ci-kubeadm-up.sh` | CI only (Ubuntu runner, root): resets and creates a single-node kubeadm cluster on Kubernetes 1.37.4 with containerd 2.x and Calico, untainted so Pods run. |
| `verify.ps1` | Windows wrapper: run from a lab folder in PowerShell to execute that folder's `verify.sh` inside WSL (`wsl.exe -e bash -lc …`), passing through the exit code. Each lab's own `verify.ps1` calls it. |

## `labs/apps/`

| Path | Contents |
|---|---|
| `seat-search/` | Spring Boot 4.2 on Java 25 (Maven): `GET /api/seats?route=&date=`, Actuator on 8081 with liveness/readiness groups, optional Valkey cache, lab switches from SCENARIO.md. Dockerfiles: `Dockerfile` (hardened, the default), `Dockerfile.naive`, `Dockerfile.multistage`. |
| `booking-api/` | Spring Boot 4.2: `POST /api/bookings`, `GET /api/bookings/{id}`, PostgreSQL via JDBC with schema migration, Valkey seat holds, graceful shutdown, lab switches (slow start, memory leak). |
| `payment-adapter/` | Spring Boot 4.2 calling the fictional UPI sandbox (a stub inside the lab). |
| `ticket-pdf-worker/`, `notifier/`, `settlement/` | Python 3.13 services from SCENARIO.md, each with a Dockerfile. `ticket-pdf-worker` honours `SS_IGNORE_SIGTERM`. |
| `web/` | Static front end on `nginxinc/nginx-unprivileged`, proxying `/api/` to the services. |
| `compose.yaml` | The baseline Compose stack (core and obs profiles), used by M3 and P1. |
| `build-images.sh [--no-push] [SERVICE…]` | Builds every image with BuildKit (cache mounts for Maven) and tags it `localhost:5001/seatsaathi/<service>:<version>` from SCENARIO.md; pushes to the local registry unless `--no-push`. |
| `k6/` | Load scripts: `booking-steady.js`, `ten-am-spike.js` (the 10:00 IST spike), `zero-downtime.js` (fails on any non-2xx). |

## Lab folder rules

`labs/mNN-short-name/` contains `README.md`, `starter/`, `solution/`, `verify.sh`, `verify.ps1`, `expected-output.txt`, `cleanup.sh`, and `kind-config.yaml` for kind labs (it may just add to `../infra/kind-ss-local.yaml`). Scripts find the shared files relative to themselves:

```bash
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$here/../infra/lib.sh"
"$here/../infra/kind-up.sh" --config "$here/kind-config.yaml"
```

`verify.sh` checks the learner's work (the solution must pass it; CI runs `solution` + `verify.sh` for every lab), prints `PASS: …`/`FAIL: …` per check, ends with `summary`. `cleanup.sh` removes everything the lab created (cluster, containers, files) and says so. Break-fix labs add `break.sh` and a sealed `answers.md` plus `unseal.sh`.
