// Wrong version w3 of RS25: Comparing codes with == (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minEdits(String[] oldStops, String[] newStops) {
        int n = oldStops.length, m = newStops.length;
        // The stops that are neither deleted nor inserted appear in both lists in the same order, so they
        // form a common subsequence. Every other stop costs exactly one operation, so keep as many as
        // possible: the answer is (n - kept) deletions plus (m - kept) insertions.
        // prev[j] and cur[j]: the most stops that can be kept from the first i - 1 (prev) or i (cur) old
        // stops and the first j new stops.
        int[] prev = new int[m + 1], cur = new int[m + 1];
        // Invariant: at the start of iteration i, prev holds row i - 1 of that table, and cur[0] = 0.
        for (int i = 1; i <= n; i++) {
            for (int j = 1; j <= m; j++) {
                if (oldStops[i - 1] == newStops[j - 1]) cur[j] = prev[j - 1] + 1;   // equals, never ==
                else cur[j] = Math.max(prev[j], cur[j - 1]);
            }
            int[] swap = prev;
            prev = cur;
            cur = swap;
        }
        int kept = prev[m];
        return (n - kept) + (m - kept);
    }
}
