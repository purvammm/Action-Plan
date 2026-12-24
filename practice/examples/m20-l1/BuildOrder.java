import java.util.*;

/**
 * Lesson 20.1 · the build order of Rail Saathi's back end, a multi-module Java project.
 * Each pair {module, needs} says that "module" can only be built after "needs", like a
 * prerequisite pair [a, b] in Course Schedule, so the edge goes needs -> module.
 * Prints Kahn's order, the reversed DFS finishing order, the build rounds (modules that can be
 * built in parallel), and then what both methods report once a cyclic dependency is added.
 */
public class BuildOrder {
    static final String[] NAME = {"common", "stations", "payments", "timetable", "fares", "booking", "waitlist", "app"};
    static final int COMMON = 0, STATIONS = 1, PAYMENTS = 2, TIMETABLE = 3, FARES = 4, BOOKING = 5, WAITLIST = 6, APP = 7;

    public static void main(String[] args) {
        int n = NAME.length;
        int[][] needs = {
            {STATIONS, COMMON}, {PAYMENTS, COMMON}, {TIMETABLE, STATIONS}, {FARES, STATIONS},
            {BOOKING, TIMETABLE}, {BOOKING, FARES}, {BOOKING, PAYMENTS}, {WAITLIST, BOOKING},
            {APP, BOOKING}, {APP, WAITLIST}, {APP, COMMON}
        };
        List<List<Integer>> adj = graph(n, needs);
        int[] kahn = kahn(n, adj);
        int[] dfs = dfsOrder(n, adj);
        System.out.println("Kahn order: " + names(kahn));
        System.out.println("DFS order:  " + names(dfs));
        System.out.println("both respect all " + needs.length + " dependencies: " + respects(kahn, needs) + ", " + respects(dfs, needs));
        int[] visits = visitOrder(n, adj);
        System.out.println("DFS visit order " + names(visits) + " respects them: " + respects(visits, needs));
        System.out.println("build rounds: " + rounds(n, adj));

        int[][] bad = Arrays.copyOf(needs, needs.length + 1);
        bad[needs.length] = new int[]{STATIONS, BOOKING};               // stations now also needs booking
        List<List<Integer>> badAdj = graph(n, bad);
        int[] partial = kahnPartial(n, badAdj);
        System.out.println("after \"stations needs booking\":");
        System.out.println("Kahn output " + partial.length + " of " + n + " modules: " + names(partial));
        System.out.println("DFS found a cycle: " + findCycle(n, badAdj));
    }

    static List<List<Integer>> graph(int n, int[][] needs) {
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int[] p : needs) adj.get(p[1]).add(p[0]);                    // needs -> module
        return adj;
    }

    // Kahn: the queue holds exactly the modules that are not built yet and wait for nothing.
    static int[] kahnPartial(int n, List<List<Integer>> adj) {
        int[] indegree = new int[n];
        for (List<Integer> out : adj) for (int v : out) indegree[v]++;
        Deque<Integer> queue = new ArrayDeque<>();
        for (int v = 0; v < n; v++) if (indegree[v] == 0) queue.offer(v);
        int[] order = new int[n];
        int size = 0;
        while (!queue.isEmpty()) {
            int u = queue.poll();
            order[size++] = u;
            for (int v : adj.get(u)) if (--indegree[v] == 0) queue.offer(v);
        }
        return Arrays.copyOf(order, size);                                  // fewer than n means a cycle
    }

    static int[] kahn(int n, List<List<Integer>> adj) {
        int[] order = kahnPartial(n, adj);
        return order.length == n ? order : new int[0];
    }

    // DFS: a module is added to "finished" when every module that depends on it has finished.
    static int[] dfsOrder(int n, List<List<Integer>> adj) {
        int[] color = new int[n];                                           // 0 white, 1 grey, 2 black
        List<Integer> finished = new ArrayList<>();
        for (int s = 0; s < n; s++) if (color[s] == 0 && !dfs(s, adj, color, finished)) return new int[0];
        Collections.reverse(finished);
        return finished.stream().mapToInt(Integer::intValue).toArray();
    }

    static boolean dfs(int u, List<List<Integer>> adj, int[] color, List<Integer> finished) {
        color[u] = 1;
        for (int v : adj.get(u)) {
            if (color[v] == 1) return false;                                // back edge: a cycle
            if (color[v] == 0 && !dfs(v, adj, color, finished)) return false;
        }
        color[u] = 2;
        finished.add(u);
        return true;
    }

    // The order in which DFS first reaches the modules (when they turn grey), for comparison.
    static int[] visitOrder(int n, List<List<Integer>> adj) {
        boolean[] seen = new boolean[n];
        List<Integer> visits = new ArrayList<>();
        for (int s = 0; s < n; s++) if (!seen[s]) visit(s, adj, seen, visits);
        return visits.stream().mapToInt(Integer::intValue).toArray();
    }

    static void visit(int u, List<List<Integer>> adj, boolean[] seen, List<Integer> visits) {
        seen[u] = true;
        visits.add(u);
        for (int v : adj.get(u)) if (!seen[v]) visit(v, adj, seen, visits);
    }

    // Kahn by levels: round r builds every module whose last dependency was built in round r - 1.
    static String rounds(int n, List<List<Integer>> adj) {
        int[] indegree = new int[n];
        for (List<Integer> out : adj) for (int v : out) indegree[v]++;
        List<Integer> level = new ArrayList<>();
        for (int v = 0; v < n; v++) if (indegree[v] == 0) level.add(v);
        StringBuilder sb = new StringBuilder();
        while (!level.isEmpty()) {
            sb.append("[").append(names(level.stream().mapToInt(Integer::intValue).toArray())).append("] ");
            List<Integer> next = new ArrayList<>();
            for (int u : level) for (int v : adj.get(u)) if (--indegree[v] == 0) next.add(v);
            level = next;
        }
        return sb.toString().trim();
    }

    // The grey modules are the current DFS path; an edge to a grey module closes a cycle.
    static String findCycle(int n, List<List<Integer>> adj) {
        int[] color = new int[n], parent = new int[n];
        Arrays.fill(parent, -1);
        for (int s = 0; s < n; s++) {
            if (color[s] != 0) continue;
            Deque<int[]> stack = new ArrayDeque<>();                        // {vertex, next edge index}
            stack.push(new int[]{s, 0});
            color[s] = 1;
            while (!stack.isEmpty()) {
                int[] top = stack.peek();
                int u = top[0];
                if (top[1] == adj.get(u).size()) { color[u] = 2; stack.pop(); continue; }
                int v = adj.get(u).get(top[1]++);
                if (color[v] == 1) {                                        // u -> v closes the cycle v ... u -> v
                    List<String> cycle = new ArrayList<>();
                    for (int x = u; x != v; x = parent[x]) cycle.add(NAME[x]);
                    cycle.add(NAME[v]);
                    Collections.reverse(cycle);
                    cycle.add(NAME[v]);
                    return String.join(" -> ", cycle);
                }
                if (color[v] == 0) { color[v] = 1; parent[v] = u; stack.push(new int[]{v, 0}); }
            }
        }
        return "none";
    }

    static boolean respects(int[] order, int[][] needs) {
        if (order.length == 0) return false;
        int[] pos = new int[order.length];
        for (int i = 0; i < order.length; i++) pos[order[i]] = i;
        for (int[] p : needs) if (pos[p[1]] > pos[p[0]]) return false;
        return true;
    }

    static String names(int[] order) {
        StringJoiner j = new StringJoiner(", ");
        for (int v : order) j.add(NAME[v]);
        return j.toString();
    }
}
