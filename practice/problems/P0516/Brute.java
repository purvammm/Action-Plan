class Brute {
    // Tries every subsequence (a bit mask) and keeps the longest one that reads the same both ways.
    // 2^n masks: fine for strings of up to about 18 letters.
    public int longestPalindromeSubseq(String s) {
        int n = s.length(), best = 0;
        char[] picked = new char[n];
        for (int mask = 1; mask < (1 << n); mask++) {
            if (Integer.bitCount(mask) <= best) continue;
            int len = 0;
            for (int i = 0; i < n; i++) if ((mask >> i & 1) == 1) picked[len++] = s.charAt(i);
            boolean palindrome = true;
            for (int a = 0, b = len - 1; a < b && palindrome; a++, b--) palindrome = picked[a] == picked[b];
            if (palindrome) best = len;
        }
        return best;
    }
}
