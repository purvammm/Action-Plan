import java.util.ArrayDeque;
import java.util.Arrays;

// The "predict" task of lesson 11.5: the maximum of every window of size 3.
public class WindowMaxPredict {
    public static void main(String[] args) {
        int[] nums = {4, 2, 12, 3, 8, 1, 6};
        int k = 3;
        int[] result = new int[nums.length - k + 1];
        ArrayDeque<Integer> window = new ArrayDeque<>();
        for (int i = 0; i < nums.length; i++) {
            while (!window.isEmpty() && nums[window.peekLast()] <= nums[i]) window.pollLast();
            window.offerLast(i);
            if (window.peekFirst() <= i - k) window.pollFirst();
            if (i >= k - 1) result[i - k + 1] = nums[window.peekFirst()];
        }
        System.out.println(Arrays.toString(result));
    }
}
