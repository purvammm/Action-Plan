// Wrong version w3 of P0076: Counting only lower-case letters (generated from the reference by tools/run-java.mjs)
class Solution {
    public String minWindow(String s, String t) {
        int[] need = new int[26];                          // assumes 'a' to 'z' only
        for (int i = 0; i < t.length(); i++) need[t.charAt(i) - 'a']++;
        int missing = t.length(), left = 0, bestStart = 0, bestLen = Integer.MAX_VALUE;
        for (int right = 0; right < s.length(); right++) {
            int c = s.charAt(right) - 'a';
            if (need[c] > 0) missing--;
            need[c]--;
            while (missing == 0) {
                if (right - left + 1 < bestLen) { bestStart = left; bestLen = right - left + 1; }
                int out = s.charAt(left++) - 'a';
                need[out]++;
                if (need[out] > 0) missing++;
            }
        }
        return bestLen == Integer.MAX_VALUE ? "" : s.substring(bestStart, bestStart + bestLen);
    }
}
