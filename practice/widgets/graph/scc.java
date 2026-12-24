// Mirror of the graph/scc engine (src/app/widgets/graph.js): Kosaraju's strongly connected
// components. Pass 1 runs DFS on the graph and lists the vertices in the order they finish;
// pass 2 runs DFS on the reversed graph, starting from the unassigned vertex that finished
// latest, and every vertex it reaches forms one component. The hidden list "frames" is the
// call stack of the running pass, bottom first, recorded as "stack"; "pass" is 1 or 2.
// (CSES Planets and Kingdoms needs an iterative DFS for n = 100 000; recursion is fine here.)
// Check: node tools/verify-widgets.mjs --only graph/scc
import java.util.*;

class Scc {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> kosaraju(in.integer("n"), in.intRows("edges")));
    }

    static final List<Integer> frames = new ArrayList<>();

    // @code-start
    static List<List<Integer>> adj, radj;
    static boolean[] seen;
    static List<Integer> order;
    static int[] comp;

    static int[] kosaraju(int n, int[][] edges) {
        adj = new ArrayList<>();
        radj = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            adj.add(new ArrayList<>());
            radj.add(new ArrayList<>());
        }
        for (int[] e : edges) {
            adj.get(e[0]).add(e[1]);
            radj.get(e[1]).add(e[0]);
        }
        seen = new boolean[n];
        order = new ArrayList<>();
        frames.clear(); // @step
        Steps.after("Pass 1: DFS on the graph, record finishing order", "pass", 1, "order", order, "stack", frames); // @step
        for (int s = 0; s < n; s++) {
            if (!seen[s]) {
                dfs1(s);
            }
        }
        comp = new int[n];
        Arrays.fill(comp, -1);
        int count = 0;
        Steps.after("Pass 2: DFS on the reversed graph, latest finisher first", "pass", 2, "order", order, "comp", comp, "stack", frames); // @step
        for (int i = n - 1; i >= 0; i--) {
            int s = order.get(i);
            if (comp[s] == -1) {
                dfs2(s, count);
                count++;
            }
        }
        Steps.before("Return the component of each vertex", "order", order, "comp", comp, "count", count); // @step
        return comp;
    }

    static void dfs1(int u) {
        seen[u] = true;
        frames.add(u); // @step
        Steps.after("Pass 1: DFS on the graph, record finishing order", "pass", 1, "u", u, "order", order, "stack", frames); // @step
        for (int v : adj.get(u)) {
            if (seen[v]) Steps.before("Pass 1: DFS on the graph, record finishing order", "pass", 1, "u", u, "v", v, "order", order, "stack", frames); // @step
            if (!seen[v]) {
                dfs1(v);
            }
        }
        order.add(u);
        Steps.after("Pass 1: DFS on the graph, record finishing order", "pass", 1, "u", u, "order", order, "stack", frames); // @step
        frames.remove(frames.size() - 1); // @step
    }

    static void dfs2(int u, int c) {
        comp[u] = c;
        frames.add(u); // @step
        Steps.after("Pass 2: DFS on the reversed graph, latest finisher first", "pass", 2, "u", u, "order", order, "comp", comp, "stack", frames); // @step
        for (int v : radj.get(u)) {
            if (comp[v] != -1) Steps.before("Pass 2: DFS on the reversed graph, latest finisher first", "pass", 2, "u", u, "v", v, "order", order, "comp", comp, "stack", frames); // @step
            if (comp[v] == -1) {
                dfs2(v, c);
            }
        }
        frames.remove(frames.size() - 1); // @step
    }
    // @code-end
}
