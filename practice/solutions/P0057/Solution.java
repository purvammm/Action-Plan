import java.util.*;

class Solution {
    public int[][] insert(int[][] intervals, int[] newInterval) {
        List<int[]> result = new ArrayList<>();
        int i = 0, n = intervals.length;
        int start = newInterval[0], end = newInterval[1];
        // Phase 1: intervals that end before the new one starts stay as they are.
        while (i < n && intervals[i][1] < start) {
            result.add(intervals[i++]);
            Trace.row("phase", "copy (ends before)", "interval", Arrays.toString(intervals[i - 1]), "merged [start, end]", "[" + start + ", " + end + "]", "result so far", result.stream().map(Arrays::toString).collect(java.util.stream.Collectors.joining(" "))); // @trace
        }
        // Phase 2. Invariant: [start, end] is the union of newInterval and every interval absorbed so far.
        while (i < n && intervals[i][0] <= end) {
            start = Math.min(start, intervals[i][0]);
            end = Math.max(end, intervals[i][1]);
            i++;
            Trace.row("phase", "absorb (overlaps)", "interval", Arrays.toString(intervals[i - 1]), "merged [start, end]", "[" + start + ", " + end + "]", "result so far", result.stream().map(Arrays::toString).collect(java.util.stream.Collectors.joining(" "))); // @trace
        }
        result.add(new int[]{start, end});
        // Phase 3: the rest start after the merged interval ends.
        while (i < n) {
            result.add(intervals[i++]);
            Trace.row("phase", "copy (starts after)", "interval", Arrays.toString(intervals[i - 1]), "merged [start, end]", "[" + start + ", " + end + "]", "result so far", result.stream().map(Arrays::toString).collect(java.util.stream.Collectors.joining(" "))); // @trace
        }
        return result.toArray(new int[0][]);
    }
}
