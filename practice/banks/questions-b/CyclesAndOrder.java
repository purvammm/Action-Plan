// CyclesAndOrder.java · cycle detection in directed and undirected graphs, the diamond that fools
// union-find and a two-state visited check, parallel edges, Kahn's algorithm with a cycle, DFS
// finishing order, and why a checker is needed when many orders are valid.
// Fixed seeds: the output is the same on every run.
// Questions: ch-cycle-detection, ch-topo-two-ways, te-checker.
// Run: java --source 21 CyclesAndOrder.java
import java.util.*;

public class CyclesAndOrder {
    static List<List<Integer>> directed(int n, int[][] edges) {
        List<List<Integer>> g = new ArrayList<>(); for (int i = 0; i < n; i++) g.add(new ArrayList<>());
        for (int[] e : edges) g.get(e[0]).add(e[1]);
        return g;
    }
    // white 0, grey 1 (on the current path), black 2 (finished); returns a cycle or null
    static List<Integer> colourCycle(List<List<Integer>> g) {
        int n = g.size(); int[] colour = new int[n], parent = new int[n]; Arrays.fill(parent, -1);
        for (int s = 0; s < n; s++) if (colour[s] == 0) { List<Integer> c = visit(g, s, colour, parent); if (c != null) return c; }
        return null;
    }
    static List<Integer> visit(List<List<Integer>> g, int u, int[] colour, int[] parent) {
        colour[u] = 1;
        for (int v : g.get(u)) {
            if (colour[v] == 1) { List<Integer> cyc = new ArrayList<>(); for (int x = u; x != v; x = parent[x]) cyc.add(x); cyc.add(v); Collections.reverse(cyc); return cyc; }
            if (colour[v] == 0) { parent[v] = u; List<Integer> c = visit(g, v, colour, parent); if (c != null) return c; }
        }
        colour[u] = 2;
        return null;
    }
    // the wrong directed check: any edge to an already visited vertex counts as a cycle
    static boolean twoStateSaysCycle(List<List<Integer>> g) {
        boolean[] seen = new boolean[g.size()];
        for (int s = 0; s < g.size(); s++) if (!seen[s]) { ArrayDeque<Integer> st = new ArrayDeque<>(); st.push(s); seen[s] = true;
            while (!st.isEmpty()) { int u = st.pop(); for (int v : g.get(u)) { if (seen[v]) return true; seen[v] = true; st.push(v); } } }
        return false;
    }
    static int find(int[] p, int x) { while (p[x] != x) { p[x] = p[p[x]]; x = p[x]; } return x; }
    static int unionFindFirstCycleEdge(int n, int[][] edges) {   // index of the edge that closes a cycle, or -1
        int[] p = new int[n]; for (int i = 0; i < n; i++) p[i] = i;
        for (int i = 0; i < edges.length; i++) { int a = find(p, edges[i][0]), b = find(p, edges[i][1]); if (a == b) return i; p[a] = b; }
        return -1;
    }
    // undirected DFS that skips the parent vertex (wrong with parallel edges) or the parent edge (right)
    static boolean undirectedCycle(int n, int[][] edges, boolean skipParentEdge) {
        List<List<int[]>> g = new ArrayList<>(); for (int i = 0; i < n; i++) g.add(new ArrayList<>());
        for (int i = 0; i < edges.length; i++) { g.get(edges[i][0]).add(new int[]{edges[i][1], i}); g.get(edges[i][1]).add(new int[]{edges[i][0], i}); }
        boolean[] seen = new boolean[n];
        for (int s = 0; s < n; s++) if (!seen[s] && dfsUndirected(g, s, -1, -1, seen, skipParentEdge)) return true;
        return false;
    }
    static boolean dfsUndirected(List<List<int[]>> g, int u, int parent, int parentEdge, boolean[] seen, boolean byEdge) {
        seen[u] = true;
        for (int[] e : g.get(u)) {
            int v = e[0], id = e[1];
            if (byEdge ? id == parentEdge : v == parent) continue;
            if (seen[v]) return true;
            if (dfsUndirected(g, v, u, id, seen, byEdge)) return true;
        }
        return false;
    }
    static List<Integer> kahn(List<List<Integer>> g, boolean smallestFirst) {
        int n = g.size(); int[] indeg = new int[n];
        for (List<Integer> l : g) for (int v : l) indeg[v]++;
        Queue<Integer> q = smallestFirst ? new PriorityQueue<>() : new ArrayDeque<>();
        for (int v = 0; v < n; v++) if (indeg[v] == 0) q.add(v);
        List<Integer> order = new ArrayList<>();
        while (!q.isEmpty()) { int u = q.poll(); order.add(u); for (int v : g.get(u)) if (--indeg[v] == 0) q.add(v); }
        return order;
    }
    static List<Integer> dfsOrder(List<List<Integer>> g) {
        int n = g.size(); boolean[] seen = new boolean[n]; List<Integer> post = new ArrayList<>();
        for (int s = 0; s < n; s++) if (!seen[s]) post(g, s, seen, post);
        Collections.reverse(post);
        return post;
    }
    static void post(List<List<Integer>> g, int u, boolean[] seen, List<Integer> out) { seen[u] = true; for (int v : g.get(u)) if (!seen[v]) post(g, v, seen, out); out.add(u); }
    static boolean validOrder(List<List<Integer>> g, List<Integer> order) {      // the checker
        int n = g.size(); if (order.size() != n) return false;
        int[] pos = new int[n]; Arrays.fill(pos, -1);
        for (int i = 0; i < n; i++) { int v = order.get(i); if (v < 0 || v >= n || pos[v] >= 0) return false; pos[v] = i; }
        for (int u = 0; u < n; u++) for (int v : g.get(u)) if (pos[u] > pos[v]) return false;
        return true;
    }

    public static void main(String[] args) {
        System.out.println("-- directed graphs");
        int[][] diamond = {{0, 1}, {0, 2}, {1, 3}, {2, 3}};
        List<List<Integer>> d = directed(4, diamond);
        System.out.println("diamond 0->1, 0->2, 1->3, 2->3: three colours find " + colourCycle(d) + "; two-state visited says cycle: " + twoStateSaysCycle(d)
            + "; union-find on the same edges says cycle at edge " + unionFindFirstCycleEdge(4, diamond));
        int[][] loop = {{0, 1}, {1, 2}, {2, 3}, {3, 1}, {3, 4}, {5, 4}};
        List<List<Integer>> c = directed(6, loop);
        System.out.println("0->1, 1->2, 2->3, 3->1, 3->4, 5->4: three colours find the cycle " + colourCycle(c));
        System.out.println("Kahn on the same graph places " + kahn(c, false) + " and stops: " + kahn(c, false).size() + " of 6 placed");

        System.out.println("-- undirected graphs");
        int[][] parallel = {{0, 1}, {1, 0}};
        System.out.println("two parallel links between stations 0 and 1: skip the parent vertex -> cycle " + undirectedCycle(2, parallel, false)
            + " (found from station 0's second link); skip the parent edge -> cycle " + undirectedCycle(2, parallel, true) + "; union-find -> cycle at edge " + unionFindFirstCycleEdge(2, parallel));
        int[][] treeBothWays = {{0, 1}, {1, 0}, {1, 2}, {2, 1}, {1, 3}, {3, 1}};
        System.out.println("tree 0-1, 1-2, 1-3 stored both ways, checked with the directed three colours: cycle " + colourCycle(directed(4, treeBothWays)));
        int[][] tri = {{0, 1}, {1, 2}, {2, 0}};
        System.out.println("triangle 0-1, 1-2, 2-0: parent-vertex check -> cycle " + undirectedCycle(3, tri, false) + "; union-find -> cycle at edge " + unionFindFirstCycleEdge(3, tri));
        int[][] tree = {{0, 1}, {1, 2}, {1, 3}};
        System.out.println("tree 0-1, 1-2, 1-3: parent-vertex check -> cycle " + undirectedCycle(4, tree, false) + "; union-find -> " + unionFindFirstCycleEdge(4, tree));

        System.out.println("-- topological orders of random DAGs (10 tasks, 15 prerequisites each)");
        Random rnd = new Random(81); int trials = 1000, kahnOk = 0, dfsOk = 0, differ = 0, exactMatchesKahn = 0;
        for (int t = 0; t < trials; t++) {
            int n = 10; int[] perm = new int[n]; for (int i = 0; i < n; i++) perm[i] = i;
            for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int x = perm[i]; perm[i] = perm[j]; perm[j] = x; }
            int[][] e = new int[15][]; for (int i = 0; i < 15; i++) { int a = rnd.nextInt(n - 1), b = a + 1 + rnd.nextInt(n - 1 - a); e[i] = new int[]{perm[a], perm[b]}; }
            List<List<Integer>> g = directed(n, e);
            List<Integer> k = kahn(g, false), f = dfsOrder(g);
            if (validOrder(g, k)) kahnOk++; if (validOrder(g, f)) dfsOk++; if (!k.equals(f)) differ++;
            if (kahn(g, true).equals(k)) exactMatchesKahn++;
        }
        System.out.printf("Kahn valid %d/%d, DFS finishing order valid %d/%d, the two orders differ on %d graphs; Kahn with a min-heap equals Kahn with a FIFO queue on %d%n", kahnOk, trials, dfsOk, trials, differ, exactMatchesKahn);
        List<List<Integer>> small = directed(4, new int[][]{{3, 1}, {2, 0}});
        System.out.println("tasks 3->1, 2->0: FIFO Kahn " + kahn(small, false) + ", min-heap Kahn (smallest first) " + kahn(small, true) + ", DFS " + dfsOrder(small)
            + "; checker accepts all three: " + (validOrder(small, kahn(small, false)) && validOrder(small, kahn(small, true)) && validOrder(small, dfsOrder(small)))
            + "; checker rejects [1, 3, 0, 2]: " + !validOrder(small, List.of(1, 3, 0, 2)));
    }
}
