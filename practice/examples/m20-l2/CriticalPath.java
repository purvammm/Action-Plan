import java.util.*;

/**
 * Lesson 20.2 · the periodic overhaul of a Rail Saathi coach in the workshop. Each task has a
 * duration in hours, and an edge u -> v means that v can only start once u has finished. In a
 * topological order (Kahn's algorithm) every task's earliest start is final when it is reached,
 * so one pass gives the earliest starts, the length of the overhaul and the critical path;
 * a backward pass gives each task's slack, and a third pass counts the task chains.
 */
public class CriticalPath {
    static final String[] TASK = {"lift", "bogies off", "repaint", "rewire", "wheels", "bogies on", "interiors", "brake test", "inspection"};
    static final int[] HOURS = {2, 3, 6, 4, 5, 3, 3, 2, 1};

    public static void main(String[] args) {
        int n = TASK.length;
        int[][] edges = {{0, 1}, {0, 2}, {0, 3}, {1, 4}, {4, 5}, {2, 5}, {2, 6}, {3, 6}, {5, 7}, {7, 8}, {6, 8}};
        List<List<Integer>> out = new ArrayList<>();
        for (int i = 0; i < n; i++) out.add(new ArrayList<>());
        int[] indegree = new int[n];
        for (int[] e : edges) { out.get(e[0]).add(e[1]); indegree[e[1]]++; }

        int[] order = kahn(n, out, indegree.clone());
        System.out.println("order: " + String.join(", ", Arrays.stream(order).mapToObj(v -> TASK[v]).toList()));

        // Forward pass. Invariant: when u is reached in the order, start[u] is final, because every
        // task that must finish before u came earlier in the order and has already pushed into it.
        int[] start = new int[n], parent = new int[n];
        Arrays.fill(parent, -1);
        for (int u : order) {
            for (int v : out.get(u)) {
                if (start[u] + HOURS[u] > start[v]) { start[v] = start[u] + HOURS[u]; parent[v] = u; }
            }
        }
        int finish = 0, last = 0;
        for (int v = 0; v < n; v++) if (start[v] + HOURS[v] > finish) { finish = start[v] + HOURS[v]; last = v; }

        // Backward pass in reverse order: the latest start that does not delay the whole overhaul.
        int[] latest = new int[n];
        Arrays.fill(latest, Integer.MAX_VALUE);
        for (int i = n - 1; i >= 0; i--) {
            int u = order[i];
            if (out.get(u).isEmpty()) latest[u] = finish - HOURS[u];
            for (int v : out.get(u)) latest[u] = Math.min(latest[u], latest[v] - HOURS[u]);
        }
        System.out.println("task         start  slack");
        for (int v : order) System.out.printf("%-12s %5d %6d%n", TASK[v], start[v], latest[v] - start[v]);

        List<String> path = new ArrayList<>();
        for (int v = last; v != -1; v = parent[v]) path.add(TASK[v]);
        Collections.reverse(path);
        System.out.println("overhaul takes " + finish + " h; critical path: " + String.join(" -> ", path));

        // Counting pass: ways[v] = the number of task chains from lift to v.
        long[] ways = new long[n];
        ways[0] = 1;
        for (int u : order) for (int v : out.get(u)) ways[v] += ways[u];
        System.out.println("task chains from lift to inspection: " + ways[n - 1]);
    }

    static int[] kahn(int n, List<List<Integer>> out, int[] indegree) {
        Deque<Integer> queue = new ArrayDeque<>();
        for (int v = 0; v < n; v++) if (indegree[v] == 0) queue.offer(v);
        int[] order = new int[n];
        int size = 0;
        while (!queue.isEmpty()) {
            int u = queue.poll();
            order[size++] = u;
            for (int v : out.get(u)) if (--indegree[v] == 0) queue.offer(v);
        }
        if (size < n) throw new IllegalStateException("the task graph has a cycle");
        return order;
    }
}
