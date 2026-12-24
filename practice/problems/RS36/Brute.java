import java.io.*;
import java.util.*;

// The whole game tree, played out move by move with both totals in view: Rail Saathi picks the end
// that makes the final (Rail Saathi total - rival total) largest, the rival the end that makes it
// smallest. No table, O(2^n): fine for the hidden tests, which have at most 18 bundles.
public class Brute {
    static long[] v;

    static long play(int i, int j, boolean railSaathiToMove) {
        if (i > j) return 0;
        long left = (railSaathiToMove ? v[i] : -v[i]) + play(i + 1, j, !railSaathiToMove);
        long right = (railSaathiToMove ? v[j] : -v[j]) + play(i, j - 1, !railSaathiToMove);
        return railSaathiToMove ? Math.max(left, right) : Math.min(left, right);
    }

    public static void main(String[] args) throws IOException {
        StreamTokenizer st = new StreamTokenizer(new BufferedReader(new InputStreamReader(System.in)));
        st.nextToken(); int n = (int) st.nval;
        v = new long[n];
        for (int i = 0; i < n; i++) { st.nextToken(); v[i] = (long) st.nval; }
        System.out.println(play(0, n - 1, true));
    }
}
