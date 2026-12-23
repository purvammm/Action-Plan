import java.util.*;

class Solution {
    public int[][] kClosest(int[][] points, int k) {
        // A max-heap by squared distance: its root is the farthest of the points kept so far.
        PriorityQueue<int[]> kept = new PriorityQueue<>((p, q) -> Integer.compare(dist(q), dist(p)));
        // Invariant: after a point is processed, kept holds the closest min(seen, k) points seen so far.
        for (int[] p : points) {
            kept.offer(p);
            if (kept.size() > k) kept.poll();          // drop the farthest of the k + 1
            Trace.row("point", p, "dist²", dist(p), "kept, farthest first", kept.stream().sorted(kept.comparator()).toList()); // @trace
        }
        return kept.toArray(new int[0][]);
    }

    private static int dist(int[] p) {
        return p[0] * p[0] + p[1] * p[1];              // at most 2 * 10^8, so an int is enough
    }
}
