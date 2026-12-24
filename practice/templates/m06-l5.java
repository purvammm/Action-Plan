import java.util.*;

// Lesson 6.5 · Counting windows. For an "at most" rule that shrinking repairs, the valid starts
// for each right form the range [left, right], so right adds right - left + 1 subarrays.
// "Exactly k" is then atMost(k) - atMost(k - 1).
class CountingWindows {

    // Number of subarrays with at most k distinct values.
    static long atMostKDistinct(int[] nums, int k) {
        if (k < 0) return 0;                                  // guard: exactly(0) calls atMost(-1)
        Map<Integer, Integer> freq = new HashMap<>();
        int left = 0;
        long count = 0;                                       // long: up to n(n + 1) / 2 subarrays
        for (int right = 0; right < nums.length; right++) {
            freq.merge(nums[right], 1, Integer::sum);         // expand
            while (freq.size() > k) {                         // shrink until valid
                int out = nums[left++];
                if (freq.merge(out, -1, Integer::sum) == 0) freq.remove(out);   // drop zero keys
            }
            // Invariant: [i, right] is valid exactly for left <= i <= right.
            count += right - left + 1;
        }
        return count;
    }

    // Number of subarrays with exactly k distinct values.
    static long exactlyKDistinct(int[] nums, int k) {
        return atMostKDistinct(nums, k) - atMostKDistinct(nums, k - 1);
    }

    // The same counting step with a different state: subarrays of positive values whose
    // product is below k (Subarray Product Less Than K).
    static long productBelow(int[] positive, long k) {
        if (k <= 1) return 0;                                 // every product is at least 1
        long product = 1, count = 0;
        int left = 0;
        for (int right = 0; right < positive.length; right++) {
            product *= positive[right];
            while (product >= k) product /= positive[left++];
            count += right - left + 1;
        }
        return count;
    }
}
