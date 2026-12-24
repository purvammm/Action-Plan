// Wrong version w3 of RS26: Gaps of fewer than d stations (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int maxDemand(int[] demand, int m, int d) {
        int n = demand.length;
        if (n == 1) return demand[0];                            // the first and the last station coincide
        final int NONE = -1;                                     // no valid plan reaches this state
        // served[i]: the most demand served by a partial plan that starts at station 0, uses exactly
        // j stops, and makes its j-th stop at station i. Demands are never negative, so every
        // reachable total is at least 0 and NONE can never be mistaken for one.
        int[] served = new int[n], next = new int[n];
        Arrays.fill(served, NONE);
        served[0] = demand[0];                                   // j = 1: the stop at station 0
        int best = NONE;
        // Invariant: at the start of round j, served[i] is the best total over partial plans with
        // exactly j - 1 stops whose last stop is station i, or NONE if there is no such plan.
        for (int j = 2; j <= m; j++) {
            Arrays.fill(next, NONE);
            for (int i = 1; i < n; i++) {
                int from = NONE;
                for (int p = Math.max(0, i - d + 1); p < i; p++) from = Math.max(from, served[p]);   // the previous stop
                if (from != NONE) next[i] = from + demand[i];
            }
            best = Math.max(best, next[n - 1]);                  // plans that end at the last station with j stops
            int[] swap = served;
            served = next;
            next = swap;
        }
        return best;
    }

}
