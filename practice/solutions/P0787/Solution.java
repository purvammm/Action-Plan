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
            int[] next = cost.clone();                // read last round, write this round
            for (int[] f : flights) {
                int from = f[0], to = f[1], price = f[2];
                if (cost[from] != INF && cost[from] + price < next[to]) next[to] = cost[from] + price;
            }
            cost = next;
            Trace.row("round", round, "flights allowed", round + 1, "cost by city", Arrays.stream(cost).mapToObj(x -> x == INF ? "-" : String.valueOf(x)).collect(java.util.stream.Collectors.joining(" "))); // @trace
        }
        return cost[dst] == INF ? -1 : cost[dst];
    }
}
