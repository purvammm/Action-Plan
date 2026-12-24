import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

// The "fix the bug" task of lesson 11.6: BFS that marks a vertex as seen when it is polled instead
// of when it is first discovered. On a triangle 0-1, 0-2, 1-2 the vertex 2 is rediscovered from 1 and
// its distance is overwritten with 2.
public class LateVisited {
    static int[] bfs(List<List<Integer>> adj, boolean fixed) {
        int n = adj.size();
        int[] dist = new int[n];
        Arrays.fill(dist, -1);
        boolean[] seen = new boolean[n];
        ArrayDeque<Integer> queue = new ArrayDeque<>();
        dist[0] = 0;
        queue.offer(0);
        while (!queue.isEmpty()) {
            int u = queue.poll();
            if (!fixed) {
                if (seen[u]) continue;
                seen[u] = true;                                        // the bug: marked when polled
                for (int v : adj.get(u)) if (!seen[v]) { dist[v] = dist[u] + 1; queue.offer(v); }
            } else {
                for (int v : adj.get(u)) if (dist[v] == -1) { dist[v] = dist[u] + 1; queue.offer(v); }   // marked when discovered
            }
        }
        return dist;
    }

    public static void main(String[] args) {
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < 3; i++) adj.add(new ArrayList<>());
        int[][] edges = {{0, 1}, {0, 2}, {1, 2}};
        for (int[] e : edges) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
        System.out.println("buggy: " + Arrays.toString(bfs(adj, false)) + ", fixed: " + Arrays.toString(bfs(adj, true)));
    }
}
