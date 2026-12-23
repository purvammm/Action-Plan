import java.util.*;

class Solution {
    public int subarraySum(int[] nums, int k) {
        // Invariant: when index i is reached, countByPrefix maps every prefix sum of
        // nums[0..j) with j <= i to how many times it has occurred.
        Map<Integer, Integer> countByPrefix = new HashMap<>();
        countByPrefix.put(0, 1);                                  // the empty prefix
        int sum = 0, count = 0;
        for (int i = 0; i < nums.length; i++) {
            sum += nums[i];                                       // sum of nums[0..i]
            count += countByPrefix.getOrDefault(sum - k, 0);      // subarrays ending at i
            countByPrefix.merge(sum, 1, Integer::sum);            // query first, then insert
            Trace.row("i", i, "nums[i]", nums[i], "sum", sum, "sum - k", sum - k, "count", count, "countByPrefix", new TreeMap<>(countByPrefix)); // @trace
        }
        return count;
    }
}
