import java.util.*;

// Lesson 13.1 · Interval fundamentals. Decide first whether the intervals are closed [a, b]
// (both ends inside) or half-open [a, b) (the end outside): every comparison below depends on it.
class IntervalTemplates {

    // Closed: [a0, a1] and [b0, b1] share a point exactly when each starts no later than the other ends.
    static boolean overlapsClosed(int[] a, int[] b) {
        return a[0] <= b[1] && b[0] <= a[1];               // half-open: a[0] < b[1] && b[0] < a[1]
    }

    // Merge overlapping closed intervals (LeetCode 56 shape). O(n log n) time, O(n) space.
    static int[][] merge(int[][] intervals) {
        int[][] byStart = intervals.clone();               // sort a copy of the row references
        Arrays.sort(byStart, Comparator.comparingInt(iv -> iv[0]));   // never (x, y) -> x[0] - y[0]
        List<int[]> merged = new ArrayList<>();
        // Invariant: merged covers exactly byStart[0..i) as disjoint intervals sorted by start,
        // with a gap between neighbours; only the last one can still grow, because every interval
        // still to come starts at or after the current one.
        for (int[] cur : byStart) {
            if (!merged.isEmpty() && cur[0] <= merged.getLast()[1]) {   // what varies: < if half-open
                int[] last = merged.getLast();
                last[1] = Math.max(last[1], cur[1]);       // max, because cur may lie inside last
            } else {
                merged.add(new int[]{cur[0], cur[1]});     // a new array: the caller's rows stay unchanged
            }
        }
        return merged.toArray(new int[0][]);
    }

    // Insert into intervals that are already sorted and disjoint (LeetCode 57 shape). O(n), no sort.
    static int[][] insert(int[][] intervals, int[] add) {
        List<int[]> out = new ArrayList<>();
        int i = 0, n = intervals.length;
        while (i < n && intervals[i][1] < add[0]) out.add(intervals[i++]);   // ends before add starts
        int start = add[0], end = add[1];
        // Invariant: [start, end] is the union of add and every interval absorbed so far.
        while (i < n && intervals[i][0] <= end) {          // starts no later than the merged end
            start = Math.min(start, intervals[i][0]);
            end = Math.max(end, intervals[i][1]);
            i++;
        }
        out.add(new int[]{start, end});
        while (i < n) out.add(intervals[i++]);             // everything left starts after end
        return out.toArray(new int[0][]);
    }

    // Intersections of two sorted lists of disjoint closed intervals (LeetCode 986 shape). O(n + m).
    static int[][] intersect(int[][] a, int[][] b) {
        List<int[]> out = new ArrayList<>();
        int i = 0, j = 0;
        // Invariant: every common stretch that involves a[0..i) or b[0..j) has been reported.
        while (i < a.length && j < b.length) {
            int lo = Math.max(a[i][0], b[j][0]);
            int hi = Math.min(a[i][1], b[j][1]);
            if (lo <= hi) out.add(new int[]{lo, hi});      // what varies: lo < hi if half-open
            if (a[i][1] < b[j][1]) i++; else j++;          // the interval that ends first meets nothing more
        }
        return out.toArray(new int[0][]);
    }
}
