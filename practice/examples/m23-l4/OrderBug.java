import java.util.*;

// Try it: kiosks on a tree of stations, no two at neighbouring stations, most footfall in total.
// Each station pushes its pair (take, skip) into its parent. The loop direction is the bug.
public class OrderBug {
    static long best(boolean childrenFirst) {
        int n = 5;
        long[] footfall = {3, 2, 1, 4, 5};
        int[][] tracks = {{0, 1}, {0, 2}, {1, 3}, {1, 4}};
        List<List<Integer>> adj = new ArrayList<>();
        for (int v = 0; v < n; v++) adj.add(new ArrayList<>());
        for (int[] t : tracks) { adj.get(t[0]).add(t[1]); adj.get(t[1]).add(t[0]); }
        int[] parent = new int[n], order = new int[n];
        Arrays.fill(parent, -1);
        boolean[] seen = new boolean[n];
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        stack.push(0);
        seen[0] = true;
        int k = 0;
        while (!stack.isEmpty()) {
            int v = stack.pop();
            order[k++] = v;
            for (int u : adj.get(v)) if (!seen[u]) { seen[u] = true; parent[u] = v; stack.push(u); }
        }
        long[] take = footfall.clone(), skip = new long[n];
        for (int step = 0; step < n; step++) {
            int idx = childrenFirst ? n - 1 - step : step;       // the line to fix: idx must run backwards
            int v = order[idx], p = parent[v];
            if (p < 0) continue;
            take[p] += skip[v];                                  // a kiosk at p: none at v
            skip[p] += Math.max(take[v], skip[v]);               // no kiosk at p: v is free
        }
        return Math.max(take[0], skip[0]);
    }

    public static void main(String[] args) {
        System.out.println("order forwards: " + best(false) + ", order backwards: " + best(true));
    }
}
