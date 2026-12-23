// Wrong version w2 of P0003: Jumping to an old copy that is no longer in the window (generated from the reference by tools/run-java.mjs)
class Solution {
    public int lengthOfLongestSubstring(String s) {
        int[] last = new int[128];
        java.util.Arrays.fill(last, -1);
        int left = 0, best = 0;
        for (int right = 0; right < s.length(); right++) {
            char c = s.charAt(right);
            if (last[c] != -1) left = last[c] + 1;      // may move left backwards
            last[c] = right;
            best = Math.max(best, right - left + 1);
        }
        return best;
    }
}
