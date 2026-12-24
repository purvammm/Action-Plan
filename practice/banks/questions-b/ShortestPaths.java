// ShortestPaths.java · Dijkstra with a negative edge, re-inserting Dijkstra's exponential worst case,
// adding a constant to every weight, Bellman-Ford and negative cycles, 0-1 BFS against Dijkstra,
// a dense graph, "at most k legs" with and without the copy, and a DAG with negative weights.
// Fixed seeds: every line except the [timing] lines is the same on every run.
// Questions: ch-dijkstra-negative, ch-zero-one-bfs, ch-shortest-path-choice, ch-dag-shortest-path,
// ch-dense-dijkstra, pr-dijkstra, te-separating-test.
// Run: java --source 21 ShortestPaths.java
import java.util.*;

public class ShortestPaths {
    record Edge(int u, int v, long w) {}
    static final long INF = Long.MAX_VALUE / 4;
    static long pops;

    static List<List<Edge>> adj(int n, List<Edge> edges) {
        List<List<Edge>> g = new ArrayList<>();
        for (int i = 0; i < n; i++) g.add(new ArrayList<>());
        for (Edge e : edges) g.get(e.u()).add(e);
        return g;
    }
    // the textbook version: a vertex is settled once, when it is first polled
    static long[] dijkstraSettled(int n, List<Edge> edges, int s) {
        List<List<Edge>> g = adj(n, edges); long[] dist = new long[n]; Arrays.fill(dist, INF); boolean[] done = new boolean[n];
        PriorityQueue<long[]> pq = new PriorityQueue<>((a, b) -> a[0] != b[0] ? Long.compare(a[0], b[0]) : Long.compare(a[1], b[1]));
        dist[s] = 0; pq.add(new long[]{0, s}); pops = 0;
        while (!pq.isEmpty()) {
            long[] top = pq.poll(); int u = (int) top[1];
            if (done[u]) continue;
            done[u] = true; pops++;
            for (Edge e : g.get(u)) if (dist[u] + e.w() < dist[e.v()]) { dist[e.v()] = dist[u] + e.w(); pq.add(new long[]{dist[e.v()], e.v()}); }
        }
        return dist;
    }
    // lazy deletion only: an entry is skipped when it is stale, so a vertex whose distance drops is expanded again
    static long[] dijkstraLazy(int n, List<Edge> edges, int s) {
        List<List<Edge>> g = adj(n, edges); long[] dist = new long[n]; Arrays.fill(dist, INF);
        PriorityQueue<long[]> pq = new PriorityQueue<>((a, b) -> a[0] != b[0] ? Long.compare(a[0], b[0]) : Long.compare(a[1], b[1]));
        dist[s] = 0; pq.add(new long[]{0, s}); pops = 0;
        while (!pq.isEmpty()) {
            long[] top = pq.poll(); int u = (int) top[1];
            if (top[0] > dist[u]) continue;
            pops++;
            for (Edge e : g.get(u)) if (dist[u] + e.w() < dist[e.v()]) { dist[e.v()] = dist[u] + e.w(); pq.add(new long[]{dist[e.v()], e.v()}); }
        }
        return dist;
    }
    static long relaxations;
    static long[] bellmanFord(int n, List<Edge> edges, int s, boolean[] negCycle) {
        long[] dist = new long[n]; Arrays.fill(dist, INF); dist[s] = 0; relaxations = 0;
        for (int round = 1; round <= n; round++) {
            boolean changed = false;
            for (Edge e : edges) { relaxations++; if (dist[e.u()] != INF && dist[e.u()] + e.w() < dist[e.v()]) { dist[e.v()] = dist[e.u()] + e.w(); changed = true; } }
            if (!changed) break;
            if (round == n) negCycle[0] = true;                   // still improving after n - 1 rounds
        }
        return dist;
    }
    static String show(long[] d) { StringBuilder sb = new StringBuilder("["); for (int i = 0; i < d.length; i++) sb.append(i > 0 ? ", " : "").append(d[i] >= INF / 2 ? "INF" : String.valueOf(d[i])); return sb.append("]").toString(); }

    public static void main(String[] args) {
        negativeEdge();
        addConstant();
        exponential();
        negativeCycle();
        zeroOne();
        zeroOneWrongEnd();
        dense();
        kLegs();
        dag();
        randomCheck();
    }

    static void negativeEdge() {
        System.out.println("-- one negative edge: A->B 2, A->C 5, C->B -4 (a rebate leg), B->D 3; true distances [0, 1, 5, 4]");
        List<Edge> e = List.of(new Edge(0, 1, 2), new Edge(0, 2, 5), new Edge(2, 1, -4), new Edge(1, 3, 3));
        System.out.println("settled once (done[] array): " + show(dijkstraSettled(4, e, 0)));
        System.out.println("lazy deletion only:          " + show(dijkstraLazy(4, e, 0)) + ", vertices expanded " + pops + " times for 4 vertices");
        System.out.println("Bellman-Ford:                " + show(bellmanFord(4, e, 0, new boolean[1])));
    }
    static void addConstant() {
        System.out.println("-- adding a constant to every weight: A->D 2; A->B 1, B->C 1, C->D -1");
        List<Edge> e = List.of(new Edge(0, 3, 2), new Edge(0, 1, 1), new Edge(1, 2, 1), new Edge(2, 3, -1));
        System.out.println("Bellman-Ford on the real weights: A to D = " + bellmanFord(4, e, 0, new boolean[1])[3] + " (three legs)");
        List<Edge> shifted = new ArrayList<>(); for (Edge x : e) shifted.add(new Edge(x.u(), x.v(), x.w() + 1));
        long[] d = dijkstraSettled(4, shifted, 0);
        System.out.println("every weight + 1, then Dijkstra: A to D = " + d[3] + ", which is the direct leg (real cost 2), not the cheapest route");
    }
    // G_k: s_k -> s_{k-1} (1), s_k -> y_k (2k), y_k -> s_{k-1} (1 - 2^(k-1) - 2k). No cycles. The cheap-looking
    // edge is expanded first, then y_k lowers s_{k-1} and all of G_{k-1} is expanded again.
    static List<Edge> trap(int k) {
        List<Edge> e = new ArrayList<>();
        for (int j = 1; j <= k; j++) {
            int s = 2 * j, y = 2 * j - 1, below = 2 * (j - 1);
            e.add(new Edge(s, below, 1)); e.add(new Edge(s, y, 2L * j)); e.add(new Edge(y, below, 1 - (1L << (j - 1)) - 2L * j));
        }
        return e;
    }
    static void exponential() {
        System.out.println("-- re-inserting Dijkstra on negative edges without a negative cycle (2k + 1 vertices, 3k edges)");
        for (int k : new int[]{5, 10, 15, 20}) {
            List<Edge> e = trap(k); int n = 2 * k + 1, s = 2 * k;
            long[] lazy = dijkstraLazy(n, e, s); long lazyPops = pops;
            long[] bf = bellmanFord(n, e, s, new boolean[1]);
            long[] once = dijkstraSettled(n, e, s);
            System.out.printf("k = %2d: %2d vertices; lazy version expanded %,d vertices (3 * 2^k - 2 = %,d), correct %b; settled-once version correct %b; Bellman-Ford %,d edge checks%n",
                k, n, lazyPops, 3L * (1L << k) - 2, Arrays.equals(lazy, bf), Arrays.equals(once, bf), relaxations);
        }
    }
    static void negativeCycle() {
        System.out.println("-- a negative cycle: A->B 1, B->C 2, C->B -3, C->D 1");
        List<Edge> e = List.of(new Edge(0, 1, 1), new Edge(1, 2, 2), new Edge(2, 1, -3), new Edge(2, 3, 1));
        boolean[] neg = new boolean[1]; bellmanFord(4, e, 0, neg);
        System.out.println("an edge still relaxes in round V = 4: negative cycle reported " + neg[0]);
    }

    // ------------------------------------------------------------ weights 0 and 1 on a grid
    static void zeroOne() {
        System.out.println("-- 0-1 BFS against Dijkstra: 1000 x 1000 yard grid, 60% of cells blocked; entering a blocked cell costs 1, a free one 0");
        int n = 1000; Random rnd = new Random(41); boolean[] blocked = new boolean[n * n];
        for (int i = 0; i < n * n; i++) blocked[i] = rnd.nextInt(100) < 60;
        blocked[0] = false;
        int[] dr = {-1, 0, 1, 0}, dc = {0, 1, 0, -1};
        long t0 = System.nanoTime();
        int[] d1 = new int[n * n]; Arrays.fill(d1, Integer.MAX_VALUE); d1[0] = 0;
        ArrayDeque<Integer> dq = new ArrayDeque<>(); dq.add(0); long pushes01 = 1;
        while (!dq.isEmpty()) {
            int c = dq.pollFirst();
            for (int k = 0; k < 4; k++) { int r = c / n + dr[k], cc = c % n + dc[k]; if (r < 0 || r >= n || cc < 0 || cc >= n) continue;
                int v = r * n + cc, w = blocked[v] ? 1 : 0;
                if (d1[c] + w < d1[v]) { d1[v] = d1[c] + w; if (w == 0) dq.addFirst(v); else dq.addLast(v); pushes01++; } }
        }
        long t1 = System.nanoTime();
        int[] d2 = new int[n * n]; Arrays.fill(d2, Integer.MAX_VALUE); d2[0] = 0;
        PriorityQueue<long[]> pq = new PriorityQueue<>((a, b) -> Long.compare(a[0], b[0])); pq.add(new long[]{0, 0}); long pushesPq = 1;
        while (!pq.isEmpty()) {
            long[] top = pq.poll(); int c = (int) top[1]; if (top[0] > d2[c]) continue;
            for (int k = 0; k < 4; k++) { int r = c / n + dr[k], cc = c % n + dc[k]; if (r < 0 || r >= n || cc < 0 || cc >= n) continue;
                int v = r * n + cc, w = blocked[v] ? 1 : 0;
                if (d2[c] + w < d2[v]) { d2[v] = d2[c] + w; pq.add(new long[]{d2[v], v}); pushesPq++; } }
        }
        long t2 = System.nanoTime();
        System.out.printf("same distances: %b; cost to the far corner %d; deque pushes %,d, heap pushes %,d%n", Arrays.equals(d1, d2), d1[n * n - 1], pushes01, pushesPq);
        System.out.printf("[timing] 0-1 BFS %.0f ms, Dijkstra %.0f ms%n", (t1 - t0) / 1e6, (t2 - t1) / 1e6);
    }

    // 0-1 BFS with the 0-edge neighbour pushed to the back by mistake, and a vertex final when polled
    static long[] zeroOneWrongEnd(int n, List<Edge> edges, int s) {
        List<List<Edge>> g = adj(n, edges); long[] dist = new long[n]; Arrays.fill(dist, INF); boolean[] done = new boolean[n];
        ArrayDeque<Integer> dq = new ArrayDeque<>(); dist[s] = 0; dq.add(s);
        while (!dq.isEmpty()) { int u = dq.pollFirst(); if (done[u]) continue; done[u] = true;
            for (Edge e : g.get(u)) if (!done[e.v()] && dist[u] + e.w() < dist[e.v()]) { dist[e.v()] = dist[u] + e.w(); dq.addLast(e.v()); } }
        return dist;
    }
    static long[] zeroOneRight(int n, List<Edge> edges, int s) {
        List<List<Edge>> g = adj(n, edges); long[] dist = new long[n]; Arrays.fill(dist, INF); boolean[] done = new boolean[n];
        ArrayDeque<Integer> dq = new ArrayDeque<>(); dist[s] = 0; dq.add(s);
        while (!dq.isEmpty()) { int u = dq.pollFirst(); if (done[u]) continue; done[u] = true;
            for (Edge e : g.get(u)) if (!done[e.v()] && dist[u] + e.w() < dist[e.v()]) { dist[e.v()] = dist[u] + e.w(); if (e.w() == 0) dq.addFirst(e.v()); else dq.addLast(e.v()); } }
        return dist;
    }
    static void zeroOneWrongEnd() {
        System.out.println("-- 0-1 BFS: s->a 1, s->b 0, b->a 0 (vertices s, a, b); true costs [0, 0, 0]");
        List<Edge> e = List.of(new Edge(0, 1, 1), new Edge(0, 2, 0), new Edge(2, 1, 0));
        System.out.println("0-edges to the front: " + show(zeroOneRight(3, e, 0)) + "; 0-edges to the back, final when polled: " + show(zeroOneWrongEnd(3, e, 0)));
    }

    // ------------------------------------------------------------ a dense graph: heap against an O(V^2) scan
    static void dense() {
        int n = 3000; Random rnd = new Random(51); int[][] w = new int[n][n];
        System.out.println("-- dense graph: every pair of 3000 stations linked, random fares 1..10^6");
        for (int u = 0; u < n; u++) for (int v = 0; v < n; v++) w[u][v] = u == v ? 0 : 1 + rnd.nextInt(1_000_000);
        denseRun(n, w);
        System.out.println("-- dense graph: every pair of 3000 stations linked, fare 2|u - v| - 1, so every relaxation succeeds");
        for (int u = 0; u < n; u++) for (int v = 0; v < n; v++) w[u][v] = u == v ? 0 : 2 * Math.abs(u - v) - 1;
        denseRun(n, w);
    }
    static void denseRun(int n, int[][] w) {
        long t0 = System.nanoTime();
        long[] da = new long[n]; Arrays.fill(da, INF); da[0] = 0; boolean[] done = new boolean[n];
        for (int it = 0; it < n; it++) {
            int u = -1; for (int v = 0; v < n; v++) if (!done[v] && (u < 0 || da[v] < da[u])) u = v;
            done[u] = true; for (int v = 0; v < n; v++) if (!done[v] && da[u] + w[u][v] < da[v]) da[v] = da[u] + w[u][v];
        }
        long t1 = System.nanoTime();
        long[] dh = new long[n]; Arrays.fill(dh, INF); dh[0] = 0; PriorityQueue<long[]> pq = new PriorityQueue<>((a, b) -> Long.compare(a[0], b[0]));
        pq.add(new long[]{0, 0}); long pushes = 1;
        while (!pq.isEmpty()) { long[] top = pq.poll(); int u = (int) top[1]; if (top[0] > dh[u]) continue;
            for (int v = 0; v < n; v++) if (dh[u] + w[u][v] < dh[v]) { dh[v] = dh[u] + w[u][v]; pq.add(new long[]{dh[v], v}); pushes++; } }
        long t2 = System.nanoTime();
        System.out.printf("same distances: %b; %,d edges; heap pushes %,d (V log V would be about %,d)%n", Arrays.equals(da, dh), (long) n * (n - 1), pushes, (long) (n * (Math.log(n) / Math.log(2))));
        System.out.printf("[timing] O(V^2) array scan %.0f ms, binary heap %.0f ms%n", (t1 - t0) / 1e6, (t2 - t1) / 1e6);
    }

    // ------------------------------------------------------------ at most k legs: rounds need a copy
    static long kLegs(int n, List<Edge> edges, int s, int t, int legs, boolean copy) {
        long[] dist = new long[n]; Arrays.fill(dist, INF); dist[s] = 0;
        for (int round = 0; round < legs; round++) {
            long[] prev = copy ? dist.clone() : dist;
            for (Edge e : edges) if (prev[e.u()] != INF && prev[e.u()] + e.w() < dist[e.v()]) dist[e.v()] = prev[e.u()] + e.w();
        }
        return dist[t] == INF ? -1 : dist[t];
    }
    static void kLegs() {
        System.out.println("-- cheapest fare with at most 1 leg: A->B 100, B->C 100, A->C 500 (edges in that order)");
        List<Edge> e = List.of(new Edge(0, 1, 100), new Edge(1, 2, 100), new Edge(0, 2, 500));
        System.out.println("rounds with a copy of the previous round: " + kLegs(3, e, 0, 2, 1, true));
        System.out.println("rounds relaxing in place:                 " + kLegs(3, e, 0, 2, 1, false) + " (uses two legs)");
    }

    // ------------------------------------------------------------ DAG with negative weights
    static void dag() {
        System.out.println("-- DAG with negative weights: 20 000 stops, 60 000 one-way legs from lower to higher number, fares -100..100");
        int n = 20_000, m = 60_000; Random rnd = new Random(61); List<Edge> edges = new ArrayList<>();
        for (int i = 0; i < m; i++) { int a = rnd.nextInt(n - 1), b = a + 1 + rnd.nextInt(Math.min(50, n - 1 - a)); edges.add(new Edge(a, b, rnd.nextInt(201) - 100)); }
        Collections.shuffle(edges, new Random(62));                 // Bellman-Ford sees the edges in random order
        long t0 = System.nanoTime();
        List<List<Edge>> g = adj(n, edges); long[] d = new long[n]; Arrays.fill(d, INF); d[0] = 0; long dagRelax = 0;
        for (int u = 0; u < n; u++) if (d[u] != INF) for (Edge e : g.get(u)) { dagRelax++; if (d[u] + e.w() < d[e.v()]) d[e.v()] = d[u] + e.w(); }  // 0..n-1 is a topological order
        long t1 = System.nanoTime();
        long[] bf = bellmanFord(n, edges, 0, new boolean[1]);
        long t2 = System.nanoTime();
        System.out.printf("same distances: %b; topological-order relaxations %,d; Bellman-Ford edge checks %,d (%,d rounds)%n", Arrays.equals(d, bf), dagRelax, relaxations, relaxations / m);
        System.out.printf("[timing] topological order %.1f ms, Bellman-Ford %.0f ms%n", (t1 - t0) / 1e6, (t2 - t1) / 1e6);
    }

    static void randomCheck() {
        Random rnd = new Random(71); int same = 0, graphs = 2000;
        for (int g = 0; g < graphs; g++) {
            int n = 2 + rnd.nextInt(8), m = rnd.nextInt(3 * n); List<Edge> e = new ArrayList<>();
            for (int i = 0; i < m; i++) e.add(new Edge(rnd.nextInt(n), rnd.nextInt(n), rnd.nextInt(10)));
            if (Arrays.equals(dijkstraSettled(n, e, 0), bellmanFord(n, e, 0, new boolean[1]))) same++;
        }
        System.out.printf("-- %d random graphs with weights 0..9: Dijkstra equal to Bellman-Ford on %d%n", graphs, same);
    }
}
