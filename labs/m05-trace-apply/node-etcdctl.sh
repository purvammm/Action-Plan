#!/usr/bin/env bash
# Run etcdctl inside the etcd container on the control-plane node, with the
# client certificate kubeadm created in /etc/kubernetes/pki/etcd. It goes through
# the node's container runtime (crictl), so it works even when the API server is down.
#   ./node-etcdctl.sh get /registry/pods --prefix --keys-only
#   ./node-etcdctl.sh endpoint status -w table
# Set NODE to use another control-plane node (default: ss-local-control-plane).
set -euo pipefail
node="${NODE:-ss-local-control-plane}"
# The quoted script runs in the node's shell; "$@" there are this script's arguments.
exec docker exec "$node" sh -c '
  id="$(crictl ps --name "^etcd$" -q | head -n 1)"
  if [ -z "$id" ]; then echo "no running etcd container on this node" >&2; exit 1; fi
  exec crictl exec "$id" etcdctl \
    --endpoints=https://127.0.0.1:2379 \
    --cacert=/etc/kubernetes/pki/etcd/ca.crt \
    --cert=/etc/kubernetes/pki/etcd/server.crt \
    --key=/etc/kubernetes/pki/etcd/server.key \
    "$@"' sh "$@"
