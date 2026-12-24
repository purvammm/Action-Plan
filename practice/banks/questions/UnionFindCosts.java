// UnionFindCosts.java · the parent links that find follows in four versions of union-find
// (naive, union by size, path compression, both), the height bound of union by size, and a group
// count checked against BFS on random Rail Saathi station links.
// Questions: int-union-find, int-union-find-limits.
// Run: java --source 21 UnionFindCosts.java
import java.util.*;

public class UnionFindCosts {
    static final class DSU {
        final int[] parent, size;
        final boolean bySize, compress;
        long steps;                      // parent links followed by find
        int groups;
        DSU(int n, boolean bySize, boolean compress) {
            parent = new int[n]; size = new int[n]; groups = n;
            for (int i = 0; i < n; i++) { parent[i] = i; size[i] = 1; }
            this.bySize = bySize; this.compress = compress;
        }
        int find(int x) {
            int r = x;
            while (parent[r] != r) { r = parent[r]; steps++; }
            if (compress) while (parent[x] != r) { int next = parent[x]; parent[x] = r; x = next; }
            return r;
        }
        boolean union(int a, int b) {
            int ra = find(a), rb = find(b);
            if (ra == rb) return false;
            if (bySize && size[ra] > size[rb]) { int t = ra; ra = rb; rb = t; }   // hang the smaller tree
            parent[ra] = rb; size[rb] += size[ra]; groups--;
            return true;
        }
        int height() {
            int h = 0;
            for (int i = 0; i < parent.length; i++) { int d = 0, x = i; while (parent[x] != x) { x = parent[x]; d++; } h = Math.max(h, d); }
            return h;
        }
    }

    public static void main(String[] args) {
        int n = 1 << 14;
        // Sequence 1: union(0, 1), union(0, 2), ... then find(0) n times: the naive version builds a chain.
        for (String v : List.of("naive", "by size", "compression", "both")) {
            DSU d = new DSU(n, v.equals("by size") || v.equals("both"), v.equals("compression") || v.equals("both"));
            for (int i = 1; i < n; i++) d.union(0, i);
            for (int i = 0; i < n; i++) d.find(0);
            int ops = (n - 1) + n;
            System.out.printf("%-12s n = %d: %.2f links per operation, final height %d%n", v, n, d.steps / (double) ops, d.height());
        }

        // Union by size alone: height never exceeds log2 n, whatever the unions.
        Random rnd = new Random(17);
        int worst = 0;
        for (int trial = 0; trial < 20; trial++) {
            DSU d = new DSU(n, true, false);
            for (int k = 0; k < 4 * n; k++) d.union(rnd.nextInt(n), rnd.nextInt(n));
            worst = Math.max(worst, d.height());
        }
        DSU pairs = new DSU(n, true, false);                      // merging equal sizes, the worst case
        for (int w = 1; w < n; w *= 2) for (int i = 0; i + w < n; i += 2 * w) pairs.union(i, i + w);
        System.out.println("union by size, n = " + n + ": largest height over 20 random runs " + worst + "; merging equal-sized groups gives " + pairs.height() + " = log2 n");

        // Counting groups: compared with BFS on the same random links.
        int stations = 100_000, links = 80_000;
        DSU d = new DSU(stations, true, true);
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < stations; i++) adj.add(new ArrayList<>());
        Random r = new Random(23);
        for (int k = 0; k < links; k++) { int a = r.nextInt(stations), b = r.nextInt(stations); d.union(a, b); adj.get(a).add(b); adj.get(b).add(a); }
        boolean[] seen = new boolean[stations];
        int comps = 0;
        ArrayDeque<Integer> q = new ArrayDeque<>();
        for (int s = 0; s < stations; s++) {
            if (seen[s]) continue;
            comps++; seen[s] = true; q.add(s);
            while (!q.isEmpty()) { int u = q.poll(); for (int v : adj.get(u)) if (!seen[v]) { seen[v] = true; q.add(v); } }
        }
        System.out.println(stations + " stations, " + links + " random links: union-find counts " + d.groups + " groups, BFS counts " + comps
            + "; the " + 2L * links + " finds inside those unions followed " + String.format("%.2f", d.steps / (double) (2L * links)) + " parent links each on average");
    }
}
