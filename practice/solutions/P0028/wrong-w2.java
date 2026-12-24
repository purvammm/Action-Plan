// Wrong version w2 of P0028: Falling back once instead of until it fits (generated from the reference by tools/run-java.mjs)
class Solution {
    public int strStr(String haystack, String needle) {
        int n = haystack.length(), m = needle.length();
        int[] pi = prefixFunction(needle);
        // Invariant: before haystack[i] is read, j is the length of the longest prefix of needle
        // that ends at haystack[i - 1], and j < m.
        for (int i = 0, j = 0; i < n; i++) {
            if (j > 0 && haystack.charAt(i) != needle.charAt(j)) j = pi[j - 1];      // fall back once
            if (haystack.charAt(i) == needle.charAt(j)) j++;
            if (j == m) return i - m + 1;                    // the match ends at i
        }
        return -1;
    }

    // pi[q] is the length of the longest proper prefix of s[0..q] that is also a suffix of it.
    private static int[] prefixFunction(String s) {
        int[] pi = new int[s.length()];
        for (int q = 1, k = 0; q < s.length(); q++) {
            while (k > 0 && s.charAt(q) != s.charAt(k)) k = pi[k - 1];
            if (s.charAt(q) == s.charAt(k)) k++;
            pi[q] = k;
        }
        return pi;
    }
}
