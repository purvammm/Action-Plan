import java.util.*;

/** Lesson 20.1 · predict the order that Kahn's algorithm prints for six tasks. */
public class KahnPredict {
    public static void main(String[] args) {
        int n = 6;
        int[][] edges = {{3, 0}, {3, 4}, {1, 4}, {1, 2}, {4, 5}, {0, 5}, {2, 5}};   // u -> v: u before v
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        int[] indegree = new int[n];
        for (int[] e : edges) { adj.get(e[0]).add(e[1]); indegree[e[1]]++; }
        Deque<Integer> queue = new ArrayDeque<>();
        for (int v = 0; v < n; v++) if (indegree[v] == 0) queue.offer(v);
        List<Integer> order = new ArrayList<>();
        while (!queue.isEmpty()) {
            int u = queue.poll();
            order.add(u);
            for (int v : adj.get(u)) if (--indegree[v] == 0) queue.offer(v);
        }
        System.out.println(order);
    }
}
