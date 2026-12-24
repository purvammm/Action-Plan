import java.util.*;

public class OneWayLoops {
    // Freight yards joined by one-way tracks (from -> to).
    static final String[] YARD = {"Kandla", "Mundra", "Rajkot", "Ahmedabad", "Vatva", "Vadodara", "Ankleshwar", "Hazira", "Palanpur"};
    static final int[][] TRACKS = {{0, 1}, {1, 2}, {2, 0}, {2, 3}, {3, 4}, {4, 3}, {4, 5}, {5, 6}, {6, 7}, {7, 5}, {1, 5}, {8, 3}};
    static int n = YARD.length;
    static List<List<Integer>> adj = new ArrayList<>(), radj = new ArrayList<>();

    // ---------------- Kosaraju: finishing order on the graph, then searches on the reversed graph
    static boolean[] seen;
    static List<Integer> order = new ArrayList<>();
    static int[] comp;

    static void finish(int u) {
        seen[u] = true;
        for (int v : adj.get(u)) if (!seen[v]) finish(v);
        order.add(u);                                           // u finishes after everything it reaches
    }

    static void collect(int u, int c) {
        comp[u] = c;
        for (int v : radj.get(u)) if (comp[v] == -1) collect(v, c);
    }

    // ---------------- Tarjan: one search, a stack of open vertices, low-links
    static int timer = 0, count = 0;
    static int[] disc, low, tcomp;
    static boolean[] onStack;
    static Deque<Integer> stack = new ArrayDeque<>();

    static void tarjan(int u) {
        disc[u] = low[u] = timer++;
        stack.push(u);
        onStack[u] = true;
        for (int v : adj.get(u)) {
            if (disc[v] == -1) { tarjan(v); low[u] = Math.min(low[u], low[v]); }
            else if (onStack[v]) low[u] = Math.min(low[u], disc[v]);   // only vertices of open components
        }
        if (low[u] == disc[u]) {                                // u is the first vertex of its component
            int w;
            do { w = stack.pop(); onStack[w] = false; tcomp[w] = count; } while (w != u);
            count++;
        }
    }

    static String members(int[] c, int id) {
        StringJoiner j = new StringJoiner(", ", "{", "}");
        for (int u = 0; u < n; u++) if (c[u] == id) j.add(YARD[u]);
        return j.toString();
    }

    public static void main(String[] args) {
        for (int i = 0; i < n; i++) { adj.add(new ArrayList<>()); radj.add(new ArrayList<>()); }
        for (int[] t : TRACKS) { adj.get(t[0]).add(t[1]); radj.get(t[1]).add(t[0]); }

        seen = new boolean[n];
        for (int s = 0; s < n; s++) if (!seen[s]) finish(s);
        comp = new int[n];
        Arrays.fill(comp, -1);
        int k = 0;
        for (int i = n - 1; i >= 0; i--) if (comp[order.get(i)] == -1) collect(order.get(i), k++);
        List<String> names = new ArrayList<>();
        for (int u : order) names.add(YARD[u]);
        System.out.println("finishing order: " + String.join(", ", names));
        for (int c = 0; c < k; c++) System.out.println("Kosaraju group " + c + ": " + members(comp, c));

        disc = new int[n]; low = new int[n]; tcomp = new int[n]; onStack = new boolean[n];
        Arrays.fill(disc, -1);
        for (int s = 0; s < n; s++) if (disc[s] == -1) tarjan(s);
        for (int c = 0; c < count; c++) System.out.println("Tarjan group " + c + ": " + members(tcomp, c));

        // Condensation: one vertex per group, an edge per track that joins two groups (duplicates removed).
        List<Set<Integer>> dag = new ArrayList<>();
        int[] size = new int[k], indeg = new int[k];
        for (int c = 0; c < k; c++) dag.add(new TreeSet<>());
        for (int u = 0; u < n; u++) size[comp[u]]++;
        for (int[] t : TRACKS) if (comp[t[0]] != comp[t[1]] && dag.get(comp[t[0]]).add(comp[t[1]])) indeg[comp[t[1]]]++;
        System.out.println("condensation edges: " + dag);
        int sources = 0, sinks = 0;
        for (int c = 0; c < k; c++) { if (indeg[c] == 0) sources++; if (dag.get(c).isEmpty()) sinks++; }
        System.out.println("sources " + sources + ", sinks " + sinks + ": new one-way tracks needed so every yard reaches every other: " + (k == 1 ? 0 : Math.max(sources, sinks)));

        // Kosaraju numbers groups in topological order, so a DP can run from the last group back.
        long[] best = new long[k];                              // most yards on one run starting in group c
        for (int c = k - 1; c >= 0; c--) {
            long tail = 0;
            for (int d : dag.get(c)) tail = Math.max(tail, best[d]);
            best[c] = size[c] + tail;
        }
        long most = 0;
        for (long b : best) most = Math.max(most, b);
        System.out.println("most yards one freight run can visit (each counted once): " + most);
    }
}
