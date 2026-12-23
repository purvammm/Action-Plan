class Solution {
    public int lengthOfLongestSubstring(String s) {
        int[] count = new int[128];                  // letters, digits, symbols and spaces are all ASCII
        int left = 0, best = 0;
        // Invariant: after the inner loop, s[left..right] has no repeated character, and no window
        // ending at right that starts before left is free of repeats.
        for (int right = 0; right < s.length(); right++) {
            char c = s.charAt(right);
            count[c]++;                                           // expand
            int before = left; // @trace
            while (count[c] > 1) count[s.charAt(left++)]--;       // shrink until c is unique again
            best = Math.max(best, right - left + 1);              // record
            Trace.row("right", right, "s[right]", c, "removed", s.substring(before, left), "left", left, "window", s.substring(left, right + 1), "best", best); // @trace
        }
        return best;
    }
}
