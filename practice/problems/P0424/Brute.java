class Brute {
    // Every window, with counts extended one letter at a time: O(n^2 * 26) time.
    public int characterReplacement(String s, int k) {
        int best = 0;
        for (int i = 0; i < s.length(); i++) {
            int[] count = new int[26];
            for (int j = i; j < s.length(); j++) {
                count[s.charAt(j) - 'A']++;
                int max = 0;
                for (int c : count) max = Math.max(max, c);
                if (j - i + 1 - max <= k) best = Math.max(best, j - i + 1);
            }
        }
        return best;
    }
}
