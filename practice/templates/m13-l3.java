import java.util.*;

// Lesson 13.3 · Sweep lines with events. Each interval becomes a +1 event where it starts and a -1
// event where it stops counting; sorted by time, a running sum is the number of intervals active.
class SweepTemplates {

    // Largest number of half-open intervals [start, end) that share a moment. O(n log n).
    static int maxOverlap(int[][] intervals) {
        int n = intervals.length;
        int[][] events = new int[2 * n][];
        for (int i = 0; i < n; i++) {
            events[2 * i] = new int[]{intervals[i][0], +1};
            events[2 * i + 1] = new int[]{intervals[i][1], -1};   // what varies: closed [l, r] uses r + 1
        }
        // Tie rule: at equal times -1 sorts before +1, so an interval that ends at t and one that
        // starts at t are never counted together. Never sort with (x, y) -> x[0] - y[0].
        Arrays.sort(events, Comparator.<int[]>comparingInt(e -> e[0]).thenComparingInt(e -> e[1]));
        int active = 0, best = 0;
        // Invariant: after the events at times <= t, active is the number of intervals that contain t.
        for (int[] e : events) {
            active += e[1];                            // what varies: += weight for passengers, seats
            best = Math.max(best, active);
        }
        return best;
    }

    // The same count over small integer coordinates 0..maxCoord with a difference array, for
    // closed intervals [l, r]. O(n + maxCoord) time and space; no sort and no tie rule.
    static int maxOverlapDense(int[][] intervals, int maxCoord) {
        int[] diff = new int[maxCoord + 2];
        for (int[] iv : intervals) {
            diff[iv[0]]++;
            diff[iv[1] + 1]--;                         // half-open [l, r) would use diff[r]--
        }
        int running = 0, best = 0;
        for (int x = 0; x <= maxCoord; x++) {
            running += diff[x];                        // running = intervals that contain x
            best = Math.max(best, running);
        }
        return best;
    }

    // Fewest rooms for half-open intervals with a min-heap of end times; equals maxOverlap.
    static int minRooms(int[][] intervals) {
        int[][] byStart = intervals.clone();
        Arrays.sort(byStart, Comparator.comparingInt(iv -> iv[0]));
        PriorityQueue<Integer> ends = new PriorityQueue<>();
        // Invariant: the heap holds one end time per room in use; its top is the room free soonest.
        for (int[] iv : byStart) {
            if (!ends.isEmpty() && ends.peek() <= iv[0]) ends.poll();   // reuse the room freed first
            ends.offer(iv[1]);
        }
        return ends.size();
    }

    // Skyline of buildings {left, right, height}, sorted by left, as key points [x, height].
    static List<int[]> skyline(int[][] buildings) {
        TreeSet<Integer> edges = new TreeSet<>();
        for (int[] b : buildings) { edges.add(b[0]); edges.add(b[1]); }
        PriorityQueue<int[]> tallest = new PriorityQueue<>((p, q) -> Integer.compare(q[0], p[0]));
        List<int[]> points = new ArrayList<>();
        int next = 0, prev = 0;
        // Invariant: after the discard loop at x, every building with left <= x < right is in the
        // heap and the top is one of them (ended buildings below the top are deleted lazily).
        for (int x : edges) {
            while (next < buildings.length && buildings[next][0] <= x) {
                tallest.offer(new int[]{buildings[next][2], buildings[next][1]});
                next++;
            }
            while (!tallest.isEmpty() && tallest.peek()[1] <= x) tallest.poll();   // while, not if
            int h = tallest.isEmpty() ? 0 : tallest.peek()[0];
            if (h != prev) {
                points.add(new int[]{x, h});
                prev = h;
            }
        }
        return points;
    }
}
