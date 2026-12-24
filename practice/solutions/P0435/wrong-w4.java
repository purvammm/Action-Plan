// Wrong version w4 of P0435: The longest-chain DP (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int eraseOverlapIntervals(int[][] intervals) {
        int n = intervals.length;
        int[][] byStart = intervals.clone();
        Arrays.sort(byStart, Comparator.comparingInt(iv -> iv[0]));
        int[] best = new int[n];                 // best[i]: most intervals kept in a chain ending with i
        int most = 0;
        for (int i = 0; i < n; i++) {
            best[i] = 1;
            for (int j = 0; j < i; j++) if (byStart[j][1] <= byStart[i][0]) best[i] = Math.max(best[i], best[j] + 1);
            most = Math.max(most, best[i]);
        }
        return n - most;
    }
}
