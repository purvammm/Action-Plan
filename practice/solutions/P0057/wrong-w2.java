// Wrong version w2 of P0057: Keeping the new interval's start (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int[][] insert(int[][] intervals, int[] newInterval) {
        List<int[]> result = new ArrayList<>();
        int i = 0, n = intervals.length;
        int start = newInterval[0], end = newInterval[1];
        // Phase 1: intervals that end before the new one starts stay as they are.
        while (i < n && intervals[i][1] < start) {
            result.add(intervals[i++]);
        }
        // Phase 2. Invariant: [start, end] is the union of newInterval and every interval absorbed so far.
        while (i < n && intervals[i][0] <= end) {
            end = Math.max(end, intervals[i][1]);
            i++;
        }
        result.add(new int[]{start, end});
        // Phase 3: the rest start after the merged interval ends.
        while (i < n) {
            result.add(intervals[i++]);
        }
        return result.toArray(new int[0][]);
    }
}
