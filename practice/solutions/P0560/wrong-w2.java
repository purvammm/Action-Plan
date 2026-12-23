// Wrong version w2 of P0560: Forgetting the empty prefix (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int subarraySum(int[] nums, int k) {
        // Invariant: when index i is reached, countByPrefix maps every prefix sum of
        // nums[0..j) with j <= i to how many times it has occurred.
        Map<Integer, Integer> countByPrefix = new HashMap<>();
        int sum = 0, count = 0;
        for (int i = 0; i < nums.length; i++) {
            sum += nums[i];                                       // sum of nums[0..i]
            count += countByPrefix.getOrDefault(sum - k, 0);      // subarrays ending at i
            countByPrefix.merge(sum, 1, Integer::sum);            // query first, then insert
        }
        return count;
    }
}
