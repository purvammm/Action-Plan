// Wrong version w2 of P0084: Measuring the width from the popped bar (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int largestRectangleArea(int[] heights) {
        int n = heights.length, best = 0;
        ArrayDeque<Integer> stack = new ArrayDeque<>();           // bar indices
        // Invariant: the stack holds the bars before i that may still extend to the right, with heights
        // strictly increasing from bottom to top; the bar below each one is its nearest lower bar on the left.
        for (int i = 0; i <= n; i++) {
            int h = i == n ? 0 : heights[i];                      // a height-0 bar at the end empties the stack
            while (!stack.isEmpty() && heights[stack.peek()] >= h) {
                int top = stack.pop();
                int height = heights[top];
                best = Math.max(best, height * (i - top));        // width measured from the popped bar only
            }
            stack.push(i);
        }
        return best;
    }
}
