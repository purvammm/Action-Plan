class Solution {
    public int minCostClimbingStairs(int[] cost) {
        int twoBack = 0, oneBack = 0;                     // dp[0] = dp[1] = 0: either first step is a free start
        // Invariant: before step i is computed, twoBack = dp[i - 2] and oneBack = dp[i - 1], where dp[j] is
        // the least total cost to stand on step j (step n is the top).
        for (int i = 2; i <= cost.length; i++) {
            int here = Math.min(oneBack + cost[i - 1], twoBack + cost[i - 2]);   // arrive from i - 1 or i - 2
            twoBack = oneBack;
            oneBack = here;
            Trace.row("i", i, "cost[i - 1]", cost[i - 1], "cost[i - 2]", cost[i - 2], "dp[i - 1]", twoBack, "dp[i]", oneBack); // @trace
        }
        return oneBack;                                   // dp[n]: standing on the top
    }
}
