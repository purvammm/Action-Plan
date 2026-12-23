// Wrong version w1 of P0042: Adding water before raising the wall (generated from the reference by tools/run-java.mjs)
class Solution {
    public int trap(int[] height) {
        int lo = 0, hi = height.length - 1;
        int leftMax = 0, rightMax = 0, water = 0;
        // Invariant: leftMax = max(height[0..lo)), rightMax = max(height(hi..n-1]), water holds the
        // water above every bar outside [lo, hi], and no bar outside [lo, hi] is taller than the
        // tallest bar inside it.
        while (lo < hi) {
            if (height[lo] < height[hi]) {             // a wall at least this tall stands on the right
                water += leftMax - height[lo];
                leftMax = Math.max(leftMax, height[lo]);
                lo++;
            } else {
                water += rightMax - height[hi];
                rightMax = Math.max(rightMax, height[hi]);
                hi--;
            }
        }
        return water;                                  // the last bar is the tallest: it holds nothing
    }
}
