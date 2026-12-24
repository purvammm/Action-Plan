import java.util.*;

// Lesson 6.6 · When windows fail. A window may drop a start for good only when shrinking moves
// the rule in one direction; for sums that needs non-negative values. With negative values,
// work on prefix sums: prefix[i] = nums[0] + ... + nums[i - 1], and nums[i..j - 1] sums to
// prefix[j] - prefix[i].
class WindowFallbacks {

    // How many subarrays sum to exactly k, whatever the signs (lesson 5.4).
    static long countSumExactly(int[] nums, long k) {
        Map<Long, Integer> seen = new HashMap<>();
        seen.put(0L, 1);                                    // the empty prefix
        long sum = 0, count = 0;
        // Invariant: before index j, seen counts the prefix sums prefix[0..j].
        for (int x : nums) {
            sum += x;
            count += seen.getOrDefault(sum - k, 0);         // query first,
            seen.merge(sum, 1, Integer::sum);               // then insert
        }
        return count;
    }

    // The length of the shortest subarray with sum at least k, whatever the signs, or -1
    // (LeetCode 862): a deque of candidate starts over the prefix sums.
    static int shortestSumAtLeast(int[] nums, long k) {
        int n = nums.length;
        long[] prefix = new long[n + 1];                    // long: n * max|value| can pass 2^31 - 1
        for (int i = 0; i < n; i++) prefix[i + 1] = prefix[i] + nums[i];
        ArrayDeque<Integer> starts = new ArrayDeque<>();
        int best = Integer.MAX_VALUE;
        // Invariant: starts holds indices i < j in increasing order with strictly increasing prefix[i].
        for (int j = 0; j <= n; j++) {
            while (!starts.isEmpty() && prefix[j] - prefix[starts.peekFirst()] >= k) {
                best = Math.min(best, j - starts.pollFirst());   // this start is finished: later ends are longer
            }
            while (!starts.isEmpty() && prefix[starts.peekLast()] >= prefix[j]) {
                starts.pollLast();                               // j is later and no larger: a better start
            }
            starts.offerLast(j);
        }
        return best == Integer.MAX_VALUE ? -1 : best;
    }
}
