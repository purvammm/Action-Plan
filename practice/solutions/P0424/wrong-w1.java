// Wrong version w1 of P0424: Shrinking a window that is still valid (generated from the reference by tools/run-java.mjs)
class Solution {
    public int characterReplacement(String s, int k) {
        int[] count = new int[26];
        int left = 0, best = 0;
        // Invariant: after the inner loop, s[left..right] can become one repeated letter with at most
        // k changes (its length minus its most frequent letter's count is at most k), and no window
        // ending at right that starts before left can.
        for (int right = 0; right < s.length(); right++) {
            count[s.charAt(right) - 'A']++;                                    // expand
            while (right - left + 1 - mostFrequent(count) >= k) {
                count[s.charAt(left) - 'A']--;                                 // shrink
                left++;
            }
            best = Math.max(best, right - left + 1);                           // record
        }
        return best;
    }

    private static int mostFrequent(int[] count) {
        int max = 0;
        for (int c : count) max = Math.max(max, c);
        return max;
    }
}
