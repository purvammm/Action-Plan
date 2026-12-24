import java.util.*;
import java.util.function.*;

// One-dimensional DP: the state is a prefix length (or an amount) and the last element decides.
class LineDpTemplates {
    // Take or skip, with at least `gap` skipped items after every taken one (gap = 1: no two neighbours).
    // Invariant: before item i, best[j] is the most value from the first j items, for every j < i.
    static long takeOrSkip(int[] values, int gap) {
        int n = values.length;
        long[] best = new long[n + 1];                            // best[0] = 0: nothing to take
        for (int i = 1; i <= n; i++) {
            long skip = best[i - 1];                              // the last item is not taken
            long take = values[i - 1] + best[Math.max(0, i - 1 - gap)];   // taken: the gap before it is empty
            best[i] = Math.max(skip, take);
        }
        return best[n];
    }

    // The same with gap = 1 in two variables: before item x, prev = best[i - 2] and cur = best[i - 1].
    static long noTwoNeighbours(int[] values) {
        long prev = 0, cur = 0;
        for (int x : values) {
            long next = Math.max(cur, prev + x);                  // compute first, then shift
            prev = cur;
            cur = next;
        }
        return cur;
    }

    // A circle of items: the first and the last are neighbours, so one of them is always skipped.
    static long noTwoNeighboursCircle(int[] values) {
        int n = values.length;
        if (n == 1) return values[0];
        return Math.max(noTwoNeighbours(Arrays.copyOfRange(values, 0, n - 1)),
                        noTwoNeighbours(Arrays.copyOfRange(values, 1, n)));
    }

    // The last piece: count the ways to cut s into pieces of length 1..maxLen that pass `valid`.
    // ways[i] = the number of ways to cut the first i characters; ways[0] = 1 (the empty prefix).
    static long countSplits(String s, int maxLen, Predicate<String> valid) {
        int n = s.length();
        long[] ways = new long[n + 1];
        ways[0] = 1;
        for (int i = 1; i <= n; i++)
            for (int len = 1; len <= maxLen && len <= i; len++)
                if (valid.test(s.substring(i - len, i))) ways[i] += ways[i - len];   // what varies: + or max/min
        return ways[n];
    }

    // The last unit of an amount: the fewest units (each usable again) that add up to exactly n, or -1.
    // dp[v] reads dp[v - u] for every unit u <= v, so v increases.
    static int fewestUnits(int n, int[] units) {
        final int INF = Integer.MAX_VALUE / 2;
        int[] dp = new int[n + 1];
        Arrays.fill(dp, INF);
        dp[0] = 0;
        for (int v = 1; v <= n; v++)
            for (int u : units)
                if (u <= v) dp[v] = Math.min(dp[v], dp[v - u] + 1);
        return dp[n] >= INF ? -1 : dp[n];
    }
}
