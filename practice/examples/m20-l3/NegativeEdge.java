import java.util.*;

/**
 * Lesson 20.3 · why negative edges break Dijkstra, in three experiments.
 * 1. Four cities, one leg with a ₹400 cashback (weight -400). The textbook version, which treats a
 *    city as final the first time it is polled, returns a wrong fare. The lazy version, which
 *    re-adds a city whenever its fare drops, returns the right fare, but settles cities twice.
 * 2. A family of graphs on which the lazy version settles cities 2^k times (k + 1 cities).
 * 3. A loop whose total is negative: the lazy version never stops on its own.
 * Edges are long[]{from, to, weight}, because the weights in experiment 2 grow like 4^k.
 */
public class NegativeEdge {
    record Result(long[] dist, long settles) {}

    public static void main(String[] args) {
        long[][] legs = {{0, 1, 200}, {0, 2, 500}, {2, 1, -400}, {1, 3, 100}};   // Surat -> Vadodara pays back 400
        long[] textbook = textbook(4, legs);
        Result lazy = lazy(4, legs, Long.MAX_VALUE);
        long[] bf = bellmanFord(4, legs);
        System.out.println("fare to Mumbai: textbook " + textbook[3] + ", lazy " + lazy.dist()[3] + ", Bellman-Ford " + bf[3]);
        System.out.println("the lazy version settled 4 cities " + lazy.settles() + " times");

        System.out.println("doubling family (k + 1 cities, k(k + 1)/2 legs):");
        for (int k = 4; k <= 16; k += 4) {
            long[][] g = doubling(k);
            Result r = lazy(k + 1, g, Long.MAX_VALUE);
            boolean right = Arrays.equals(r.dist(), bellmanFord(k + 1, g));
            System.out.printf("k = %2d: %3d legs, the lazy version settles %6d times, distances right: %b%n", k, g.length, r.settles(), right);
        }

        long[][] loop = {{0, 1, 5}, {1, 2, -3}, {2, 1, 1}};                      // 1 -> 2 -> 1 totals -2
        Result r = lazy(3, loop, 1_000_000);
        System.out.println("negative loop: stopped after 1000000 settles, dist[1] = " + r.dist()[1]);
    }

    // The textbook version: a city is final the first time it is polled and is never settled again.
    static long[] textbook(int n, long[][] edges) {
        List<List<long[]>> adj = adjacency(n, edges);
        long[] dist = new long[n];
        Arrays.fill(dist, Long.MAX_VALUE);
        dist[0] = 0;
        boolean[] done = new boolean[n];
        PriorityQueue<long[]> pq = new PriorityQueue<>(Comparator.comparingLong(e -> e[0]));
        pq.add(new long[]{0, 0});
        while (!pq.isEmpty()) {
            int u = (int) pq.poll()[1];
            if (done[u]) continue;
            done[u] = true;
            for (long[] e : adj.get(u)) {
                int v = (int) e[0];
                if (!done[v] && dist[u] + e[1] < dist[v]) { dist[v] = dist[u] + e[1]; pq.add(new long[]{dist[v], v}); }
            }
        }
        return dist;
    }

    // The lazy version of the lesson: skip an entry only if it is stale (d > dist[u]).
    static Result lazy(int n, long[][] edges, long maxSettles) {
        List<List<long[]>> adj = adjacency(n, edges);
        long[] dist = new long[n];
        Arrays.fill(dist, Long.MAX_VALUE);
        dist[0] = 0;
        PriorityQueue<long[]> pq = new PriorityQueue<>(Comparator.comparingLong(e -> e[0]));
        pq.add(new long[]{0, 0});
        long settles = 0;
        while (!pq.isEmpty() && settles < maxSettles) {
            long[] top = pq.poll();
            int u = (int) top[1];
            if (top[0] > dist[u]) continue;
            settles++;
            for (long[] e : adj.get(u)) {
                int v = (int) e[0];
                if (dist[u] + e[1] < dist[v]) { dist[v] = dist[u] + e[1]; pq.add(new long[]{dist[v], v}); }
            }
        }
        return new Result(dist, settles);
    }

    static long[] bellmanFord(int n, long[][] edges) {
        long[] dist = new long[n];
        Arrays.fill(dist, Long.MAX_VALUE);
        dist[0] = 0;
        for (int round = 1; round < n; round++) {
            for (long[] e : edges) {
                int u = (int) e[0], v = (int) e[1];
                if (dist[u] != Long.MAX_VALUE && dist[u] + e[2] < dist[v]) dist[v] = dist[u] + e[2];
            }
        }
        return dist;
    }

    // City 0 reaches city i for 4^i; city i reaches every lower city j for 4^j - 4^i - 2^i. A route
    // 0 -> i1 -> i2 -> ... -> j costs 4^j minus the sum of 2^i over the cities i it passes, so every
    // set of higher cities gives j a different fare, and the queue finds them one after another.
    static long[][] doubling(int k) {
        List<long[]> g = new ArrayList<>();
        for (int i = 1; i <= k; i++) {
            g.add(new long[]{0, i, 1L << (2 * i)});
            for (int j = 1; j < i; j++) g.add(new long[]{i, j, (1L << (2 * j)) - (1L << (2 * i)) - (1L << i)});
        }
        return g.toArray(long[][]::new);
    }

    static List<List<long[]>> adjacency(int n, long[][] edges) {
        List<List<long[]>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (long[] e : edges) adj.get((int) e[0]).add(new long[]{e[1], e[2]});
        return adj;
    }
}
