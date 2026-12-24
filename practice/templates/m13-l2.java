import java.util.*;

// Lesson 13.2 · Greedy interval scheduling: sort by END, then keep (or stab) greedily.
// Exchange argument: some best answer keeps the interval that ends first, so keeping it is safe.
class SchedulingTemplates {

    // Most intervals that can stay with no two overlapping (activity selection). Half-open
    // [start, end): touching intervals are compatible. O(n log n) time, O(n) space for the copy.
    static int maxNonOverlapping(int[][] intervals) {
        int[][] byEnd = intervals.clone();
        Arrays.sort(byEnd, Comparator.comparingInt(iv -> iv[1]));   // the key is the END, not the start
        int kept = 0;
        long lastEnd = Long.MIN_VALUE;                 // below every start, even a negative one
        // Invariant: no choice among byEnd[0..i) keeps more than kept intervals, and none that
        // keeps kept intervals ends earlier than lastEnd.
        for (int[] iv : byEnd) {
            if (iv[0] >= lastEnd) {                    // what varies: > for closed intervals
                kept++;
                lastEnd = iv[1];
            }
        }
        return kept;
    }

    // Fewest intervals to delete so that the rest do not overlap (LeetCode 435 shape).
    static int minRemovals(int[][] intervals) {
        return intervals.length - maxNonOverlapping(intervals);
    }

    // Fewest points such that every closed interval [start, end] contains one (LeetCode 452 shape).
    static int minPoints(int[][] intervals) {
        int[][] byEnd = intervals.clone();
        Arrays.sort(byEnd, Comparator.comparingInt(iv -> iv[1]));   // never (x, y) -> x[1] - y[1]
        int points = 0;
        long last = Long.MIN_VALUE;                    // the latest point placed; none yet
        // Invariant: every interval in byEnd[0..i) contains a point, and last is as far right as
        // any plan with this many points allows.
        for (int[] iv : byEnd) {
            if (iv[0] > last) {                        // not yet stabbed: place a point at its end
                points++;
                last = iv[1];
            }
        }
        return points;
    }
}
