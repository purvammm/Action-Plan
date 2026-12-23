class Brute {
    // Try every way to cut the sequence into at most `days` consecutive groups (2^(n-1) sets of cuts)
    // and keep the smallest possible heaviest group. It does not rely on the greedy check.
    public int shipWithinDays(int[] weights, int days) {
        int n = weights.length, best = Integer.MAX_VALUE;
        for (int cuts = 0; cuts < (1 << (n - 1)); cuts++) {
            if (Integer.bitCount(cuts) > days - 1) continue;      // more groups than days
            int heaviest = 0, load = 0;
            for (int i = 0; i < n; i++) {
                load += weights[i];
                if (i == n - 1 || (cuts >> i & 1) == 1) {         // a cut after package i ends a day
                    heaviest = Math.max(heaviest, load);
                    load = 0;
                }
            }
            best = Math.min(best, heaviest);
        }
        return best;
    }
}
