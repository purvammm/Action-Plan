// Wrong version w1 of P1039: Cutting off the cheapest triangle first (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int minScoreTriangulation(int[] values) {
        List<Integer> polygon = new ArrayList<>();
        for (int v : values) polygon.add(v);
        int total = 0;
        while (polygon.size() > 3) {                      // cut off the cheapest corner (ear) each time
            int m = polygon.size(), best = 0, bestCost = Integer.MAX_VALUE;
            for (int k = 0; k < m; k++) {
                int cost = polygon.get((k + m - 1) % m) * polygon.get(k) * polygon.get((k + 1) % m);
                if (cost < bestCost) { bestCost = cost; best = k; }
            }
            total += bestCost;
            polygon.remove(best);
        }
        return total + polygon.get(0) * polygon.get(1) * polygon.get(2);
    }
}
