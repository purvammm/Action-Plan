// Wrong version w2 of P1235: Taking every job that fits, earliest end first (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int jobScheduling(int[] startTime, int[] endTime, int[] profit) {
        int n = startTime.length;
        int[][] jobs = new int[n][];
        for (int i = 0; i < n; i++) jobs[i] = new int[]{startTime[i], endTime[i], profit[i]};
        Arrays.sort(jobs, Comparator.comparingInt(job -> job[1]));
        int total = 0, freeAt = 0;
        for (int[] job : jobs) {
            if (job[0] >= freeAt) { total += job[2]; freeAt = job[1]; }   // take every job that fits
        }
        return total;
    }
}
