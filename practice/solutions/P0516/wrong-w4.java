// Wrong version w4 of P0516: The plain recursion on the two ends (generated from the reference by tools/run-java.mjs)
class Solution {
    public int longestPalindromeSubseq(String s) {
        return lps(s, 0, s.length() - 1);
    }

    private int lps(String s, int i, int j) {                 // the longest palindromic subsequence of s[i..j]
        if (i > j) return 0;
        if (i == j) return 1;
        if (s.charAt(i) == s.charAt(j)) return 2 + lps(s, i + 1, j - 1);
        return Math.max(lps(s, i + 1, j), lps(s, i, j - 1));
    }
}
