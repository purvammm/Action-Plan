class Brute {
    // Tries every set of intermediate stops (a bit mask over stations 1..n-2) together with the two
    // ends, keeps the sets with at most m stops and every gap at most d, and returns the largest
    // total demand, or -1 if no set qualifies. 2^(n-2) sets: small inputs only.
    public int maxDemand(int[] demand, int m, int d) {
        int n = demand.length;
        if (n == 1) return demand[0];
        int best = -1;
        for (int mask = 0; mask < (1 << (n - 2)); mask++) {
            if (Integer.bitCount(mask) + 2 > m) continue;
            int total = demand[0], last = 0;
            boolean ok = true;
            for (int i = 1; i < n && ok; i++) {
                if (i < n - 1 && (mask >> (i - 1) & 1) == 0) continue;
                if (i - last > d) ok = false;
                total += demand[i];
                last = i;
            }
            if (ok) best = Math.max(best, total);
        }
        return best;
    }
}
