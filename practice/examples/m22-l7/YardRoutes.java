import java.util.*;

public class YardRoutes {
    // A Rail Saathi freight yard as a grid; a wagon moves only east (right) or south (down).

    // Count the routes from the top-left to the bottom-right; 1 = a closed section.
    static long[][] routes(int[][] closed) {
        int m = closed.length, n = closed[0].length;
        long[][] dp = new long[m][n];
        for (int r = 0; r < m; r++)
            for (int c = 0; c < n; c++) {
                if (closed[r][c] == 1) continue;                      // 0 routes through a closed section
                if (r == 0 && c == 0) { dp[r][c] = 1; continue; }
                dp[r][c] = (r > 0 ? dp[r - 1][c] : 0) + (c > 0 ? dp[r][c - 1] : 0);   // from above + from the left
            }
        return dp;
    }

    // The cheapest route: cost[r][c] is the toll of a section. One row, filled left to right:
    // best[c] still holds the row above when it is read, best[c - 1] already holds this row.
    static int cheapest(int[][] cost, List<String> path) {
        int m = cost.length, n = cost[0].length;
        int[][] dp = new int[m][n];
        for (int r = 0; r < m; r++)
            for (int c = 0; c < n; c++) {
                if (r == 0 && c == 0) dp[r][c] = cost[0][0];
                else if (r == 0) dp[r][c] = dp[r][c - 1] + cost[r][c];          // the top row: only from the left
                else if (c == 0) dp[r][c] = dp[r - 1][c] + cost[r][c];          // the left column: only from above
                else dp[r][c] = Math.min(dp[r - 1][c], dp[r][c - 1]) + cost[r][c];
            }
        for (int r = m - 1, c = n - 1; ; ) {                                    // walk back
            path.add(0, "(" + r + "," + c + ")");
            if (r == 0 && c == 0) break;
            if (c == 0 || (r > 0 && dp[r - 1][c] <= dp[r][c - 1])) r--; else c--;
        }
        int[] best = new int[n];
        for (int r = 0; r < m; r++)
            for (int c = 0; c < n; c++) {
                if (r == 0 && c == 0) best[c] = cost[0][0];
                else if (r == 0) best[c] = best[c - 1] + cost[r][c];
                else if (c == 0) best[c] = best[c] + cost[r][c];
                else best[c] = Math.min(best[c], best[c - 1]) + cost[r][c];
            }
        if (best[n - 1] != dp[m - 1][n - 1]) throw new AssertionError("one row disagrees");
        return dp[m - 1][n - 1];
    }

    // The largest square of free land (0 = free): side[r][c] = the largest free square whose
    // bottom-right corner is (r, c) = 1 + min(above, left, diagonal).
    static int largestSquare(int[][] land) {
        int m = land.length, n = land[0].length, best = 0;
        int[][] side = new int[m][n];
        for (int r = 0; r < m; r++)
            for (int c = 0; c < n; c++) {
                if (land[r][c] != 0) continue;
                side[r][c] = (r == 0 || c == 0) ? 1 : 1 + Math.min(side[r - 1][c], Math.min(side[r][c - 1], side[r - 1][c - 1]));
                best = Math.max(best, side[r][c]);
            }
        return best;
    }

    // The least fuel at the start so that the tank never drops below 1 on the way. fuel[r][c] is added
    // on entering a section (negative = consumption). need[r][c] = the least fuel on entering (r, c) that
    // is enough for the rest of the route: it depends on the future, so the table runs backwards.
    static int fuelNeeded(int[][] fuel) {
        int m = fuel.length, n = fuel[0].length;
        int[][] need = new int[m][n];
        for (int r = m - 1; r >= 0; r--)
            for (int c = n - 1; c >= 0; c--) {
                int after;
                if (r == m - 1 && c == n - 1) after = 1;                        // leave the goal with at least 1
                else if (r == m - 1) after = need[r][c + 1];
                else if (c == n - 1) after = need[r + 1][c];
                else after = Math.min(need[r + 1][c], need[r][c + 1]);
                need[r][c] = Math.max(1, after - fuel[r][c]);                   // never below 1 at any point
            }
        return need[0][0];
    }

    // A tempting forward rule: at each section keep the route that has needed the least start fuel so far.
    static int forwardGuess(int[][] fuel) {
        int m = fuel.length, n = fuel[0].length;
        int[][] needSoFar = new int[m][n], left = new int[m][n];
        for (int r = 0; r < m; r++)
            for (int c = 0; c < n; c++) {
                int pn, pl;                                                   // need so far, fuel left so far
                if (r == 0 && c == 0) { pn = 1; pl = 1; }
                else {
                    boolean fromLeft = r == 0 || (c > 0 && (needSoFar[r][c - 1] < needSoFar[r - 1][c]
                            || (needSoFar[r][c - 1] == needSoFar[r - 1][c] && left[r][c - 1] > left[r - 1][c])));   // ties: more fuel left
                    pn = fromLeft ? needSoFar[r][c - 1] : needSoFar[r - 1][c];
                    pl = fromLeft ? left[r][c - 1] : left[r - 1][c];
                }
                int now = pl + fuel[r][c];
                if (now < 1) { pn += 1 - now; now = 1; }                        // start with more fuel
                needSoFar[r][c] = pn;
                left[r][c] = now;
            }
        return needSoFar[m - 1][n - 1];
    }

    public static void main(String[] args) {
        int[][] closed = {{0, 0, 0, 0}, {0, 0, 1, 0}, {1, 0, 0, 0}};
        System.out.println("routes per section: " + Arrays.deepToString(routes(closed)));
        int[][] toll = {{2, 9, 1, 1}, {1, 4, 1, 8}, {7, 1, 1, 2}};
        List<String> path = new ArrayList<>();
        System.out.println("cheapest route " + cheapest(toll, path) + " via " + String.join(" ", path));
        int[][] land = {{0, 0, 1, 0, 0}, {0, 0, 0, 0, 0}, {1, 0, 0, 0, 0}, {0, 0, 0, 0, 1}};
        System.out.println("largest free square: side " + largestSquare(land));
        int[][] fuel = {{0, -1, 5}, {5, -3, -6}};
        System.out.println("start fuel, backwards: " + fuelNeeded(fuel) + "; forward guess: " + forwardGuess(fuel));
    }
}
