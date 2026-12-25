// ScaleCheck.java: load and utilisation of every box in the SangamLink draft at today's peak and at 10x.
// The traffic comes from the estimator (lesson 1.4 and the sangamlink preset). The capacities are planning
// numbers for this exercise, not benchmarks: replace them with your own load-test results.
// Run: java ScaleCheck.java   (Java 25)
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

public class ScaleCheck {
    // What a box receives, as a function of the peak redirect (read) and create (write) rates.
    interface Load { double at(double reads, double writes); }

    // serving = copies that take traffic; scaleOut = adding copies fixes it (false: the design must change)
    record Box(String name, String copies, int serving, double capacityEach, Load load, boolean scaleOut, String limit) {
        double capacity() { return serving * capacityEach; }
        double busy(double reads, double writes) { return load.at(reads, writes) / capacity(); }
    }

    static final double READS = 11_574, WRITES = 116;     // peak per second: 100 million links a month, 100 reads each
    static final double HIT = 0.90;                       // cache hit ratio on the redirect path

    public static void main(String[] args) {
        List<Box> boxes = new ArrayList<>(List.of(
            new Box("L7 load balancer", "1 of 2", 1, 50_000, (r, w) -> r + w, false, "one active node"),
            new Box("Redirect pods", "20", 20, 1_000, (r, w) -> r, true, "add pods"),
            new Box("Link API pods", "2", 2, 1_000, (r, w) -> w, true, "add pods"),
            new Box("URL scanner (quota)", "1", 1, 500, (r, w) -> w, false, "external quota"),
            new Box("Valkey primary", "1", 1, 100_000, (r, w) -> r + r * (1 - HIT), false, "one primary"),  // GETs + refills
            new Box("PostgreSQL replicas", "2", 2, 10_000, (r, w) -> r * (1 - HIT), true, "add replicas"),
            new Box("PostgreSQL primary", "1", 1, 5_000, (r, w) -> w, false, "one writer"),
            new Box("Click log (Kafka)", "3", 3, 50_000, (r, w) -> r, true, "add brokers"),
            new Box("Click counter workers", "2", 2, 20_000, (r, w) -> r, true, "add workers")));
        boxes.sort(Comparator.comparingDouble((Box b) -> b.busy(READS * 10, WRITES * 10)).reversed());

        System.out.printf("SangamLink draft at the evening peak: %,.0f redirects/s, %,.0f creates/s, %.0f%% cache hits%n%n",
                READS, WRITES, HIT * 100);
        System.out.println("box                    copies  capacity/s  1x load/s  1x busy  10x busy  at 10x");
        for (Box b : boxes) {
            double now = b.busy(READS, WRITES), tenX = b.busy(READS * 10, WRITES * 10);
            String verdict = tenX <= 0.70 ? "fine" : b.scaleOut() ? b.limit() : b.limit() + ": change the design";
            System.out.printf("%-22s %6s  %10s  %9s  %6.0f%%  %7.0f%%  %s%n", b.name(), b.copies(),
                    String.format("%,.0f", b.capacity()), String.format("%,.0f", b.load().at(READS, WRITES)),
                    now * 100, tenX * 100, verdict);
        }

        // Hidden single point of failure: the cache. If it is lost, every redirect falls through to the replicas.
        Box replicas = boxes.stream().filter(b -> b.name().equals("PostgreSQL replicas")).findFirst().orElseThrow();
        System.out.printf("%nIf Valkey is lost, all redirects hit the replicas: %.0f%% busy at 1x, %.0f%% at 10x.%n",
                READS / replicas.capacity() * 100, READS * 10 / replicas.capacity() * 100);

        // Storage does not show up as QPS, so check it separately (estimator: 500 B a row, +30% indexes, 3 copies).
        double perYear = 100e6 / 30 * 365 * 500 * 1.3, fiveYearsTb = perYear * 5 * 3 / 1e12;   // 30-day months
        System.out.printf("Storage after five years: %.1f TB (%.2f TB per copy) at 1x, %.0f TB (%.1f TB per copy) at 10x.%n",
                fiveYearsTb, fiveYearsTb / 3, fiveYearsTb * 10, fiveYearsTb * 10 / 3);
    }
}
