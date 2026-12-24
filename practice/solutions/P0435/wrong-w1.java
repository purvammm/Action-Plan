// Wrong version w1 of P0435: Greedy on the earliest start (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int eraseOverlapIntervals(int[][] intervals) {
        int[][] byEnd = intervals.clone();
        Arrays.sort(byEnd, Comparator.comparingInt(iv -> iv[0]));
        int kept = 0;
        int lastEnd = Integer.MIN_VALUE;          // end of the last kept interval; below every start
        // Invariant: the kept intervals do not overlap, their number is the most that any
        // non-overlapping choice among the intervals seen so far can reach, and lastEnd is the
        // smallest last end such a choice can have.
        for (int[] iv : byEnd) {
            if (iv[0] >= lastEnd) {               // touching is allowed: [1, 2] and [2, 3] can both stay
                kept++;
                lastEnd = iv[1];
            }
        }
        return intervals.length - kept;
    }
}
