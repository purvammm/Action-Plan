import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Random;
import java.util.function.Supplier;

// Lesson 18.1: one random undirected graph (n = 200 000 vertices, m = 1 000 000 edges, the size of a
// large CSES or OA input) stored four ways, then built and searched with the same BFS.
//   A. List<List<Integer>>     an ArrayList of boxed neighbours per vertex
//   B. List<List<int[]>>       an ArrayList of {to, weight} arrays per vertex (a weighted graph)
//   C. int[][]                 one exact-size int[] per vertex, sized from the degrees
//   D. CSR                     two flat arrays: start[v]..start[v + 1] indexes the neighbours in to[]
// Each timing runs 7 rounds; the first 2 warm up the JIT and the best of the other 5 is printed.
// Memory is measured after full collections and is approximate. Times differ between machines and
// runs: compare the ratios inside one run.
// Run:  java --source 21 AdjacencyTiming.java
public class AdjacencyTiming {
    static final int N = 200_000, M = 1_000_000;
    static final int[] EU = new int[M], EV = new int[M], EW = new int[M];

    static List<List<Integer>> boxed() {
        List<List<Integer>> adj = new ArrayList<>(N);
        for (int i = 0; i < N; i++) adj.add(new ArrayList<>());
        for (int i = 0; i < M; i++) {
            adj.get(EU[i]).add(EV[i]);
            adj.get(EV[i]).add(EU[i]);
        }
        return adj;
    }

    static List<List<int[]>> weighted() {
        List<List<int[]>> adj = new ArrayList<>(N);
        for (int i = 0; i < N; i++) adj.add(new ArrayList<>());
        for (int i = 0; i < M; i++) {
            adj.get(EU[i]).add(new int[]{EV[i], EW[i]});
            adj.get(EV[i]).add(new int[]{EU[i], EW[i]});
        }
        return adj;
    }

    static int[][] jagged() {
        int[] deg = new int[N];
        for (int i = 0; i < M; i++) { deg[EU[i]]++; deg[EV[i]]++; }
        int[][] adj = new int[N][];
        for (int v = 0; v < N; v++) adj[v] = new int[deg[v]];
        int[] fill = new int[N];
        for (int i = 0; i < M; i++) {
            adj[EU[i]][fill[EU[i]]++] = EV[i];
            adj[EV[i]][fill[EV[i]]++] = EU[i];
        }
        return adj;
    }

    record Csr(int[] start, int[] to) {}

    static Csr csr() {
        int[] start = new int[N + 1];
        for (int i = 0; i < M; i++) { start[EU[i] + 1]++; start[EV[i] + 1]++; }
        for (int v = 0; v < N; v++) start[v + 1] += start[v];   // prefix sums: where each list begins
        int[] next = Arrays.copyOf(start, N);
        int[] to = new int[2 * M];
        for (int i = 0; i < M; i++) {
            to[next[EU[i]]++] = EV[i];
            to[next[EV[i]]++] = EU[i];
        }
        return new Csr(start, to);
    }

    // The same BFS for every layout: an int[] queue and an int[] dist; returns the sum of distances.
    static long bfsBoxed(List<List<Integer>> adj) {
        int[] dist = new int[N], queue = new int[N];
        Arrays.fill(dist, -1);
        int head = 0, tail = 0;
        dist[0] = 0; queue[tail++] = 0;
        long sum = 0;
        while (head < tail) {
            int u = queue[head++];
            sum += dist[u];
            for (int v : adj.get(u)) if (dist[v] == -1) { dist[v] = dist[u] + 1; queue[tail++] = v; }
        }
        return sum;
    }

    static long bfsWeighted(List<List<int[]>> adj) {
        int[] dist = new int[N], queue = new int[N];
        Arrays.fill(dist, -1);
        int head = 0, tail = 0;
        dist[0] = 0; queue[tail++] = 0;
        long sum = 0;
        while (head < tail) {
            int u = queue[head++];
            sum += dist[u];
            for (int[] e : adj.get(u)) if (dist[e[0]] == -1) { dist[e[0]] = dist[u] + 1; queue[tail++] = e[0]; }
        }
        return sum;
    }

    static long bfsJagged(int[][] adj) {
        int[] dist = new int[N], queue = new int[N];
        Arrays.fill(dist, -1);
        int head = 0, tail = 0;
        dist[0] = 0; queue[tail++] = 0;
        long sum = 0;
        while (head < tail) {
            int u = queue[head++];
            sum += dist[u];
            for (int v : adj[u]) if (dist[v] == -1) { dist[v] = dist[u] + 1; queue[tail++] = v; }
        }
        return sum;
    }

    static long bfsCsr(Csr g) {
        int[] dist = new int[N], queue = new int[N];
        Arrays.fill(dist, -1);
        int head = 0, tail = 0;
        dist[0] = 0; queue[tail++] = 0;
        long sum = 0;
        while (head < tail) {
            int u = queue[head++];
            sum += dist[u];
            for (int k = g.start()[u]; k < g.start()[u + 1]; k++) {
                int v = g.to()[k];
                if (dist[v] == -1) { dist[v] = dist[u] + 1; queue[tail++] = v; }
            }
        }
        return sum;
    }

    interface Work { long run(); }

    static String best(Work w) {
        long best = Long.MAX_VALUE, check = 0;
        for (int round = 0; round < 7; round++) {
            long t0 = System.nanoTime();
            check = w.run();
            long t = System.nanoTime() - t0;
            if (round >= 2) best = Math.min(best, t);
        }
        return String.format("%7.1f ms (check %d)", best / 1e6, check);
    }

    static long used() {
        Runtime rt = Runtime.getRuntime();
        for (int i = 0; i < 3; i++) System.gc();
        return rt.totalMemory() - rt.freeMemory();
    }

    static String bytesPerEntry(Supplier<Object> build) {
        long before = used();
        Object keep = build.get();
        long after = used();
        String s = String.format("%5.1f bytes per neighbour entry", (after - before) / (2.0 * M));
        if (keep.hashCode() == 42) System.out.println();    // keeps the structure alive until here
        return s;
    }

    public static void main(String[] args) {
        Random rnd = new Random(18);
        for (int i = 0; i < M; i++) {
            int u = rnd.nextInt(N), v = rnd.nextInt(N - 1);
            if (v >= u) v++;                                 // no self-loops
            EU[i] = u; EV[i] = v; EW[i] = 1 + rnd.nextInt(100);
        }
        System.out.println("Java " + System.getProperty("java.version") + ", n = " + N + ", m = " + M + " (2m = " + 2 * M + " neighbour entries)");
        System.out.println("build:");
        System.out.println("  A. List<List<Integer>>  " + best(() -> boxed().size()));
        System.out.println("  B. List<List<int[]>>    " + best(() -> weighted().size()));
        System.out.println("  C. int[][] by degree    " + best(() -> jagged().length));
        System.out.println("  D. CSR start[] + to[]   " + best(() -> csr().to().length));
        List<List<Integer>> a = boxed();
        List<List<int[]>> b = weighted();
        int[][] c = jagged();
        Csr d = csr();
        System.out.println("BFS from vertex 0 over the whole graph:");
        System.out.println("  A. List<List<Integer>>  " + best(() -> bfsBoxed(a)));
        System.out.println("  B. List<List<int[]>>    " + best(() -> bfsWeighted(b)));
        System.out.println("  C. int[][] by degree    " + best(() -> bfsJagged(c)));
        System.out.println("  D. CSR start[] + to[]   " + best(() -> bfsCsr(d)));
        System.out.println("memory while the graph is held:");
        System.out.println("  A. List<List<Integer>>  " + bytesPerEntry(AdjacencyTiming::boxed));
        System.out.println("  B. List<List<int[]>>    " + bytesPerEntry(AdjacencyTiming::weighted));
        System.out.println("  C. int[][] by degree    " + bytesPerEntry(AdjacencyTiming::jagged));
        System.out.println("  D. CSR start[] + to[]   " + bytesPerEntry(AdjacencyTiming::csr));
    }
}
