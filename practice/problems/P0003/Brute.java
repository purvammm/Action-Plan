class Brute {
    // From every start, extend until a character repeats: O(n * 128) time, O(1) space.
    public int lengthOfLongestSubstring(String s) {
        int best = 0;
        for (int i = 0; i < s.length(); i++) {
            boolean[] seen = new boolean[128];
            int j = i;
            while (j < s.length() && !seen[s.charAt(j)]) seen[s.charAt(j++)] = true;
            best = Math.max(best, j - i);
        }
        return best;
    }
}
