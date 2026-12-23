# Two-minute explanation: one `kubectl apply`, end to end

Record yourself (a phone voice memo is fine) explaining what happened to
`seat-search-trace`, using your own evidence files. Aim for two minutes; stop
at two and a half. Then play it back and tick each point you covered.

## Outline to speak from

1. **The request.** What kubectl sent (GET, then POST) and who the API server
   said you were. Evidence: `evidence/06-audit-trace.txt`, the audit event's
   `user` and `authorization.k8s.io/decision`.
2. **The gates.** Authentication, authorisation, mutating admission,
   validation, validating admission, and one thing admission added to your Pod
   that you did not write. Evidence: `evidence/01-before-binding.yaml`.
3. **The store.** The etcd key, who is allowed to read it, and how the Pod's
   `resourceVersion` relates to etcd's revision. Evidence:
   `evidence/05-etcd-keys.txt`.
4. **Held, then bound.** Why the Pod had no node (the scheduling gate), what
   changed when you removed it, and who wrote the Binding. Evidence:
   `evidence/02-after-binding.yaml`, the `Scheduled` event, the
   `pods/binding` audit line.
5. **Running.** Which component started the container, how (CRI, containerd),
   and how its status reached the API server. Evidence:
   `evidence/03-running.yaml`, `evidence/07-node-crictl.txt`, the
   `pods/status` audit lines.
6. **What would break.** One failure at any step and how you would notice it
   at 2 a.m.

## Self-check after playback

- [ ] I named all six API server stages in the right order.
- [ ] I pointed at a real line from my audit trace, not a memory of the lesson.
- [ ] I said who wrote the Binding (`system:kube-scheduler`) and who patched the status (`system:node:<node>`).
- [ ] I explained that `kubectl apply` returned before the Pod was scheduled or started.
- [ ] I described one failure and its symptom.
- [ ] I stayed within two and a half minutes.
