# Lab 05 · Trace one kubectl apply

Module M5 · Kubernetes architecture, the API and kubectl · about 60 minutes · feeds portfolio project P2

## Goal

Build `ss-local`, SeatSaathi's first cluster, from a config file with API server
auditing switched on. Then follow one `seat-search` Pod from your `kubectl apply`
through the audit log, etcd, the scheduler and the kubelet to a running
container. A scheduling gate holds the Pod unbound so you can catch it before
the scheduler acts. You finish by explaining the whole path aloud in two
minutes, the way Priya will ask you to in a production-readiness review.

## Done when

- a three-node kind cluster `ss-local` runs from `kind-config.yaml`, with the
  audit policy mounted through `extraMounts` and the API server's audit flags
  set through `kubeadmConfigPatches`;
- the audit log shows your `create` (201), `system:kube-scheduler` creating
  `pods/binding`, and a `system:node:…` user patching `pods/status` for
  `seat-search-trace`;
- `etcdctl get /registry/pods --prefix --keys-only`, run inside the
  control-plane node with kubeadm's etcd certificates, lists the Pod's key;
- you saved the Pod before binding (scheduling gate, no `nodeName`, phase
  `Pending`), after binding (`nodeName` set) and once running, plus its events;
- `./verify.sh` ends with `PASS`;
- you recorded a two-minute spoken explanation and ticked its self-check list
  (self-checked).

Peak memory: about 3 GB (estimate; CI measures it): three kind nodes and the
seat-search JVM, plus BuildKit and Maven while the image builds.

## What is in this folder

| Path | Purpose |
|---|---|
| `kind-config.yaml` | The default `ss-local` cluster plus auditing on the control-plane node |
| `audit/audit-policy.yaml` | Which requests the API server logs, and at which level |
| `start-cluster.sh` | Creates the cluster through `../infra/kind-up.sh`, with an absolute path for the audit mount |
| `node-etcdctl.sh` | Runs `etcdctl` inside the etcd container on the control-plane node |
| `starter/` | The Pod manifest without its scheduling gate, and the outline for your spoken explanation |
| `solution/` | The gated manifest, `run.sh` (every step in one go) and a model explanation |
| `verify.sh`, `verify.ps1` | Checks the cluster, the audit trail, etcd, the Pod and your evidence |
| `expected-output.txt` | What a passing `verify.sh` prints |
| `cleanup.sh` | Deletes the cluster (keeps the registry and `evidence/` unless asked) |

## Setup

- Docker Engine running in WSL 2 (or on Linux or macOS) with about 3 GB to
  spare inside your WSL memory cap (lesson 5.3).
- kubectl and kind from the course's pinned installer, plus jq:

  ```bash
  cd labs/m05-trace-apply
  ../infra/install-tools.sh kubectl kind
  sudo apt-get install -y jq        # Ubuntu on WSL 2; use your package manager elsewhere
  ```

- The installer gives you kubectl 1.37.4 to match the 1.37 cluster. If you
  created a `kubectl.config.k8s.io/v1` kuberc in lesson 5.5, run
  `export KUBERC=off` in this terminal first: kubectl 1.37 cannot read a v1 file
  and warns on every command (the lab's scripts set `KUBERC=off` themselves).
- Run every command from `labs/m05-trace-apply`. Your evidence goes into
  `evidence/`, which you create in step 4.

## Steps

### 1. Read the config, then create ss-local

`kind-config.yaml` is the course's default `ss-local` (one control plane, two
workers, nftables, zone labels, NodePort mappings) with two additions on the
control-plane node: an `extraMounts` entry that puts `./audit` at
`/etc/kubernetes/audit` on the node, and a `kubeadmConfigPatches` entry that
adds the API server's `--audit-policy-file` and `--audit-log-path` flags plus
two `extraVolumes`, so the API server's static Pod can read the policy and write
the log. kind 0.33 generates kubeadm `v1beta4` for Kubernetes 1.36 and later,
where `extraArgs` is a list of `name`/`value` pairs.

`audit/audit-policy.yaml` is read from the top, and the first matching rule
wins: writes to Pods in `seatsaathi-dev` are logged with request and response
bodies, reads of them as metadata, health checks, Leases and Events not at all,
and every other write as metadata only.

```bash
./start-cluster.sh
```

The script copies the config with an absolute path for `./audit` (kind resolves
relative mount paths from your current directory), calls `../infra/kind-up.sh`,
waits until the audit log exists and prints the audit flags from the API
server's static Pod manifest, then the three nodes.

### 2. Build and push the seat-search image

```bash
../apps/build-images.sh seat-search
curl -s http://localhost:5001/v2/seatsaathi/seat-search/tags/list
# {"name":"seatsaathi/seat-search","tags":["1.4.2"]}
```

With a warm cache from M2 to M4 this takes seconds; a first Maven build
downloads dependencies and takes a few minutes.

### 3. Meet the control plane as Pods and Leases

```bash
docker exec ss-local-control-plane ls /etc/kubernetes/manifests
kubectl get pods -n kube-system -o wide --field-selector spec.nodeName=ss-local-control-plane
kubectl get lease kube-scheduler -n kube-system -o jsonpath='{.spec.holderIdentity}{"\n"}'
```

The four manifest files are static Pods that the kubelet runs on its own; the
API shows them as mirror Pods ending in `-ss-local-control-plane`. The Lease
names the scheduler instance that currently leads.

### 4. Hold the Pod before binding

```bash
mkdir -p evidence
cp starter/seat-search-trace.yaml seat-search-trace.yaml
# edit seat-search-trace.yaml and add, under spec:
#   schedulingGates:
#     - name: seatsaathi.dev/trace
kubectl create namespace seatsaathi-dev
kubectl apply -f seat-search-trace.yaml
kubectl get pod seat-search-trace -n seatsaathi-dev -o wide      # STATUS SchedulingGated
kubectl get pod seat-search-trace -n seatsaathi-dev -o yaml > evidence/01-before-binding.yaml
```

The saved object has no `spec.nodeName`, phase `Pending`, and a `PodScheduled`
condition that is `False` with reason `SchedulingGated`. Find what admission
added that you did not write: `serviceAccountName`, a `kube-api-access-…`
volume and two tolerations.

### 5. Find the Pod in etcd from inside the control-plane node

```bash
./node-etcdctl.sh get /registry/pods --prefix --keys-only | grep -v '^$' | tee evidence/05-etcd-keys.txt
./node-etcdctl.sh endpoint status -w table
```

The helper runs this inside the node, through the container runtime, with the
client certificate kubeadm created:

```bash
docker exec ss-local-control-plane sh -c 'crictl exec "$(crictl ps --name "^etcd$" -q)" etcdctl \
  --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key \
  get /registry/pods --prefix --keys-only'
```

The Pod already has a key although no node has seen it. Anyone holding these
certificates reads every object, Secrets included, without RBAC or audit.

### 6. Read your request in the audit log

```bash
docker exec ss-local-control-plane cat /var/log/kubernetes/audit/kube-apiserver-audit.log \
  | jq -c 'select(.objectRef.name == "seat-search-trace") | {user: .user.username, verb, uri: .requestURI, code: .responseStatus.code}'
docker exec ss-local-control-plane cat /var/log/kubernetes/audit/kube-apiserver-audit.log \
  | jq 'select(.objectRef.name == "seat-search-trace" and .verb == "create") | {user, annotations}'
```

`user` is the result of authentication (`kubernetes-admin` in
`kubeadm:cluster-admins`), `authorization.k8s.io/decision` and `reason` are
RBAC, `pod-security.kubernetes.io/enforce-policy` is admission, and `201` means
the object reached etcd. The GET with 404 before it is how client-side
`kubectl apply` finds out that the Pod is new. (A server-side apply skips the
GET and shows up as a `patch` that returns 201.)

### 7. Remove the gate and watch the scheduler bind it

```bash
kubectl patch pod seat-search-trace -n seatsaathi-dev --type=json \
  -p='[{"op":"remove","path":"/spec/schedulingGates"}]'
kubectl wait pod/seat-search-trace -n seatsaathi-dev --for=condition=PodScheduled --timeout=60s
kubectl get pod seat-search-trace -n seatsaathi-dev -o yaml > evidence/02-after-binding.yaml
kubectl events -n seatsaathi-dev --for pod/seat-search-trace
```

Gates can only be removed, never added after creation. The saved file now has
`spec.nodeName`, and the `Scheduled` event names the node.

### 8. Follow the kubelet to a running container

```bash
kubectl wait pod/seat-search-trace -n seatsaathi-dev --for=jsonpath='{.status.phase}'=Running --timeout=180s
kubectl get pod seat-search-trace -n seatsaathi-dev -o yaml > evidence/03-running.yaml
kubectl events -n seatsaathi-dev --for pod/seat-search-trace | tee evidence/04-events.txt
NODE=$(kubectl get pod seat-search-trace -n seatsaathi-dev -o jsonpath='{.spec.nodeName}')
{ docker exec "$NODE" crictl pods --name seat-search-trace; docker exec "$NODE" crictl ps --name seat-search; } | tee evidence/07-node-crictl.txt
docker exec "$NODE" journalctl -u kubelet --no-pager --since "-15min" | grep -F seat-search-trace | tail -n 5
```

After `Scheduled`, the events come from the kubelet: `Pulling`, `Pulled`,
`Created` ("Container created") and `Started` ("Container started"). crictl
shows the sandbox and the container as containerd sees them. The kubelet's own
log says little about a healthy Pod, so an empty result there is normal.

### 9. Save the whole trail and match it with etcd

```bash
docker exec ss-local-control-plane cat /var/log/kubernetes/audit/kube-apiserver-audit.log \
  | jq -c 'select(.objectRef.namespace == "seatsaathi-dev" and .objectRef.name == "seat-search-trace")
      | {time: .stageTimestamp, user: .user.username, verb,
         resource: (.objectRef.resource + (if .objectRef.subresource then "/" + .objectRef.subresource else "" end)),
         code: .responseStatus.code}' | tee evidence/06-audit-trace.txt
kubectl get pod seat-search-trace -n seatsaathi-dev -o jsonpath='{.metadata.resourceVersion}{"\n"}'
./node-etcdctl.sh get /registry/pods/seatsaathi-dev/seat-search-trace -w json | jq '.kvs[0] | {create_revision, mod_revision, version}'
```

Read the trail from the top: your GET and create, your gate-removing patch,
`system:kube-scheduler` creating `pods/binding`, then `system:node:…` patching
`pods/status` as the container starts. The Pod's `resourceVersion` equals the
key's `mod_revision`; if they differ, something wrote to the Pod in between, so
run both again.

### 10. Explain it aloud in two minutes, then verify

Record a two-minute explanation on your phone using
`starter/explanation-outline.md` and your evidence files: the request, the six
API server stages, the etcd key, the gate and the Binding, the kubelet and the
CRI, and one failure you would recognise at 2 a.m. Play it back and tick the
self-check list. A model answer is in `solution/explanation.md`; read it only
after recording yours.

```bash
./verify.sh
```

`solution/run.sh` performs steps 1 to 9 in one go if you want to compare your
evidence with a reference run. CI runs `solution/run.sh` and then `verify.sh`.

## Verify

`./verify.sh` (or `.\verify.ps1` from PowerShell, which runs it inside WSL)
prints one `PASS:` or `FAIL:` line per check and ends with `PASS` or `FAIL`.
`expected-output.txt` shows a passing run; the node name and the Pod's uid
differ on your machine. The spoken explanation is self-checked and not tested
by the script.

## If something goes wrong

| Symptom | Cause | Fix |
|---|---|---|
| `./start-cluster.sh` sits at "Starting control-plane" and fails, or the audit log never appears | The API server cannot start with the audit flags: the policy is missing at `/etc/kubernetes/audit` on the node, or an edit broke its YAML, so the kube-apiserver static Pod keeps crashing | Read its error with `docker exec ss-local-control-plane sh -c 'crictl logs $(crictl ps -a --name kube-apiserver -q \| head -n 1)'`, fix `audit/audit-policy.yaml`, then `./cleanup.sh` and `./start-cluster.sh` (the policy is read only at start-up) |
| After removing the gate the Pod shows `ErrImagePull` or `ImagePullBackOff` | The image is not in the local registry, or the registry is not connected to the kind network | Run `../apps/build-images.sh seat-search`, check the registry with `curl -s http://localhost:5001/v2/seatsaathi/seat-search/tags/list`, re-run `./start-cluster.sh` to redo the registry wiring, and read `kubectl describe pod seat-search-trace -n seatsaathi-dev`; the kubelet retries by itself |
| Re-applying the gated manifest fails with `spec.schedulingGates[0].name: Forbidden: only deletion is allowed`, or `verify.sh` says the before and after files come from different Pods | A Pod from an earlier attempt still exists; gates can be added only at creation, and evidence from two Pods has two uids | `kubectl delete pod seat-search-trace -n seatsaathi-dev`, then redo steps 4 to 9 in one sitting |

## Clean-up

```bash
./cleanup.sh                          # deletes the ss-local cluster; keeps the registry and evidence/
./cleanup.sh --registry --evidence    # also removes the kind-registry container and your evidence folder
```

Everything ran locally, so there is no cloud cost; deleting the cluster returns
about 2 to 3 GB to WSL. Keep `evidence/` and your recording for the P2 portfolio
write-up.

## Reflection

Which single control-plane component, if it stopped, would leave
`seat-search-trace` Pending with no event at all, and which of today's evidence
files would prove it?
