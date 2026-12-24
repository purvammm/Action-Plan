// Mirror of the stack/histogram engine (src/app/widgets/stack.js): the largest rectangle in a
// histogram with a stack of bar indices whose heights increase from bottom to top (LeetCode 84),
// as in the reference solution of P0084: a height-0 bar at i = n empties the stack; each popped
// bar's rectangle spans from just after the bar below it to i - 1.
// Check: node tools/verify-widgets.mjs --only stack/histogram
import java.util.*;

class Histogram {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> largestRectangleArea(in.ints("heights")));
    }

    // @code-start
    static int largestRectangleArea(int[] heights) {
        int n = heights.length, best = 0;
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        Steps.after("Start with an empty stack", "best", best, "stack", stack); // @step
        for (int i = 0; i <= n; i++) {
            int h = i == n ? 0 : heights[i];
            while (!stack.isEmpty() && heights[stack.peek()] >= h) {
                int height = heights[stack.pop()];
                Steps.after("Pop the bars that h stops, or push i", "i", i, "h", h, "height", height, "best", best, "stack", stack); // @step
                int left = stack.isEmpty() ? -1 : stack.peek();
                int width = i - left - 1;
                best = Math.max(best, height * width);
                Steps.after("Measure the popped bar's rectangle", "i", i, "h", h, "height", height, "left", left, "width", width, "best", best, "stack", stack); // @step
            }
            stack.push(i);
            Steps.after("Pop the bars that h stops, or push i", "i", i, "h", h, "best", best, "stack", stack); // @step
        }
        Steps.before("Return the largest area", "best", best, "stack", stack); // @step
        return best;
    }
    // @code-end
}
