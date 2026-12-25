/**
 * A back-of-the-envelope estimate for SangamLink with the same formulas as the course's estimation
 * calculator (docs/MODELS.md section 2), then which input moves the answer most and the error bars.
 * Prices are the course's rough December 2026 figures in rupees, not quotes.
 * Run with: java LinkEstimate.java
 */
public class LinkEstimate {

    record Inputs(double writesPerMonth, double readsPerWrite, double size, double peakFactor,
                  double indexOverhead, double replication, int years, double perServerQps) {
        Inputs withSize(double v) { return new Inputs(writesPerMonth, readsPerWrite, v, peakFactor, indexOverhead, replication, years, perServerQps); }
        Inputs withReads(double v) { return new Inputs(writesPerMonth, v, size, peakFactor, indexOverhead, replication, years, perServerQps); }
        Inputs withPeak(double v) { return new Inputs(writesPerMonth, readsPerWrite, size, v, indexOverhead, replication, years, perServerQps); }
        Inputs withWrites(double v) { return new Inputs(v, readsPerWrite, size, peakFactor, indexOverhead, replication, years, perServerQps); }
        Inputs withCopies(double v) { return new Inputs(writesPerMonth, readsPerWrite, size, peakFactor, indexOverhead, v, years, perServerQps); }
        Inputs withServerQps(double v) { return new Inputs(writesPerMonth, readsPerWrite, size, peakFactor, indexOverhead, replication, years, v); }
    }

    record Result(double peakQps, double storageYear1, double storageTotal, double egressBps,
                  double egressGbMonth, double cacheBytes, int servers, double cost) {}

    // Rough monthly prices (estimator preset prices-2026-12): server, GB stored, GB of egress, GB of cache.
    static final double SERVER = 7_000, STORAGE_GB = 2.2, EGRESS_GB = 9.5, CACHE_GB = 1_000;

    static Result estimate(Inputs in) {
        double writesPerDay = in.writesPerMonth() / 30;
        double readsPerDay = writesPerDay * in.readsPerWrite();
        double writeQps = writesPerDay / 86_400, readQps = readsPerDay / 86_400;
        double peakQps = (writeQps + readQps) * in.peakFactor();
        // Every stored byte carries index overhead, and every copy stores it again.
        double storageYear1 = writesPerDay * 365 * in.size() * (1 + in.indexOverhead()) * in.replication();
        double egressBps = readQps * in.size();                         // a redirect is about one row
        double egressGbMonth = egressBps * 86_400 * 30 / 1e9;
        double cacheBytes = readsPerDay * in.size() * 0.20 * 1.5;       // 20% of a day's read bytes, 1.5x overhead
        int servers = Math.max(2, (int) Math.ceil(peakQps / (in.perServerQps() * 0.6) - 1e-9));   // run at 60% at peak
        double cost = servers * SERVER + storageYear1 / 1e9 * STORAGE_GB
                + egressGbMonth * EGRESS_GB + cacheBytes / 1e9 * CACHE_GB;
        return new Result(peakQps, storageYear1, storageYear1 * in.years(), egressBps, egressGbMonth,
                cacheBytes, servers, cost);
    }

    public static void main(String[] args) {
        Inputs base = new Inputs(100e6, 100, 500, 3, 0.3, 3, 5, 1_000);
        Result r = estimate(base);
        System.out.println("SangamLink: 100 million new links a month, 100 reads per write, 500-byte rows");
        System.out.printf("  peak QPS (reads and writes)  %,10.0f%n", r.peakQps());
        System.out.printf("  storage after year 1         %10s%n", bytes(r.storageYear1()));
        System.out.printf("  storage after 5 years        %10s%n", bytes(r.storageTotal()));
        System.out.printf("  average egress               %10s/s (%.1f Mbit/s)%n", bytes(r.egressBps()), r.egressBps() * 8 / 1e6);
        System.out.printf("  egress a month               %,10.0f GB%n", r.egressGbMonth());
        System.out.printf("  cache (20%% of read bytes)    %10s%n", bytes(r.cacheBytes()));
        System.out.printf("  app servers at 1,000 QPS     %10d%n", r.servers());
        System.out.printf("  rough monthly cost           %10s%n", rupees(r.cost()));

        // Double one input at a time and see how far the monthly cost moves.
        System.out.println();
        System.out.println("Double one input; factor on the monthly cost");
        Object[][] doubled = {
                {"new links a month", base.withWrites(200e6)}, {"reads per write", base.withReads(200)},
                {"peak factor", base.withPeak(6)}, {"row size", base.withSize(1_000)},
                {"copies (replication)", base.withCopies(6)}, {"QPS one server handles", base.withServerQps(2_000)}};
        for (Object[] d : doubled) {
            System.out.printf("  %-24s x%.2f%n", d[0], estimate((Inputs) d[1]).cost() / r.cost());
        }

        // Error bars: rerun with the low and high end of the three least certain inputs.
        Result low = estimate(base.withSize(300).withReads(50).withPeak(2));
        Result high = estimate(base.withSize(800).withReads(200).withPeak(5));
        System.out.println();
        System.out.println("Error bars (row 300-800 B, 50-200 reads per write, peak factor 2-5)");
        System.out.printf("  peak QPS       %,7.0f .. %,7.0f%n", low.peakQps(), high.peakQps());
        System.out.printf("  5-year storage %7s .. %7s%n", bytes(low.storageTotal()), bytes(high.storageTotal()));
        System.out.printf("  monthly cost   %7s .. %7s%n", rupees(low.cost()), rupees(high.cost()));
    }

    /** Decimal units, as interviewers estimate: 1 KB = 1,000 bytes. */
    static String bytes(double b) {
        String[] units = {"B", "KB", "MB", "GB", "TB", "PB"};
        int u = 0;
        while (b >= 1000 && u < units.length - 1) { b /= 1000; u++; }
        return String.format(b >= 100 ? "%.0f %s" : "%.3g %s", b, units[u]);
    }

    /** Rupees in lakh (1 lakh = 100,000). */
    static String rupees(double inr) {
        return String.format("₹%.2f lakh", inr / 1e5);
    }
}
