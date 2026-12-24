import java.util.*;

// Groups of coaches stand in a row on a yard track. A shunter couples two neighbouring groups at a
// time, and a coupling takes as many minutes as there are coaches in the two groups together.
// Couple everything into one train in the fewest minutes. The last coupling in a stretch i..j joins
// a left part i..k and a right part k+1..j that were coupled separately: that is the split point.
public class MergeYard {
    static long[][] best;
    static int[][] split;

    static long fewestMinutes(int[] coaches) {
        int n = coaches.length;
        long[] pre = new long[n + 1];                            // pre[j + 1] - pre[i] = coaches in i..j
        for (int i = 0; i < n; i++) pre[i + 1] = pre[i] + coaches[i];
        best = new long[n][n];                                   // best[i][i] = 0: nothing to couple
        split = new int[n][n];
        for (int len = 2; len <= n; len++)                       // shorter stretches first
            for (int i = 0; i + len - 1 < n; i++) {
                int j = i + len - 1;
                best[i][j] = Long.MAX_VALUE;
                for (int k = i; k < j; k++) {                    // the last coupling joins i..k and k+1..j
                    long c = best[i][k] + best[k + 1][j];
                    if (c < best[i][j]) { best[i][j] = c; split[i][j] = k; }
                }
                best[i][j] += pre[j + 1] - pre[i];               // the last coupling moves every coach of i..j
            }
        return best[0][n - 1];
    }

    static String order(int[] coaches, int i, int j) {          // rebuild the brackets from the split points
        if (i == j) return String.valueOf(coaches[i]);
        int k = split[i][j];
        return "(" + order(coaches, i, k) + " + " + order(coaches, k + 1, j) + ")";
    }

    static long greedy(int[] coaches) {                         // always couple the lightest neighbouring pair
        List<Long> row = new ArrayList<>();
        for (int c : coaches) row.add((long) c);
        long total = 0;
        while (row.size() > 1) {
            int k = 0;
            for (int i = 1; i + 1 < row.size(); i++) if (row.get(i) + row.get(i + 1) < row.get(k) + row.get(k + 1)) k = i;
            long joined = row.get(k) + row.get(k + 1);
            total += joined;
            row.set(k, joined);
            row.remove(k + 1);
        }
        return total;
    }

    public static void main(String[] args) {
        for (int[] yard : new int[][]{{4, 2, 3, 3}, {10, 20, 30, 40}, {5, 1, 1, 5, 2}}) {
            long m = fewestMinutes(yard);
            System.out.println(Arrays.toString(yard) + ": " + m + " minutes, " + order(yard, 0, yard.length - 1) + "; lightest pair first: " + greedy(yard));
        }
    }
}
