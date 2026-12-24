import java.util.*;

class Brute {
    // Straight from the contract: try the edges from the last one backwards, and return the first
    // whose removal leaves the other n - 1 edges connecting all n vertices. O(n^2) time.
    public int[] findRedundantConnection(int[][] edges) {
        int n = edges.length;
        for (int skip = n - 1; skip >= 0; skip--) {
            List<List<Integer>> adj = new ArrayList<>();
            for (int v = 0; v <= n; v++) adj.add(new ArrayList<>());
            for (int i = 0; i < n; i++) {
                if (i == skip) continue;
                adj.get(edges[i][0]).add(edges[i][1]);
                adj.get(edges[i][1]).add(edges[i][0]);
            }
            boolean[] seen = new boolean[n + 1];
            ArrayDeque<Integer> stack = new ArrayDeque<>();
            seen[1] = true;
            stack.push(1);
            int reached = 1;
            while (!stack.isEmpty()) {
                int u = stack.pop();
                for (int v : adj.get(u)) if (!seen[v]) { seen[v] = true; reached++; stack.push(v); }
            }
            if (reached == n) return edges[skip];
        }
        return new int[0];
    }
}
