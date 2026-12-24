import java.util.*;

class Solution {
    private static final int MOD = 1_000_000_007;

    public int sumSubarrayMins(int[] arr) {
        int n = arr.length;
        int[] left = new int[n], right = new int[n];      // choices for the left end and the right end
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        // Left to right, popping values >= arr[i]: the top is then the nearest index on the left with a
        // strictly smaller value, so arr[i] stays the minimum while the start moves over equal values.
        for (int i = 0; i < n; i++) {
            while (!stack.isEmpty() && arr[stack.peek()] >= arr[i]) stack.pop();
            left[i] = i - (stack.isEmpty() ? -1 : stack.peek());
            stack.push(i);
        }
        stack.clear();
        // Right to left, popping only values > arr[i]: the top is the nearest index on the right with a
        // smaller OR EQUAL value, so a minimum that appears twice is credited to its rightmost copy only.
        for (int i = n - 1; i >= 0; i--) {
            while (!stack.isEmpty() && arr[stack.peek()] > arr[i]) stack.pop();
            right[i] = (stack.isEmpty() ? n : stack.peek()) - i;
            stack.push(i);
        }
        // Invariant: sum is the total, modulo MOD, of the minimums of the subarrays credited to indices before i.
        long sum = 0;
        for (int i = 0; i < n; i++) {
            long contribution = (long) arr[i] * left[i] * right[i];   // up to about 7 * 10^12: needs long
            sum = (sum + contribution) % MOD;
            Trace.row("i", i, "arr[i]", arr[i], "left choices", left[i], "right choices", right[i], "contribution", contribution, "sum", sum); // @trace
        }
        return (int) sum;
    }
}
