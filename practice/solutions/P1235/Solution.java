import java.util.*;

class Solution {
    public int jobScheduling(int[] startTime, int[] endTime, int[] profit) {
        int n = startTime.length;
        int[][] jobs = new int[n][];
        for (int i = 0; i < n; i++) jobs[i] = new int[]{startTime[i], endTime[i], profit[i]};
        Arrays.sort(jobs, Comparator.comparingInt(job -> job[1]));       // by end time
        int[] best = new int[n + 1];                       // best[k]: the most profit from the first k jobs (in end order)
        // Invariant: when job k is processed, best[0..k] are final.
        for (int k = 0; k < n; k++) {
            int[] job = jobs[k];
            int fits = countEndingBy(jobs, k, job[0]);     // jobs among the first k that end by this start
            best[k + 1] = Math.max(best[k], best[fits] + job[2]);   // skip job k, or take it after those
            Trace.row("job k (start, end, profit)", Arrays.toString(job), "fits = jobs ending by its start", fits, "skip: best[k]", best[k], "take: best[fits] + profit", best[fits] + job[2], "best[k + 1]", best[k + 1]); // @trace
        }
        return best[n];
    }

    // The number of jobs among jobs[0..limit) that end at or before time t. Their end times are sorted,
    // so this is the first index whose end is after t (an upper bound).
    private int countEndingBy(int[][] jobs, int limit, int t) {
        int lo = 0, hi = limit;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (jobs[mid][1] <= t) lo = mid + 1;
            else hi = mid;
        }
        return lo;
    }
}
