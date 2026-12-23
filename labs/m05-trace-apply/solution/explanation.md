# Model two-minute explanation (about 300 words)

Read this only after recording your own. Yours should sound like you and point
at your own evidence; node names, times and resource versions will differ.

---

"I applied one Pod, `seat-search-trace`, to ss-local and followed it all the
way to a running container.

kubectl first sent a GET, which returned 404, so it knew the Pod was new, then a
POST to the Pods endpoint. In the audit log that POST shows my user,
`kubernetes-admin` in the `kubeadm:cluster-admins` group, so authentication
worked from my client certificate. The authorisation annotation says RBAC
allowed it through the cluster-admin binding. Mutating admission then added
things I never wrote: the default ServiceAccount, a projected token volume and
two tolerations for not-ready and unreachable nodes. Validation passed, Pod
Security recorded the `privileged` level for this namespace, and the API server
wrote the object to etcd. The response was 201 Created.

I found the key `/registry/pods/seatsaathi-dev/seat-search-trace` with etcdctl
inside the control-plane node, using kubeadm's etcd client certificate. Only
the API server is supposed to hold that certificate. The Pod's resourceVersion
matched the key's modification revision in etcd.

At that point the Pod had no node, because I added a scheduling gate. Its
status said PodScheduled false, reason SchedulingGated, and there was no
scheduling event. When I patched the gate away, the scheduler, which was
watching, chose ss-local-worker and posted a Binding: the audit log shows
`system:kube-scheduler` creating `pods/binding`, and the events show
`Scheduled`.

The kubelet on that node was watching for Pods bound to it. It pulled the image
from the local registry, asked containerd through the CRI to create the sandbox
and the container, and patched the Pod status as `system:node:ss-local-worker`.
crictl on the node shows the sandbox and the running container.

The important point is that kubectl apply returned 201 long before anything
ran. If the scheduler had been down, the Pod would have sat in Pending with no
event at all, which is what I would look for first at 2 a.m."
