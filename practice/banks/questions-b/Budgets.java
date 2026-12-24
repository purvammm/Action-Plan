// Budgets.java · how much work Java gets through in about a second, for the constraints-to-complexity
// rule of thumb (about 10^8 simple steps a second is the safe planning figure). The counts at each
// limit are exact; the [timing] lines depend on the machine and on the JIT.
// Questions: ch-constraints-to-complexity, te-perf-test.
// Run: java --source 21 Budgets.java
import java.util.*;

public class Budgets {
    public static void main(String[] args) {
        Random rnd = new Random(171);
        System.out.printf("-- work at each limit: n = 20, 2^n * n = %,d; n = 500, n^3 = %,d; n = 5 000, n^2 = %,d; n = 10^6, n log2 n = %,d%n",
            (1L << 20) * 20, 500L * 500 * 500, 5000L * 5000, (long) (1e6 * Math.log(1e6) / Math.log(2)));
        for (int pass = 0; pass < 2; pass++) {
            int[] w = new int[20]; for (int i = 0; i < 20; i++) w[i] = rnd.nextInt(1000);
            long t0 = System.nanoTime(); long best = 0;
            for (int mask = 0; mask < (1 << 20); mask++) { long s = 0; for (int i = 0; i < 20; i++) if ((mask >> i & 1) == 1) s += w[i]; if (s <= 5000 && s > best) best = s; }
            long t1 = System.nanoTime();
            int n3 = 500; int[][] g = new int[n3][n3]; for (int[] r : g) for (int j = 0; j < n3; j++) r[j] = rnd.nextInt(1000);
            long t2 = System.nanoTime(); long tri = 0;
            for (int i = 0; i < n3; i++) for (int j = 0; j < n3; j++) { int a = g[i][j]; for (int k = 0; k < n3; k++) if (a + g[j][k] < g[i][k]) tri++; }
            long t3 = System.nanoTime();
            int n2 = 5000; int[] v = new int[n2]; for (int i = 0; i < n2; i++) v[i] = rnd.nextInt(1_000_000);
            long t4 = System.nanoTime(); long pairs = 0;
            for (int i = 0; i < n2; i++) for (int j = i + 1; j < n2; j++) if (v[i] + v[j] < 1_000_000) pairs++;
            long t5 = System.nanoTime();
            int[] big = new int[1_000_000]; for (int i = 0; i < big.length; i++) big[i] = rnd.nextInt();
            long t6 = System.nanoTime(); Arrays.sort(big); long t7 = System.nanoTime();
            long t8 = System.nanoTime(); long acc = 0; for (int i = 0; i < 100_000_000; i++) acc += i % 7; long t9 = System.nanoTime();
            if (pass == 1) {
                System.out.printf("checksums (so the loops are not skipped): %d %d %d %d %d%n", best, tri, pairs, big[0] < big[1] ? 1 : 0, acc);
                System.out.printf("[timing] 2^20 subsets x 20: %.0f ms; 500^3 triple loop: %.0f ms; 5000^2 / 2 pairs: %.0f ms; sort 10^6 ints: %.0f ms; 10^8 additions with %%: %.0f ms%n",
                    (t1 - t0) / 1e6, (t3 - t2) / 1e6, (t5 - t4) / 1e6, (t7 - t6) / 1e6, (t9 - t8) / 1e6);
            }
        }
    }
}
