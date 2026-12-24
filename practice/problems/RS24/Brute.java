class Brute {
    // Tries every set of intermediate stops (a bit mask over stations 1..n-2), keeps the sets whose
    // hops are all at most k, and returns the cheapest total. 2^(n-2) sets: small inputs only.
    public long cheapestHops(int[] fees, int k) {
        int n = fees.length;
        if (n == 1) return fees[0];
        long best = Long.MAX_VALUE;
        for (int mask = 0; mask < (1 << (n - 2)); mask++) {
            long total = fees[0];
            int last = 0;
            boolean ok = true;
            for (int i = 1; i < n && ok; i++) {
                boolean stop = i == n - 1 || (mask >> (i - 1) & 1) == 1;
                if (!stop) continue;
                if (i - last > k) ok = false;
                total += fees[i];
                last = i;
            }
            if (ok) best = Math.min(best, total);
        }
        return best;
    }
}
