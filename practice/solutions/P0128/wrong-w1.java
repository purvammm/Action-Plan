// Wrong version w1 of P0128: Walking from every value (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int longestConsecutive(int[] nums) {
        Set<Integer> values = new HashSet<>();
        for (int x : nums) values.add(x);
        int best = 0;
        // Invariant: best is the length of the longest run whose smallest value has been visited.
        for (int x : values) {                        // each distinct value once (not each element of nums)
            int length = 1;
            while (values.contains(x + length)) length++;
            best = Math.max(best, length);
        }
        return best;
    }
}
