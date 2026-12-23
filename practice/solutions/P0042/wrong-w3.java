// Wrong version w3 of P0042: Only the left wall (generated from the reference by tools/run-java.mjs)
class Solution {
    public int trap(int[] height) {
        int leftMax = 0, water = 0;
        for (int h : height) {
            leftMax = Math.max(leftMax, h);
            water += leftMax - h;              // assumes a wall this tall on the right
        }
        return water;
    }
}
