import java.util.ArrayList;
import java.util.List;

// Lesson 18.2, try it: the order in which a recursive DFS visits the vertices.
public class DfsOrderPredict {
    static List<List<Integer>> adj = new ArrayList<>();
    static boolean[] visited;
    static List<Integer> order = new ArrayList<>();

    static void dfs(int u) {
        visited[u] = true;                       // mark on entry
        order.add(u);
        for (int v : adj.get(u)) if (!visited[v]) dfs(v);
    }

    public static void main(String[] args) {
        int n = 5;
        int[][] edges = {{0, 1}, {0, 2}, {1, 3}, {2, 3}, {3, 4}};
        for (int v = 0; v < n; v++) adj.add(new ArrayList<>());
        for (int[] e : edges) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
        visited = new boolean[n];
        dfs(0);
        System.out.println("DFS order " + order);
    }
}
