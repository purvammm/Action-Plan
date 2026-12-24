import java.util.*;

class TopoTemplates {
    // Build the graph. An edge u -> v means "u must come before v". Course Schedule's pair
    // [a, b] means "b before a", so it becomes the edge b -> a: decide the direction first.
    static List<List<Integer>> graph(int n, int[][] pairs) {
        List<List<Integer>> adj = new ArrayList<>(n);
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] p : pairs) adj.get(p[1]).add(p[0]);          // what varies: which end comes first
        return adj;
    }

    // Kahn's algorithm. Returns a topological order, or an empty array if there is a cycle.
    // Invariant: every vertex in order[0..size) comes after all of its prerequisites;
    // indegree[v] = the number of v's prerequisites not yet output; the queue holds exactly the
    // vertices not yet output whose indegree is 0.
    static int[] kahn(int n, List<List<Integer>> adj) {
        int[] indegree = new int[n];
        for (List<Integer> out : adj) for (int v : out) indegree[v]++;
        Deque<Integer> queue = new ArrayDeque<>();              // what varies: a PriorityQueue for
        for (int v = 0; v < n; v++) if (indegree[v] == 0) queue.offer(v);   // the smallest order
        int[] order = new int[n];
        int size = 0;
        while (!queue.isEmpty()) {
            int u = queue.poll();
            order[size++] = u;
            for (int v : adj.get(u)) {
                if (--indegree[v] == 0) queue.offer(v);         // v's last prerequisite is done
            }
        }
        return size == n ? order : new int[0];                  // size < n: the rest lie on or behind a cycle
    }

    // DFS finishing order. Returns a topological order, or an empty array if there is a cycle.
    // Invariant: grey vertices are exactly the current path; a vertex turns black (and is added to
    // finished) only after every vertex reachable from it is black, so for each edge u -> v,
    // v is finished before u. Reversing the finishing order puts u before v.
    static int[] dfsOrder(int n, List<List<Integer>> adj) {
        int[] color = new int[n];                               // 0 white, 1 grey, 2 black
        List<Integer> finished = new ArrayList<>(n);
        for (int s = 0; s < n; s++) {
            if (color[s] == 0 && !dfs(s, adj, color, finished)) return new int[0];
        }
        int[] order = new int[n];
        for (int i = 0; i < n; i++) order[i] = finished.get(n - 1 - i);
        return order;
    }

    static boolean dfs(int u, List<List<Integer>> adj, int[] color, List<Integer> finished) {
        color[u] = 1;
        for (int v : adj.get(u)) {
            if (color[v] == 1) return false;                    // back edge to the current path: a cycle
            if (color[v] == 0 && !dfs(v, adj, color, finished)) return false;
        }                                                       // black neighbours are already finished
        color[u] = 2;
        finished.add(u);
        return true;
    }

    // Kahn by levels: the number of rounds is the fewest "semesters" when everything whose
    // prerequisites are done may run in parallel. Returns -1 if there is a cycle.
    static int rounds(int n, List<List<Integer>> adj) {
        int[] indegree = new int[n];
        for (List<Integer> out : adj) for (int v : out) indegree[v]++;
        List<Integer> level = new ArrayList<>();
        for (int v = 0; v < n; v++) if (indegree[v] == 0) level.add(v);
        int done = 0, rounds = 0;
        while (!level.isEmpty()) {
            rounds++;
            done += level.size();
            List<Integer> next = new ArrayList<>();
            for (int u : level) for (int v : adj.get(u)) if (--indegree[v] == 0) next.add(v);
            level = next;
        }
        return done == n ? rounds : -1;
    }
}
