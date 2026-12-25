/**
 * How big must the SangamLink cache be? If link popularity follows a Zipf law with exponent s, the share
 * of reads that go to the k most popular of n links is H(k, s) / H(n, s), where H(k, s) = sum of 1/i^s.
 * Assumption (course): 40 million distinct links are read on a busy day; a cached link costs about
 * 750 bytes (a 500-byte value plus key and structure overhead of 1.5x). Run with: java WorkingSet.java
 */
public class WorkingSet {

    static final int DISTINCT = 40_000_000;
    static final double BYTES_PER_LINK = 500 * 1.5;
    static final double PEAK_READS = 11_574;                 // SangamLink peak reads a second (lesson 1.4)
    static final double[] TOP = {0.01, 0.05, 0.20};          // cache the top 1%, 5% and 20% of links
    static final double[] SKEW = {0.8, 1.0, 1.2};

    /** Cumulative Zipf weights at each cut-off in TOP, plus the total, in one pass over 1..n. */
    static double[] shares(double s) {
        long[] cut = new long[TOP.length];
        for (int t = 0; t < TOP.length; t++) cut[t] = Math.round(TOP[t] * DISTINCT);
        double[] at = new double[TOP.length];
        double sum = 0;
        int next = 0;
        for (long i = 1; i <= DISTINCT; i++) {
            sum += s == 1.0 ? 1.0 / i : Math.pow(i, -s);
            while (next < cut.length && i == cut[next]) at[next++] = sum;
        }
        for (int t = 0; t < at.length; t++) at[t] /= sum;   // H(k, s) / H(n, s)
        return at;
    }

    public static void main(String[] args) {
        double[][] share = new double[SKEW.length][];
        for (int k = 0; k < SKEW.length; k++) share[k] = shares(SKEW[k]);

        System.out.printf("Share of reads served by caching the most popular links (n = %,d)%n", DISTINCT);
        System.out.println("  cache the top        s = 0.8   s = 1.0   s = 1.2   memory");
        for (int t = 0; t < TOP.length; t++) {
            long links = Math.round(TOP[t] * DISTINCT);
            System.out.printf("  %3.0f%% (%,10d)  %7.1f%%  %7.1f%%  %7.1f%%   %s%n", TOP[t] * 100, links,
                    100 * share[0][t], 100 * share[1][t], 100 * share[2][t], gb(links * BYTES_PER_LINK));
        }

        System.out.println();
        System.out.printf("Database reads left at the peak of %,.0f reads a second (s = 1.0)%n", PEAK_READS);
        for (int t = 0; t < TOP.length; t++) {
            System.out.printf("  top %2.0f%% cached: %,6.0f reads a second reach PostgreSQL%n",
                    TOP[t] * 100, PEAK_READS * (1 - share[1][t]));
        }

        // The quick rule caches 20% of a day's read bytes, counting a link once per read, not once per link.
        double readsPerDay = 333_333_333;
        System.out.println();
        System.out.printf("Quick rule, 20%% of a day's read bytes: %,.0f reads x 500 B x 20%% x 1.5 = %s%n",
                readsPerDay, gb(readsPerDay * 500 * 0.2 * 1.5));
    }

    static String gb(double bytes) {
        return bytes >= 1e9 ? String.format("%.1f GB", bytes / 1e9) : String.format("%.0f MB", bytes / 1e6);
    }
}
