import java.util.HashMap;
import java.util.Map;

// The "fix the bug" task of lesson 6.5: the counting step drops one start per right.
public class CountBug {
    static long count(int[] nums, int k, boolean buggy) {
        int left = 0;
        long count = 0;
        Map<Integer, Integer> freq = new HashMap<>();
        for (int right = 0; right < nums.length; right++) {
            freq.merge(nums[right], 1, Integer::sum);
            while (freq.size() > k) {
                int out = nums[left++];
                if (freq.merge(out, -1, Integer::sum) == 0) freq.remove(out);
            }
            count += buggy ? right - left : right - left + 1;
        }
        return count;
    }

    public static void main(String[] args) {
        int[] nums = {5, 5, 5};
        System.out.println("buggy: " + count(nums, 1, true) + ", fixed: " + count(nums, 1, false));
    }
}
