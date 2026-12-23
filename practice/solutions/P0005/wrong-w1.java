// Wrong version w1 of P0005: Trying only odd centres (generated from the reference by tools/run-java.mjs)
class Solution {
    public String longestPalindrome(String s) {
        int bestStart = 0, bestLen = 1;                       // one letter is always a palindrome
        // Invariant: s[bestStart, bestStart + bestLen) is the longest palindrome
        // centred at any of the centres 0..centre - 1 (odd and even).
        for (int centre = 0; centre < s.length(); centre++) {
            int odd = expand(s, centre, centre);              // "aba": the middle is one letter
            int len = odd;                                    // only odd lengths are tried
            if (len > bestLen) {
                bestLen = len;
                bestStart = centre - (len - 1) / 2;
            }
        }
        return s.substring(bestStart, bestStart + bestLen);
    }

    // Grows a palindrome outwards from s[lo..hi] while both ends match; returns its length.
    private int expand(String s, int lo, int hi) {
        while (lo >= 0 && hi < s.length() && s.charAt(lo) == s.charAt(hi)) {
            lo--;
            hi++;
        }
        return hi - lo - 1;                                   // the palindrome is s(lo, hi), both ends excluded
    }
}
