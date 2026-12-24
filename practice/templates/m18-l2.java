import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Deque;
import java.util.List;

// Lesson 18.2 template: depth-first search. Mark a vertex before you explore its neighbours, so
// that every vertex is entered once, and use an explicit stack when the depth can reach 10^4.
class DepthFirst {
    // Recursive DFS. Invariant: the vertices on the call stack form a path from the start to u,
    // and every vertex is marked before its neighbours are explored, so it is entered once.
    static void dfs(List<List<Integer>> adj, int u, boolean[] seen, List<Integer> order) {
        seen[u] = true;                                   // mark on entry, never after the loop
        order.add(u);
        for (int v : adj.get(u)) if (!seen[v]) dfs(adj, v, seen, order);
    }

    // Iterative DFS with an ArrayDeque on the heap. Marking when pushed puts each vertex on the
    // stack once (stack size at most V); the visiting order can differ from the recursive one.
    static List<Integer> dfsIterative(List<List<Integer>> adj, int start) {
        boolean[] seen = new boolean[adj.size()];
        Deque<Integer> stack = new ArrayDeque<>();
        List<Integer> order = new ArrayList<>();
        seen[start] = true;
        stack.push(start);
        while (!stack.isEmpty()) {
            int u = stack.pop();
            order.add(u);
            for (int v : adj.get(u)) {
                if (!seen[v]) {
                    seen[v] = true;                       // mark when pushed
                    stack.push(v);
                }
            }
        }
        return order;
    }

    // Connected pieces: comp[v] = the number of v's piece. A new piece starts at every vertex that
    // no earlier search reached; returns the number of pieces. O(V + E).
    static int components(List<List<Integer>> adj, int[] comp) {
        Arrays.fill(comp, -1);
        int pieces = 0;
        int[] stack = new int[adj.size()];
        for (int s = 0; s < adj.size(); s++) {
            if (comp[s] != -1) continue;
            int top = 0;
            comp[s] = pieces;
            stack[top++] = s;
            while (top > 0) {
                int u = stack[--top];
                for (int v : adj.get(u)) if (comp[v] == -1) { comp[v] = pieces; stack[top++] = v; }
            }
            pieces++;
        }
        return pieces;
    }

    // Flood fill on a grid with an int[] stack (cells as r * cols + c): no recursion, no objects.
    // Marks the region of (r, c) with mark and returns its size. Invariant: every cell on the stack
    // belongs to the region and is already marked, so each cell is pushed once.
    static final int[][] DIRS = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};   // 4 neighbours; add diagonals only if asked

    static int fill(char[][] grid, int r, int c, char land, char mark) {
        int rows = grid.length, cols = grid[0].length, top = 0, size = 0;
        int[] stack = new int[rows * cols];
        grid[r][c] = mark;
        stack[top++] = r * cols + c;
        while (top > 0) {
            int cell = stack[--top], cr = cell / cols, cc = cell % cols;
            size++;
            for (int[] d : DIRS) {
                int nr = cr + d[0], nc = cc + d[1];
                if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] == land) {   // bounds first
                    grid[nr][nc] = mark;
                    stack[top++] = nr * cols + nc;
                }
            }
        }
        return size;
    }

    // Graphs of objects (nodes that point at each other) have no indices: keep the visited set as a
    // Set<Node> or a Map<Node, T> that remembers what you built for each node, and put a node in
    // it before you follow its links, or a cycle brings the search back to an unmarked node.
    static <T> int countReachable(T start, java.util.function.Function<T, List<T>> links) {
        java.util.Set<T> seen = new java.util.HashSet<>();
        Deque<T> stack = new ArrayDeque<>();
        seen.add(start);
        stack.push(start);
        while (!stack.isEmpty()) for (T next : links.apply(stack.pop())) if (seen.add(next)) stack.push(next);
        return seen.size();
    }
}
