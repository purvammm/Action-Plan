import java.util.*;

public class ParcelVan {
    // 0/1 knapsack: dp[i][c] = the most value from the first i parcels with total weight at most c.
    static int[][] table(int[] w, int[] v, int cap) {
        int n = w.length;
        int[][] dp = new int[n + 1][cap + 1];                    // row 0: no parcels, value 0
        for (int i = 1; i <= n; i++)
            for (int c = 0; c <= cap; c++) {
                dp[i][c] = dp[i - 1][c];                         // skip parcel i - 1
                if (w[i - 1] <= c) dp[i][c] = Math.max(dp[i][c], v[i - 1] + dp[i - 1][c - w[i - 1]]);   // take it
            }
        return dp;
    }

    // One row. Downwards, best[c - w] still belongs to the previous row: each parcel at most once.
    // Upwards, best[c - w] may already include this parcel: it can be taken again (unbounded).
    static int oneRow(int[] w, int[] v, int cap, boolean downwards) {
        int[] best = new int[cap + 1];
        for (int i = 0; i < w.length; i++) {
            if (downwards) for (int c = cap; c >= w[i]; c--) best[c] = Math.max(best[c], v[i] + best[c - w[i]]);
            else for (int c = w[i]; c <= cap; c++) best[c] = Math.max(best[c], v[i] + best[c - w[i]]);
        }
        return best[cap];
    }

    // Counting with unlimited tokens: which loop is outside decides what is counted.
    static long combinations(int[] tokens, int fare) {           // tokens outside: each multiset once
        long[] ways = new long[fare + 1];
        ways[0] = 1;
        for (int t : tokens) for (int s = t; s <= fare; s++) ways[s] += ways[s - t];
        return ways[fare];
    }

    static long sequences(int[] tokens, int fare) {              // fares outside: every order counts
        long[] ways = new long[fare + 1];
        ways[0] = 1;
        for (int s = 1; s <= fare; s++) for (int t : tokens) if (t <= s) ways[s] += ways[s - t];
        return ways[fare];
    }

    // Value-indexed 0/1 knapsack: minWeight[s] = the least total weight of parcels worth exactly s.
    static long byValue(long[] w, int[] v, long cap) {
        int total = Arrays.stream(v).sum();
        final long NONE = Long.MAX_VALUE / 2;
        long[] minWeight = new long[total + 1];
        Arrays.fill(minWeight, NONE);
        minWeight[0] = 0;
        for (int i = 0; i < w.length; i++)
            for (int s = total; s >= v[i]; s--) minWeight[s] = Math.min(minWeight[s], minWeight[s - v[i]] + w[i]);
        int best = 0;
        for (int s = 0; s <= total; s++) if (minWeight[s] <= cap) best = s;   // not monotone: check every s
        return best;
    }

    public static void main(String[] args) {
        int[] w = {3, 4, 2, 5}, v = {30, 50, 15, 60};          // weights in 10 kg units, values in Rs hundred
        int cap = 8;
        System.out.println("parcels (weight/value): 3/30, 4/50, 2/15, 5/60; van capacity " + cap);
        int[][] dp = table(w, v, cap);
        System.out.println("0/1 table, last row: " + Arrays.toString(dp[w.length]));
        List<Integer> loaded = new ArrayList<>();
        for (int i = w.length, c = cap; i >= 1; i--)
            if (dp[i][c] != dp[i - 1][c]) { loaded.add(0, i - 1); c -= w[i - 1]; }   // differs from above: taken
        System.out.println("loaded parcels " + loaded + ", value " + dp[w.length][cap]);
        System.out.println("one row, capacity downwards: " + oneRow(w, v, cap, true));
        System.out.println("one row, capacity upwards:   " + oneRow(w, v, cap, false));
        System.out.println("tokens {1, 2}, fare 3: " + combinations(new int[] {1, 2}, 3) + " combinations, " + sequences(new int[] {1, 2}, 3) + " sequences");
        System.out.println("tokens {2, 5, 10}, fare 20: " + combinations(new int[] {2, 5, 10}, 20) + " combinations, " + sequences(new int[] {2, 5, 10}, 20) + " sequences");
        long[] grams = {300_000_000L, 400_000_000L, 200_000_000L, 500_000_000L};
        long capGrams = 800_000_000L;
        System.out.println("weights in grams, capacity " + capGrams + ": a weight table needs " + (capGrams + 1) + " cells, the value table " + (Arrays.stream(v).sum() + 1));
        System.out.println("best value, indexed by value: " + byValue(grams, v, capGrams));
    }
}
