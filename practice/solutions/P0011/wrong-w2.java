// Wrong version w2 of P0011: Counting lines instead of gaps (generated from the reference by tools/run-java.mjs)
class Solution {
    public int maxArea(int[] height) {
        int lo = 0, hi = height.length - 1, best = 0;
        // Invariant: every pair (i, j) with i < lo or j > hi has an area of at most best.
        while (lo < hi) {
            int area = (hi - lo + 1) * Math.min(height[lo], height[hi]);
            best = Math.max(best, area);
            if (height[lo] < height[hi]) lo++;     // lo cannot do better with any closer partner
            else hi--;                             // hi cannot do better with any closer partner
        }
        return best;
    }
}
