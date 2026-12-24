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
                int height = heights[stack.pop()];
                int left = stack.isEmpty() ? -1 : stack.peek();   // the nearest lower bar on the left
                best = Math.max(best, height * (i - left - 1));   // bars left+1 .. i-1 are all >= height
                Trace.row("i", i, "height × width", height + " × " + (i - left - 1), "area", height * (i - left - 1), "best", best, "stack after the pop (top first)", new ArrayList<>(stack)); // @trace
            }
            stack.push(i);
        }
        return best;
    }
}
