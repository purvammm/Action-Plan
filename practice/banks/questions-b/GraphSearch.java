// GraphSearch.java · BFS against DFS: memory, first paths, many sources, two directions, lists
// against a matrix, and when to mark a vertex visited. Fixed seeds, so every line except the
// [timing] lines is the same on every run.
// Questions: ch-bfs-dfs, ch-tree-bfs-or-dfs, ch-multi-source-bfs, ch-bidirectional-bfs,
// ch-list-or-matrix, te-visited-timing.
// Run: java --source 21 GraphSearch.java
import java.lang.management.ManagementFactory;
import java.util.*;

public class GraphSearch {
    static final com.sun.management.ThreadMXBean MX = (com.sun.management.ThreadMXBean) ManagementFactory.getThreadMXBean();
    static long allocated() { return MX.getCurrentThreadAllocatedBytes(); }
    static Object keep;
    static final int[] DR = {-1, 0, 1, 0}, DC = {0, 1, 0, -1};   // up, right, down, left

    public static void main(String[] args) {
        memory();
        firstPath();
        multiSource();
        bidirectional();
        listOrMatrix();
        visitedTiming();
    }

    // ------------------------------------------------------------ memory: queue against call stack
    // BFS keeps the frontier; a recursive DFS keeps one frame per vertex on the current path. The DFS
    // here is the recursive one simulated with an explicit stack of frames, so its depth is exactly
    // the recursion depth the recursive version would need.
    static void memory() {
        System.out.println("-- memory: BFS queue peak against recursive DFS depth");
        int n = 1000;
        System.out.printf("open %d x %d grid from a corner: BFS queue peak %d, DFS depth %d%n", n, n, gridBfsPeak(n, 0, 0), gridDfsDepth(n, 0, 0));
        System.out.printf("open %d x %d grid from the centre: BFS queue peak %d, DFS depth %d%n", n, n, gridBfsPeak(n, n / 2, n / 2), gridDfsDepth(n, n / 2, n / 2));
        int levels = 20, nodes = (1 << levels) - 1;               // complete binary tree, heap numbering 1..nodes
        int peak = 0, head = 0, tail = 0; int[] q = new int[nodes + 1];
        q[tail++] = 1;
        while (head < tail) { peak = Math.max(peak, tail - head); int u = q[head++]; for (int c = 2 * u; c <= 2 * u + 1; c++) if (c <= nodes) q[tail++] = c; }
        System.out.printf("complete binary tree of %d nodes: BFS queue peak %d, DFS depth %d%n", nodes, peak, levels);
        System.out.printf("path of %d stations from one end: BFS queue peak 1, DFS depth %d%n", 1_000_000, 1_000_000);
    }
    static int gridBfsPeak(int n, int sr, int sc) {
        boolean[] seen = new boolean[n * n]; int[] q = new int[n * n]; int head = 0, tail = 0, peak = 0;
        q[tail++] = sr * n + sc; seen[sr * n + sc] = true;
        while (head < tail) {
            peak = Math.max(peak, tail - head);
            int cell = q[head++], r = cell / n, c = cell % n;
            for (int d = 0; d < 4; d++) { int nr = r + DR[d], nc = c + DC[d]; if (nr >= 0 && nr < n && nc >= 0 && nc < n && !seen[nr * n + nc]) { seen[nr * n + nc] = true; q[tail++] = nr * n + nc; } }
        }
        return peak;
    }
    static int gridDfsDepth(int n, int sr, int sc) {
        boolean[] seen = new boolean[n * n]; int[] cellAt = new int[n * n], dirAt = new int[n * n];
        int top = 0, depth = 0;
        cellAt[0] = sr * n + sc; dirAt[0] = 0; seen[sr * n + sc] = true; top = 1; depth = 1;
        while (top > 0) {
            int f = top - 1, cell = cellAt[f], r = cell / n, c = cell % n;
            if (dirAt[f] == 4) { top--; continue; }               // the call returns
            int d = dirAt[f]++, nr = r + DR[d], nc = c + DC[d];
            if (nr >= 0 && nr < n && nc >= 0 && nc < n && !seen[nr * n + nc]) {
                seen[nr * n + nc] = true; cellAt[top] = nr * n + nc; dirAt[top] = 0; top++; depth = Math.max(depth, top);
            }
        }
        return depth;
    }

    // ------------------------------------------------------------ the first path DFS finds is not the shortest
    static void firstPath() {
        System.out.println("-- first route found: recursive DFS against BFS, open grid, to the cell below the start");
        int n = 50, target = n;                                  // cell (1, 0), next to the start (0, 0)
        boolean[] seen = new boolean[n * n]; int[] cellAt = new int[n * n], dirAt = new int[n * n];
        int[] order = {1, 2, 3, 0};                              // right, down, left, up
        int top = 1; cellAt[0] = 0; seen[0] = true; int dfsLen = -1;
        while (top > 0 && dfsLen < 0) {
            int f = top - 1, cell = cellAt[f];
            if (cell == target) { dfsLen = top - 1; break; }
            if (dirAt[f] == 4) { top--; continue; }
            int d = order[dirAt[f]++], nr = cell / n + DR[d], nc = cell % n + DC[d];
            if (nr >= 0 && nr < n && nc >= 0 && nc < n && !seen[nr * n + nc]) { seen[nr * n + nc] = true; cellAt[top] = nr * n + nc; dirAt[top] = 0; top++; }
        }
        int[] dist = new int[n * n]; Arrays.fill(dist, -1); int[] q = new int[n * n]; int head = 0, tail = 0;
        dist[0] = 0; q[tail++] = 0;
        while (head < tail) { int cell = q[head++]; for (int d = 0; d < 4; d++) { int nr = cell / n + DR[d], nc = cell % n + DC[d]; if (nr >= 0 && nr < n && nc >= 0 && nc < n && dist[nr * n + nc] < 0) { dist[nr * n + nc] = dist[cell] + 1; q[tail++] = nr * n + nc; } } }
        System.out.printf("%d x %d grid: DFS (right, down, left, up) first reaches cell (1, 0) after %d steps; BFS distance %d%n", n, n, dfsLen, dist[target]);
    }

    // ------------------------------------------------------------ random graphs as compressed adjacency arrays
    static int[][] randomGraph(int n, int m, long seed) {         // returns {offsets, targets}, undirected
        Random rnd = new Random(seed);
        int[] a = new int[m], b = new int[m], deg = new int[n];
        for (int i = 0; i < m; i++) { int u = rnd.nextInt(n), v = rnd.nextInt(n); while (v == u) v = rnd.nextInt(n); a[i] = u; b[i] = v; deg[u]++; deg[v]++; }
        int[] off = new int[n + 1]; for (int i = 0; i < n; i++) off[i + 1] = off[i] + deg[i];
        int[] pos = Arrays.copyOf(off, n), to = new int[2 * m];
        for (int i = 0; i < m; i++) { to[pos[a[i]]++] = b[i]; to[pos[b[i]]++] = a[i]; }
        return new int[][]{off, to};
    }
    static long polls;
    static int[] bfs(int[][] g, int[] sources) {
        int n = g[0].length - 1; int[] off = g[0], to = g[1];
        int[] dist = new int[n]; Arrays.fill(dist, -1); int[] q = new int[n]; int head = 0, tail = 0;
        for (int s : sources) if (dist[s] < 0) { dist[s] = 0; q[tail++] = s; }
        while (head < tail) { int u = q[head++]; polls++; for (int e = off[u]; e < off[u + 1]; e++) { int v = to[e]; if (dist[v] < 0) { dist[v] = dist[u] + 1; q[tail++] = v; } } }
        return dist;
    }

    static void multiSource() {
        System.out.println("-- distance to the nearest ticket office: one multi-source BFS against one BFS per office");
        int n = 100_000, m = 200_000, k = 1_000;
        int[][] g = randomGraph(n, m, 11);
        Random rnd = new Random(12); int[] offices = new int[k];
        for (int i = 0; i < k; i++) offices[i] = rnd.nextInt(n);
        long t0 = System.nanoTime(); polls = 0;
        int[] multi = bfs(g, offices);
        long multiPolls = polls, t1 = System.nanoTime();
        int[] best = new int[n]; Arrays.fill(best, Integer.MAX_VALUE); polls = 0;
        for (int s : offices) { int[] d = bfs(g, new int[]{s}); for (int v = 0; v < n; v++) if (d[v] >= 0 && d[v] < best[v]) best[v] = d[v]; }
        long eachPolls = polls, t2 = System.nanoTime();
        boolean same = true; int far = 0;
        for (int v = 0; v < n; v++) { int b = best[v] == Integer.MAX_VALUE ? -1 : best[v]; if (b != multi[v]) same = false; far = Math.max(far, multi[v]); }
        System.out.printf("%d stations, %d links, %d offices: multi-source polls %d, per-office polls %d; distances identical: %b; farthest station %d links away%n", n, m, k, multiPolls, eachPolls, same, far);
        System.out.printf("[timing] multi-source %.1f ms, one BFS per office %.0f ms%n", (t1 - t0) / 1e6, (t2 - t1) / 1e6);
    }

    // ------------------------------------------------------------ bidirectional BFS
    static long discovered;
    static int oneWay(int[][] g, int s, int t, int[] dist) {        // stops when t is discovered
        int[] off = g[0], to = g[1];
        Arrays.fill(dist, -1); int[] q = new int[dist.length]; int head = 0, tail = 0;
        dist[s] = 0; q[tail++] = s; discovered = 1;
        if (s == t) return 0;
        while (head < tail) { int u = q[head++]; for (int e = off[u]; e < off[u + 1]; e++) { int v = to[e]; if (dist[v] < 0) { dist[v] = dist[u] + 1; discovered++; if (v == t) return dist[v]; q[tail++] = v; } } }
        return -1;
    }
    static int twoWay(int[][] g, int s, int t, int[] ds, int[] dt) {
        int[] off = g[0], to = g[1];
        Arrays.fill(ds, -1); Arrays.fill(dt, -1);
        if (s == t) { discovered = 1; return 0; }
        ds[s] = 0; dt[t] = 0; discovered = 2;
        int[] fs = {s}, ft = {t}; int nfs = 1, nft = 1; int best = Integer.MAX_VALUE;
        while (nfs > 0 && nft > 0) {
            boolean fromS = nfs <= nft;                           // expand the smaller frontier by one whole layer
            int[] f = fromS ? fs : ft, mine = fromS ? ds : dt, other = fromS ? dt : ds; int nf = fromS ? nfs : nft;
            int[] next = new int[16]; int nn = 0;
            for (int i = 0; i < nf; i++) { int u = f[i]; for (int e = off[u]; e < off[u + 1]; e++) { int v = to[e];
                if (mine[v] < 0) { mine[v] = mine[u] + 1; discovered++; if (nn == next.length) next = Arrays.copyOf(next, 2 * nn); next[nn++] = v; }
                if (other[v] >= 0) best = Math.min(best, mine[u] + 1 + other[v]); } }
            if (fromS) { fs = next; nfs = nn; } else { ft = next; nft = nn; }
            if (best != Integer.MAX_VALUE) return best;           // a whole layer was expanded: best is the distance
        }
        return -1;
    }
    static void bidirectional() {
        System.out.println("-- one-way BFS against bidirectional BFS, 100 random station pairs");
        int n = 200_000, m = 600_000;
        int[][] g = randomGraph(n, m, 21);
        Random rnd = new Random(22); int[] d1 = new int[n], d2 = new int[n], d3 = new int[n];
        long sumOne = 0, sumTwo = 0; int pairs = 0, agree = 0, maxDist = 0; double sumDist = 0;
        while (pairs < 100) {
            int s = rnd.nextInt(n), t = rnd.nextInt(n);
            int a = oneWay(g, s, t, d1); long ca = discovered;
            if (a < 0) continue;
            int b = twoWay(g, s, t, d2, d3); long cb = discovered;
            pairs++; if (a == b) agree++; sumOne += ca; sumTwo += cb; sumDist += a; maxDist = Math.max(maxDist, a);
        }
        System.out.printf("%d stations, %d links: same distances %d/%d; mean distance %.2f (max %d); vertices discovered per query: one-way %.0f, bidirectional %.0f (%.0f times fewer)%n",
            n, m, agree, pairs, sumDist / pairs, maxDist, sumOne / (double) pairs, sumTwo / (double) pairs, sumOne / (double) sumTwo);
    }

    // ------------------------------------------------------------ adjacency lists against a matrix
    static void listOrMatrix() {
        System.out.println("-- adjacency lists against an adjacency matrix");
        int n = 10_000, m = 30_000;
        int[][] g = randomGraph(n, m, 31);
        long a0 = allocated();
        boolean[][] mat = new boolean[n][n];
        long matBytes = allocated() - a0;
        for (int u = 0; u < n; u++) for (int e = g[0][u]; e < g[0][u + 1]; e++) mat[u][g[1][e]] = true;
        keep = mat;
        long t0 = System.nanoTime(); polls = 0; int[] dl = bfs(g, new int[]{0}); long t1 = System.nanoTime();
        int[] dm = new int[n]; Arrays.fill(dm, -1); int[] q = new int[n]; int head = 0, tail = 0; long reads = 0;
        dm[0] = 0; q[tail++] = 0;
        while (head < tail) { int u = q[head++]; boolean[] row = mat[u]; for (int v = 0; v < n; v++) { reads++; if (row[v] && dm[v] < 0) { dm[v] = dm[u] + 1; q[tail++] = v; } } }
        long t2 = System.nanoTime();
        System.out.printf("sparse: %d stations, %d links: matrix %.1f MB; BFS reads %d list entries against %d matrix cells; same distances: %b%n", n, m, matBytes / 1e6, 2L * m, reads, Arrays.equals(dl, dm));
        System.out.printf("[timing] sparse BFS: lists %.2f ms, matrix %.0f ms%n", (t1 - t0) / 1e6, (t2 - t1) / 1e6);
        mat = null; keep = null;

        int dn = 2_000; Random rnd = new Random(32);
        boolean[][] dense = new boolean[dn][dn]; long edges = 0;
        for (int u = 0; u < dn; u++) for (int v = u + 1; v < dn; v++) if (rnd.nextBoolean()) { dense[u][v] = dense[v][u] = true; edges++; }
        long b0 = allocated();
        List<List<Integer>> lists = new ArrayList<>();
        for (int u = 0; u < dn; u++) { List<Integer> l = new ArrayList<>(); for (int v = 0; v < dn; v++) if (dense[u][v]) l.add(v); lists.add(l); }
        long listBytes = allocated() - b0; keep = lists;
        long c0 = allocated(); boolean[][] copy = new boolean[dn][dn]; long denseMat = allocated() - c0; keep = copy;
        System.out.printf("dense: %d stations, %d links (half of all pairs): List<List<Integer>> %.1f MB, boolean matrix %.1f MB%n", dn, edges, listBytes / 1e6, denseMat / 1e6);
    }

    // ------------------------------------------------------------ marking visited on discovery or on removal
    static void visitedTiming() {
        System.out.println("-- marking visited when a vertex is queued against when it is polled");
        // triangle s-a, s-b, a-b; dist set at every discovery of an unmarked vertex
        int[][] adj = {{1, 2}, {0, 2}, {0, 1}};
        for (boolean early : new boolean[]{true, false}) {
            int[] dist = new int[3]; boolean[] mark = new boolean[3]; ArrayDeque<Integer> q = new ArrayDeque<>();
            q.add(0); if (early) mark[0] = true;
            while (!q.isEmpty()) { int u = q.poll(); if (!early) { if (mark[u]) continue; mark[u] = true; }
                for (int v : adj[u]) if (!mark[v]) { dist[v] = dist[u] + 1; if (early) mark[v] = true; q.add(v); } }
            System.out.printf("triangle s, a, b, %s: dist = %s%n", early ? "marked when queued" : "marked when polled", Arrays.toString(dist));
        }
        int n = 1000;
        System.out.printf("open %d x %d grid from a corner: cells queued %d when marked on queueing, %d when marked on polling%n", n, n, gridQueued(n, true), gridQueued(n, false));
        int k = 2000; long early = k, late = 0;                    // complete graph on k stations
        boolean[] mark = new boolean[k]; ArrayDeque<Integer> q = new ArrayDeque<>(); q.add(0); late = 1;
        while (!q.isEmpty()) { int u = q.poll(); if (mark[u]) continue; mark[u] = true; for (int v = 0; v < k; v++) if (v != u && !mark[v]) { q.add(v); late++; } }
        System.out.printf("complete graph on %d stations: queued %d when marked on queueing, %d when marked on polling%n", k, early, late);
    }
    static long gridQueued(int n, boolean early) {
        boolean[] mark = new boolean[n * n]; ArrayDeque<Integer> q = new ArrayDeque<>(); long queued = 1;
        q.add(0); if (early) mark[0] = true;
        while (!q.isEmpty()) {
            int cell = q.poll();
            if (!early) { if (mark[cell]) continue; mark[cell] = true; }
            for (int d = 0; d < 4; d++) { int nr = cell / n + DR[d], nc = cell % n + DC[d];
                if (nr >= 0 && nr < n && nc >= 0 && nc < n && !mark[nr * n + nc]) { if (early) mark[nr * n + nc] = true; q.add(nr * n + nc); queued++; } }
        }
        return queued;
    }
}
