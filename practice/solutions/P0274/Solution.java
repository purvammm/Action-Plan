class Solution {
    public int hIndex(int[] citations) {
        int n = citations.length;
        // papers[c] = how many papers have exactly c citations, where counts above n are capped at n
        // (h can never exceed n, so a paper with more than n citations behaves like one with n).
        int[] papers = new int[n + 1];
        for (int c : citations) papers[Math.min(c, n)]++;
        int atLeast = 0;
        // Invariant: after adding papers[h], atLeast is the number of papers with at least h citations.
        for (int h = n; h >= 0; h--) {
            atLeast += papers[h];
            Trace.row("h", h, "papers[h]", papers[h], "atLeast", atLeast, "atLeast >= h", atLeast >= h, "papers", papers.clone()); // @trace
            if (atLeast >= h) return h;               // the first h that qualifies is the largest
        }
        return 0;                                      // not reached: h = 0 always qualifies
    }
}
