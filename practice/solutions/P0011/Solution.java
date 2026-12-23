class Solution {
    public int maxArea(int[] height) {
        int lo = 0, hi = height.length - 1, best = 0;
        // Invariant: every pair (i, j) with i < lo or j > hi has an area of at most best.
        while (lo < hi) {
            int area = (hi - lo) * Math.min(height[lo], height[hi]);
            best = Math.max(best, area);
            Trace.row("lo", lo, "hi", hi, "height[lo]", height[lo], "height[hi]", height[hi], "area", area, "best", best, "move", height[lo] < height[hi] ? "lo++" : "hi--"); // @trace
            if (height[lo] < height[hi]) lo++;     // lo cannot do better with any closer partner
            else hi--;                             // hi cannot do better with any closer partner
        }
        return best;
    }
}
