import java.util.*;

// Lesson 17.4 · From search to memoisation. A Rail Saathi line has stations 0 to n, and the fare
// table lists the legs sold as single tickets. In how many ways can a passenger travel from
// station 0 to station n as a sequence of tickets?
public class RouteTickets {
    static int n;
    static List<List<Integer>> legsFrom;               // legsFrom.get(s): stations one ticket away from s
    static long calls;

    // Backtracking: list every trip. path holds the stations visited so far.
    static void list(int s, List<Integer> path, List<List<Integer>> trips) {
        calls++;
        if (s == n) {
            trips.add(new ArrayList<>(path));
            return;
        }
        for (int t : legsFrom.get(s)) {
            path.add(t);                                // choose
            list(t, path, trips);                       // explore
            path.remove(path.size() - 1);               // un-choose
        }
    }

    // Counting: the number of ways to finish from s depends on s alone, not on the path to s.
    static long count(int s) {
        calls++;
        if (s == n) return 1;
        long ways = 0;
        for (int t : legsFrom.get(s)) ways += count(t);
        return ways;
    }

    // The same count with a memo: memo[s] == -1 means "not computed yet".
    static long countMemo(int s, long[] memo) {
        calls++;
        if (s == n) return 1;
        if (memo[s] != -1) return memo[s];              // a repeated state: read, do not recompute
        long ways = 0;
        for (int t : legsFrom.get(s)) ways += countMemo(t, memo);
        memo[s] = ways;                                 // store before returning
        return ways;
    }

    // At most k tickets: the future now depends on the station AND the tickets left.
    static long atMost(int s, int left) {
        if (s == n) return 1;
        if (left == 0) return 0;
        long ways = 0;
        for (int t : legsFrom.get(s)) ways += atMost(t, left - 1);
        return ways;
    }

    static long atMostKeyedByStation(int s, int left, long[] memo) {     // the bug: the key misses "left"
        if (s == n) return 1;
        if (left == 0) return 0;
        if (memo[s] != -1) return memo[s];
        long ways = 0;
        for (int t : legsFrom.get(s)) ways += atMostKeyedByStation(t, left - 1, memo);
        return memo[s] = ways;
    }

    static long atMostKeyedByState(int s, int left, long[][] memo) {   // the fix: key (station, tickets left)
        if (s == n) return 1;
        if (left == 0) return 0;
        if (memo[s][left] != -1) return memo[s][left];
        long ways = 0;
        for (int t : legsFrom.get(s)) ways += atMostKeyedByState(t, left - 1, memo);
        return memo[s][left] = ways;
    }

    static void line(int stations, int[][] legs) {
        n = stations;
        legsFrom = new ArrayList<>();
        for (int s = 0; s <= n; s++) legsFrom.add(new ArrayList<>());
        for (int[] leg : legs) legsFrom.get(leg[0]).add(leg[1]);
    }

    static long[] fresh(int size) {
        long[] memo = new long[size];
        Arrays.fill(memo, -1);
        return memo;
    }

    public static void main(String[] args) {
        line(6, new int[][]{{0, 1}, {0, 2}, {1, 2}, {1, 3}, {2, 3}, {2, 4}, {3, 5}, {3, 6}, {4, 6}, {5, 6}});
        List<List<Integer>> trips = new ArrayList<>();
        calls = 0;
        list(0, new ArrayList<>(List.of(0)), trips);
        System.out.println("Line 0..6: " + trips.size() + " trips, " + calls + " calls to list them");
        for (List<Integer> trip : trips) System.out.println("  " + trip);
        calls = 0;
        long plain = count(0);
        long plainCalls = calls;
        calls = 0;
        long memo = countMemo(0, fresh(n + 1));
        System.out.println("count: " + plain + " in " + plainCalls + " calls; with the memo: " + memo + " in " + calls + " calls");

        int[][] every = new int[3 * 30][];
        int m = 0;
        for (int s = 0; s < 30; s++) for (int d = 1; d <= 3; d++) if (s + d <= 30) every[m++] = new int[]{s, s + d};
        line(30, Arrays.copyOf(every, m));
        calls = 0;
        plain = count(0);
        plainCalls = calls;
        calls = 0;
        memo = countMemo(0, fresh(n + 1));
        System.out.println("Line 0..30 with tickets of 1, 2 or 3 stops: " + plain + " ways in " + plainCalls + " calls; with the memo in " + calls + " calls");

        line(6, new int[][]{{0, 1}, {0, 2}, {1, 2}, {1, 3}, {2, 3}, {2, 4}, {3, 5}, {3, 6}, {4, 6}, {5, 6}});
        long[][] byState = new long[n + 1][4];
        for (long[] row : byState) Arrays.fill(row, -1);
        System.out.println("Line 0..6 with at most 3 tickets: plain " + atMost(0, 3)
                + ", memo keyed by station " + atMostKeyedByStation(0, 3, fresh(n + 1))
                + ", memo keyed by (station, tickets left) " + atMostKeyedByState(0, 3, byState));
    }
}
