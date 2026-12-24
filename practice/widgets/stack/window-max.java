// Mirror of the stack/window-max engine (src/app/widgets/stack.js): the sliding window maximum
// with a deque of indices whose values fall from front to back (LeetCode 239), as in the
// reference solution of P0239, one statement per line. The deque is recorded front first.
// Check: node tools/verify-widgets.mjs --only stack/window-max
import java.util.*;

class WindowMax {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> maxSlidingWindow(in.ints("nums"), in.integer("k")));
    }

    // @code-start
    static int[] maxSlidingWindow(int[] nums, int k) {
        int n = nums.length;
        int[] result = new int[n - k + 1];
        ArrayDeque<Integer> window = new ArrayDeque<>();
        Steps.after("Start with an empty deque", "k", k, "result", result, "window", window); // @step
        for (int i = 0; i < n; i++) {
            while (!window.isEmpty() && nums[window.peekLast()] <= nums[i]) {
                window.pollLast();
                Steps.after("Drop smaller values from the back", "i", i, "result", result, "window", window); // @step
            }
            window.offerLast(i);
            Steps.after("Drop smaller values from the back", "i", i, "result", result, "window", window); // @step
            if (window.peekFirst() <= i - k) {
                window.pollFirst();
                Steps.after("Drop the front once it leaves the window", "i", i, "result", result, "window", window); // @step
            }
            if (i >= k - 1) {
                result[i - k + 1] = nums[window.peekFirst()];
                Steps.after("Read the maximum at the front", "i", i, "result", result, "window", window); // @step
            }
        }
        Steps.before("Return the maxima", "result", result, "window", window); // @step
        return result;
    }
    // @code-end
}
