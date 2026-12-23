import java.util.*;

class Solution {
    public int longestConsecutive(int[] nums) {
        Set<Integer> values = new HashSet<>();
        for (int x : nums) values.add(x);
        int best = 0;
        // Invariant: best is the length of the longest run whose smallest value has been visited.
        for (int x : values) {                        // each distinct value once (not each element of nums)
            if (values.contains(x - 1)) Trace.row("x", x, "start of a run?", "no: " + (x - 1) + " is present", "run length", "-", "best", best); // @trace
            if (values.contains(x - 1)) continue;     // x is inside a run; its start will measure it
            int length = 1;
            while (values.contains(x + length)) length++;
            best = Math.max(best, length);
            Trace.row("x", x, "start of a run?", "yes", "run length", length, "best", best); // @trace
        }
        return best;
    }
}
