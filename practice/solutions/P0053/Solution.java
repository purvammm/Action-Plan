class Solution {
    public int maxSubArray(int[] nums) {
        int endingHere = nums[0], best = nums[0];          // dp[0] and the best dp value so far
        // Invariant: before index i, endingHere = dp[i - 1], the largest sum of a subarray that ends at
        // i - 1, and best = the largest dp[j] over j < i. |sums| <= 10^5 * 10^4, so an int is enough.
        for (int i = 1; i < nums.length; i++) {
            int fresh = nums[i], extended = endingHere + nums[i]; // @trace
            endingHere = Math.max(nums[i], endingHere + nums[i]);   // start fresh at i, or extend
            best = Math.max(best, endingHere);
            Trace.row("i", i, "nums[i]", nums[i], "fresh", fresh, "extend", extended, "dp[i]", endingHere, "best", best); // @trace
        }
        return best;                                        // the best subarray may end anywhere
    }
}
