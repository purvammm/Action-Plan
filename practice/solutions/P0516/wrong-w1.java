// Wrong version w1 of P0516: Filling the rows from the top (generated from the reference by tools/run-java.mjs)
class Solution {
    public int longestPalindromeSubseq(String s) {
        int n = s.length();
        // dp[i][j]: the length of the longest palindromic subsequence of s[i..j], both ends included.
        // Cells with i > j stand for an empty interval and stay 0.
        int[][] dp = new int[n][n];
        // Invariant: when row i is filled, every row below it (the intervals that start later) is final.
        for (int i = 0; i < n; i++) {
            dp[i][i] = 1;                                         // one letter is a palindrome
            for (int j = i + 1; j < n; j++) {
                if (s.charAt(i) == s.charAt(j)) dp[i][j] = dp[i + 1][j - 1] + 2;   // the two ends wrap the inside
                else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j - 1]);           // one end is left out
            }
        }
        return dp[0][n - 1];
    }
}
