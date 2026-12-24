import java.util.ArrayList;
import java.util.List;

// Lesson 18.6: cycles. Undirected: an edge to a visited vertex that is not the one we came from
// closes a cycle.
// Directed: three colours; only an edge to a grey vertex (still on the DFS path) closes a cycle.
// Eventual safe states: a vertex is safe when every path from it ends at a dead end.
// Run:  java --source 21 CycleChecks.java
public class CycleChecks {
    // ---------- undirected: DFS that remembers the vertex it came from (marked when pushed)
    static boolean undirectedCycle(int n, int[][] edges) {
        List<List<Integer>> adj = new ArrayList<>();
        for (int v = 0; v < n; v++) adj.add(new ArrayList<>());
        for (int[] e : edges) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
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
                    if (v == parent[u]) continue;          // the edge we came in by
                    if (seen[v]) return true;              // any other edge to a seen vertex
                    seen[v] = true;
                    parent[v] = u;
                    stack[top++] = v;
                }
            }
        }
        return false;
    }

    static boolean noParentCheck(int n, int[][] edges) {    // the bug: every tree edge looks like a cycle
        List<List<Integer>> adj = new ArrayList<>();
        for (int v = 0; v < n; v++) adj.add(new ArrayList<>());
        for (int[] e : edges) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
        boolean[] seen = new boolean[n];
        int[] stack = new int[n];
        int top = 0;
        seen[0] = true;
        stack[top++] = 0;
        while (top > 0) {
            int u = stack[--top];
            for (int v : adj.get(u)) {
                if (seen[v]) return true;
                seen[v] = true;
                stack[top++] = v;
            }
        }
        return false;
    }

    // ---------- directed
    static List<List<Integer>> out;
    static int[] colour;                                   // 0 white, 1 grey (on the path), 2 black
    static boolean[] seenOnce;

    static boolean dfsColours(int u) {
        colour[u] = 1;
        for (int v : out.get(u)) {
            if (colour[v] == 1) return true;               // back edge: a cycle
            if (colour[v] == 0 && dfsColours(v)) return true;
        }
        colour[u] = 2;                                     // finished: no cycle through u
        return false;
    }

    static boolean dfsOneFlag(int u) {                     // the bug: one flag for grey and black
        seenOnce[u] = true;
        for (int v : out.get(u)) {
            if (seenOnce[v]) return true;
            if (dfsOneFlag(v)) return true;
        }
        return false;
    }

    static void build(int n, int[][] edges) {
        out = new ArrayList<>();
        for (int v = 0; v < n; v++) out.add(new ArrayList<>());
        for (int[] e : edges) out.get(e[0]).add(e[1]);
        colour = new int[n];
        seenOnce = new boolean[n];
    }

    static boolean directedCycle(int n, int[][] edges, boolean threeColours) {
        build(n, edges);
        for (int s = 0; s < n; s++) {
            if (threeColours ? colour[s] != 0 : seenOnce[s]) continue;
            if (threeColours ? dfsColours(s) : dfsOneFlag(s)) return true;
        }
        return false;
    }

    // ---------- eventual safe states: safe = black and never part of a path into a cycle
    static boolean safe(int u) {
        if (colour[u] != 0) return colour[u] == 2;         // grey: on the path, so a cycle; black: safe
        colour[u] = 1;
        for (int v : out.get(u)) if (!safe(v)) return false;   // stays grey: unsafe
        colour[u] = 2;
        return true;
    }

    public static void main(String[] args) {
        int[][] tree = {{0, 1}, {1, 2}, {1, 3}};
        int[][] ring = {{0, 1}, {1, 2}, {2, 0}, {2, 3}};
        System.out.println("undirected: tree " + undirectedCycle(4, tree) + ", triangle " + undirectedCycle(4, ring)
                + "; without the parent check the tree " + noParentCheck(4, tree));

        int[][] diamond = {{0, 1}, {0, 2}, {1, 3}, {2, 3}};
        int[][] loop = {{0, 1}, {0, 2}, {1, 3}, {2, 3}, {3, 0}};
        System.out.println("directed diamond: three colours " + directedCycle(4, diamond, true) + ", one flag " + directedCycle(4, diamond, false));
        System.out.println("diamond plus 3 -> 0: three colours " + directedCycle(4, loop, true));

        int[][] g = {{0, 1}, {0, 2}, {1, 2}, {1, 3}, {3, 0}, {2, 5}, {4, 5}};
        build(7, g);
        List<Integer> safeStates = new ArrayList<>();
        for (int v = 0; v < 7; v++) if (safe(v)) safeStates.add(v);
        System.out.println("eventual safe states " + safeStates);
    }
}
