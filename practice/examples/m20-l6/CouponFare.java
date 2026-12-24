import java.util.*;

/**
 * Lesson 20.6 · a state is a station plus what you still hold. A Rail Saathi passenger has one
 * coupon that halves the fare of one leg (rounded down). Model: vertex (station, used) with used
 * 0 or 1, numbered station + used * n. A leg u -> v gives (u, 0) -> (v, 0) and (u, 1) -> (v, 1)
 * at the full fare, and (u, 0) -> (v, 1) at half fare. Dijkstra on the 2n states finds the
 * cheapest trip; the tempting greedy "find the cheapest route, then halve its dearest leg" does not.
 */
public class CouponFare {
    static final String[] CITY = {"Jaipur", "Ajmer", "Udaipur", "Ahmedabad"};

    public static void main(String[] args) {
        int n = CITY.length, src = 0, dst = 3;
        int[][] legs = {{0, 1, 300}, {1, 3, 300}, {0, 3, 800}, {0, 2, 450}, {2, 3, 350}};   // one-way fares (₹)

        List<List<int[]>> adj = new ArrayList<>();
        for (int i = 0; i < 2 * n; i++) adj.add(new ArrayList<>());
        for (int[] l : legs) {
            adj.get(l[0]).add(new int[]{l[1], l[2]});                   // coupon unused, full fare
            adj.get(l[0] + n).add(new int[]{l[1] + n, l[2]});           // coupon already used, full fare
            adj.get(l[0]).add(new int[]{l[1] + n, l[2] / 2});           // use the coupon on this leg
        }
        long[] dist = dijkstra(adj, src);
        long best = Math.min(dist[dst], dist[dst + n]);
        System.out.println("states: " + 2 * n + " (city, coupon used), state edges: " + 3 * legs.length);
        System.out.println("cheapest with the coupon: " + best);

        List<List<int[]>> plain = new ArrayList<>();
        for (int i = 0; i < n; i++) plain.add(new ArrayList<>());
        for (int[] l : legs) plain.get(l[0]).add(new int[]{l[1], l[2]});
        int[] parent = new int[n], legFare = new int[n];
        long[] full = dijkstra(plain, src, parent, legFare);
        List<String> route = new ArrayList<>();
        int dearest = 0;
        for (int v = dst; v != -1; v = parent[v]) { route.add(CITY[v]); if (v != src) dearest = Math.max(dearest, legFare[v]); }
        Collections.reverse(route);
        System.out.println("cheapest without it: " + full[dst] + " (" + String.join(" -> ", route) + ")");
        System.out.println("greedy, halve the dearest leg of that route: " + (full[dst] - dearest + dearest / 2));
    }

    static long[] dijkstra(List<List<int[]>> adj, int src) {
        return dijkstra(adj, src, new int[adj.size()], new int[adj.size()]);
    }

    // parent[v] and legFare[v]: the previous vertex on the cheapest route to v and the fare of that leg.
    static long[] dijkstra(List<List<int[]>> adj, int src, int[] parent, int[] legFare) {
        long[] dist = new long[adj.size()];
        Arrays.fill(dist, Long.MAX_VALUE);
        Arrays.fill(parent, -1);
        dist[src] = 0;
        PriorityQueue<long[]> pq = new PriorityQueue<>(Comparator.comparingLong(e -> e[0]));
        pq.add(new long[]{0, src});
        while (!pq.isEmpty()) {
            long[] top = pq.poll();
            int u = (int) top[1];
            if (top[0] > dist[u]) continue;
            for (int[] e : adj.get(u)) {
                if (top[0] + e[1] < dist[e[0]]) {
                    dist[e[0]] = top[0] + e[1];
                    parent[e[0]] = u;
                    legFare[e[0]] = e[1];
                    pq.add(new long[]{dist[e[0]], e[0]});
                }
            }
        }
        return dist;
    }
}
