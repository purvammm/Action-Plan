import java.util.*;

// Longest increasing subsequence: order kept, elements may be skipped, each element beats the previous.
class LisTemplates {
    // O(n^2). dp[i] = the length of the longest strictly increasing subsequence that ends exactly at i;
    // parent[i] = the index before i on one such subsequence. The answer is the maximum over all i.
    static List<Integer> lisQuadratic(int[] a) {
        int n = a.length, best = 0, end = -1;
        int[] dp = new int[n], parent = new int[n];
        for (int i = 0; i < n; i++) {
            dp[i] = 1;
            parent[i] = -1;
            for (int j = 0; j < i; j++)
                if (a[j] < a[i] && dp[j] + 1 > dp[i]) { dp[i] = dp[j] + 1; parent[i] = j; }   // what varies: "can follow"
            if (dp[i] > best) { best = dp[i]; end = i; }
        }
        LinkedList<Integer> seq = new LinkedList<>();
        for (int i = end; i != -1; i = parent[i]) seq.addFirst(a[i]);
        return seq;
    }

    // O(n log n). Invariant: tails[0..len) is strictly increasing, and tails[k] is the smallest last value
    // of an increasing subsequence of length k + 1 among the elements seen so far.
    static int lisLength(int[] a) {
        int[] tails = new int[a.length];
        int len = 0;
        for (int x : a) {
            int lo = 0, hi = len;                                   // lower bound: first tails[pos] >= x
            while (lo < hi) {
                int mid = lo + (hi - lo) / 2;
                if (tails[mid] < x) lo = mid + 1; else hi = mid;    // non-decreasing LIS: use <= (upper bound)
            }
            tails[lo] = x;                                          // x is a smaller (or new) tail for length lo + 1
            if (lo == len) len++;
        }
        return len;
    }

    // Counting the longest increasing subsequences (O(n^2)): cnt[i] = how many reach length len[i] at i.
    static long countLongest(int[] a) {
        int n = a.length, best = 0;
        int[] len = new int[n];
        long[] cnt = new long[n];
        for (int i = 0; i < n; i++) {
            len[i] = 1;
            cnt[i] = 1;
            for (int j = 0; j < i; j++) {
                if (a[j] >= a[i]) continue;
                if (len[j] + 1 > len[i]) { len[i] = len[j] + 1; cnt[i] = cnt[j]; }
                else if (len[j] + 1 == len[i]) cnt[i] += cnt[j];
            }
            best = Math.max(best, len[i]);
        }
        long total = 0;
        for (int i = 0; i < n; i++) if (len[i] == best) total += cnt[i];
        return total;
    }

    // Two dimensions (envelopes, boxes): sort by width ascending and, for equal widths, height descending,
    // so that two boxes of the same width can never both be in the increasing run of heights.
    static int maxNested(int[][] boxes) {
        int[][] s = boxes.clone();
        Arrays.sort(s, (p, q) -> p[0] != q[0] ? Integer.compare(p[0], q[0]) : Integer.compare(q[1], p[1]));
        int[] heights = new int[s.length];
        for (int i = 0; i < s.length; i++) heights[i] = s[i][1];
        return lisLength(heights);
    }
}
