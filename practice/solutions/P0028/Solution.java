class Solution {
    public int strStr(String haystack, String needle) {
        int n = haystack.length(), m = needle.length();
        int[] pi = prefixFunction(needle);
        Trace.row("i", "-", "pi", pi.clone()); // @trace
        // Invariant: before haystack[i] is read, j is the length of the longest prefix of needle
        // that ends at haystack[i - 1], and j < m.
        for (int i = 0, j = 0; i < n; i++) {
            while (j > 0 && haystack.charAt(i) != needle.charAt(j)) j = pi[j - 1];   // fall back
            if (haystack.charAt(i) == needle.charAt(j)) j++;
            Trace.row("i", i, "haystack[i]", haystack.charAt(i), "j", j, "matched", needle.substring(0, j)); // @trace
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
