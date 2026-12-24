// Wrong version w4 of P0847: Trying every order of first visits (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int shortestPathLength(int[][] graph) {
        int n = graph.length;
        int[][] d = new int[n][n];                               // all-pairs distances by Floyd–Warshall
        for (int[] row : d) Arrays.fill(row, 1 << 20);
        for (int v = 0; v < n; v++) { d[v][v] = 0; for (int u : graph[v]) d[v][u] = 1; }
        for (int k = 0; k < n; k++)
            for (int i = 0; i < n; i++)
                for (int j = 0; j < n; j++) d[i][j] = Math.min(d[i][j], d[i][k] + d[k][j]);
        boolean[] used = new boolean[n];
        int best = Integer.MAX_VALUE;
        for (int s = 0; s < n; s++) {
            used[s] = true;
            best = Math.min(best, tryOrders(d, used, s, 1, 0));
            used[s] = false;
        }
        return best;
    }

    private int tryOrders(int[][] d, boolean[] used, int last, int count, int length) {   // every order of first visits
        if (count == d.length) return length;
        int best = Integer.MAX_VALUE;
        for (int v = 0; v < d.length; v++) {
            if (used[v]) continue;
            used[v] = true;
            best = Math.min(best, tryOrders(d, used, v, count + 1, length + d[last][v]));
            used[v] = false;
        }
        return best;
    }
}
