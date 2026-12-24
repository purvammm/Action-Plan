// Wrong version w4 of P0198: A table that assumes at least two houses (generated from the reference by tools/run-java.mjs)
class Solution {
    public int rob(int[] nums) {
        int n = nums.length;
        int[] dp = new int[n];                            // dp[i]: the most from houses 0..i
        dp[0] = nums[0];
        dp[1] = Math.max(nums[0], nums[1]);
        for (int i = 2; i < n; i++) dp[i] = Math.max(dp[i - 1], dp[i - 2] + nums[i]);
        return dp[n - 1];
    }
}
