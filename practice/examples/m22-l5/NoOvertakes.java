import java.util.*;

public class NoOvertakes {
    // Trains leave a station in index order; arrival[i] is train i's arrival minute at the next junction.
    // A set of trains with no overtaking among them is a strictly increasing subsequence of arrival.
    static long steps;

    // O(n^2): dp[i] = the length of the longest increasing subsequence that ends exactly at index i.
    static List<Integer> quadratic(int[] a, int[] dpOut) {
        int n = a.length, best = 0, end = -1;
        int[] parent = new int[n];
        for (int i = 0; i < n; i++) {
            dpOut[i] = 1;
            parent[i] = -1;
            for (int j = 0; j < i; j++) {
                steps++;
                if (a[j] < a[i] && dpOut[j] + 1 > dpOut[i]) { dpOut[i] = dpOut[j] + 1; parent[i] = j; }
            }
            if (dpOut[i] > best) { best = dpOut[i]; end = i; }
        }
        LinkedList<Integer> trains = new LinkedList<>();
        for (int i = end; i != -1; i = parent[i]) trains.addFirst(i);   // walk back through the parents
        return trains;
    }

    // O(n log n): tails[k] = the smallest arrival that can end an increasing subsequence of length k + 1.
    static int tails(int[] a, boolean print) {
        int[] tails = new int[a.length];
        int len = 0;
        for (int x : a) {
            int lo = 0, hi = len;                         // lower bound: the first position with tails[pos] >= x
            while (lo < hi) {
                steps++;
                int mid = lo + (hi - lo) / 2;
                if (tails[mid] < x) lo = mid + 1; else hi = mid;
            }
            tails[lo] = x;
            if (lo == len) len++;
            if (print) System.out.println("  x = " + x + " -> pos " + lo + ", tails = " + Arrays.toString(Arrays.copyOf(tails, len)));
        }
        return len;
    }

    // Counting: cnt[i] = how many longest increasing subsequences end at i.
    static long countLongest(int[] a) {
        int n = a.length, best = 0;
        int[] len = new int[n];
        long[] cnt = new long[n];
        for (int i = 0; i < n; i++) {
            len[i] = 1; cnt[i] = 1;
            for (int j = 0; j < i; j++) {
                if (a[j] >= a[i]) continue;
                if (len[j] + 1 > len[i]) { len[i] = len[j] + 1; cnt[i] = cnt[j]; }    // a longer way: replace
                else if (len[j] + 1 == len[i]) cnt[i] += cnt[j];                     // as long: add
            }
            best = Math.max(best, len[i]);
        }
        long total = 0;
        for (int i = 0; i < n; i++) if (len[i] == best) total += cnt[i];
        return total;
    }

    public static void main(String[] args) {
        int[] arrival = {9, 4, 7, 3, 8, 12, 10, 11, 5};
        int[] dp = new int[arrival.length];
        System.out.println("arrival = " + Arrays.toString(arrival));
        List<Integer> trains = quadratic(arrival, dp);
        System.out.println("dp = " + Arrays.toString(dp) + ", one longest set of trains: " + trains);
        System.out.println("tails method:");
        int len = tails(arrival, true);
        System.out.println("length " + len + "; reroute " + (arrival.length - len) + " trains so that nobody overtakes");
        System.out.println("number of longest sets: " + countLongest(arrival));

        // Nested parcel boxes (width, height): sort by width, equal widths by height descending, then LIS on heights.
        int[][] boxes = {{4, 5}, {4, 6}, {5, 7}, {3, 3}, {6, 8}, {5, 4}};
        int[][] sorted = boxes.clone();
        Arrays.sort(sorted, (p, q) -> p[0] != q[0] ? Integer.compare(p[0], q[0]) : Integer.compare(q[1], p[1]));
        int[] heights = Arrays.stream(sorted).mapToInt(b -> b[1]).toArray();
        System.out.println("boxes nested at most " + tails(heights, false) + " deep");

        // Work on 20 000 random arrivals: inner steps of both methods.
        Random rnd = new Random(22);
        int[] big = new int[20_000];
        for (int i = 0; i < big.length; i++) big[i] = rnd.nextInt(1_000_000);
        steps = 0;
        int[] dpBig = new int[big.length];
        int l1 = quadratic(big, dpBig).size();
        long quadSteps = steps;
        steps = 0;
        int l2 = tails(big, false);
        System.out.println("n = 20000: O(n^2) length " + l1 + " in " + quadSteps + " steps; tails length " + l2 + " in " + steps + " steps");
    }
}
