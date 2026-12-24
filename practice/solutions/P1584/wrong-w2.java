// Wrong version w2 of P1584: Always extending from the newest point (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minCostConnectPoints(int[][] points) {
        int n = points.length, total = 0, last = 0;
        boolean[] used = new boolean[n];
        used[0] = true;
        for (int k = 1; k < n; k++) {
            int next = -1, cost = Integer.MAX_VALUE;
            for (int v = 0; v < n; v++) {
                if (used[v]) continue;
                int d = Math.abs(points[last][0] - points[v][0]) + Math.abs(points[last][1] - points[v][1]);
                if (d < cost) { cost = d; next = v; }
            }
            used[next] = true;
            total += cost;
            last = next;                                   // the chain continues from the newest point
        }
        return total;
    }
}
