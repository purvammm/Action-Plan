import java.util.*;

class Solution {
    private List<List<Integer>> graph;
    private int[] disc, low;                          // disc[u] == 0 means "not visited yet"
    private boolean[] critical;
    private int timer;

    public List<Integer> criticalJunctions(int n, int[][] segments) {
        graph = new ArrayList<>(n);
        for (int i = 0; i < n; i++) graph.add(new ArrayList<>());
        for (int[] s : segments) {                    // tracks run both ways
            graph.get(s[0]).add(s[1]);
            graph.get(s[1]).add(s[0]);
        }
        disc = new int[n];
        low = new int[n];
        critical = new boolean[n];
        for (int root = 0; root < n; root++) {        // the network may be in several groups
            if (disc[root] != 0) continue;
            disc[root] = low[root] = ++timer;
            int children = 0;
            for (int v : graph.get(root)) {
                if (disc[v] == 0) { children++; dfs(v, root); }
            }
            critical[root] = children >= 2;           // a root is critical only if it splits subtrees
            Trace.row("step", "root " + root + " done, " + children + " children", "disc", disc.clone(), "low", low.clone(), "critical", flagged()); // @trace
        }
        List<Integer> result = new ArrayList<>();
        for (int i = 0; i < n; i++) if (critical[i]) result.add(i);
        return result;
    }

    // Invariant: when dfs(u) returns, low[u] is the smallest discovery time that u's subtree
    // reaches through tree edges going down plus at most one edge back up.
    private void dfs(int u, int parent) {
        disc[u] = low[u] = ++timer;
        for (int v : graph.get(u)) {
            if (v == parent) continue;
            if (disc[v] == 0) {
                dfs(v, u);
                low[u] = Math.min(low[u], low[v]);
                if (low[v] >= disc[u]) critical[u] = true;   // v's subtree cannot get round u
                Trace.row("step", "back from " + v + " to " + u, "disc", disc.clone(), "low", low.clone(), "critical", flagged()); // @trace
            } else low[u] = Math.min(low[u], disc[v]);       // an edge back up: use disc, not low
        }
    }
    private List<Integer> flagged() { List<Integer> f = new ArrayList<>(); for (int i = 0; i < critical.length; i++) if (critical[i]) f.add(i); return f; } // @trace
}
