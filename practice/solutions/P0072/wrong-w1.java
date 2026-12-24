// Wrong version w1 of P0072: Forgetting the replace move (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minDistance(String word1, String word2) {
        int n = word1.length(), m = word2.length();
        // dp[i][j]: the fewest operations that turn word1[0..i) into word2[0..j).
        int[][] dp = new int[n + 1][m + 1];
        for (int i = 0; i <= n; i++) dp[i][0] = i;            // delete all i letters
        for (int j = 0; j <= m; j++) dp[0][j] = j;            // insert all j letters
        // Invariant: when cell (i, j) is filled, the cells above it, to its left and diagonally
        // above-left already hold their final values.
        for (int i = 1; i <= n; i++) {
            for (int j = 1; j <= m; j++) {
                if (word1.charAt(i - 1) == word2.charAt(j - 1)) dp[i][j] = dp[i - 1][j - 1];   // keep the letter
                else dp[i][j] = 1 + Math.min(dp[i - 1][j],          // delete word1's letter
                                             dp[i][j - 1]);         // insert word2's letter
            }
        }
        return dp[n][m];
    }
}
