class Brute {
    // Tries every subsequence of the shorter string (a bit mask) and keeps the longest one that is
    // also a subsequence of the other string. 2^min(n, m) masks: fine for short strings only.
    public int longestCommonSubsequence(String text1, String text2) {
        boolean swap = text1.length() > text2.length();
        String a = swap ? text2 : text1, b = swap ? text1 : text2;
        int best = 0;
        for (int mask = 0; mask < (1 << a.length()); mask++) {
            if (Integer.bitCount(mask) <= best) continue;
            int j = 0;                                    // next unused position in b
            boolean inB = true;
            for (int i = 0; i < a.length() && inB; i++) {
                if ((mask >> i & 1) == 0) continue;
                while (j < b.length() && b.charAt(j) != a.charAt(i)) j++;
                if (j == b.length()) inB = false;
                else j++;
            }
            if (inB) best = Integer.bitCount(mask);
        }
        return best;
    }
}
