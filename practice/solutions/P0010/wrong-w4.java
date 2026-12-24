// Wrong version w4 of P0010: Comparing the element before a star literally (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean isMatch(String s, String p) {
        int n = s.length(), m = p.length();
        // dp[i][j]: whether the first i letters of s match the first j characters of p completely.
        boolean[][] dp = new boolean[n + 1][m + 1];
        dp[0][0] = true;                                          // the empty pattern matches the empty string
        for (int j = 2; j <= m; j++)                              // "a*", "a*b*", ... can match the empty string
            dp[0][j] = p.charAt(j - 1) == '*' && dp[0][j - 2];
        // Invariant: when cell (i, j) is filled, the rows above it and the cells to its left are final.
        for (int i = 1; i <= n; i++) {
            for (int j = 1; j <= m; j++) {
                char pc = p.charAt(j - 1);
                if (pc == '*') {
                    dp[i][j] = dp[i][j - 2]                                            // x* takes no copy
                            || (s.charAt(i - 1) == p.charAt(j - 2) && dp[i - 1][j]);   // or one more copy
                } else {
                    dp[i][j] = matches(s.charAt(i - 1), pc) && dp[i - 1][j - 1];      // one letter against one
                }
            }
        }
        return dp[n][m];
    }

    private static boolean matches(char letter, char patternChar) {
        return patternChar == '.' || patternChar == letter;
    }

}
