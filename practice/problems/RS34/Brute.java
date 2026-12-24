import java.io.*;
import java.util.*;

// The exact answer for small inputs, with no binary search and no greedy: best[k][i] is the
// smallest possible heaviest load when the first i parcels go into at most k wagons in order.
// O(w * n^2), fine for the hidden tests.
public class Brute {
    public static void main(String[] args) throws IOException {
        StreamTokenizer st = new StreamTokenizer(new BufferedReader(new InputStreamReader(System.in)));
        st.nextToken(); int n = (int) st.nval;
        st.nextToken(); int w = (int) st.nval;
        long[] prefix = new long[n + 1];
        for (int i = 0; i < n; i++) { st.nextToken(); prefix[i + 1] = prefix[i] + (long) st.nval; }
        int g = Math.min(w, n);
        long inf = Long.MAX_VALUE;
        long[][] best = new long[g + 1][n + 1];
        for (long[] row : best) Arrays.fill(row, inf);
        best[0][0] = 0;
        for (int k = 1; k <= g; k++)
            for (int i = 0; i <= n; i++) {
                best[k][i] = best[k - 1][i];                      // wagon k stays empty
                for (int j = 0; j < i; j++)                       // wagon k takes parcels j..i-1
                    if (best[k - 1][j] < inf) best[k][i] = Math.min(best[k][i], Math.max(best[k - 1][j], prefix[i] - prefix[j]));
            }
        System.out.println(best[g][n]);
    }
}
