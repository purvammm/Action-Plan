// Wrong version w2 of RS26: A state without the number of stops (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int maxDemand(int[] demand, int m, int d) {
        int n = demand.length;
        int[] best = new int[n];                                // best[i]: the most demand of a plan ending at i
        Arrays.fill(best, -1);
        best[0] = demand[0];
        for (int i = 1; i < n; i++)
            for (int p = Math.max(0, i - d); p < i; p++)
                if (best[p] >= 0) best[i] = Math.max(best[i], best[p] + demand[i]);   // the stops are not counted
        return best[n - 1];
    }
}
