// Wrong version w3 of RS36: Filling the rows from the top (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    private static BufferedReader in;
    private static StringTokenizer tokens;

    private static int nextInt() throws IOException {
        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());
        return Integer.parseInt(tokens.nextToken());
    }

    public static void main(String[] args) throws IOException {
        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);
        int n = nextInt();
        int[] v = new int[n];
        for (int i = 0; i < n; i++) v[i] = nextInt();
        // best[i][j]: the most the operator to move can win by (own total minus the other's) on
        // bundles i..j. Differences reach 3*10^12, so long.
        long[][] best = new long[n][n];
        // Invariant: when row i is filled, every row below it (i + 1 .. n - 1) is final, and so is
        // best[i][j - 1], so both choices read finished entries.
        for (int i = 0; i < n; i++) {                           // row i + 1 is not filled yet
            best[i][i] = v[i];
            for (int j = i + 1; j < n; j++)
                best[i][j] = Math.max(v[i] - best[i + 1][j], v[j] - best[i][j - 1]);
        }
        System.out.println(best[0][n - 1]);
    }
}
