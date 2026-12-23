// Wrong version w2 of P0042: Settling the taller end (generated from the reference by tools/run-java.mjs)
class Solution {
    public int trap(int[] height) {
        int lo = 0, hi = height.length - 1;
        int leftMax = 0, rightMax = 0, water = 0;
        // Invariant: leftMax = max(height[0..lo)), rightMax = max(height(hi..n-1]), water holds the
        // water above every bar outside [lo, hi], and no bar outside [lo, hi] is taller than the
        // tallest bar inside it.
        while (lo < hi) {
            if (height[lo] > height[hi]) {             // a wall at least this tall stands on the right
                leftMax = Math.max(leftMax, height[lo]);
                water += leftMax - height[lo];         // so the left wall alone decides bar lo
                lo++;
            } else {                                   // a wall at least this tall stands on the left
                rightMax = Math.max(rightMax, height[hi]);
                water += rightMax - height[hi];        // so the right wall alone decides bar hi
                hi--;
            }
        }
        return water;                                  // the last bar is the tallest: it holds nothing
    }
}
