import java.util.*;

class Brute {
    // Tries every length from 1 upward. For each length it finds the fewest passes by trying every
    // start day for the pass that covers the earliest uncovered travel day (no greedy argument).
    public int shortestPassLength(int[] days, int passes) {
        for (int length = 1; ; length++) {
            int[] memo = new int[days.length + 1];
            Arrays.fill(memo, -1);
            if (fewest(days, 0, length, memo) <= passes) return length;
        }
    }

    // The fewest passes of the given length that cover days[from..n).
    private int fewest(int[] days, int from, int length, int[] memo) {
        if (from == days.length) return 0;
        if (memo[from] >= 0) return memo[from];
        int best = Integer.MAX_VALUE;
        for (int start = days[from] - length + 1; start <= days[from]; start++) {   // every pass covering days[from]
            int next = from;
            while (next < days.length && days[next] <= start + length - 1) next++;
            best = Math.min(best, 1 + fewest(days, next, length, memo));
        }
        return memo[from] = best;
    }
}
