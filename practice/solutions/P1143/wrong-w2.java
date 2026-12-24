// Wrong version w2 of P1143: Extending the larger neighbour on a match (generated from the reference by tools/run-java.mjs)
class Solution {
    public int longestCommonSubsequence(String text1, String text2) {
        int n = text1.length(), m = text2.length();
        // dp[i][j]: the length of a longest common subsequence of text1[0..i) and text2[0..j).
        // Row 0 and column 0 stay 0: an empty prefix has nothing in common with anything.
        int[][] dp = new int[n + 1][m + 1];
        // Invariant: when cell (i, j) is filled, the cells above it, to its left and diagonally
        // above-left already hold their final values.
        for (int i = 1; i <= n; i++) {
            char a = text1.charAt(i - 1);
            for (int j = 1; j <= m; j++) {
                if (a == text2.charAt(j - 1)) dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]) + 1;    // the two last letters pair up
                else dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);            // one of them is left out
            }
        }
        return dp[n][m];
    }
}
