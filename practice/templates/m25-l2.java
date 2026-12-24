import java.util.*;

// Lesson 25.2 · Strongly connected components and the condensation DAG.
// Kosaraju invariant (pass 2): the unassigned vertex that finished last in pass 1 lies in a
// component that no other unassigned component can reach, so a search from it on the REVERSED
// graph, restricted to unassigned vertices, collects exactly its own component.
// Tarjan invariant: the stack holds the vertices of components not yet completed, in discovery
// order; low[u] is the smallest disc reachable from u's subtree through vertices still on the
// stack, and u starts its component exactly when low[u] == disc[u].
class SccTemplates {

    // What varies: the graph's labels (0- or 1-based), how components are reported (labels, sizes,
    // members), and what is done with the condensation (counts, sources and sinks, a DP).
    static int[][] lists(int n, int[][] edges, boolean reversed) {   // int[][] adjacency, no boxing
        int[] deg = new int[n];
        for (int[] e : edges) deg[reversed ? e[1] : e[0]]++;
        int[][] adj = new int[n][];
        for (int u = 0; u < n; u++) adj[u] = new int[deg[u]];
        for (int[] e : edges) {
            int from = reversed ? e[1] : e[0], to = reversed ? e[0] : e[1];
            adj[from][--deg[from]] = to;
        }
        return adj;
    }

    // Kosaraju with explicit stacks (safe for 10^5 vertices). Returns comp[u] in 0..k-1, numbered
    // in a topological order of the condensation: every edge goes from a smaller to a larger label.
    static int[] kosaraju(int n, int[][] edges) {
        int[][] adj = lists(n, edges, false), radj = lists(n, edges, true);
        int[] order = new int[n], next = new int[n], stack = new int[n];
        boolean[] seen = new boolean[n];
        int finished = 0;
        for (int s = 0; s < n; s++) {                           // pass 1: finishing order
            if (seen[s]) continue;
            int top = 0;
            stack[top++] = s;
            seen[s] = true;
            while (top > 0) {
                int u = stack[top - 1];
                if (next[u] < adj[u].length) {
                    int v = adj[u][next[u]++];
                    if (!seen[v]) { seen[v] = true; stack[top++] = v; }
                } else order[finished++] = stack[--top];        // u finishes after all it reaches
            }
        }
        int[] comp = new int[n];
        Arrays.fill(comp, -1);
        int k = 0;
        for (int i = n - 1; i >= 0; i--) {                      // pass 2: latest finisher first
            int s = order[i];
            if (comp[s] != -1) continue;
            int top = 0;
            stack[top++] = s;
            comp[s] = k;
            while (top > 0) {
                int u = stack[--top];
                for (int v : radj[u]) if (comp[v] == -1) { comp[v] = k; stack[top++] = v; }
            }
            k++;
        }
        return comp;
    }

    // Tarjan, recursive: one search. Components come out in reverse topological order (sinks first).
    // For deep graphs run it on a thread with a large stack: new Thread(null, task, "scc", 1L << 27).
    static int timer, count;
    static int[] disc, low, comp;
    static boolean[] onStack;
    static int[] stk;
    static int top;

    static int[] tarjan(int n, int[][] edges) {
        int[][] adj = lists(n, edges, false);
        disc = new int[n]; low = new int[n]; comp = new int[n]; onStack = new boolean[n]; stk = new int[n];
        Arrays.fill(disc, -1);
        timer = count = top = 0;
        for (int s = 0; s < n; s++) if (disc[s] == -1) visit(s, adj);
        return comp;
    }

    static void visit(int u, int[][] adj) {
        disc[u] = low[u] = timer++;
        stk[top++] = u;
        onStack[u] = true;
        for (int v : adj[u]) {
            if (disc[v] == -1) { visit(v, adj); low[u] = Math.min(low[u], low[v]); }
            else if (onStack[v]) low[u] = Math.min(low[u], disc[v]);    // finished components are ignored
        }
        if (low[u] == disc[u]) {                                // pop u's component
            int w;
            do { w = stk[--top]; onStack[w] = false; comp[w] = count; } while (w != u);
            count++;
        }
    }

    // Condensation: one vertex per component, one edge per pair of components joined by an edge.
    // It has no cycles, so a DP over it (in Kosaraju's label order, or reversed) is valid.
    static List<Set<Integer>> condense(int[][] edges, int[] comp, int k) {
        List<Set<Integer>> dag = new ArrayList<>();
        for (int c = 0; c < k; c++) dag.add(new HashSet<>());
        for (int[] e : edges) if (comp[e[0]] != comp[e[1]]) dag.get(comp[e[0]]).add(comp[e[1]]);
        return dag;
    }

    // The fewest new edges that make the whole graph strongly connected.
    static int edgesToStronglyConnect(List<Set<Integer>> dag) {
        int k = dag.size();
        if (k == 1) return 0;
        boolean[] hasIn = new boolean[k];
        int sinks = 0;
        for (int c = 0; c < k; c++) { if (dag.get(c).isEmpty()) sinks++; for (int d : dag.get(c)) hasIn[d] = true; }
        int sources = 0;
        for (boolean b : hasIn) if (!b) sources++;
        return Math.max(sources, sinks);
    }
}
