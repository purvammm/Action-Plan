// Wrong version w3 of P0300: Returning dp[n − 1] from the O(n²) DP (generated from the reference by tools/run-java.mjs)
class Solution {
    public int lengthOfLIS(int[] nums) {
        int n = nums.length;
        int[] dp = new int[n];                            // dp[i]: the longest increasing subsequence ending at i
        for (int i = 0; i < n; i++) {
            dp[i] = 1;
            for (int j = 0; j < i; j++) if (nums[j] < nums[i]) dp[i] = Math.max(dp[i], dp[j] + 1);
        }
        return dp[n - 1];                                 // only the subsequences that end at the last element
    }
}
