class Solution {
    public int longestPalindromeSubseq(String s) {
        int n = s.length();
        // dp[i][j]: the length of the longest palindromic subsequence of s[i..j], both ends included.
        // Cells with i > j stand for an empty interval and stay 0.
        int[][] dp = new int[n][n];
        // Invariant: when row i is filled, every row below it (the intervals that start later) is final.
        for (int i = n - 1; i >= 0; i--) {
            dp[i][i] = 1;                                         // one letter is a palindrome
            for (int j = i + 1; j < n; j++) {
                if (s.charAt(i) == s.charAt(j)) dp[i][j] = dp[i + 1][j - 1] + 2;   // the two ends wrap the inside
                else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j - 1]);           // one end is left out
                Trace.row("i", i, "j", j, "s[i..j]", s.substring(i, j + 1), "ends", s.charAt(i) + " " + s.charAt(j), "rule", s.charAt(i) == s.charAt(j) ? "equal: inside + 2" : "differ: drop an end", "dp[i][j]", dp[i][j]); // @trace
            }
        }
        return dp[0][n - 1];
    }
}
