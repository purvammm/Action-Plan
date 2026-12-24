// Wrong version w4 of RS26: Searching every plan recursively (generated from the reference by tools/run-java.mjs)
class Solution {
    public int maxDemand(int[] demand, int m, int d) {
        int n = demand.length;
        if (n == 1) return demand[0];
        return best(demand, d, 0, m - 1);
    }

    private int best(int[] demand, int d, int at, int stopsLeft) {   // the most from station at onwards, or -1
        int n = demand.length;
        if (at == n - 1) return demand[at];
        if (stopsLeft == 0) return -1;
        int most = -1;
        for (int next = at + 1; next <= Math.min(n - 1, at + d); next++) {
            int rest = best(demand, d, next, stopsLeft - 1);
            if (rest >= 0) most = Math.max(most, demand[at] + rest);
        }
        return most;
    }
}
