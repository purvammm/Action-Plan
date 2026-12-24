import java.util.*;

public class Segments {
    // Part 1. A station announcement was recorded without pauses; split it into known station names.
    // can[i]: the first i letters split into names; fewest[i]: the fewest names; ways[i]: the number of splits.
    static void announcement(String s, List<String> names) {
        Set<String> dict = new HashSet<>(names);
        int maxLen = 0;
        for (String w : names) maxLen = Math.max(maxLen, w.length());
        int n = s.length(), INF = Integer.MAX_VALUE / 2;
        boolean[] can = new boolean[n + 1];
        int[] fewest = new int[n + 1], lastStart = new int[n + 1];
        long[] ways = new long[n + 1];
        Arrays.fill(fewest, INF);
        can[0] = true; fewest[0] = 0; ways[0] = 1;              // the empty prefix: one split, no names
        for (int i = 1; i <= n; i++)
            for (int j = Math.max(0, i - maxLen); j < i; j++) {   // the last name is s[j..i)
                if (!can[j] || !dict.contains(s.substring(j, i))) continue;
                can[i] = true;
                ways[i] += ways[j];
                if (fewest[j] + 1 < fewest[i]) { fewest[i] = fewest[j] + 1; lastStart[i] = j; }
            }
        System.out.println("announcement \"" + s + "\", names " + names);
        System.out.println("can = " + Arrays.toString(can));
        if (can[n]) {
            Deque<String> split = new ArrayDeque<>();
            for (int i = n; i > 0; i = lastStart[i]) split.addFirst(s.substring(lastStart[i], i));
            System.out.println("fewest names " + fewest[n] + ": " + String.join(" | ", split) + "; number of splits " + ways[n]);
        }
        // the greedy that always takes the longest name that fits
        int at = 0;
        List<String> greedy = new ArrayList<>();
        while (at < n) {
            String best = null;
            for (int len = Math.min(maxLen, n - at); len >= 1; len--)
                if (dict.contains(s.substring(at, at + len))) { best = s.substring(at, at + len); break; }
            if (best == null) break;
            greedy.add(best);
            at += best.length();
        }
        System.out.println("longest name first: " + (at == n ? String.join(" | ", greedy) : "stuck after " + greedy));
    }

    // Part 2. Charter requests on one single-line section: [start, end) hours and a fee. Accept requests
    // that do not overlap (one may start when another ends) and earn the most.
    static void charters(int[][] req) {
        int[][] jobs = req.clone();
        Arrays.sort(jobs, Comparator.comparingInt(j -> j[1]));   // by end
        int n = jobs.length;
        int[] ends = new int[n];
        for (int k = 0; k < n; k++) ends[k] = jobs[k][1];
        long[] best = new long[n + 1];                           // best[k]: the first k requests by end
        int[] p = new int[n];
        for (int k = 0; k < n; k++) {
            int lo = 0, hi = k;                                  // how many of jobs[0..k) end by jobs[k]'s start
            while (lo < hi) {
                int mid = lo + (hi - lo) / 2;
                if (ends[mid] <= jobs[k][0]) lo = mid + 1; else hi = mid;
            }
            p[k] = lo;
            best[k + 1] = Math.max(best[k], jobs[k][2] + best[p[k]]);   // skip request k, or take it
        }
        StringBuilder sorted = new StringBuilder();
        for (int[] j : jobs) sorted.append(Arrays.toString(j)).append(' ');
        System.out.println("requests sorted by end: " + sorted.toString().trim());
        System.out.println("p = " + Arrays.toString(p) + ", best = " + Arrays.toString(best));
        List<String> taken = new ArrayList<>();
        for (int k = n; k > 0; ) {
            if (best[k] == best[k - 1]) k--;                     // request k - 1 skipped
            else { taken.add(0, Arrays.toString(jobs[k - 1])); k = p[k - 1]; }
        }
        System.out.println("accepted " + taken + " for " + best[n]);
        // the greedy that accepts the highest fees first
        Integer[] order = new Integer[n];
        for (int k = 0; k < n; k++) order[k] = k;
        Arrays.sort(order, (a, b) -> Integer.compare(jobs[b][2], jobs[a][2]));
        List<int[]> chosen = new ArrayList<>();
        long greedy = 0;
        for (int k : order) {
            boolean free = true;
            for (int[] c : chosen) if (jobs[k][0] < c[1] && c[0] < jobs[k][1]) free = false;
            if (free) { chosen.add(jobs[k]); greedy += jobs[k][2]; }
        }
        System.out.println("highest fee first: " + greedy);
    }

    public static void main(String[] args) {
        announcement("vapianand", List.of("vapi", "vapia", "anand", "an", "and"));
        charters(new int[][] {{1, 3, 50}, {2, 5, 20}, {4, 6, 70}, {6, 7, 30}, {5, 8, 60}, {0, 9, 140}, {7, 9, 40}});
    }
}
