import java.util.*;

// Lesson 13.4 · Ordered structures for intervals. A TreeMap keeps intervals sorted by start while
// they arrive one at a time; floor, ceiling, lower and higher each cost O(log n).
class OrderedIntervalTemplates {

    // A calendar of half-open bookings [start, end) that must never overlap (LeetCode 729 shape).
    // Invariant: starts maps each accepted start to its end, and accepted bookings are disjoint,
    // so sorted by start they are sorted by end too: only the two neighbours can clash.
    static final class Calendar {
        private final TreeMap<Integer, Integer> starts = new TreeMap<>();

        boolean book(int start, int end) {
            Map.Entry<Integer, Integer> before = starts.floorEntry(start);   // floor, not lower: equal starts clash
            Map.Entry<Integer, Integer> after = starts.ceilingEntry(start);
            if (before != null && before.getValue() > start) return false;   // it runs past our start
            if (after != null && after.getKey() < end) return false;         // it starts before our end
            starts.put(start, end);
            return true;
        }
    }

    // At most limit bookings may overlap (limit 2 is LeetCode 731). A TreeMap of +1/-1 changes is a
    // sweep line kept sorted between calls: O(n) per call for the sweep, O(log n) per change.
    static final class LimitedCalendar {
        private final TreeMap<Integer, Integer> change = new TreeMap<>();
        private final int limit;

        LimitedCalendar(int limit) {
            this.limit = limit;
        }

        boolean book(int start, int end) {
            change.merge(start, 1, Integer::sum);
            change.merge(end, -1, Integer::sum);
            int active = 0;
            for (int delta : change.values()) {        // invariant: active = bookings open at this key
                active += delta;
                if (active > limit) {
                    change.merge(start, -1, Integer::sum);   // undo both events
                    change.merge(end, 1, Integer::sum);
                    return false;
                }
            }
            return true;
        }
    }

    // Disjoint closed ranges built from single numbers in any order (LeetCode 352 shape).
    // Invariant: ranges maps start -> end, ranges are disjoint and never touch (end + 1 < next start).
    static void add(TreeMap<Integer, Integer> ranges, int x) {
        Integer lo = ranges.floorKey(x);
        if (lo != null && ranges.get(lo) >= x) return;              // already covered
        int start = x, end = x;
        if (lo != null && ranges.get(lo) == x - 1) start = lo;       // touches the range on the left
        Integer hi = ranges.higherKey(x);
        if (hi != null && hi == x + 1) end = ranges.remove(hi);      // touches the range on the right
        ranges.put(start, end);                                      // amortised O(log n): each range is removed once
    }

    // Offline queries: answer every query after sorting them (LeetCode 1851 shape). For each q,
    // the size of the smallest closed interval [l, r] with l <= q <= r, or -1. O((n + m) log n).
    static int[] smallestCovering(int[][] intervals, int[] queries) {
        int[][] byLeft = intervals.clone();
        Arrays.sort(byLeft, Comparator.comparingInt(iv -> iv[0]));
        Integer[] order = new Integer[queries.length];
        for (int i = 0; i < order.length; i++) order[i] = i;
        Arrays.sort(order, Comparator.comparingInt(i -> queries[i]));   // remember where each answer goes
        PriorityQueue<int[]> open = new PriorityQueue<>(Comparator.comparingInt(e -> e[0]));   // {size, r}
        int[] ans = new int[queries.length];
        int next = 0;
        // Invariant: before answering q, every interval with l <= q has been offered, and the top has r >= q.
        for (int qi : order) {
            int q = queries[qi];
            while (next < byLeft.length && byLeft[next][0] <= q) {
                open.offer(new int[]{byLeft[next][1] - byLeft[next][0] + 1, byLeft[next][1]});
                next++;
            }
            while (!open.isEmpty() && open.peek()[1] < q) open.poll();     // lazy deletion of ended intervals
            ans[qi] = open.isEmpty() ? -1 : open.peek()[0];
        }
        return ans;
    }
}
