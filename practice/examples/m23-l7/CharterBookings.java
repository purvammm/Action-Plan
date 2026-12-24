import java.util.*;

// Charter bookings for the Rail Saathi heritage train: booking i uses the train on days
// [start, end) and pays revenue. Accept bookings that never overlap (one may start on the day the
// previous one ends) to earn the most. Sort by end; best[i] = the most from the first i bookings:
// skip booking i - 1, or take it plus the best of the bookings that end by its start day.
public class CharterBookings {
    static long solve(int[][] b, boolean binarySearch, long[] work) {
        int n = b.length;
        int[][] s = b.clone();
        Arrays.sort(s, Comparator.comparingInt(x -> x[1]));      // by end day
        int[] ends = new int[n];
        for (int i = 0; i < n; i++) ends[i] = s[i][1];
        long[] best = new long[n + 1];
        for (int i = 1; i <= n; i++) {
            int start = s[i - 1][0], j;                          // j = how many bookings end on or before start
            if (binarySearch) {
                int lo = 0, hi = i - 1;                          // the answer lies in [0, i - 1]
                while (lo < hi) {
                    int mid = lo + (hi - lo) / 2;
                    work[0]++;
                    if (ends[mid] <= start) lo = mid + 1; else hi = mid;
                }
                j = lo;
            } else {
                j = 0;
                while (j < i - 1 && ends[j] <= start) { j++; work[0]++; }
            }
            best[i] = Math.max(best[i - 1], s[i - 1][2] + best[j]);
        }
        return best[n];
    }

    public static void main(String[] args) {
        int[][] week = {{1, 3, 50}, {2, 5, 20}, {3, 6, 70}, {5, 7, 60}, {6, 9, 30}};
        long[] w = new long[1];
        System.out.println("one week: " + solve(week, true, w));
        Random rnd = new Random(1235);
        int n = 20_000;
        int[][] many = new int[n][];
        for (int i = 0; i < n; i++) { int st = rnd.nextInt(1_000_000); many[i] = new int[]{st, st + 1 + rnd.nextInt(5_000), 1 + rnd.nextInt(10_000)}; }
        long[] scan = new long[1], bs = new long[1];
        long x = solve(many, false, scan), y = solve(many, true, bs);
        System.out.println("20000 bookings: scan " + x + ", binary search " + y + ", same: " + (x == y));
        System.out.println("steps: scan " + scan[0] + ", binary search " + bs[0]);
    }
}
