import java.util.*;

/**
 * Simulated: a query that must ask N shards waits for the slowest of them. Each shard answers in a few
 * milliseconds, but 1 request in 100 meets a pause (a GC, a checkpoint, a noisy neighbour).
 *
 *   java ScatterGather.java
 */
public class ScatterGather {
    static final int QUERIES = 100_000;

    /** One shard's response time in ms: usually 2 to 6 ms, 4% 6 to 20 ms, 1% 50 to 150 ms. */
    static double shardMs(Random r) {
        int p = r.nextInt(100);
        if (p < 95) return 2 + 4 * r.nextDouble();
        if (p < 99) return 6 + 14 * r.nextDouble();
        return 50 + 100 * r.nextDouble();
    }

    static double percentile(double[] xs, double p) {
        double[] s = xs.clone();
        Arrays.sort(s);
        return s[(int) Math.min(s.length - 1, Math.ceil(p / 100 * s.length) - 1)];
    }

    public static void main(String[] args) {
        System.out.printf("Simulated: %,d queries for each fan-out; a query finishes when its slowest shard answers.%n%n", QUERIES);
        System.out.printf("%-26s %9s %9s %9s   %s%n", "shards asked", "p50", "p99", "p99.9", "queries that meet a pause");
        for (int n : new int[] {1, 4, 16, 64}) {
            var r = new Random(1000 + n);
            double[] lat = new double[QUERIES];
            int paused = 0;
            for (int q = 0; q < QUERIES; q++) {
                double slowest = 0;
                for (int s = 0; s < n; s++) slowest = Math.max(slowest, shardMs(r));
                lat[q] = slowest;
                if (slowest >= 50) paused++;
            }
            System.out.printf("%-26s %6.1f ms %6.1f ms %6.1f ms   %4.1f%% (theory %4.1f%%)%n", n + (n == 1 ? " (a routed query)" : ""),
                    percentile(lat, 50), percentile(lat, 99), percentile(lat, 99.9), 100.0 * paused / QUERIES,
                    100 * (1 - Math.pow(0.99, n)));
        }

        // Hedging: if a shard has not answered after 10 ms (about its p96), ask its replica as well and
        // take whichever answers first. Costs extra requests, removes most of the pauses.
        System.out.println();
        System.out.printf("%-26s %9s %9s %9s   %s%n", "16 shards, hedged at 10 ms", "p50", "p99", "p99.9", "extra requests");
        var r = new Random(77);
        double[] lat = new double[QUERIES];
        long extra = 0;
        for (int q = 0; q < QUERIES; q++) {
            double slowest = 0;
            for (int s = 0; s < 16; s++) {
                double first = shardMs(r);
                if (first > 10) { extra++; first = Math.min(first, 10 + shardMs(r)); }
                slowest = Math.max(slowest, first);
            }
            lat[q] = slowest;
        }
        System.out.printf("%-26s %6.1f ms %6.1f ms %6.1f ms   %4.1f%%%n", "", percentile(lat, 50), percentile(lat, 99),
                percentile(lat, 99.9), 100.0 * extra / (QUERIES * 16L));
    }
}
