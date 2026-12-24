// Wrong version w4 of P0084: Expanding left and right from every bar (generated from the reference by tools/run-java.mjs)
class Solution {
    public int largestRectangleArea(int[] heights) {
        int n = heights.length, best = 0;
        for (int i = 0; i < n; i++) {
            int left = i, right = i;
            while (left > 0 && heights[left - 1] >= heights[i]) left--;        // widen while not lower
            while (right < n - 1 && heights[right + 1] >= heights[i]) right++;
            best = Math.max(best, heights[i] * (right - left + 1));
        }
        return best;
    }
}
