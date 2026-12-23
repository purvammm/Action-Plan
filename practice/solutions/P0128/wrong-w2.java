// Wrong version w2 of P0128: Iterating over nums instead of the set (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int longestConsecutive(int[] nums) {
        Set<Integer> values = new HashSet<>();
        for (int x : nums) values.add(x);
        int best = 0;
        // Invariant: best is the length of the longest run whose smallest value has been visited.
        for (int x : nums) {                          // a start that repeats walks its run again each time
            if (values.contains(x - 1)) continue;     // x is inside a run; its start will measure it
            int length = 1;
            while (values.contains(x + length)) length++;
            best = Math.max(best, length);
        }
        return best;
    }
}
