import java.util.*;

// Bitmask DP: a set of up to about 20 items is the bits of an int, and the state is (set, extra).
class BitmaskDpTemplates {
    static boolean has(int mask, int c) { return (mask & (1 << c)) != 0; }   // brackets: == binds tighter than &
    static int with(int mask, int c) { return mask | (1 << c); }
    static int without(int mask, int c) { return mask & ~(1 << c); }
    static int full(int n) { return (1 << n) - 1; }                          // not 1 << n - 1, which is 1 << (n - 1)

    // Every non-empty submask of mask, largest first. Over all masks this loop runs 3^n times in total.
    static List<Integer> submasks(int mask) {
        List<Integer> out = new ArrayList<>();
        for (int s = mask; s > 0; s = (s - 1) & mask) out.add(s);
        return out;
    }

    // Held-Karp: dp[mask][last] = the cheapest route from 0 through exactly the cities in mask, ending
    // at last. Invariant: when mask is reached in increasing order, every route into it came from a
    // smaller mask, so dp[mask][*] is final. O(2^n * n^2) time, O(2^n * n) memory.
    static final int INF = Integer.MAX_VALUE / 2;
    static int cheapestTour(int[][] cost) {
        int n = cost.length, all = full(n);
        int[][] dp = new int[1 << n][n];
        for (int[] row : dp) Arrays.fill(row, INF);
        dp[1][0] = 0;
        for (int mask = 1; mask <= all; mask++) {
            if (!has(mask, 0)) continue;
            for (int last = 0; last < n; last++) {
                if (dp[mask][last] >= INF) continue;                           // not reached: never extend it
                for (int next = 0; next < n; next++) {
                    if (has(mask, next)) continue;
                    int nm = with(mask, next);
                    dp[nm][next] = Math.min(dp[nm][next], dp[mask][last] + cost[last][next]);
                }
            }
        }
        int best = INF;
        for (int last = 1; last < n; last++) best = Math.min(best, dp[all][last] + cost[last][0]);
        return n == 1 ? 0 : best;
    }

    // Covering with the fewest sets: best[mask] = the fewest sets whose union is exactly mask.
    // Unions only add bits, so increasing masks is a valid order. O(2^m * people).
    static int fewestToCover(int m, int[] setOf) {
        int[] best = new int[1 << m];
        Arrays.fill(best, Integer.MAX_VALUE);
        best[0] = 0;
        for (int mask = 0; mask < (1 << m); mask++) {
            if (best[mask] == Integer.MAX_VALUE) continue;
            for (int s : setOf) {
                int nm = mask | s;
                if (nm != mask) best[nm] = Math.min(best[nm], best[mask] + 1);
            }
        }
        return best[(1 << m) - 1];                                             // MAX_VALUE: impossible
    }

    // Counting Hamiltonian paths from 0 to n - 1 (each vertex exactly once), modulo 10^9 + 7.
    // ways[mask][v] = paths from 0 through exactly mask that end at v.
    static long countPaths(int n, List<List<Integer>> out) {
        final long MOD = 1_000_000_007L;
        long[][] ways = new long[1 << n][n];
        ways[1][0] = 1;
        for (int mask = 1; mask < (1 << n); mask++)
            for (int v = 0; v < n; v++) {
                if (ways[mask][v] == 0) continue;
                if (v == n - 1 && mask != full(n)) continue;                    // the end may only come last
                for (int u : out.get(v)) if (!has(mask, u)) {
                    int nm = with(mask, u);
                    ways[nm][u] = (ways[nm][u] + ways[mask][v]) % MOD;
                }
            }
        return ways[full(n)][n - 1];
    }
}
