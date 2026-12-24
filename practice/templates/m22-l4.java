import java.util.*;

// Knapsack: items with a size and a worth under a limit on the total size.
// The loop over the capacity decides how often an item can be used:
//   downwards (c from cap to w): best[c - w] is still the previous row, so each item at most once (0/1);
//   upwards   (c from w to cap): best[c - w] may already contain this item, so it can repeat (unbounded).
class KnapsackTemplates {
    // 0/1, the most value with total weight at most cap.
    // Invariant: after item i, best[c] = the most value from items 0..i with total weight <= c.
    static long zeroOne(int[] w, int[] v, int cap) {
        long[] best = new long[cap + 1];                          // no items: 0 for every capacity
        for (int i = 0; i < w.length; i++)
            for (int c = cap; c >= w[i]; c--)                     // downwards
                best[c] = Math.max(best[c], best[c - w[i]] + v[i]);
        return best[cap];
    }

    // Unbounded, the fewest items with total exactly `amount` (coin change), or -1.
    static int fewestUnbounded(int[] coins, int amount) {
        final int INF = Integer.MAX_VALUE / 2;
        int[] dp = new int[amount + 1];
        Arrays.fill(dp, INF);
        dp[0] = 0;
        for (int c : coins)
            for (int s = c; s <= amount; s++)                     // upwards: coin c may be used again
                dp[s] = Math.min(dp[s], dp[s - c] + 1);
        return dp[amount] >= INF ? -1 : dp[amount];
    }

    // Feasibility, 0/1: can some subset of nums sum to exactly target? (can[0] = true: the empty subset)
    static boolean subsetSum(int[] nums, int target) {
        boolean[] can = new boolean[target + 1];
        can[0] = true;
        for (int x : nums)
            for (int s = target; s >= x; s--)
                if (can[s - x]) can[s] = true;
        return can[target];
    }

    // Counting, 0/1: the number of subsets of nums with sum exactly target.
    static long countSubsets(int[] nums, int target) {
        long[] ways = new long[target + 1];
        ways[0] = 1;
        for (int x : nums)
            for (int s = target; s >= x; s--) ways[s] += ways[s - x];
        return ways[target];
    }

    // Counting, unbounded: items outside counts each multiset once; amounts outside counts every order.
    static long countMultisets(int[] items, int amount) {
        long[] ways = new long[amount + 1];
        ways[0] = 1;
        for (int t : items) for (int s = t; s <= amount; s++) ways[s] += ways[s - t];
        return ways[amount];
    }

    static long countSequences(int[] items, int amount) {
        long[] ways = new long[amount + 1];
        ways[0] = 1;
        for (int s = 1; s <= amount; s++) for (int t : items) if (t <= s) ways[s] += ways[s - t];
        return ways[amount];
    }

    // Huge capacity, small values: index by value. minWeight[s] = the least weight worth exactly s.
    static long zeroOneByValue(long[] w, int[] v, long cap) {
        int total = 0;
        for (int x : v) total += x;
        final long NONE = Long.MAX_VALUE / 2;
        long[] minWeight = new long[total + 1];
        Arrays.fill(minWeight, NONE);
        minWeight[0] = 0;
        for (int i = 0; i < w.length; i++)
            for (int s = total; s >= v[i]; s--)                   // downwards: each item once
                minWeight[s] = Math.min(minWeight[s], minWeight[s - v[i]] + w[i]);
        int best = 0;
        for (int s = 0; s <= total; s++) if (minWeight[s] <= cap) best = s;   // check every s
        return best;
    }
}
