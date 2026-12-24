import java.util.*;

class Solution {
    public int minGroups(int[][] intervals) {
        int n = intervals.length;
        int[][] events = new int[2 * n][];
        for (int i = 0; i < n; i++) {
            events[2 * i] = new int[]{intervals[i][0], +1};           // starts covering at left
            events[2 * i + 1] = new int[]{intervals[i][1] + 1, -1};   // closed: stops covering after right
        }
        // By time; at equal times the -1 comes first, so [1, 4] and [5, 8] can share a group.
        Arrays.sort(events, Comparator.<int[]>comparingInt(e -> e[0]).thenComparingInt(e -> e[1]));
        int active = 0, groups = 0;
        // Invariant: after all events at times <= t, active is the number of intervals that contain
        // t, and groups is the largest such count so far.
        for (int[] e : events) {
            active += e[1];
            groups = Math.max(groups, active);
            Trace.row("time", e[0], "event", e[1] > 0 ? "+1 (an interval starts)" : "-1 (an interval ended just before)", "active", active, "groups needed", groups); // @trace
        }
        return groups;
    }
}
