// Wrong version w1 of P1192: Using ≥, the articulation-point test (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    private List<List<Integer>> graph;
    private int[] disc, low;                         // disc[u] == 0 means "not visited yet"
    private int timer;
    private List<List<Integer>> bridges;

    public List<List<Integer>> criticalConnections(int n, List<List<Integer>> connections) {
        graph = new ArrayList<>(n);
        for (int i = 0; i < n; i++) graph.add(new ArrayList<>());
        for (List<Integer> c : connections) {        // undirected: store both directions
            graph.get(c.get(0)).add(c.get(1));
            graph.get(c.get(1)).add(c.get(0));
        }
        disc = new int[n];
        low = new int[n];
        bridges = new ArrayList<>();
        dfs(0, -1);                                  // the network is connected
        return bridges;
    }

    // Invariant: when dfs(u) returns, low[u] is the smallest discovery time that u's subtree
    // reaches through tree edges going down plus at most one back edge.
    private void dfs(int u, int parent) {
        disc[u] = low[u] = ++timer;
        for (int v : graph.get(u)) {
            if (v == parent) continue;               // the edge we arrived by (no repeated connections)
            if (disc[v] == 0) {                      // tree edge u -> v
                dfs(v, u);
                low[u] = Math.min(low[u], low[v]);
                if (low[v] >= disc[u]) bridges.add(List.of(u, v));   // nothing below v climbs to u or above
            } else {
                low[u] = Math.min(low[u], disc[v]);  // back edge to an ancestor
            }
        }
    }
}
