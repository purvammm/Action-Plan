// Wrong version w2 of P0053: Returning the value for the last index (generated from the reference by tools/run-java.mjs)
class Solution {
    public int maxSubArray(int[] nums) {
        int endingHere = nums[0], best = nums[0];          // dp[0] and the best dp value so far
        // Invariant: before index i, endingHere = dp[i - 1], the largest sum of a subarray that ends at
        // i - 1, and best = the largest dp[j] over j < i. |sums| <= 10^5 * 10^4, so an int is enough.
        for (int i = 1; i < nums.length; i++) {
            endingHere = Math.max(nums[i], endingHere + nums[i]);   // start fresh at i, or extend
            best = Math.max(best, endingHere);
        }
        return endingHere;                                  // dp[n - 1] only
    }
}
