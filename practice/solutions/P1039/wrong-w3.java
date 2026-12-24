// Wrong version w3 of P1039: Starting the running minimum at zero (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minScoreTriangulation(int[] values) {
        int n = values.length;
        // dp[i][j]: the least score for the polygon made of vertices i, i + 1, ..., j and closed by
        // the edge (i, j). Two neighbouring vertices (j = i + 1) form no triangle: dp[i][i + 1] = 0.
        int[][] dp = new int[n][n];
        // Invariant: when the intervals of length len are filled, every shorter interval is final.
        for (int len = 2; len < n; len++) {
            for (int i = 0; i + len < n; i++) {
                int j = i + len;
                for (int k = i + 1; k < j; k++)                  // the triangle (i, k, j) stands on the edge (i, j)
                    dp[i][j] = Math.min(dp[i][j], dp[i][k] + values[i] * values[k] * values[j] + dp[k][j]);
            }
        }
        return dp[0][n - 1];
    }
}
