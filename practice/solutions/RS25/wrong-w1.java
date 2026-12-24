// Wrong version w1 of RS25: Counting a replacement as one change (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minEdits(String[] oldStops, String[] newStops) {
        int n = oldStops.length, m = newStops.length;
        int[][] dp = new int[n + 1][m + 1];
        for (int i = 0; i <= n; i++) dp[i][0] = i;
        for (int j = 0; j <= m; j++) dp[0][j] = j;
        for (int i = 1; i <= n; i++)
            for (int j = 1; j <= m; j++)
                dp[i][j] = oldStops[i - 1].equals(newStops[j - 1]) ? dp[i - 1][j - 1]
                         : 1 + Math.min(dp[i - 1][j - 1], Math.min(dp[i - 1][j], dp[i][j - 1]));   // replace costs 1
        return dp[n][m];
    }
}
