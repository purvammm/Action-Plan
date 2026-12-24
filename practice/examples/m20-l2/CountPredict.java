import java.util.*;

/** Lesson 20.2 · predict how many routes lead from vertex 0 to vertex 5 in this DAG. */
public class CountPredict {
    public static void main(String[] args) {
        int n = 6;
        int[][] edges = {{0, 1}, {0, 2}, {1, 2}, {1, 3}, {2, 3}, {2, 4}, {3, 5}, {4, 5}, {1, 4}};
        List<List<Integer>> out = new ArrayList<>();
        for (int i = 0; i < n; i++) out.add(new ArrayList<>());
        int[] indegree = new int[n];
        for (int[] e : edges) { out.get(e[0]).add(e[1]); indegree[e[1]]++; }
        Deque<Integer> queue = new ArrayDeque<>();
        for (int v = 0; v < n; v++) if (indegree[v] == 0) queue.offer(v);
        long[] ways = new long[n];
        ways[0] = 1;
        while (!queue.isEmpty()) {
            int u = queue.poll();
            for (int v : out.get(u)) {
                ways[v] += ways[u];                  // every route to u extends along u -> v
                if (--indegree[v] == 0) queue.offer(v);
            }
        }
        System.out.println("ways = " + Arrays.toString(ways));
    }
}
