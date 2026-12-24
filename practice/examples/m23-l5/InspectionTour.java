import java.util.*;

// An inspector leaves the depot (station 0), visits every other station exactly once and returns.
// Held-Karp: dp[mask][last] = the fewest minutes for a route from the depot that has visited exactly
// the stations in mask (bit c is station c) and stands at last. The order of earlier stations no
// longer matters, only the set and the current station, which is why 2^n * n states are enough.
public class InspectionTour {
    static final int INF = Integer.MAX_VALUE / 2;                // "not reached", safe to add a cost to

    static int[] bestTour(int[][] minutes, int[] cost) {
        int n = minutes.length, full = (1 << n) - 1;
        int[][] dp = new int[1 << n][n], from = new int[1 << n][n];
        for (int[] row : dp) Arrays.fill(row, INF);
        dp[1][0] = 0;                                            // at the depot, nothing else visited
        for (int mask = 1; mask <= full; mask++) {               // a smaller set is always a smaller number
            if ((mask & 1) == 0) continue;                       // every route starts at the depot
            for (int last = 0; last < n; last++) {
                if (dp[mask][last] >= INF) continue;
                for (int next = 0; next < n; next++) {
                    if ((mask & (1 << next)) != 0) continue;     // already visited
                    int nm = mask | (1 << next), c = dp[mask][last] + minutes[last][next];
                    if (c < dp[nm][next]) { dp[nm][next] = c; from[nm][next] = last; }
                }
            }
        }
        int best = INF, end = -1;
        for (int last = 1; last < n; last++)
            if (dp[full][last] + minutes[last][0] < best) { best = dp[full][last] + minutes[last][0]; end = last; }
        int[] tour = new int[n + 1];                             // walk back through "from"
        int mask = full, v = end;
        for (int i = n - 1; i >= 1; i--) { tour[i] = v; int p = from[mask][v]; mask ^= 1 << v; v = p; }
        cost[0] = best;
        return tour;                                             // tour[0] = tour[n] = 0, the depot
    }

    static int brute(int[][] minutes, int[] perm, int k, boolean[] used) {   // every order of stations 1..n-1
        int n = minutes.length;
        if (k == n) {
            int total = 0;
            for (int i = 0; i + 1 < n; i++) total += minutes[perm[i]][perm[i + 1]];
            return total + minutes[perm[n - 1]][0];
        }
        int best = INF;
        for (int s = 1; s < n; s++) if (!used[s]) { used[s] = true; perm[k] = s; best = Math.min(best, brute(minutes, perm, k + 1, used)); used[s] = false; }
        return best;
    }

    public static void main(String[] args) {
        String[] name = {"Ahmedabad depot", "Gandhinagar", "Mehsana", "Viramgam", "Nadiad"};
        int[][] minutes = {
            {0, 30, 75, 60, 45},
            {30, 0, 55, 80, 70},
            {75, 55, 0, 70, 120},
            {60, 80, 70, 0, 95},
            {45, 70, 120, 95, 0}};
        int[] cost = new int[1];
        int[] tour = bestTour(minutes, cost);
        StringBuilder sb = new StringBuilder();
        for (int s : tour) sb.append(sb.length() == 0 ? "" : " -> ").append(name[s]);
        System.out.println(sb + ": " + cost[0] + " minutes");
        Random rnd = new Random(1690);
        int n = 10;
        int[][] m = new int[n][n];
        for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) if (i != j) m[i][j] = 1 + rnd.nextInt(99);
        int[] perm = new int[n];
        bestTour(m, cost);
        System.out.println("10 stations: Held-Karp " + cost[0] + ", every order " + brute(m, perm, 1, new boolean[n])
            + " (" + (1 << n) * n + " states against 9! = 362880 orders)");
    }
}
