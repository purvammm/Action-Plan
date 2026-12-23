import java.util.*;

class Solution {
    public int busiestCoach(int[] coaches) {
        Map<Integer, Integer> passengers = new HashMap<>();   // coach number -> passengers
        for (int c : coaches) passengers.merge(c, 1, Integer::sum);
        // Invariant: best is the busiest coach among the entries scanned so far, ties going to
        // the smaller coach number, and bestCount is its number of passengers.
        int best = 0, bestCount = 0;                           // every real count is at least 1
        for (Map.Entry<Integer, Integer> e : passengers.entrySet()) {
            int coach = e.getKey(), count = e.getValue();
            if (count > bestCount || (count == bestCount && coach < best)) {
                best = coach;
                bestCount = count;
            }
            Trace.row("coach", coach, "passengers", count, "best", best, "bestCount", bestCount); // @trace
        }
        return best;
    }
}
