// Mirror of the graph/low-link engine (src/app/widgets/graph.js): Tarjan's DFS with discovery
// times and low-links on an undirected graph (LeetCode 1192). low[u] is the smallest discovery
// time that u's DFS subtree reaches with at most one back edge. A tree edge u - v is a bridge
// when low[v] > disc[u]; a non-root u is an articulation point ("cut vertex") when some child v
// has low[v] >= disc[u], and the root is one when it has more than one DFS child. The edge back
// to the parent is skipped without a step. "cut" is a TreeSet, recorded sorted.
// Check: node tools/verify-widgets.mjs --only graph/low-link
import java.util.*;

class LowLink {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> criticalConnections(in.integer("n"), in.intRows("edges")));
    }

    // @code-start
    static List<List<Integer>> adj;
    static int[] disc, low;
    static int timer;
    static List<int[]> bridges;
    static Set<Integer> cut;

    static List<int[]> criticalConnections(int n, int[][] edges) {
        adj = adjacency(n, edges);
        disc = new int[n];
        low = new int[n];
        Arrays.fill(disc, -1);
        timer = 0;
        bridges = new ArrayList<>();
        cut = new TreeSet<>();
        Steps.after("Start with nothing discovered", "disc", disc, "low", low, "bridges", bridges, "cut", cut); // @step
        for (int s = 0; s < n; s++) {
            if (disc[s] == -1) {
                dfs(s, -1);
            }
        }
        Steps.before("Return the bridges", "disc", disc, "low", low, "bridges", bridges, "cut", cut); // @step
        return bridges;
    }

    static void dfs(int u, int parent) {
        disc[u] = low[u] = timer++;
        Steps.after("Discover u: disc = low = the time", "u", u, "disc", disc, "low", low, "bridges", bridges, "cut", cut); // @step
        int children = 0;
        for (int v : adj.get(u)) {
            if (v == parent) {
                continue;
            }
            if (disc[v] == -1) {
                children++;
                dfs(v, u);
                if (low[v] > disc[u]) {
                    bridges.add(new int[]{u, v});
                }
                if (parent != -1 && low[v] >= disc[u]) {
                    cut.add(u);
                }
                low[u] = Math.min(low[u], low[v]);
                Steps.after("Back from a child: bridge, cut and low", "u", u, "v", v, "disc", disc, "low", low, "bridges", bridges, "cut", cut); // @step
            } else {
                low[u] = Math.min(low[u], disc[v]);
                Steps.after("An edge to an earlier vertex lowers low[u]", "u", u, "v", v, "disc", disc, "low", low, "bridges", bridges, "cut", cut); // @step
            }
        }
        if (parent == -1 && !(children > 1)) Steps.before("Check the root", "u", u, "children", children, "disc", disc, "low", low, "bridges", bridges, "cut", cut); // @step
        if (parent == -1 && children > 1) {
            cut.add(u);
            Steps.after("Check the root", "u", u, "children", children, "disc", disc, "low", low, "bridges", bridges, "cut", cut); // @step
        }
    }

    static List<List<Integer>> adjacency(int n, int[][] edges) {
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            adj.add(new ArrayList<>());
        }
        for (int[] e : edges) {
            adj.get(e[0]).add(e[1]);
            adj.get(e[1]).add(e[0]);
        }
        return adj;
    }
    // @code-end
}
