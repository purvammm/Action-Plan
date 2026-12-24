// Wrong version w2 of P0516: Longest palindromic substring instead of subsequence (generated from the reference by tools/run-java.mjs)
class Solution {
    public int longestPalindromeSubseq(String s) {
        int best = 0;
        for (int centre = 0; centre < 2 * s.length() - 1; centre++) {   // expand around every centre
            int lo = centre / 2, hi = lo + centre % 2;
            while (lo >= 0 && hi < s.length() && s.charAt(lo) == s.charAt(hi)) {
                lo--;
                hi++;
            }
            best = Math.max(best, hi - lo - 1);
        }
        return best;
    }
}
