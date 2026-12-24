// Mirror of the graph/dijkstra engine (src/app/widgets/graph.js): Dijkstra with a
// PriorityQueue of long[]{dist, node} and lazy deletion. A shorter path offers a new entry
// instead of updating the old one, so old entries stay in the queue; when one of them reaches
// the top (d > dist[u]) it is stale and skipped. Arrays::compare orders entries by dist, then
// by vertex, so ties are predictable. The queue is recorded as its entries in poll order
// (sorted), and "stale" lists the entries whose dist is out of date.
// Check: node tools/verify-widgets.mjs --only graph/dijkstra
import java.util.*;

class Dijkstra {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> dijkstra(in.integer("n"), in.intRows("edges"), in.bool("directed"), in.integer("source")));
    }

    static List<long[]> sorted(PriorityQueue<long[]> pq) {
        List<long[]> out = new ArrayList<>(pq);
        out.sort(Arrays::compare);
        return out;
    }

    static List<long[]> stale(PriorityQueue<long[]> pq, long[] dist) {
        List<long[]> out = new ArrayList<>();
        for (long[] e : sorted(pq)) if (e[0] > dist[(int) e[1]]) out.add(e);
        return out;
    }

    // @code-start
    static long[] dijkstra(int n, int[][] edges, boolean directed, int source) {
        List<List<int[]>> adj = adjacency(n, edges, directed);
        long[] dist = new long[n];
        Arrays.fill(dist, Long.MAX_VALUE);
        PriorityQueue<long[]> pq = new PriorityQueue<>(Arrays::compare);
        dist[source] = 0;
        pq.offer(new long[]{0, source});
        Steps.after("Start at the source", "dist", dist, "pq", sorted(pq), "stale", stale(pq, dist)); // @step
        while (!pq.isEmpty()) {
            long[] top = pq.poll();
            long d = top[0];
            int u = (int) top[1];
            Steps.after("Poll the closest entry", "u", u, "d", d, "dist", dist, "pq", sorted(pq), "stale", stale(pq, dist)); // @step
            if (d > dist[u]) {
                Steps.before("Skip it if stale, else settle u", "u", u, "d", d, "dist", dist, "pq", sorted(pq), "stale", stale(pq, dist)); // @step
                continue;
            }
            Steps.before("Skip it if stale, else settle u", "u", u, "d", d, "dist", dist, "pq", sorted(pq), "stale", stale(pq, dist)); // @step
            for (int[] edge : adj.get(u)) {
                int v = edge[0], w = edge[1];
                if (!(dist[u] + w < dist[v])) Steps.before("Relax the edges of u", "u", u, "d", d, "v", v, "w", w, "dist", dist, "pq", sorted(pq), "stale", stale(pq, dist)); // @step
                if (dist[u] + w < dist[v]) {
                    dist[v] = dist[u] + w;
                    pq.offer(new long[]{dist[v], v});
                    Steps.after("Relax the edges of u", "u", u, "d", d, "v", v, "w", w, "dist", dist, "pq", sorted(pq), "stale", stale(pq, dist)); // @step
                }
            }
        }
        Steps.before("Return the distances", "dist", dist); // @step
        return dist;
    }

    static List<List<int[]>> adjacency(int n, int[][] edges, boolean directed) {
        List<List<int[]>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            adj.add(new ArrayList<>());
        }
        for (int[] e : edges) {
            adj.get(e[0]).add(new int[]{e[1], e[2]});
            if (!directed) {
                adj.get(e[1]).add(new int[]{e[0], e[2]});
            }
        }
        return adj;
    }
    // @code-end
}
