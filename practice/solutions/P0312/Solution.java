class Solution {
    public int maxCoins(int[] nums) {
        int n = nums.length;
        int[] a = new int[n + 2];                                 // the row with a wall of value 1 at each end
        a[0] = a[n + 1] = 1;
        for (int i = 0; i < n; i++) a[i + 1] = nums[i];
        // dp[l][r]: the most coins from bursting every balloon strictly between l and r while l and r
        // themselves still stand. Neighbours (r = l + 1) have nothing between them: dp[l][l + 1] = 0.
        int[][] dp = new int[n + 2][n + 2];
        // Invariant: when the gaps of width w are filled, every narrower gap is final.
        for (int w = 2; w <= n + 1; w++) {
            for (int l = 0; l + w <= n + 1; l++) {
                int r = l + w;
                for (int k = l + 1; k < r; k++)                   // k is the LAST balloon burst between l and r
                    dp[l][r] = Math.max(dp[l][r], dp[l][k] + a[l] * a[k] * a[r] + dp[k][r]);
                int bestK = l + 1; for (int k = l + 1; k < r; k++) if (dp[l][k] + a[l] * a[k] * a[r] + dp[k][r] == dp[l][r]) { bestK = k; break; } // @trace
                Trace.row("gap (l, r)", "(" + l + ", " + r + ")", "balloons between", java.util.Arrays.toString(java.util.Arrays.copyOfRange(a, l + 1, r)), "last to burst", a[bestK] + " at " + bestK, "it earns", a[l] + " · " + a[bestK] + " · " + a[r], "dp[l][r]", dp[l][r]); // @trace
            }
        }
        return dp[0][n + 1];
    }
}
