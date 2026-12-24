import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

// The "predict" task of lesson 11.6: the order in which BFS polls the vertices, with each vertex's
// neighbours tried in the order its edges were added.
public class BfsOrderPredict {
    public static void main(String[] args) {
        int n = 6;
        int[][] edges = {{0, 4}, {0, 2}, {4, 1}, {2, 3}, {1, 5}, {3, 5}};
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] e : edges) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }
        int[] dist = new int[n];
        Arrays.fill(dist, -1);
        ArrayDeque<Integer> queue = new ArrayDeque<>();
        dist[0] = 0;
        queue.offer(0);
        List<Integer> order = new ArrayList<>();
        while (!queue.isEmpty()) {
            int u = queue.poll();
            order.add(u);
            for (int v : adj.get(u)) if (dist[v] == -1) { dist[v] = dist[u] + 1; queue.offer(v); }
        }
        System.out.println("order " + order + ", dist " + Arrays.toString(dist));
    }
}
