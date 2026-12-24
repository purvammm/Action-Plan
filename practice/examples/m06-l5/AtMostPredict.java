import java.util.HashMap;
import java.util.Map;

// The "predict" task of lesson 6.5: count the subarrays of [1, 1, 2] with at most 1 distinct value.
public class AtMostPredict {
    public static void main(String[] args) {
        int[] nums = {1, 1, 2};
        int k = 1, left = 0;
        long count = 0;
        Map<Integer, Integer> freq = new HashMap<>();
        for (int right = 0; right < nums.length; right++) {
            freq.merge(nums[right], 1, Integer::sum);
            while (freq.size() > k) {
                int out = nums[left++];
                if (freq.merge(out, -1, Integer::sum) == 0) freq.remove(out);
            }
            count += right - left + 1;
        }
        System.out.println(count);
    }
}
