## Failback plan

Owner: the on-call engineer; the order team's lead approves step 4. Run it outside the evening rush (17:30 to 20:00,
when stores place most orders) and announce a change freeze first.

1. **Decide that Mumbai is healthy.** The AWS Health Dashboard shows the event as resolved, and for 30 minutes our own
   checks against ap-south-1 pass: a test write and read on `kl-orders`, `head-object` on the storefront bucket and the
   order API's health check. Know what failed before you move anything back.
2. **Bring the orders home.** Orders written in Hyderabad reach Mumbai by themselves once it is back, because the
   global table replicates both ways. Check that `ReplicationLatency` from ap-south-2 to ap-south-1 is back to about a
   second and that the newest orders written in Hyderabad can be read in Mumbai.
3. **Bring the storefront content home.** A change published while Hyderabad served exists only in
   `kl-storefront-dr-<suffix>`. Deploy the same build to the Mumbai bucket from the repository before Mumbai serves
   again. Without changes there is nothing to do: CloudFront asks Mumbai first on every request.
4. **Move the order traffic back.** Point the order API's failover record (or the clients' Region) at ap-south-1 and
   watch the API's 5xx count and p99 latency for 15 minutes. If either crosses its alarm threshold, point it back at
   ap-south-2 and stop the failback.
5. **Reconcile the lost orders.** Orders that Mumbai acknowledged but never replicated (the lost list above) reappear
   in Mumbai's table when it recovers. Compare them with the orders stores re-entered in Hyderabad, using the stores'
   receipts and each order's `Idempotency-Key`, and cancel duplicates before distributors pack them.
6. **Return Hyderabad to pilot light.** Keep the replicas and the origin group, and switch the recovery compute off
   again. Confirm that a new object written in Mumbai shows `REPLICA` in Hyderabad and that `ReplicationLatency`
   towards ap-south-2 is normal.
7. **Close the drill.** Record the times, the measured RTO and RPO and what went wrong in the runbook and as a new
   milestone of the Well-Architected review, and book the next drill.
