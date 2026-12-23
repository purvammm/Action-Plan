class Solution {
    public int shortestPassLength(int[] days, int passes) {
        int lo = 1, hi = days[days.length - 1] - days[0] + 1;   // one pass this long covers every travel day
        // Invariant: every length below lo needs more than `passes` passes, and length hi needs at most `passes`.
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            Trace.row("lo", lo, "hi", hi, "mid", mid, "passes needed", passesNeeded(days, mid), "enough", passesNeeded(days, mid) <= passes); // @trace
            if (passesNeeded(days, mid) <= passes) hi = mid;
            else lo = mid + 1;
        }
        return lo;
    }

    // The fewest passes of the given length that cover every travel day: each new pass starts on
    // the earliest travel day that is not covered yet.
    private int passesNeeded(int[] days, int length) {
        int needed = 0, coveredUntil = 0;               // days are >= 1, so 0 means "nothing covered yet"
        for (int d : days) {
            if (d > coveredUntil) {                     // d is not covered: buy a pass starting on day d
                needed++;
                coveredUntil = d + length - 1;
            }
        }
        return needed;
    }
}
