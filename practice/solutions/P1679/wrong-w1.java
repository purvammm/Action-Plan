// Wrong version w1 of P1679: Inserting before the lookup (generated from the reference by tools/run-java.mjs)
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
            waiting.merge(x, 1, Integer::sum);                 // x waits before the lookup
            int count = waiting.getOrDefault(need, 0);
            if (count > 0) {
                ops++;
                if (count == 1) waiting.remove(need); else waiting.put(need, count - 1);
            }
        }
        return ops;
    }
}
