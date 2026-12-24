import java.util.*;

// Partition and segmentation DP: the state is a prefix, the transition tries the last piece.
class SegmentTemplates {
    // Word break. Invariant: before i, can[j] is final for every j < i (true iff the first j letters
    // split into dictionary words); can[0] = true for the empty prefix.
    static boolean wordBreak(String s, List<String> words) {
        Set<String> dict = new HashSet<>(words);
        int maxLen = 0;
        for (String w : words) maxLen = Math.max(maxLen, w.length());
        int n = s.length();
        boolean[] can = new boolean[n + 1];
        can[0] = true;
        for (int i = 1; i <= n; i++)
            for (int j = Math.max(0, i - maxLen); j < i && !can[i]; j++)     // the last word is s[j..i)
                if (can[j] && dict.contains(s.substring(j, i))) can[i] = true;
        return can[n];
    }

    // The same skeleton with min: the fewest pieces, or -1. Replace the test to change what a piece is.
    static int fewestPieces(String s, Set<String> dict, int maxLen) {
        final int INF = Integer.MAX_VALUE / 2;
        int n = s.length();
        int[] fewest = new int[n + 1];
        Arrays.fill(fewest, INF);
        fewest[0] = 0;
        for (int i = 1; i <= n; i++)
            for (int j = Math.max(0, i - maxLen); j < i; j++)
                if (fewest[j] < INF && dict.contains(s.substring(j, i))) fewest[i] = Math.min(fewest[i], fewest[j] + 1);
        return fewest[n] >= INF ? -1 : fewest[n];
    }

    // Weighted interval scheduling: jobs[k] = {start, end, profit}; jobs may touch (end == start).
    // After sorting by end, best[k] = the most profit using only the first k jobs, and the jobs that
    // can come before job k are exactly the first p of them, p = #(ends <= start), an upper bound.
    static long weightedSchedule(int[][] jobs) {
        int[][] js = jobs.clone();
        Arrays.sort(js, Comparator.comparingInt(j -> j[1]));
        int n = js.length;
        int[] ends = new int[n];
        for (int k = 0; k < n; k++) ends[k] = js[k][1];
        long[] best = new long[n + 1];
        for (int k = 0; k < n; k++) {
            int lo = 0, hi = k;
            while (lo < hi) {                                     // first index whose end is > the start
                int mid = lo + (hi - lo) / 2;
                if (ends[mid] <= js[k][0]) lo = mid + 1; else hi = mid;   // <=: touching jobs are compatible
            }
            best[k + 1] = Math.max(best[k], js[k][2] + best[lo]);       // skip job k, or take it
        }
        return best[n];
    }
}
