import java.util.*;

class ModellingTemplates {
    // Dijkstra over states. A state is a place plus exactly the extra facts that change the moves
    // that follow (a coupon used, a line boarded, keys held); encode it as one int,
    // id = place * LAYERS + extra, so the arrays stay flat and fast.
    // Invariant: as in lesson 20.3, a state polled with d == dist[id] is final; every move is an
    // edge between states, generated on the fly, so the expanded graph is never stored.
    interface Moves { void from(int id, long d, Relax relax); }   // what varies: the moves of one state
    interface Relax { void to(int id, long cost); }

    static long[] stateDijkstra(int states, int start, Moves moves) {
        long[] dist = new long[states];
        Arrays.fill(dist, Long.MAX_VALUE);
        dist[start] = 0;
        PriorityQueue<long[]> pq = new PriorityQueue<>(Comparator.comparingLong(e -> e[0]));
        pq.offer(new long[]{0, start});
        while (!pq.isEmpty()) {
            long[] top = pq.poll();
            long d = top[0];
            int u = (int) top[1];
            if (d > dist[u]) continue;                                  // stale
            moves.from(u, d, (v, cost) -> {                             // cost >= 0, or Dijkstra is wrong
                if (d + cost < dist[v]) { dist[v] = d + cost; pq.offer(new long[]{d + cost, v}); }
            });
        }
        return dist;
    }

    // Layers for "one coupon": state = city + used * n; a leg u -> v at fare f gives three edges.
    static List<List<int[]>> couponLayers(int n, int[][] legs) {
        List<List<int[]>> adj = new ArrayList<>(2 * n);
        for (int i = 0; i < 2 * n; i++) adj.add(new ArrayList<>());
        for (int[] l : legs) {
            adj.get(l[0]).add(new int[]{l[1], l[2]});                   // unused -> unused, full fare
            adj.get(l[0] + n).add(new int[]{l[1] + n, l[2]});           // used -> used, full fare
            adj.get(l[0]).add(new int[]{l[1] + n, l[2] / 2});           // use it now: unused -> used
        }
        return adj;
    }

    // "Distance to the nearest of many targets" for every vertex: reverse the edges and add a
    // virtual source n with a 0 edge to each target; one Dijkstra replaces n runs.
    static List<List<int[]>> reversedWithSource(int n, int[][] edges, int[] targets) {
        List<List<int[]>> rev = new ArrayList<>(n + 1);
        for (int i = 0; i <= n; i++) rev.add(new ArrayList<>());
        for (int[] e : edges) rev.get(e[1]).add(new int[]{e[0], e[2]});
        for (int t : targets) rev.get(n).add(new int[]{t, 0});
        return rev;
    }

    // Products to sums: the best product of rates is the shortest path with w = -log(rate).
    // Rates <= 1 (probabilities) give w >= 0: Dijkstra. Rates > 1 give negative w: Bellman-Ford,
    // and a negative cycle is a loop whose product is above 1.
    static double weight(double rate) {
        return -Math.log(rate);
    }
}
