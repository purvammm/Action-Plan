// Wrong version w2 of P0973: Subtracting real distances and casting to int (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int[][] kClosest(int[][] points, int k) {
        // A max-heap by squared distance: its root is the farthest of the points kept so far.
        PriorityQueue<int[]> kept = new PriorityQueue<>((p, q) -> (int) (Math.sqrt(dist(q)) - Math.sqrt(dist(p))));
        // Invariant: after a point is processed, kept holds the closest min(seen, k) points seen so far.
        for (int[] p : points) {
            kept.offer(p);
            if (kept.size() > k) kept.poll();          // drop the farthest of the k + 1
        }
        return kept.toArray(new int[0][]);
    }

    private static int dist(int[] p) {
        return p[0] * p[0] + p[1] * p[1];              // at most 2 * 10^8, so an int is enough
    }
}
