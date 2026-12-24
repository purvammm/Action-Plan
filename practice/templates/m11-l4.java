import java.util.ArrayDeque;

// Lesson 11.4 · Monotonic stack applications. Most of them fix one element as "the limiting one"
// (the lowest bar, the minimum, the slowest train ahead) and need the nearest element on each side
// that beats it; two monotonic stacks, or one pass that pops, give every boundary in O(n).
class MonotonicApplications {

    // Largest rectangle in a histogram. Invariant: the stack holds the bars before i that may still
    // extend to the right, heights strictly increasing from bottom to top; the bar below each one is
    // its nearest lower bar on the left. A bar is measured when a bar no taller arrives.
    static long largestRectangle(int[] heights) {
        int n = heights.length;
        long best = 0;
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        for (int i = 0; i <= n; i++) {
            int h = i == n ? 0 : heights[i];                        // a height-0 bar at the end pops all
            while (!stack.isEmpty() && heights[stack.peek()] >= h) {
                int height = heights[stack.pop()];
                int left = stack.isEmpty() ? -1 : stack.peek();     // the nearest lower bar on the left
                best = Math.max(best, (long) height * (i - left - 1));   // bars left + 1 .. i - 1
            }
            stack.push(i);
        }
        return best;
    }

    // Boundaries for the contribution technique with ties broken by position: prev[i] is the nearest
    // index to the left with a STRICTLY smaller value, next[i] the nearest to the right with a
    // SMALLER OR EQUAL value (-1 and n when there is none). Then arr[i] is the minimum of exactly
    // (i - prev[i]) * (next[i] - i) subarrays, and every subarray is counted once, by the rightmost
    // copy of its minimum. One side strict, the other not: never both the same.
    static int[][] minBoundaries(int[] arr) {
        int n = arr.length;
        int[] prev = new int[n], next = new int[n];
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        for (int i = 0; i < n; i++) {
            while (!stack.isEmpty() && arr[stack.peek()] >= arr[i]) stack.pop();   // not strictly smaller
            prev[i] = stack.isEmpty() ? -1 : stack.peek();
            stack.push(i);
        }
        stack.clear();
        for (int i = n - 1; i >= 0; i--) {
            while (!stack.isEmpty() && arr[stack.peek()] > arr[i]) stack.pop();    // not smaller or equal
            next[i] = stack.isEmpty() ? n : stack.peek();
            stack.push(i);
        }
        return new int[][]{prev, next};
    }

    // Sum of the minimums of all subarrays, modulo 1 000 000 007 (LeetCode 907).
    static long sumOfSubarrayMinimums(int[] arr) {
        final long MOD = 1_000_000_007L;
        int[][] b = minBoundaries(arr);
        long total = 0;
        for (int i = 0; i < arr.length; i++) {
            long count = (long) (i - b[0][i]) * (b[1][i] - i);            // long before multiplying
            total = (total + arr[i] % MOD * (count % MOD)) % MOD;          // what varies: the quantity added
        }
        return total;
    }

    // Online span: how many consecutive values up to and including today are <= today's value.
    // Invariant: (value, span) pairs with values strictly decreasing from bottom to top.
    static final class Span {
        private final ArrayDeque<int[]> stack = new ArrayDeque<>();

        int next(int value) {
            int span = 1;
            while (!stack.isEmpty() && stack.peek()[0] <= value) span += stack.pop()[1];
            stack.push(new int[]{value, span});
            return span;
        }
    }
}
