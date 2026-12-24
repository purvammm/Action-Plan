import java.util.*;

/**
 * Lesson 20.4 · Floyd-Warshall for a small all-pairs fare chart (five Rail Saathi stations,
 * one-way fares). After the k-th pass of the outer loop, d[i][j] is the cheapest fare from i
 * to j whose intermediate stations all lie among the first k. The last line runs the same
 * three loops with k innermost, a common slip, and finds a fare that is too high.
 */
public class FareChart {
    static final String[] STATION = {"Pune", "Lonavala", "Mumbai", "Nashik", "Surat"};
    static final long INF = Long.MAX_VALUE / 4;               // so INF + INF does not overflow

    public static void main(String[] args) {
        int n = STATION.length;
        int[][] fares = {{0, 1, 90}, {1, 2, 110}, {2, 3, 220}, {3, 4, 260}, {2, 4, 330}, {4, 0, 610}, {3, 0, 300}};
        long[][] d = chart(n, fares);
        for (int k = 0; k < n; k++)                           // k: the newest allowed intermediate station
            for (int i = 0; i < n; i++)
                for (int j = 0; j < n; j++)
                    if (d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
        System.out.println("from \\ to   " + String.join(" ", Arrays.stream(STATION).map(s -> String.format("%8s", s)).toList()));
        for (int i = 0; i < n; i++) {
            StringBuilder row = new StringBuilder(String.format("%-11s", STATION[i]));
            for (int j = 0; j < n; j++) row.append(String.format(" %8s", d[i][j] >= INF ? "-" : d[i][j]));
            System.out.println(row);
        }

        long[][] wrong = chart(n, fares);
        for (int i = 0; i < n; i++)
            for (int j = 0; j < n; j++)
                for (int k = 0; k < n; k++)                   // k innermost: i -> j is final too early
                    if (wrong[i][k] + wrong[k][j] < wrong[i][j]) wrong[i][j] = wrong[i][k] + wrong[k][j];
        System.out.println("k innermost: Lonavala -> Pune " + (wrong[1][0] >= INF ? "unreachable" : String.valueOf(wrong[1][0])) + " instead of " + d[1][0]);
    }

    static long[][] chart(int n, int[][] fares) {
        long[][] d = new long[n][n];
        for (long[] row : d) Arrays.fill(row, INF);
        for (int i = 0; i < n; i++) d[i][i] = 0;
        for (int[] f : fares) d[f[0]][f[1]] = Math.min(d[f[0]][f[1]], f[2]);
        return d;
    }
}
