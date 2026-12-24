class Brute {
    // Tries every subset of jobs (a bit mask), keeps those in which no two jobs overlap, and returns the
    // largest total profit. Two jobs are compatible when one ends at or before the other starts.
    public int jobScheduling(int[] startTime, int[] endTime, int[] profit) {
        int n = startTime.length, best = 0;
        for (int mask = 0; mask < (1 << n); mask++) {
            boolean ok = true;
            int total = 0;
            for (int i = 0; i < n && ok; i++) {
                if ((mask >> i & 1) == 0) continue;
                total += profit[i];
                for (int j = i + 1; j < n && ok; j++)
                    if ((mask >> j & 1) == 1 && startTime[i] < endTime[j] && startTime[j] < endTime[i]) ok = false;
            }
            if (ok) best = Math.max(best, total);
        }
        return best;
    }
}
