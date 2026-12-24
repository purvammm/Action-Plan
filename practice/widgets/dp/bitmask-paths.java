// Mirror of the dp/bitmask-paths engine (src/app/widgets/dp.js): Held-Karp for the cheapest tour
// that starts at city 0, visits every city once and returns to city 0. dp[mask][last] is the
// cheapest route from city 0 that has visited exactly the cities in mask and ends at last;
// Integer.MAX_VALUE marks a state not reached yet. Each reached state is extended by one unvisited
// city (a push formulation), then the routes that visit everything are closed back to city 0.
// Check: node tools/verify-widgets.mjs --only dp/bitmask-paths
import java.util.*;

class BitmaskPaths {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> shortestTour(in.intRows("cost")));
    }

    // @code-start
    static int shortestTour(int[][] cost) {
        int n = cost.length;
        int full = (1 << n) - 1;
        Steps.after("Read the input", "n", n, "full", full); // @step
        int[][] dp = new int[1 << n][n];
        Steps.after("Name the state", "n", n, "full", full, "dp", dp); // @step
        for (int[] row : dp) {
            Arrays.fill(row, Integer.MAX_VALUE);
        }
        dp[1][0] = 0;
        Steps.after("Start at city 0", "n", n, "full", full, "dp", dp); // @step
        for (int mask = 1; mask <= full; mask++) {
            for (int last = 0; last < n; last++) {
                if (dp[mask][last] == Integer.MAX_VALUE) {
                    continue;
                }
                for (int next = 0; next < n; next++) {
                    if ((mask & (1 << next)) != 0) {
                        continue;
                    }
                    int nextMask = mask | (1 << next);
                    dp[nextMask][next] = Math.min(dp[nextMask][next], dp[mask][last] + cost[last][next]);
                    Steps.after("Extend a route by one city", "mask", mask, "last", last, "next", next, "dp", dp); // @step
                }
            }
        }
        int best = Integer.MAX_VALUE;
        for (int last = 1; last < n; last++) {
            best = Math.min(best, dp[full][last] + cost[last][0]);
            Steps.after("Close the tour", "last", last, "best", best, "dp", dp); // @step
        }
        Steps.before("Return the answer", "best", best, "dp", dp); // @step
        return best;
    }
    // @code-end
}
