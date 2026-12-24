// Wrong version w2 of P0091: Accepting a two-digit piece with a leading zero (generated from the reference by tools/run-java.mjs)
class Solution {
    public int numDecodings(String s) {
        int twoBack = 0, oneBack = 1;                     // dp[i - 1] and dp[i]; dp[0] = 1 for the empty prefix
        // Invariant: before character i, oneBack = dp[i], the number of ways to decode s[0..i-1], and
        // twoBack = dp[i - 1] (read only when i >= 1).
        for (int i = 0; i < s.length(); i++) {
            int ways = 0;
            if (s.charAt(i) != '0') ways += oneBack;      // s[i] alone is a letter from 1 to 9
            if (i >= 1) {
                int two = (s.charAt(i - 1) - '0') * 10 + (s.charAt(i) - '0');
                if (two <= 26) ways += twoBack;   // s[i-1..i] is a letter from 10 to 26
            }
            twoBack = oneBack;
            oneBack = ways;
        }
        return oneBack;                                   // dp[n]
    }
}
