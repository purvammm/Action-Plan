// Wrong version w1 of P0011: Moving the taller end (generated from the reference by tools/run-java.mjs)
class Solution {
    public int maxArea(int[] height) {
        int lo = 0, hi = height.length - 1, best = 0;
        // Invariant: every pair (i, j) with i < lo or j > hi has an area of at most best.
        while (lo < hi) {
            int area = (hi - lo) * Math.min(height[lo], height[hi]);
            best = Math.max(best, area);
            if (height[lo] < height[hi]) hi--;
            else lo++;
        }
        return best;
    }
}
