import java.util.*;

class Brute {
    // Kruskal on the complete graph: sort all n(n-1)/2 edges and take each edge whose ends are
    // still in different groups (a plain parent array, no path compression). O(n^2 log n).
    public int minCostConnectPoints(int[][] points) {
        int n = points.length;
        List<int[]> edges = new ArrayList<>();
        for (int i = 0; i < n; i++)
            for (int j = i + 1; j < n; j++)
                edges.add(new int[]{Math.abs(points[i][0] - points[j][0]) + Math.abs(points[i][1] - points[j][1]), i, j});
        edges.sort(Comparator.comparingInt(e -> e[0]));
        int[] parent = new int[n];
        for (int i = 0; i < n; i++) parent[i] = i;
        int total = 0;
        for (int[] e : edges) {
            int a = e[1], b = e[2];
            while (parent[a] != a) a = parent[a];
            while (parent[b] != b) b = parent[b];
            if (a != b) { parent[a] = b; total += e[0]; }
        }
        return total;
    }
}
