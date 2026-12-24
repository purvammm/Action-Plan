import java.util.*;

public class TarjanBug {
    static List<List<Integer>> adj = new ArrayList<>();
    static int[] disc, low, comp;
    static boolean[] onStack;
    static Deque<Integer> stack;
    static int timer, count;
    static boolean checkOnStack;

    static void dfs(int u) {
        disc[u] = low[u] = timer++;
        stack.push(u);
        onStack[u] = true;
        for (int v : adj.get(u)) {
            if (disc[v] == -1) { dfs(v); low[u] = Math.min(low[u], low[v]); }
            else if (!checkOnStack || onStack[v]) low[u] = Math.min(low[u], disc[v]);
        }
        if (low[u] == disc[u]) {
            int w;
            do { w = stack.pop(); onStack[w] = false; comp[w] = count; } while (w != u);
            count++;
        }
    }

    static String groups(boolean withCheck) {
        int n = adj.size();
        disc = new int[n]; low = new int[n]; comp = new int[n]; onStack = new boolean[n];
        Arrays.fill(disc, -1);
        stack = new ArrayDeque<>();
        timer = 0; count = 0;
        checkOnStack = withCheck;
        for (int s = 0; s < n; s++) if (disc[s] == -1) dfs(s);
        List<List<Integer>> g = new ArrayList<>();
        for (int c = 0; c < count; c++) g.add(new ArrayList<>());
        for (int u = 0; u < n; u++) g.get(comp[u]).add(u);
        return g.toString();
    }

    public static void main(String[] args) {
        // 0 -> 1, 0 -> 2, 2 -> 1: no cycle at all, so every vertex is its own component.
        for (int i = 0; i < 3; i++) adj.add(new ArrayList<>());
        adj.get(0).add(1);
        adj.get(0).add(2);
        adj.get(2).add(1);
        System.out.println("without the onStack check: " + groups(false));
        System.out.println("with the onStack check:    " + groups(true));
    }
}
