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
                if (a == text2.charAt(j - 1)) dp[i][j] = dp[i - 1][j - 1] + 1;    // the two last letters pair up
                else dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);            // one of them is left out
            }
            Trace.row("step", "fill row " + i, "text1[i-1]", a, "dp[i][0..m]", dp[i].clone()); // @trace
        }
        StringBuilder lcs = new StringBuilder();                                   // @trace
        for (int i = n, j = m; i > 0 && j > 0; ) {                                 // @trace
            String cell = "(" + i + ", " + j + ")", pair = text1.charAt(i - 1) + " vs " + text2.charAt(j - 1); // @trace
            if (text1.charAt(i - 1) == text2.charAt(j - 1)) { lcs.insert(0, text1.charAt(i - 1)); i--; j--; Trace.row("step", "walk back", "cell (i, j)", cell, "letters", pair, "move", "diagonal: keep the letter", "LCS so far", lcs.toString()); } // @trace
            else if (dp[i - 1][j] >= dp[i][j - 1]) { i--; Trace.row("step", "walk back", "cell (i, j)", cell, "letters", pair, "move", "up: drop the letter of text1", "LCS so far", lcs.toString()); } // @trace
            else { j--; Trace.row("step", "walk back", "cell (i, j)", cell, "letters", pair, "move", "left: drop the letter of text2", "LCS so far", lcs.toString()); } // @trace
        }                                                                          // @trace
        return dp[n][m];
    }
}
