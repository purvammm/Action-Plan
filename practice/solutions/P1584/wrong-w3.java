// Wrong version w3 of P1584: A heap-based Prim that never checks whether a point is already in (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int minCostConnectPoints(int[][] points) {
        int n = points.length, total = 0, joined = 0;
        boolean[] inTree = new boolean[n];
        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(e -> e[0]));   // {cost, point}
        pq.add(new int[]{0, 0});
        while (joined < n) {
            int[] top = pq.poll();
            int u = top[1];
            inTree[u] = true;                       // u may already be in the tree
            total += top[0];
            joined++;
            for (int v = 0; v < n; v++)
                if (!inTree[v]) pq.add(new int[]{Math.abs(points[u][0] - points[v][0]) + Math.abs(points[u][1] - points[v][1]), v});
        }
        return total;
    }
}
