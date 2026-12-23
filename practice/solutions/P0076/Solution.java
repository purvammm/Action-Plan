class Solution {
    public String minWindow(String s, String t) {
        int[] need = new int[128];                    // copies of each character the window still lacks
        for (int i = 0; i < t.length(); i++) need[t.charAt(i)]++;
        int missing = t.length();                     // characters of t not yet covered, with duplicates
        int left = 0, bestStart = 0, bestLen = Integer.MAX_VALUE;
        // Invariant: need[c] = (copies of c in t) - (copies of c in s[left..right]), which is negative
        // for extra copies, and missing = the sum of the positive need[c]. The window covers t
        // exactly when missing == 0.
        for (int right = 0; right < s.length(); right++) {
            char c = s.charAt(right);
            if (need[c] > 0) missing--;               // c was still needed
            need[c]--;                                // expand
            while (missing == 0) {                    // the window covers t: record, then shrink
                if (right - left + 1 < bestLen) {
                    bestStart = left;
                    bestLen = right - left + 1;
                }
                char out = s.charAt(left++);
                need[out]++;
                if (need[out] > 0) missing++;         // the window lost a character it needed
            }
            Trace.row("right", right, "s[right]", c, "missing", missing, "left", left, "window", s.substring(left, right + 1), "best so far", bestLen == Integer.MAX_VALUE ? "" : s.substring(bestStart, bestStart + bestLen)); // @trace
        }
        return bestLen == Integer.MAX_VALUE ? "" : s.substring(bestStart, bestStart + bestLen);
    }
}
