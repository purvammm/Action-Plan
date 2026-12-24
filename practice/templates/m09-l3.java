class PalindromeTemplates {
    // Is s[lo..hi] a palindrome? Two pointers move inwards.
    // Invariant: every pair outside [lo, hi] has matched.
    static boolean isPalindrome(String s, int lo, int hi) {
        while (lo < hi) {
            if (s.charAt(lo) != s.charAt(hi)) return false;
            lo++;
            hi--;
        }
        return true;
    }

    // Grow outwards from the centre s[lo..hi] (lo == hi: odd centre; hi == lo + 1: even centre).
    // Invariant: s[lo + 1 .. hi - 1] is a palindrome; after the loop it is the longest one with
    // this centre, so its length is hi - lo - 1 (both ends have gone one step too far).
    static int expand(String s, int lo, int hi) {
        while (lo >= 0 && hi < s.length() && s.charAt(lo) == s.charAt(hi)) {
            lo--;
            hi++;
        }
        return hi - lo - 1;
    }

    // Longest palindromic substring: try all 2n - 1 centres.
    // Invariant: s[bestStart, bestStart + bestLen) is the longest palindrome centred before c.
    static String longestPalindrome(String s) {
        if (s.isEmpty()) return s;
        int bestStart = 0, bestLen = 1;
        for (int c = 0; c < s.length(); c++) {
            int len = Math.max(expand(s, c, c), expand(s, c, c + 1));
            if (len > bestLen) {
                bestLen = len;
                bestStart = c - (len - 1) / 2;          // works for odd and even lengths
            }
        }
        return s.substring(bestStart, bestStart + bestLen);
    }

    // Count palindromic substrings: each successful step of an expansion is one more palindrome.
    static long countPalindromes(String s) {
        long count = 0;
        for (int c = 0; c < s.length(); c++) {
            count += (expand(s, c, c) + 1) / 2;         // odd centre: lengths 1, 3, 5, ...
            count += expand(s, c, c + 1) / 2;           // even centre: lengths 2, 4, ...
        }
        return count;
    }

    // What varies: which characters count (letters and digits only, case ignored) and whether one
    // mismatch may be skipped (Valid Palindrome II: test s[lo + 1..hi] and s[lo..hi - 1]).
    static boolean isPalindromeIgnoringOthers(String s) {
        int i = 0, j = s.length() - 1;
        while (i < j) {
            if (!Character.isLetterOrDigit(s.charAt(i))) { i++; continue; }
            if (!Character.isLetterOrDigit(s.charAt(j))) { j--; continue; }
            if (Character.toLowerCase(s.charAt(i)) != Character.toLowerCase(s.charAt(j))) return false;
            i++;
            j--;
        }
        return true;
    }
}
