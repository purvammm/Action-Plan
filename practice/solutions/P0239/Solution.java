import java.util.*;

class Solution {
    public int[] maxSlidingWindow(int[] nums, int k) {
        int n = nums.length;
        int[] result = new int[n - k + 1];
        ArrayDeque<Integer> window = new ArrayDeque<>();      // indices of the candidates for the maximum
        // Invariant: after step i, window holds, in increasing index order, exactly the indices j in
        // (i - k, i] with nums[j] > every later value up to i; so their values fall and the front is the maximum.
        for (int i = 0; i < n; i++) {
            while (!window.isEmpty() && nums[window.peekLast()] <= nums[i]) window.pollLast();   // never a maximum again
            window.offerLast(i);
            if (window.peekFirst() <= i - k) window.pollFirst();                                // it has left the window
            if (i >= k - 1) result[i - k + 1] = nums[window.peekFirst()];
            Trace.row("i", i, "nums[i]", nums[i], "deque (indices, front first)", new ArrayList<>(window), "values in the deque", window.stream().map(j -> nums[j]).toList(), "window maximum", i >= k - 1 ? nums[window.peekFirst()] : "-"); // @trace
        }
        return result;
    }
}
