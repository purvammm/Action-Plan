import java.util.*;

/** Lesson 20.3 · predict the final distances and the number of stale entries Dijkstra skips. */
public class SettleOrder {
    public static void main(String[] args) {
        int n = 5;
        int[][] edges = {{0, 1, 7}, {0, 2, 3}, {2, 1, 2}, {1, 3, 2}, {2, 3, 8}, {3, 4, 1}, {2, 4, 9}};   // one-way
        List<List<int[]>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] e : edges) adj.get(e[0]).add(new int[]{e[1], e[2]});
        long[] dist = new long[n];
        Arrays.fill(dist, Long.MAX_VALUE);
        dist[0] = 0;
        PriorityQueue<long[]> pq = new PriorityQueue<>(Comparator.comparingLong((long[] e) -> e[0]).thenComparingLong(e -> e[1]));
        pq.add(new long[]{0, 0});
        int stale = 0;
        while (!pq.isEmpty()) {
            long[] top = pq.poll();
            long d = top[0];
            int u = (int) top[1];
            if (d > dist[u]) { stale++; continue; }
            for (int[] e : adj.get(u)) {
                if (d + e[1] < dist[e[0]]) { dist[e[0]] = d + e[1]; pq.add(new long[]{dist[e[0]], e[0]}); }
            }
        }
        System.out.println("dist = " + Arrays.toString(dist) + ", stale entries skipped: " + stale);
    }
}
