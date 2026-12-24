// Wrong version w1 of P0084: No height-0 bar at the end (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int largestRectangleArea(int[] heights) {
        int n = heights.length, best = 0;
        ArrayDeque<Integer> stack = new ArrayDeque<>();           // bar indices
        // Invariant: the stack holds the bars before i that may still extend to the right, with heights
        // strictly increasing from bottom to top; the bar below each one is its nearest lower bar on the left.
        for (int i = 0; i < n; i++) {
            int h = heights[i];                                   // nothing empties the stack at the end
            while (!stack.isEmpty() && heights[stack.peek()] >= h) {
                int height = heights[stack.pop()];
                int left = stack.isEmpty() ? -1 : stack.peek();   // the nearest lower bar on the left
                best = Math.max(best, height * (i - left - 1));   // bars left+1 .. i-1 are all >= height
            }
            stack.push(i);
        }
        return best;
    }
}
