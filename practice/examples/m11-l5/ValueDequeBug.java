import java.util.ArrayDeque;
import java.util.Arrays;

// The "fix the bug" task of lesson 11.5: a window-maximum deque that stores VALUES and expires the
// front when it equals the value leaving the window. Popping equal values from the back then lets an
// older copy's expiry remove a newer copy that is still inside the window.
public class ValueDequeBug {
    static int[] windowMax(int[] nums, int k, boolean fixed) {
        int[] result = new int[nums.length - k + 1];
        ArrayDeque<Integer> dq = new ArrayDeque<>();
        for (int i = 0; i < nums.length; i++) {
            if (fixed) {
                while (!dq.isEmpty() && dq.peekLast() < nums[i]) dq.pollLast();    // keep equal copies
            } else {
                while (!dq.isEmpty() && dq.peekLast() <= nums[i]) dq.pollLast();   // the bug
            }
            dq.offerLast(nums[i]);
            if (i >= k && dq.peekFirst() == nums[i - k]) dq.pollFirst();
            if (i >= k - 1) result[i - k + 1] = dq.peekFirst();
        }
        return result;
    }

    public static void main(String[] args) {
        int[] nums = {5, 5, 1};
        System.out.println("buggy: " + Arrays.toString(windowMax(nums, 2, false)) + ", fixed: " + Arrays.toString(windowMax(nums, 2, true)));
    }
}
