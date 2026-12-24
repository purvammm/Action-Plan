import java.util.ArrayList;
import java.util.List;

// Lesson 18.6, fix the bug: directed cycle detection with one visited flag reports a cycle on the
// diamond 0 -> 1, 0 -> 2, 1 -> 3, 2 -> 3, which has none. It cannot tell "still on the current path"
// (grey) from "finished earlier" (black). The fix keeps an onPath flag and clears it on the way out.
public class TwoStateBug {
    static List<List<Integer>> out = new ArrayList<>();
    static boolean[] visited, onPath;

    static boolean buggy(int u) {
        visited[u] = true;
        for (int v : out.get(u)) {
            if (visited[v]) return true;
            if (buggy(v)) return true;
        }
        return false;
    }

    static boolean fixed(int u) {
        visited[u] = true;
        onPath[u] = true;
        for (int v : out.get(u)) {
            if (onPath[v]) return true;                 // back edge to the current path: a cycle
            if (!visited[v] && fixed(v)) return true;  // finished vertices are skipped, not reported
        }
        onPath[u] = false;
        return false;
    }

    public static void main(String[] args) {
        int n = 4;
        for (int v = 0; v < n; v++) out.add(new ArrayList<>());
        int[][] edges = {{0, 1}, {0, 2}, {1, 3}, {2, 3}};
        for (int[] e : edges) out.get(e[0]).add(e[1]);
        visited = new boolean[n];
        System.out.println("one flag: cycle " + buggy(0));
        visited = new boolean[n];
        onPath = new boolean[n];
        System.out.println("on-path flag: cycle " + fixed(0));
    }
}
