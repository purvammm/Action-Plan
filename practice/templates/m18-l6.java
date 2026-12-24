import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

// Lesson 18.6 template: two-colouring and cycle detection.
class ColoursAndCycles {
    // Two-colouring with BFS over every component. Returns colour[v] in {0, 1}, or null when an edge
    // joins two vertices of the same colour (an odd cycle: not bipartite).
    // Invariant: every coloured vertex has the opposite colour to the vertex that reached it, and
    // every edge is checked when one of its ends is polled.
    static int[] twoColour(List<List<Integer>> adj) {
        int n = adj.size();
        int[] colour = new int[n], queue = new int[n];
        Arrays.fill(colour, -1);
        for (int s = 0; s < n; s++) {                         // every component, not only vertex 0
            if (colour[s] != -1) continue;
            int head = 0, tail = 0;
            colour[s] = 0;
            queue[tail++] = s;
            while (head < tail) {
                int u = queue[head++];
                for (int v : adj.get(u)) {
                    if (colour[v] == -1) { colour[v] = 1 - colour[u]; queue[tail++] = v; }
                    else if (colour[v] == colour[u]) return null;      // the check that is easy to forget
                }
            }
        }
        return colour;
    }

    // Undirected cycle: an edge to a seen vertex other than the one we came from closes a cycle.
    // (In a forest E = V - components, so E >= V already proves a cycle.)
    static boolean undirectedCycle(List<List<Integer>> adj) {
        int n = adj.size();
        boolean[] seen = new boolean[n];
        int[] parent = new int[n], stack = new int[n];
        for (int s = 0; s < n; s++) {
            if (seen[s]) continue;
            int top = 0;
            seen[s] = true;
            parent[s] = -1;
            stack[top++] = s;
            while (top > 0) {
                int u = stack[--top];
                for (int v : adj.get(u)) {
                    if (v == parent[u]) continue;
                    if (seen[v]) return true;
                    seen[v] = true;
                    parent[v] = u;
                    stack[top++] = v;
                }
            }
        }
        return false;
    }

    // Directed cycle with three colours, iteratively (no recursion depth limit): a frame is a vertex
    // and the index of its next out-edge. Grey = on the current path; an edge to grey is a back edge.
    static final int WHITE = 0, GREY = 1, BLACK = 2;

    static boolean directedCycle(List<List<Integer>> out) {
        int n = out.size();
        int[] colour = new int[n], vertex = new int[n], next = new int[n];
        for (int s = 0; s < n; s++) {
            if (colour[s] != WHITE) continue;
            int top = 0;
            colour[s] = GREY;
            vertex[top] = s;
            next[top++] = 0;
            while (top > 0) {
                int u = vertex[top - 1];
                if (next[top - 1] < out.get(u).size()) {
                    int v = out.get(u).get(next[top - 1]++);
                    if (colour[v] == GREY) return true;           // back edge: a cycle
                    if (colour[v] == WHITE) { colour[v] = GREY; vertex[top] = v; next[top++] = 0; }
                } else {
                    colour[u] = BLACK;                            // every path from u is explored
                    top--;
                }
            }
        }
        return false;
    }

    // Eventual safe states: a vertex is safe when no path from it reaches a cycle. With three
    // colours, a vertex that finishes (black) is safe; one left grey is on, or leads into, a cycle.
    static List<Integer> safeStates(List<List<Integer>> out) {
        int n = out.size();
        int[] colour = new int[n];
        List<Integer> safe = new ArrayList<>();
        for (int v = 0; v < n; v++) if (isSafe(out, v, colour)) safe.add(v);
        return safe;
    }

    static boolean isSafe(List<List<Integer>> out, int u, int[] colour) {   // recursion depth up to V
        if (colour[u] != WHITE) return colour[u] == BLACK;
        colour[u] = GREY;
        for (int v : out.get(u)) if (!isSafe(out, v, colour)) return false;   // stays grey: unsafe
        colour[u] = BLACK;
        return true;
    }
}
