// Wrong version w1 of P0003: Shrinking only once (generated from the reference by tools/run-java.mjs)
class Solution {
    public int lengthOfLongestSubstring(String s) {
        int[] count = new int[128];                  // letters, digits, symbols and spaces are all ASCII
        int left = 0, best = 0;
        // Invariant: after the inner loop, s[left..right] has no repeated character, and no window
        // ending at right that starts before left is free of repeats.
        for (int right = 0; right < s.length(); right++) {
            char c = s.charAt(right);
            count[c]++;                                           // expand
            if (count[c] > 1) count[s.charAt(left++)]--;
            best = Math.max(best, right - left + 1);              // record
        }
        return best;
    }
}
