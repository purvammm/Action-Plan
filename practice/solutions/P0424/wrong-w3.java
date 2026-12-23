// Wrong version w3 of P0424: Trying every window (generated from the reference by tools/run-java.mjs)
class Solution {
    public int characterReplacement(String s, int k) {
        int best = 0;
        for (int i = 0; i < s.length(); i++) {
            int[] count = new int[26];
            int max = 0;
            for (int j = i; j < s.length(); j++) {
                max = Math.max(max, ++count[s.charAt(j) - 'A']);
                if (j - i + 1 - max <= k) best = Math.max(best, j - i + 1);
            }
        }
        return best;
    }
}
