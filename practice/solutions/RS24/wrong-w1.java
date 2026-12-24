// Wrong version w1 of RS24: Scanning all k earlier stations (generated from the reference by tools/run-java.mjs)
class Solution {
    public long cheapestHops(int[] fees, int k) {
        int n = fees.length;
        long[] best = new long[n];
        best[0] = fees[0];
        for (int i = 1; i < n; i++) {
            long cheapest = Long.MAX_VALUE;
            for (int j = Math.max(0, i - k); j < i; j++) cheapest = Math.min(cheapest, best[j]);   // all k predecessors
            best[i] = cheapest + fees[i];
        }
        return best[n - 1];
    }
}
