// Wrong version w4 of P1235: Scanning every earlier job (O(n²)) (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int jobScheduling(int[] startTime, int[] endTime, int[] profit) {
        int n = startTime.length;
        int[][] jobs = new int[n][];
        for (int i = 0; i < n; i++) jobs[i] = new int[]{startTime[i], endTime[i], profit[i]};
        Arrays.sort(jobs, Comparator.comparingInt(job -> job[1]));
        int[] best = new int[n];                          // best[i]: the most profit of a plan whose last job is i
        int answer = 0;
        for (int i = 0; i < n; i++) {
            best[i] = jobs[i][2];
            for (int j = 0; j < i; j++)                   // every earlier job that ends by this start
                if (jobs[j][1] <= jobs[i][0]) best[i] = Math.max(best[i], best[j] + jobs[i][2]);
            answer = Math.max(answer, best[i]);
        }
        return answer;
    }
}
