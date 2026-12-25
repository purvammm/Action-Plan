import java.util.Arrays;
import java.util.Random;

/**
 * Why targets are written as percentiles: a seeded simulation of request latencies with a slow tail,
 * then what happens to that tail when one page waits for several backend calls in parallel.
 * Run with: java Tail.java
 */
public class Tail {

    static final Random RNG = new Random(7);           // seeded, so every run prints the same numbers

    /** One backend call in milliseconds: mostly fast, some cache misses, a few long pauses. */
    static double backendCall() {
        double u = RNG.nextDouble();
        if (u < 0.965) return 12 * Math.exp(0.35 * RNG.nextGaussian());   // served from memory
        if (u < 0.985) return 45 * Math.exp(0.30 * RNG.nextGaussian());   // cache miss, database read
        return 200 + 200 * RNG.nextDouble();                              // GC pause or a retransmission
    }

    /** Nearest-rank percentile of sorted values: the smallest value with at least p of the samples at or below it. */
    static double percentile(double[] sorted, double p) {
        int rank = (int) Math.ceil(p * sorted.length);
        return sorted[Math.max(0, rank - 1)];
    }

    public static void main(String[] args) {
        int n = 200_000;
        double[] calls = new double[n];
        double sum = 0;
        for (int i = 0; i < n; i++) { calls[i] = backendCall(); sum += calls[i]; }
        Arrays.sort(calls);

        System.out.printf("%,d simulated backend calls%n", n);
        System.out.printf("  mean   %6.1f ms%n", sum / n);
        for (double p : new double[] {0.50, 0.90, 0.99, 0.999}) {
            System.out.printf("  p%-5s %6.1f ms%n", label(p), percentile(calls, p));
        }
        System.out.printf("  max    %6.1f ms%n", calls[n - 1]);
        double p99 = percentile(calls, 0.99);

        // Fan-out: a page calls N backends in parallel and is as slow as the slowest call.
        System.out.println();
        System.out.println("A page that waits for N parallel backend calls");
        System.out.println("   N   page p50   page p99   pages with a call slower than the backend p99");
        for (int fanOut : new int[] {1, 5, 10, 50}) {
            int pages = 100_000;
            double[] page = new double[pages];
            int slow = 0;
            for (int i = 0; i < pages; i++) {
                double worst = 0;
                for (int c = 0; c < fanOut; c++) worst = Math.max(worst, backendCall());
                page[i] = worst;
                if (worst > p99) slow++;
            }
            Arrays.sort(page);
            double theory = 1 - Math.pow(0.99, fanOut);                      // 1 - 0.99^N
            System.out.printf("  %2d  %6.1f ms  %6.1f ms   %5.1f%% (theory 1 - 0.99^N = %4.1f%%)%n",
                    fanOut, percentile(page, 0.50), percentile(page, 0.99), 100.0 * slow / pages, 100 * theory);
        }
    }

    static String label(double p) {
        String s = String.valueOf(p * 100);
        return s.endsWith(".0") ? s.substring(0, s.length() - 2) : s;
    }
}
