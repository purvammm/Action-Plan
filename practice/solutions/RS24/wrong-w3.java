// Wrong version w3 of RS24: Dijkstra on the halt fees (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public long cheapestHops(int[] fees, int k) {
        int n = fees.length;
        long[] dist = new long[n];
        Arrays.fill(dist, Long.MAX_VALUE);
        dist[0] = fees[0];
        PriorityQueue<long[]> heap = new PriorityQueue<>(Comparator.comparingLong(e -> e[0]));
        heap.add(new long[]{dist[0], 0});
        boolean[] done = new boolean[n];
        while (!heap.isEmpty()) {
            int i = (int) heap.poll()[1];
            if (done[i]) continue;
            done[i] = true;                                     // final when taken out: needs fees >= 0
            if (i == n - 1) return dist[i];
            for (int j = i + 1; j <= Math.min(n - 1, i + k); j++)
                if (!done[j] && dist[i] + fees[j] < dist[j]) {
                    dist[j] = dist[i] + fees[j];
                    heap.add(new long[]{dist[j], j});
                }
        }
        return dist[n - 1];
    }
}
