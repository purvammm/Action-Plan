// Wrong version w1 of P0239: Removing the expired maximum one step late (generated from the reference by tools/run-java.mjs)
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
            if (window.peekFirst() < i - k) window.pollFirst();                                 // one step too late
            if (i >= k - 1) result[i - k + 1] = nums[window.peekFirst()];
        }
        return result;
    }
}
