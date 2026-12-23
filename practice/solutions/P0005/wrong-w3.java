// Wrong version w3 of P0005: The longest common substring with the reverse (generated from the reference by tools/run-java.mjs)
class Solution {
    public String longestPalindrome(String s) {
        String r = new StringBuilder(s).reverse().toString();
        int n = s.length(), bestLen = 0, bestEnd = 0;
        int[][] common = new int[n + 1][n + 1];   // longest common suffix of s[0..i) and r[0..j)
        for (int i = 1; i <= n; i++) {
            for (int j = 1; j <= n; j++) {
                if (s.charAt(i - 1) == r.charAt(j - 1)) {
                    common[i][j] = common[i - 1][j - 1] + 1;
                    if (common[i][j] > bestLen) {
                        bestLen = common[i][j];
                        bestEnd = i;
                    }
                }
            }
        }
        return s.substring(bestEnd - bestLen, bestEnd);
    }
}
