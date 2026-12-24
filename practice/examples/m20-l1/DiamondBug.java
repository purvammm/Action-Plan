import java.util.*;

/**
 * Lesson 20.1 · a cycle check that marks the current path but never unmarks it. On a diamond
 * (0 -> 1, 0 -> 2, 1 -> 3, 2 -> 3) there is no cycle, yet the buggy check reports one, because
 * vertex 3 is still marked "on the path" when DFS reaches it a second time through 2.
 */
public class DiamondBug {
    static List<List<Integer>> adj = new ArrayList<>();
    static boolean[] onPath, done;
    static boolean unmark;

    public static void main(String[] args) {
        int n = 4;
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        int[][] edges = {{0, 1}, {0, 2}, {1, 3}, {2, 3}};
        for (int[] e : edges) adj.get(e[0]).add(e[1]);
        for (boolean fixed : new boolean[]{false, true}) {
            unmark = fixed;
            onPath = new boolean[n];
            done = new boolean[n];
            System.out.println((fixed ? "fixed:  " : "buggy:  ") + "cycle = " + hasCycle(0));
        }
    }

    static boolean hasCycle(int u) {
        if (onPath[u]) return true;                 // u is on the current path: a back edge
        if (done[u]) return false;                  // explored before, and no cycle was found from it
        onPath[u] = true;
        for (int v : adj.get(u)) if (hasCycle(v)) return true;
        if (unmark) onPath[u] = false;              // the buggy version forgets this line
        done[u] = true;
        return false;
    }
}
