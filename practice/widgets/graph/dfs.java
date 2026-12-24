// Mirror of the graph/dfs engine (src/app/widgets/graph.js): recursive depth-first search from
// one source with white, grey and black colours. A vertex turns grey when dfs(u) starts and
// black when it returns, so the grey vertices are exactly the call stack. An edge to a grey
// vertex is a back edge: it closes a cycle (in an undirected graph the edge back to the parent
// does not count). The hidden list "frames" is the call stack, bottom first, recorded as
// "stack" (the recursion family's convention); colours are recorded by name.
// Check: node tools/verify-widgets.mjs --only graph/dfs
import java.util.*;

class Dfs {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> dfsOrder(in.integer("n"), in.intRows("edges"), in.bool("directed"), in.integer("source")));
    }

    static final List<Integer> frames = new ArrayList<>();

    static String[] names(Color[] c) {
        String[] out = new String[c.length];
        for (int i = 0; i < c.length; i++) out[i] = c[i].name();
        return out;
    }

    static boolean backEdge(int u, int v, int parent) {
        return color[v] == Color.GREY && (directed || v != parent);
    }

    // @code-start
    enum Color { WHITE, GREY, BLACK }

    static List<List<Integer>> adj;
    static Color[] color;
    static List<Integer> order;
    static boolean directed;
    static int backEdges;

    static List<Integer> dfsOrder(int n, int[][] edges, boolean isDirected, int source) {
        directed = isDirected;
        adj = adjacency(n, edges, directed);
        color = new Color[n];
        Arrays.fill(color, Color.WHITE);
        order = new ArrayList<>();
        backEdges = 0;
        frames.clear(); // @step
        Steps.after("Start with every vertex white", "color", names(color), "stack", frames, "order", order); // @step
        dfs(source, -1);
        Steps.before("Return the visit order", "color", names(color), "order", order, "backEdges", backEdges); // @step
        return order;
    }

    static void dfs(int u, int parent) {
        color[u] = Color.GREY;
        order.add(u);
        frames.add(u); // @step
        Steps.after("Visit u: colour it grey", "u", u, "color", names(color), "stack", frames, "order", order); // @step
        for (int v : adj.get(u)) {
            if (color[v] != Color.WHITE && !backEdge(u, v, parent)) Steps.before("Look at a neighbour that is not white", "u", u, "v", v, "color", names(color), "stack", frames, "order", order, "backEdges", backEdges); // @step
            if (color[v] == Color.WHITE) {
                dfs(v, u);
            } else if (color[v] == Color.GREY && (directed || v != parent)) {
                backEdges++;
                Steps.after("Look at a neighbour that is not white", "u", u, "v", v, "color", names(color), "stack", frames, "order", order, "backEdges", backEdges); // @step
            }
        }
        color[u] = Color.BLACK;
        Steps.after("Finish u: colour it black", "u", u, "color", names(color), "stack", frames, "order", order); // @step
        frames.remove(frames.size() - 1); // @step
    }

    static List<List<Integer>> adjacency(int n, int[][] edges, boolean directed) {
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            adj.add(new ArrayList<>());
        }
        for (int[] e : edges) {
            adj.get(e[0]).add(e[1]);
            if (!directed) {
                adj.get(e[1]).add(e[0]);
            }
        }
        return adj;
    }
    // @code-end
}
