import java.util.*;

/**
 * Lesson 20.2 · counting routes from vertex 0 to vertex 3 with a DFS. The buggy version uses a
 * visited flag, as in flood fill: the second route into vertex 2 finds it visited and adds
 * nothing. The fixed version stores the count of every vertex and reuses it.
 */
public class MemoBug {
    static List<List<Integer>> out = new ArrayList<>();
    static boolean[] visited;
    static long[] memo;

    public static void main(String[] args) {
        int n = 4;
        for (int i = 0; i < n; i++) out.add(new ArrayList<>());
        int[][] edges = {{0, 1}, {0, 2}, {1, 2}, {2, 3}};
        for (int[] e : edges) out.get(e[0]).add(e[1]);
        visited = new boolean[n];
        System.out.println("visited flag: " + buggy(0, 3));
        memo = new long[n];
        Arrays.fill(memo, -1);
        System.out.println("memo:         " + routes(0, 3));
    }

    static long buggy(int u, int target) {
        if (u == target) return 1;
        if (visited[u]) return 0;                    // a second arrival counts nothing
        visited[u] = true;
        long total = 0;
        for (int v : out.get(u)) total += buggy(v, target);
        return total;
    }

    static long routes(int u, int target) {
        if (u == target) return 1;
        if (memo[u] >= 0) return memo[u];            // a second arrival reuses the count
        long total = 0;
        for (int v : out.get(u)) total += routes(v, target);
        return memo[u] = total;
    }
}
