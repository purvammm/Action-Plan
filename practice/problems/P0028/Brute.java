class Brute {
    // Try every start and compare character by character: O((n - m + 1) * m).
    public int strStr(String haystack, String needle) {
        int n = haystack.length(), m = needle.length();
        for (int start = 0; start + m <= n; start++) {
            int k = 0;
            while (k < m && haystack.charAt(start + k) == needle.charAt(k)) k++;
            if (k == m) return start;
        }
        return -1;
    }
}
