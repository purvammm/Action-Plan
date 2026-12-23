class Brute {
    // Count every booking's coach by rescanning the whole array: O(n^2) time, O(1) space.
    public int busiestCoach(int[] coaches) {
        int best = 0, bestCount = 0;
        for (int c : coaches) {
            int count = 0;
            for (int d : coaches) if (d == c) count++;
            if (count > bestCount || (count == bestCount && c < best)) { best = c; bestCount = count; }
        }
        return best;
    }
}
