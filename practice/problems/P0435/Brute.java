class Brute {
    // Try every subset of intervals to keep; the largest one without overlaps decides. O(2^n * n^2).
    public int eraseOverlapIntervals(int[][] intervals) {
        int n = intervals.length, most = 0;
        for (int mask = 0; mask < (1 << n); mask++) {
            boolean ok = true;
            for (int i = 0; i < n && ok; i++) {
                if ((mask >> i & 1) == 0) continue;
                for (int j = i + 1; j < n && ok; j++) {
                    if ((mask >> j & 1) == 0) continue;
                    // overlap means a common stretch of positive length; touching ends are fine
                    if (intervals[i][0] < intervals[j][1] && intervals[j][0] < intervals[i][1]) ok = false;
                }
            }
            if (ok) most = Math.max(most, Integer.bitCount(mask));
        }
        return n - most;
    }
}
