// Wrong version w4 of P0076: Restarting from every start (generated from the reference by tools/run-java.mjs)
class Solution {
    public String minWindow(String s, String t) {
        int[] need = new int[128];
        for (char c : t.toCharArray()) need[c]++;
        int bestStart = 0, bestLen = Integer.MAX_VALUE;
        for (int i = 0; i < s.length(); i++) {
            int[] have = new int[128];
            int covered = 0;
            for (int j = i; j < s.length(); j++) {
                char c = s.charAt(j);
                if (++have[c] <= need[c]) covered++;
                if (covered == t.length()) {
                    if (j - i + 1 < bestLen) { bestStart = i; bestLen = j - i + 1; }
                    break;
                }
            }
        }
        return bestLen == Integer.MAX_VALUE ? "" : s.substring(bestStart, bestStart + bestLen);
    }
}
