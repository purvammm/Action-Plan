// Wrong version w1 of P0787: Relaxing in place within a round (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    private static final int INF = Integer.MAX_VALUE;

    public int findCheapestPrice(int n, int[][] flights, int src, int dst, int k) {
        int[] cost = new int[n];                      // cost[v]: cheapest price to v so far
        Arrays.fill(cost, INF);
        cost[src] = 0;
        // Invariant: after round r, cost[v] is the cheapest price from src to v using at most
        // r + 1 flights. k stops allow k + 1 flights, so rounds 0 to k.
        for (int round = 0; round <= k; round++) {
            int[] next = cost;                        // the same array: read and written together
            for (int[] f : flights) {
                int from = f[0], to = f[1], price = f[2];
                if (cost[from] != INF && cost[from] + price < next[to]) next[to] = cost[from] + price;
            }
            cost = next;
        }
        return cost[dst] == INF ? -1 : cost[dst];
    }
}
