import java.util.*;

class Solution {
    public int maxOperations(int[] nums, int k) {
        // Invariant: waiting counts the numbers seen so far that are still unpaired. It never
        // holds both x and k - x (the later one would have taken the earlier), and so it holds
        // at most one copy of k / 2.
        Map<Integer, Integer> waiting = new HashMap<>();
        int ops = 0;
        for (int x : nums) {
            int need = k - x;                                  // <= 0 means no partner can exist
            int count = waiting.getOrDefault(need, 0);         // query first...
            if (count > 0) {
                ops++;                                         // x takes one waiting partner
                if (count == 1) waiting.remove(need); else waiting.put(need, count - 1);
            } else {
                waiting.merge(x, 1, Integer::sum);             // ...insert only when x stays unpaired
            }
            Trace.row("x", x, "need", need, "partner waiting", count > 0, "ops", ops, "waiting", new TreeMap<>(waiting)); // @trace
        }
        return ops;
    }
}
