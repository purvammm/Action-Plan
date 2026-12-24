class Brute {
    // The smallest k for which some assignment of intervals to k groups puts no two intersecting
    // intervals together, found by backtracking for k = 1, 2, ... (exponential; small inputs only).
    public int minGroups(int[][] intervals) {
        for (int k = 1; ; k++) if (assign(intervals, 0, new int[intervals.length], k, 0)) return k;
    }

    private boolean assign(int[][] iv, int i, int[] group, int k, int used) {
        if (i == iv.length) return true;
        for (int g = 0; g < Math.min(k, used + 1); g++) {         // a new group only as the next label
            boolean ok = true;
            for (int j = 0; j < i && ok; j++)
                if (group[j] == g && iv[j][0] <= iv[i][1] && iv[i][0] <= iv[j][1]) ok = false;   // a common number
            if (ok) {
                group[i] = g;
                if (assign(iv, i + 1, group, k, Math.max(used, g + 1))) return true;
            }
        }
        return false;
    }
}
