import java.util.*;

class Solution {
    public int eraseOverlapIntervals(int[][] intervals) {
        int[][] byEnd = intervals.clone();
        Arrays.sort(byEnd, Comparator.comparingInt(iv -> iv[1]));
        int kept = 0;
        int lastEnd = Integer.MIN_VALUE;          // end of the last kept interval; below every start
        // Invariant: the kept intervals do not overlap, their number is the most that any
        // non-overlapping choice among the intervals seen so far can reach, and lastEnd is the
        // smallest last end such a choice can have.
        for (int[] iv : byEnd) {
            int before = kept; // @trace
            if (iv[0] >= lastEnd) {               // touching is allowed: [1, 2] and [2, 3] can both stay
                kept++;
                lastEnd = iv[1];
            }
            Trace.row("next by end", Arrays.toString(iv), "decision", kept > before ? "keep" : "remove", "last kept end", lastEnd, "kept so far", kept); // @trace
        }
        return intervals.length - kept;
    }
}
