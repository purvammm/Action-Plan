// Interval DP: the state is a contiguous piece, the transition picks the decision that splits it
// into pieces that no longer interact, and pieces are filled from short to long.
class IntervalDpTemplates {
    // Split point on closed pieces i..j: the LAST merge joins i..k and k+1..j (merging neighbours).
    // Invariant: when the pieces of length len are filled, every shorter piece is final.
    static long mergeAll(int[] w) {
        int n = w.length;
        long[] pre = new long[n + 1];                            // what varies: the cost of the last step
        for (int i = 0; i < n; i++) pre[i + 1] = pre[i] + w[i];
        long[][] best = new long[n][n];                          // best[i][i] = 0
        for (int len = 2; len <= n; len++)
            for (int i = 0; i + len - 1 < n; i++) {
                int j = i + len - 1;
                best[i][j] = Long.MAX_VALUE;                     // a running minimum starts at "nothing yet"
                for (int k = i; k < j; k++) best[i][j] = Math.min(best[i][j], best[i][k] + best[k + 1][j]);
                best[i][j] += pre[j + 1] - pre[i];
            }
        return best[0][n - 1];
    }

    // Last choice inside open pieces (l, r): l and r stay, k is the last one removed between them,
    // so the two sides never meet and k's neighbours at the end are exactly l and r.
    static long lastInside(int[] nums) {
        int n = nums.length;
        long[] a = new long[n + 2];
        a[0] = a[n + 1] = 1;                                     // walls
        for (int i = 0; i < n; i++) a[i + 1] = nums[i];
        long[][] dp = new long[n + 2][n + 2];                    // dp[l][l + 1] = 0: nothing between them
        for (int w = 2; w <= n + 1; w++)
            for (int l = 0; l + w <= n + 1; l++) {
                int r = l + w;
                for (int k = l + 1; k < r; k++)
                    dp[l][r] = Math.max(dp[l][r], dp[l][k] + a[l] * a[k] * a[r] + dp[k][r]);
            }
        return dp[0][n + 1];
    }

    // First choice: a cut costs the current length of its piece, which the piece's ends fix.
    // Positions are 0, the sorted cuts, and len; dp[i][j] = the cheapest way to make every cut
    // strictly between positions i and j.
    static long firstCut(int len, int[] cuts) {
        int m = cuts.length;
        int[] pos = new int[m + 2];
        int[] sorted = cuts.clone();
        java.util.Arrays.sort(sorted);
        for (int i = 0; i < m; i++) pos[i + 1] = sorted[i];
        pos[m + 1] = len;
        long[][] dp = new long[m + 2][m + 2];
        for (int w = 2; w <= m + 1; w++)
            for (int i = 0; i + w <= m + 1; i++) {
                int j = i + w;
                dp[i][j] = Long.MAX_VALUE;
                for (int k = i + 1; k < j; k++) dp[i][j] = Math.min(dp[i][j], dp[i][k] + dp[k][j]);
                dp[i][j] += pos[j] - pos[i];                     // the first cut inside costs the whole piece
            }
        return dp[0][m + 1];
    }

    // Games on what is left: lead[i][j] = the most the player to move can finish ahead on v[i..j].
    // Taking an end hands the rest to the opponent, whose lead then counts against the mover.
    static long bestLead(int[] v) {
        int n = v.length;
        long[][] lead = new long[n][n];
        for (int i = 0; i < n; i++) lead[i][i] = v[i];
        for (int len = 2; len <= n; len++)
            for (int i = 0; i + len - 1 < n; i++) {
                int j = i + len - 1;
                lead[i][j] = Math.max(v[i] - lead[i + 1][j], v[j] - lead[i][j - 1]);
            }
        return lead[0][n - 1];                                   // the first player wins ties iff >= 0
    }
}
