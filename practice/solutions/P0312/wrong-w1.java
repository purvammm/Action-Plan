// Wrong version w1 of P0312: Choosing the first balloon to burst (generated from the reference by tools/run-java.mjs)
class Solution {
    public int maxCoins(int[] nums) {
        int n = nums.length;
        int[] a = new int[n + 2];
        a[0] = a[n + 1] = 1;
        for (int i = 0; i < n; i++) a[i + 1] = nums[i];
        int[][] dp = new int[n + 2][n + 2];                     // dp[i][j]: balloons i..j, choosing which bursts FIRST
        for (int len = 1; len <= n; len++)
            for (int i = 1; i + len - 1 <= n; i++) {
                int j = i + len - 1;
                for (int k = i; k <= j; k++)                    // burst k first, next to its original neighbours
                    dp[i][j] = Math.max(dp[i][j], a[k - 1] * a[k] * a[k + 1] + dp[i][k - 1] + dp[k + 1][j]);
            }
        return dp[1][n];
    }
}
