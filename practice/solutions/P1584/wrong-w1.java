// Wrong version w1 of P1584: Taking the n − 1 cheapest joins (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int minCostConnectPoints(int[][] points) {
        int n = points.length;
        List<int[]> edges = new ArrayList<>();
        for (int i = 0; i < n; i++)
            for (int j = i + 1; j < n; j++)
                edges.add(new int[]{Math.abs(points[i][0] - points[j][0]) + Math.abs(points[i][1] - points[j][1]), i, j});
        edges.sort(Comparator.comparingInt(e -> e[0]));
        int total = 0;
        for (int k = 0; k < n - 1; k++) total += edges.get(k)[0];    // the n - 1 cheapest joins
        return total;
    }
}
