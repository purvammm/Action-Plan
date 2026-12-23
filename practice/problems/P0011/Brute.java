class Brute {
    // Measure every pair of lines: O(n^2) time, O(1) space.
    public int maxArea(int[] height) {
        int best = 0;
        for (int i = 0; i < height.length; i++)
            for (int j = i + 1; j < height.length; j++)
                best = Math.max(best, (j - i) * Math.min(height[i], height[j]));
        return best;
    }
}
