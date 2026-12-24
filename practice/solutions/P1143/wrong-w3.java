// Wrong version w3 of P1143: One row without saving the diagonal (generated from the reference by tools/run-java.mjs)
class Solution {
    public int longestCommonSubsequence(String text1, String text2) {
        int m = text2.length();
        int[] dp = new int[m + 1];                            // one row, reused for every i
        for (int i = 1; i <= text1.length(); i++) {
            for (int j = 1; j <= m; j++) {
                if (text1.charAt(i - 1) == text2.charAt(j - 1)) dp[j] = dp[j - 1] + 1;   // dp[j - 1] is already row i
                else dp[j] = Math.max(dp[j], dp[j - 1]);
            }
        }
        return dp[m];
    }
}
