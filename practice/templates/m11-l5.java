import java.util.ArrayDeque;

// Lesson 11.5 · The monotonic deque. Like the monotonic stack, it drops candidates that a newer
// value dominates (at the back); unlike the stack, candidates also expire when the window moves past
// them (at the front). Store indices, so that expiry is a comparison of positions.
class MonotonicDeque {

    // Maximum of every window of size k (1 <= k <= n).
    // Invariant: after step i the deque holds, in increasing index order, exactly the indices j in
    // (i - k, i] whose value is greater than every later value up to i; values fall from front to
    // back, so the front is the window's maximum.
    static int[] windowMax(int[] nums, int k) {
        int n = nums.length;
        int[] result = new int[n - k + 1];
        ArrayDeque<Integer> dq = new ArrayDeque<>();
        for (int i = 0; i < n; i++) {
            while (!dq.isEmpty() && nums[dq.peekLast()] <= nums[i]) dq.pollLast();   // dominated: older, not bigger
            dq.offerLast(i);
            if (dq.peekFirst() <= i - k) dq.pollFirst();                             // expired: left the window
            if (i >= k - 1) result[i - k + 1] = nums[dq.peekFirst()];
        }
        return result;                                       // window minimum: flip <= to >=
    }

    // Longest subarray whose max - min <= limit: a variable window with a max deque and a min deque.
    static int longestWithinLimit(int[] nums, int limit) {
        ArrayDeque<Integer> maxQ = new ArrayDeque<>(), minQ = new ArrayDeque<>();
        int left = 0, best = 0;
        for (int right = 0; right < nums.length; right++) {
            while (!maxQ.isEmpty() && nums[maxQ.peekLast()] <= nums[right]) maxQ.pollLast();
            maxQ.offerLast(right);
            while (!minQ.isEmpty() && nums[minQ.peekLast()] >= nums[right]) minQ.pollLast();
            minQ.offerLast(right);
            while ((long) nums[maxQ.peekFirst()] - nums[minQ.peekFirst()] > limit) {   // shrink until valid
                if (maxQ.peekFirst() == left) maxQ.pollFirst();
                if (minQ.peekFirst() == left) minQ.pollFirst();
                left++;
            }
            best = Math.max(best, right - left + 1);
        }
        return best;
    }

    // Shortest non-empty subarray with sum >= k when values may be negative (862): a deque of start
    // positions over prefix sums. Invariant: starts in increasing index order with strictly
    // increasing prefix sums. Front rule: a start that already reaches k is finished (later ends are
    // longer). Back rule: a start with a prefix sum >= prefix[j] is dominated by j (later and lower).
    static int shortestSumAtLeast(int[] nums, int k) {
        int n = nums.length;
        long[] prefix = new long[n + 1];
        for (int i = 0; i < n; i++) prefix[i + 1] = prefix[i] + nums[i];
        ArrayDeque<Integer> starts = new ArrayDeque<>();
        int best = Integer.MAX_VALUE;
        for (int j = 0; j <= n; j++) {
            while (!starts.isEmpty() && prefix[j] - prefix[starts.peekFirst()] >= k) best = Math.min(best, j - starts.pollFirst());
            while (!starts.isEmpty() && prefix[starts.peekLast()] >= prefix[j]) starts.pollLast();
            starts.offerLast(j);
        }
        return best == Integer.MAX_VALUE ? -1 : best;
    }

    // DP with a sliding window maximum (a preview of M23): best[i] = gain[i] + max(best[i - k .. i - 1]).
    // Invariant: before step i the deque holds indices in [i - k, i - 1] with falling best values.
    static long bestWithHopsAtMost(int[] gain, int k) {
        int n = gain.length;
        long[] best = new long[n];
        best[0] = gain[0];
        ArrayDeque<Integer> dq = new ArrayDeque<>();
        dq.offerLast(0);
        for (int i = 1; i < n; i++) {
            if (dq.peekFirst() < i - k) dq.pollFirst();
            best[i] = gain[i] + best[dq.peekFirst()];
            while (!dq.isEmpty() && best[dq.peekLast()] <= best[i]) dq.pollLast();
            dq.offerLast(i);
        }
        return best[n - 1];
    }
}
