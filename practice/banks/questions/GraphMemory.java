// GraphMemory.java · the memory of one undirected Rail Saathi network (100 000 stations, 200 000
// random links) as List<List<Integer>>, as List<int[]> edge lists per vertex, and as compressed
// arrays (CSR: offsets plus targets), plus an adjacency matrix for 10 000 stations; BFS from
// station 0 gives the same distances on the list and CSR forms.
// Questions: int-graph-memory.
// Run: java --source 21 GraphMemory.java          (lines starting with [timing] vary)
import java.lang.management.ManagementFactory;
import java.util.*;

public class GraphMemory {
    static final com.sun.management.ThreadMXBean MX = (com.sun.management.ThreadMXBean) ManagementFactory.getThreadMXBean();
    static long alloc() { return MX.getCurrentThreadAllocatedBytes(); }
    static Object keep;

    public static void main(String[] args) {
        int n = 100_000, m = 200_000;
        int[] eu = new int[m], ev = new int[m];
        Random rnd = new Random(4);
        for (int i = 0; i < m; i++) { eu[i] = rnd.nextInt(n); ev[i] = rnd.nextInt(n); }

        long a0 = alloc();
        List<List<Integer>> lists = new ArrayList<>(n);
        for (int i = 0; i < n; i++) lists.add(new ArrayList<>());
        for (int i = 0; i < m; i++) { lists.get(eu[i]).add(ev[i]); lists.get(ev[i]).add(eu[i]); }
        long a1 = alloc();
        System.out.printf("List<List<Integer>>:        %5.1f MB (%.0f bytes per directed entry)%n", (a1 - a0) / 1e6, (a1 - a0) / (2.0 * m));

        @SuppressWarnings("unchecked")
        List<int[]>[] weighted = new ArrayList[n];
        for (int i = 0; i < n; i++) weighted[i] = new ArrayList<>();
        for (int i = 0; i < m; i++) { weighted[eu[i]].add(new int[]{ev[i], 1 + i % 50}); weighted[ev[i]].add(new int[]{eu[i], 1 + i % 50}); }
        long a2 = alloc();
        System.out.printf("List<int[]>[] with weights: %5.1f MB (%.0f bytes per directed entry)%n", (a2 - a1) / 1e6, (a2 - a1) / (2.0 * m));

        int[] start = new int[n + 1], to = new int[2 * m];          // CSR: the neighbours of u are to[start[u] .. start[u + 1] - 1]
        for (int i = 0; i < m; i++) { start[eu[i] + 1]++; start[ev[i] + 1]++; }
        for (int i = 0; i < n; i++) start[i + 1] += start[i];
        int[] fill = Arrays.copyOf(start, n);
        for (int i = 0; i < m; i++) { to[fill[eu[i]]++] = ev[i]; to[fill[ev[i]]++] = eu[i]; }
        long a3 = alloc();
        System.out.printf("CSR int arrays:             %5.1f MB (%.0f bytes per directed entry, including the fill copy)%n", (a3 - a2) / 1e6, (a3 - a2) / (2.0 * m));

        long a4 = alloc();
        keep = new boolean[10_000][10_000];
        long a5 = alloc();
        System.out.printf("boolean[10 000][10 000] matrix: %.1f MB, whatever the number of edges%n", (a5 - a4) / 1e6);

        int[] d1 = bfsLists(lists, 0), d2 = bfsCsr(start, to, 0);
        System.out.println("BFS distances from station 0 identical on lists and CSR: " + Arrays.equals(d1, d2) + "; reachable: " + Arrays.stream(d1).filter(x -> x >= 0).count());
        for (int w = 0; w < 5; w++) { bfsLists(lists, 0); bfsCsr(start, to, 0); }
        long t0 = System.nanoTime(); for (int w = 0; w < 10; w++) bfsLists(lists, w); long t1 = System.nanoTime(); for (int w = 0; w < 10; w++) bfsCsr(start, to, w); long t2 = System.nanoTime();
        System.out.printf("[timing] 10 BFS runs: lists %.0f ms, CSR %.0f ms%n", (t1 - t0) / 1e6, (t2 - t1) / 1e6);
        if (weighted.length != n) System.out.println("unreachable");
    }
    static int[] bfsLists(List<List<Integer>> g, int s) {
        int[] d = new int[g.size()]; Arrays.fill(d, -1); d[s] = 0;
        ArrayDeque<Integer> q = new ArrayDeque<>(List.of(s));
        while (!q.isEmpty()) { int u = q.poll(); for (int v : g.get(u)) if (d[v] < 0) { d[v] = d[u] + 1; q.add(v); } }
        return d;
    }
    static int[] bfsCsr(int[] start, int[] to, int s) {
        int n = start.length - 1; int[] d = new int[n], q = new int[n]; Arrays.fill(d, -1); d[s] = 0;
        int head = 0, tail = 0; q[tail++] = s;
        while (head < tail) { int u = q[head++]; for (int e = start[u]; e < start[u + 1]; e++) { int v = to[e]; if (d[v] < 0) { d[v] = d[u] + 1; q[tail++] = v; } } }
        return d;
    }
}
