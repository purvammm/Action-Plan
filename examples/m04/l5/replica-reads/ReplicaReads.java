import java.util.*;

/**
 * Simulated: replication-lag anomalies and four ways to route reads. Time is in milliseconds and the
 * random numbers come from a fixed seed, so every run prints the same table.
 *
 *   java ReplicaReads.java
 */
public class ReplicaReads {
    static final int USERS = 2_000, DAY = 60_000;            // one simulated minute of the sale
    static final int[] MY_ORDERS = {100, 400, 1_000, 2_000, 3_000};   // "My orders" opened this long after the write
    static final int BROWSE = 16;                              // other reads per user, at random times
    static final int WAIT_CAP = 200;                           // longest a replica may make a read wait

    /** Replica 2 stops applying WAL for 2.5 s every 20 s (a long report query holds replay back). */
    static long visibleAt(int replica, long writeAt, long lag) {
        long t = writeAt + lag;
        if (replica == 2) {
            long phase = t % 20_000;
            if (phase >= 10_000 && phase < 12_500) t += 12_500 - phase;   // applied when the stall ends
        }
        return t;
    }

    /** One user's order: when it was written, each replica's lag, and the user's later reads. */
    record Write(int user, long at, long[] lag, int[] browseAt, int[] replicaPick) {}

    public static void main(String[] args) {
        var rnd = new Random(42);
        List<Write> writes = new ArrayList<>();
        for (int u = 0; u < USERS; u++) {
            long[] lag = {0, 5 + rnd.nextInt(21), 5 + rnd.nextInt(21)};   // ms, per replica
            int[] browse = new int[BROWSE], pick = new int[MY_ORDERS.length];
            for (int i = 0; i < BROWSE; i++) browse[i] = rnd.nextInt(DAY);
            for (int i = 0; i < pick.length; i++) pick[i] = 1 + rnd.nextInt(2);   // a load balancer's choice
            writes.add(new Write(u, rnd.nextInt(DAY), lag, browse, pick));
        }
        System.out.printf("Simulated: %,d users each place one order, then open \"My orders\" 0.1, 0.4, 1, 2 and 3 s later%n", USERS);
        System.out.printf("(%,d \"My orders\" reads) and browse %d other pages.%n", USERS * MY_ORDERS.length, BROWSE);
        System.out.println("Both replicas apply WAL 5 to 25 ms behind the leader; replica 2 also stalls for 2.5 s every 20 s.");
        System.out.println();
        System.out.printf("%-40s %17s %18s %14s %10s%n", "how a read picks its server", "missed own order",
                "went back in time", "on the leader", "mean wait");
        for (String policy : List.of("any replica", "leader for 1 s after your own write",
                "one replica per user (sticky)", "replica waits for your LSN, else leader")) {
            run(policy, writes);
        }
        consistentPrefix();
    }

    static void run(String policy, List<Write> writes) {
        int ryw = 0, mono = 0, leaderReads = 0, reads = 0;
        long waited = 0;
        for (Write w : writes) {
            int sticky = 1 + (w.user % 2);
            boolean sawIt = false;
            for (int tb : w.browseAt) {                         // browsing reads count only for the load
                reads++;
                if (policy.startsWith("leader") && tb >= w.at && tb <= w.at + 1_000) leaderReads++;
            }
            for (int k = 0; k < MY_ORDERS.length; k++) {
                int after = MY_ORDERS[k];
                long t = w.at + after;
                reads++;
                int server = switch (policy) {
                    case "leader for 1 s after your own write" -> after <= 1_000 ? 0 : w.replicaPick[k];
                    case "one replica per user (sticky)" -> sticky;
                    default -> w.replicaPick[k];
                };
                boolean visible = server == 0 || visibleAt(server, w.at, w.lag[server]) <= t;
                if (policy.startsWith("replica waits") && !visible) {
                    long wait = visibleAt(server, w.at, w.lag[server]) - t;   // WAIT FOR LSN with a cap
                    if (wait <= WAIT_CAP) waited += wait; else { waited += WAIT_CAP; server = 0; }
                    visible = true;
                }
                if (server == 0) leaderReads++;
                if (!visible) ryw++;
                if (sawIt && !visible) mono++;
                sawIt |= visible;
            }
        }
        System.out.printf("%-40s %17d %18d %13.1f%% %7.1f ms%n", policy, ryw, mono, 100.0 * leaderReads / reads, (double) waited / reads);
    }

    /** An order on shard A, its payment 30 ms later on shard B; a dashboard reads both 50 ms after the order. */
    static void consistentPrefix() {
        var rnd = new Random(11);
        int oneLog = 0, twoShards = 0, n = 10_000;
        for (int i = 0; i < n; i++) {
            long order = rnd.nextInt(DAY), payment = order + 30, read = order + 50;
            long lagA = 5 + rnd.nextInt(21), lagB = 5 + rnd.nextInt(21);
            if (rnd.nextInt(100) < 5) lagA += 100 + rnd.nextInt(400);      // shard A's replica is briefly behind
            // One database: one WAL stream, applied in commit order, so the payment never shows first.
            long orderSeen1 = order + lagA, paymentSeen1 = Math.max(payment + lagB, orderSeen1);
            if (paymentSeen1 <= read && orderSeen1 > read) oneLog++;
            // Two shards: each replica applies its own stream at its own pace.
            if (payment + lagB <= read && order + lagA > read) twoShards++;
        }
        System.out.println();
        System.out.println("Consistent prefix: an order (shard A) and its payment 30 ms later (shard B); the merchant's");
        System.out.println("dashboard reads both from replicas 50 ms after the order, " + String.format("%,d", n) + " times (simulated).");
        System.out.printf("  orders and payments in one database (one WAL stream): %3d dashboards show a payment for an order that is not there%n", oneLog);
        System.out.printf("  orders and payments on two shards, replicated apart:  %3d dashboards show a payment for an order that is not there%n", twoShards);
    }
}
