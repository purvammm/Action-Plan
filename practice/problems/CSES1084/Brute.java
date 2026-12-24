import java.io.*;
import java.util.*;

// An exact maximum matching for small inputs, with no greedy reasoning: for applicant i, either
// give them nothing or try every free apartment that fits, remembering the best result for each
// (applicant, set of taken apartments). Needs m <= 15, which every hidden test respects.
public class Brute {
    static int n, m, k;
    static long[] want, size;
    static int[][] memo;

    public static void main(String[] args) throws IOException {
        StreamTokenizer st = new StreamTokenizer(new BufferedReader(new InputStreamReader(System.in)));
        st.nextToken(); n = (int) st.nval;
        st.nextToken(); m = (int) st.nval;
        st.nextToken(); k = (int) st.nval;
        want = new long[n];
        size = new long[m];
        for (int i = 0; i < n; i++) { st.nextToken(); want[i] = (long) st.nval; }
        for (int j = 0; j < m; j++) { st.nextToken(); size[j] = (long) st.nval; }
        memo = new int[n + 1][1 << m];
        for (int[] row : memo) Arrays.fill(row, -1);
        System.out.println(best(0, 0));
    }

    static int best(int i, int taken) {
        if (i == n) return 0;
        if (memo[i][taken] >= 0) return memo[i][taken];
        int result = best(i + 1, taken);
        for (int j = 0; j < m; j++)
            if ((taken & (1 << j)) == 0 && Math.abs(want[i] - size[j]) <= k)
                result = Math.max(result, 1 + best(i + 1, taken | (1 << j)));
        return memo[i][taken] = result;
    }
}
