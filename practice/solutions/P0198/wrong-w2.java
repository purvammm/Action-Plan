// Wrong version w2 of P0198: Shifting the two values in the wrong order (generated from the reference by tools/run-java.mjs)
class Solution {
    public int rob(int[] nums) {
        int twoBack = 0, oneBack = 0;                     // dp[i - 1] and dp[i]; with no houses the best is 0
        // Invariant: before house i is considered, oneBack = dp[i], the most money from houses 0..i-1 with
        // no two neighbours robbed, and twoBack = dp[i - 1] (0 when there is no such prefix).
        for (int i = 0; i < nums.length; i++) {
            int best = Math.max(oneBack, twoBack + nums[i]);   // skip house i, or rob it and skip house i - 1
            oneBack = best;
            twoBack = oneBack;                            // oneBack has already changed
        }
        return oneBack;                                   // dp[n]: all houses considered
    }
}
