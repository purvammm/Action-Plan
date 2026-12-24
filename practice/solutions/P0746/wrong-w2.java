// Wrong version w2 of P0746: Forgetting that step 1 is a free start (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minCostClimbingStairs(int[] cost) {
        int twoBack = 0, oneBack = cost[0];                     // dp[0] = dp[1] = 0: either first step is a free start
        // Invariant: before step i is computed, twoBack = dp[i - 2] and oneBack = dp[i - 1], where dp[j] is
        // the least total cost to stand on step j (step n is the top).
        for (int i = 2; i <= cost.length; i++) {
            int here = Math.min(oneBack + cost[i - 1], twoBack + cost[i - 2]);   // arrive from i - 1 or i - 2
            twoBack = oneBack;
            oneBack = here;
        }
        return oneBack;                                   // dp[n]: standing on the top
    }
}
