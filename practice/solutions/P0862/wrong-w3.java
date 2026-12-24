// Wrong version w3 of P0862: Checking only one start at the front (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int shortestSubarray(int[] nums, int k) {
        int n = nums.length;
        long[] prefix = new long[n + 1];                     // prefix[j] = nums[0] + ... + nums[j - 1]; up to 10^10
        for (int i = 0; i < n; i++) prefix[i + 1] = prefix[i] + nums[i];
        int best = Integer.MAX_VALUE;
        ArrayDeque<Integer> starts = new ArrayDeque<>();     // candidate start positions
        // Invariant: starts holds increasing positions with strictly increasing prefix sums, and every
        // position removed so far has given its best answer already or could never give a shorter one.
        for (int j = 0; j <= n; j++) {
            if (!starts.isEmpty() && prefix[j] - prefix[starts.peekFirst()] >= k) {     // checks one start only
                best = Math.min(best, j - starts.pollFirst());        // later ends would only be longer
            }
            while (!starts.isEmpty() && prefix[starts.peekLast()] >= prefix[j])
                starts.pollLast();                                     // j starts later and lower: always better
            starts.offerLast(j);
        }
        return best == Integer.MAX_VALUE ? -1 : best;
    }
}
