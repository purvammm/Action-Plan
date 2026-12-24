// Mirror of the graph/bipartite engine (src/app/widgets/graph.js): two-colouring an undirected
// graph with BFS, component by component (LeetCode 785). The first vertex of each component gets
// colour 0, and every newly reached vertex the other colour of the vertex that reached it. An
// edge between two vertices of the same colour proves an odd cycle: the graph is not bipartite.
// Check: node tools/verify-widgets.mjs --only graph/bipartite
import java.util.*;

class Bipartite {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> isBipartite(in.integer("n"), in.intRows("edges")));
    }

    // @code-start
    static boolean isBipartite(int n, int[][] edges) {
        List<List<Integer>> adj = adjacency(n, edges);
        int[] color = new int[n];
        Arrays.fill(color, -1);
        Deque<Integer> queue = new ArrayDeque<>();
        boolean ok = true;
        Steps.after("Start with no colours", "color", color, "queue", queue, "ok", ok); // @step
        for (int s = 0; s < n && ok; s++) {
            if (color[s] == -1) {
                color[s] = 0;
                queue.offer(s);
                Steps.after("Start a component with colour 0", "s", s, "color", color, "queue", queue, "ok", ok); // @step
            }
            while (!queue.isEmpty() && ok) {
                int u = queue.poll();
                Steps.after("Take the next vertex from the queue", "u", u, "color", color, "queue", queue, "ok", ok); // @step
                for (int v : adj.get(u)) {
                    if (color[v] != -1 && color[v] != color[u]) Steps.before("Colour or check each neighbour", "u", u, "v", v, "color", color, "queue", queue, "ok", ok); // @step
                    if (color[v] == -1) {
                        color[v] = 1 - color[u];
                        queue.offer(v);
                        Steps.after("Colour or check each neighbour", "u", u, "v", v, "color", color, "queue", queue, "ok", ok); // @step
                    } else if (color[v] == color[u]) {
                        ok = false;
                        Steps.after("Colour or check each neighbour", "u", u, "v", v, "color", color, "queue", queue, "ok", ok); // @step
                        break;
                    }
                }
            }
        }
        Steps.before("Return the answer", "color", color, "ok", ok); // @step
        return ok;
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
