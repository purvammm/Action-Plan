import java.util.*;

// Optimising a DP that is already correct: find its slowest line, then remove the repeated work.
class DpOptimisationTemplates {
    // Monotonic deque: best[i] = value[i] + max(0, best[i - k .. i - 1]).
    // Invariant: after the front is trimmed, window holds indices in [i - k, i - 1] in increasing
    // order with strictly decreasing best values, so its front is the window's maximum.
    // Each index enters and leaves once: O(n) instead of O(n * k).
    static long maxChain(int[] value, int k) {
        int n = value.length;
        long[] best = new long[n];
        long answer = Long.MIN_VALUE;
        ArrayDeque<Integer> window = new ArrayDeque<>();         // indices, never values: the front test needs i
        for (int i = 0; i < n; i++) {
            while (!window.isEmpty() && window.peekFirst() < i - k) window.pollFirst();   // out of reach
            long prev = window.isEmpty() ? 0 : Math.max(0, best[window.peekFirst()]);     // what varies: min or max, 0 or not
            best[i] = value[i] + prev;
            while (!window.isEmpty() && best[window.peekLast()] <= best[i]) window.pollLast(); // dominated: older and no better
            window.addLast(i);
            answer = Math.max(answer, best[i]);
        }
        return answer;
    }

    // Binary search: jobs {start, end, profit}, end exclusive; sort by end, then
    // best[i] = max(best[i - 1], profit + best[j]) where j = number of jobs that end by this start.
    static long bestSchedule(int[][] jobs) {
        int n = jobs.length;
        int[][] s = jobs.clone();
        Arrays.sort(s, Comparator.comparingInt(x -> x[1]));
        int[] ends = new int[n];
        for (int i = 0; i < n; i++) ends[i] = s[i][1];
        long[] best = new long[n + 1];
        for (int i = 1; i <= n; i++) {
            int start = s[i - 1][0], lo = 0, hi = i - 1;          // first index whose end is > start
            while (lo < hi) {
                int mid = lo + (hi - lo) / 2;
                if (ends[mid] <= start) lo = mid + 1; else hi = mid;   // <=: ending on the start day is allowed
            }
            best[i] = Math.max(best[i - 1], s[i - 1][2] + best[lo]);
        }
        return best[n];
    }
}
