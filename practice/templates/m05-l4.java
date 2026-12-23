import java.util.*;

class PrefixSumTemplates {
    // Invariant: prefix[i] = nums[0] + ... + nums[i - 1], so prefix[0] = 0 and prefix has n + 1 slots.
    static long[] buildPrefix(int[] nums) {
        long[] prefix = new long[nums.length + 1];
        for (int i = 0; i < nums.length; i++) prefix[i + 1] = prefix[i] + nums[i];
        return prefix;
    }

    // Sum of nums[l..r] inclusive in O(1).
    static long rangeSum(long[] prefix, int l, int r) {
        return prefix[r + 1] - prefix[l];
    }

    // Count subarrays with sum k. Invariant: before index i, the map holds how many times each
    // prefix sum of nums[0..j), j <= i, has occurred. Query first, then insert.
    static int countSubarraysWithSum(int[] nums, int k) {
        Map<Long, Integer> seen = new HashMap<>();
        seen.put(0L, 1);                                   // the empty prefix
        long sum = 0;
        int count = 0;
        for (int x : nums) {
            sum += x;
            count += seen.getOrDefault(sum - k, 0);        // what varies: the key you look up
            seen.merge(sum, 1, Integer::sum);              // what varies: what you store
        }
        return count;
    }

    // Difference array: apply every update [l, r, delta], then rebuild with a running sum.
    static long[] applyRangeUpdates(int n, int[][] updates) {
        long[] diff = new long[n + 1];
        for (int[] u : updates) {
            diff[u[0]] += u[2];
            diff[u[1] + 1] -= u[2];
        }
        long[] out = new long[n];
        long running = 0;
        for (int i = 0; i < n; i++) {
            running += diff[i];
            out[i] = running;
        }
        return out;
    }
}
