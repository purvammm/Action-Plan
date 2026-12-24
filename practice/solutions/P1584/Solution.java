import java.util.*;

class Solution {
    public int minCostConnectPoints(int[][] points) {
        int n = points.length;
        int[] best = new int[n];                          // cheapest known edge from each point to the tree
        Arrays.fill(best, Integer.MAX_VALUE);
        best[0] = 0;                                      // point 0 starts the tree at no cost
        boolean[] inTree = new boolean[n];
        int total = 0;
        // Invariant: the points in the tree are joined by edges that belong to some minimum spanning
        // tree, and best[v] is the cheapest edge from each outside point v to the tree.
        for (int k = 0; k < n; k++) {
            int u = -1;
            for (int v = 0; v < n; v++)                   // the outside point closest to the tree
                if (!inTree[v] && (u == -1 || best[v] < best[u])) u = v;
            inTree[u] = true;
            total += best[u];
            for (int v = 0; v < n; v++)                   // the tree has grown: closer edges may appear
                if (!inTree[v]) best[v] = Math.min(best[v], distance(points, u, v));
            Trace.row("added", u, "edge cost", best[u], "total", total, "best (- = in the tree)", String.join(" ", java.util.stream.IntStream.range(0, n).mapToObj(v -> inTree[v] ? "-" : best[v] == Integer.MAX_VALUE ? "∞" : String.valueOf(best[v])).toList())); // @trace
        }
        return total;
    }

    private static int distance(int[][] p, int a, int b) {
        return Math.abs(p[a][0] - p[b][0]) + Math.abs(p[a][1] - p[b][1]);   // at most 4 * 10^6
    }
}
