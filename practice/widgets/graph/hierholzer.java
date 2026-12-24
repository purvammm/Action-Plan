// Mirror of the graph/hierholzer engine (src/app/widgets/graph.js): Hierholzer's algorithm for an
// Euler path in a directed graph with an explicit stack (LeetCode 332 style: each vertex's
// out-neighbours sit in a PriorityQueue, so the smallest unused edge is followed first). While
// the top vertex has an unused edge, follow it; when it has none, pop it onto path. path comes
// out backwards and is reversed at the end. The stack is recorded top first (ArrayDeque order).
// Check: node tools/verify-widgets.mjs --only graph/hierholzer
import java.util.*;

class Hierholzer {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> eulerPath(in.integer("n"), in.intRows("edges"), in.integer("source")));
    }

    // @code-start
    static List<Integer> eulerPath(int n, int[][] edges, int source) {
        List<PriorityQueue<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            adj.add(new PriorityQueue<>());
        }
        for (int[] e : edges) {
            adj.get(e[0]).offer(e[1]);
        }
        Deque<Integer> stack = new ArrayDeque<>();
        List<Integer> path = new ArrayList<>();
        stack.push(source);
        Steps.after("Start with the source on the stack", "stack", stack, "path", path); // @step
        while (!stack.isEmpty()) {
            int u = stack.peek();
            if (!adj.get(u).isEmpty()) {
                int v = adj.get(u).poll();
                stack.push(v);
                Steps.after("Follow an unused edge, or pop a dead end", "u", u, "v", v, "stack", stack, "path", path); // @step
            } else {
                path.add(stack.pop());
                Steps.after("Follow an unused edge, or pop a dead end", "u", u, "stack", stack, "path", path); // @step
            }
        }
        Collections.reverse(path);
        Steps.after("Reverse path", "stack", stack, "path", path); // @step
        return path;
    }
    // @code-end
}
